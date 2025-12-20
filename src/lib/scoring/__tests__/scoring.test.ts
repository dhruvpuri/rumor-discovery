import { describe, it, expect, vi } from 'vitest';
import { cosineSimilarity } from '../cosine';
import { calculateFinalScore, scoreMatch, scoreAllMatches, scoreAllUsersForEvent } from '../engine';
import { calculateAllSignals, calculateAudienceSignal } from '../signals';
import { Vector5D, User, Event, ScoreBreakdown } from '../../types';
import { USERS } from '../../data/users';
import { EVENTS } from '../../data/events';

// Mock LLM client to avoid actual API calls during tests
vi.mock('../../llm/client', () => ({
  generateExplanation: vi.fn().mockResolvedValue('Test explanation'),
}));

describe('Cosine Similarity', () => {
  it('returns 1.0 for identical vectors', () => {
    const v: Vector5D = [0.9, 0.2, 0.1, 0.3, 0.1];
    expect(cosineSimilarity(v, v)).toBeCloseTo(1.0, 5);
  });

  it('returns 0 for orthogonal vectors', () => {
    const a: Vector5D = [1, 0, 0, 0, 0];
    const b: Vector5D = [0, 1, 0, 0, 0];
    expect(cosineSimilarity(a, b)).toBe(0);
  });

  it('is commutative: sim(a,b) === sim(b,a)', () => {
    const a: Vector5D = [0.9, 0.2, 0.1, 0.3, 0.1];
    const b: Vector5D = [0.3, 0.8, 0.5, 0.1, 0.2];
    expect(cosineSimilarity(a, b)).toBeCloseTo(cosineSimilarity(b, a), 10);
  });

  it('handles zero vectors gracefully', () => {
    const zero: Vector5D = [0, 0, 0, 0, 0];
    const v: Vector5D = [0.5, 0.5, 0.5, 0.5, 0.5];
    expect(cosineSimilarity(zero, v)).toBe(0);
  });
});

describe('Final Score Calculation', () => {
  it('returns 100 for perfect match (all signals = 1.0)', () => {
    const breakdown: ScoreBreakdown = {
      vector: 1.0,
      audience: 1.0,
      history: 1.0,
      location: 1.0,
    };
    expect(calculateFinalScore(breakdown)).toBe(100);
  });

  it('applies location multiplier correctly (0.1 for different city)', () => {
    const sameCity: ScoreBreakdown = { vector: 1.0, audience: 1.0, history: 1.0, location: 1.0 };
    const diffCity: ScoreBreakdown = { vector: 1.0, audience: 1.0, history: 1.0, location: 0.1 };

    expect(calculateFinalScore(sameCity)).toBe(100);
    expect(calculateFinalScore(diffCity)).toBe(10);
  });

  it('weights sum to 1.0 (0.35 + 0.40 + 0.25)', () => {
    // When all signals are 0.5 and location is 1.0, score should be 50
    const breakdown: ScoreBreakdown = {
      vector: 0.5,
      audience: 0.5,
      history: 0.5,
      location: 1.0,
    };
    // (0.5 * 0.35) + (0.5 * 0.40) + (0.5 * 0.25) = 0.175 + 0.20 + 0.125 = 0.50
    expect(calculateFinalScore(breakdown)).toBe(50);
  });
});

describe('Signal Calculations (Integration)', () => {
  const founderUser: User = {
    id: 'u1',
    name: 'Marcus Chen',
    role: 'Series A Founder',
    location: 'New York',
    bio: 'Building fintech.',
    pastEventCategories: ['Business', 'Tech'],
    vector: [0.95, 0.20, 0.10, 0.30, 0.10],
  };

  const founderEvent: Event = {
    id: 'e1',
    title: 'Founder Dinner',
    description: 'For founders.',
    location: 'New York',
    category: 'Business',
    targetAudience: ['Founder', 'CEO'],
    vector: [0.95, 0.15, 0.20, 0.10, 0.40],
  };

  const miamiEvent: Event = {
    id: 'e2',
    title: 'Miami Party',
    description: 'Art Basel.',
    location: 'Miami',
    category: 'Art',
    targetAudience: ['Artist', 'Collector'],
    vector: [0.15, 0.90, 0.95, 0.10, 0.25],
  };

  it('gives audience = 1.0 when role matches target audience', () => {
    const signals = calculateAllSignals(founderUser, founderEvent);
    expect(signals.audience).toBe(1.0);
  });

  it('gives history = 1.0 when past categories include event category', () => {
    const signals = calculateAllSignals(founderUser, founderEvent);
    expect(signals.history).toBe(1.0);
  });

  it('gives location = 1.0 for same city, 0.1 for different city', () => {
    const sameCity = calculateAllSignals(founderUser, founderEvent);
    const diffCity = calculateAllSignals(founderUser, miamiEvent);

    expect(sameCity.location).toBe(1.0);
    expect(diffCity.location).toBe(0.1);
  });

  it('produces high score for founder→founder event match', () => {
    const signals = calculateAllSignals(founderUser, founderEvent);
    const score = calculateFinalScore(signals);

    // Founder at founder event in same city with matching history
    // Should be > 90%
    expect(score).toBeGreaterThan(90);
  });
});

