'use client';

import { useState, useEffect, useMemo } from 'react';
import { User, MatchResult, MatchResponse } from '@/lib/types';

const CATEGORIES = ['All', 'Business', 'Nightlife', 'Wellness', 'Hospitality', 'Art', 'Creative', 'Tech'];
const LOCATIONS = ['All', 'NYC', 'LA'];
const SCORE_THRESHOLDS = [
  { label: 'All Scores', value: 0 },
  { label: '30%+', value: 30 },
  { label: '50%+', value: 50 },
  { label: '70%+', value: 70 },
];

function ScoreRing({ score }: { score: number }) {
  const radius = 28;
  const stroke = 4;
  const normalizedRadius = radius - stroke / 2;
  const circumference = normalizedRadius * 2 * Math.PI;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  const color = score >= 70 ? '#10b981' : score >= 40 ? '#f59e0b' : '#ef4444';

  return (
    <div className="relative flex items-center justify-center">
      <svg height={radius * 2} width={radius * 2} className="rotate-[-90deg]">
        <circle
          stroke="rgba(255,255,255,0.1)"
          fill="transparent"
          strokeWidth={stroke}
          r={normalizedRadius}
          cx={radius}
          cy={radius}
        />
        <circle
          stroke={color}
          fill="transparent"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference + ' ' + circumference}
          style={{ strokeDashoffset }}
          r={normalizedRadius}
          cx={radius}
          cy={radius}
          className="transition-all duration-500"
        />
      </svg>
      <span className="absolute text-sm font-bold text-white">{score}</span>
    </div>
  );
}

