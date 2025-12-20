import { User, Event, ScoreBreakdown } from '../types';

export function generateTemplateExplanation(
  user: User, event: Event, breakdown: ScoreBreakdown, total: number
): string {
  // Low score explanations - be honest about why it's not a great match
  if (total < 30) {
    if (breakdown.location < 1.0) {
      return `Different city (${event.location}) - would require travel from ${user.location}`;
    }
    if (breakdown.audience < 0.5) {
      return `This event targets a different audience than your ${user.role} background`;
    }
    return `Limited alignment with your profile - explore if curious about ${event.category.toLowerCase()}`;
  }

  // Medium score (30-50) - balanced messaging
  if (total < 50) {
    if (breakdown.location < 1.0) {
      return `Interesting event in ${event.location}, but requires travel`;
    }
    if (breakdown.vector >= 0.6) {
      return `Some alignment with your interests - worth considering`;
    }
    return `Moderate match - could be a networking opportunity`;
  }

  // Good score (50-70)
  if (total < 70) {
    const reasons: string[] = [];
    if (breakdown.audience === 1.0) reasons.push(`Targets your background as a ${user.role}`);
    if (breakdown.vector >= 0.7) reasons.push(`Aligns with your interests`);
    if (breakdown.history === 1.0) reasons.push(`Similar to events you've enjoyed`);
    return reasons.length > 0 ? reasons.slice(0, 2).join('. ') + '.' : 'Good networking opportunity for you';
  }

  // High score (70+) - enthusiastic
  const reasons: string[] = [];
  if (breakdown.audience === 1.0) reasons.push(`Perfect for your ${user.role} background`);
  if (breakdown.vector >= 0.8) reasons.push(`Highly aligned with your interests`);
  else if (breakdown.vector >= 0.6) reasons.push(`Great fit for your profile`);
  if (breakdown.history === 1.0) reasons.push(`Similar to events you've loved`);
  return reasons.length > 0 ? reasons.slice(0, 2).join('. ') + '.' : 'Excellent match for you';
}
