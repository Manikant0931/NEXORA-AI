import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, useUser } from '@clerk/clerk-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Eraser,
  FileCheck2,
  FileText,
  GitBranch,
  Hash,
  Image,
  LayoutGrid,
  Lightbulb,
  Link2,
  Loader2,
  Radio,
  Workflow
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { logApiFailure } from '../config/api';
import { parseInviteLink } from '../utils/parseInviteLink';

const SAMPLE_REPO_URL = 'https://github.com/bradtraversy/mern-tutorial';
const promptSuggestions = ['SaaS billing app', 'Realtime chat API', 'E-commerce dashboard'];

const utilityLinks = [
  { title: 'Write Article', Icon: FileText, to: '/ai/write-article' },
  { title: 'Blog Titles', Icon: Hash, to: '/ai/blog-titles' },
  { title: 'Image Generator', Icon: Image, to: '/ai/generate-images' },
  { title: 'Bg Remover', Icon: Eraser, to: '/ai/remove-background' },
  { title: 'Resume Reviewer', Icon: FileCheck2, to: '/ai/review-resume' },
  { title: 'Community', Icon: Compass, to: '/ai/community' },
  { title: 'Blogs', Icon: BookOpen, to: '/ai/blogs' }
];

const greetingContainerVariants = {
  hidden: {},
  visible: {
    transition: { delayChildren: 0.1, staggerChildren: 0.22 }
  }
};

const greetingWordVariants = {
  hidden: { opacity: 0, y: 10, filter: 'blur(3px)' },
  visible: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] }
  }
};

