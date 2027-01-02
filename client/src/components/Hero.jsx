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
  { title: 'Export runnable code', detail: 'ZIP download or atomic GitHub push', Icon: Code2, state: 'Next up' },
];

const repoPreviewRows = [
  { title: 'Parse AST & imports', detail: 'Babel static module graph', Icon: Network, metric: '42 files' },
  { title: 'Extract REST routes & layers', detail: 'Express & router mounts', Icon: Route, metric: '18 endpoints' },
  { title: 'Detect circular deps & audit', detail: 'DFS cycle & hygiene check', Icon: ShieldCheck, metric: '0 cycles' },
];

const Hero = () => {
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const [previewMode, setPreviewMode] = useState('idea');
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
    <section className="relative flex min-h-[760px] items-center overflow-hidden px-5 pb-20 pt-32 sm:px-8 lg:min-h-[100svh] lg:px-12 lg:pb-12 lg:pt-24">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.025)_1px,transparent_1px)] bg-[size:72px_72px] [mask-image:linear-gradient(to_bottom,black,transparent_88%)]" />
      <div className="pointer-events-none absolute -left-48 top-24 h-[440px] w-[440px] rounded-full bg-zinc-500/[0.045] blur-[120px]" />
      <div className="pointer-events-none absolute -right-36 bottom-0 h-[380px] w-[380px] rounded-full bg-zinc-400/[0.035] blur-[120px]" />

      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-14 lg:grid-cols-[1.04fr_0.96fr] lg:gap-10">
        <div className="max-w-2xl">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="mb-7 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs font-semibold tracking-wide text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-300"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            Plan, analyze, collaborate, and ship
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.05 }}
            aria-label={`${headlineBase} ${headlineAccent}`}
            className="text-5xl font-semibold leading-[1.04] tracking-[-0.065em] text-zinc-950 dark:text-white sm:text-6xl lg:text-[3.75rem]"
          >
            <span aria-hidden="true">
              {renderTypingText(headlineBase)}{' '}
              <span className="text-zinc-500 dark:text-zinc-400">
                {renderTypingText(headlineAccent, headlineBase.replace(/\s/g, '').length)}
              </span>
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.12 }}
            className="mt-7 max-w-xl text-base leading-7 text-zinc-600 dark:text-zinc-400 sm:text-lg sm:leading-8"
          >
            Turn an idea or any public GitHub repo into live system architecture, collaborate in real time, and export a runnable full-stack starter in one click.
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
              className="cf-charcoal-btn inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-400"
            >
              Open your workspace <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              onClick={() => navigate('/codeflow?mode=repo')}
              className="cf-control-btn inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-400"
            >
              Analyze a GitHub repo <ArrowDown className="h-4 w-4" />
            </Button>
          </motion.div>

          <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-zinc-200/80 pt-6 text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-emerald-500" /> Idea or GitHub Repo AST</span>
            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-emerald-500" /> Real-time multiplayer canvas</span>
            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-emerald-500" /> Streaming ZIP &amp; GitHub push</span>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          whileHover={{ scale: 1.01, transition: { duration: 0.2 } }}
          transition={{ duration: 0.55, delay: 0.12 }}
          className="relative mx-auto w-full max-w-xl lg:ml-auto"
        >
          <div className="absolute -inset-6 rounded-[2rem] bg-zinc-500/[0.04] blur-3xl" />
          <div className="cf-card relative rounded-2xl border border-zinc-200/80 bg-white shadow-[0_24px_70px_rgba(15,23,42,0.08)] dark:border-zinc-800 dark:bg-[#111317] dark:shadow-[0_24px_70px_rgba(0,0,0,0.42)]">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200/80 px-4 py-3 dark:border-zinc-800 sm:px-5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-zinc-200/80 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
                  {previewMode === 'idea' ? <Workflow className="h-4 w-4" /> : <GitBranch className="h-4 w-4" />}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-zinc-950 dark:text-zinc-100">Project workspace</p>
                  <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                    {previewMode === 'idea' ? 'Idea to release' : 'Static AST analysis'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center gap-2" aria-label="2 collaborators live">
                  <div className="flex -space-x-2">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-zinc-200 text-[10px] font-bold text-zinc-800 ring-2 ring-white dark:bg-zinc-700 dark:text-zinc-100 dark:ring-[#111317]">
                      M
                    </span>
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-zinc-900 text-[10px] font-bold text-white ring-2 ring-white dark:bg-zinc-200 dark:text-zinc-900 dark:ring-[#111317]">
                      A
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-[10.5px] font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_0_2px_rgba(16,185,129,0.2)]" />
                    2 live
                  </span>
                </div>
                <span className="inline-flex items-center whitespace-nowrap rounded-full border border-zinc-200 bg-zinc-100/80 px-2.5 py-0.5 text-[10.5px] font-semibold text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                  {previewMode === 'idea' ? 'Draft' : 'AST Ready'}
                </span>
              </div>
            </div>

            {/* Body */}
            <div className="p-4 sm:p-5">
              <div className="mb-3.5 flex items-center justify-between gap-2">
                <div className="cf-segmented inline-flex items-center gap-0.5 rounded-lg p-0.5" role="tablist" aria-label="Workspace preview mode">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={previewMode === 'idea'}
                    onClick={() => setPreviewMode('idea')}
                    className={`h-7 rounded-md px-3 !text-[11px] font-medium whitespace-nowrap transition cursor-pointer ${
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
                    className={`h-7 rounded-md px-3 !text-[11px] font-medium whitespace-nowrap transition cursor-pointer ${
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
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500 dark:text-zinc-400">Your starting point</p>
                    <div className="mt-2 rounded-xl border border-zinc-200/80 bg-zinc-50/80 p-3 text-sm leading-5 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-300">
                      “I want to make a simple way for local shops to manage online orders.”
                    </div>

                    <div className="mb-2 mt-4 flex items-center justify-between">
                      <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">First roadmap</p>
                      <span className="text-[10.5px] font-medium text-zinc-500 dark:text-zinc-400">3 steps</span>
                    </div>
                    <div className="space-y-1.5">
                      {roadmap.map(({ title, detail, Icon, state }, index) => (
                        <div key={title} className="flex items-center gap-3 rounded-xl border border-zinc-200/70 bg-zinc-50/60 p-2.5 transition duration-200 hover:border-zinc-300 dark:border-zinc-800/80 dark:bg-zinc-900/50 dark:hover:border-zinc-700">
                          <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border ${index === 0 ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'border-zinc-200 bg-white text-zinc-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300'}`}>
                            {index === 0 ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">{title}</p>
                            <p className="mt-0.5 truncate text-[10.5px] text-zinc-500 dark:text-zinc-400">{detail}</p>
                          </div>
                          <span className="hidden shrink-0 whitespace-nowrap text-[10.5px] font-medium text-zinc-500 dark:text-zinc-400 sm:block">{state}</span>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate('/codeflow?mode=idea')}
                      className="mt-3.5 flex w-full items-center justify-between rounded-xl border border-zinc-200/80 bg-zinc-100/70 px-3.5 py-2.5 text-left transition hover:bg-zinc-200/70 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">One step at a time.</span>
                      <ArrowRight className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
                    </button>
                  </motion.div>
                ) : (
                  <motion.div
                    key="repo-preview"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.16 }}
                  >
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500 dark:text-zinc-400">Your starting point</p>
                    <div className="mt-2 flex items-center gap-2 rounded-xl border border-zinc-200/80 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-zinc-900/70">
                      <GitBranch className="h-3.5 w-3.5 shrink-0 text-zinc-500 dark:text-zinc-400" />
                      <span className="truncate font-mono text-xs font-medium text-zinc-800 dark:text-zinc-200">
                        github.com/owner/express-mern-app
                      </span>
                    </div>

                    <div className="mb-2 mt-4 flex items-center justify-between">
                      <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">Static AST snapshot</p>
                      <span className="text-[10.5px] font-medium text-zinc-500 dark:text-zinc-400">3 checks</span>
                    </div>
                    <div className="space-y-1.5">
                      {repoPreviewRows.map(({ title, detail, Icon, metric }) => (
                        <div key={title} className="flex items-center gap-3 rounded-xl border border-zinc-200/70 bg-zinc-50/60 p-2.5 transition duration-200 hover:border-zinc-300 dark:border-zinc-800/80 dark:bg-zinc-900/50 dark:hover:border-zinc-700">
                          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-zinc-200 bg-white text-zinc-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300">
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">{title}</p>
                            <p className="mt-0.5 truncate text-[10.5px] text-zinc-500 dark:text-zinc-400">{detail}</p>
                          </div>
                          <span className="shrink-0 whitespace-nowrap rounded-md border border-zinc-200 bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300">
                            {metric}
                          </span>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate('/codeflow?mode=repo')}
                      className="mt-3.5 flex w-full items-center justify-between rounded-xl border border-zinc-200/80 bg-zinc-100/70 px-3.5 py-2.5 text-left transition hover:bg-zinc-200/70 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">Analyze your own repo</span>
                      <ArrowRight className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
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