// ============================================================================
// ROLE ALIASING TESTS
// ============================================================================

describe('Role Aliasing', () => {
  // Helper to create minimal user/event for testing audience signal
  const createUser = (role: string): User => ({
    id: 'test',
    name: 'Test User',
    role,
    location: 'New York',
    bio: 'Test',
    pastEventCategories: [],
    vector: [0.5, 0.5, 0.5, 0.5, 0.5],
  });

  const createEvent = (targetAudience: string[]): Event => ({
    id: 'test',
    title: 'Test Event',
    description: 'Test',
    location: 'New York',
    category: 'Business',
    targetAudience,
    vector: [0.5, 0.5, 0.5, 0.5, 0.5],
  });

  describe('Founder ↔ CEO/Entrepreneur aliasing', () => {
    it('CEO matches Founder events', () => {
      const ceoUser = createUser('CEO');
      const founderEvent = createEvent(['Founder']);
      expect(calculateAudienceSignal(ceoUser, founderEvent)).toBe(1.0);
    });

    it('Founder matches CEO events', () => {
      const founderUser = createUser('Startup Founder');
      const ceoEvent = createEvent(['CEO', 'Executive']);
      expect(calculateAudienceSignal(founderUser, ceoEvent)).toBe(1.0);
    });

    it('Entrepreneur matches Founder events', () => {
      const entrepreneurUser = createUser('Serial Entrepreneur');
      const founderEvent = createEvent(['Founder']);
      expect(calculateAudienceSignal(entrepreneurUser, founderEvent)).toBe(1.0);
    });

    it('Cofounder matches Founder events', () => {
      const cofounderUser = createUser('Technical Cofounder');
      const founderEvent = createEvent(['Founder', 'CEO']);
      expect(calculateAudienceSignal(cofounderUser, founderEvent)).toBe(1.0);
    });
  });

  describe('Investor ↔ VC/Partner aliasing', () => {
    it('VC Partner matches Investor events', () => {
      const vcUser = createUser('Venture Capital Partner');
      const investorEvent = createEvent(['Investor']);
      expect(calculateAudienceSignal(vcUser, investorEvent)).toBe(1.0);
    });

    it('Angel Investor matches VC events', () => {
      const angelUser = createUser('Angel Investor');
      const vcEvent = createEvent(['VC', 'Partner']);
      expect(calculateAudienceSignal(angelUser, vcEvent)).toBe(1.0);
    });

    it('VC does NOT match Founder-only events (different alias groups)', () => {
      // VC and Founder are semantically different roles in different alias groups
      // investor: ['vc', 'partner', 'angel', 'capital']
      // founder: ['ceo', 'entrepreneur', 'owner', 'cofounder']
      const vcUser = createUser('VC Partner');
      const founderOnlyEvent = createEvent(['Founder']); // No investor terms
      const signal = calculateAudienceSignal(vcUser, founderOnlyEvent);
      // VC should NOT match a Founder-only event
      expect(signal).toBe(0.0);
    });

    it('VC matches events that include both Founder AND Investor audiences', () => {
      // Many real events target both founders and investors
      const vcUser = createUser('VC Partner');
      const mixedEvent = createEvent(['Founder', 'CEO', 'Investor', 'VC']);
      const signal = calculateAudienceSignal(vcUser, mixedEvent);
      expect(signal).toBe(1.0);
    });
  });

  describe('Creative ↔ Artist/Designer aliasing', () => {
    it('Creative Director matches Artist events', () => {
      const creativeUser = createUser('Creative Director');
      const artistEvent = createEvent(['Artist', 'Painter']);
      expect(calculateAudienceSignal(creativeUser, artistEvent)).toBe(1.0);
    });

    it('Photographer matches Creative events', () => {
      const photographerUser = createUser('Fashion Photographer');
      const creativeEvent = createEvent(['Creative', 'Artist']);
      expect(calculateAudienceSignal(photographerUser, creativeEvent)).toBe(1.0);
    });

    it('Designer matches Creative events', () => {
      const designerUser = createUser('UX Designer');
      const creativeEvent = createEvent(['Creative']);
      expect(calculateAudienceSignal(designerUser, creativeEvent)).toBe(1.0);
    });
  });

  describe('Chef ↔ Restaurateur/Culinary aliasing', () => {
    it('Chef matches Restaurateur events', () => {
      const chefUser = createUser('Executive Chef');
      const restaurateurEvent = createEvent(['Restaurateur', 'Food Entrepreneur']);
      expect(calculateAudienceSignal(chefUser, restaurateurEvent)).toBe(1.0);
    });

    it('Restaurateur matches Chef events', () => {
      const restaurateurUser = createUser('Restaurant Owner & Restaurateur');
      const chefEvent = createEvent(['Chef', 'Culinary']);
      expect(calculateAudienceSignal(restaurateurUser, chefEvent)).toBe(1.0);
    });

    it('Cook matches Chef events', () => {
      const cookUser = createUser('Line Cook');
      const chefEvent = createEvent(['Chef']);
      expect(calculateAudienceSignal(cookUser, chefEvent)).toBe(1.0);
    });
  });

  describe('No false positives', () => {
    it('Student does not match Founder events', () => {
      const studentUser = createUser('Graduate Student');
      const founderEvent = createEvent(['Founder', 'CEO']);
      expect(calculateAudienceSignal(studentUser, founderEvent)).toBe(0.0);
    });

    it('Chef does not match Investor events', () => {
      const chefUser = createUser('Executive Chef');
      const investorEvent = createEvent(['Investor', 'VC']);
      expect(calculateAudienceSignal(chefUser, investorEvent)).toBe(0.0);
    });

    it('Photographer does not match Chef events', () => {
      const photographerUser = createUser('Photographer');
      const chefEvent = createEvent(['Chef', 'Restaurateur']);
      expect(calculateAudienceSignal(photographerUser, chefEvent)).toBe(0.0);
    });
  });
});

