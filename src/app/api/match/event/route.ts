import { NextRequest, NextResponse } from 'next/server';
import { getAllUsers } from '@/lib/data/users';
import { getEventById } from '@/lib/data/events';
import { scoreAllUsersForEvent } from '@/lib/scoring/engine';

/**
 * POST /api/match/event
 *
 * Find matching users for an event.
 *
 * Request body:
 * - eventId: string (required) - The event ID to find matches for
 * - apiKey: string (optional) - User's Gemini API key for personalized LLM explanations
 *
 * Response:
 * - event: Event object
 * - matches: Array of UserMatchResult objects sorted by score descending
 *
 * Explanation Resolution:
 * 1. If apiKey provided: Real-time LLM generation
 * 2. If no apiKey: Check pre-computed cache
 * 3. If cache miss: Template-based fallback
 */
export async function POST(request: NextRequest) {
  const { eventId, apiKey } = await request.json();

  if (!eventId) {
    return NextResponse.json({ error: 'eventId required' }, { status: 400 });
  }

  const event = getEventById(eventId);
  if (!event) {
    return NextResponse.json({ error: 'Event not found' }, { status: 404 });
  }

  const matches = await scoreAllUsersForEvent(getAllUsers(), event, apiKey);
  return NextResponse.json({ event, matches });
}
