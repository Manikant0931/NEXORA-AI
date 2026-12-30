import React from 'react';
import { Protect, useUser } from '@clerk/clerk-react';
import {
  BookOpen,
  CreditCard,
  Eraser,
  FileText,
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

const Sidebar = ({ sidebar, setSidebar, onOpenChat }) => {
  const { user } = useUser();
  const location = useLocation();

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
      className={`fixed inset-y-16 left-0 z-40 flex w-[280px] -translate-x-full flex-col border-r border-white/[0.08] bg-[#0d1017] transition-transform duration-200 md:sticky md:inset-auto md:top-0 md:h-screen md:w-[264px] md:shrink-0 md:translate-x-0 ${
        sidebar ? 'translate-x-0' : ''
      }`}
    >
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
