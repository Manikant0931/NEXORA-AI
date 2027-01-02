import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, GitBranch, Lightbulb, Radio, Workflow } from 'lucide-react';
import { motion } from 'framer-motion';
import Brand from './Brand';
import ThemeToggle from './ThemeToggle';
import { markOnboardingCompleted } from '../utils/onboarding';
import { parseInviteLink } from '../utils/parseInviteLink';

const SAMPLE_REPO_URL = 'https://github.com/bradtraversy/mern-tutorial';

const OnboardingLaunchpad = ({ userId, firstName, onComplete }) => {
  const navigate = useNavigate();
  const [repoUrl, setRepoUrl] = useState('');
  const [error, setError] = useState('');
  const [inviteLink, setInviteLink] = useState('');
  const [inviteError, setInviteError] = useState('');

  const completeAndRun = (callback) => {
    markOnboardingCompleted(userId);
    onComplete?.();
    callback?.();
  };

  const handleStartIdea = () => {
    completeAndRun(() => navigate('/ai/codeflow?mode=idea'));
  };

  const handleAnalyzeRepo = (event) => {
    event.preventDefault();
    const trimmed = repoUrl.trim();
    if (!trimmed) {
      setError('Paste a public GitHub URL or click "Try sample repo".');
      return;
    }
    setError('');
    const encoded = encodeURIComponent(trimmed);
    completeAndRun(() => navigate(`/ai/codeflow?mode=repo&repoUrl=${encoded}&autoRun=true`));
  };

  const handleJoinRoom = (event) => {
    event.preventDefault();
    const result = parseInviteLink(inviteLink);
    if (result.error) {
      setInviteError(result.error);
      return;
    }
    setInviteError('');
    completeAndRun(() => navigate(result.targetPath));
  };

  const handleSkip = () => {
    completeAndRun();
  };

  return (
    <div className="cf-shell flex min-h-screen w-full items-center justify-center px-5 py-12">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="w-full max-w-5xl mx-auto"
      >
        <div className="mb-8 flex items-center justify-between gap-4">
          <Brand compact />
          <div className="flex items-center gap-2">
            <ThemeToggle placement="inline" />
            <button
              type="button"
              onClick={handleSkip}
              className="cf-tab-inactive inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition cursor-pointer"
            >
              Skip to Workspace
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="cf-card rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-[0_18px_50px_rgba(15,23,42,0.08)] dark:border-zinc-800 dark:bg-zinc-900/90 dark:shadow-[0_24px_64px_rgba(0,0,0,0.45)] sm:p-8">
          <div className="mb-7 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] cf-muted">
              Welcome{firstName ? `, ${firstName}` : ''}
            </p>
            <h1 className="cf-title text-2xl font-semibold tracking-tight sm:text-3xl">
              How would you like to start?
            </h1>
            <p className="cf-muted text-sm leading-relaxed">
              Choose your starting point. You can switch between both engines anytime inside CodeFlow.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {/* Card 1: Architect from Idea */}
            <div className="flex flex-col justify-between rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-5 dark:border-zinc-800 dark:bg-zinc-950/60">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="grid h-10 w-10 place-items-center rounded-xl border border-zinc-200 bg-white text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                    <Workflow className="h-5 w-5" />
                  </span>
                </div>
                <div>
                  <h2 className="cf-title text-base font-semibold">Architect from Idea</h2>
                  <p className="cf-muted mt-1.5 text-xs leading-relaxed">
                    Describe a product idea and generate a 10-stage interactive SDLC blueprint.
                  </p>
                </div>
              </div>

              <div className="mt-6 pt-2">
                <button
                  type="button"
                  onClick={handleStartIdea}
                  className="cf-control-btn inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  Start from Idea
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Card 2: Reverse-Engineer a GitHub Repo (Featured) */}
            <form
              onSubmit={handleAnalyzeRepo}
              className="flex flex-col justify-between rounded-xl border border-zinc-300 bg-white p-5 shadow-xs dark:border-zinc-700 dark:bg-[#09090B]"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="grid h-10 w-10 place-items-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
                    <GitBranch className="h-5 w-5" />
                  </span>
                  <span className="cf-charcoal-pill inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                    AST Engine
                  </span>
                </div>
                <div>
                  <h2 className="cf-title text-base font-semibold">Reverse-Engineer a GitHub Repo</h2>
                  <p className="cf-muted mt-1.5 text-xs leading-relaxed">
                    Paste any public GitHub URL to map real files, API routes, and dependencies.
                  </p>
                </div>

                <div className="space-y-2 pt-1">
                  <label htmlFor="launchpad-repo-url" className="sr-only">
                    GitHub Repository URL
                  </label>
                  <input
                    id="launchpad-repo-url"
                    type="text"
                    value={repoUrl}
                    onChange={(event) => {
                      setRepoUrl(event.target.value);
                      if (error) setError('');
                    }}
                    placeholder="https://github.com/owner/repo"
                    className="cf-input h-9 w-full rounded-lg px-3 font-mono text-xs outline-none transition"
                  />
                  {error && (
                    <p className="text-[11px] text-rose-500">{error}</p>
                  )}
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        setRepoUrl(SAMPLE_REPO_URL);
                        setError('');
                      }}
                      className="cf-version-badge inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition hover:opacity-85 cursor-pointer"
                    >
                      Try sample repo
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-2">
                <button
                  type="submit"
                  className="cf-charcoal-btn inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer"
                >
                  Analyze Repo
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>

            {/* Card 3: Join a Collab Room */}
            <form
              onSubmit={handleJoinRoom}
              className="flex flex-col justify-between rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-5 dark:border-zinc-800 dark:bg-zinc-950/60"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="grid h-10 w-10 place-items-center rounded-xl border border-zinc-200 bg-white text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                    <Radio className="h-5 w-5" />
                  </span>
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Live Sync
                  </span>
                </div>
                <div>
                  <h2 className="cf-title text-base font-semibold">Join a Collab Room</h2>
                  <p className="cf-muted mt-1.5 text-xs leading-relaxed">
                    Paste a shared Nexora room link to collaborate live on an architecture canvas.
                  </p>
                </div>

                <div className="space-y-2 pt-1">
                  <label htmlFor="launchpad-invite-link" className="sr-only">
                    Room Invite Link
                  </label>
                  <input
                    id="launchpad-invite-link"
                    type="text"
                    value={inviteLink}
                    onChange={(event) => {
                      setInviteLink(event.target.value);
                      if (inviteError) setInviteError('');
                    }}
                    placeholder="Paste invite link..."
                    className="cf-input h-9 w-full rounded-lg px-3 font-mono text-xs outline-none transition"
                  />
                  {inviteError && (
                    <p className="text-[11px] text-rose-500">{inviteError}</p>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-2">
                <button
                  type="submit"
                  className="cf-charcoal-btn inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer"
                >
                  Join Live Room
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default OnboardingLaunchpad;
