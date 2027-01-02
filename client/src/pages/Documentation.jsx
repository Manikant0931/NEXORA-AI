import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  FileText,
  GitBranch,
  Image as ImageIcon,
  Layers,
  Package,
  PenTool,
  Radio,
  Workflow
} from 'lucide-react';
import { Link } from 'react-router-dom';
import PublicInfoLayout from '../components/PublicInfoLayout';

const tools = [
  {
    name: 'CodeFlow Planner',
    description: 'Generate a Zod-validated 10-stage SDLC architecture graph with live node editing and Markdown/PNG exports.',
    to: '/ai/codeflow',
    Icon: Workflow
  },
  {
    name: 'Repo Analyzer (AST)',
    description: 'Paste any public GitHub URL to extract imports, Express routes, tech stack, hub coupling, and circular dependencies.',
    to: '/codeflow?mode=repo',
    Icon: GitBranch
  },
  {
    name: 'Shared Rooms',
    description: 'Collaborate live on the React Flow canvas via Clerk-authenticated Socket.io rooms, cursors, and revocable invite links.',
    to: '/shared-rooms',
    Icon: Radio
  },
  {
    name: 'Scaffold Export',
    description: 'Preview a 16-file Express + PostgreSQL + React/Vite starter, stream a ZIP download, or push in 1 atomic GitHub commit.',
    to: '/ai/codeflow',
    Icon: Package
  },
  {
    name: 'Write Articles',
    description: 'Draft long-form, SEO-friendly technical and creator content with the article writing tool.',
    to: '/ai/write-article',
    Icon: PenTool
  },
  {
    name: 'Generate Images',
    description: 'Create clean illustrations and artwork directly from text prompts.',
    to: '/ai/generate-images',
    Icon: ImageIcon
  },
  {
    name: 'Remove Backgrounds',
    description: 'Upload an image and export its isolated subject cleanly.',
    to: '/ai/remove-background',
    Icon: Layers
  },
  {
    name: 'Review Resumes',
    description: 'Upload a resume for ATS readiness scoring and structured feedback.',
    to: '/ai/review-resume',
    Icon: FileText
  },
  {
    name: 'Blogs & Community',
    description: 'Read published posts, explore shared creations, and reuse community prompts.',
    to: '/ai/blogs',
    Icon: Compass
  }
];

const Documentation = () => (
  <PublicInfoLayout>
    <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
      <div className="mb-12 max-w-3xl">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
          <BookOpen className="h-4 w-4" />
          Nexora AI guide
        </div>
        <h1 className="text-4xl font-semibold tracking-tight text-zinc-950 dark:text-white sm:text-5xl">
          Find the right tool for your next step.
        </h1>
        <p className="mt-5 text-base leading-7 text-zinc-600 dark:text-zinc-400">
          Jump straight into architecture planning, static GitHub repo analysis, multiplayer collaboration, runnable code export, writing, visuals, or resume checks.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link
            to="/sign-up"
            className="cf-charcoal-btn inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition"
          >
            Create an account <ArrowRight className="h-4 w-4" />
          </Link>
          <a
            href="/#pricing-plans"
            className="cf-control-btn inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition"
          >
            View plans
          </a>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tools.map(({ name, description, to, Icon }) => (
          <Link
            key={name}
            to={to}
            className="cf-card group rounded-2xl border border-zinc-200/80 bg-white p-5 transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-700"
          >
            <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200">
              <Icon className="h-5 w-5" />
            </div>
            <h2 className="text-base font-semibold text-zinc-950 dark:text-white">{name}</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{description}</p>
            <span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              Open tool <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
            </span>
          </Link>
        ))}
      </div>

      <p className="mt-8 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
        Workspace tools require a Nexora AI account. When you select one while signed out, you’ll be prompted to sign in through Clerk.
      </p>
    </section>
  </PublicInfoLayout>
);

export default Documentation;
