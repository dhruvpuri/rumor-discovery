import { NextRequest, NextResponse } from 'next/server';
import { getUserById } from '@/lib/data/users';
import { getAllEvents } from '@/lib/data/events';
import { scoreAllMatches } from '@/lib/scoring/engine';
import { getLastApiKeyError, clearApiKeyError, ApiProvider } from '@/lib/llm/client';

/**
 * POST /api/match
 *
 * Find matching events for a user.
 *
 * Request body:
 * - userId: string (required) - The user ID to find matches for
 * - apiKey: string (optional) - API key for personalized LLM explanations
 * - apiProvider: 'gemini' | 'openai' | 'anthropic' (optional, default: 'gemini')
 *
 * Response:
 * - user: User object
 * - matches: Array of MatchResult objects sorted by score descending
 * - apiKeyError: Error message if API key failed
 *
 * Explanation Resolution:
 * 1. If apiKey provided: Real-time LLM generation with specified provider
 * 2. If no apiKey: Check pre-computed cache
 * 3. If cache miss: Template-based fallback
 */
export async function POST(request: NextRequest) {
  const { userId, apiKey, apiProvider } = await request.json();

  if (!userId) {
    return NextResponse.json({ error: 'userId required' }, { status: 400 });
  }

  const user = getUserById(userId);
  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  // Clear any previous error before scoring
  clearApiKeyError();

  const matches = await scoreAllMatches(user, getAllEvents(), apiKey, apiProvider as ApiProvider);

  // Check if there was an API key error during scoring
  const apiKeyError = apiKey ? getLastApiKeyError() : null;

  return NextResponse.json({
    user,
    matches,
    apiKeyError, // null if no error, or error message string
  });
}
