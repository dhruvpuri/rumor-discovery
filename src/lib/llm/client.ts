/**
 * =============================================================================
 * LLM CLIENT - MULTI-PROVIDER EXPLANATION GENERATION
 * =============================================================================
 *
 * This module handles communication with various LLM providers to generate
 * personalized explanations for user-event matches.
 *
 * SUPPORTED PROVIDERS:
 * - Gemini (Google) - gemini-1.5-flash model
 * - OpenAI - gpt-4o-mini model
 * - Anthropic - claude-3-haiku model
 * - LM Studio - Local models via OpenAI-compatible API
 *
 * EXPLANATION RESOLUTION ORDER:
 * 1. If API key provided → Call LLM with user's key
 * 2. If no API key and score >= 40% → Use pre-computed cache
 * 3. Fallback → Use score-aware template
 *
 * PROMPT ENGINEERING FEATURES:
 * - Tone calibration based on score tiers
 * - Few-shot examples for each tone tier
 * - Strict output constraints (1 sentence, max 18 words)
 * - Signal breakdown included for context
 */

import { User, Event, ScoreBreakdown } from '../types';
import { generateTemplateExplanation } from './templates';
import { getCachedExplanation } from '../data/explanations-cache';

/** Supported LLM API providers */
export type ApiProvider = 'gemini' | 'openai' | 'anthropic' | 'lmstudio';

// =============================================================================
// API ERROR STATE MANAGEMENT
// =============================================================================
// Note: This uses module-level state which is acceptable for this demo but
// would need refactoring for production (use request-scoped error handling).

/**
 * Stores the last API key error message for display to users.
 * Reset before each scoring operation via clearApiKeyError().
 *
 * @internal
 */
let lastApiKeyError: string | null = null;

/**
 * Returns the last API key error that occurred during LLM calls.
 * Used by API routes to include error feedback in responses.
 */
export function getLastApiKeyError(): string | null {
  return lastApiKeyError;
}

/**
 * Clears any stored API key error.
 * Called at the start of each scoring operation to reset state.
 */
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

async function callGemini(prompt: string, apiKey: string, systemPrompt: string): Promise<string> {
  const res = await fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 60, temperature: 0.7 },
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

async function callOpenAI(prompt: string, apiKey: string, systemPrompt: string): Promise<string> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt },
      ],
      max_tokens: 60,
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

async function callAnthropic(prompt: string, apiKey: string, systemPrompt: string): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-3-haiku-20240307',
      max_tokens: 60,
      system: systemPrompt,
      messages: [
        { role: 'user', content: prompt },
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

async function callLMStudio(prompt: string, systemPrompt: string): Promise<string> {
  // LM Studio runs OpenAI-compatible API at localhost:1234
  // Simplified system prompt for local models that may struggle with complex instructions
  const localSystemPrompt = `${systemPrompt}

CRITICAL: Output ONLY the explanation sentence. No reasoning, no thinking tags, no preamble.`;

  let res: Response;
  try {
    res = await fetch('http://localhost:1234/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'local-model', // LM Studio ignores this, uses loaded model
        messages: [
          { role: 'system', content: localSystemPrompt },
          { role: 'user', content: prompt },
        ],
        max_tokens: 100,
        temperature: 0.7,
      }),
      signal: AbortSignal.timeout(120000), // 2 min timeout for local models
    });
  } catch {
    // fetch throws TypeError on connection failure (LM Studio not running)
    lastApiKeyError = 'LM Studio not running - start it at localhost:1234';
    throw new Error(lastApiKeyError);
  }

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    handleApiError(res.status, errorData?.error?.message || `HTTP ${res.status}`);
    throw new Error(lastApiKeyError || 'LM Studio error');
  }

  lastApiKeyError = null;
  const data = await res.json();
  let content = data.choices?.[0]?.message?.content || '';

  // Qwen3 models output <think>...</think> tags - strip them
  // First: complete tags with closing </think>
  content = content.replace(/<think>[\s\S]*?<\/think>/g, '');
  // Second: incomplete tags (response cut off before closing tag)
  content = content.replace(/<think>[\s\S]*/g, '');
  content = content.trim();

  return content;
}

