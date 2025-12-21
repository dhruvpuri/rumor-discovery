/**
 * =============================================================================
 * USER-TO-EVENTS MATCHING API
 * =============================================================================
 *
 * This endpoint finds matching events for a given user using the recommendation
 * engine's hybrid scoring algorithm.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getUserById } from '@/lib/data/users';
import { getAllEvents } from '@/lib/data/events';
import { scoreAllMatches } from '@/lib/scoring/engine';
import { getLastApiKeyError, clearApiKeyError, ApiProvider } from '@/lib/llm/client';

/** Valid API provider values for type validation */
const VALID_PROVIDERS: ApiProvider[] = ['gemini', 'openai', 'anthropic', 'lmstudio'];

/**
 * POST /api/match
 *
 * Find matching events for a user using the recommendation engine.
 *
 * @requestBody {Object}
 * @property {string} userId - (Required) The user ID to find matches for
 * @property {string} [apiKey] - (Optional) API key for real-time LLM explanations
 * @property {string} [apiProvider] - (Optional) LLM provider: 'gemini' | 'openai' | 'anthropic' | 'lmstudio'
 *
 * @response {Object}
 * @property {User} user - The queried user object
 * @property {MatchResult[]} matches - Events sorted by score descending
 * @property {string|null} apiKeyError - Error message if LLM API key failed
 *
 * @explanation Resolution Order:
 * 1. If apiKey provided → Real-time LLM generation with specified provider
 * 2. If no apiKey and score ≥ 40% → Pre-computed cache lookup
 * 3. Fallback → Score-aware template explanation
 *
 * @example
 * // Request with API key for fresh LLM explanations
 * POST /api/match
 * { "userId": "u1", "apiKey": "sk-...", "apiProvider": "openai" }
 *
 * @example
 * // Request without API key (uses cache/templates)
 * POST /api/match
 * { "userId": "u1" }
 */
export async function POST(request: NextRequest) {
  try {
    // Parse request body with error handling for malformed JSON
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON in request body' },
        { status: 400 }
      );
    }

    const { userId, apiKey, apiProvider } = body;

    // Validate required parameter
    if (!userId) {
      return NextResponse.json(
        { error: 'userId is required' },
        { status: 400 }
      );
    }

    // Validate apiProvider if provided
    if (apiProvider && !VALID_PROVIDERS.includes(apiProvider)) {
      return NextResponse.json(
        { error: `Invalid apiProvider. Must be one of: ${VALID_PROVIDERS.join(', ')}` },
        { status: 400 }
      );
    }

    // Look up user
    const user = getUserById(userId);
    if (!user) {
      return NextResponse.json(
        { error: `User not found: ${userId}` },
        { status: 404 }
      );
    }

    // Clear any previous API key error before scoring
    clearApiKeyError();

    // Run the scoring engine to get all matches
    const matches = await scoreAllMatches(
      user,
      getAllEvents(),
      apiKey,
      apiProvider as ApiProvider
    );

    // Check if there was an API key error during LLM calls
    const apiKeyError = apiKey ? getLastApiKeyError() : null;

    return NextResponse.json({
      user,
      matches,
      apiKeyError,
    });

  } catch (error) {
    // Log error for debugging (in production, use proper logging)
    console.error('Error in /api/match:', error);

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
