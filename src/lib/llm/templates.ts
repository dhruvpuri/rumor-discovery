/**
 * =============================================================================
 * TEMPLATE-BASED EXPLANATION GENERATOR
 * =============================================================================
 *
 * Generates score-aware fallback explanations when LLM is unavailable or for
 * low-score matches where honesty is more valuable than polished prose.
 *
 * These templates are designed to be:
 * - Honest: Low scores get transparent explanations, not false enthusiasm
 * - Informative: Explains WHY the match quality is what it is
 * - Consistent: Predictable output for the same score range
 *
 * Used as the final fallback in the explanation resolution order:
 * 1. Real-time LLM (if API key provided)
 * 2. Pre-computed cache (if score >= 40%)
 * 3. These templates (always available)
 */

import { User, Event, ScoreBreakdown } from '../types';

/**
 * Score thresholds for template tone tiers.
 * Must align with thresholds in client.ts getToneTier() function.
 */
const SCORE_THRESHOLDS = {
  LOW: 30,      // Below this: candid about poor fit
  MODERATE: 50, // Below this: balanced, honest messaging
  GOOD: 70,     // Below this: positive but measured
  // 70+: enthusiastic, strong recommendation
} as const;

/**
 * Generates a template-based explanation for a user-event match.
 *
 * The tone and content adjust based on the match score to maintain honesty:
 * - Low scores (<30): Candid about why it's not a good fit
 * - Moderate scores (30-50): Balanced messaging
 * - Good scores (50-70): Positive with specific reasons
 * - High scores (70+): Enthusiastic recommendation
 *
 * @param user - The user being matched
 * @param event - The event being evaluated
 * @param breakdown - Individual signal values
 * @param total - Final score percentage [0, 100]
 * @returns Human-readable explanation string
 *
 * @example
 * // Low score due to location
 * generateTemplateExplanation(user, event, { location: 0.1, ... }, 8)
 * // Returns: "Different city (LA) - would require travel from NYC"
 *
 * @example
 * // High score with multiple strong signals
 * generateTemplateExplanation(user, event, { audience: 1.0, vector: 0.9, ... }, 85)
 * // Returns: "Perfect for your Tech Founder background. Highly aligned with your interests."
 */
export function generateTemplateExplanation(
  user: User,
  event: Event,
  breakdown: ScoreBreakdown,
  total: number
): string {
  // =========================================================================
  // LOW SCORE (< 30): Be honest about why it's not a great match
  // =========================================================================
  if (total < SCORE_THRESHOLDS.LOW) {
    // Location is the most obvious deal-breaker - mention it first
    if (breakdown.location < 1.0) {
      return `Different city (${event.location}) - would require travel from ${user.location}`;
    }
    // Role mismatch is the next most important factor
    if (breakdown.audience < 0.5) {
      return `This event targets a different audience than your ${user.role} background`;
    }
    // Generic low-score fallback - encourage exploration if curious
    return `Limited alignment with your profile - explore if curious about ${event.category.toLowerCase()}`;
  }

  // =========================================================================
  // MODERATE SCORE (30-50): Balanced, honest messaging
  // =========================================================================
  if (total < SCORE_THRESHOLDS.MODERATE) {
    // Different city but otherwise interesting
    if (breakdown.location < 1.0) {
      return `Interesting event in ${event.location}, but requires travel`;
    }
    // Has interest alignment but other factors are weak
    if (breakdown.vector >= 0.6) {
      return `Some alignment with your interests - worth considering`;
    }
    // Generic moderate-score fallback
    return `Moderate match - could be a networking opportunity`;
  }

  // =========================================================================
  // GOOD SCORE (50-70): Positive with specific reasons
  // =========================================================================
  if (total < SCORE_THRESHOLDS.GOOD) {
    const reasons: string[] = [];

    // Collect all positive signals
    if (breakdown.audience === 1.0) {
      reasons.push(`Targets your background as a ${user.role}`);
    }
    if (breakdown.vector >= 0.7) {
      reasons.push(`Aligns with your interests`);
    }
    if (breakdown.history === 1.0) {
      reasons.push(`Similar to events you've enjoyed`);
    }

    // Return up to 2 reasons, or generic positive message
    return reasons.length > 0
      ? reasons.slice(0, 2).join('. ') + '.'
      : 'Good networking opportunity for you';
  }

  // =========================================================================
  // HIGH SCORE (70+): Enthusiastic recommendation
  // =========================================================================
  const reasons: string[] = [];

  // Strong audience match gets top billing
  if (breakdown.audience === 1.0) {
    reasons.push(`Perfect for your ${user.role} background`);
  }

  // Vector similarity determines interest alignment messaging
  if (breakdown.vector >= 0.8) {
    reasons.push(`Highly aligned with your interests`);
  } else if (breakdown.vector >= 0.6) {
    reasons.push(`Great fit for your profile`);
  }

  // Past behavior reinforces the recommendation
  if (breakdown.history === 1.0) {
    reasons.push(`Similar to events you've loved`);
  }

  // Return up to 2 reasons, or generic enthusiastic message
  return reasons.length > 0
    ? reasons.slice(0, 2).join('. ') + '.'
    : 'Excellent match for you';
}