async function callLLM(prompt: string, apiKey: string, provider: ApiProvider, systemPrompt: string): Promise<string> {
  switch (provider) {
    case 'openai':
      return callOpenAI(prompt, apiKey, systemPrompt);
    case 'anthropic':
      return callAnthropic(prompt, apiKey, systemPrompt);
    case 'lmstudio':
      return callLMStudio(prompt, systemPrompt); // No API key needed for local
    case 'gemini':
    default:
      return callGemini(prompt, apiKey, systemPrompt);
  }
}

// =============================================================================
// PROMPT ENGINEERING: Tone Calibration & Few-Shot Examples
// =============================================================================

/**
 * Score thresholds for LLM tone calibration.
 * These define the boundaries between tone tiers:
 *
 * - EXCEPTIONAL (80-100): Top-tier matches deserving enthusiastic language
 * - STRONG (60-79): Good matches with confident, warm language
 * - MODERATE (40-59): Partial alignment, balanced and honest language
 * - EXPLORATORY (0-39): Low matches, candid and transparent language
 *
 * Why these specific thresholds?
 * - 80+: Only ~10% of matches reach this - truly exceptional
 * - 60+: Top quartile - solid recommendations
 * - 40+: Above median - worth considering
 * - <40: Below median - be honest about limitations
 */
const TONE_THRESHOLDS = {
  EXCEPTIONAL: 80,  // Top tier matches
  STRONG: 60,       // Good matches
  MODERATE: 40,     // Partial alignment
  // Below 40: Exploratory (low matches)
} as const;

/** Tone tier types for type-safety */
type ToneTier = 'exceptional' | 'strong' | 'moderate' | 'exploratory';

/**
 * Determines the appropriate tone tier based on match score.
 *
 * The tone tier guides the LLM's writing style:
 * - exceptional: Confident, enthusiastic - "A rare convergence..."
 * - strong: Warm, assured - "Strong alignment..."
 * - moderate: Balanced, honest - "Some overlap..."
 * - exploratory: Candid, transparent - "Outside your usual focus..."
 *
 * @param total - Final match score percentage [0, 100]
 * @returns Object with tier name and instruction for the LLM
 */
function getToneTier(total: number): { tier: ToneTier; instruction: string } {
  if (total >= TONE_THRESHOLDS.EXCEPTIONAL) {
    return {
      tier: 'exceptional',
      instruction: 'Use confident, enthusiastic language. This is a standout match worth highlighting.'
    };
  } else if (total >= TONE_THRESHOLDS.STRONG) {
    return {
      tier: 'strong',
      instruction: 'Use warm, assured language. This is a solid recommendation.'
    };
  } else if (total >= TONE_THRESHOLDS.MODERATE) {
    return {
      tier: 'moderate',
      instruction: 'Use balanced, honest language. Acknowledge partial alignment without overselling.'
    };
  } else {
    return {
      tier: 'exploratory',
      instruction: 'Use candid, transparent language. Frame as discovery opportunity, not strong match.'
    };
  }
}

/**
 * Returns calibrated few-shot examples based on the match tier.
 * Examples demonstrate the expected tone and quality for each score range.
 */
function getFewShotExamples(tier: 'exceptional' | 'strong' | 'moderate' | 'exploratory'): string {
  const exampleSets = {
    exceptional: `EXAMPLES (match this quality):
- "A rare convergence of your design expertise and hospitality innovation, hosted in your city."
- "Curated specifically for creative directors exploring luxury brand partnerships."`,

    strong: `EXAMPLES (match this quality):
- "Strong alignment between your fashion background and this emerging designer showcase."
- "Relevant to your work in brand strategy, featuring speakers from adjacent industries."`,

    moderate: `EXAMPLES (match this quality):
- "Some overlap with your interests, offering a window into the wellness hospitality space."
- "Partial alignment with your background, worth exploring if the topic intrigues you."`,

    exploratory: `EXAMPLES (match this quality):
- "Outside your usual focus, but could offer fresh perspective on emerging trends."
- "A stretch from your core interests, best suited if actively expanding horizons."`
  };

  return exampleSets[tier];
}

