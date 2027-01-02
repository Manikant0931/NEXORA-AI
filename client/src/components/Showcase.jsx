import Button from './ui/Button';
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  Database,
  FileCode2,
  GitCommitHorizontal,
  Package,
  Zap
} from 'lucide-react';

const capabilities = [
  '16-file Express + PostgreSQL + React/Vite starter workspace',
  'Zero-temp streaming ZIP download & 1-click atomic GitHub push',
  'pgvector semantic cache & BullMQ/Redis async job pipeline'
];

const scaffoldFiles = [
  { path: 'README.md', detail: 'Mermaid diagram & API table', tag: 'Docs' },
  { path: 'docker-compose.yml', detail: 'Postgres 16 + server + client', tag: 'Infra' },
  { path: 'server/db/schema.sql', detail: 'CREATE TABLE statements', tag: 'SQL' },
  { path: 'server/routes/generatedRoutes.js', detail: 'REST stubs mounted cleanly', tag: 'API' },
  { path: 'server/index.js', detail: 'Express + CORS + /api/health', tag: 'Node' },
  { path: 'client/src/App.jsx', detail: 'React + Vite + Tailwind shell', tag: 'UI' }
];

const Showcase = () => {
  const navigate = useNavigate();

  return (
    <section
      id="explore"
      className="relative w-full border-b border-zinc-200/80 bg-zinc-50/70 px-5 py-20 dark:border-zinc-800/80 dark:bg-zinc-950/50 sm:px-8 lg:px-12 lg:py-24"
    >
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-12 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.4 }}
          className="space-y-6"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-700 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
            <Package className="h-3.5 w-3.5" />
            Scaffold &amp; Cache Engine
          </span>

          <h2 className="text-3xl font-semibold leading-[1.1] tracking-[-0.04em] text-zinc-950 dark:text-white sm:text-4xl lg:text-[2.65rem]">
            Ship runnable code in one click.
          </h2>

          <p className="max-w-xl text-base leading-7 text-zinc-600 dark:text-zinc-400">
            Every validated CodeFlow blueprint compiles deterministically into a clean full-stack starter repository—with live file preview, streaming ZIP export, and atomic GitHub commits. Semantic vector caching keeps repeated generations fast.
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

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              type="button"
              onClick={() => navigate('/ai/codeflow')}
              className="cf-charcoal-btn inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold whitespace-nowrap transition"
            >
              Try CodeFlow
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              onClick={() => navigate('/codeflow')}
              className="cf-control-btn inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold whitespace-nowrap transition"
            >
              Explore Blueprints
            </Button>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.45, delay: 0.08 }}
          className="relative mx-auto w-full max-w-xl lg:ml-auto"
        >
          <div className="cf-card overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-[0_20px_60px_rgba(15,23,42,0.08)] dark:border-zinc-800 dark:bg-[#09090B] dark:shadow-[0_24px_70px_rgba(0,0,0,0.42)]">
            <div className="flex items-center justify-between gap-2 border-b border-zinc-200/80 px-5 py-3.5 dark:border-zinc-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                  <Package className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    nexora-starter-app.zip
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Deterministic scaffold output
                  </p>
                </div>
              </div>
              <span className="shrink-0 whitespace-nowrap rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                16 files
              </span>
            </div>

            <div className="divide-y divide-zinc-200/70 px-5 py-2 dark:divide-zinc-800/80">
              {scaffoldFiles.map((file) => (
                <div key={file.path} className="flex items-center gap-3 py-2.5">
                  <FileCode2 className="h-4 w-4 shrink-0 text-zinc-500 dark:text-zinc-400" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono text-[11.5px] font-medium text-zinc-900 dark:text-zinc-100">
                      {file.path}
                    </p>
                    <p className="truncate text-[10.5px] text-zinc-500 dark:text-zinc-400">
                      {file.detail}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[10px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                    {file.tag}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-zinc-200/80 px-5 py-3.5 dark:border-zinc-800">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                <GitCommitHorizontal className="h-3.5 w-3.5" />
                1 Atomic Commit
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                <Database className="h-3.5 w-3.5" />
                pgvector Cache
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                <Zap className="h-3.5 w-3.5" />
                Zero LLM Export
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default Showcase;
