/**
 * =============================================================================
 * COSINE SIMILARITY CALCULATION
 * =============================================================================
 *
 * Computes the cosine similarity between two 5D interest vectors.
 * This measures how similar a user's interests are to an event's characteristics.
 *
 * Formula: cos(θ) = (A · B) / (||A|| × ||B||)
 *
 * Where:
 * - A · B is the dot product of vectors A and B
 * - ||A|| is the magnitude (Euclidean norm) of vector A
 * - ||B|| is the magnitude (Euclidean norm) of vector B
 */

import { Vector5D } from '../types';

/**
 * Calculates the cosine similarity between two 5D vectors.
 *
 * Cosine similarity measures the angle between two vectors, ignoring magnitude.
 * This is ideal for comparing interest profiles where the direction of preferences
 * matters more than their absolute values.
 *
 * @param a - First 5D vector (typically user's interest vector)
 * @param b - Second 5D vector (typically event's characteristic vector)
 * @returns Similarity score in range [0, 1] where:
 *          - 1.0 = identical direction (perfect match)
 *          - 0.0 = orthogonal or zero vector (no similarity)
 *
 * @example
 * // Identical vectors
 * cosineSimilarity([1, 0, 0, 0, 0], [1, 0, 0, 0, 0]) // Returns 1.0
 *
 * // Orthogonal vectors (no overlap)
 * cosineSimilarity([1, 0, 0, 0, 0], [0, 1, 0, 0, 0]) // Returns 0.0
 *
 * // Similar but not identical
 * cosineSimilarity([0.8, 0.2, 0, 0, 0], [0.7, 0.3, 0, 0, 0]) // Returns ~0.99
 *
 * Note: Since our vectors only contain non-negative values (interest scores),
 * the result is always in [0, 1]. The clamping handles floating-point edge cases.
 */
export function cosineSimilarity(a: Vector5D, b: Vector5D): number {
  // Calculate dot product and magnitudes in a single pass for efficiency
  let dot = 0;   // A · B (dot product)
  let magA = 0;  // Sum of squares for ||A||
  let magB = 0;  // Sum of squares for ||B||

  for (let i = 0; i < 5; i++) {
    dot += a[i] * b[i];   // Accumulate dot product
    magA += a[i] * a[i];  // Accumulate squared components for magnitude
    magB += b[i] * b[i];
  }

  // Convert sum of squares to actual magnitudes
  magA = Math.sqrt(magA);
  magB = Math.sqrt(magB);

  // Handle edge case: zero vector has no direction, return 0 similarity
  if (magA === 0 || magB === 0) return 0;

  // Calculate cosine similarity and clamp to [0, 1] for floating-point safety
  // Note: With non-negative vector components, result is naturally in [0, 1]
  return Math.max(0, Math.min(1, dot / (magA * magB)));
}
