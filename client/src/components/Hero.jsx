import Button from './ui/Button';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowDown,
  ArrowRight,
  Check,
  Code2,
  FileText,
  GitBranch,
  Network,
  Route,
  ShieldCheck,
  Workflow
} from 'lucide-react';

const roadmap = [
  { title: 'Define the problem', detail: 'Scope, users, and success criteria', Icon: FileText, state: 'Complete' },
  { title: 'Shape the architecture', detail: 'Services, data, and integrations', Icon: Workflow, state: 'In progress' },
  { title: 'Build the first version', detail: 'Staged tasks and milestones', Icon: Code2, state: 'Next up' },
];

const repoPreviewRows = [
  { title: 'Parse AST & imports', detail: 'Babel static module graph', Icon: Network, metric: '42 files' },
  { title: 'Extract REST routes & layers', detail: 'Express & router mounts', Icon: Route, metric: '18 endpoints' },
  { title: 'Detect circular deps & audit', detail: 'DFS cycle & hygiene check', Icon: ShieldCheck, metric: '0 cycles' },
];

const Hero = () => {
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const [previewMode, setPreviewMode] = useState('idea'); // 'idea' | 'repo'
  const headlineBase = 'Make your next idea';
  const headlineAccent = 'make sense.';

  const renderTypingText = (text, startingIndex = 0) => {
    let characterIndex = startingIndex;

    return text.split(/(\s+)/).map((part, partIndex) => {
      if (!part.trim()) return part;

      return (
        <span key={`${startingIndex}-${partIndex}`} className="inline-block whitespace-nowrap">
          {Array.from(part).map((character, index) => {
            const delay = prefersReducedMotion ? 0 : characterIndex++ * 0.035;
            return (
              <motion.span
                key={`${partIndex}-${index}`}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.16, delay }}
                className="inline-block"
              >
                {character}
              </motion.span>
            );
          })}
        </span>
      );
    });
  };

  return (
    <section className="relative flex min-h-[760px] items-center overflow-hidden px-5 pb-20 pt-32 sm:px-8 lg:min-h-[100svh] lg:px-12 lg:pb-8 lg:pt-24">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.025)_1px,transparent_1px)] bg-[size:72px_72px] [mask-image:linear-gradient(to_bottom,black,transparent_88%)]" />
      <div className="pointer-events-none absolute -left-48 top-24 h-[440px] w-[440px] rounded-full bg-zinc-500/[0.045] blur-[120px]" />
      <div className="pointer-events-none absolute -right-36 bottom-0 h-[380px] w-[380px] rounded-full bg-zinc-400/[0.035] blur-[120px]" />

      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10">
        <div className="max-w-2xl">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="mb-7 inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-violet-300/[0.07] px-3.5 py-2 text-xs font-semibold tracking-wide text-violet-200"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
            A calmer way to build with AI
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.05 }}
            aria-label={`${headlineBase} ${headlineAccent}`}
            className="text-5xl font-semibold leading-[1.04] tracking-[-0.065em] text-white sm:text-6xl lg:text-[3.75rem]"
          >
            <span aria-hidden="true">
              {renderTypingText(headlineBase)}{' '}
              <span className="text-slate-300">
                {renderTypingText(headlineAccent, headlineBase.replace(/\s/g, '').length)}
              </span>
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.12 }}
            className="mt-7 max-w-xl text-base leading-7 text-slate-400 sm:text-lg sm:leading-8"
          >
            Turn an idea or any public GitHub repo into live system architecture, extracted API maps, and editable engineering blueprints.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.2 }}
            className="mt-9 flex flex-col gap-3 sm:flex-row"
          >
            <Button
              type="button"
              onClick={() => navigate('/ai')}
              className="site-primary-button inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-200"
            >
              Open your workspace <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              onClick={() => navigate('/codeflow?mode=repo')}
              className="site-secondary-button inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-200"
            >
              See CodeFlow in action <ArrowDown className="h-4 w-4" />
            </Button>
          </motion.div>

          <div className="mt-11 flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-white/[0.08] pt-6 text-xs font-medium text-slate-400">
            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-emerald-300" /> Idea or GitHub Repo AST</span>
            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-emerald-300" /> Deterministic route &amp; dependency graph</span>
            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-emerald-300" /> Real-time multiplayer canvas</span>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          whileHover={{ scale: 1.02, transition: { duration: 0.2 } }}
          transition={{ duration: 0.55, delay: 0.12 }}
          className="relative mx-auto w-full max-w-5xl lg:ml-auto"
        >
          <div className="absolute -inset-8 rounded-[2rem] bg-zinc-500/[0.04] blur-3xl" />
          <div className="cf-card relative max-h-none overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-[0_24px_70px_rgba(0,0,0,0.22)] dark:border-zinc-800 dark:bg-[#1c2023] lg:max-h-[72svh]">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3 sm:px-5">
              <div className="flex items-center gap-3">
                <div className="grid h-9 w-9 place-items-center rounded-xl border border-zinc-200/80 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
                  {previewMode === 'idea' ? <Workflow className="h-4 w-4" /> : <GitBranch className="h-4 w-4" />}
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">Project workspace</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {previewMode === 'idea' ? 'Idea to release' : 'Static AST analysis'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="hidden items-center gap-1.5 sm:flex" aria-label="2 collaborators live">
                  <div className="flex -space-x-1.5">
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-zinc-200 text-[9px] font-bold text-zinc-900 ring-2 ring-white dark:bg-zinc-700 dark:text-zinc-100 dark:ring-[#1c2023]">
                      M
                    </span>
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-zinc-800 text-[9px] font-bold text-white ring-2 ring-white dark:bg-zinc-200 dark:text-zinc-900 dark:ring-[#1c2023]">
                      A
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-zinc-200/80 bg-zinc-50 px-2 py-0.5 text-[10px] font-medium text-zinc-700 dark:border-zinc-700/80 dark:bg-zinc-900 dark:text-zinc-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    2 live
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-300/15 bg-emerald-300/[0.07] px-2.5 py-1 text-[10px] font-semibold text-emerald-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                  {previewMode === 'idea' ? 'Draft' : 'AST Ready'}
                </span>
              </div>
            </div>

            <div className="p-4 sm:p-5">
              {/* Mini Segmented Toggle */}
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="cf-segmented inline-flex items-center gap-0.5 rounded-lg p-0.5" role="tablist" aria-label="Workspace preview mode">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={previewMode === 'idea'}
                    onClick={() => setPreviewMode('idea')}
                    className={`h-7 rounded-md px-3 text-[11px] font-medium whitespace-nowrap transition cursor-pointer ${
                      previewMode === 'idea' ? 'cf-charcoal-pill' : 'cf-tab-inactive'
                    }`}
                  >
                    Idea
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={previewMode === 'repo'}
                    onClick={() => setPreviewMode('repo')}
                    className={`h-7 rounded-md px-3 text-[11px] font-medium whitespace-nowrap transition cursor-pointer ${
                      previewMode === 'repo' ? 'cf-charcoal-pill' : 'cf-tab-inactive'
                    }`}
                  >
                    GitHub Repo
                  </button>
                </div>
                <span className="cf-muted hidden text-[10px] font-mono sm:inline">
                  {previewMode === 'idea' ? 'SDLC blueprint' : 'No code eval()'}
                </span>
              </div>

              <AnimatePresence mode="wait" initial={false}>
                {previewMode === 'idea' ? (
                  <motion.div
                    key="idea-preview"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.16 }}
                  >
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Your starting point</p>
                    <div className="mt-2 rounded-xl border border-white/[0.08] bg-[#171b1e] p-3 text-sm leading-5 text-slate-300">
                      “I want to make a simple way for local shops to manage online orders.”
                    </div>

                    <div className="mb-2 mt-5 flex items-center justify-between">
                      <p className="text-xs font-semibold text-slate-300">First roadmap</p>
                      <span className="text-[10px] font-medium text-slate-500">3 steps</span>
                    </div>
                    <div className="space-y-1.5">
                      {roadmap.map(({ title, detail, Icon, state }, index) => (
                        <div key={title} className="group/roadmap flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] p-3 transition duration-200 hover:border-white/[0.12] hover:bg-white/[0.045]">
                          <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${index === 0 ? 'bg-emerald-300/10 text-emerald-200' : 'bg-zinc-200/10 text-zinc-200'}`}>
                            {index === 0 ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-slate-100">{title}</p>
                            <p className="mt-0.5 truncate text-[10px] text-slate-500">{detail}</p>
                          </div>
                          <span className="hidden whitespace-nowrap text-[10px] font-medium text-slate-500 sm:block">{state}</span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 flex items-center justify-between rounded-xl border border-zinc-200/10 bg-zinc-500/[0.08] px-3 py-2.5">
                      <span className="text-xs font-medium text-slate-200">One step at a time.</span>
                      <ArrowRight className="h-4 w-4 text-slate-300" />
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="repo-preview"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.16 }}
                  >
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Your starting point</p>
                    <div className="mt-2 flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#171b1e] p-3">
                      <GitBranch className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate font-mono text-xs font-medium text-slate-200">
                        github.com/owner/express-mern-app
                      </span>
                    </div>

                    <div className="mb-2 mt-5 flex items-center justify-between">
                      <p className="text-xs font-semibold text-slate-300">Static AST snapshot</p>
                      <span className="text-[10px] font-medium text-slate-500">3 checks</span>
                    </div>
                    <div className="space-y-1.5">
                      {repoPreviewRows.map(({ title, detail, Icon, metric }) => (
                        <div key={title} className="group/roadmap flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] p-3 transition duration-200 hover:border-white/[0.12] hover:bg-white/[0.045]">
                          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-zinc-200/10 text-zinc-200">
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-slate-100">{title}</p>
                            <p className="mt-0.5 truncate text-[10px] text-slate-500">{detail}</p>
                          </div>
                          <span className="shrink-0 whitespace-nowrap rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] font-medium text-slate-300">
                            {metric}
                          </span>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate('/codeflow?mode=repo')}
                      className="mt-4 flex w-full items-center justify-between rounded-xl border border-zinc-200/15 bg-zinc-500/[0.1] px-3 py-2.5 text-left transition hover:bg-zinc-500/[0.16] cursor-pointer"
                    >
                      <span className="text-xs font-medium text-slate-100">Analyze your own repo</span>
                      <ArrowRight className="h-4 w-4 text-slate-300" />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default Hero;
