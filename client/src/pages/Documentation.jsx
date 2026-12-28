import React from 'react';
import { ArrowRight, BookOpen, Workflow } from 'lucide-react';
import { Link } from 'react-router-dom';
import PublicInfoLayout from '../components/PublicInfoLayout';

const tools = [
  {
    name: 'CodeFlow Planner',
    description: 'Turn a project idea into an editable architecture and implementation plan.',
    to: '/ai/codeflow',
  },
  {
    name: 'Problem to workflow',
    description: 'Describe a problem and build a visual workflow from the generated plan.',
    to: '/ai/describe-problem',
  },
  {
    name: 'Write articles',
    description: 'Draft long-form content with the article writing tool.',
    to: '/ai/write-article',
  },
  {
    name: 'Generate images',
    description: 'Create images from a text prompt.',
    to: '/ai/generate-images',
  },
  {
    name: 'Remove backgrounds',
    description: 'Upload an image and isolate its subject.',
    to: '/ai/remove-background',
  },
  {
    name: 'Review resumes',
    description: 'Upload a resume for structured feedback.',
    to: '/ai/review-resume',
  },
  {
    name: 'Blogs and community',
    description: 'Read published posts and explore shared creations.',
    to: '/ai/blogs',
  },
];

const Documentation = () => (
  <PublicInfoLayout>
    <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
      <div className="mb-12 max-w-3xl">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-violet-300/15 bg-violet-300/[0.06] px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-violet-200">
          <BookOpen className="h-4 w-4" />
          Nexora AI guide
        </div>
        <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
          Find the right tool for your next step.
        </h1>
        <p className="mt-5 text-base leading-7 text-slate-300">
          Nexora AI brings planning, writing, image, resume, and publishing tools into one workspace.
          Choose a tool below to get started.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link
            to="/sign-up"
            className="inline-flex items-center gap-2 rounded-xl bg-violet-300 px-5 py-3 text-sm font-bold text-[#171426] transition hover:bg-violet-200"
          >
            Create an account <ArrowRight className="h-4 w-4" />
          </Link>
          <a
            href="/#pricing-plans"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-5 py-3 text-sm font-semibold text-slate-200 transition hover:bg-white/[0.05]"
          >
            View plans
          </a>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tools.map((tool) => (
          <Link
            key={tool.to}
            to={tool.to}
            className="group rounded-2xl border border-white/10 bg-white/[0.035] p-5 transition hover:border-violet-300/30 hover:bg-white/[0.06]"
          >
            <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-violet-300/10 text-violet-200">
              <Workflow className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-semibold text-white">{tool.name}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">{tool.description}</p>
            <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-violet-200">
              Open tool <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </span>
          </Link>
        ))}
      </div>

      <p className="mt-8 text-sm leading-6 text-slate-400">
        Workspace tools require a Nexora AI account. When you select one while signed out, you’ll be
        prompted to sign in through Clerk.
      </p>
    </section>
  </PublicInfoLayout>
);

export default Documentation;
