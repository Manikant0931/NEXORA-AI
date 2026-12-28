import React, { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Menu, Sparkles, Workflow, X } from 'lucide-react';
import Sidebar from '../components/Sidebar';
import Brand from '../components/Brand';
import { SignIn, useUser } from '@clerk/clerk-react';
import { motion, AnimatePresence } from 'framer-motion';

const Layout = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebar, setSidebar] = useState(false);
  const { user, isLoaded } = useUser();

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
    return (
      <main className="auth-screen">
        <header className="auth-topbar">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-3 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            aria-label="Return to Nexora AI home"
          >
            <Brand />
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm font-medium text-slate-300 transition hover:border-white/20 hover:bg-white/[0.04] hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to site
          </button>
        </header>

        <section className="auth-layout">
          <div className="auth-story">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-violet-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.65)]" />
              Your AI workspace
            </div>
            <h1 className="max-w-xl text-4xl font-semibold leading-[1.08] text-white sm:text-5xl lg:text-6xl">
              Turn your next big idea into a <span className="text-violet-300">clear plan.</span>
            </h1>
            <p className="mt-6 max-w-lg text-base leading-7 text-slate-400 sm:text-lg">
              Sign in to plan projects, create content, and keep your work together in one focused workspace.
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
        <button type="button" onClick={() => navigate('/')} aria-label="Nexora AI home">
          <Brand compact />
        </button>
        <button
          type="button"
          onClick={() => setSidebar((open) => !open)}
          className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/5"
          aria-label={sidebar ? 'Close navigation' : 'Open navigation'}
        >
          {sidebar ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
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
        <Sidebar sidebar={sidebar} setSidebar={setSidebar} />
        <main className="min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto min-h-full w-full max-w-[1480px] px-4 py-6 sm:px-7 sm:py-8 lg:px-10 lg:py-10">
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="min-h-full"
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
