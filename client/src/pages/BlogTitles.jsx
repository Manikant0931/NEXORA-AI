import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import ReactMarkdown from 'react-markdown';
import {
  AlertCircle,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FilePlus2,
  Hash,
  History,
  Loader2,
  PenTool,
  RefreshCw,
  Sparkles
} from 'lucide-react';
import Button from '../components/ui/Button';
import api, { logApiFailure } from '../config/api';

const DEFAULT_CATEGORIES = [
  'General',
  'Technology',
  'AI & Machine Learning',
  'Web Development',
  'Design & UX',
  'Startup',
  'Finance',
  'Health',
  'Lifestyle',
  'Education',
  'Travel',
  'Food'
];

const TONE_OPTIONS = [
  { value: 'SEO-Focused', hint: 'Search-ready' },
  { value: 'Catchy', hint: 'High curiosity' },
  { value: 'Professional', hint: 'Authoritative' },
  { value: 'Conversational', hint: 'Warm & direct' },
  { value: 'How-To', hint: 'Actionable guide' },
  { value: 'Listicle', hint: 'Structured list' }
];

const COUNT_OPTIONS = [3, 6, 9];

const QUICK_IDEAS = [
  'AI agents in software engineering',
  'Remote team productivity',
  'Building scalable React apps',
  'Personal finance for beginners'
];

const getLengthIndicator = (title) => {
  const len = title.length;
  if (len >= 40 && len <= 65) {
    return {
      label: `${len} chars · Ideal SEO`,
      className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
    };
  }
  if (len < 40) {
    return {
      label: `${len} chars · Concise`,
      className: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300'
    };
  }
  return {
    label: `${len} chars · Long`,
    className: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
  };
};

