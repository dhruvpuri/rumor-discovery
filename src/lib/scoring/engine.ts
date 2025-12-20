import { User, Event, ScoreBreakdown, MatchResult, UserMatchResult } from '../types';
import { calculateAllSignals } from './signals';
import { generateExplanation, ApiProvider } from '../llm/client';

const WEIGHTS = { vector: 0.35, audience: 0.40, history: 0.25 };

export function calculateFinalScore(b: ScoreBreakdown): number {
  const raw = b.vector * WEIGHTS.vector + b.audience * WEIGHTS.audience + b.history * WEIGHTS.history;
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
 * Score all events for a user, sorted by score descending.
 *
 * @param user - The user to find matches for
 * @param events - List of events to score
 * @param apiKey - Optional user-provided API key for LLM explanations
 * @param apiProvider - Which LLM provider to use (gemini, openai, anthropic)
 */
export async function scoreAllMatches(
  user: User,
  events: Event[],
  apiKey?: string,
  apiProvider?: ApiProvider
): Promise<MatchResult[]> {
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
