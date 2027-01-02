import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import {
  Check,
  Copy,
  Download,
  Heart,
  Image as ImageIcon,
  RefreshCw,
  Search,
  Wand2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../components/ui/Button';
import api, { logApiFailure } from '../config/api';
import { dummyPublishedCreationData } from '../assets/assets';

const SAMPLE_CREATIONS = (dummyPublishedCreationData || []).map((item, idx) => ({
  id: `sample-${item.id || idx + 1}`,
  prompt: item.prompt || 'AI generated artwork',
  content: item.content || item.image,
  type: item.type || 'image',
  created_at: item.created_at || null,
  likesCount: Array.isArray(item.likes) ? item.likes.length : 0,
  likedByMe: false,
  isMine: false,
  isSample: true,
}));

const formatDate = (value) => {
  if (!value) return 'Sample';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Recent';
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const Community = () => {
  const navigate = useNavigate();
  const { getToken, isSignedIn } = useAuth();

  const [creations, setCreations] = useState([]);
  const [sampleLikes, setSampleLikes] = useState(() =>
    Object.fromEntries(
      SAMPLE_CREATIONS.map((item) => [item.id, { liked: false, count: item.likesCount }])
    )
  );
  const [scope, setScope] = useState('all'); // 'all' | 'mine' | 'samples'
  const [sort, setSort] = useState('newest'); // 'newest' | 'popular'
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [likePendingId, setLikePendingId] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const loadCreations = useCallback(async () => {
    if (scope === 'samples') {
      setLoading(false);
      setError('');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const headers = {};
      if (isSignedIn) {
        const token = await getToken();
        if (token) headers.Authorization = `Bearer ${token}`;
      }

      const { data } = await api.get('/api/ai/community', {
        params: {
          scope,
          sort,
          ...(search.trim() ? { q: search.trim() } : {}),
        },
        headers,
      });

      if (data.success) {
        setCreations(Array.isArray(data.creations) ? data.creations : []);
      } else {
        setError(data.message || 'Could not load community creations.');
      }
    } catch (err) {
      logApiFailure('Community creations load failed:', err);
      setError('Could not load live creations right now. You can retry or browse Sample Showcase.');
    } finally {
      setLoading(false);
    }
  }, [getToken, isSignedIn, scope, sort, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadCreations();
    }, search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [loadCreations, search]);

  const visibleItems = useMemo(() => {
    if (scope === 'samples') {
      const q = search.trim().toLowerCase();
      const filtered = SAMPLE_CREATIONS.filter(
        (item) => !q || item.prompt.toLowerCase().includes(q)
      ).map((item) => {
        const likeState = sampleLikes[item.id] || { liked: false, count: item.likesCount };
        return {
          ...item,
          likedByMe: likeState.liked,
          likesCount: likeState.count,
        };
      });

      return sort === 'popular'
        ? [...filtered].sort((a, b) => b.likesCount - a.likesCount)
        : filtered;
    }

    // If the database has no live image creations yet on "All" without search,
    // show clearly labeled starter samples below or in the grid so the page explains itself.
    if (scope === 'all' && !search.trim() && creations.length === 0 && !loading && !error) {
      return SAMPLE_CREATIONS.map((item) => {
        const likeState = sampleLikes[item.id] || { liked: false, count: item.likesCount };
        return {
          ...item,
          likedByMe: likeState.liked,
          likesCount: likeState.count,
        };
      });
    }

    return creations;
  }, [scope, creations, sampleLikes, search, sort, loading, error]);

  const showingFallbackSamples =
    scope === 'all' && !search.trim() && creations.length === 0 && !loading && !error;

  const handleToggleLike = async (item, event) => {
    event?.stopPropagation();

    if (item.isSample) {
      setSampleLikes((prev) => {
        const current = prev[item.id] || { liked: false, count: item.likesCount };
        const nextLiked = !current.liked;
        return {
          ...prev,
          [item.id]: {
            liked: nextLiked,
            count: Math.max(0, current.count + (nextLiked ? 1 : -1)),
          },
        };
      });
      toast('Sample preview like updated locally.');
      return;
    }

    if (!isSignedIn) {
      toast.error('Please sign in to like community creations.');
      return;
    }
    if (likePendingId === item.id) return;

    setLikePendingId(item.id);
    try {
      const token = await getToken();
      const { data } = await api.post(
        `/api/ai/community/${item.id}/like`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (data.success) {
        setCreations((prev) =>
          prev.map((c) =>
            c.id === item.id
              ? { ...c, likedByMe: data.liked, likesCount: data.likesCount }
              : c
          )
        );
        setSelectedItem((prev) =>
          prev && prev.id === item.id
            ? { ...prev, likedByMe: data.liked, likesCount: data.likesCount }
            : prev
        );
      }
    } catch (err) {
      logApiFailure('Toggle creation like failed:', err);
      toast.error(err.response?.data?.message || 'Could not update like.');
    } finally {
      setLikePendingId(null);
    }
  };

  const handleCopyPrompt = (item, event) => {
    event?.stopPropagation();
    navigator.clipboard.writeText(item.prompt);
    setCopiedId(item.id);
    toast.success('Prompt copied!');
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleUsePrompt = (item, event) => {
    event?.stopPropagation();
    navigate('/ai/generate-images', { state: { prompt: item.prompt } });
  };

  const handleDownload = async (item, event) => {
    event?.stopPropagation();
    try {
      const response = await fetch(item.content);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `nexora-creation-${item.id}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success('Download started!');
    } catch {
      window.open(item.content, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 font-outfit">
      {/* Header */}
      <header className="cf-divider-border flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="cf-title text-2xl font-semibold tracking-tight sm:text-3xl">
            Community
          </h1>
          <p className="cf-muted mt-0.5 text-sm">
            Discover and reuse image prompts.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/ai/generate-images')}
          className="cf-charcoal-btn inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold whitespace-nowrap transition cursor-pointer"
        >
          <ImageIcon className="h-3.5 w-3.5" />
          Generate Image
        </button>
      </header>

      {/* Controls Bar */}
      <div className="cf-card flex flex-col gap-2.5 rounded-2xl p-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center justify-between gap-2 xl:contents">
          <div className="cf-segmented inline-flex shrink-0 items-center gap-0.5 rounded-xl p-1 xl:order-1">
            {[
              { id: 'all', label: 'All' },
              { id: 'mine', label: 'Mine' },
              { id: 'samples', label: 'Samples' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScope(tab.id)}
                aria-pressed={scope === tab.id}
                className={`h-7 rounded-lg px-3 !text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  scope === tab.id ? 'cf-charcoal-pill' : 'cf-tab-inactive'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex shrink-0 items-center gap-2 xl:order-3">
            <div className="cf-segmented inline-flex shrink-0 items-center gap-0.5 rounded-xl p-1">
              {[
                { id: 'newest', label: 'Newest' },
                { id: 'popular', label: 'Popular' },
              ].map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setSort(option.id)}
                  aria-pressed={sort === option.id}
                  className={`h-7 rounded-lg px-2.5 !text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                    sort === option.id ? 'cf-charcoal-pill' : 'cf-tab-inactive'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={loadCreations}
              title="Refresh gallery"
              aria-label="Refresh gallery"
              className="cf-control-btn inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="relative min-w-0 flex-1 xl:order-2 xl:max-w-xs">
          <Search className="cf-muted pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search prompts..."
            aria-label="Search creation prompts"
            className="cf-input h-9 w-full rounded-lg pl-8 pr-3 text-xs outline-none transition"
          />
        </div>
      </div>

      {/* Transparent Status Banner when showing starter samples */}
      {showingFallbackSamples && (
        <div className="cf-divider-border flex flex-col gap-2 rounded-xl border bg-amber-500/[0.08] px-4 py-2.5 text-xs text-amber-700 dark:text-amber-200 sm:flex-row sm:items-center sm:justify-between">
          <span>Showing starter sample previews until your first generated image is saved.</span>
          <button
            type="button"
            onClick={() => navigate('/ai/generate-images')}
            className="cf-control-btn inline-flex h-7 shrink-0 items-center rounded-lg px-2.5 text-[11px] font-medium whitespace-nowrap cursor-pointer"
          >
            Create First Image
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="rounded-2xl border border-white/[0.08] bg-[var(--surface)] p-4 sm:p-5">
        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="overflow-hidden rounded-xl border border-white/[0.07] bg-white/[0.02]"
              >
                <div className="aspect-[4/3] animate-pulse bg-white/[0.05]" />
                <div className="space-y-2 p-4">
                  <div className="h-3 w-3/4 animate-pulse rounded bg-white/[0.08]" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-white/[0.06]" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <p className="max-w-md text-sm text-rose-300">{error}</p>
            <div className="flex gap-2">
              <Button
                type="button"
                onClick={loadCreations}
                className="rounded-lg bg-purple-600 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-700 cursor-pointer"
              >
                Retry
              </Button>
              <Button
                type="button"
                onClick={() => setScope('samples')}
                className="rounded-lg border border-white/[0.12] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.06] cursor-pointer"
              >
                View Samples
              </Button>
            </div>
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <div className="grid h-12 w-12 place-items-center rounded-2xl border border-white/[0.08] bg-white/[0.03] text-slate-400">
              <ImageIcon className="h-6 w-6" />
            </div>
            <h2 className="text-base font-semibold text-slate-100">
              {scope === 'mine' ? 'You have not generated any images yet' : 'No matching creations found'}
            </h2>
            <p className="max-w-sm text-xs text-slate-400">
              {scope === 'mine'
                ? 'Open the Image Generator to create artwork — every generated image automatically appears in your gallery.'
                : 'Try a different keyword or clear the search box.'}
            </p>
            <Button
              type="button"
              onClick={() =>
                scope === 'mine' ? navigate('/ai/generate-images') : setSearch('')
              }
              className="mt-1 rounded-lg bg-purple-600 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-700 cursor-pointer"
            >
              {scope === 'mine' ? 'Open Image Generator' : 'Clear Search'}
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visibleItems.map((item) => (
              <article
                key={item.id}
                onClick={() => setSelectedItem(item)}
                className="cf-card group flex cursor-pointer flex-col overflow-hidden rounded-xl transition hover:-translate-y-0.5"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-zinc-900/80">
                  <img
                    src={item.content}
                    alt={item.prompt}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                  />

                  {(item.isSample || item.isMine) && (
                    <span
                      className="absolute left-3 top-3 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider backdrop-blur-md"
                      style={{
                        backgroundColor: 'rgba(9, 9, 11, 0.78)',
                        color: item.isSample ? '#fde68a' : '#6ee7b7',
                        borderColor: item.isSample ? 'rgba(251, 191, 36, 0.35)' : 'rgba(52, 211, 153, 0.35)'
                      }}
                    >
                      {item.isSample ? 'Sample' : 'Yours'}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={(e) => handleToggleLike(item, e)}
                    disabled={likePendingId === item.id}
                    aria-label={item.likedByMe ? 'Unlike creation' : 'Like creation'}
                    className="absolute bottom-3 right-3 inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold backdrop-blur-md transition cursor-pointer disabled:opacity-60"
                    style={{
                      backgroundColor: item.likedByMe ? 'rgba(236, 72, 153, 0.92)' : 'rgba(9, 9, 11, 0.75)',
                      borderColor: item.likedByMe ? 'rgba(244, 114, 182, 0.6)' : 'rgba(255, 255, 255, 0.2)',
                      color: '#fafafa'
                    }}
                  >
                    <Heart
                      className={`h-3.5 w-3.5 ${item.likedByMe ? 'fill-current' : ''}`}
                    />
                    <span>{item.likesCount}</span>
                  </button>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                  <div>
                    <p className="cf-title line-clamp-2 text-xs font-medium leading-5">
                      {item.prompt}
                    </p>
                    <p className="cf-muted mt-1 text-[11px]">
                      {formatDate(item.created_at)}
                    </p>
                  </div>

                  <div className="cf-divider-border grid grid-cols-2 gap-2 border-t pt-3">
                    <button
                      type="button"
                      onClick={(e) => handleCopyPrompt(item, e)}
                      className="cf-control-btn inline-flex h-8 min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 !text-xs font-medium whitespace-nowrap transition cursor-pointer"
                    >
                      {copiedId === item.id ? (
                        <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span className="truncate">{copiedId === item.id ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleUsePrompt(item, e)}
                      className="cf-charcoal-btn inline-flex h-8 min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 !text-xs font-medium whitespace-nowrap transition cursor-pointer"
                    >
                      <Wand2 className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">Reuse</span>
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Preview Modal */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setSelectedItem(null)}
        >
          <div
            className="relative grid w-full max-w-4xl overflow-hidden rounded-2xl border border-white/10 bg-[#0d1017] text-white shadow-2xl md:grid-cols-12"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              type="button"
              onClick={() => setSelectedItem(null)}
              aria-label="Close preview"
              className="absolute right-3 top-3 z-10 rounded-full bg-black/70 p-2 text-slate-300 hover:bg-black hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </Button>

            <div className="flex items-center justify-center bg-black md:col-span-7">
              <img
                src={selectedItem.content}
                alt={selectedItem.prompt}
                className="max-h-[75vh] w-full object-contain"
              />
            </div>

            <div className="flex flex-col justify-between gap-5 p-6 md:col-span-5">
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  {(selectedItem.isSample || selectedItem.isMine) && (
                    <span
                      className="rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                      style={{
                        backgroundColor: 'rgba(24, 24, 27, 0.9)',
                        color: selectedItem.isSample ? '#fde68a' : '#6ee7b7',
                        borderColor: selectedItem.isSample ? 'rgba(251, 191, 36, 0.35)' : 'rgba(52, 211, 153, 0.35)'
                      }}
                    >
                      {selectedItem.isSample ? 'Sample' : 'Yours'}
                    </span>
                  )}
                  <span className="text-xs text-slate-500">
                    {formatDate(selectedItem.created_at)}
                  </span>
                </div>

                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Prompt
                  </h2>
                  <p className="mt-2 max-h-48 overflow-y-auto text-sm leading-6 text-slate-200">
                    {selectedItem.prompt}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 border-t border-white/10 pt-4">
                <div className="flex gap-2">
                  <Button
                    type="button"
                    onClick={(e) => handleToggleLike(selectedItem, e)}
                    disabled={likePendingId === selectedItem.id}
                    className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition cursor-pointer ${
                      selectedItem.likedByMe
                        ? 'border-pink-400/50 bg-pink-500 text-white'
                        : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    <Heart
                      className={`h-4 w-4 ${selectedItem.likedByMe ? 'fill-current' : ''}`}
                    />
                    {selectedItem.likedByMe ? 'Liked' : 'Like'} ({selectedItem.likesCount})
                  </Button>
                  <Button
                    type="button"
                    onClick={(e) => handleCopyPrompt(selectedItem, e)}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
                  >
                    {copiedId === selectedItem.id ? (
                      <Check className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    {copiedId === selectedItem.id ? 'Copied' : 'Copy'}
                  </Button>
                </div>

                <div className="flex gap-2">
                  <Button
                    type="button"
                    onClick={(e) => handleUsePrompt(selectedItem, e)}
                    className="site-primary-button inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold cursor-pointer"
                  >
                    <Wand2 className="h-4 w-4" />
                    Reuse Prompt
                  </Button>
                  <Button
                    type="button"
                    onClick={(e) => handleDownload(selectedItem, e)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Community;
