/**
 * =============================================================================
 * SCORING ENGINE
 * =============================================================================
 *
 * The main recommendation engine that orchestrates scoring and explanation
 * generation. This module combines signals from signals.ts with the final
 * score formula and handles both user-centric and event-centric matching.
 *
 * SCORING FORMULA:
 * FinalScore = ((Vector × 0.35) + (Audience × 0.40) + (History × 0.25)) × Location × 100
 *
 * The formula produces a percentage score [0, 100] representing match quality:
 * - 80-100: Exceptional match (strong on all signals)
 * - 60-79:  Strong match (good alignment)
 * - 40-59:  Moderate match (partial alignment)
 * - 20-39:  Low match (limited fit)
 * - 0-19:   Poor match (likely location penalty or no role fit)
 */

import { User, Event, ScoreBreakdown, MatchResult, UserMatchResult } from '../types';
import { calculateAllSignals } from './signals';
import { generateExplanation, ApiProvider } from '../llm/client';

/**
 * Signal weights for the scoring formula.
 *
 * These weights reflect the relative importance of each signal:
 * - Audience (40%): Role fit is most critical - wrong audience = irrelevant event
 * - Vector (35%): Interest alignment matters, but less than role fit
 * - History (25%): Past behavior is predictive, but shouldn't dominate
 *
 * Note: Location is a multiplier (×1.0 or ×0.1), not a weighted signal.
 * This ensures different-city events get a dramatic penalty regardless of other scores.
 */
const WEIGHTS = {
  vector: 0.35,    // Interest alignment via cosine similarity
  audience: 0.40,  // Role-audience match (highest priority)
  history: 0.25,   // Past event category match
} as const;

/**
 * Calculates the final score from a score breakdown.
 *
 * Applies the weighted sum formula then multiplies by location and scales to 0-100.
 *
 * @param b - ScoreBreakdown containing all signal values
 * @returns Final score as integer percentage [0, 100]
 *
 * @example
 * // Perfect local match (role match, high vector, attended similar)
 * calculateFinalScore({ vector: 0.9, audience: 1.0, history: 1.0, location: 1.0 })
 * // = (0.9×0.35 + 1.0×0.40 + 1.0×0.25) × 1.0 × 100 = 97
 *
 * // Good match but different city (90% location penalty)
 * calculateFinalScore({ vector: 0.9, audience: 1.0, history: 1.0, location: 0.1 })
 * // = (0.9×0.35 + 1.0×0.40 + 1.0×0.25) × 0.1 × 100 = 10
 */
export function calculateFinalScore(b: ScoreBreakdown): number {
  // Apply weighted sum of the three main signals
  const raw = (
    b.vector * WEIGHTS.vector +
    b.audience * WEIGHTS.audience +
    b.history * WEIGHTS.history
  );

  // Apply location multiplier and scale to percentage
  // Round to integer for cleaner display
  return Math.round(raw * b.location * 100);
}

/**
 * Score a single user-event match.
 *
 * @param user - The user to match
 * @param event - The event to match
 * @param apiKey - Optional user-provided API key for LLM explanations
 * @param apiProvider - Which LLM provider to use (gemini, openai, anthropic)
 */
export async function scoreMatch(
  user: User,
  event: Event,
  apiKey?: string,
  apiProvider?: ApiProvider
): Promise<MatchResult> {
  const breakdown = calculateAllSignals(user, event);
  const total = calculateFinalScore(breakdown);
  const explanation = await generateExplanation(user, event, breakdown, total, apiKey, apiProvider);
  return { event, score: { total, breakdown }, explanation };
}

/**
 * Score a user for a specific event (event-centric view).
 *
 * @param user - The user to score
 * @param event - The target event
 * @param apiKey - Optional user-provided API key for LLM explanations
 */
export async function scoreUserForEvent(
  user: User,
  event: Event,
  apiKey?: string
): Promise<UserMatchResult> {
  const breakdown = calculateAllSignals(user, event);
  const total = calculateFinalScore(breakdown);
  const explanation = await generateExplanation(user, event, breakdown, total, apiKey);
  return { user, score: { total, breakdown }, explanation };
}

/**
 * Maximum number of events to process with local LLM.
 * Local models (LM Studio) run on user hardware and can be slow.
 * Limiting to top 5 provides good UX while avoiding timeout issues.
 */
const LOCAL_LLM_TOP_N = 5;

/**
 * Score all events for a user, sorted by score descending.
 *
 * This function handles two distinct paths based on the LLM provider:
 *
 * 1. CLOUD LLM PATH (Gemini, OpenAI, Anthropic):
 *    - All events scored in parallel using Promise.all()
 *    - Fast because cloud APIs handle concurrent requests well
 *
 * 2. LOCAL LLM PATH (LM Studio):
 *    - First calculates all scores without LLM calls
 *    - Sorts by score to identify top matches
 *    - Only top 5 get LLM-generated explanations (sequentially)
 *    - Remaining events use cache or template explanations
 *    - This prevents overwhelming local hardware with parallel requests
 *
 * @param user - The user to find matches for
 * @param events - List of events to score
 * @param apiKey - Optional user-provided API key for LLM explanations
 * @param apiProvider - Which LLM provider to use (gemini, openai, anthropic, lmstudio)
 * @returns Array of MatchResult objects sorted by score descending
 */
export async function scoreAllMatches(
  user: User,
  events: Event[],
  apiKey?: string,
  apiProvider?: ApiProvider
): Promise<MatchResult[]> {
  const isLocalLLM = apiProvider === 'lmstudio';

  // LOCAL LLM PATH: Sequential processing to avoid overwhelming local hardware
  if (isLocalLLM && apiKey) {
    // Step 1: Calculate all scores first (no LLM calls - fast)
    const scoredEvents = events.map(event => {
      const breakdown = calculateAllSignals(user, event);
      const total = calculateFinalScore(breakdown);
      return { event, breakdown, total };
    }).sort((a, b) => b.total - a.total);

    const results: MatchResult[] = [];

    // Step 2: Generate LLM explanations for top N matches only (sequential)
    // Sequential processing prevents local model queue overflow
    for (let i = 0; i < Math.min(LOCAL_LLM_TOP_N, scoredEvents.length); i++) {
      const { event, breakdown, total } = scoredEvents[i];
      const explanation = await generateExplanation(user, event, breakdown, total, apiKey, apiProvider);
      results.push({ event, score: { total, breakdown }, explanation });
    }

    // Step 3: Process remaining events with cache/template (no LLM)
    // These explanations come from pre-computed cache or score-aware templates
    for (let i = LOCAL_LLM_TOP_N; i < scoredEvents.length; i++) {
      const { event, breakdown, total } = scoredEvents[i];
      // No API key passed = use cache or template fallback
      const explanation = await generateExplanation(user, event, breakdown, total);
      results.push({ event, score: { total, breakdown }, explanation });
    }

    return results;
  }

  // CLOUD LLM PATH: Process all events in parallel (cloud APIs handle concurrency well)
  const matches = await Promise.all(events.map(e => scoreMatch(user, e, apiKey, apiProvider)));
  return matches.sort((a, b) => b.score.total - a.score.total);
}

/**
 * Score all users for an event, sorted by score descending.
 *
 * @param users - List of users to score
 * @param event - The target event
 * @param apiKey - Optional user-provided API key for LLM explanations
 */
export async function scoreAllUsersForEvent(
  users: User[],
  event: Event,
  apiKey?: string
): Promise<UserMatchResult[]> {
  const matches = await Promise.all(users.map(u => scoreUserForEvent(u, event, apiKey)));
  return matches.sort((a, b) => b.score.total - a.score.total);
}
