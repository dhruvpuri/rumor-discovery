/**
 * Score Distribution Validation Script
 *
 * Computes scores for ALL user-event combinations and validates
 * that the distribution matches target percentages.
 *
 * Target Distribution:
 * - 80-100: ~10%
 * - 50-79: ~25%
 * - 20-49: ~30%
 * - 1-19: ~25%
 * - <5: ~10%
 *
 * Run with: npx tsx scripts/validate-scores.ts
 */

import { USERS, getAllUsers } from '../src/lib/data/users';
import { EVENTS, getAllEvents } from '../src/lib/data/events';
import { calculateAllSignals } from '../src/lib/scoring/signals';
import { calculateFinalScore } from '../src/lib/scoring/engine';
import { User, Event, ScoreBreakdown } from '../src/lib/types';

interface ScoreEntry {
  userId: string;
  eventId: string;
  score: number;
  breakdown: ScoreBreakdown;
}

interface DistributionBucket {
  label: string;
  min: number;
  max: number;
  target: number;
  tolerance: number;
  count: number;
  percentage: number;
}

// Target distribution buckets with tolerance (+/- percentage points)
const TARGET_DISTRIBUTION: Omit<DistributionBucket, 'count' | 'percentage'>[] = [
  { label: '80-100 (Excellent)', min: 80, max: 100, target: 10, tolerance: 5 },
  { label: '50-79 (Good)', min: 50, max: 79, target: 25, tolerance: 10 },
  { label: '20-49 (Moderate)', min: 20, max: 49, target: 30, tolerance: 10 },
  { label: '1-19 (Low)', min: 1, max: 19, target: 25, tolerance: 10 },
  { label: '<5 (Poor)', min: 0, max: 4, target: 10, tolerance: 5 },
];

function computeAllScores(users: User[], events: Event[]): ScoreEntry[] {
  const scores: ScoreEntry[] = [];

  for (const user of users) {
    for (const event of events) {
      const breakdown = calculateAllSignals(user, event);
      const score = calculateFinalScore(breakdown);
      scores.push({
        userId: user.id,
        eventId: event.id,
        score,
        breakdown,
      });
    }
  }

  return scores;
}

function analyzeDistribution(scores: ScoreEntry[]): DistributionBucket[] {
  const total = scores.length;

  return TARGET_DISTRIBUTION.map(bucket => {
    const count = scores.filter(s => s.score >= bucket.min && s.score <= bucket.max).length;
    const percentage = (count / total) * 100;

    return {
      ...bucket,
      count,
      percentage,
    };
  });
}

function computeStatistics(scores: ScoreEntry[]) {
  const scoreValues = scores.map(s => s.score);
  const sorted = [...scoreValues].sort((a, b) => a - b);

  const mean = scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length;
  const median = sorted[Math.floor(sorted.length / 2)];
  const min = sorted[0];
  const max = sorted[sorted.length - 1];

  // Standard deviation
  const squaredDiffs = scoreValues.map(s => Math.pow(s - mean, 2));
  const variance = squaredDiffs.reduce((a, b) => a + b, 0) / scoreValues.length;
  const stdDev = Math.sqrt(variance);

  // Percentiles
  const p25 = sorted[Math.floor(sorted.length * 0.25)];
  const p75 = sorted[Math.floor(sorted.length * 0.75)];
  const p90 = sorted[Math.floor(sorted.length * 0.90)];

  return { mean, median, min, max, stdDev, p25, p75, p90 };
}

function validateDistribution(distribution: DistributionBucket[]): { passed: boolean; issues: string[] } {
  const issues: string[] = [];

  for (const bucket of distribution) {
    const lowerBound = bucket.target - bucket.tolerance;
    const upperBound = bucket.target + bucket.tolerance;

    if (bucket.percentage < lowerBound || bucket.percentage > upperBound) {
      issues.push(
        `${bucket.label}: ${bucket.percentage.toFixed(1)}% (target: ${bucket.target}% +/- ${bucket.tolerance}%)`
      );
    }
  }

  return { passed: issues.length === 0, issues };
}

