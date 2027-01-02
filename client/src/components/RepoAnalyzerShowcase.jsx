import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  Database,
  GitBranch,
  Layers,
  Network,
  Route,
  Server,
  ShieldCheck
} from 'lucide-react';
import Button from './ui/Button';

const capabilities = [
  'Babel AST Dependency Graph',
  'Automatic REST Endpoint Extraction',
  'Circular Dependency & Hub Detection'
];

const architectureChain = [
  { label: 'Frontend UI', detail: 'React · Vite · Tailwind', Icon: Layers, count: '17 files' },
  { label: 'Express Routes', detail: 'GET/POST/PUT/DELETE', Icon: Route, count: '9 endpoints' },
  { label: 'Controllers', detail: 'Business & Auth Services', Icon: Server, count: '5 modules' },
  { label: 'Neon PostgreSQL', detail: 'Schema & Persistence', Icon: Database, count: '3 models' }
];

const RepoAnalyzerShowcase = () => {
  const navigate = useNavigate();

  return (
    <section
      id="repo-analyzer"
      className="relative w-full border-y border-zinc-200/80 bg-zinc-50/70 px-5 py-20 dark:border-zinc-800/80 dark:bg-zinc-950/50 sm:px-8 lg:px-12 lg:py-24"
    >
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-12 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14">
        {/* Left Column: Narrative & CTA */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.4 }}
          className="space-y-6"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-700 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
            <GitBranch className="h-3.5 w-3.5" />
            Static AST Engine
          </span>

          <h2 className="text-3xl font-semibold leading-[1.1] tracking-[-0.04em] text-zinc-950 dark:text-white sm:text-4xl lg:text-[2.65rem]">
            Reverse-engineer any GitHub repo in seconds.
          </h2>

          <p className="max-w-xl text-base leading-7 text-zinc-600 dark:text-zinc-400">
            Nexora AI deterministically parses real relative imports, Express routes, tech stack manifests, and module coupling via Babel AST before running an optional, non-blocking AI summary audit—never guessing from raw prompts.
          </p>

          <ul className="space-y-2.5 pt-1">
            {capabilities.map((item) => (
              <li
                key={item}
                className="flex items-center gap-2.5 text-sm font-medium text-zinc-800 dark:text-zinc-200"
              >
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-zinc-300 bg-white text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
                  <Check className="h-3 w-3" />
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="pt-2">
            <Button
              type="button"
              onClick={() => navigate('/codeflow?mode=repo')}
              className="cf-charcoal-btn inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold whitespace-nowrap transition"
            >
              Analyze a Repo
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </motion.div>

        {/* Right Column: Clean Charcoal Architecture Preview Card */}
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.45, delay: 0.08 }}
          className="relative mx-auto w-full max-w-xl lg:ml-auto"
        >
          <div className="cf-card overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-[0_20px_60px_rgba(15,23,42,0.08)] dark:border-zinc-800 dark:bg-[#09090B] dark:shadow-[0_24px_70px_rgba(0,0,0,0.42)]">
            <div className="flex items-center justify-between border-b border-zinc-200/80 px-5 py-3.5 dark:border-zinc-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                  <Network className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    github.com/owner/express-mern-app
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Deterministic architecture map
                  </p>
                </div>
              </div>
              <span className="shrink-0 whitespace-nowrap rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                0 cycles
              </span>
            </div>

            <div className="p-5 space-y-3">
              {architectureChain.map(({ label, detail, Icon, count }, index) => (
                <React.Fragment key={label}>
                  <div className="flex items-center gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50/80 px-3.5 py-3 dark:border-zinc-800/90 dark:bg-zinc-900/70">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-zinc-200 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{label}</p>
                      <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">{detail}</p>
                    </div>
                    <span className="shrink-0 whitespace-nowrap rounded-md border border-zinc-200 bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-zinc-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300">
                      {count}
                    </span>
                  </div>
                  {index < architectureChain.length - 1 && (
                    <div className="flex justify-center" aria-hidden="true">
                      <span className="h-3 w-px bg-zinc-300 dark:bg-zinc-700" />
                    </div>
                  )}
                </React.Fragment>
              ))}

              <div className="flex flex-wrap items-center gap-2 border-t border-zinc-200/80 pt-4 dark:border-zinc-800">
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                  <Check className="h-3 w-3" />
                  AST Parsed
                </span>
                <span className="whitespace-nowrap rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-[11px] font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                  1.8s
                </span>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                  <ShieldCheck className="h-3 w-3" />
                  Zero Code Execution
                </span>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default RepoAnalyzerShowcase;
