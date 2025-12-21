/**
 * =============================================================================
 * SCORING SIGNALS CALCULATION
 * =============================================================================
 *
 * This module calculates the four individual signals that comprise the
 * recommendation score. Each signal measures a different aspect of user-event fit.
 *
 * SCORING FORMULA:
 * FinalScore = ((S_vec × 0.35) + (S_aud × 0.40) + (S_hist × 0.25)) × S_loc × 100
 *
 * SIGNALS:
 * - S_vec  (Vector):   Cosine similarity of interest vectors [0, 1]
 * - S_aud  (Audience): Binary role match with alias expansion {0, 1}
 * - S_hist (History):  Past event category match {0, 0.5, 1}
 * - S_loc  (Location): City match multiplier {0.1, 1.0}
 */

import { User, Event, ScoreBreakdown } from '../types';
import { cosineSimilarity } from './cosine';

/**
 * ROLE ALIASING SYSTEM
 *
 * Maps semantically equivalent professional roles to enable fuzzy matching.
 * This allows "CEO" users to match with events targeting "Founders", etc.
 *
 * How it works:
 * 1. User role is checked against all keys and their aliases
 * 2. If a match is found, ALL related terms are added to the search set
 * 3. Event's target audience is then checked against this expanded set
 *
 * @example
 * User role: "Tech CEO"
 * Matches: 'founder' alias list (contains 'ceo')
 * Expanded role: "tech ceo founder ceo entrepreneur owner cofounder"
 * Now matches events targeting: "Founders", "Entrepreneurs", "CEOs", etc.
 */
const ROLE_ALIASES: Record<string, string[]> = {
  'founder': ['ceo', 'entrepreneur', 'owner', 'cofounder'],
  'investor': ['vc', 'partner', 'angel', 'capital'],
  'creative': ['artist', 'designer', 'director', 'photographer'],
  'chef': ['restaurateur', 'culinary', 'cook'],
};

/**
 * Minimum word length for reverse matching to avoid false positives.
 * Words shorter than this are too common and would match incorrectly.
 *
 * Examples of why this matters:
 * - "a", "an", "in" appear in many words and would false-match
 * - "VC" (length 2) is meaningful and SHOULD match
 *
 * Set to 2 to allow important 2-letter terms like "VC", "DJ", "AI"
 */
const MIN_WORD_LENGTH_FOR_REVERSE_MATCH = 2;

/**
 * Calculates the vector similarity signal (S_vec).
 *
 * Uses cosine similarity between user's interest profile and event's
 * characteristic vector. Higher similarity = better interest alignment.
 *
 * Weight in final score: 35%
 *
 * @param user - User with 5D interest vector
 * @param event - Event with 5D characteristic vector
 * @returns Similarity score [0, 1]
 */
export function calculateVectorSignal(user: User, event: Event): number {
  return cosineSimilarity(user.vector, event.vector);
}

/**
 * Calculates the audience affinity signal (S_aud).
 *
 * Uses fuzzy substring matching with role aliasing to determine if
 * the user's professional role matches the event's target audience.
 *
 * Weight in final score: 40% (highest weight - role fit is most important)
 *
 * Algorithm:
 * 1. Convert user role to lowercase
 * 2. Expand role by adding aliases (e.g., CEO → CEO + founder + entrepreneur)
 * 3. For each target audience term in the event:
 *    a. Check if expanded role contains the audience term
 *    b. Check if audience term contains any role word (reverse match)
 * 4. Return 1.0 on first match, 0.0 if no matches
 *
 * @param user - User with professional role string
 * @param event - Event with targetAudience array
 * @returns Binary score: 1.0 (match) or 0.0 (no match)
 *
 * @example
 * // Direct match
 * user.role = "Tech Founder" → matches event targeting "Founders"
 *
 * // Alias match
 * user.role = "Startup CEO" → expands to include "founder" → matches "Founders"
 *
 * // Reverse match
 * user.role = "Creative Director" → "creative" matches event for "Creatives"
 */
