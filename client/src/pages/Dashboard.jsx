import React, { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Layers, RefreshCw, Sparkles } from 'lucide-react';
import { useAuth, useUser } from '@clerk/clerk-react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import api, { logApiFailure } from '../config/api';
import Button from '../components/ui/Button';
import CreationItem from '../components/CreationItem';

const greetingContainerVariants = {
  hidden: {},
  visible: {
    transition: { delayChildren: 0.15, staggerChildren: 0.45 }
  }
};

const greetingWordVariants = {
  hidden: { opacity: 0, y: 12, filter: 'blur(4px)' },
  visible: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] }
  }
};

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1 }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35 } }
};

const MetricCard = ({ label, value, detail, Icon, loading }) => (
  <motion.div
    variants={itemVariants}
    className="glass-card flex min-w-0 items-center gap-4 p-5 sm:p-6"
  >
    <div className="tool-badge-neutral grid h-11 w-11 shrink-0 place-items-center rounded-xl">
      <Icon aria-hidden="true" className="h-5 w-5" />
    </div>
    <div className="min-w-0">
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">{label}</p>
      {loading ? (
        <div className="mt-2 h-7 w-16 animate-pulse rounded bg-[var(--surface-raised)]" />
      ) : (
        <p className="mt-1 truncate text-2xl font-bold text-[var(--foreground)]">{value}</p>
      )}
      <p className="mt-1 text-xs text-[var(--muted)]">{detail}</p>
    </div>
  </motion.div>
);

const Dashboard = () => {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const prefersReducedMotion = useReducedMotion();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [overviewError, setOverviewError] = useState('');
  const [planStatus, setPlanStatus] = useState(null);
  const [planLoading, setPlanLoading] = useState(true);
  const [planError, setPlanError] = useState(false);

  const loadOverview = useCallback(async () => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      setOverview(null);
      setOverviewError('Sign in to view your workspace activity.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setOverviewError('');
    try {
      const token = await getToken();
      const { data } = await api.get('/api/ai/dashboard', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!data?.success || !data.data) {
        throw new Error(data?.message || 'Workspace activity could not be loaded.');
      }
      setOverview(data.data);
    } catch (error) {
      logApiFailure('Workspace activity request failed:', error);
      setOverview(null);
      setOverviewError(
        error.response?.data?.message ||
        'Workspace activity could not be reached. Check the backend connection and retry.'
      );
    } finally {
      setLoading(false);
    }
  }, [getToken, isLoaded, isSignedIn]);

  const loadPlanStatus = useCallback(async () => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      setPlanStatus(null);
      setPlanError(true);
      setPlanLoading(false);
      return;
    }

    setPlanLoading(true);
    setPlanError(false);
    try {
      const token = await getToken();
      const { data } = await api.get('/api/payments/status', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!data?.success || !data.planName) {
        throw new Error(data?.message || 'Plan status could not be loaded.');
      }
      setPlanStatus(data);
    } catch (error) {
      logApiFailure('Plan status request failed:', error);
      setPlanStatus(null);
      setPlanError(true);
    } finally {
      setPlanLoading(false);
    }
  }, [getToken, isLoaded, isSignedIn]);

  useEffect(() => {
    loadOverview();
    loadPlanStatus();
  }, [loadOverview, loadPlanStatus]);

  const recentCreations = overview?.creations || [];
  const greetingName = user?.firstName?.trim() || user?.fullName?.trim() || 'there';
  const greetingText = `Welcome back, ${greetingName}`;
  const greetingWords = ['Welcome', 'back,', ...greetingName.split(/\s+/)];

  return (
    <div className="w-full">
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-[var(--muted)]">
          Workspace overview
        </p>
        <motion.h1
          aria-label={greetingText}
          initial={prefersReducedMotion ? false : 'hidden'}
          animate="visible"
          variants={greetingContainerVariants}
          className="home-greeting-title text-3xl font-outfit font-semibold text-[var(--foreground)] sm:text-[34px]"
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
        <p className="mt-2 text-sm text-[var(--muted)]">
          Your saved work and plan, sourced from your account.
        </p>
      </motion.div>

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="mb-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
      >
        <MetricCard
          label="Saved creations"
          value={overviewError ? '—' : overview?.totalCreations ?? '—'}
          detail="Stored in your account"
          Icon={Layers}
          loading={loading}
        />

        <motion.div
          variants={itemVariants}
          className="glass-card flex min-w-0 items-center gap-4 p-5 sm:p-6"
        >
          <div className="tool-badge-neutral grid h-11 w-11 shrink-0 place-items-center rounded-xl">
            <Sparkles aria-hidden="true" className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Active plan</p>
            {planLoading ? (
              <div className="mt-2 h-7 w-24 animate-pulse rounded bg-[var(--surface-raised)]" />
            ) : (
              <p className="mt-1 truncate text-2xl font-bold text-[var(--foreground)]">
                {planError ? 'Could not load' : planStatus.planName}
              </p>
            )}
            {planStatus?.paidUntil && !planError && (
              <p className="mt-1 text-xs text-[var(--muted)]">
                Until {new Date(planStatus.paidUntil).toLocaleDateString('en-IN')}
              </p>
            )}
          </div>
        </motion.div>

        <MetricCard
          label="Saved this month"
          value={overviewError ? '—' : overview?.creationsThisMonth ?? '—'}
          detail="Account activity since month start"
          Icon={CalendarDays}
          loading={loading}
        />
      </motion.div>

      <motion.section
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.25, duration: 0.4 }}
        className="glass-card rounded-2xl p-5 text-[var(--foreground)] sm:p-7"
        aria-labelledby="recent-activity-title"
      >
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
          <div>
            <h2 id="recent-activity-title" className="text-lg font-outfit font-semibold text-[var(--foreground)]">
              Recent activity
            </h2>
            <p className="mt-1 text-xs text-[var(--muted)]">Your latest saved work.</p>
          </div>
          {(overviewError || planError) && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                loadOverview();
                loadPlanStatus();
              }}
              className="rounded-lg px-3 py-2 text-xs"
            >
              <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
              Retry
            </Button>
          )}
        </div>

        <div className="space-y-4">
          {loading ? (
            [1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-20 animate-pulse rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]"
              />
            ))
          ) : overviewError ? (
            <div className="flex flex-col items-center py-10 text-center">
              <div className="tool-badge-neutral mb-4 grid h-14 w-14 place-items-center rounded-2xl">
                <Layers aria-hidden="true" className="h-6 w-6" />
              </div>
              <p className="max-w-lg text-sm text-[var(--muted)]">{overviewError}</p>
            </div>
          ) : recentCreations.length > 0 ? (
            recentCreations.map((item, index) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <CreationItem item={item} />
              </motion.div>
            ))
          ) : (
            <div className="flex flex-col items-center py-12 text-center">
              <div className="tool-badge-neutral mb-4 grid h-16 w-16 place-items-center rounded-2xl">
                <Layers aria-hidden="true" className="h-7 w-7" />
              </div>
              <p className="text-base font-medium text-[var(--foreground)]">No saved work yet</p>
              <p className="mt-1 max-w-sm text-sm text-[var(--muted)]">
                New creations will appear here after they are saved.
              </p>
              <Button as={Link} to="/ai/codeflow" variant="secondary" className="mt-5 rounded-xl px-4 py-2.5 text-sm">
                Open CodeFlow
              </Button>
            </div>
          )}
        </div>
      </motion.section>
    </div>
  );
};

export default Dashboard;
