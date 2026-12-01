# Rumor Discovery Engine

Event recommendation system using weighted hybrid scoring with 5D vector embeddings, role aliasing, and pre-computed explanations.

## Quick Start

```bash
npm install
npm run dev
# Open http://localhost:3000
```

No API key required! The demo uses 1,000 pre-computed explanations.

## Features

- **25 User Personas** across Tech, Creative, Hospitality, Wellness, Finance, and Entertainment
- **40 Curated Events** in NYC and LA
- **1,000 Pre-computed Explanations** - works instantly without any API setup
- **Multi-Provider LLM Support** - Gemini, OpenAI, Anthropic, or LM Studio (local) for fresh explanations
- **Formula-Aware Prompts** - LLM receives full scoring breakdown to generate accurate explanations
- **Role Aliasing** - CEO matches Founder events, VC matches Investor events, etc.
- **Search & Filter** - find events by keyword, category, location, or score threshold
- **Interactive Explainer** - "How Discovery Works" panel explains the scoring algorithm
- **Error Feedback** - clear messages when API keys fail with graceful fallback

## Scoring Formula

```
FinalScore = ((Vector x 0.35) + (Audience x 0.40) + (History x 0.25)) x Location x 100
```

| Signal | Weight | Description |
|--------|--------|-------------|
| Audience | 40% | Does the event target this user's role? (with aliasing) |
| Vector | 35% | Cosine similarity of 5D interest vectors |
| History | 25% | Has the user attended similar events? |
| Location | x1.0 / x0.1 | Same city vs different city |

## Role Aliasing

Semantically similar roles are matched automatically:

| Primary Role | Aliases |
|--------------|---------|
| Founder | CEO, Entrepreneur, Owner, Cofounder |
| Investor | VC, Partner, Angel, Capital |
| Creative | Artist, Designer, Director, Photographer |
| Chef | Restaurateur, Culinary, Cook |

**Example:** A "VC Partner" user will match events targeting "Investors".

## Search & Filter

The UI provides multiple ways to find events:

| Filter | Options | Description |
|--------|---------|-------------|
| **Search** | Free text | Searches title, description, category, target audience |
| **Category** | Business, Nightlife, Wellness, Hospitality, Art, Creative, Tech | Filter by event type |
| **Location** | NYC, LA | Filter by city |
| **Score** | All, 30%+, 50%+, 70%+ | Show only high-quality matches |

Filters can be combined and cleared with one click.

## API Endpoints

| Endpoint | Method | Body | Description |
|----------|--------|------|-------------|
| `/api/users` | GET | - | List all 25 user personas |
| `/api/match` | POST | `{ userId, apiKey?, apiProvider? }` | Get ranked events for a user |
| `/api/match/event` | POST | `{ eventId, apiKey? }` | Get ranked users for an event |

**Parameters:**
- `apiKey` (optional) - Your LLM API key for fresh explanations
- `apiProvider` (optional, `/api/match` only) - `"gemini"`, `"openai"`, `"anthropic"`, or `"lmstudio"` (default: `"gemini"`)

`/api/match/event` ignores `apiProvider`: it reads only `eventId` and `apiKey`, and any `apiKey` is sent to Gemini.

## LLM Providers

| Provider | Model | API Key Required | Notes |
|----------|-------|------------------|-------|
| Gemini | gemini-1.5-flash | Yes | Default, fastest |
| OpenAI | gpt-4o-mini | Yes | Good quality/cost balance |
| Anthropic | claude-3-haiku | Yes | Fast, concise responses |
| LM Studio | Local model | No real key (see below) | Runs at localhost:1234, 2min timeout |

LM Studio needs no real key, but the engine only calls an LLM when `apiKey` has a value. For direct calls to `/api/match` with `"apiProvider": "lmstudio"`, send any non-empty string as `apiKey` (the UI sends `"local"`). The value itself is not used.

With LM Studio, only the 5 highest-scoring events get a local LLM explanation (`LOCAL_LLM_TOP_N` in `src/lib/scoring/engine.ts`). The rest use the cache or templates.

If an API call fails, that explanation falls back to the score-aware template. The cache is only used when no `apiKey` is supplied.

## Formula-Aware Prompts

The LLM receives the complete scoring breakdown to generate accurate explanations:

```
SCORING FORMULA: (Audience*40% + Interests*35% + History*25%) * Location
BREAKDOWN (Total: 72%):
- Role Match (+40%): Event targets Creative Directors directly
- Some Interests (+21%): Partial interest overlap
- New Category (+0%): Different from past events
- Location (x1.0): Same city - New York
```

This ensures explanations focus on the **strongest contributing signal** rather than generic statements. The LLM understands:
- Exact weights for each signal
- Each signal's contribution in percentage points
- Location as a multiplier (x1.0 or x0.1)
- When to be enthusiastic vs honest based on score tier

## Explanation Resolution Order

1. **User provides API key** -> Real-time LLM call (Gemini/OpenAI/Anthropic/LM Studio)
2. **API key fails** -> Error message recorded, explanation falls through to the template (the cache is skipped when a key was supplied)
3. **No API key + score >= 40%** -> Check pre-computed cache (1,000 entries)
4. **No API key + score < 40%** -> Score-aware template (honest messaging)
5. **Cache miss** -> Template-based fallback

## Score-Aware Explanations

Explanations adapt their tone based on match quality:

| Score | Tone | Example |
|-------|------|---------|
| < 30% | Honest | "Different city - would require travel", "targets different audience" |
| 30-50% | Balanced | "Some alignment - worth considering", "moderate match" |
| 50-70% | Positive | "Aligns with your interests", "good opportunity" |
| 70%+ | Enthusiastic | "Perfect for your background", "highly aligned" |

Low scores skip cached explanations to ensure honest messaging.

## Project Structure

```
src/
|-- app/
|   |-- page.tsx                    # Main UI with search, filters, API settings
|   +-- api/
|       |-- users/route.ts          # GET /api/users
|       |-- match/route.ts          # POST /api/match
|       +-- match/event/route.ts    # POST /api/match/event
+-- lib/
    |-- types.ts                    # TypeScript interfaces
    |-- data/
    |   |-- users.ts                # 25 user personas
    |   |-- events.ts               # 40 events
    |   +-- explanations-cache.ts   # 1,000 pre-computed explanations
    |-- scoring/
    |   |-- cosine.ts               # Cosine similarity
    |   |-- signals.ts              # Signal calculations + role aliasing
    |   |-- engine.ts               # Score aggregation
    |   +-- __tests__/              # 47 unit tests
    +-- llm/
        |-- client.ts               # Multi-provider LLM client with formula-aware prompts
        +-- templates.ts            # Score-aware fallback explanations

scripts/
|-- validate-scores.ts              # Score distribution validator
+-- generate-explanations.ts        # Cache regeneration script
```

## Testing

```bash
npm test
# 47 tests passing
```

### Test Coverage

- Cosine similarity (identity, orthogonality, commutativity)
- Score calculations (weights, location penalty)
- Role aliasing (Founder<->CEO, VC<->Investor, Creative<->Artist, Chef<->Restaurateur)
- Pipeline integration (user->events, event->users flows)
- Cold start handling
- Score distribution integrity

## Validation

```bash
npx tsx scripts/validate-scores.ts
```

Outputs score distribution across all 1,000 user-event combinations.

## Tech Stack

- Next.js 16 + React 19
- TypeScript
- Tailwind CSS
- Vitest

## Optional: Regenerate Explanation Cache

To regenerate the 1,000 explanations with a different model:

```bash
GEMINI_API_KEY=your_key npx tsx scripts/generate-explanations.ts
```
