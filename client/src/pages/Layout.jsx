
import Button from '../components/ui/Button';
import React, { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, LogOut, Menu, Sparkles, Workflow, X } from 'lucide-react';
import Sidebar from '../components/Sidebar';
import Brand from '../components/Brand';
import ProfileMenu from '../components/ProfileMenu';
import ThemeToggle from '../components/ThemeToggle';
import { SignIn, useClerk, useUser } from '@clerk/clerk-react';
import { motion, AnimatePresence } from 'framer-motion';
import Navbar from '../components/Navbar';
import toast from 'react-hot-toast';

const Layout = ({ onOpenChat }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const workspaceMainRef = useRef(null);
  const [sidebar, setSidebar] = useState(false);
  const [guestBannerVisible, setGuestBannerVisible] = useState(true);
  const { user, isLoaded } = useUser();
  const { openSignIn, signOut } = useClerk();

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
          <Sparkles className="h-5 w-5" />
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
                { label: 'Create', detail: 'Build with AI', Icon: Sparkles },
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
            <SignIn signUpUrl="/sign-up" />
          </div>
        </section>
      </main>
    );
  }

  return (
    <div className="app-frame flex h-screen flex-col overflow-hidden">
      <nav className="sticky top-0 z-50 flex h-16 w-full items-center justify-between border-b border-white/[0.08] bg-[#0b0d13]/90 px-4 backdrop-blur-xl md:hidden">
        <Button type="button" onClick={() => navigate('/')} className="site-brand-button" aria-label="Nexora AI home">
          <Brand compact />
        </Button>
        <Button
          type="button"
          onClick={() => setSidebar((open) => !open)}
          className="site-header-icon-control grid h-10 w-10 place-items-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/5"
          aria-label={sidebar ? 'Close navigation' : 'Open navigation'}
        >
          {sidebar ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>
      </nav>

      <AnimatePresence>
        {sidebar && (
          <motion.button
            type="button"
            aria-label="Close navigation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-30 bg-black/65 backdrop-blur-sm md:hidden"
            onClick={() => setSidebar(false)}
          />
        )}
      </AnimatePresence>

      <div className="relative flex min-h-0 flex-1">
        <Sidebar sidebar={sidebar} setSidebar={setSidebar} onOpenChat={onOpenChat} />
        <main
          ref={workspaceMainRef}
          className={`min-w-0 flex-1 ${location.pathname === '/ai/flowchart' ? 'flex flex-col overflow-hidden' : 'overflow-y-auto'}`}
        >
          <div className={location.pathname === '/ai/flowchart' ? 'flex h-full w-full flex-col' : 'mx-auto min-h-full w-full max-w-[1480px] px-4 pb-8 sm:px-7 lg:px-10'}>
            <header className={location.pathname === '/ai/flowchart'
              ? 'sticky top-0 z-20 flex h-[56px] shrink-0 items-center justify-end border-b border-white/[0.08] bg-[var(--background)]/95 px-4 backdrop-blur-xl'
              : 'sticky top-0 z-20 -mx-4 mb-6 flex min-h-[58px] items-center justify-end border-b border-white/[0.08] bg-[var(--background)]/90 px-4 backdrop-blur-xl sm:-mx-7 sm:px-7 lg:-mx-10 lg:px-10'
            }>
              <div className="flex shrink-0 items-center gap-2">
                <ThemeToggle placement="inline" className="mr-1" />
                <ProfileMenu showSignOut={false} showPlan={false} showIdentity={false} />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleSignOut}
                  className="site-header-control shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium"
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
                className={location.pathname === '/ai/flowchart' ? 'workspace-page min-h-0 flex-1 overflow-hidden' : 'workspace-page min-h-full'}
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>
    </div>
  );
};

export default Layout;
