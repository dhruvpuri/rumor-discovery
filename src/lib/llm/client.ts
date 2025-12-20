import { User, Event, ScoreBreakdown } from '../types';
import { generateTemplateExplanation } from './templates';
import { getCachedExplanation } from '../data/explanations-cache';

export type ApiProvider = 'gemini' | 'openai' | 'anthropic';

// Track API key errors to show user feedback
let lastApiKeyError: string | null = null;

export function getLastApiKeyError(): string | null {
  return lastApiKeyError;
}

export function clearApiKeyError(): void {
  lastApiKeyError = null;
}

function handleApiError(status: number, errorMessage: string): void {
  if (status === 400) {
    lastApiKeyError = 'Invalid API key format or request';
  } else if (status === 401 || status === 403) {
    lastApiKeyError = 'API key is invalid or unauthorized';
  } else if (status === 429) {
    lastApiKeyError = 'Rate limit exceeded - try again later';
  } else {
    lastApiKeyError = `API error: ${errorMessage}`;
  }
}

async function callGemini(prompt: string, apiKey: string): Promise<string> {
  const res = await fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 100, temperature: 0.7 },
      }),
      signal: AbortSignal.timeout(10000),
    }
  );

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    handleApiError(res.status, errorData?.error?.message || `HTTP ${res.status}`);
    throw new Error(lastApiKeyError || 'Gemini API error');
  }

  lastApiKeyError = null;
  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

async function callOpenAI(prompt: string, apiKey: string): Promise<string> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: 'Respond with exactly one sentence, max 15 words.' },
        { role: 'user', content: prompt },
      ],
      max_tokens: 50,
      temperature: 0.7,
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    handleApiError(res.status, errorData?.error?.message || `HTTP ${res.status}`);
    throw new Error(lastApiKeyError || 'OpenAI API error');
  }

  lastApiKeyError = null;
  const data = await res.json();
  return data.choices?.[0]?.message?.content || '';
}

async function callAnthropic(prompt: string, apiKey: string): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-3-haiku-20240307',
      max_tokens: 50,
      messages: [
        { role: 'user', content: `Respond with exactly one sentence, max 15 words.\n\n${prompt}` },
      ],
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    handleApiError(res.status, errorData?.error?.message || `HTTP ${res.status}`);
    throw new Error(lastApiKeyError || 'Anthropic API error');
  }

  lastApiKeyError = null;
  const data = await res.json();
  return data.content?.[0]?.text || '';
}

async function callLLM(prompt: string, apiKey: string, provider: ApiProvider): Promise<string> {
  switch (provider) {
    case 'openai':
      return callOpenAI(prompt, apiKey);
    case 'anthropic':
      return callAnthropic(prompt, apiKey);
    case 'gemini':
    default:
      return callGemini(prompt, apiKey);
  }
}

function buildPrompt(user: User, event: Event, breakdown: ScoreBreakdown, total: number): string {
  return `Write ONE sentence (max 15 words) explaining why "${event.title}" matches ${user.name} (${user.role}).
Score: ${total}%. Role match: ${breakdown.audience === 1 ? 'Yes' : 'No'}. Same city: ${breakdown.location === 1 ? 'Yes' : 'No'}.`;
}

/**
 * Generates a personalized explanation for why an event matches a user.
 *
 * Resolution order:
 * 1. If API key provided: Call LLM with user's key and provider
 * 2. If no API key: Check pre-computed cache
 * 3. Fallback: Template-based explanation
 */
export async function generateExplanation(
  user: User,
  event: Event,
  breakdown: ScoreBreakdown,
  total: number,
  apiKey?: string,
  apiProvider: ApiProvider = 'gemini'
): Promise<string> {
  try {
    // If user provides their own API key, call LLM directly
    if (apiKey) {
      const prompt = buildPrompt(user, event, breakdown, total);
      const response = await callLLM(prompt, apiKey, apiProvider);
      if (response.trim()) return response.trim();
    }

    // If no API key, check cache first (but only for decent scores)
    // For low scores, use templates which are score-aware and honest
    if (!apiKey && total >= 40) {
      const cached = getCachedExplanation(user.id, event.id);
      if (cached) return cached;
    }
  } catch (e) {
    console.error('LLM error:', e);
  }

  // Fallback: template-based explanation
  return generateTemplateExplanation(user, event, breakdown, total);
}
