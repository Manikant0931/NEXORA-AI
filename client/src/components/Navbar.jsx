import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useClerk, useUser } from '@clerk/clerk-react';
import { ArrowUpRight, LogOut, Menu, X } from 'lucide-react';
import Brand from './Brand';
import Chatbot from './Chatbot';
import ProfileMenu from './ProfileMenu';
import ThemeToggle from './ThemeToggle';
import Button from './ui/Button';
import toast from 'react-hot-toast';

const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isLoaded, user } = useUser();
  const { openSignIn, openSignUp, signOut } = useClerk();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const showNavbarSignOut = Boolean(user && location.pathname === '/');

  const handleSignOut = async () => {
    try {
      await signOut({ redirectUrl: '/' });
    } catch (error) {
      toast.error(error?.message || 'Unable to sign out. Please try again.');
    }
  };

  const scrollToSection = (sectionId) => {
    const scroll = () => document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    if (location.pathname === '/') {
      scroll();
    } else {
      navigate('/');
      window.setTimeout(scroll, 250);
    }
  };
  const publicLinks = [
    { label: 'Features', action: () => scrollToSection('features') },
    { label: 'CodeFlow', action: () => navigate('/codeflow') },
    { label: 'Explore', action: () => scrollToSection('explore') },
    { label: 'About', action: () => navigate('/about') },
  ];
  const appLinks = [
    { label: 'Overview', to: '/ai' },
    { label: 'CodeFlow', to: '/ai/codeflow' },
    { label: 'Explore', to: '/ai/blogs' },
    { label: 'Community', to: '/ai/community' },
  ];
  const visibleAppLinks = location.pathname === '/' ? [] : appLinks.filter(({ label }) => {
    if (label === 'CodeFlow' && ['/', '/codeflow'].includes(location.pathname)) return false;
    return true;
  });

  if (!isLoaded) {
    return (
      <header className="navbar-shell fixed inset-x-0 top-0 z-50 border-b">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6 lg:px-10">
          <div className="h-8 w-32 animate-pulse rounded-lg bg-white/[0.06]" />
          <div className="hidden h-8 w-56 animate-pulse rounded-lg bg-white/[0.06] md:block" />
          <div className="h-8 w-24 animate-pulse rounded-lg bg-white/[0.06]" />
        </div>
      </header>
    );
  }

  return (
    <>
    <header className={`navbar-shell fixed inset-x-0 top-0 z-50 border-b ${user ? 'navbar-authenticated' : 'navbar-public'}`}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6 lg:px-10">
        <Button type="button" variant="ghost" onClick={() => navigate('/')} className="site-brand-button flex shrink-0 items-center" aria-label="Nexora AI home">
          <Brand compact={Boolean(user)} />
        </Button>

        {(!user || visibleAppLinks.length > 0) && (
          <nav aria-label="Main navigation" className="hidden items-center gap-2 md:flex">
            {user
              ? visibleAppLinks.map(({ label, to }) => (
                <Button
                  variant="nav"
                  type="button"
                  key={to}
                  onClick={() => navigate(to)}
                  className={`site-header-control site-nav-link rounded-lg px-3 py-2 text-sm font-medium transition ${location.pathname === to || (to === '/ai' && location.pathname === '/ai/dashboard') ? 'site-nav-link-active' : ''}`}
                >
                  {label}
                </Button>
              ))
              : publicLinks.map(({ label, action }) => (
                <Button key={label} type="button" variant="nav" onClick={action} className="site-header-control site-nav-link rounded-lg px-3 py-2 text-sm font-medium transition">
                  {label}
                </Button>
              ))}
          </nav>
        )}

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              {location.pathname === '/' && <ThemeToggle placement="inline" className="mr-1" />}
              {location.pathname === '/' && (
                <Button type="button" variant="primary" onClick={() => navigate('/ai/plans')} className="site-header-control site-primary-button rounded-xl px-4 py-2 text-sm font-semibold">
                  Upgrade
                </Button>
              )}
              <ProfileMenu showSignOut={!showNavbarSignOut} />
              {showNavbarSignOut && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleSignOut}
                  className="site-header-control shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium"
                >
                  <LogOut aria-hidden="true" className="h-4 w-4" />
                  <span>Sign out</span>
                </Button>
              )}
            </>
          ) : (
            <>
              <Button type="button" variant="ghost" onClick={() => openSignIn({ signUpUrl: '/sign-up' })} className="site-header-control rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/[0.05] hover:text-white">
                Sign in
              </Button>
              <Button type="button" variant="primary" onClick={() => openSignUp({ signInUrl: '/' })} className="site-header-control site-primary-button inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400">
                Get started free <ArrowUpRight className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          {user && location.pathname === '/' && <ThemeToggle placement="inline" className="mr-1" />}
          {user && location.pathname === '/' && (
            <Button type="button" variant="primary" onClick={() => navigate('/ai/plans')} className="site-header-control site-primary-button rounded-lg px-3 py-2 text-xs font-semibold">
              Upgrade
            </Button>
          )}
          {user && <ProfileMenu showSignOut={!showNavbarSignOut} />}
          {showNavbarSignOut && (
            <Button
              type="button"
              variant="secondary"
              onClick={handleSignOut}
              className="site-header-icon-control grid h-9 w-9 shrink-0 place-items-center rounded-lg p-0"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut aria-hidden="true" className="h-4 w-4" />
            </Button>
          )}
          {(!user || visibleAppLinks.length > 0) && (
            <Button
              variant="secondary"
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="site-header-icon-control grid h-9 w-9 place-items-center rounded-lg border border-white/10 text-slate-300 hover:bg-white/[0.05]"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          )}
        </div>
      </div>

      {mobileMenuOpen && (!user || visibleAppLinks.length > 0) && (
        <nav aria-label="Mobile navigation" className="border-t border-white/[0.08] bg-[var(--surface)] px-6 py-3 md:hidden">
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            {user
              ? visibleAppLinks.map(({ label, to }) => (
                <Button key={to} type="button" variant="nav" onClick={() => { navigate(to); setMobileMenuOpen(false); }} className="site-header-control site-header-menu-item rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-300 hover:bg-white/[0.05]">
                  {label}
                </Button>
              ))
              : publicLinks.map(({ label, action }) => (
                <Button key={label} type="button" variant="nav" onClick={() => { action(); setMobileMenuOpen(false); }} className="site-header-control site-header-menu-item rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-300 hover:bg-white/[0.05]">
                  {label}
                </Button>
              ))}
            {!user && (
              <div className="mt-2 flex gap-2">
                <Button type="button" variant="secondary" onClick={() => { openSignIn({ signUpUrl: '/sign-up' }); setMobileMenuOpen(false); }} className="site-header-control flex-1 rounded-lg border border-white/10 px-3 py-2.5 text-sm font-medium text-slate-300">
                  Sign in
                </Button>
                <Button type="button" variant="primary" onClick={() => { openSignUp({ signInUrl: '/' }); setMobileMenuOpen(false); }} className="site-header-control site-primary-button flex-1 rounded-lg px-3 py-2.5 text-sm font-semibold">
                  Get started
                </Button>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
    <Chatbot />
    </>
  );
};

export default Navbar;
