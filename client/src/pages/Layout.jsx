import Button from '../components/ui/Button';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, GitBranch, Layers, Loader2, LogOut, Workflow, X } from 'lucide-react';
import Sidebar from '../components/Sidebar';
import Brand from '../components/Brand';
import ProfileMenu from '../components/ProfileMenu';
import ThemeToggle from '../components/ThemeToggle';
import OnboardingLaunchpad from '../components/OnboardingLaunchpad';
import { isOnboardingCompleted } from '../utils/onboarding';
import { SignIn, useAuth, useClerk, useUser } from '@clerk/clerk-react';
import { motion, AnimatePresence } from 'framer-motion';
import Navbar from '../components/Navbar';
import api, { logApiFailure } from '../config/api';
import toast from 'react-hot-toast';

const Layout = ({ onOpenChat }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const workspaceMainRef = useRef(null);
  const [guestBannerVisible, setGuestBannerVisible] = useState(true);
  const { user, isLoaded } = useUser();
  const { getToken, isSignedIn } = useAuth();
  const { openSignIn, signOut } = useClerk();
  const [onboardingDone, setOnboardingDone] = useState(true);
  const [planStatus, setPlanStatus] = useState(null);
  const [planLoading, setPlanLoading] = useState(true);
  const [planError, setPlanError] = useState(false);
  const [credits, setCredits] = useState(null);
  const [creditsLoading, setCreditsLoading] = useState(true);
  const [sharedLiveCount, setSharedLiveCount] = useState(0);

  const refreshSharedLiveCount = useCallback(async () => {
    if (!isLoaded || !isSignedIn) {
      setSharedLiveCount(0);
      return;
    }
    try {
      const token = await getToken();
      const { data } = await api.get('/api/workflows/shared', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (data?.success) {
        const all = [...(data.sharedByMe || []), ...(data.joinedRooms || [])];
        const liveRoomsTotal = all.reduce((sum, r) => sum + (Number(r.liveCount) || 0), 0);
        setSharedLiveCount(liveRoomsTotal);
      }
    } catch {
      // Non-blocking indicator
    }
  }, [getToken, isLoaded, isSignedIn]);

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      refreshSharedLiveCount();
    }
  }, [isLoaded, isSignedIn, refreshSharedLiveCount]);

  useEffect(() => {
    if (isLoaded && user?.id) {
      setOnboardingDone(isOnboardingCompleted(user.id));
    }
  }, [isLoaded, user?.id]);

  const loadAccountStatus = useCallback(async () => {
    if (!isLoaded || !isSignedIn) {
      setPlanStatus(null);
      setPlanLoading(false);
      setCredits(null);
      setCreditsLoading(false);
      return;
    }

    setPlanLoading(true);
    setPlanError(false);
    setCreditsLoading(true);

    try {
      const token = await getToken();
      const headers = { Authorization: `Bearer ${token}` };
      const [planRes, creditsRes] = await Promise.allSettled([
        api.get('/api/payments/status', { headers }),
        api.get('/api/credits', { headers })
      ]);

      if (planRes.status === 'fulfilled' && planRes.value?.data?.success && planRes.value.data.planName) {
        setPlanStatus(planRes.value.data);
      } else {
        if (planRes.status === 'rejected') {
          logApiFailure('Plan status request failed:', planRes.reason);
        }
        setPlanStatus(null);
        setPlanError(true);
      }

      if (creditsRes.status === 'fulfilled' && creditsRes.value?.data?.success) {
        setCredits(Number(creditsRes.value.data.credits));
      } else {
        setCredits(null);
      }
    } finally {
      setPlanLoading(false);
      setCreditsLoading(false);
    }
  }, [getToken, isLoaded, isSignedIn]);

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      loadAccountStatus();
    }
  }, [isLoaded, isSignedIn, loadAccountStatus]);

  const handleSignOut = async () => {
    try {
      await signOut({ redirectUrl: '/' });
    } catch (error) {
      toast.error(error?.message || 'Unable to sign out. Please try again.');
    }
  };

  useEffect(() => {
    if (workspaceMainRef.current) workspaceMainRef.current.scrollTop = 0;
  }, [location.pathname]);

  if (!isLoaded) {
    return (
      <div className="app-frame flex min-h-screen flex-col items-center justify-center">
        <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-primary">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
        <span className="text-sm font-medium text-slate-400">Preparing your workspace…</span>
      </div>
    );
  }

  if (!user) {
    const guestAccessible = location.pathname === '/ai/blogs' ||
      location.pathname === '/ai/community' ||
      location.pathname.startsWith('/ai/blog/');

    if (guestAccessible) {
      return (
        <main className="min-h-screen bg-[var(--background)] text-white">
          <Navbar />
          <div className="mx-auto max-w-6xl px-5 pb-10 pt-24 sm:px-8">
            {guestBannerVisible && (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-300/15 bg-indigo-300/[0.06] px-4 py-3">
                <p className="text-sm text-slate-300">Sign in to publish posts, save workflows, and use AI tools.</p>
                <div className="flex items-center gap-2">
                  <Button type="button" onClick={() => openSignIn({ signUpUrl: '/sign-up' })} className="text-xs font-semibold text-indigo-300 hover:text-indigo-200">Sign in</Button>
                  <Button type="button" onClick={() => setGuestBannerVisible(false)} className="rounded-md p-1 text-slate-500 hover:bg-white/[0.06] hover:text-slate-200" aria-label="Dismiss sign-in message">
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
            <Outlet />
          </div>
        </main>
      );
    }

    return (
      <main className="auth-screen">
        <header className="auth-topbar">
          <Button
            type="button"
            onClick={() => navigate('/')}
            className="site-brand-button flex items-center gap-3 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            aria-label="Return to Nexora AI home"
          >
            <Brand />
          </Button>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              onClick={() => navigate('/')}
              className="site-header-control inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm font-medium text-slate-300 transition hover:border-white/20 hover:bg-white/[0.04] hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to site
            </Button>
          </div>
        </header>

        <section className="auth-layout">
          <div className="auth-story">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-violet-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.65)]" />
              Your AI workspace
            </div>
            <h1 className="max-w-xl text-4xl font-semibold leading-[1.08] text-white sm:text-5xl lg:text-6xl">
              Turn your project goals into a <span className="text-violet-300">clear plan.</span>
            </h1>
            <p className="mt-6 max-w-lg text-base leading-7 text-slate-400 sm:text-lg">
              Sign in to access saved blueprints, drafts, and workspace tools.
            </p>
            <div className="mt-10 grid max-w-lg grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                { label: 'Plan', detail: 'Map your idea', Icon: Workflow },
                { label: 'Create', detail: 'Build with AI', Icon: Layers },
                { label: 'Refine', detail: 'Ship with focus', Icon: ArrowRight },
              ].map(({ label, detail, Icon }) => (
                <div key={label} className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
                  <Icon className="mb-4 h-4 w-4 text-violet-300" />
                  <p className="text-sm font-semibold text-slate-100">{label}</p>
                  <p className="mt-1 text-xs text-slate-500">{detail}</p>
                </div>
              ))}
            </div>
            <p className="mt-8 text-xs text-slate-500">
              Thoughtful tools for turning rough ideas into meaningful work.
            </p>
          </div>

          <div className="auth-panel">
            <SignIn
              signUpUrl="/sign-up"
              fallbackRedirectUrl={`${location.pathname}${location.search}`}
              signUpFallbackRedirectUrl={`${location.pathname}${location.search}`}
            />
          </div>
        </section>
      </main>
    );
  }

  const isDashboardLanding = location.pathname === '/ai' || location.pathname === '/ai/dashboard';
  if (user && isDashboardLanding && !onboardingDone) {
    return (
      <OnboardingLaunchpad
        userId={user.id}
        firstName={user.firstName?.trim() || ''}
        onComplete={() => setOnboardingDone(true)}
      />
    );
  }

  const isFlowchartRoute =
    location.pathname === '/ai/flowchart' ||
    location.pathname.startsWith('/ai/flowchart/') ||
    location.pathname.startsWith('/codeflow/');
  const currentParams = new URLSearchParams(location.search);
  const currentMode = currentParams.get('mode');
  const isRepoModeActive = location.pathname === '/ai/codeflow' && currentMode === 'repo';

  return (
    <div className="app-frame flex h-screen flex-col overflow-hidden">
      {/* Clean Single-Row Compact Header (< 768px) — navigation items live in the sidebar */}
      <header className="cf-toolbar sticky top-0 z-50 flex h-[56px] w-full shrink-0 items-center justify-between gap-2 border-b px-3 backdrop-blur-xl sm:px-5 md:hidden">
        <Button
          type="button"
          variant="ghost"
          onClick={() => navigate('/')}
          className="site-brand-button shrink-0 px-1"
          aria-label="Nexora AI home"
        >
          <Brand compact />
        </Button>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => navigate('/ai/codeflow?mode=repo')}
            aria-current={isRepoModeActive ? 'page' : undefined}
            className="cf-charcoal-btn hidden h-9 items-center gap-2 rounded-xl px-3.5 text-xs font-semibold tracking-tight whitespace-nowrap transition duration-150 hover:-translate-y-px cursor-pointer sm:inline-flex"
          >
            <GitBranch aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            <span>Repo Analyzer</span>
          </button>
          <ThemeToggle placement="inline" />
          <ProfileMenu showSignOut={false} showPlan={false} showIdentity={false} />
          <button
            type="button"
            onClick={handleSignOut}
            aria-label="Sign out"
            title="Sign out"
            className="cf-control-btn inline-flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 rounded-lg p-0 text-xs font-medium whitespace-nowrap transition cursor-pointer sm:w-auto sm:px-3"
          >
            <LogOut aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1">
        <Sidebar
          onOpenChat={onOpenChat}
          planStatus={planStatus}
          planLoading={planLoading}
          sharedLiveCount={sharedLiveCount}
        />
        <main
          ref={workspaceMainRef}
          className={`min-w-0 flex-1 ${isFlowchartRoute ? 'flex flex-col overflow-hidden' : 'overflow-y-auto'}`}
        >
          <div
            className={
              isFlowchartRoute
                ? 'flex h-full w-full flex-col'
                : 'mx-auto min-h-full w-full max-w-[1480px] px-4 pb-24 sm:pl-7 sm:pr-20 lg:px-10 lg:pr-20'
            }
          >
            <header
              className={
                isFlowchartRoute
                  ? 'sticky top-0 z-20 hidden h-[56px] shrink-0 items-center justify-end gap-2 border-b border-white/[0.08] bg-[var(--background)]/95 px-4 backdrop-blur-xl md:flex'
                  : 'sticky top-0 z-20 -mx-4 mb-6 hidden min-h-[58px] items-center justify-end gap-2 border-b border-white/[0.08] bg-[var(--background)]/90 px-4 backdrop-blur-xl sm:-mx-7 sm:px-7 md:flex lg:-mx-10 lg:pl-10 lg:pr-20'
              }
            >
              {/* Right: Premium Repo Analyzer CTA + Theme + Profile + Sign Out */}
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate('/ai/codeflow?mode=repo')}
                  aria-current={isRepoModeActive ? 'page' : undefined}
                  className="cf-charcoal-btn inline-flex h-9 items-center gap-2 rounded-xl px-4 text-xs font-semibold tracking-tight whitespace-nowrap transition duration-150 hover:-translate-y-px cursor-pointer"
                >
                  <GitBranch aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                  <span>Repo Analyzer</span>
                </button>

                <ThemeToggle placement="inline" className="mx-0.5" />
                <ProfileMenu showSignOut={false} showPlan={false} showIdentity={false} />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleSignOut}
                  className="site-header-control shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap"
                >
                  <LogOut aria-hidden="true" className="h-4 w-4" />
                  <span className="hidden sm:inline">Sign out</span>
                </Button>
              </div>
            </header>
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className={
                  isFlowchartRoute
                    ? 'workspace-page min-h-0 flex-1 overflow-hidden'
                    : 'workspace-page min-h-full pt-5 md:pt-0'
                }
              >
                <Outlet
                  context={{
                    planStatus,
                    planLoading,
                    planError,
                    credits,
                    creditsLoading,
                    refreshAccountStatus: loadAccountStatus,
                    refreshSharedLiveCount
                  }}
                />
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>
    </div>
  );
};

export default Layout;
