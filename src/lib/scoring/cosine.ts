import { Vector5D } from '../types';

export function cosineSimilarity(a: Vector5D, b: Vector5D): number {
  let dot = 0, magA = 0, magB = 0;
  for (let i = 0; i < 5; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  magA = Math.sqrt(magA);
  magB = Math.sqrt(magB);
  if (magA === 0 || magB === 0) return 0;
  return Math.max(0, Math.min(1, dot / (magA * magB)));
}
