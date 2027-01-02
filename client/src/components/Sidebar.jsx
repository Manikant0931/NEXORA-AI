import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useUser } from '@clerk/clerk-react';
import {
  BookOpen,
  ChevronDown,
  CreditCard,
  Eraser,
  FileText,
  GripVertical,
  Hash,
  House,
  Image,
  MessageSquare,
  Radio,
  ShieldAlert,
  SquarePen,
  Users,
  Workflow
} from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import Brand from './Brand';
import Button from './ui/Button';

const DEFAULT_SIDEBAR_WIDTH = 256;
const MIN_SIDEBAR_WIDTH = 210;
const MAX_SIDEBAR_WIDTH_CAP = 440;
const SIDEBAR_WIDTH_STORAGE_KEY = 'nexora_sidebar_width';

const getMaxSidebarWidth = () => {
  if (typeof window === 'undefined') return MAX_SIDEBAR_WIDTH_CAP;
  return Math.max(MIN_SIDEBAR_WIDTH, Math.min(Math.floor(window.innerWidth * 0.4), MAX_SIDEBAR_WIDTH_CAP));
};

const clampSidebarWidth = (width) => {
  const numeric = Number(width);
  if (!Number.isFinite(numeric)) return DEFAULT_SIDEBAR_WIDTH;
  return Math.round(Math.min(Math.max(numeric, MIN_SIDEBAR_WIDTH), getMaxSidebarWidth()));
};

const readSavedSidebarWidth = () => {
  if (typeof window === 'undefined') return DEFAULT_SIDEBAR_WIDTH;
  try {
    const saved = window.localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY);
    if (saved) return clampSidebarWidth(saved);
  } catch {
    // Ignore storage read failures
  }
  return clampSidebarWidth(DEFAULT_SIDEBAR_WIDTH);
};