export function calculateAudienceSignal(user: User, event: Event): number {
  const role = user.role.toLowerCase();

  // STEP 1: Expand role with semantic aliases
  // If user role contains any alias term, add the entire alias family
  let expandedRole = role;
  for (const [key, aliases] of Object.entries(ROLE_ALIASES)) {
    // Check if role contains the primary term OR any of its aliases
    if (role.includes(key) || aliases.some(a => role.includes(a))) {
      // Add the primary term and all aliases to the expanded role
      expandedRole += ` ${key} ${aliases.join(' ')}`;
    }
  }

  // STEP 2: Check each target audience term for matches
  for (const aud of event.targetAudience) {
    const audLower = aud.toLowerCase();

    // Forward match: Does expanded role contain the audience term?
    // Example: role="tech founder investor" contains audience="founder"
    if (expandedRole.includes(audLower)) return 1.0;

    // Reverse match: Does audience term contain any significant role word?
    // Example: audience="founders" contains role word="founder"
    // This catches plural forms and compound words
    for (const word of expandedRole.split(/\s+/)) {
      // Skip very short words to avoid false positives like "a" or "in"
      // But include meaningful short terms like "vc", "dj", "ai"
      if (word.length >= MIN_WORD_LENGTH_FOR_REVERSE_MATCH && audLower.includes(word)) {
        return 1.0;
      }
    }
  }

  // No match found between user role and event audience
  return 0.0;
}

/**
 * Calculates the history signal (S_hist).
 *
 * Measures how similar this event's category is to events the user
 * has attended in the past. Past behavior is a strong predictor of interest.
 *
 * Weight in final score: 25%
 *
 * @param user - User with pastEventCategories array
 * @param event - Event with category string
 * @returns Score: 1.0 (attended similar), 0.5 (cold start), 0.0 (no match)
 *
 * Cold Start Handling:
 * New users with no event history get 0.5 (neutral) rather than 0.0 (penalty)
 * This avoids penalizing new users who simply haven't attended events yet.
 */
export function calculateHistorySignal(user: User, event: Event): number {
  // Cold start: No history data, use neutral score
  if (user.pastEventCategories.length === 0) return 0.5;

  // Check for exact category match (case-insensitive)
  const cat = event.category.toLowerCase();
  return user.pastEventCategories.some(c => c.toLowerCase() === cat) ? 1.0 : 0.0;
}

/**
 * Calculates the location multiplier (S_loc).
 *
 * This is a MULTIPLIER, not an additive signal. Different-city events
 * receive a 90% penalty (×0.1) since travel is a significant barrier.
 *
 * NOT weighted with other signals - applied as final multiplier.
 *
 * @param user - User with location string (city)
 * @param event - Event with location string (city)
 * @returns Multiplier: 1.0 (same city) or 0.1 (different city = 90% penalty)
 *
 * @example
 * // Same city: Full score retained
 * user in "NYC", event in "NYC" → ×1.0
 *
 * // Different city: Heavy penalty
 * user in "NYC", event in "LA" → ×0.1 (90% reduction)
 */
export function calculateLocationMultiplier(user: User, event: Event): number {
  // Location penalty constant: 90% reduction for different cities
  const DIFFERENT_CITY_MULTIPLIER = 0.1;

  return user.location.toLowerCase() === event.location.toLowerCase()
    ? 1.0
    : DIFFERENT_CITY_MULTIPLIER;
}

/**
 * Calculates all four scoring signals in one call.
 *
 * This is the main entry point for signal calculation. Returns a
 * ScoreBreakdown object containing all individual signal values.
 *
 * @param user - User to score
 * @param event - Event to score against
 * @returns ScoreBreakdown with vector, audience, history, and location signals
 */
export function calculateAllSignals(user: User, event: Event): ScoreBreakdown {
  return {
    vector: calculateVectorSignal(user, event),
    audience: calculateAudienceSignal(user, event),
    history: calculateHistorySignal(user, event),
    location: calculateLocationMultiplier(user, event),
  };
}
