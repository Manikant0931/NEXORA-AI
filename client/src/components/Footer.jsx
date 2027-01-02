import Button from './ui/Button';
import React, { useState } from 'react';
import {
  Send,
  ShieldAlert,
  ChevronRight,
  RefreshCw
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import api, { logApiFailure } from '../config/api';
import Brand from './Brand';

const OWNER_X_URL = 'https://x.com/manikant58605';
const OWNER_LINKEDIN_URL = 'https://www.linkedin.com/in/manikant-mishra-a4b43931b/';

const XIcon = ({ className = 'h-3.5 w-3.5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    stroke="none"
    data-brand-icon="true"
    aria-hidden="true"
    className={className}
  >
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

const LinkedInIcon = ({ className = 'h-3.5 w-3.5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    stroke="none"
    data-brand-icon="true"
    aria-hidden="true"
    className={className}
  >
    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
  </svg>
);

const Footer = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubscribe = async (e) => {
    e.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) return;

    setLoading(true);
    try {
      const { data } = await api.post('/api/blogs/newsletter', { email: normalizedEmail });
      if (!data.success) {
        toast.error(data.message || 'Unable to save your subscription.');
        return;
      }

      toast.success('You are on the Nexora AI updates list.');
      setEmail('');
    } catch (error) {
      logApiFailure('Newsletter subscription failed:', error);
      toast.error(error.response?.data?.message || 'Unable to save your subscription. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <footer className="relative w-full border-t border-zinc-200/80 bg-[var(--background)] font-outfit text-zinc-500 dark:border-zinc-800/80 dark:text-zinc-400">
      <div className="mx-auto max-w-6xl px-5 pb-8 pt-16 sm:px-8">
        <div className="grid grid-cols-1 gap-10 pb-12 md:grid-cols-2 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            <div className="flex flex-wrap items-center gap-3">
              <Brand compact />
              <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
                Developer workspace
              </span>
            </div>

            <p className="max-w-xs text-xs leading-relaxed text-zinc-600 dark:text-zinc-400 sm:text-sm">
              Architect from ideas or GitHub repos, collaborate live, and export runnable full-stack starters.
            </p>

            <div className="flex items-center gap-2 pt-1">
              <a
                href={OWNER_LINKEDIN_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Manikant Mishra on LinkedIn"
                className="cf-control-btn inline-flex h-8 w-8 items-center justify-center rounded-lg transition"
              >
                <LinkedInIcon className="h-3.5 w-3.5" />
              </a>
              <a
                href={OWNER_X_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Manikant Mishra on X"
                className="cf-control-btn inline-flex h-8 w-8 items-center justify-center rounded-lg transition"
              >
                <XIcon className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-2">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-widest text-zinc-900 dark:text-zinc-200">
              Platform
            </h3>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              {[
                { name: 'CodeFlow Planner', href: '/ai/codeflow' },
                { name: 'Repo Analyzer', href: '/codeflow?mode=repo' },
                { name: 'Shared Rooms', href: '/shared-rooms' },
                { name: 'Image Generator', href: '/ai/generate-images' },
                { name: 'Resume Reviewer', href: '/ai/review-resume' },
                { name: 'Write Articles', href: '/ai/write-article' }
              ].map((link) => (
                <li key={link.name}>
                  <Link
                    to={link.href}
                    className="group flex items-center gap-1 transition-colors hover:text-zinc-950 dark:hover:text-white"
                  >
                    {link.name}
                    <ChevronRight className="h-3 w-3 opacity-50 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-4 lg:col-span-2">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-widest text-zinc-900 dark:text-zinc-200">
              Resources
            </h3>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              {[
                { name: 'Documentation', href: '/documentation' },
                { name: 'System Status', href: '/status' },
                { name: 'Pricing Plans', href: '/#pricing-plans' },
                { name: 'Community', href: '/ai/community' },
                { name: 'About', href: '/about' }
              ].map((link) => (
                <li key={link.name}>
                  {link.href.startsWith('/#') ? (
                    <a
                      href={link.href}
                      className="transition-colors hover:text-zinc-950 dark:hover:text-white"
                    >
                      {link.name}
                    </a>
                  ) : (
                    <Link
                      to={link.href}
                      className="transition-colors hover:text-zinc-950 dark:hover:text-white"
                    >
                      {link.name}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-4 lg:col-span-4">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-widest text-zinc-900 dark:text-zinc-200">
              Product updates
            </h3>
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400 sm:text-sm">
              Join the list to hear about new Nexora AI releases.
            </p>

            <form onSubmit={handleSubscribe} className="space-y-2.5 pt-1">
              <div className="flex max-w-sm items-center gap-2 rounded-xl border border-zinc-200 bg-white p-1.5 transition focus-within:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/80 dark:focus-within:border-zinc-600">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-label="Email address"
                  autoComplete="email"
                  disabled={loading}
                  placeholder="name@email.com"
                  className="min-w-0 flex-1 border-none bg-transparent px-3 py-1.5 text-xs text-zinc-900 outline-none placeholder:text-zinc-400 focus:ring-0 dark:text-white dark:placeholder:text-zinc-500"
                  required
                />
                <Button
                  type="submit"
                  disabled={loading}
                  aria-label={loading ? 'Saving subscription' : 'Join the newsletter'}
                  className="cf-charcoal-btn inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3.5 !text-xs font-medium transition cursor-pointer"
                >
                  {loading ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <>
                      <span>Join</span>
                      <Send className="h-3 w-3" />
                    </>
                  )}
                </Button>
              </div>
              <span className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-500">
                <ShieldAlert className="h-3 w-3 shrink-0" />
                Your email is saved solely for product updates.
              </span>
            </form>
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-4 border-t border-zinc-200/80 pt-6 text-xs text-zinc-500 dark:border-zinc-800/80 sm:flex-row">
          <span>{new Date().getFullYear()} © Nexora AI. Built by Manikant Mishra.</span>
          <div className="flex items-center gap-4">
            <a
              href={OWNER_LINKEDIN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="transition hover:text-zinc-900 dark:hover:text-white"
            >
              LinkedIn
            </a>
            <a
              href={OWNER_X_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="transition hover:text-zinc-900 dark:hover:text-white"
            >
              X (@manikant58605)
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
