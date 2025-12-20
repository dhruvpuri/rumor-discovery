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
- **Multi-Provider LLM Support** - Gemini, OpenAI, or Anthropic for fresh explanations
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
| `/api/match/event` | POST | `{ eventId, apiKey?, apiProvider? }` | Get ranked users for an event |

**Parameters:**
- `apiKey` (optional) - Your LLM API key for fresh explanations
- `apiProvider` (optional) - `"gemini"`, `"openai"`, or `"anthropic"` (default: `"gemini"`)

## LLM Providers

| Provider | Model | Notes |
|----------|-------|-------|
| Gemini | gemini-1.5-flash | Default, fastest |
| OpenAI | gpt-4o-mini | Good quality/cost balance |
| Anthropic | claude-3-haiku | Fast, concise responses |

If API key fails, error is returned and system falls back to cached explanations.

## Explanation Resolution Order

1. **User provides API key** -> Real-time LLM call (Gemini/OpenAI/Anthropic)
2. **API key fails** -> Return error message, fall through to cache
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
        |-- client.ts               # Multi-provider LLM client (Gemini/OpenAI/Anthropic)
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
