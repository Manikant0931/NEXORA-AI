import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import {
  Code2,
  Compass,
  Cpu,
  Database,
  ExternalLink,
  FileText,
  GitBranch,
  GitCommitHorizontal,
  Layers,
  LayoutDashboard,
  Package,
  PenTool,
  Radio,
  Server,
  ShieldCheck,
  UserPlus,
  Workflow,
  Zap
} from 'lucide-react';
import myImg from '../assets/manikant-mishra.png';

const OWNER_X_URL = 'https://x.com/manikant58605';
const OWNER_LINKEDIN_URL = 'https://www.linkedin.com/in/manikant-mishra-a4b43931b/';

const XIcon = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

const LinkedInIcon = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
  </svg>
);

const workflowSteps = [
  {
    id: 1,
    title: 'Authenticate Securely',
    subtitle: 'Clerk Auth & Atomic Credits',
    desc: 'Sign in with your own Clerk account. Every REST route and Socket.io room enforces strict JWT verification and per-user credit limits.',
    icon: UserPlus
  },
  {
    id: 2,
    title: 'Plan or Reverse-Engineer',
    subtitle: 'Idea Blueprint or Babel AST',
    desc: 'Describe a product idea to generate a Zod-validated 10-stage SDLC graph, or paste any public GitHub URL to parse real imports, routes, and cycles deterministically.',
    icon: GitBranch
  },
  {
    id: 3,
    title: 'Semantic Cache & Async Queue',
    subtitle: 'pgvector + BullMQ / Redis',
    desc: 'Similar prompts hit Neon PostgreSQL pgvector cosine similarity instantly. Fresh heavy builds stream live progress through BullMQ workers with clean sync fallback.',
    icon: Zap
  },
  {
    id: 4,
    title: 'Collaborate in Real Time',
    subtitle: 'Socket.io Multiplayer Rooms',
    desc: 'Share Private, View-Only, or Can-Edit links. Edit nodes together with zoom-accurate live cursors, presence avatars, and instant link revocation.',
    icon: Radio
  },
  {
    id: 5,
    title: 'Export Runnable Starter Code',
    subtitle: 'Streaming ZIP & GitHub Push',
    desc: 'Preview a 16-file Express + PostgreSQL + React/Vite starter synthesized deterministically—download as a zero-temp ZIP or push in one atomic GitHub commit.',
    icon: Package
  },
  {
    id: 6,
    title: 'Create, Review & Publish',
    subtitle: 'Creator & Community Suite',
    desc: 'Draft SEO articles, generate blog titles and images, remove backgrounds, review resumes against job roles, and publish straight to the Explore feed.',
    icon: PenTool
  }
];

const features = [
  {
    title: 'AI CodeFlow Planner',
    desc: 'Zod-validated 10-stage interactive SDLC graphs on React Flow with node editing, custom tasks, PNG snapshots, and Markdown specs.',
    icon: Workflow
  },
  {
    title: 'GitHub Repo AST Analyzer',
    desc: 'Static Babel AST parsing extracts real dependency edges, Express routes, tech stack manifests, circular dependencies, and hub coupling.',
    icon: GitBranch
  },
  {
    title: 'Real-Time Multiplayer Rooms',
    desc: 'Clerk JWT-authenticated Socket.io collaboration with live cursors, role-based access links, instant revocation, and room management.',
    icon: Radio
  },
  {
    title: 'Deterministic Scaffold Export',
    desc: 'Synthesizes runnable server/ + client/ + Docker + SQL starters with live code preview, streaming ZIP download, and 1-click atomic GitHub push.',
    icon: Package
  },
  {
    title: 'Semantic Cache & Job Queue',
    desc: 'NeonDB pgvector HNSW similarity cache paired with BullMQ/Redis async worker tracking, SSE streaming, and performance telemetry.',
    icon: Zap
  },
  {
    title: 'Creator & Career Suite',
    desc: 'Article writer, blog title generator, image generator, background remover, ATS resume reviewer, AI chat assistant, and community blogs.',
    icon: Compass
  }
];

