import { User, Event, ScoreBreakdown } from '../types';
import { cosineSimilarity } from './cosine';

const ROLE_ALIASES: Record<string, string[]> = {
  'founder': ['ceo', 'entrepreneur', 'owner', 'cofounder'],
  'investor': ['vc', 'partner', 'angel', 'capital'],
  'creative': ['artist', 'designer', 'director', 'photographer'],
  'chef': ['restaurateur', 'culinary', 'cook'],
};

export function calculateVectorSignal(user: User, event: Event): number {
  return cosineSimilarity(user.vector, event.vector);
}

/**
 * Audience affinity signal (S_aud)
 * Fuzzy substring matching with role aliasing
 * Output: 1.0 (match) or 0.0 (no match)
 */
export function calculateAudienceSignal(user: User, event: Event): number {
  const role = user.role.toLowerCase();

  // Expand role with aliases (handles "CEO" matching "Founder" events)
  let expandedRole = role;
  for (const [key, aliases] of Object.entries(ROLE_ALIASES)) {
    if (role.includes(key) || aliases.some(a => role.includes(a))) {
      expandedRole += ` ${key} ${aliases.join(' ')}`;
    }
  }

  for (const aud of event.targetAudience) {
    const audLower = aud.toLowerCase();

    // Check if expanded role contains the audience term
    if (expandedRole.includes(audLower)) return 1.0;

    // Check reverse: audience contains role word
    for (const word of expandedRole.split(/\s+/)) {
      if (word.length > 2 && audLower.includes(word)) return 1.0;
    }
  }

  return 0.0;
}

export function calculateHistorySignal(user: User, event: Event): number {
  if (user.pastEventCategories.length === 0) return 0.5;
  const cat = event.category.toLowerCase();
  return user.pastEventCategories.some(c => c.toLowerCase() === cat) ? 1.0 : 0.0;
}

export function calculateLocationMultiplier(user: User, event: Event): number {
  return user.location.toLowerCase() === event.location.toLowerCase() ? 1.0 : 0.1;
}

export function calculateAllSignals(user: User, event: Event): ScoreBreakdown {
  return {
    vector: calculateVectorSignal(user, event),
    audience: calculateAudienceSignal(user, event),
    history: calculateHistorySignal(user, event),
    location: calculateLocationMultiplier(user, event),
  };
}