const useIsDesktopViewport = () => {
  const [isDesktop, setIsDesktop] = useState(() => (
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  ));

  useEffect(() => {
    const handleResize = () => setIsDesktop(window.innerWidth >= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return isDesktop;
};

const Sidebar = ({ onOpenChat, planStatus = null, planLoading = false, sharedLiveCount = 0 }) => {
  const { user } = useUser();
  const location = useLocation();
  const isDesktop = useIsDesktopViewport();
  const [sidebarWidth, setSidebarWidth] = useState(readSavedSidebarWidth);
  const [isResizing, setIsResizing] = useState(false);
  const [utilitiesOpen, setUtilitiesOpen] = useState(true);
  const dragStateRef = useRef(null);
  const sidebarWidthRef = useRef(sidebarWidth);

  useEffect(() => {
    sidebarWidthRef.current = sidebarWidth;
  }, [sidebarWidth]);

  const persistSidebarWidth = useCallback((width) => {
    try {
      window.localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(width));
    } catch {
      // Ignore storage write failures
    }
  }, []);

  useEffect(() => {
    const handleResize = () => {
      setSidebarWidth((current) => clampSidebarWidth(current));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleResizePointerDown = useCallback((event) => {
    if (!isDesktop) return;
    if (event.button !== undefined && event.button !== 0) return;

    event.preventDefault();
    dragStateRef.current = {
      startX: event.clientX,
      startWidth: sidebarWidthRef.current,
    };
    setIsResizing(true);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  }, [isDesktop]);

  useEffect(() => {
    if (!isResizing) return undefined;

    const handlePointerMove = (event) => {
      const drag = dragStateRef.current;
      if (!drag) return;
      const nextWidth = clampSidebarWidth(drag.startWidth + (event.clientX - drag.startX));
      setSidebarWidth(nextWidth);
    };

    const stopResizing = () => {
      if (!dragStateRef.current) return;
      dragStateRef.current = null;
      setIsResizing(false);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      persistSidebarWidth(sidebarWidthRef.current);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', stopResizing);
    window.addEventListener('pointercancel', stopResizing);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', stopResizing);
      window.removeEventListener('pointercancel', stopResizing);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing, persistSidebarWidth]);

  const resetSidebarWidth = useCallback(() => {
    const nextWidth = clampSidebarWidth(DEFAULT_SIDEBAR_WIDTH);
    setSidebarWidth(nextWidth);
    persistSidebarWidth(nextWidth);
  }, [persistSidebarWidth]);

  const handleResizeKeyDown = (event) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const next = clampSidebarWidth(sidebarWidth + 20);
      setSidebarWidth(next);
      persistSidebarWidth(next);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const next = clampSidebarWidth(sidebarWidth - 20);
      setSidebarWidth(next);
      persistSidebarWidth(next);
    } else if (event.key === 'Home') {
      event.preventDefault();
      resetSidebarWidth();
    }
  };

  const isAdmin = user?.publicMetadata?.role === 'admin';
  const isCodeFlowRoute = location.pathname === '/ai/codeflow';
  const isSharedRoomsRoute = location.pathname === '/shared-rooms' || location.pathname === '/ai/shared-rooms';

  const workspaceItems = [
    { to: '/ai', label: 'Overview', Icon: House, active: location.pathname === '/ai' || location.pathname === '/ai/dashboard' },
    { to: '/ai/plans', label: 'Plans & billing', Icon: CreditCard, active: location.pathname === '/ai/plans' },
    { to: '/ai/blogs', label: 'Explore blogs', Icon: BookOpen, active: location.pathname === '/ai/blogs' },
    ...(isAdmin ? [{ to: '/ai/admin-dashboard', label: 'Admin panel', Icon: ShieldAlert, active: location.pathname === '/ai/admin-dashboard' }] : []),
  ];

  const engineeringItems = [
    { to: '/ai/codeflow', label: 'CodeFlow', Icon: Workflow, active: isCodeFlowRoute },
    { to: '/shared-rooms', label: 'Shared Rooms', Icon: Radio, active: isSharedRoomsRoute, hasLiveDot: sharedLiveCount > 0 },
  ];

  const utilityItems = [
    { to: '/ai/write-article', label: 'Write article', Icon: SquarePen, active: location.pathname === '/ai/write-article' },
    { to: '/ai/blog-titles', label: 'Blog titles', Icon: Hash, active: location.pathname === '/ai/blog-titles' },
    { to: '/ai/generate-images', label: 'Image generator', Icon: Image, active: location.pathname === '/ai/generate-images' },
    { to: '/ai/remove-background', label: 'Background remover', Icon: Eraser, active: location.pathname === '/ai/remove-background' },
    { to: '/ai/review-resume', label: 'Resume reviewer', Icon: FileText, active: location.pathname === '/ai/review-resume' },
    { to: '/ai/community', label: 'Community', Icon: Users, active: location.pathname === '/ai/community' },
    { to: '/ai/create-blog/editor', label: 'Blog editor', Icon: SquarePen, active: location.pathname === '/ai/create-blog/editor' },
  ];

  const renderNavLink = ({ to, label, Icon, badge, hasLiveDot, active }) => (
    <NavLink
      key={to}
      to={to}
      title={label}
      aria-label={label}
      className={`sidebar-nav-link group flex h-9 w-full items-center justify-center gap-2.5 rounded-lg px-0 text-sm font-medium transition min-[600px]:justify-start min-[600px]:px-3 ${
        active ? 'sidebar-nav-link-active' : ''
      }`}
    >
      <Icon className={`sidebar-nav-icon h-4 w-4 shrink-0 ${active ? 'sidebar-nav-icon-active' : ''}`} />
      <span className="hidden min-w-0 flex-1 truncate min-[600px]:inline">{label}</span>
      {hasLiveDot && (
        <span
          className="hidden h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500 animate-pulse min-[600px]:inline-block"
          aria-label="Live room active"
        />
      )}
      {badge && (
        <span className="cf-version-badge hidden shrink-0 whitespace-nowrap rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider leading-none min-[600px]:inline-flex">
          {badge}
        </span>
      )}
    </NavLink>
  );

  const planDisplayLabel = planLoading
    ? 'Loading plan...'
    : planStatus?.planName
      ? `${planStatus.planName} plan`
      : 'Starter plan';

  return (
    <aside
      style={isDesktop ? { width: `${sidebarWidth}px` } : undefined}
      className={`flex h-full w-[56px] shrink-0 flex-col border-r border-white/[0.08] bg-[#0d1017] min-[600px]:w-[200px] md:sticky md:top-0 md:h-screen ${
        isResizing ? 'sidebar-resizing' : ''
      }`}
    >
      {isDesktop && (
        <div
          role="separator"
          tabIndex={0}
          aria-orientation="vertical"
          aria-label="Drag to resize navigation sidebar width"
          aria-valuenow={sidebarWidth}
          aria-valuemin={MIN_SIDEBAR_WIDTH}
          aria-valuemax={getMaxSidebarWidth()}
          title="Drag to resize · Double-click to reset"
          onPointerDown={handleResizePointerDown}
          onDoubleClick={resetSidebarWidth}
          onKeyDown={handleResizeKeyDown}
          className={`sidebar-resize-handle ${isResizing ? 'sidebar-resize-handle-active' : ''}`}
        >
          <span className="sidebar-resize-grip" aria-hidden="true">
            <GripVertical className="h-3.5 w-3.5" />
          </span>
        </div>
      )}

      {/* Desktop Brand Header (mobile/tablet displays brand in top bar) */}
      <div className="hidden h-[58px] shrink-0 items-center gap-3 border-b border-white/[0.08] px-5 md:flex">
        <Brand compact />
      </div>

      {/* User Card */}
      <div className="mx-2 my-3 flex shrink-0 items-center justify-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.025] p-1.5 min-[600px]:mx-3 min-[600px]:justify-start min-[600px]:p-2.5 md:mx-3.5 md:my-3.5">
        {user?.imageUrl ? (
          <img src={user.imageUrl} alt={user?.fullName || 'Account'} className="h-8 w-8 shrink-0 rounded-lg object-cover ring-1 ring-white/10 min-[600px]:h-9 min-[600px]:w-9" />
        ) : (
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.05] text-xs font-bold text-slate-200 min-[600px]:h-9 min-[600px]:w-9">
            {(user?.fullName || user?.primaryEmailAddress?.emailAddress || 'N')
              .split(/\s+/)
              .map((part) => part[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </div>
        )}
        <div className="hidden min-w-0 flex-1 min-[600px]:block">
          <p className="truncate text-sm font-semibold text-slate-100">{user?.fullName || user?.firstName || 'Your account'}</p>
          <p className="truncate text-[11px] text-slate-500">{user?.primaryEmailAddress?.emailAddress}</p>
        </div>
      </div>

      <nav aria-label="Workspace navigation" className="min-h-0 flex-1 space-y-4 overflow-y-auto px-2 pb-4 min-[600px]:px-3 md:space-y-5">
        {/* WORKSPACE */}
        <div>
          <p className="sidebar-section-label hidden px-3 pb-1.5 text-slate-500 min-[600px]:block">
            Workspace
          </p>
          <div className="flex flex-col gap-1">
            {workspaceItems.map(renderNavLink)}
          </div>
        </div>

        {/* ENGINEERING (Primary) */}
        <div className="border-t border-white/[0.06] pt-3 min-[600px]:border-t-0 min-[600px]:pt-0">
          <p className="sidebar-section-label hidden px-3 pb-1.5 text-slate-500 min-[600px]:block">
            Engineering
          </p>
          <div className="flex flex-col gap-1">
            {engineeringItems.map(renderNavLink)}
          </div>
        </div>

        {/* UTILITIES (Collapsible Secondary) */}
        <div className="border-t border-white/[0.06] pt-3 min-[600px]:border-t-0 min-[600px]:pt-0">
          <button
            type="button"
            onClick={() => setUtilitiesOpen((open) => !open)}
            aria-expanded={utilitiesOpen}
            title="Toggle Utilities"
            className="sidebar-section-label hidden w-full items-center justify-between px-3 pb-1.5 text-slate-500 transition hover:text-slate-300 cursor-pointer min-[600px]:flex"
          >
            <span className="sidebar-section-label">Utilities</span>
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${utilitiesOpen ? '' : '-rotate-90'}`} />
          </button>
          {utilitiesOpen && (
            <div className="flex flex-col gap-1">
              {utilityItems.map(renderNavLink)}
              {onOpenChat && (
                <button
                  type="button"
                  title="AI assistant"
                  aria-label="AI assistant"
                  onClick={() => onOpenChat()}
                  className="sidebar-nav-link group flex h-9 w-full items-center justify-center gap-2.5 rounded-lg px-0 text-left text-sm font-medium transition cursor-pointer min-[600px]:justify-start min-[600px]:px-3"
                >
                  <MessageSquare className="sidebar-nav-icon h-4 w-4 shrink-0" />
                  <span className="hidden min-w-0 flex-1 truncate min-[600px]:inline">AI assistant</span>
                </button>
              )}
            </div>
          )}
        </div>
      </nav>

      <div className="shrink-0 border-t border-white/[0.07] p-2 min-[600px]:p-3">
        <NavLink
          to="/ai/plans"
          title={planDisplayLabel}
          aria-label={planDisplayLabel}
          className="sidebar-plan-label mb-2 flex h-9 items-center justify-center gap-2 rounded-lg px-0 text-xs font-medium transition hover:opacity-90 min-[600px]:justify-between min-[600px]:px-3"
        >
          <span className="inline-flex min-w-0 items-center gap-2 truncate">
            <CreditCard aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden truncate min-[600px]:inline">{planDisplayLabel}</span>
          </span>
          {planStatus?.isPaid && (
            <span className="hidden shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-emerald-500 min-[600px]:inline">
              Active
            </span>
          )}
        </NavLink>
        <Button
          as={NavLink}
          to="/"
          variant="secondary"
          title="Home"
          aria-label="Home"
          className="flex h-9 w-full items-center justify-center gap-2.5 rounded-lg px-0 text-sm font-medium min-[600px]:justify-start min-[600px]:px-3"
        >
          <House aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span className="hidden min-[600px]:inline">Home</span>
        </Button>
      </div>
    </aside>
  );
};

export default Sidebar;