const techStack = [
  { name: 'React & Vite', desc: 'Fast client UI', icon: Code2 },
  { name: 'React Flow', desc: 'Interactive canvas', icon: Workflow },
  { name: 'Tailwind CSS', desc: 'Charcoal design system', icon: Layers },
  { name: 'Node.js & Express', desc: 'REST API server', icon: Server },
  { name: 'Neon PostgreSQL', desc: 'DB & pgvector cache', icon: Database },
  { name: 'Babel AST', desc: 'Static code analysis', icon: GitBranch },
  { name: 'Socket.io', desc: 'Live room sync', icon: Radio },
  { name: 'BullMQ & Redis', desc: 'Async worker queue', icon: Zap },
  { name: 'Clerk Auth', desc: 'JWT & user sessions', icon: ShieldCheck },
  { name: 'Archiver & GitHub', desc: 'ZIP & atomic commits', icon: GitCommitHorizontal },
  { name: 'Zod', desc: 'Schema validation', icon: FileText },
  { name: 'Gemini / OpenRouter', desc: 'Multi-provider AI', icon: Cpu }
];

const About = () => {
  return (
    <div className="about-page min-h-screen bg-zinc-50 text-zinc-900 dark:bg-[#09090B] dark:text-zinc-100">
      <Navbar />

      <main className="mx-auto max-w-6xl px-5 pb-20 pt-28 sm:px-8 lg:px-10">
        {/* Hero */}
        <section className="mx-auto max-w-3xl pb-16 pt-6 text-center">
          <motion.span
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-700 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            AI Engineering &amp; Creator Workspace
          </motion.span>

          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.06 }}
            className="mt-6 text-4xl font-semibold tracking-[-0.04em] text-zinc-950 dark:text-white sm:text-5xl lg:text-6xl"
          >
            About Nexora AI
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.12 }}
            className="mx-auto mt-5 max-w-2xl text-base leading-7 text-zinc-600 dark:text-zinc-400 sm:text-lg sm:leading-8"
          >
            Nexora AI turns product ideas and public GitHub repositories into deterministic architecture graphs, live multiplayer rooms, and runnable full-stack starters—paired with focused writing, visual, and career tools in one workspace.
          </motion.p>
        </section>

        {/* End-to-End Flow */}
        <section className="border-t border-zinc-200/80 py-16 dark:border-zinc-800/80">
          <div className="mb-12 text-center">
            <h2 className="text-3xl font-semibold tracking-[-0.03em] text-zinc-950 dark:text-white sm:text-4xl">
              How Nexora AI works
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-zinc-600 dark:text-zinc-400 sm:text-base">
              From initial idea or existing repository to real-time collaboration and runnable starter code.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {workflowSteps.map((step, idx) => {
              const StepIcon = step.icon;
              return (
                <motion.div
                  key={step.id}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-40px' }}
                  transition={{ duration: 0.35, delay: idx * 0.04 }}
                  className="cf-card flex flex-col justify-between rounded-2xl border border-zinc-200/80 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900/60"
                >
                  <div>
                    <div className="mb-4 flex items-center justify-between">
                      <span className="grid h-10 w-10 place-items-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200">
                        <StepIcon className="h-5 w-5" />
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-zinc-400 dark:text-zinc-500">
                        {String(step.id).padStart(2, '0')}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-zinc-950 dark:text-zinc-100">
                      {step.title}
                    </h3>
                    <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      {step.subtitle}
                    </p>
                    <p className="mt-3 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                      {step.desc}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* Core Capabilities */}
        <section className="border-t border-zinc-200/80 py-16 dark:border-zinc-800/80">
          <div className="mb-12 text-center">
            <h2 className="text-3xl font-semibold tracking-[-0.03em] text-zinc-950 dark:text-white sm:text-4xl">
              Core platform features
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-zinc-600 dark:text-zinc-400 sm:text-base">
              Everything shipped across the latest engineering and creator updates.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {features.map((feature, idx) => {
              const FeatureIcon = feature.icon;
              return (
                <motion.div
                  key={feature.title}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-40px' }}
                  transition={{ duration: 0.35, delay: idx * 0.04 }}
                  className="cf-card rounded-2xl border border-zinc-200/80 bg-white p-6 transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-700"
                >
                  <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200">
                    <FeatureIcon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-semibold text-zinc-950 dark:text-zinc-100">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                    {feature.desc}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* Meet the Creator */}
        <section className="border-t border-zinc-200/80 py-16 dark:border-zinc-800/80">
          <div className="mb-10 text-center">
            <h2 className="text-3xl font-semibold tracking-[-0.03em] text-zinc-950 dark:text-white sm:text-4xl">
              Meet the creator
            </h2>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4 }}
            className="cf-card mx-auto flex max-w-4xl flex-col items-center gap-8 rounded-2xl border border-zinc-200/80 bg-white p-7 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70 sm:p-10 md:flex-row md:gap-10"
          >
            <div className="relative shrink-0">
              <div className="h-36 w-36 overflow-hidden rounded-full border-2 border-zinc-200 bg-zinc-100 ring-4 ring-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:ring-zinc-900 sm:h-44 sm:w-44">
                <img
                  src={myImg}
                  alt="Manikant Mishra"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>

            <div className="flex-1 space-y-5 text-center md:text-left">
              <div>
                <h3 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white sm:text-3xl">
                  Manikant Mishra
                </h3>
                <p className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
                  Creator &amp; Full-Stack Engineer
                </p>
              </div>

              <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-300 sm:text-base">
                Full-stack developer building reliable AI engineering tools, static code analyzers, real-time collaborative workspaces, and calm product interfaces.
              </p>

              <blockquote className="border-l-2 border-zinc-300 pl-4 text-sm italic text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
                “Nexora AI combines deterministic engineering workflows with practical AI utilities so builders can go from rough idea to runnable code faster.”
              </blockquote>

              {/* Social Links */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 md:justify-start">
                <a
                  href={OWNER_LINKEDIN_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cf-charcoal-btn inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-medium whitespace-nowrap transition"
                >
                  <LinkedInIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>LinkedIn</span>
                  <ExternalLink className="h-3 w-3 opacity-75" />
                </a>
                <a
                  href={OWNER_X_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cf-control-btn inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-medium whitespace-nowrap transition"
                >
                  <XIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>@manikant58605</span>
                  <ExternalLink className="h-3 w-3 opacity-75" />
                </a>
              </div>

              {/* Platform Links */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 border-t border-zinc-200/80 pt-4 dark:border-zinc-800 md:justify-start">
                <Link
                  to="/documentation"
                  className="about-platform-link inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap"
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  Documentation
                </Link>
                <Link
                  to="/shared-rooms"
                  className="about-platform-link inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap"
                >
                  <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                  Shared Rooms
                </Link>
                <Link
                  to="/ai"
                  className="about-platform-link inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
                  Open workspace
                </Link>
              </div>
            </div>
          </motion.div>
        </section>

        {/* Tech Stack */}
        <section className="border-t border-zinc-200/80 py-16 dark:border-zinc-800/80">
          <div className="mb-12 text-center">
            <h2 className="text-3xl font-semibold tracking-[-0.03em] text-zinc-950 dark:text-white sm:text-4xl">
              Built with modern tech
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-zinc-600 dark:text-zinc-400 sm:text-base">
              The core frontend, backend, static analysis, real-time, queue, and AI stack behind Nexora AI.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {techStack.map((tech, idx) => (
              <motion.div
                key={tech.name}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.3, delay: idx * 0.03 }}
                className="about-tech-card rounded-2xl border p-5 text-center transition hover:-translate-y-0.5"
              >
                <div className="about-tech-icon mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl border">
                  <tech.icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">{tech.name}</h3>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{tech.desc}</p>
              </motion.div>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default About;