const formatRelativeDate = (isoValue) => {
  if (!isoValue) return '';
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const AuthenticatedHome = () => {
  const navigate = useNavigate();
  const { user } = useUser();
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const prefersReducedMotion = useReducedMotion();

  const [mode, setMode] = useState('idea'); // 'idea' | 'repo' | 'room' | 'tools'
  const [prompt, setPrompt] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [inviteLink, setInviteLink] = useState('');
  const [formError, setFormError] = useState('');

  const [recentWorkflows, setRecentWorkflows] = useState([]);
  const [loadingRecent, setLoadingRecent] = useState(true);
  const [openingId, setOpeningId] = useState(null);
  const [sharedRoomsCount, setSharedRoomsCount] = useState(0);
  const [liveParticipants, setLiveParticipants] = useState(0);

  const greetingName = user?.firstName || user?.fullName || 'there';
  const greetingText = `Welcome back, ${greetingName}`;
  const greetingWords = ['Welcome', 'back,', ...greetingName.trim().split(/\s+/)];

  const loadOverviewData = useCallback(async () => {
    if (!isLoaded || !isSignedIn) {
      setLoadingRecent(false);
      return;
    }

    setLoadingRecent(true);
    try {
      const token = await getToken();
      const headers = { Authorization: `Bearer ${token}` };
      const [wfRes, sharedRes] = await Promise.allSettled([
        api.get('/api/workflows', { headers }),
        api.get('/api/workflows/shared', { headers })
      ]);

      if (wfRes.status === 'fulfilled' && wfRes.value?.data?.success && Array.isArray(wfRes.value.data.workflows)) {
        setRecentWorkflows(wfRes.value.data.workflows.slice(0, 4));
      } else {
        setRecentWorkflows([]);
      }

      if (sharedRes.status === 'fulfilled' && sharedRes.value?.data?.success) {
        const owned = Array.isArray(sharedRes.value.data.sharedByMe) ? sharedRes.value.data.sharedByMe : [];
        const joined = Array.isArray(sharedRes.value.data.joinedRooms) ? sharedRes.value.data.joinedRooms : [];
        const all = [...owned, ...joined];
        setSharedRoomsCount(all.length);
        setLiveParticipants(all.reduce((sum, r) => sum + (Number(r.liveCount) || 0), 0));
      }
    } catch (error) {
      logApiFailure('AuthenticatedHome fetch failed:', error);
    } finally {
      setLoadingRecent(false);
    }
  }, [getToken, isLoaded, isSignedIn]);

  useEffect(() => {
    loadOverviewData();
  }, [loadOverviewData]);

  const handleModeSwitch = (nextMode) => {
    setMode(nextMode);
    setFormError('');
  };

  const handleLaunchIdea = (event) => {
    event.preventDefault();
    navigate('/ai/codeflow?mode=idea', { state: { prompt: prompt.trim() } });
  };

  const handleLaunchRepo = (event) => {
    event.preventDefault();
    const trimmed = repoUrl.trim();
    if (!trimmed) {
      setFormError('Paste a public GitHub URL or click Sample.');
      return;
    }
    setFormError('');
    navigate(`/ai/codeflow?mode=repo&repoUrl=${encodeURIComponent(trimmed)}&autoRun=true`);
  };

  const handleJoinRoom = (event) => {
    event.preventDefault();
    const parsed = parseInviteLink(inviteLink);
    if (parsed.error) {
      setFormError(parsed.error);
      return;
    }
    setFormError('');
    navigate(parsed.targetPath);
  };

  const handleOpenWorkflow = async (item) => {
    if (!item?.id || openingId) return;
    setOpeningId(item.id);
    try {
      const token = await getToken();
      const { data } = await api.get(`/api/workflows/${item.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!data?.success || !data.workflow?.workflow_data) {
        throw new Error(data?.message || 'Blueprint unavailable.');
      }
      const saved = data.workflow;
      localStorage.setItem('quickai_flowchart_data', JSON.stringify(saved.workflow_data));
      localStorage.setItem('quickai_flowchart_prompt', saved.prompt || saved.title || 'Saved Workflow');
      localStorage.setItem('quickai_flowchart_meta', JSON.stringify({
        id: saved.id,
        version: saved.version ?? 1
      }));
      navigate('/ai/flowchart', {
        state: {
          flowchartData: saved.workflow_data,
          userPrompt: saved.prompt || saved.title || 'Saved Workflow',
          workflowId: saved.id,
          workflowVersion: saved.version ?? 1,
          repoAnalysis: saved.workflow_data?.repoAnalysis || null
        }
      });
    } catch (error) {
      logApiFailure('Failed to open blueprint:', error);
      toast.error(error.response?.data?.message || 'Could not reopen blueprint.');
    } finally {
      setOpeningId(null);
    }
  };

  const coreFeatures = [
    {
      title: 'CodeFlow Studio',
      description: 'Turn an idea into a 10-stage interactive architecture blueprint.',
      Icon: Workflow,
      to: '/ai/codeflow?mode=idea',
      meta: 'Idea Engine'
    },
    {
      title: 'Repo Analyzer',
      description: 'Parse real GitHub imports, REST routes, layers & cycles via AST.',
      Icon: GitBranch,
      to: '/ai/codeflow?mode=repo',
      meta: 'Static AST'
    },
    {
      title: 'Shared Rooms',
      description: 'Collaborate live with zoom-safe cursors & role-based links.',
      Icon: Radio,
      to: '/shared-rooms',
      meta: liveParticipants > 0
        ? `${liveParticipants} live`
        : sharedRoomsCount > 0
          ? `${sharedRoomsCount} active`
          : 'Live Sync',
      isLive: liveParticipants > 0
    }
  ];

  return (
    <div className="authenticated-home-canvas min-h-screen pt-16">
      <div className="mx-auto max-w-6xl space-y-6 px-5 pb-24 pt-9 sm:px-8 sm:pt-11 lg:pr-20">
        {/* Top Greeting Row */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <motion.h1
              aria-label={greetingText}
              initial={prefersReducedMotion ? false : 'hidden'}
              animate="visible"
              variants={greetingContainerVariants}
              className="cf-title text-3xl font-semibold tracking-tight sm:text-[34px]"
            >
              {greetingWords.map((word, index) => (
                <motion.span
                  key={`${index}-${word}`}
                  variants={greetingWordVariants}
                  className="mr-[0.22em] inline-block last:mr-0"
                >
                  {word}
                </motion.span>
              ))}
            </motion.h1>
            <p className="cf-muted mt-1 text-sm">
              Architect from an idea, reverse-engineer a repo, or jump into a live room.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/ai')}
            className="cf-control-btn group inline-flex h-9 items-center gap-2 rounded-xl px-4 !text-xs font-semibold whitespace-nowrap transition cursor-pointer"
          >
            <span>Open Workspace</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>

        {/* Unified Charcoal Command Hub */}
        <section className="cf-card rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="cf-segmented inline-flex flex-wrap items-center gap-0.5 rounded-xl p-1" role="tablist" aria-label="Launch mode">
              {[
                { id: 'idea', label: 'Idea', Icon: Lightbulb },
                { id: 'repo', label: 'GitHub Repo', Icon: GitBranch },
                { id: 'room', label: 'Join Room', Icon: Radio },
                { id: 'tools', label: 'More Tools', Icon: LayoutGrid }
              ].map(({ id, label, Icon }) => {
                const active = mode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleModeSwitch(id)}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 !text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                      active ? 'cf-charcoal-pill' : 'cf-tab-inactive'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {mode === 'idea' && (
              <motion.form
                key="mode-idea"
                onSubmit={handleLaunchIdea}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                transition={{ duration: 0.14 }}
                className="space-y-3"
              >
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <input
                    id="launch-prompt"
                    type="text"
                    value={prompt}
                    onChange={(event) => setPrompt(event.target.value)}
                    placeholder="Describe your product or system architecture idea..."
                    aria-label="Describe your project idea"
                    className="cf-input h-12 min-w-0 flex-1 rounded-xl px-4 text-sm outline-none transition"
                  />
                  <button
                    type="submit"
                    className="cf-charcoal-btn inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl px-5 !text-xs font-semibold whitespace-nowrap transition cursor-pointer"
                  >
                    <span>Launch in CodeFlow</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="cf-muted text-xs">Try</span>
                  {promptSuggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => setPrompt(suggestion)}
                      className="cf-control-btn h-7 rounded-full px-3 !text-xs font-medium whitespace-nowrap transition cursor-pointer"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </motion.form>
            )}

            {mode === 'repo' && (
              <motion.form
                key="mode-repo"
                onSubmit={handleLaunchRepo}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                transition={{ duration: 0.14 }}
                className="space-y-2.5"
              >
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <div className="relative min-w-0 flex-1">
                    <GitBranch className="cf-muted pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" />
                    <input
                      type="text"
                      value={repoUrl}
                      onChange={(event) => {
                        setRepoUrl(event.target.value);
                        if (formError) setFormError('');
                      }}
                      placeholder="https://github.com/owner/repo"
                      aria-label="GitHub repository URL"
                      className="cf-input h-12 w-full rounded-xl pl-10 pr-20 font-mono text-xs outline-none transition sm:text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setRepoUrl(SAMPLE_REPO_URL);
                        setFormError('');
                      }}
                      className="cf-tab-inactive absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 !text-xs font-medium cursor-pointer"
                    >
                      Sample
                    </button>
                  </div>
                  <button
                    type="submit"
                    className="cf-charcoal-btn inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl px-5 !text-xs font-semibold whitespace-nowrap transition cursor-pointer"
                  >
                    <span>Analyze Repo</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
                {formError && <p className="text-xs text-rose-500">{formError}</p>}
              </motion.form>
            )}

            {mode === 'room' && (
              <motion.form
                key="mode-room"
                onSubmit={handleJoinRoom}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                transition={{ duration: 0.14 }}
                className="space-y-2.5"
              >
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <div className="relative min-w-0 flex-1">
                    <Link2 className="cf-muted pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" />
                    <input
                      type="text"
                      value={inviteLink}
                      onChange={(event) => {
                        setInviteLink(event.target.value);
                        if (formError) setFormError('');
                      }}
                      placeholder="Paste shared room invite link..."
                      aria-label="Room invite link"
                      className="cf-input h-12 w-full rounded-xl pl-10 pr-4 font-mono text-xs outline-none transition sm:text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="cf-charcoal-btn inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl px-5 !text-xs font-semibold whitespace-nowrap transition cursor-pointer"
                  >
                    <span>Join Live Room</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
                {formError && <p className="text-xs text-rose-500">{formError}</p>}
              </motion.form>
            )}

            {mode === 'tools' && (
              <motion.div
                key="mode-tools"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                transition={{ duration: 0.14 }}
                className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4"
              >
                {utilityLinks.map(({ title, Icon, to }) => (
                  <button
                    key={to}
                    type="button"
                    onClick={() => navigate(to)}
                    className="cf-control-btn group flex h-11 items-center justify-between gap-2 rounded-xl px-3.5 !text-xs font-medium whitespace-nowrap transition cursor-pointer"
                  >
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <Icon className="h-3.5 w-3.5 shrink-0 cf-muted" />
                      <span className="truncate">{title}</span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 cf-muted transition-transform group-hover:translate-x-0.5" />
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* Core Engineering Features Grid */}
        <section aria-label="Core features" className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {coreFeatures.map(({ title, description, Icon, to, meta, isLive }) => (
            <button
              key={title}
              type="button"
              onClick={() => navigate(to)}
              className="cf-card group flex flex-col justify-between rounded-2xl p-5 text-left transition duration-150 hover:-translate-y-0.5 cursor-pointer"
            >
              <div className="w-full space-y-3.5">
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="cf-divider-border grid h-10 w-10 shrink-0 place-items-center rounded-xl border">
                    <Icon className="h-4.5 w-4.5 cf-title" />
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold ${
                      isLive
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : 'cf-divider-border cf-muted'
                    }`}
                  >
                    {isLive && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />}
                    {meta}
                  </span>
                </div>

                <div>
                  <h2 className="cf-title text-base font-semibold tracking-tight">{title}</h2>
                  <p className="cf-muted mt-1 text-xs leading-relaxed">{description}</p>
                </div>
              </div>

              <div className="cf-divider-border mt-4 flex w-full items-center justify-between border-t pt-3 !text-xs font-medium cf-title">
                <span>Open</span>
                <ArrowRight className="h-3.5 w-3.5 cf-muted transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>
          ))}
        </section>

        {/* Recent Activity (Real NeonDB Blueprints & Repos) */}
        <section className="cf-card rounded-2xl p-5" aria-labelledby="home-recent-heading">
          <div className="cf-divider-border mb-3.5 flex items-center justify-between gap-3 border-b pb-3">
            <h2 id="home-recent-heading" className="cf-title text-sm font-semibold">
              Recent activity
            </h2>
            <button
              type="button"
              onClick={() => navigate('/ai')}
              className="cf-tab-inactive inline-flex items-center gap-1 rounded-lg px-2 py-1 !text-xs font-medium cursor-pointer"
            >
              <span>View all</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {loadingRecent ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs cf-muted">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading your blueprints...</span>
            </div>
          ) : recentWorkflows.length === 0 ? (
            <div className="flex flex-col items-center justify-between gap-3 py-5 text-center sm:flex-row sm:text-left">
              <p className="cf-muted text-sm">
                No saved blueprints yet. Launch CodeFlow or analyze a GitHub repo to get started.
              </p>
              <button
                type="button"
                onClick={() => navigate('/ai/codeflow?mode=repo')}
                className="cf-control-btn inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 !text-xs font-medium whitespace-nowrap cursor-pointer"
              >
                <GitBranch className="h-3.5 w-3.5" />
                <span>Analyze a Repo</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
              {recentWorkflows.map((item) => {
                const isRepo = Boolean(item.is_repo_analysis);
                const isOpening = openingId === item.id;
                const label = isRepo ? (item.repo_full_name || item.title) : (item.title || 'Untitled Blueprint');

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleOpenWorkflow(item)}
                    disabled={Boolean(openingId)}
                    className="group flex w-full items-center justify-between gap-3 py-3 text-left transition hover:opacity-85 cursor-pointer disabled:opacity-60"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="cf-divider-border grid h-8 w-8 shrink-0 place-items-center rounded-lg border">
                        {isRepo ? <GitBranch className="h-3.5 w-3.5 cf-muted" /> : <Workflow className="h-3.5 w-3.5 cf-muted" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="cf-title truncate text-sm font-medium">{label}</span>
                          <span className="cf-version-badge shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold">
                            {isRepo ? 'GitHub AST' : 'Idea'}
                          </span>
                          {(item.access_role === 'edit' || item.access_role === 'view') && (
                            <span className="cf-version-badge shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold">
                              {item.access_role === 'edit' ? 'Shared • Edit' : 'Shared • View'}
                            </span>
                          )}
                          <span className="cf-version-badge shrink-0 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-medium">
                            v{item.version ?? 1}
                          </span>
                        </div>
                        {isRepo && (item.files_analyzed > 0 || item.routes_count > 0) && (
                          <p className="cf-muted mt-0.5 truncate text-[11px]">
                            {[
                              item.files_analyzed > 0 ? `${item.files_analyzed} files` : null,
                              item.routes_count > 0 ? `${item.routes_count} routes` : null,
                              item.repo_branch || null
                            ].filter(Boolean).join(' • ')}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <span className="cf-muted hidden text-[11px] sm:inline">
                        {formatRelativeDate(item.updated_at)}
                      </span>
                      {isOpening ? (
                        <Loader2 className="h-4 w-4 animate-spin cf-muted" />
                      ) : (
                        <ArrowRight className="h-4 w-4 cf-muted transition-transform group-hover:translate-x-0.5" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default AuthenticatedHome;