// ============================================================================
// PIPELINE INTEGRATION TESTS
// ============================================================================

describe('Pipeline Integration: User → Events Flow', () => {
  it('returns matches sorted by score (highest first)', async () => {
    const user = USERS.find(u => u.id === 'u1')!; // Marcus Chen - Founder
    const matches = await scoreAllMatches(user, EVENTS);

    // Verify descending order
    for (let i = 0; i < matches.length - 1; i++) {
      expect(matches[i].score.total).toBeGreaterThanOrEqual(matches[i + 1].score.total);
    }
  });

  it('Founder user scores highest on Founder/Business events in same city', async () => {
    const marcus = USERS.find(u => u.id === 'u1')!; // Series A Founder, NYC
    const matches = await scoreAllMatches(marcus, EVENTS);

    // Top match should be a Business event in NYC
    const topMatch = matches[0];
    expect(topMatch.event.location).toBe('NYC');
    expect(['Business', 'Tech']).toContain(topMatch.event.category);
  });

  it('VC Partner matches VC Summit (includes Investor/VC audience)', async () => {
    const alexandra = USERS.find(u => u.id === 'u2')!; // VC Partner, NYC
    const vcSummit = EVENTS.find(e => e.id === 'e2')!; // VC Summit: Emerging Funds

    const result = await scoreMatch(alexandra, vcSummit);

    // VC Summit targets ['VC', 'Investor', 'Partner', 'Capital']
    // VC Partner should match via 'VC' or 'Partner' in target audience
    expect(result.score.breakdown.audience).toBe(1.0);
  });

  it('VC Partner has high score at VC Summit (same city, matching audience)', async () => {
    const alexandra = USERS.find(u => u.id === 'u2')!; // VC Partner, NYC
    const vcSummit = EVENTS.find(e => e.id === 'e2')!; // VC Summit, NYC

    const result = await scoreMatch(alexandra, vcSummit);

    // Perfect match: VC→VC event, same city, business history
    expect(result.score.breakdown.audience).toBe(1.0);
    expect(result.score.breakdown.location).toBe(1.0);
    expect(result.score.total).toBeGreaterThan(90);
  });

  it('Chef matches culinary events with high score', async () => {
    const daniel = USERS.find(u => u.id === 'u11')!; // Executive Chef, NYC
    const chefsTable = EVENTS.find(e => e.id === 'e34')!; // Chef's Table NYC

    const result = await scoreMatch(daniel, chefsTable);

    // Perfect match: Chef→Chef event, same city, hospitality history
    expect(result.score.breakdown.audience).toBe(1.0);
    expect(result.score.breakdown.location).toBe(1.0);
    expect(result.score.total).toBeGreaterThan(85);
  });

  it('Designer matches Art events', async () => {
    const sofia = USERS.find(u => u.id === 'u6')!; // Fashion Designer, NYC
    const galleryOpening = EVENTS.find(e => e.id === 'e11')!; // Gallery Opening, NYC

    const result = await scoreMatch(sofia, galleryOpening);

    // Fashion Designer matches Designer audience
    expect(result.score.breakdown.audience).toBe(1.0);
    expect(result.score.breakdown.location).toBe(1.0); // Both NYC
  });

  it('returns explanation for each match', async () => {
    const user = USERS[0];
    const matches = await scoreAllMatches(user, EVENTS.slice(0, 3));

    matches.forEach(match => {
      expect(match.explanation).toBeDefined();
      expect(typeof match.explanation).toBe('string');
      expect(match.explanation.length).toBeGreaterThan(0);
    });
  });
});

