import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CreditCard,
  GitBranch,
  Layers,
  Link2,
  Loader2,
  Radio,
  RefreshCw,
  Workflow,
  X
} from 'lucide-react';
import { useAuth, useUser } from '@clerk/clerk-react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import toast from 'react-hot-toast';
import api, { logApiFailure } from '../config/api';
import Button from '../components/ui/Button';
import { parseInviteLink } from '../utils/parseInviteLink';

const SAMPLE_REPO_URL = 'https://github.com/bradtraversy/mern-tutorial';

const greetingContainerVariants = {
  hidden: {},
  visible: {
    transition: { delayChildren: 0.1, staggerChildren: 0.25 }
  }
};

const greetingWordVariants = {
  hidden: { opacity: 0, y: 10, filter: 'blur(3px)' },
  visible: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] }
  }
};

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08 }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.28 } }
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

const MetricCard = ({ label, value, detail, Icon, loading }) => (
  <motion.div
    variants={itemVariants}
    className="cf-card flex min-w-0 items-center gap-4 rounded-2xl p-5 sm:p-6"
  >
    <div className="tool-badge-neutral grid h-11 w-11 shrink-0 place-items-center rounded-xl border cf-divider-border">
      <Icon aria-hidden="true" className="h-5 w-5" />
    </div>
    <div className="min-w-0">
      <p className="cf-muted text-[11px] font-semibold uppercase tracking-wide">{label}</p>
      {loading ? (
        <div className="mt-2 h-7 w-16 animate-pulse rounded bg-[var(--surface-raised)]" />
      ) : (
        <p className="cf-title mt-1 truncate text-2xl font-semibold tracking-tight">{value}</p>
      )}
      <p className="cf-muted mt-0.5 truncate text-xs">{detail}</p>
    </div>
  </motion.div>
);

