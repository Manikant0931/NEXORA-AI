import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Protect, useUser } from '@clerk/clerk-react';
import {
  BookOpen,
  CreditCard,
  Eraser,
  FileText,
  GripVertical,
  Hash,
  House,
  Image,
  MessageSquare,
  ShieldAlert,
  Sparkles,
  SquarePen,
  Users,
} from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import Brand from './Brand';
import Button from './ui/Button';

const DEFAULT_SIDEBAR_WIDTH = 264;
const MIN_SIDEBAR_WIDTH = 200;
const MAX_SIDEBAR_WIDTH_CAP = 480;
const SIDEBAR_WIDTH_STORAGE_KEY = 'nexora_sidebar_width';

const getMaxSidebarWidth = () => {
  if (typeof window === 'undefined') return MAX_SIDEBAR_WIDTH_CAP;
  return Math.max(MIN_SIDEBAR_WIDTH, Math.min(Math.floor(window.innerWidth * 0.45), MAX_SIDEBAR_WIDTH_CAP));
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

const Sidebar = ({ sidebar, setSidebar, onOpenChat }) => {
  const { user } = useUser();
  const location = useLocation();
  const isDesktop = useIsDesktopViewport();
  const [sidebarWidth, setSidebarWidth] = useState(readSavedSidebarWidth);
  const [isResizing, setIsResizing] = useState(false);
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

  const menuItems = [
    { to: '/ai', label: 'Overview', Icon: House, section: 'Workspace' },
    { to: '/ai/plans', label: 'Plans & billing', Icon: CreditCard, section: 'Workspace' },
    { to: '/ai/blogs', label: 'Explore blogs', Icon: BookOpen, section: 'Workspace' },
    ...(isAdmin ? [{ to: '/ai/admin-dashboard', label: 'Admin panel', Icon: ShieldAlert, section: 'Workspace' }] : []),
    { to: '/ai/codeflow', label: 'CodeFlow', Icon: Sparkles, section: 'Create' },
    { to: '/ai/write-article', label: 'Write article', Icon: SquarePen, section: 'Create' },
    { to: '/ai/blog-titles', label: 'Blog titles', Icon: Hash, section: 'Create' },
    { to: '/ai/generate-images', label: 'Image generator', Icon: Image, section: 'Create' },
    { to: '/ai/remove-background', label: 'Background remover', Icon: Eraser, section: 'Create' },
    { to: '/ai/review-resume', label: 'Resume reviewer', Icon: FileText, section: 'Create' },
    { to: '/ai/community', label: 'Community', Icon: Users, section: 'Discover' },
    { to: '/ai/create-blog/editor', label: 'Blog editor', Icon: SquarePen, section: 'Discover' },
  ];

  const sections = [...new Set(menuItems.map((item) => item.section))];

  return (
    <aside
      style={isDesktop ? { width: `${sidebarWidth}px` } : undefined}
      className={`fixed inset-y-16 left-0 z-40 flex w-[280px] -translate-x-full flex-col border-r border-white/[0.08] bg-[#0d1017] transition-transform duration-200 md:sticky md:inset-auto md:top-0 md:h-screen md:shrink-0 md:translate-x-0 ${
        sidebar ? 'translate-x-0' : ''
      } ${isResizing ? 'sidebar-resizing' : ''}`}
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
      <div className="flex h-[58px] shrink-0 items-center gap-3 border-b border-white/[0.08] px-5">
        <Brand compact />
      </div>

      <div className="mx-4 my-4 flex shrink-0 items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3">
        {user?.imageUrl ? (
          <img src={user.imageUrl} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover ring-1 ring-white/10" />
        ) : (
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.05] text-xs font-bold text-slate-200">
            {(user?.fullName || user?.primaryEmailAddress?.emailAddress || 'N')
              .split(/\s+/)
              .map((part) => part[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-100">{user?.fullName || user?.firstName || 'Your account'}</p>
          <p className="mt-0.5 truncate text-xs text-slate-500">{user?.primaryEmailAddress?.emailAddress}</p>
        </div>
      </div>

      <nav aria-label="Workspace navigation" className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {sections.map((section) => (
          <div key={section} className="mb-5">
            <p className="px-3 pb-2 pt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-600">{section}</p>
            <div className="space-y-1">
              {menuItems.filter((item) => item.section === section).map(({ to, label, Icon }) => (
                <Button
                  as={NavLink}
                  variant="nav"
                  key={to}
                  to={to}
                  end={to === '/ai'}
                  onClick={() => setSidebar(false)}
                  className={({ isActive }) => `sidebar-nav-link group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition ${isActive ? 'sidebar-nav-link-active' : ''}`}
                >
                  <Icon className={`sidebar-nav-icon h-[17px] w-[17px] shrink-0 ${location.pathname === to ? 'sidebar-nav-icon-active' : ''}`} />
                  <span className="flex-1">{label}</span>
                </Button>
              ))}
              {section === 'Create' && onOpenChat && (
                <Button
                  type="button"
                  variant="nav"
                  onClick={() => {
                    onOpenChat();
                    setSidebar(false);
                  }}
                  className="sidebar-nav-link group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition"
                >
                  <MessageSquare className="sidebar-nav-icon h-[17px] w-[17px] shrink-0" />
                  <span className="flex-1">AI assistant</span>
                </Button>
              )}
            </div>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-white/[0.07] p-3">
        <div className="sidebar-plan-label mb-2 flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium">
          <Sparkles aria-hidden="true" className="h-4 w-4 shrink-0" />
          <Protect plan="premium" fallback={<span>Free plan</span>}><span>Pro plan</span></Protect>
        </div>
        <Button
          as={NavLink}
          to="/"
          variant="secondary"
          onClick={() => setSidebar(false)}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium"
        >
          <House aria-hidden="true" className="h-[17px] w-[17px] shrink-0" />
          <span>Home</span>
        </Button>
      </div>
    </aside>
  );
};

export default Sidebar;