/**
 * Builds the system prompt establishing voice, constraints, and quality standards.
 * Used by OpenAI, Anthropic, and LM Studio (chat-based APIs).
 * Exported for use by cache generation script.
 */
export function buildSystemPrompt(total: number): string {
  const { instruction } = getToneTier(total);

  return `You are a sophisticated concierge for an exclusive event discovery platform. Craft personalized, compelling explanations for why specific events match individual users.

VOICE: Refined, intelligent, never generic. Write like a trusted advisor who knows both the person and the event.

CONSTRAINTS:
- Exactly ONE sentence, maximum 18 words
- No quotes, no em-dashes, no exclamation marks
- Never start with "This event" or "You"
- Never use generic phrases like "perfect for you" or "great opportunity"

TONE: ${instruction}

Respond with only the explanation sentence, nothing else.`;
}

/**
 * Builds the user prompt with rich context for generating personalized explanations.
 * Includes the scoring formula breakdown so LLM understands WHY the score is what it is.
 * Exported for use by cache generation script.
 */
export function buildPrompt(user: User, event: Event, breakdown: ScoreBreakdown, total: number): string {
  const { tier } = getToneTier(total);

  // Calculate weighted contributions to help LLM understand what drove the score
  const audienceContrib = Math.round(breakdown.audience * 40);  // 40% weight
  const vectorContrib = Math.round(breakdown.vector * 35);      // 35% weight
  const historyContrib = Math.round(breakdown.history * 25);    // 25% weight
  const locationPenalty = breakdown.location < 1 ? ' (90% penalty: different city)' : '';

  // Build explanation of each signal with its contribution
  const signalDetails: string[] = [];

  // Audience signal (40% weight) - most important
  if (breakdown.audience === 1) {
    signalDetails.push(`Role Match (+${audienceContrib}%): Event targets ${user.role}s directly`);
  } else if (breakdown.audience >= 0.5) {
    signalDetails.push(`Partial Role (+${audienceContrib}%): Some overlap with ${user.role}`);
  } else {
    signalDetails.push(`Role Gap (+${audienceContrib}%): Event targets different audience`);
  }

  // Vector signal (35% weight) - interest alignment
  if (breakdown.vector >= 0.8) {
    signalDetails.push(`Strong Interests (+${vectorContrib}%): Aligns with user's interests`);
  } else if (breakdown.vector >= 0.5) {
    signalDetails.push(`Some Interests (+${vectorContrib}%): Partial interest overlap`);
  } else {
    signalDetails.push(`Interest Gap (+${vectorContrib}%): Outside usual interests`);
  }

  // History signal (25% weight)
  if (breakdown.history === 1) {
    signalDetails.push(`Past Events (+${historyContrib}%): Similar to attended events`);
  } else if (breakdown.history >= 0.5) {
    signalDetails.push(`Some History (+${historyContrib}%): Related categories`);
  } else {
    signalDetails.push(`New Category (+${historyContrib}%): Different from past events`);
  }

  // Location - multiplier not additive
  if (breakdown.location < 1) {
    signalDetails.push(`Location (×0.1): Event in ${event.location}, user in ${user.location}`);
  } else {
    signalDetails.push(`Location (×1.0): Same city - ${user.location}`);
  }

  const examples = getFewShotExamples(tier);

  return `PERSON: ${user.name}, ${user.role} based in ${user.location}
Past interests: ${user.pastEventCategories.slice(0, 3).join(', ') || 'general'}

EVENT: "${event.title}" (${event.category})
Location: ${event.location} | Target: ${event.targetAudience.slice(0, 2).join(', ')}

SCORING FORMULA: (Audience×40% + Interests×35% + History×25%) × Location
BREAKDOWN (Total: ${total}%${locationPenalty}):
${signalDetails.map(s => '• ' + s).join('\n')}

${examples}

Based on this breakdown, write ONE sentence (max 18 words) explaining the match. Focus on the STRONGEST contributing signal${total < 40 ? ' or honestly explain the gap' : ''}:`;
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
      const systemPrompt = buildSystemPrompt(total);
      const response = await callLLM(prompt, apiKey, apiProvider, systemPrompt);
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
