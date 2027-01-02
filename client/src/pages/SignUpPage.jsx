
import Button from '../components/ui/Button';
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { SignUp } from '@clerk/clerk-react';
import Brand from '../components/Brand';

const SignUpPage = () => {
  const navigate = useNavigate();

  return (
    <main className="auth-screen">
      <header className="auth-topbar">
        <Button
          type="button"
          onClick={() => navigate('/')}
          className="site-brand-button flex items-center gap-3 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          aria-label="Return to Nexora AI home"
        >
          <Brand />
        </Button>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            onClick={() => navigate('/')}
            className="site-header-control inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm font-medium text-slate-300 transition hover:border-white/20 hover:bg-white/[0.04] hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to site
          </Button>
        </div>
      </header>

      <section className="auth-layout">
        <div className="auth-story">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-violet-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
            Your AI workspace
          </div>
          <h1 className="max-w-xl text-4xl font-semibold leading-[1.08] text-white sm:text-5xl lg:text-6xl">
            Make room for your next <span className="text-violet-300">big idea.</span>
          </h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-slate-400 sm:text-lg">
            Create a free account to build workflows, generate assets, and publish posts.
          </p>
        </div>

        <div className="auth-panel">
          <SignUp
            routing="path"
            path="/sign-up"
            signInUrl="/ai"
            fallbackRedirectUrl="/ai"
          />
        </div>
      </section>
    </main>
  );
};

export default SignUpPage;