const Dashboard = () => {
  const navigate = useNavigate();
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const prefersReducedMotion = useReducedMotion();
  const outletContext = useOutletContext() || {};
  const {
    planStatus = null,
    planLoading = false,
    planError = false,
    credits = null,
    creditsLoading = false,
    refreshAccountStatus
  } = outletContext;

  const [workflows, setWorkflows] = useState([]);
  const [loadingWorkflows, setLoadingWorkflows] = useState(true);
  const [workflowsError, setWorkflowsError] = useState('');
  const [openingId, setOpeningId] = useState(null);
  const [quickRepoUrl, setQuickRepoUrl] = useState('');
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [joinLink, setJoinLink] = useState('');
  const [joinError, setJoinError] = useState('');

  const loadWorkflows = useCallback(async () => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      setWorkflows([]);
      setWorkflowsError('Sign in to view your blueprints and analyzed repositories.');
      setLoadingWorkflows(false);
      return;
    }

    setLoadingWorkflows(true);
    setWorkflowsError('');
    try {
      const token = await getToken();
      const { data } = await api.get('/api/workflows', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!data?.success || !Array.isArray(data.workflows)) {
        throw new Error(data?.message || 'Could not load saved blueprints.');
      }
      setWorkflows(data.workflows);
    } catch (error) {
      logApiFailure('Workflows fetch failed:', error);
      setWorkflows([]);
      setWorkflowsError(
        error.response?.data?.message ||
        'Saved blueprints could not be reached. Check the backend connection and retry.'
      );
    } finally {
      setLoadingWorkflows(false);
    }
  }, [getToken, isLoaded, isSignedIn]);

  useEffect(() => {
    loadWorkflows();
  }, [loadWorkflows]);

  const totalBlueprints = workflows.length;
  const repoAnalysesCount = useMemo(
    () => workflows.filter((item) => Boolean(item.is_repo_analysis)).length,
    [workflows]
  );

  const handleQuickAnalyze = (event) => {
    event.preventDefault();
    const trimmed = quickRepoUrl.trim();
    if (!trimmed) {
      toast.error('Paste a public GitHub repository URL or click Sample.');
      return;
    }
    navigate(`/ai/codeflow?mode=repo&repoUrl=${encodeURIComponent(trimmed)}&autoRun=true`);
  };

  const handleJoinRoomSubmit = (event) => {
    event.preventDefault();
    const result = parseInviteLink(joinLink);
    if (result.error) {
      setJoinError(result.error);
      return;
    }
    setJoinError('');
    setIsJoinModalOpen(false);
    setJoinLink('');
    navigate(result.targetPath);
  };

  const handleOpenWorkflowRow = async (item) => {
    if (!item?.id || openingId) return;
    setOpeningId(item.id);
    try {
      const token = await getToken();
      const { data } = await api.get(`/api/workflows/${item.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!data?.success || !data.workflow?.workflow_data) {
        throw new Error(data?.message || 'Saved workflow data is unavailable.');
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
      logApiFailure('Failed to reopen workflow:', error);
      toast.error(error.response?.data?.message || error.message || 'Could not reopen blueprint.');
    } finally {
      setOpeningId(null);
    }
  };

  const greetingName = user?.firstName?.trim() || user?.fullName?.trim() || 'there';
  const greetingText = `Welcome back, ${greetingName}`;
  const greetingWords = ['Welcome', 'back,', ...greetingName.split(/\s+/)];

  const planMetricValue = planError
    ? 'Unavailable'
    : planStatus?.planName
      ? planStatus.planName
      : 'Starter';

  const planMetricDetail = creditsLoading
    ? 'Loading credits...'
    : Number.isFinite(credits)
      ? `${credits} credits remaining`
      : planStatus?.paidUntil && !planError
        ? `Until ${new Date(planStatus.paidUntil).toLocaleDateString('en-IN')}`
        : 'Synced with your account';

  return (
    <div className="w-full space-y-7">
      {/* Greeting Header */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <p className="cf-muted mb-1.5 text-[11px] font-bold uppercase tracking-[0.16em]">
          Workspace overview
        </p>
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
        <p className="cf-muted mt-1.5 text-sm">
          Your saved blueprints, analyzed repositories, and plan status in one place.
        </p>
      </motion.div>

      {/* Quick-Launch Feature #1 Strip */}
      <section
        aria-label="Quick launch"
        className="cf-card rounded-2xl p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <button
            type="button"
            onClick={() => navigate('/ai/codeflow?mode=idea')}
            className="cf-control-btn inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold whitespace-nowrap transition cursor-pointer"
          >
            <Workflow className="h-4 w-4" />
            New Idea Blueprint
          </button>

          <button
            type="button"
            onClick={() => {
              setJoinError('');
              setIsJoinModalOpen(true);
            }}
            className="cf-control-btn inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap transition cursor-pointer"
          >
            <Radio className="h-4 w-4" />
            Join Room
          </button>

          <form
            onSubmit={handleQuickAnalyze}
            className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center"
          >
            <div className="relative min-w-0 flex-1">
              <GitBranch className="cf-muted pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" />
              <input
                type="text"
                value={quickRepoUrl}
                onChange={(event) => setQuickRepoUrl(event.target.value)}
                placeholder="Paste a GitHub repo URL..."
                aria-label="GitHub repository URL"
                className="cf-input h-10 w-full rounded-xl pl-9 pr-20 font-mono text-xs outline-none transition sm:text-sm"
              />
              <button
                type="button"
                onClick={() => setQuickRepoUrl(SAMPLE_REPO_URL)}
                className="cf-tab-inactive absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap transition cursor-pointer"
              >
                Sample
              </button>
            </div>
            <button
              type="submit"
              className="cf-charcoal-btn inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap transition cursor-pointer"
            >
              Analyze
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      </section>

      {/* 3 Real Account KPI Cards */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        <MetricCard
          label="Saved Blueprints"
          value={workflowsError ? '—' : totalBlueprints}
          detail="Idea CodeFlows + analyzed repos"
          Icon={Layers}
          loading={loadingWorkflows}
        />

        <MetricCard
          label="Repos Analyzed"
          value={workflowsError ? '—' : repoAnalysesCount}
          detail="AST Engine"
          Icon={GitBranch}
          loading={loadingWorkflows}
        />

        <MetricCard
          label="Active Plan & Credits"
          value={planMetricValue}
          detail={planMetricDetail}
          Icon={CreditCard}
          loading={planLoading}
        />
      </motion.div>

      {/* Recent Activity Feed */}
      <motion.section
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.16, duration: 0.3 }}
        className="cf-card rounded-2xl p-5 sm:p-6"
        aria-labelledby="recent-activity-title"
      >
        <div className="cf-divider-border mb-4 flex flex-wrap items-center justify-between gap-3 border-b pb-4">
          <div>
            <h2 id="recent-activity-title" className="cf-title text-base font-semibold">
              Recent activity
            </h2>
            <p className="cf-muted mt-0.5 text-xs">
              Click any Idea CodeFlow or GitHub AST scan to reopen its interactive canvas.
            </p>
          </div>
          {(workflowsError || planError) && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                loadWorkflows();
                refreshAccountStatus?.();
              }}
              className="rounded-lg px-3 py-1.5 text-xs"
            >
              <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
              Retry
            </Button>
          )}
        </div>

        <div className="space-y-2.5">
          {loadingWorkflows ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs cf-muted">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading your blueprints...</span>
            </div>
          ) : workflowsError ? (
            <div className="flex flex-col items-center py-10 text-center">
              <div className="tool-badge-neutral mb-3 grid h-12 w-12 place-items-center rounded-xl border cf-divider-border">
                <Layers aria-hidden="true" className="h-5 w-5" />
              </div>
              <p className="cf-muted max-w-md text-sm">{workflowsError}</p>
            </div>
          ) : workflows.length > 0 ? (
            workflows.slice(0, 12).map((item) => {
              const isRepo = Boolean(item.is_repo_analysis);
              const isOpening = openingId === item.id;
              const repoLabel = item.repo_full_name || item.title || 'Analyzed Repo';
              const metaParts = [];
              if (isRepo) {
                if (item.files_analyzed > 0) metaParts.push(`${item.files_analyzed} files`);
                if (item.routes_count > 0) metaParts.push(`${item.routes_count} routes`);
                if (item.repo_branch) metaParts.push(item.repo_branch);
              }

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpenWorkflowRow(item)}
                  disabled={Boolean(openingId)}
                  className="cf-divider-border group flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition hover:bg-black/[0.03] dark:hover:bg-white/[0.04] cursor-pointer disabled:opacity-60"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="tool-badge-neutral grid h-9 w-9 shrink-0 place-items-center rounded-lg border cf-divider-border">
                      {isRepo ? <GitBranch className="h-4 w-4" /> : <Workflow className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="cf-title truncate text-sm font-medium">
                          {isRepo ? repoLabel : (item.title || 'Untitled Blueprint')}
                        </span>
                        {isRepo && (
                          <span className="cf-version-badge shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold">
                            GitHub AST
                          </span>
                        )}
                        {(item.access_role === 'edit' || item.access_role === 'view') && (
                          <span className="cf-version-badge shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold">
                            {item.access_role === 'edit' ? 'Shared • Edit' : 'Shared • View'}
                          </span>
                        )}
                        <span className="cf-version-badge shrink-0 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-medium">
                          v{item.version ?? 1}
                        </span>
                      </div>
                      <p className="cf-muted mt-0.5 truncate text-xs">
                        {isRepo && metaParts.length > 0
                          ? metaParts.join(' • ')
                          : item.prompt}
                      </p>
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
            })
          ) : (
            <div className="flex flex-col items-center py-12 text-center">
              <div className="tool-badge-neutral mb-4 grid h-14 w-14 place-items-center rounded-2xl border cf-divider-border">
                <Layers aria-hidden="true" className="h-6 w-6" />
              </div>
              <p className="cf-title text-base font-semibold">No blueprints or repo scans yet</p>
              <p className="cf-muted mt-1 max-w-sm text-sm">
                Start with a product idea or paste a public GitHub URL to map its architecture.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate('/ai/codeflow?mode=idea')}
                  className="cf-control-btn inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-semibold whitespace-nowrap transition cursor-pointer"
                >
                  <Workflow className="h-4 w-4" />
                  Create First Blueprint
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/ai/codeflow?mode=repo')}
                  className="cf-charcoal-btn inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-semibold whitespace-nowrap transition cursor-pointer"
                >
                  <GitBranch className="h-4 w-4" />
                  Analyze a GitHub Repo
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.section>

      {/* Lightweight Join Room Modal */}
      {isJoinModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="join-room-modal-title"
          onClick={() => setIsJoinModalOpen(false)}
        >
          <form
            onSubmit={handleJoinRoomSubmit}
            onClick={(e) => e.stopPropagation()}
            className="cf-modal w-full max-w-md rounded-2xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="join-room-modal-title" className="cf-title text-sm font-semibold">
                  Join a Collab Room
                </h2>
                <p className="cf-muted mt-0.5 text-xs">
                  Paste a shared Nexora invite link to open the live canvas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsJoinModalOpen(false)}
                aria-label="Close join room dialog"
                className="cf-tab-inactive flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="relative">
                <Link2 className="cf-muted pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={joinLink}
                  onChange={(event) => {
                    setJoinLink(event.target.value);
                    if (joinError) setJoinError('');
                  }}
                  placeholder="https://.../codeflow/<id>?invite=<token>"
                  aria-label="Room invite link"
                  className="cf-input h-10 w-full rounded-xl pl-9 pr-3 font-mono text-xs outline-none transition"
                />
              </div>
              {joinError && (
                <p className="text-[11px] text-rose-500">{joinError}</p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsJoinModalOpen(false)}
                className="cf-control-btn h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="cf-charcoal-btn inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold cursor-pointer"
              >
                Join Room
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
