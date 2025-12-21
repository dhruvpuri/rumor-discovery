/**
 * =============================================================================
 * EVENT-TO-USERS MATCHING API
 * =============================================================================
 *
 * This endpoint finds matching users for a given event using the recommendation
 * engine. This is the inverse of /api/match - useful for event organizers to
 * see who might be interested in their event.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getAllUsers } from '@/lib/data/users';
import { getEventById } from '@/lib/data/events';
import { scoreAllUsersForEvent } from '@/lib/scoring/engine';

/**
 * POST /api/match/event
 *
 * Find matching users for an event using the recommendation engine.
 *
 * @requestBody {Object}
 * @property {string} eventId - (Required) The event ID to find matches for
 * @property {string} [apiKey] - (Optional) API key for real-time LLM explanations
 *
 * @response {Object}
 * @property {Event} event - The queried event object
 * @property {UserMatchResult[]} matches - Users sorted by score descending
 *
 * @explanation Resolution Order:
 * 1. If apiKey provided → Real-time LLM generation
 * 2. If no apiKey and score ≥ 40% → Pre-computed cache lookup
 * 3. Fallback → Score-aware template explanation
 *
 * @example
 * POST /api/match/event
 * { "eventId": "e1" }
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

    const { eventId, apiKey } = body;

    // Validate required parameter
    if (!eventId) {
      return NextResponse.json(
        { error: 'eventId is required' },
        { status: 400 }
      );
    }

    // Look up event
    const event = getEventById(eventId);
    if (!event) {
      return NextResponse.json(
        { error: `Event not found: ${eventId}` },
        { status: 404 }
      );
    }

    // Run the scoring engine to find matching users
    const matches = await scoreAllUsersForEvent(getAllUsers(), event, apiKey);

    return NextResponse.json({ event, matches });

  } catch (error) {
    // Log error for debugging (in production, use proper logging)
    console.error('Error in /api/match/event:', error);

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
