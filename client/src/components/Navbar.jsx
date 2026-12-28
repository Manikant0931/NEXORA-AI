import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowUpRight, Menu, MessageSquare, X } from 'lucide-react';
import { useClerk, UserButton, useUser } from '@clerk/clerk-react';
import { AnimatePresence, motion } from 'framer-motion';
import Chatbot from './Chatbot';
import Brand from './Brand';

const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useUser();
  const { openSignIn } = useClerk();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 12);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const isActive = (path) => location.pathname === path;

  const scrollToSection = (event, sectionId) => {
    event.preventDefault();
    const scroll = () => document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    if (location.pathname !== '/') {
      navigate('/');
      window.setTimeout(scroll, 250);
    } else {
      scroll();
    }
    setMobileMenuOpen(false);
  };

  const navClass = (path) => `rounded-full px-3 py-2 text-sm font-medium transition ${
    isActive(path) ? 'bg-white/[0.07] text-white' : 'text-slate-400 hover:bg-white/[0.04] hover:text-white'
  }`;

  return (
    <>
      <motion.header
        initial={{ y: -16, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.3 }}
        className={`fixed inset-x-0 top-0 z-50 border-b transition-colors duration-200 ${
          scrolled ? 'border-white/[0.08] bg-[#090b10]/90 shadow-lg shadow-black/10 backdrop-blur-xl' : 'border-transparent bg-[#090b10]/40 backdrop-blur-md'
        }`}
      >
        <div className="mx-auto flex h-[76px] max-w-[1440px] items-center justify-between px-5 sm:px-8 lg:px-12">
          <button type="button" onClick={() => navigate('/')} className="flex items-center" aria-label="Nexora AI home">
            <Brand />
          </button>

          <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
            <a href="#features" onClick={(event) => scrollToSection(event, 'features')} className="rounded-full px-3 py-2 text-sm font-medium text-slate-400 transition hover:bg-white/[0.04] hover:text-white">
              Features
            </a>
            <a href="#explore" onClick={(event) => scrollToSection(event, 'explore')} className="rounded-full px-3 py-2 text-sm font-medium text-slate-400 transition hover:bg-white/[0.04] hover:text-white">
              Explore
            </a>
            <button type="button" onClick={() => navigate('/ai/codeflow')} className={navClass('/ai/codeflow')}>CodeFlow</button>
            <button type="button" onClick={() => navigate('/about')} className={navClass('/about')}>About</button>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => setChatOpen(true)}
                  className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/[0.05] hover:text-white"
                >
                  <MessageSquare className="h-4 w-4 text-violet-300" />
                  Assistant
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/ai/dashboard')}
                  className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-semibold text-white transition hover:border-violet-300/30 hover:bg-white/[0.08]"
                >
                  Workspace
                </button>
                <UserButton afterSignOutUrl="/" />
              </>
            ) : (
              <>
                <button type="button" onClick={() => openSignIn({ signUpUrl: '/sign-up' })} className="rounded-full px-4 py-2 text-sm font-semibold text-slate-300 transition hover:text-white">
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => openSignIn({ signUpUrl: '/sign-up' })}
                  className="inline-flex items-center gap-2 rounded-full bg-violet-300 px-5 py-2.5 text-sm font-semibold text-[#171426] shadow-lg shadow-violet-950/25 transition hover:-translate-y-0.5 hover:bg-violet-200"
                >
                  Get started <ArrowUpRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-3 md:hidden">
            {user && <UserButton afterSignOutUrl="/" />}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/[0.035] text-slate-200"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.nav
              aria-label="Mobile navigation"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="border-t border-white/[0.08] bg-[#0d1017] px-5 py-4 md:hidden"
            >
              <div className="mx-auto flex max-w-[1440px] flex-col gap-1">
                <a href="#features" onClick={(event) => scrollToSection(event, 'features')} className="rounded-xl px-3 py-3 text-sm font-medium text-slate-300 hover:bg-white/[0.04]">Features</a>
                <a href="#explore" onClick={(event) => scrollToSection(event, 'explore')} className="rounded-xl px-3 py-3 text-sm font-medium text-slate-300 hover:bg-white/[0.04]">Explore</a>
                <button type="button" onClick={() => { navigate('/ai/codeflow'); setMobileMenuOpen(false); }} className="rounded-xl px-3 py-3 text-left text-sm font-medium text-slate-300 hover:bg-white/[0.04]">CodeFlow</button>
                <button type="button" onClick={() => { navigate('/about'); setMobileMenuOpen(false); }} className="rounded-xl px-3 py-3 text-left text-sm font-medium text-slate-300 hover:bg-white/[0.04]">About</button>
                {user && (
                  <button type="button" onClick={() => { setChatOpen(true); setMobileMenuOpen(false); }} className="flex items-center gap-2 rounded-xl px-3 py-3 text-left text-sm font-medium text-violet-200 hover:bg-white/[0.04]">
                    <MessageSquare className="h-4 w-4" /> Assistant
                  </button>
                )}
                {!user && (
                  <button type="button" onClick={() => { openSignIn({ signUpUrl: '/sign-up' }); setMobileMenuOpen(false); }} className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-violet-300 px-4 py-3 text-sm font-semibold text-[#171426]">
                    Sign in to Nexora AI <ArrowUpRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </motion.header>
      <Chatbot openTrigger={chatOpen} setOpenTrigger={setChatOpen} />
    </>
  );
};

export default Navbar;