describe('Pipeline Integration: Event → Users Flow', () => {
  it('returns users sorted by score (highest first)', async () => {
    const event = EVENTS.find(e => e.id === 'e1')!; // Founder Dinner
    const matches = await scoreAllUsersForEvent(USERS, event);

    // Verify descending order
    for (let i = 0; i < matches.length - 1; i++) {
      expect(matches[i].score.total).toBeGreaterThanOrEqual(matches[i + 1].score.total);
    }
  });

  it('Founder Dinner prioritizes founders (with role aliasing)', async () => {
    const founderDinner = EVENTS.find(e => e.id === 'e1')!;
    // Founder Dinner targets: ['Founder', 'CEO', 'Entrepreneur', 'Cofounder']
    const matches = await scoreAllUsersForEvent(USERS, founderDinner);

    // Top match should be a founder/CEO in NYC with matching audience
    const topMatch = matches[0];
    expect(topMatch.score.breakdown.audience).toBe(1.0);
    expect(topMatch.score.breakdown.location).toBe(1.0);

    // Founder matches should have audience = 1.0
    expect(topMatch.score.total).toBeGreaterThan(80);
  });

  it('Tech Startup Mixer prioritizes both founders AND investors', async () => {
    const techMixer = EVENTS.find(e => e.id === 'e3')!; // Tech Startup Mixer, NYC
    // Tech Mixer targets: ['Founder', 'Engineer', 'Investor', 'VC', 'Entrepreneur']
    const matches = await scoreAllUsersForEvent(USERS, techMixer);

    // Top matches should include both founders and VCs
    const topAudienceMatches = matches.filter(m => m.score.breakdown.audience === 1.0);

    // Should find Marcus (Founder), Alexandra (VC), David (CEO) matching
    const matchingUserIds = topAudienceMatches.map(m => m.user.id);
    expect(matchingUserIds).toContain('u1'); // Marcus - Founder
    expect(matchingUserIds).toContain('u2'); // Alexandra - VC Partner
    expect(matchingUserIds).toContain('u3'); // David - CEO
  });

  it("Chef's Table prioritizes chefs and restaurateurs", async () => {
    const chefsTable = EVENTS.find(e => e.id === 'e34')!; // Chef's Table NYC
    const matches = await scoreAllUsersForEvent(USERS, chefsTable);

    // Chef Daniel (u11) should be top match - Chef in NYC
    const topMatch = matches[0];
    expect(topMatch.user.id).toBe('u11'); // Chef Daniel Park
    expect(topMatch.score.breakdown.audience).toBe(1.0);
    expect(topMatch.score.breakdown.location).toBe(1.0);
  });

  it('Art Basel prioritizes creatives and artists', async () => {
    const artBasel = EVENTS.find(e => e.id === 'e12')!; // Art Basel VIP Preview, Miami
    const matches = await scoreAllUsersForEvent(USERS, artBasel);

    // Elena Rodriguez (u7) - Contemporary Artist in Miami should be top
    const topMatch = matches[0];
    expect(topMatch.user.id).toBe('u7'); // Elena Rodriguez - Artist, Miami
    expect(topMatch.score.breakdown.audience).toBe(1.0);
    expect(topMatch.score.breakdown.location).toBe(1.0);
  });
});