function printScoreMatrix(scores: ScoreEntry[], users: User[], events: Event[]) {
  console.log('\n=== Score Matrix (User x Event) ===\n');

  // Header row
  const header = ['User'.padEnd(20), ...events.map(e => e.id.padStart(5))].join(' | ');
  console.log(header);
  console.log('-'.repeat(header.length));

  // Score rows
  for (const user of users) {
    const userScores = events.map(event => {
      const entry = scores.find(s => s.userId === user.id && s.eventId === event.id);
      return (entry?.score ?? 0).toString().padStart(5);
    });
    console.log([user.name.substring(0, 20).padEnd(20), ...userScores].join(' | '));
  }
}

function printTopAndBottomMatches(scores: ScoreEntry[], users: User[], events: Event[]) {
  const sorted = [...scores].sort((a, b) => b.score - a.score);

  console.log('\n=== Top 10 Matches ===\n');
  for (const entry of sorted.slice(0, 10)) {
    const user = users.find(u => u.id === entry.userId)!;
    const event = events.find(e => e.id === entry.eventId)!;
    console.log(
      `${entry.score.toString().padStart(3)}%  ${user.name.padEnd(20)} -> ${event.title}`
    );
  }

  console.log('\n=== Bottom 10 Matches ===\n');
  for (const entry of sorted.slice(-10).reverse()) {
    const user = users.find(u => u.id === entry.userId)!;
    const event = events.find(e => e.id === entry.eventId)!;
    console.log(
      `${entry.score.toString().padStart(3)}%  ${user.name.padEnd(20)} -> ${event.title}`
    );
  }
}

async function main() {
  console.log('========================================');
  console.log('   SCORE DISTRIBUTION VALIDATION');
  console.log('========================================\n');

  const users = getAllUsers();
  const events = getAllEvents();

  console.log(`Users: ${users.length}`);
  console.log(`Events: ${events.length}`);
  console.log(`Total combinations: ${users.length * events.length}\n`);

  // Compute all scores
  console.log('Computing scores for all user-event combinations...\n');
  const scores = computeAllScores(users, events);

  // Print statistics
  const stats = computeStatistics(scores);
  console.log('=== Score Statistics ===\n');
  console.log(`Mean:     ${stats.mean.toFixed(2)}`);
  console.log(`Median:   ${stats.median}`);
  console.log(`Std Dev:  ${stats.stdDev.toFixed(2)}`);
  console.log(`Min:      ${stats.min}`);
  console.log(`Max:      ${stats.max}`);
  console.log(`P25:      ${stats.p25}`);
  console.log(`P75:      ${stats.p75}`);
  console.log(`P90:      ${stats.p90}`);

  // Print distribution
  const distribution = analyzeDistribution(scores);
  console.log('\n=== Score Distribution ===\n');
  console.log('Bucket'.padEnd(25) + 'Count'.padStart(8) + 'Actual'.padStart(10) + 'Target'.padStart(10));
  console.log('-'.repeat(53));

  for (const bucket of distribution) {
    const status = Math.abs(bucket.percentage - bucket.target) <= bucket.tolerance ? '[OK]' : '[!]';
    console.log(
      bucket.label.padEnd(25) +
      bucket.count.toString().padStart(8) +
      `${bucket.percentage.toFixed(1)}%`.padStart(10) +
      `${bucket.target}%`.padStart(10) +
      ` ${status}`
    );
  }

  // Validate distribution
  const validation = validateDistribution(distribution);
  console.log('\n=== Validation Result ===\n');

  if (validation.passed) {
    console.log('SUCCESS: Score distribution matches target ranges.');
  } else {
    console.log('WARNING: Some buckets are outside target ranges:');
    validation.issues.forEach(issue => console.log(`  - ${issue}`));
  }

  // Print score matrix
  printScoreMatrix(scores, users, events);

  // Print top and bottom matches
  printTopAndBottomMatches(scores, users, events);

  // Export summary for cache generation
  console.log('\n=== Cache Generation Summary ===\n');
  console.log(`Total entries needed: ${scores.length}`);
  console.log('Cache key format: "{userId}:{eventId}"');

  // Return exit code based on validation
  process.exit(validation.passed ? 0 : 1);
}

main().catch(console.error);
