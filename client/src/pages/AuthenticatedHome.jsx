import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUser } from '@clerk/clerk-react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Code2, FileCheck2, FileText, FolderKanban, Image, Lightbulb, Workflow } from 'lucide-react'
import Button from '../components/ui/Button'

const launchTools = [
  { title: 'Write Article', Icon: FileText, to: '/ai/write-article' },
  { title: 'Image Generator', Icon: Image, to: '/ai/generate-images' },
  { title: 'Resume Reviewer', Icon: FileCheck2, to: '/ai/review-resume' },
]

const promptSuggestions = ['SaaS billing app', 'Realtime chat API', 'E-commerce dashboard']

const workflowSteps = [
  { title: 'Describe', Icon: Lightbulb },
  { title: 'Plan', Icon: Workflow },
  { title: 'Build', Icon: Code2 },
]

const greetingContainerVariants = {
  hidden: {},
  visible: {
    transition: { delayChildren: 0.15, staggerChildren: 0.45 },
  },
}

const greetingWordVariants = {
  hidden: { opacity: 0, y: 12, filter: 'blur(4px)' },
  visible: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] },
  },
}

const AuthenticatedHome = () => {
  const navigate = useNavigate()
  const { user } = useUser()
  const prefersReducedMotion = useReducedMotion()
  const [prompt, setPrompt] = useState('')
  const greetingName = user?.firstName || user?.fullName || 'there'
  const greetingText = `Welcome back, ${greetingName}`
  const greetingWords = ['Welcome', 'back,', ...greetingName.trim().split(/\s+/)]

  let savedPrompt = ''
  try {
    savedPrompt = window.localStorage.getItem('quickai_flowchart_prompt') || ''
  } catch (error) {
    console.error('Could not read recent workflow from local storage:', error)
  }

  const launchCodeFlow = (event) => {
    event.preventDefault()
    navigate('/ai/codeflow', { state: { prompt: prompt.trim() } })
  }

  return (
    <div className="authenticated-home-canvas min-h-screen pt-16">
      <div className="mx-auto max-w-7xl px-6 pb-16 pt-10 sm:pt-12 lg:px-10">
        <div className="home-heading-row mb-7 flex flex-wrap items-center justify-between gap-4">
          <div>
            <motion.h1
              aria-label={greetingText}
              initial={prefersReducedMotion ? false : 'hidden'}
              animate="visible"
              variants={greetingContainerVariants}
              className="home-greeting-title text-3xl font-semibold tracking-tight text-[var(--foreground)] sm:text-[34px]"
            >
              {greetingWords.map((word, index) => (
                <motion.span
                  key={`${index}-${word}`}
                  variants={greetingWordVariants}
                  className="home-greeting-word mr-[0.22em] inline-block last:mr-0"
                >
                  {word}
                </motion.span>
              ))}
            </motion.h1>
          </div>
          <Button type="button" variant="ghost" onClick={() => navigate('/ai')} className="home-workspace-link group inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition">
            Go to Full Workspace <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Button>
        </div>

        <div className="home-command-surface overflow-hidden rounded-2xl border">
          <form onSubmit={launchCodeFlow} className="home-prompt-section p-4 sm:p-6">
            <label htmlFor="launch-prompt" className="home-prompt-label mb-3 block text-sm font-semibold text-[var(--foreground)]">What are you building today?</label>
            <div className="launch-prompt-field flex min-h-[56px] items-center gap-2 rounded-xl border p-2 pl-4 transition-all focus-within:border-slate-400 focus-within:ring-4 focus-within:ring-slate-500/10">
              <input
                id="launch-prompt"
                type="text"
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                placeholder="Describe your idea..."
                className="min-w-0 flex-1 border-0 bg-transparent px-0 text-sm text-[var(--foreground)] outline-none placeholder:text-slate-400 focus:outline-none focus:ring-0 sm:text-base"
              />
              <Button type="submit" variant="primary" className="site-primary-button home-hero-cta inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium tracking-tight sm:px-5 sm:text-sm">
                Launch in CodeFlow <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
            <div className="home-prompt-suggestions mt-3 flex flex-wrap items-center gap-2">
              <span className="mr-1 text-xs text-[var(--muted)]">Try</span>
              {promptSuggestions.map((suggestion) => (
                <Button key={suggestion} type="button" variant="secondary" onClick={() => setPrompt(suggestion)} className="launch-prompt-chip rounded-full border px-3 py-1.5 text-xs font-medium transition-colors">
                  {suggestion}
                </Button>
              ))}
            </div>
          </form>

          <section aria-labelledby="quick-launch-heading" className="home-tool-section border-t px-4 py-4 sm:px-6">
            <h2 id="quick-launch-heading" className="mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Quick launch</h2>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {launchTools.map(({ title, Icon, to }) => (
                <Button
                  variant="ghost"
                  type="button"
                  key={to}
                  onClick={() => navigate(to)}
                  className="home-tool-button group flex min-h-14 w-full items-center justify-start gap-3 rounded-xl px-3 py-2.5 text-left transition-all"
                >
                  <span className="tool-badge-neutral grid h-9 w-9 shrink-0 place-items-center rounded-lg border">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1 text-sm font-medium text-[var(--foreground)]">{title}</span>
                  <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--muted)] transition-transform group-hover:translate-x-0.5" />
                </Button>
              ))}
            </div>
          </section>

          <section aria-labelledby="recent-activity-heading" className="home-recent-section border-t px-4 py-4 sm:px-6">
            <div className="mb-2 flex items-center gap-2">
              <h2 id="recent-activity-heading" className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Recent activity</h2>
            </div>
            {savedPrompt ? (
              <Button type="button" variant="ghost" onClick={() => navigate('/ai/flowchart')} className="home-recent-item group flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition">
                <span className="min-w-0 truncate text-sm font-medium text-[var(--foreground)]">{savedPrompt}</span>
                <ArrowRight className="h-4 w-4 shrink-0 text-[var(--muted)] transition-transform group-hover:translate-x-0.5" />
              </Button>
            ) : (
              <div className="home-recent-empty flex items-center gap-3 py-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--surface-raised)] text-[var(--muted)]">
                  <FolderKanban aria-hidden="true" className="h-4 w-4" />
                </span>
                <p className="text-sm text-[var(--muted)]">No recent flowcharts yet</p>
              </div>
            )}
          </section>
          <section aria-label="Nexora workflow" className="home-workflow-section border-t px-4 py-5 sm:px-6 sm:py-7">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--foreground)]">Workflow</h2>
              <span className="font-mono text-[10px] tracking-wide text-[var(--muted)]">IDEA / OUTPUT</span>
            </div>
            <div className="home-workflow-track mt-5 flex items-start justify-between">
              {workflowSteps.map(({ title, Icon }, index) => (
                <React.Fragment key={title}>
                  <div className="home-workflow-step flex flex-1 flex-col items-center gap-2.5">
                    <span className="home-workflow-icon grid h-14 w-14 place-items-center rounded-2xl border">
                      <Icon aria-hidden="true" className="h-5 w-5" />
                    </span>
                    <span className="text-xs font-medium text-[var(--foreground)]">{title}</span>
                  </div>
                  {index < workflowSteps.length - 1 && <ArrowRight aria-hidden="true" className="home-workflow-connector mt-5 h-4 w-4 shrink-0" />}
                </React.Fragment>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

export default AuthenticatedHome