describe('Cold Start Handling', () => {
  it('new user with no history gets neutral history score (0.5)', async () => {
    const emma = USERS.find(u => u.id === 'u24')!; // Graduate Student, no past events
    expect(emma.pastEventCategories.length).toBe(0);

    const event = EVENTS[0];
    const signals = calculateAllSignals(emma, event);

    expect(signals.history).toBe(0.5);
  });

  it('new user can still get reasonable matches based on other signals', async () => {
    const emma = USERS.find(u => u.id === 'u24')!; // Graduate Student, NYC
    // Find a Business event in NYC that has broad audience targeting
    const businessEvent = EVENTS.find(e => e.id === 'e1')!; // Founder Dinner, NYC

    const result = await scoreMatch(emma, businessEvent);

    // Cold start user should have neutral history
    expect(result.score.breakdown.history).toBe(0.5); // Neutral for cold start
    expect(result.score.breakdown.location).toBe(1.0); // Same city (NYC)
    // Score should still be reasonable due to vector alignment and location
    expect(result.score.total).toBeGreaterThan(30);
  });
});

describe('Location Penalty', () => {
  it('same city gets full location multiplier (1.0)', () => {
    const nycUser = USERS.find(u => u.location === 'NYC')!;
    const nycEvent = EVENTS.find(e => e.location === 'NYC')!;

    const signals = calculateAllSignals(nycUser, nycEvent);
    expect(signals.location).toBe(1.0);
  });

  it('different city gets harsh penalty (0.1)', () => {
    const nycUser = USERS.find(u => u.location === 'NYC')!;
    const laEvent = EVENTS.find(e => e.location === 'LA')!;

    const signals = calculateAllSignals(nycUser, laEvent);
    expect(signals.location).toBe(0.1);
  });

  it('location penalty significantly reduces final score', async () => {
    const alexandra = USERS.find(u => u.id === 'u2')!; // VC Partner, NYC
    const founderDinner = EVENTS.find(e => e.id === 'e1')!; // NYC
    const laEvent = EVENTS.find(e => e.id === 'e4')!; // Angel Investor Roundtable, LA

    const nycResult = await scoreMatch(alexandra, founderDinner);
    const laResult = await scoreMatch(alexandra, laEvent);

    // Same city should score much higher
    expect(nycResult.score.total).toBeGreaterThan(laResult.score.total * 5);
  });
});

describe('Score Breakdown Integrity', () => {
  it('all breakdown values are between 0 and 1', async () => {
    for (const user of USERS) {
      for (const event of EVENTS) {
        const signals = calculateAllSignals(user, event);

        expect(signals.vector).toBeGreaterThanOrEqual(0);
        expect(signals.vector).toBeLessThanOrEqual(1);
        expect(signals.audience).toBeGreaterThanOrEqual(0);
        expect(signals.audience).toBeLessThanOrEqual(1);
        expect(signals.history).toBeGreaterThanOrEqual(0);
        expect(signals.history).toBeLessThanOrEqual(1);
        expect(signals.location).toBeGreaterThanOrEqual(0);
        expect(signals.location).toBeLessThanOrEqual(1);
      }
    }
  });

  it('final scores are between 0 and 100', async () => {
    for (const user of USERS) {
      const matches = await scoreAllMatches(user, EVENTS);
      matches.forEach(match => {
        expect(match.score.total).toBeGreaterThanOrEqual(0);
        expect(match.score.total).toBeLessThanOrEqual(100);
      });
    }
  });
});