const BlogTitles = () => {
  const { getToken } = useAuth();
  const navigate = useNavigate();

  const [keyword, setKeyword] = useState('');
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [selectedCategory, setSelectedCategory] = useState('General');
  const [selectedTone, setSelectedTone] = useState('SEO-Focused');
  const [selectedCount, setSelectedCount] = useState(6);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [titles, setTitles] = useState([]);
  const [lastMeta, setLastMeta] = useState(null);

  const [copiedKey, setCopiedKey] = useState(null);
  const [savedTitles, setSavedTitles] = useState([]);
  const [viewMode, setViewMode] = useState('all'); // 'all' | 'saved'

  const [recentHistory, setRecentHistory] = useState([]);
  const [historyOpen, setHistoryOpen] = useState(false);

  // Sync blog categories from backend (public endpoint)
  useEffect(() => {
    let active = true;
    const loadCategories = async () => {
      try {
        const { data } = await api.get('/api/blogs/categories');
        if (!active || !data?.success || !Array.isArray(data.categories)) return;
        const names = data.categories
          .map((cat) => (typeof cat?.name === 'string' ? cat.name.trim() : ''))
          .filter(Boolean);
        if (names.length > 0) {
          const merged = ['General', ...names.filter((name) => name.toLowerCase() !== 'general')];
          setCategories([...new Set(merged)]);
        }
      } catch (err) {
        logApiFailure('Could not load blog categories:', err);
      }
    };
    loadCategories();
    return () => {
      active = false;
    };
  }, []);

  // Load recent saved blog-title generations from dashboard overview
  const loadRecentHistory = useCallback(async () => {
    try {
      const token = await getToken();
      const { data } = await api.get('/api/ai/dashboard', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!data?.success || !Array.isArray(data?.data?.creations)) return;
      setRecentHistory(data.data.creations.filter((item) => item.type === 'blog-title'));
    } catch (err) {
      logApiFailure('Could not load saved title history:', err);
    }
  }, [getToken]);

  useEffect(() => {
    loadRecentHistory();
  }, [loadRecentHistory]);

  const savedSet = useMemo(() => new Set(savedTitles.map((item) => item.title)), [savedTitles]);

  const visibleTitles = viewMode === 'saved' ? savedTitles : titles;

  const generateTitles = async (e) => {
    e?.preventDefault();
    const trimmedKeyword = keyword.trim();

    if (!trimmedKeyword) {
      setError('Enter a keyword or topic to generate titles.');
      toast.error('Please enter a keyword or topic!');
      return;
    }

    setError('');
    setLoading(true);
    setViewMode('all');
    const toastId = toast.loading(`Generating ${selectedCount} ${selectedTone} titles...`);

    try {
      const token = await getToken();
      const { data } = await api.post(
        '/api/ai/generate-blog-titles',
        {
          keyword: trimmedKeyword,
          category: selectedCategory,
          tone: selectedTone,
          count: selectedCount
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (!data?.success || !Array.isArray(data.titles)) {
        throw new Error(data?.message || 'Could not generate blog titles.');
      }

      setTitles(data.titles);
      setLastMeta(data.meta || {
        keyword: trimmedKeyword,
        category: selectedCategory,
        tone: selectedTone,
        count: data.titles.length
      });

      if (data.creation) {
        setRecentHistory((prev) => [
          data.creation,
          ...prev.filter((item) => item.id !== data.creation.id)
        ].slice(0, 8));
      }

      toast.success(`Generated ${data.titles.length} blog titles!`, { id: toastId });
    } catch (err) {
      logApiFailure('Blog title generation request failed:', err);
      const message = err.response?.data?.message || err.message || 'Could not generate titles. Please try again.';
      setError(message);
      toast.error(message, { id: toastId });
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (text, key, label = 'Title copied!') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(label);
      setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 1600);
    } catch {
      toast.error('Could not copy to clipboard.');
    }
  };

  const handleCopyAll = () => {
    if (visibleTitles.length === 0) return;
    const text = visibleTitles.map((item, idx) => `${idx + 1}. ${item.title}`).join('\n');
    handleCopy(
      text,
      'all',
      viewMode === 'saved' ? `Copied ${visibleTitles.length} saved titles!` : `Copied ${visibleTitles.length} titles!`
    );
  };

  const toggleSaveTitle = (item) => {
    setSavedTitles((prev) => {
      const exists = prev.some((entry) => entry.title === item.title);
      if (exists) {
        toast.success('Removed from shortlist');
        return prev.filter((entry) => entry.title !== item.title);
      }
      toast.success('Saved to shortlist');
      return [{ ...item, category: lastMeta?.category || selectedCategory }, ...prev];
    });
  };

  const openInWriteArticle = (title) => {
    navigate('/ai/write-article', { state: { topic: title } });
  };

  const openInBlogEditor = (item) => {
    navigate('/ai/create-blog/editor', {
      state: {
        prefillTitle: item.title,
        prefillCategory: item.category || lastMeta?.category || selectedCategory
      }
    });
  };

  return (
    <div className="w-full">
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-[var(--muted)]">
          Content Studio
        </p>
        <h1 className="flex items-center gap-3 font-outfit text-3xl font-bold text-[var(--foreground)]">
          <span className="grid h-10 w-10 place-items-center rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-400">
            <Hash className="h-5 w-5" />
          </span>
          AI Blog Title Generator
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">
          Turn any topic into high-performing, SEO-ready headlines, shortlist your favorites, and jump straight into writing.
        </p>
      </motion.div>

      <div className="flex flex-col items-start gap-6 lg:flex-row">
        {/* Left Configuration Panel */}
        <motion.section
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.35 }}
          className="glass-card w-full p-6 lg:w-[400px] lg:shrink-0"
          aria-label="Title generator settings"
        >
          <form onSubmit={generateTitles} className="space-y-6">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-4">
              <div className="flex items-center gap-2.5">
                <Sparkles className="h-5 w-5 text-indigo-400" />
                <h2 className="text-lg font-semibold text-[var(--foreground)]">Configure</h2>
              </div>
              <span className="rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--muted)]">
                Saved to account
              </span>
            </div>

            {/* Keyword Input */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="blog-title-keyword" className="text-sm font-medium text-[var(--foreground)]">
                  Keyword or topic
                </label>
                <span className={`text-xs ${keyword.length > 180 ? 'text-amber-400' : 'text-[var(--muted)]'}`}>
                  {keyword.length}/200
                </span>
              </div>
              <input
                id="blog-title-keyword"
                type="text"
                maxLength={200}
                value={keyword}
                onChange={(e) => {
                  setKeyword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="e.g., The future of AI agents in web development"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-3 text-sm text-[var(--foreground)] placeholder:text-[var(--muted)] outline-none transition focus:border-indigo-500/60 focus:ring-2 focus:ring-indigo-500/25"
              />
              {!keyword.trim() && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {QUICK_IDEAS.map((idea) => (
                    <button
                      key={idea}
                      type="button"
                      onClick={() => {
                        setKeyword(idea);
                        setError('');
                      }}
                      className="rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1 text-[11px] text-[var(--muted)] transition hover:border-indigo-500/40 hover:text-[var(--foreground)]"
                    >
                      + {idea}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Category Selector */}
            <div>
              <label className="mb-2 block text-sm font-medium text-[var(--foreground)]">
                Category
              </label>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${
                        active
                          ? 'border-indigo-500 bg-indigo-600 text-white shadow-sm'
                          : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--muted)] hover:border-indigo-500/40 hover:text-[var(--foreground)]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tone Selector */}
            <div>
              <label className="mb-2 block text-sm font-medium text-[var(--foreground)]">
                Headline style
              </label>
              <div className="grid grid-cols-2 gap-2">
                {TONE_OPTIONS.map((tone) => {
                  const active = selectedTone === tone.value;
                  return (
                    <button
                      key={tone.value}
                      type="button"
                      onClick={() => setSelectedTone(tone.value)}
                      className={`rounded-xl border px-3 py-2 text-left transition-all ${
                        active
                          ? 'border-indigo-500/70 bg-indigo-500/15 text-[var(--foreground)]'
                          : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--muted)] hover:border-indigo-500/30 hover:text-[var(--foreground)]'
                      }`}
                    >
                      <div className="text-xs font-semibold">{tone.value}</div>
                      <div className="text-[11px] opacity-75">{tone.hint}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Title Count */}
            <div>
              <label className="mb-2 block text-sm font-medium text-[var(--foreground)]">
                Number of ideas
              </label>
              <div className="grid grid-cols-3 gap-2">
                {COUNT_OPTIONS.map((count) => {
                  const active = selectedCount === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setSelectedCount(count)}
                      className={`rounded-lg border py-2 text-xs font-semibold transition-all ${
                        active
                          ? 'border-indigo-500 bg-indigo-600 text-white'
                          : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--muted)] hover:border-indigo-500/40 hover:text-[var(--foreground)]'
                      }`}
                    >
                      {count} titles
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#4f46e5] to-[#6366f1] py-3 text-sm font-semibold text-white shadow-md transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating titles...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generate Titles
                </>
              )}
            </Button>
          </form>
        </motion.section>

        {/* Right Output Panel */}
        <motion.section
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.35, delay: 0.08 }}
          className="glass-card flex min-h-[540px] w-full flex-1 flex-col overflow-hidden"
          aria-label="Generated blog titles"
        >
          {/* Output Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-indigo-400" />
                <h2 className="text-lg font-semibold text-[var(--foreground)]">Generated Titles</h2>
              </div>
              {(titles.length > 0 || savedTitles.length > 0) && (
                <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setViewMode('all')}
                    className={`rounded-md px-2.5 py-1 font-medium transition ${
                      viewMode === 'all'
                        ? 'bg-[var(--surface-raised)] text-[var(--foreground)]'
                        : 'text-[var(--muted)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    Results ({titles.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('saved')}
                    className={`rounded-md px-2.5 py-1 font-medium transition ${
                      viewMode === 'saved'
                        ? 'bg-[var(--surface-raised)] text-[var(--foreground)]'
                        : 'text-[var(--muted)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    Shortlist ({savedTitles.length})
                  </button>
                </div>
              )}
            </div>

            {visibleTitles.length > 0 && !loading && (
              <div className="flex items-center gap-2">
                {titles.length > 0 && viewMode === 'all' && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => generateTitles()}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Regenerate
                  </Button>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleCopyAll}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium"
                >
                  {copiedKey === 'all' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  Copy all
                </Button>
              </div>
            )}
          </div>

          {/* Active Batch Meta */}
          {lastMeta && viewMode === 'all' && titles.length > 0 && !loading && (
            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] bg-[var(--surface-subtle)] px-6 py-2.5 text-xs text-[var(--muted)]">
              <span>
                Topic: <strong className="text-[var(--foreground)]">{lastMeta.keyword}</strong>
              </span>
              <span aria-hidden="true">•</span>
              <span>{lastMeta.category}</span>
              <span aria-hidden="true">•</span>
              <span>{lastMeta.tone}</span>
            </div>
          )}

          {/* Main Body */}
          <div className="flex-1 p-6">
            <AnimatePresence mode="wait">
              {loading ? (
                <motion.div
                  key="loading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-3"
                >
                  {Array.from({ length: selectedCount }).map((_, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4"
                    >
                      <div className="h-4 w-3/4 animate-pulse rounded bg-[var(--surface-raised)]" />
                      <div className="mt-2.5 h-3 w-1/2 animate-pulse rounded bg-[var(--surface-raised)] opacity-70" />
                      <div className="mt-3 flex gap-2">
                        <div className="h-5 w-20 animate-pulse rounded-full bg-[var(--surface-raised)]" />
                        <div className="h-5 w-28 animate-pulse rounded-full bg-[var(--surface-raised)]" />
                      </div>
                    </div>
                  ))}
                </motion.div>
              ) : visibleTitles.length === 0 ? (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex h-full min-h-[360px] flex-col items-center justify-center text-center"
                >
                  <div className="mb-4 grid h-16 w-16 place-items-center rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--muted)]">
                    {viewMode === 'saved' ? <Bookmark className="h-7 w-7" /> : <Hash className="h-7 w-7" />}
                  </div>
                  <h3 className="text-base font-semibold text-[var(--foreground)]">
                    {viewMode === 'saved' ? 'No shortlisted titles yet' : 'Ready to brainstorm headlines'}
                  </h3>
                  <p className="mt-1.5 max-w-sm text-sm text-[var(--muted)]">
                    {viewMode === 'saved'
                      ? 'Bookmark your favorite generated titles to compare and copy them together.'
                      : 'Enter a keyword, pick your category and style, and click "Generate Titles" for AI-crafted options.'}
                  </p>
                </motion.div>
              ) : (
                <motion.ul
                  key={`${viewMode}-${lastMeta?.keyword || 'list'}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-3"
                >
                  {visibleTitles.map((item, index) => {
                    const isSaved = savedSet.has(item.title);
                    const copyKey = `${viewMode}-${index}-${item.title}`;
                    const seo = getLengthIndicator(item.title);

                    return (
                      <motion.li
                        key={copyKey}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: Math.min(index * 0.04, 0.25) }}
                        className="group rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4 transition hover:border-indigo-500/40"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold leading-snug text-[var(--foreground)] sm:text-[15px]">
                              {item.title}
                            </p>
                            {item.hook && (
                              <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
                                {item.hook}
                              </p>
                            )}
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              {item.style && (
                                <span className="rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                                  {item.style}
                                </span>
                              )}
                              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${seo.className}`}>
                                {seo.label}
                              </span>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => toggleSaveTitle(item)}
                              aria-label={isSaved ? 'Remove from shortlist' : 'Save to shortlist'}
                              title={isSaved ? 'Remove from shortlist' : 'Save to shortlist'}
                              className={`grid h-8 w-8 place-items-center rounded-lg border transition ${
                                isSaved
                                  ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                                  : 'border-transparent text-[var(--muted)] hover:border-[var(--border)] hover:bg-[var(--surface-raised)] hover:text-[var(--foreground)]'
                              }`}
                            >
                              <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopy(item.title, copyKey)}
                              aria-label="Copy title"
                              title="Copy title"
                              className="grid h-8 w-8 place-items-center rounded-lg border border-transparent text-[var(--muted)] transition hover:border-[var(--border)] hover:bg-[var(--surface-raised)] hover:text-[var(--foreground)]"
                            >
                              {copiedKey === copyKey ? (
                                <Check className="h-4 w-4 text-emerald-400" />
                              ) : (
                                <Copy className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        </div>

                        {/* One-click handoff to core Nexora writing tools */}
                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                          <button
                            type="button"
                            onClick={() => openInWriteArticle(item.title)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--foreground)] transition hover:border-indigo-500/50 hover:text-indigo-600 dark:hover:text-indigo-300"
                          >
                            <PenTool className="h-3.5 w-3.5" />
                            Write article
                          </button>
                          <button
                            type="button"
                            onClick={() => openInBlogEditor(item)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--foreground)] transition hover:border-indigo-500/50 hover:text-indigo-600 dark:hover:text-indigo-300"
                          >
                            <FilePlus2 className="h-3.5 w-3.5" />
                            Draft blog post
                          </button>
                        </div>
                      </motion.li>
                    );
                  })}
                </motion.ul>
              )}
            </AnimatePresence>
          </div>
        </motion.section>
      </div>

      {/* Saved History from Database */}
      {recentHistory.length > 0 && (
        <section className="glass-card mt-6 overflow-hidden">
          <button
            type="button"
            onClick={() => setHistoryOpen((open) => !open)}
            className="flex w-full items-center justify-between px-6 py-4 text-left transition hover:bg-[var(--surface-subtle)]"
          >
            <div className="flex items-center gap-2.5">
              <History className="h-4 w-4 text-indigo-400" />
              <span className="text-sm font-semibold text-[var(--foreground)]">
                Recent saved title batches ({recentHistory.length})
              </span>
            </div>
            {historyOpen ? (
              <ChevronUp className="h-4 w-4 text-[var(--muted)]" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[var(--muted)]" />
            )}
          </button>

          <AnimatePresence>
            {historyOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden border-t border-[var(--border)]"
              >
                <div className="grid grid-cols-1 gap-4 p-6 md:grid-cols-2">
                  {recentHistory.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4"
                    >
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-[var(--foreground)]">{item.prompt}</p>
                        <span className="shrink-0 text-[11px] text-[var(--muted)]">
                          {new Date(item.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="creation-markdown text-xs leading-relaxed text-[var(--muted)]">
                        <ReactMarkdown>{item.content}</ReactMarkdown>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      )}
    </div>
  );
};

export default BlogTitles;
