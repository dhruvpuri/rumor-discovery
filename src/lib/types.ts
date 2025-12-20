/**
 * 5-dimensional vector representing user/event characteristics
 * Dimensions: [business, fashion/art, nightlife, wellness, hospitality]
 * All values normalized to [0, 1]
 */
export type Vector5D = [number, number, number, number, number];

/** Score breakdown from matching algorithm */
export interface ScoreBreakdown {
  vector: number;
  audience: number;
  history: number;
  location: number;
}

/** Combined score with total and component breakdown */
export type Score = {
  total: number;
  breakdown: ScoreBreakdown;
};

export interface User {
  id: string;
  name: string;
  role: string;
  location: string;
  bio: string;
  pastEventCategories: string[];
  vector: Vector5D;
}

export interface Event {
  id: string;
  title: string;
  description: string;
  location: string;
  category: string;
  targetAudience: string[];
  vector: Vector5D;
}

export interface MatchResult {
  event: Event;
  score: Score;
  explanation: string;
}

export interface UserMatchResult {
  user: User;
  score: Score;
  explanation: string;
}

export interface MatchResponse {
  user: User;
  matches: MatchResult[];
  apiKeyError?: string | null;
}

export interface EventMatchResponse {
  event: Event;
  matches: UserMatchResult[];
}