export default function Home() {
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [expandedCard, setExpandedCard] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState<string>('');
  const [apiProvider, setApiProvider] = useState<'gemini' | 'openai' | 'anthropic' | 'lmstudio'>('gemini');
  const [apiKeyError, setApiKeyError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showAbout, setShowAbout] = useState(true);

  // Search and filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [locationFilter, setLocationFilter] = useState('All');
  const [scoreFilter, setScoreFilter] = useState(0);

  const filteredMatches = useMemo(() => {
    return matches.filter(m => {
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const matchesSearch =
          m.event.title.toLowerCase().includes(query) ||
          m.event.description.toLowerCase().includes(query) ||
          m.event.category.toLowerCase().includes(query) ||
          m.event.targetAudience.some(a => a.toLowerCase().includes(query));
        if (!matchesSearch) return false;
      }
      if (categoryFilter !== 'All' && m.event.category !== categoryFilter) return false;
      if (locationFilter !== 'All' && !m.event.location.includes(locationFilter)) return false;
      if (m.score.total < scoreFilter) return false;
      return true;
    });
  }, [matches, searchQuery, categoryFilter, locationFilter, scoreFilter]);

  useEffect(() => {
    fetch('/api/users').then(r => r.json()).then((data: User[]) => {
      setUsers(data);
      if (data.length) setSelectedUserId(data[0].id);
    });
  }, []);

  useEffect(() => {
    if (!selectedUserId) return;
    setLoading(true);
    setApiKeyError(null);

    // LM Studio doesn't need an API key, use 'local' as a flag
    const effectiveApiKey = apiProvider === 'lmstudio' ? 'local' : (apiKey || undefined);
    const effectiveProvider = (apiProvider === 'lmstudio' || apiKey) ? apiProvider : undefined;

    fetch('/api/match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: selectedUserId,
        apiKey: effectiveApiKey,
        apiProvider: effectiveProvider,
      }),
    })
      .then(r => r.json())
      .then((data: MatchResponse) => {
        setMatches(data.matches);
        setSelectedUser(data.user);
        if (data.apiKeyError) {
          setApiKeyError(data.apiKeyError);
        }
        setLoading(false);
      });
  }, [selectedUserId, apiKey, apiProvider]);

  const activeFilters = searchQuery || categoryFilter !== 'All' || locationFilter !== 'All' || scoreFilter > 0;

  return (
    <main className="min-h-screen bg-[#0a0a0f]">
      {/* Subtle gradient overlay */}
      <div className="fixed inset-0 bg-gradient-to-br from-amber-950/20 via-transparent to-violet-950/20 pointer-events-none" />

      {/* Header */}
      <header className="relative border-b border-white/5 bg-black/40 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 sm:py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center">
                <span className="text-black font-bold text-lg">R</span>
              </div>
              <div>
                <h1 className="text-xl font-semibold text-white tracking-tight">Rumor</h1>
                <p className="text-xs text-white/40 tracking-wide uppercase">Discovery Engine</p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <span className="text-xs sm:text-sm text-white/40 hidden sm:inline">Viewing as</span>
              <select
                value={selectedUserId}
                onChange={e => setSelectedUserId(e.target.value)}
                className="bg-white/5 border border-white/10 rounded-lg px-2 sm:px-4 py-2 text-white text-sm focus:outline-none focus:border-amber-500/50 transition-colors cursor-pointer max-w-[140px] sm:max-w-none"
              >
                {users.map(u => (
                  <option key={u.id} value={u.id} className="bg-[#1a1a24]">{u.name}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </header>

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* About Section */}
        {showAbout && (
          <div className="mb-6 sm:mb-8 rounded-2xl bg-gradient-to-br from-amber-500/5 via-transparent to-violet-500/5 border border-white/5 overflow-hidden">
            <div className="p-4 sm:p-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <h2 className="text-base sm:text-lg font-medium text-white mb-2">How Discovery Works</h2>
                  <p className="text-xs sm:text-sm text-white/50 mb-3 sm:mb-4 max-w-2xl hidden sm:block">
                    We match you with events using a weighted scoring algorithm that considers multiple signals about who you are and what you might enjoy.
                  </p>
                </div>
                <button
                  onClick={() => setShowAbout(false)}
                  className="text-white/30 hover:text-white/60 transition-colors p-1"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-4">
                <div className="p-3 sm:p-4 rounded-xl bg-white/[0.02] border border-white/5">
                  <div className="flex items-center gap-2 mb-1.5 sm:mb-2">
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-500/20 flex items-center justify-center">
                      <span className="text-amber-400 text-xs sm:text-sm font-bold">40%</span>
                    </div>
                    <h3 className="text-xs sm:text-sm font-medium text-white">Audience</h3>
                  </div>
                  <p className="text-[10px] sm:text-xs text-white/40 line-clamp-3 sm:line-clamp-none">Role targeting with aliasing (CEO = Founder)</p>
                </div>

                <div className="p-3 sm:p-4 rounded-xl bg-white/[0.02] border border-white/5">
                  <div className="flex items-center gap-2 mb-1.5 sm:mb-2">
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-violet-500/20 flex items-center justify-center">
                      <span className="text-violet-400 text-xs sm:text-sm font-bold">35%</span>
                    </div>
                    <h3 className="text-xs sm:text-sm font-medium text-white">Vectors</h3>
                  </div>
                  <p className="text-[10px] sm:text-xs text-white/40 line-clamp-3 sm:line-clamp-none">5D interest vectors with cosine similarity</p>
                </div>

                <div className="p-3 sm:p-4 rounded-xl bg-white/[0.02] border border-white/5">
                  <div className="flex items-center gap-2 mb-1.5 sm:mb-2">
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-500/20 flex items-center justify-center">
                      <span className="text-emerald-400 text-xs sm:text-sm font-bold">25%</span>
                    </div>
                    <h3 className="text-xs sm:text-sm font-medium text-white">History</h3>
                  </div>
                  <p className="text-[10px] sm:text-xs text-white/40 line-clamp-3 sm:line-clamp-none">Past events boost similar categories</p>
                </div>

                <div className="p-3 sm:p-4 rounded-xl bg-white/[0.02] border border-white/5">
                  <div className="flex items-center gap-2 mb-1.5 sm:mb-2">
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-red-500/20 flex items-center justify-center">
                      <span className="text-red-400 text-[10px] sm:text-xs font-bold">x0.1</span>
                    </div>
                    <h3 className="text-xs sm:text-sm font-medium text-white">Location</h3>
                  </div>
                  <p className="text-[10px] sm:text-xs text-white/40 line-clamp-3 sm:line-clamp-none">Different city = 90% penalty</p>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-white/30 hidden sm:block">
                  Formula: <code className="text-amber-400/60">((Vector x 0.35) + (Audience x 0.40) + (History x 0.25)) x Location x 100</code>
                </p>
                <div className="flex items-center gap-3 sm:gap-4 text-xs text-white/40 flex-wrap">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span> 70%+
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-500"></span> 40-69%
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-red-500"></span> &lt;40%
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Collapsed About Toggle */}
        {!showAbout && (
          <button
            onClick={() => setShowAbout(true)}
            className="mb-6 flex items-center gap-2 text-xs text-white/30 hover:text-white/50 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            How does matching work?
          </button>
        )}

        {/* User Profile Card */}
        {selectedUser && (
          <div className="mb-8 p-4 sm:p-6 rounded-2xl bg-gradient-to-r from-white/[0.03] to-transparent border border-white/5 backdrop-blur-sm">
            <div className="flex items-start sm:items-center gap-3 sm:gap-5">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-lg sm:text-xl font-bold text-black shadow-lg shadow-amber-500/20 flex-shrink-0">
                {selectedUser.name[0]}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                  <h2 className="text-base sm:text-lg font-medium text-white">{selectedUser.name}</h2>
                  <span className="px-2 py-0.5 text-[10px] sm:text-xs rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                    {selectedUser.role}
                  </span>
                  <span className="text-white/30 text-xs sm:text-sm">{selectedUser.location}</span>
                </div>
                <p className="text-white/50 text-xs sm:text-sm mt-1 line-clamp-2 sm:line-clamp-none">{selectedUser.bio}</p>
              </div>

              {/* Settings Toggle */}
              <button
                onClick={() => setShowSettings(!showSettings)}
                className={`p-2 rounded-lg transition-colors flex-shrink-0 ${showSettings ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white/60'}`}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </button>
            </div>

            {/* API Settings Panel */}
            {showSettings && (
              <div className="mt-4 sm:mt-5 pt-4 sm:pt-5 border-t border-white/5">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
                  <div className="flex items-center gap-2">
                    <select
                      value={apiProvider}
                      onChange={(e) => setApiProvider(e.target.value as 'gemini' | 'openai' | 'anthropic' | 'lmstudio')}
                      className="bg-black/30 border border-white/10 rounded-lg px-3 py-2 sm:py-2.5 text-white text-sm focus:outline-none focus:border-amber-500/50"
                    >
                      <option value="gemini" className="bg-[#1a1a24]">Gemini</option>
                      <option value="openai" className="bg-[#1a1a24]">OpenAI</option>
                      <option value="anthropic" className="bg-[#1a1a24]">Anthropic</option>
                      <option value="lmstudio" className="bg-[#1a1a24]">LM Studio (Local)</option>
                    </select>
                    <span className={`text-xs px-2 sm:px-3 py-1 sm:py-1.5 rounded-full whitespace-nowrap sm:hidden ${
                      apiKeyError
                        ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                        : apiProvider === 'lmstudio'
                        ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                        : apiKey
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : 'bg-white/5 text-white/40 border border-white/10'
                    }`}>
                      {apiKeyError ? 'Error' : apiProvider === 'lmstudio' ? 'Local' : apiKey ? 'Live' : 'Cached'}
                    </span>
                  </div>
                  {apiProvider !== 'lmstudio' && (
                    <input
                      type="password"
                      value={apiKey}
                      onChange={(e) => { setApiKey(e.target.value); setApiKeyError(null); }}
                      placeholder="API Key (optional)"
                      className={`flex-1 bg-black/30 border rounded-lg px-3 sm:px-4 py-2 sm:py-2.5 text-white text-sm placeholder-white/30 focus:outline-none ${apiKeyError ? 'border-red-500/50' : 'border-white/10 focus:border-amber-500/50'}`}
                    />
                  )}
                  {apiProvider === 'lmstudio' && (
                    <span className="flex-1 text-xs text-white/40">No API key needed - uses localhost:1234</span>
                  )}
                  <span className={`hidden sm:inline text-xs px-3 py-1.5 rounded-full whitespace-nowrap ${
                    apiKeyError
                      ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                      : apiProvider === 'lmstudio'
                      ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                      : apiKey
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      : 'bg-white/5 text-white/40 border border-white/10'
                  }`}>
                    {apiKeyError ? 'Error' : apiProvider === 'lmstudio' ? 'Local LLM' : apiKey ? 'Live API' : 'Cached'}
                  </span>
                </div>
                {apiKeyError && (
                  <div className="mt-3 flex items-center gap-2 text-sm text-red-400">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    {apiKeyError} - falling back to cached explanations
                  </div>
                )}
                <p className="mt-2 text-xs text-white/30">
                  {apiProvider === 'lmstudio'
                    ? 'Make sure LM Studio is running with a model loaded at localhost:1234'
                    : 'Leave empty for cached explanations, or add your API key for fresh LLM responses'}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Search and Filters */}
        <div className="mb-6 space-y-4">
          <div className="relative">
            <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search events..."
              className="w-full bg-white/[0.03] border border-white/5 rounded-xl pl-11 pr-4 py-3 text-white placeholder-white/30 focus:outline-none focus:border-amber-500/30 focus:bg-white/[0.05] transition-all"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-4 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60 transition-colors">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {CATEGORIES.map(cat => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={`px-2 sm:px-3 py-1 sm:py-1.5 text-[10px] sm:text-xs rounded-lg transition-all ${
                  categoryFilter === cat
                    ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                    : 'bg-white/[0.03] text-white/50 border border-white/5 hover:border-white/10 hover:text-white/70'
                }`}
              >
                {cat === 'All' ? 'All' : cat}
              </button>
            ))}

            <div className="hidden sm:block w-px h-6 bg-white/10 mx-2" />

            {LOCATIONS.map(loc => (
              <button
                key={loc}
                onClick={() => setLocationFilter(loc)}
                className={`px-2 sm:px-3 py-1 sm:py-1.5 text-[10px] sm:text-xs rounded-lg transition-all ${
                  locationFilter === loc
                    ? 'bg-violet-500/20 text-violet-400 border border-violet-500/30'
                    : 'bg-white/[0.03] text-white/50 border border-white/5 hover:border-white/10 hover:text-white/70'
                }`}
              >
                {loc}
              </button>
            ))}

            <div className="hidden sm:block w-px h-6 bg-white/10 mx-2" />

            <select
              value={scoreFilter}
              onChange={(e) => setScoreFilter(Number(e.target.value))}
              className="bg-white/[0.03] border border-white/5 rounded-lg px-2 sm:px-3 py-1 sm:py-1.5 text-[10px] sm:text-xs text-white/50 focus:outline-none cursor-pointer"
            >
              {SCORE_THRESHOLDS.map(t => (
                <option key={t.value} value={t.value} className="bg-[#1a1a24]">{t.label}</option>
              ))}
            </select>

            {activeFilters && (
              <button
                onClick={() => { setSearchQuery(''); setCategoryFilter('All'); setLocationFilter('All'); setScoreFilter(0); }}
                className="px-2 sm:px-3 py-1 sm:py-1.5 text-[10px] sm:text-xs rounded-lg bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-all ml-auto"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Results Header */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm text-white/40">
            {filteredMatches.length} event{filteredMatches.length !== 1 ? 's' : ''}
            {filteredMatches.length !== matches.length && ` (filtered from ${matches.length})`}
          </h3>
        </div>

        {/* Events Grid */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="w-8 h-8 border-2 border-amber-500/30 border-t-amber-500 rounded-full animate-spin" />
            <p className="text-white/30 text-sm mt-4">Finding your matches...</p>
          </div>
        ) : filteredMatches.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4">
              <svg className="w-8 h-8 text-white/20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <p className="text-white/40 mb-2">No events match your filters</p>
            <button
              onClick={() => { setSearchQuery(''); setCategoryFilter('All'); setLocationFilter('All'); setScoreFilter(0); }}
              className="text-amber-400 text-sm hover:text-amber-300 transition-colors"
            >
              Clear all filters
            </button>
          </div>
        ) : (
          <div className="grid gap-4">
            {filteredMatches.map(m => (
              <div
                key={m.event.id}
                onClick={() => setExpandedCard(expandedCard === m.event.id ? null : m.event.id)}
                className={`group relative rounded-2xl border transition-all duration-300 cursor-pointer overflow-hidden ${
                  m.score.total >= 70
                    ? 'bg-gradient-to-r from-emerald-950/30 to-transparent border-emerald-500/20 hover:border-emerald-500/40'
                    : m.score.total >= 40
                    ? 'bg-gradient-to-r from-amber-950/20 to-transparent border-amber-500/10 hover:border-amber-500/30'
                    : 'bg-white/[0.02] border-white/5 hover:border-white/10'
                }`}
              >
                <div className="p-4 sm:p-5">
                  <div className="flex gap-3 sm:gap-5">
                    {/* Score Ring */}
                    <div className="flex-shrink-0">
                      <ScoreRing score={m.score.total} />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-4">
                        <div className="min-w-0">
                          <h4 className="text-sm sm:text-base font-medium text-white group-hover:text-amber-100 transition-colors line-clamp-2 sm:line-clamp-1">
                            {m.event.title}
                          </h4>
                          <div className="flex items-center gap-2 sm:gap-3 mt-1">
                            <span className="text-[10px] sm:text-xs text-white/40">{m.event.location}</span>
                            <span className="w-1 h-1 rounded-full bg-white/20" />
                            <span className="text-[10px] sm:text-xs text-white/40">{m.event.category}</span>
                          </div>
                        </div>

                        <div className="hidden sm:flex gap-1.5 flex-shrink-0">
                          {m.event.targetAudience.slice(0, 2).map(a => (
                            <span key={a} className="px-2 py-0.5 text-[10px] rounded bg-white/5 text-white/40 border border-white/5">
                              {a}
                            </span>
                          ))}
                        </div>
                      </div>

                      <p className="text-xs sm:text-sm text-white/50 mt-2 line-clamp-2">{m.event.description}</p>

                      {/* Explanation */}
                      <p className={`text-xs sm:text-sm mt-2 sm:mt-3 ${
                        m.score.total >= 70 ? 'text-emerald-400/80' : m.score.total >= 40 ? 'text-amber-400/80' : 'text-white/40'
                      }`}>
                        {m.explanation}
                      </p>

                      {/* Expanded Details */}
                      {expandedCard === m.event.id && (
                        <div className="mt-3 sm:mt-4 pt-3 sm:pt-4 border-t border-white/5 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-white/30 mb-1">Vector</p>
                            <p className="text-xs sm:text-sm text-white/60">{(m.score.breakdown.vector * 100).toFixed(0)}%</p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-white/30 mb-1">Audience</p>
                            <p className="text-xs sm:text-sm text-white/60">{(m.score.breakdown.audience * 100).toFixed(0)}%</p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-white/30 mb-1">History</p>
                            <p className="text-xs sm:text-sm text-white/60">{(m.score.breakdown.history * 100).toFixed(0)}%</p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-white/30 mb-1">Location</p>
                            <p className="text-xs sm:text-sm text-white/60">{m.score.breakdown.location === 1 ? 'Same' : 'Different'}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
