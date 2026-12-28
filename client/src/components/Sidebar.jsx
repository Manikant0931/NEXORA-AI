import React from 'react';
import { Protect, useClerk, useUser } from '@clerk/clerk-react';
import {
  BookOpen,
  Eraser,
  FileText,
  Hash,
  House,
  Image,
  LogOut,
  ShieldAlert,
  Sparkles,
  SquarePen,
  Users,
} from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import Brand from './Brand';

const Sidebar = ({ sidebar, setSidebar }) => {
  const { user } = useUser();
  const { signOut, openUserProfile } = useClerk();
  const location = useLocation();

  const isAdmin = user?.publicMetadata?.role === 'admin' ||
    user?.primaryEmailAddress?.emailAddress?.includes('admin') ||
    user?.id === 'user_2yMX02PRbyMtQK6PebpjnxvRNIA';

  const menuItems = [
    { to: '/ai', label: 'Overview', Icon: House, section: 'Workspace' },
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
      className={`fixed inset-y-16 left-0 z-40 flex w-[280px] -translate-x-full flex-col border-r border-white/[0.08] bg-[#0d1017] transition-transform duration-200 md:static md:inset-auto md:h-full md:w-[264px] md:shrink-0 md:translate-x-0 ${
        sidebar ? 'translate-x-0' : ''
      }`}
    >
      <div className="flex items-center gap-3 border-b border-white/[0.07] px-5 py-5">
        <Brand compact />
        <span className="ml-auto rounded-md border border-white/[0.08] px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-500">Workspace</span>
      </div>

      <div className="mx-4 my-4 flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3">
        <img src={user?.imageUrl} alt="" className="h-10 w-10 rounded-xl object-cover ring-1 ring-white/10" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-100">{user?.fullName || 'Your account'}</p>
          <p className="mt-0.5 truncate text-xs text-slate-500">{user?.primaryEmailAddress?.emailAddress}</p>
        </div>
        <span className="h-2 w-2 rounded-full bg-emerald-300" title="Signed in" />
      </div>

      <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-3 pb-4">
        {sections.map((section) => (
          <div key={section} className="mb-5">
            <p className="px-3 pb-2 pt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-600">{section}</p>
            <div className="space-y-1">
              {menuItems.filter((item) => item.section === section).map(({ to, label, Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/ai'}
                  onClick={() => setSidebar(false)}
                  className={({ isActive }) => `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition ${
                    isActive
                      ? 'border border-violet-300/15 bg-violet-300/[0.09] text-violet-100'
                      : 'border border-transparent text-slate-400 hover:bg-white/[0.045] hover:text-slate-100'
                  }`}
                >
                  <Icon className={`h-[17px] w-[17px] shrink-0 ${location.pathname === to ? 'text-violet-200' : 'text-slate-500 group-hover:text-slate-300'}`} />
                  <span className="flex-1">{label}</span>
                  {to === '/ai/codeflow' && <span className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-violet-200/80 bg-violet-300/10">AI</span>}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/[0.07] p-3">
        <button
          type="button"
          onClick={openUserProfile}
          className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs text-slate-400 transition hover:bg-white/[0.045] hover:text-slate-100"
        >
          <span className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-violet-300" />
            <Protect plan="premium" fallback={<span>Free plan</span>}><span>Premium plan</span></Protect>
          </span>
          <span className="text-slate-600">Manage</span>
        </button>
        <button
          type="button"
          onClick={() => signOut()}
          className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-medium text-slate-500 transition hover:bg-rose-400/[0.07] hover:text-rose-200"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
