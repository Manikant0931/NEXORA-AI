import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  BarChart2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Coins,
  Cpu,
  CreditCard,
  FileText,
  FolderKanban,
  Image as ImageIcon,
  Loader2,
  Mail,
  MessageSquare,
  Newspaper,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Users,
  Workflow
} from 'lucide-react';
import toast from 'react-hot-toast';
import axios from 'axios';
import Button from '../components/ui/Button';
import UserInspectorDrawer from '../components/UserInspectorDrawer';
import { API_BASE_URL, logApiFailure } from '../config/api';

const BLOGS_API = `${API_BASE_URL}/api/blogs`;
const ADMIN_API = `${API_BASE_URL}/api/admin`;

const ADMIN_TABS = [
  { id: 'overview', label: 'Overview', Icon: BarChart2 },
  { id: 'activity', label: 'Live Activity', Icon: Activity },
  { id: 'users', label: 'Users & Inspector', Icon: Users },
  { id: 'workspaces', label: 'AI Workspaces', Icon: Cpu },
  { id: 'blogs', label: 'Blogs Mod', Icon: Newspaper },
  { id: 'comments', label: 'Comments Mod', Icon: MessageSquare },
  { id: 'categories', label: 'Categories', Icon: FolderKanban },
  { id: 'subscribers', label: 'Subscribers', Icon: Mail }
];

const MODULE_CHIPS = [
  { id: 'all', label: 'All' },
  { id: 'codeflow', label: 'CodeFlow' },
  { id: 'chat', label: 'Chat' },
  { id: 'resume', label: 'Resume' },
  { id: 'media', label: 'Image/BG' },
  { id: 'blogs', label: 'Blogs' },
  { id: 'payment', label: 'Payments' }
];

const formatRelativeTime = (value) => {
  if (!value) return '—';
  const ms = Date.now() - new Date(value).getTime();
  if (Number.isNaN(ms)) return '—';
  const sec = Math.max(0, Math.floor(ms / 1000));
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return `${Math.floor(hr / 24)}d ago`;
};

const formatClockTime = (date) => {
  if (!date) return '—';
  return date.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
};

const statusBadgeClass = (status) => {
  if (status === 'success') return 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/25';
  if (status === 'rate_limited') return 'bg-amber-500/15 text-amber-500 border border-amber-500/25';
  return 'bg-rose-500/15 text-rose-500 border border-rose-500/25';
};

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { getToken } = useAuth();

  const getAuthConfig = useCallback(async () => {
    const token = await getToken();
    if (!token) throw new Error('Authentication is required.');
    return { headers: { Authorization: `Bearer ${token}` } };
  }, [getToken]);

  const [activeSubTab, setActiveSubTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

  // Overview + Blog moderation state
  const [overviewSummary, setOverviewSummary] = useState({
    totalUsers: 0,
    newToday: 0,
    active24h: 0,
    active7d: 0,
    paidUsers: 0,
    totalCodeflows: 0,
    totalChats: 0,
    totalImages: 0,
    totalBgRemovals: 0,
    totalResumes: 0,
    totalBlogs: 0,
    totalAiRequests: 0,
    totalPayments: 0,
    totalRevenueInr: 0,
    totalCreditsAdded: 0,
    totalCreditsRemaining: 0,
    aiSuccessRate: 100,
    aiErrorRate: 0,
    fallbackOrRetryCount: 0,
    rateLimitedCount: 0
  });
  const [moduleBreakdown, setModuleBreakdown] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [blogs, setBlogs] = useState([]);
  const [comments, setComments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subscribers, setSubscribers] = useState([]);

  // Live Activity feed state
  const [activityItems, setActivityItems] = useState([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityModule, setActivityModule] = useState('all');
  const [activityStatus, setActivityStatus] = useState('all');
  const [activitySearch, setActivitySearch] = useState('');
  const [activityPage, setActivityPage] = useState(1);
  const [activityPagination, setActivityPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 1 });
  const [expandedActivityId, setExpandedActivityId] = useState(null);

  // Users & Inspector state
  const [usersList, setUsersList] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [userSort, setUserSort] = useState('active');
  const [usersPage, setUsersPage] = useState(1);
  const [usersPagination, setUsersPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });

  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [inspectorLoading, setInspectorLoading] = useState(false);
  const [inspectorDossier, setInspectorDossier] = useState(null);

  // Category creation state
  const [newCategoryName, setNewCategoryName] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);

  const fetchCoreData = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);

    try {
      const authConfig = await getAuthConfig();
      const [overviewRes, blogRes] = await Promise.all([
        axios.get(`${ADMIN_API}/overview`, authConfig),
        axios.get(`${BLOGS_API}/admin/stats`, authConfig)
      ]);

      if (overviewRes?.data?.success) {
        setOverviewSummary(overviewRes.data.summary || {});
        setModuleBreakdown(overviewRes.data.moduleBreakdown || []);
        setRecentActivity(overviewRes.data.recentActivity || []);
      }

      if (blogRes?.data?.success) {
        setBlogs(blogRes.data.blogs || []);
        setComments(blogRes.data.comments || []);
        setCategories(blogRes.data.categories || []);
        setSubscribers(blogRes.data.subscribers || []);
      } else {
        toast.error(blogRes?.data?.message || 'Restricted area.');
        navigate('/ai/blogs');
        return;
      }

      setLastUpdated(new Date());
    } catch (err) {
      logApiFailure('Admin dashboard fetch failed:', err);
      const status = err.response?.status;
      if (status === 401 || status === 403) {
        toast.error('Unauthorized access. Admin role required.');
        navigate('/ai/blogs');
      } else {
        toast.error(err.response?.data?.message || 'Admin dashboard is temporarily unavailable.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [getAuthConfig, navigate]);

  const fetchActivity = useCallback(async () => {
    setActivityLoading(true);
    try {
      const authConfig = await getAuthConfig();
      const params = {
        module: activityModule,
        status: activityStatus,
        search: activitySearch.trim(),
        page: activityPage,
        limit: 25
      };
      const { data } = await axios.get(`${ADMIN_API}/activity`, { ...authConfig, params });
      if (data?.success) {
        setActivityItems(data.items || []);
        setActivityPagination(data.pagination || { page: 1, limit: 25, total: 0, totalPages: 1 });
        setLastUpdated(new Date());
      }
    } catch (err) {
      logApiFailure('Admin activity fetch failed:', err);
      toast.error(err.response?.data?.message || 'Failed to load live activity.');
    } finally {
      setActivityLoading(false);
    }
  }, [getAuthConfig, activityModule, activityStatus, activitySearch, activityPage]);

  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const authConfig = await getAuthConfig();
      const params = {
        search: userSearch.trim(),
        sort: userSort,
        page: usersPage,
        limit: 20
      };
      const { data } = await axios.get(`${ADMIN_API}/users`, { ...authConfig, params });
      if (data?.success) {
        setUsersList(data.users || []);
        setUsersPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 });
        setLastUpdated(new Date());
      }
    } catch (err) {
      logApiFailure('Admin users fetch failed:', err);
      toast.error(err.response?.data?.message || 'Failed to load users.');
    } finally {
      setUsersLoading(false);
    }
  }, [getAuthConfig, userSearch, userSort, usersPage]);

  const openUserInspector = useCallback(async (userId) => {
    setInspectorOpen(true);
    setInspectorLoading(true);
    try {
      const authConfig = await getAuthConfig();
      const { data } = await axios.get(`${ADMIN_API}/users/${userId}/inspect`, authConfig);
      if (data?.success) {
        setInspectorDossier(data.dossier);
      } else {
        toast.error(data?.message || 'Could not load user dossier.');
      }
    } catch (err) {
      logApiFailure('User inspect failed:', err);
      toast.error(err.response?.data?.message || 'Failed to inspect user.');
    } finally {
      setInspectorLoading(false);
    }
  }, [getAuthConfig]);

  useEffect(() => {
    fetchCoreData(false);
  }, [fetchCoreData]);

  useEffect(() => {
    if (activeSubTab === 'activity') {
      fetchActivity();
    }
  }, [activeSubTab, fetchActivity]);

  useEffect(() => {
    if (activeSubTab === 'users') {
      fetchUsers();
    }
  }, [activeSubTab, fetchUsers]);

  // Live Auto-Refresh (30s)
  useEffect(() => {
    if (!autoRefresh) return undefined;
    const timer = window.setInterval(() => {
      fetchCoreData(true);
      if (activeSubTab === 'activity') fetchActivity();
      if (activeSubTab === 'users') fetchUsers();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, activeSubTab, fetchCoreData, fetchActivity, fetchUsers]);

  const handleManualRefresh = () => {
    fetchCoreData(true);
    if (activeSubTab === 'activity') fetchActivity();
    if (activeSubTab === 'users') fetchUsers();
  };

  // Existing Moderation Actions (preserved 100%)
  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    setAddingCategory(true);
    try {
      const response = await axios.post(`${BLOGS_API}/categories`, { name: newCategoryName }, await getAuthConfig());
      if (response.data.success) {
        toast.success('New category added!');
        setNewCategoryName('');
        fetchCoreData(true);
      } else {
        toast.error(response.data.message || 'Failed to add category.');
      }
    } catch {
      toast.error('Server error creating category.');
    } finally {
      setAddingCategory(false);
    }
  };

  const handleDeleteCategory = async (catId) => {
    if (!window.confirm('Delete this category? Blogs inside it will remain intact.')) return;
    try {
      const response = await axios.delete(`${BLOGS_API}/categories/${catId}`, await getAuthConfig());
      if (response.data.success) {
        toast.success('Category removed.');
        fetchCoreData(true);
      }
    } catch {
      toast.error('Failed to delete category.');
    }
  };

  const handleDeleteBlog = async (blogId) => {
    if (!window.confirm('Delete this blog post globally? This action is irreversible.')) return;
    try {
      const response = await axios.delete(`${BLOGS_API}/${blogId}`, await getAuthConfig());
      if (response.data.success) {
        toast.success('Blog deleted globally.');
        fetchCoreData(true);
      }
    } catch {
      toast.error('Failed to delete blog.');
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (!window.confirm('Delete this comment globally? Nested replies will also be removed.')) return;
    try {
      const response = await axios.delete(`${BLOGS_API}/comments/${commentId}`, await getAuthConfig());
      if (response.data.success) {
        toast.success('Comment deleted globally.');
        fetchCoreData(true);
      }
    } catch {
      toast.error('Failed to delete comment.');
    }
  };

  const maxModuleCount = useMemo(
    () => Math.max(1, ...moduleBreakdown.map((m) => m.count)),
    [moduleBreakdown]
  );

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col justify-center items-center gap-2">
        <Loader2 className="w-8 h-8 animate-spin cf-muted" />
        <span className="text-xs font-medium tracking-wide cf-muted">Verifying administrator credentials...</span>
      </div>
    );
  }

  return (
    <div className="w-full relative min-h-[calc(100vh-8rem)] space-y-6 pr-1">
      {/* Header & Live Refresh Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="cf-charcoal-btn h-9 w-9 rounded-xl flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <h1 className="cf-title text-2xl font-bold tracking-tight">Admin Command Center</h1>
              <p className="cf-muted text-xs mt-0.5">
                Real-time visibility across users, AI CodeFlow, Chat, Media, Resumes, Blogs, Credits, and Razorpay.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="cf-muted text-xs whitespace-nowrap mr-1">
            Last updated: <span className="font-mono">{formatClockTime(lastUpdated)}</span>
          </span>
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            aria-pressed={autoRefresh}
            className={`h-9 px-3 rounded-lg text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition cursor-pointer ${
              autoRefresh ? 'cf-charcoal-pill' : 'cf-control-btn'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${autoRefresh ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-500'}`} />
            Live Auto-Refresh (30s)
          </button>
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={refreshing}
            className="cf-control-btn h-9 px-3 rounded-lg text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh Analytics
          </button>
        </div>
      </div>

      {/* Compact Scrollable Pill Navigation */}
      <div className="overflow-x-auto pb-1">
        <div className="cf-segmented inline-flex items-center gap-0.5 p-1 rounded-xl">
          {ADMIN_TABS.map(({ id, label, Icon }) => {
            const active = activeSubTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveSubTab(id)}
                className={`h-8 px-3 rounded-lg text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition cursor-pointer ${
                  active ? 'cf-charcoal-pill' : 'cf-tab-inactive'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {/* ================= OVERVIEW TAB ================= */}
        {activeSubTab === 'overview' && (
          <motion.div
            key="overview"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-6"
          >
            {/* Primary KPI Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
              <div className="cf-card rounded-2xl p-5">
                <div className="flex items-center justify-between mb-2">
                  <span className="cf-muted text-[11px] font-semibold uppercase tracking-wider">Total Users</span>
                  <Users className="w-4 h-4 cf-muted" />
                </div>
                <p className="cf-title text-2xl font-bold">{overviewSummary.totalUsers}</p>
                <p className="text-[11px] text-emerald-500 font-medium mt-1">+{overviewSummary.newToday || 0} new today</p>
              </div>

              <div className="cf-card rounded-2xl p-5">
                <div className="flex items-center justify-between mb-2">
                  <span className="cf-muted text-[11px] font-semibold uppercase tracking-wider">Active Users (24h)</span>
                  <Activity className="w-4 h-4 cf-muted" />
                </div>
                <p className="cf-title text-2xl font-bold">{overviewSummary.active24h}</p>
                <p className="cf-muted text-[11px] mt-1">{overviewSummary.active7d} active in 7d</p>
              </div>

              <div className="cf-card rounded-2xl p-5">
                <div className="flex items-center justify-between mb-2">
                  <span className="cf-muted text-[11px] font-semibold uppercase tracking-wider">Total AI Requests</span>
                  <Sparkles className="w-4 h-4 cf-muted" />
                </div>
                <p className="cf-title text-2xl font-bold">{overviewSummary.totalAiRequests}</p>
                <p className="cf-muted text-[11px] mt-1">
                  {overviewSummary.totalCodeflows} flows · {overviewSummary.totalChats} chats
                </p>
              </div>

              <div className="cf-card rounded-2xl p-5">
                <div className="flex items-center justify-between mb-2">
                  <span className="cf-muted text-[11px] font-semibold uppercase tracking-wider">Revenue / Credits</span>
                  <CreditCard className="w-4 h-4 cf-muted" />
                </div>
                <p className="cf-title text-2xl font-bold">₹{overviewSummary.totalRevenueInr || 0}</p>
                <p className="cf-muted text-[11px] mt-1">
                  {overviewSummary.totalCreditsRemaining} credits remaining · {overviewSummary.totalPayments} txns
                </p>
              </div>

              <div className="cf-card rounded-2xl p-5">
                <div className="flex items-center justify-between mb-2">
                  <span className="cf-muted text-[11px] font-semibold uppercase tracking-wider">AI Success Rate</span>
                  <Cpu className="w-4 h-4 cf-muted" />
                </div>
                <p className="cf-title text-2xl font-bold">{overviewSummary.aiSuccessRate}%</p>
                <p className="cf-muted text-[11px] mt-1">
                  {overviewSummary.fallbackOrRetryCount || 0} retries · {overviewSummary.rateLimitedCount || 0} rate-limited
                </p>
              </div>
            </div>

            {/* 7-Day Module Breakdown + Recent Live Activity */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 cf-card rounded-2xl p-5 space-y-4">
                <h3 className="cf-title text-sm font-semibold">7-Day Usage by Module</h3>
                {moduleBreakdown.length === 0 ? (
                  <p className="cf-muted text-xs italic py-4">No telemetry events recorded in the last 7 days.</p>
                ) : (
                  <div className="space-y-3">
                    {moduleBreakdown.map((item) => {
                      const pct = Math.max(4, Math.round((item.count / maxModuleCount) * 100));
                      return (
                        <div key={item.module} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="cf-title font-medium uppercase tracking-wide">{item.module}</span>
                            <span className="cf-muted font-mono">{item.count}</span>
                          </div>
                          <div className="h-2 rounded-full bg-zinc-200/70 dark:bg-zinc-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-zinc-700 to-zinc-900 dark:from-zinc-400 dark:to-zinc-100"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="lg:col-span-7 cf-card rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="cf-title text-sm font-semibold flex items-center gap-2">
                    <Activity className="w-4 h-4 text-emerald-500" /> Recent Live Activity
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveSubTab('activity')}
                    className="cf-muted hover:underline text-xs font-medium cursor-pointer"
                  >
                    View full feed →
                  </button>
                </div>

                {recentActivity.length === 0 ? (
                  <p className="cf-muted text-xs italic py-4">Waiting for user events. Generate a Chat or CodeFlow to see live telemetry.</p>
                ) : (
                  <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                    {recentActivity.map((ev) => (
                      <div
                        key={ev.id}
                        className="cf-divider-border flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="cf-version-badge rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase">
                              {ev.module}
                            </span>
                            <span className="cf-title font-medium truncate">{ev.user_name || ev.user_email || ev.user_id}</span>
                          </div>
                          <p className="cf-muted mt-0.5 truncate">{ev.action}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${statusBadgeClass(ev.status)}`}>
                            {ev.status}
                          </span>
                          <span className="cf-muted text-[11px]">{formatRelativeTime(ev.created_at)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* ================= LIVE ACTIVITY TAB ================= */}
        {activeSubTab === 'activity' && (
          <motion.div
            key="activity"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="cf-card rounded-2xl p-5 space-y-4"
          >
            {/* Filter Bar */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {MODULE_CHIPS.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => {
                      setActivityModule(chip.id);
                      setActivityPage(1);
                    }}
                    className={`h-7 px-3 rounded-full text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                      activityModule === chip.id ? 'cf-charcoal-pill' : 'cf-control-btn'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={activityStatus}
                  onChange={(e) => {
                    setActivityStatus(e.target.value);
                    setActivityPage(1);
                  }}
                  className="cf-input h-9 px-3 rounded-lg text-xs outline-none"
                >
                  <option value="all">All Status</option>
                  <option value="success">Success</option>
                  <option value="failed">Failed</option>
                  <option value="rate_limited">Rate Limited</option>
                </select>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 cf-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={activitySearch}
                    onChange={(e) => {
                      setActivitySearch(e.target.value);
                      setActivityPage(1);
                    }}
                    placeholder="Search email or action..."
                    className="cf-input h-9 w-56 pl-8 pr-3 rounded-lg text-xs outline-none"
                  />
                </div>
              </div>
            </div>

            {activityLoading ? (
              <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin cf-muted" /></div>
            ) : activityItems.length === 0 ? (
              <p className="cf-muted text-sm italic py-10 text-center">No matching activity events found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="cf-divider-border border-b cf-muted text-[11px] font-semibold uppercase tracking-wider">
                      <th className="pb-3 pl-2">User</th>
                      <th className="pb-3">Module</th>
                      <th className="pb-3">Action</th>
                      <th className="pb-3">Provider / Credits</th>
                      <th className="pb-3">Status</th>
                      <th className="pb-3 text-right pr-2">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activityItems.map((ev) => {
                      const expanded = expandedActivityId === ev.id;
                      const meta = ev.metadata || {};
                      return (
                        <React.Fragment key={ev.id}>
                          <tr
                            onClick={() => setExpandedActivityId(expanded ? null : ev.id)}
                            className="cf-divider-border border-b hover:bg-zinc-500/[0.06] cursor-pointer transition"
                          >
                            <td className="py-3 pl-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openUserInspector(ev.user_id);
                                }}
                                className="text-left hover:underline cursor-pointer"
                              >
                                <span className="cf-title font-semibold block">{ev.user_name || 'User'}</span>
                                <span className="cf-muted text-[11px]">{ev.user_email || ev.user_id}</span>
                              </button>
                            </td>
                            <td className="py-3">
                              <span className="cf-version-badge rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase">
                                {ev.module}
                              </span>
                            </td>
                            <td className="py-3 cf-title max-w-xs truncate" title={ev.action}>{ev.action}</td>
                            <td className="py-3">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {meta.provider && (
                                  <span className="cf-version-badge rounded px-1.5 py-0.5 text-[10px] font-mono">
                                    {meta.provider}
                                  </span>
                                )}
                                {meta.creditsUsed != null && (
                                  <span className="cf-muted text-[10px] font-mono">-{meta.creditsUsed} cr</span>
                                )}
                              </div>
                            </td>
                            <td className="py-3">
                              <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${statusBadgeClass(ev.status)}`}>
                                {ev.status}
                              </span>
                            </td>
                            <td className="py-3 text-right pr-2 cf-muted whitespace-nowrap">
                              <span className="inline-flex items-center gap-1">
                                {formatRelativeTime(ev.created_at)}
                                {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                              </span>
                            </td>
                          </tr>
                          {expanded && (
                            <tr className="cf-divider-border border-b">
                              <td colSpan={6} className="p-3">
                                <pre className="cf-terminal-card cf-terminal-code rounded-xl p-4 text-[11.5px] font-mono overflow-x-auto">
                                  {JSON.stringify(meta, null, 2)}
                                </pre>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            <div className="flex items-center justify-between pt-2 text-xs cf-muted">
              <span>
                Page {activityPagination.page} of {activityPagination.totalPages} ({activityPagination.total} events)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={activityPage <= 1}
                  onClick={() => setActivityPage((p) => Math.max(1, p - 1))}
                  className="cf-control-btn h-8 px-2.5 rounded-lg flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                <button
                  type="button"
                  disabled={activityPage >= activityPagination.totalPages}
                  onClick={() => setActivityPage((p) => p + 1)}
                  className="cf-control-btn h-8 px-2.5 rounded-lg flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* ================= USERS & INSPECTOR TAB ================= */}
        {activeSubTab === 'users' && (
          <motion.div
            key="users"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="cf-card rounded-2xl p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="cf-title text-base font-semibold">Users &amp; Audit Inspector</h3>
                <p className="cf-muted text-xs">Click any user row to open their full activity, chats, CodeFlows, media, and quick controls.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={userSort}
                  onChange={(e) => {
                    setUserSort(e.target.value);
                    setUsersPage(1);
                  }}
                  className="cf-input h-9 px-3 rounded-lg text-xs outline-none"
                >
                  <option value="active">Most Recently Active</option>
                  <option value="newest">Newest Signups</option>
                </select>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 cf-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => {
                      setUserSearch(e.target.value);
                      setUsersPage(1);
                    }}
                    placeholder="Search name, email, id..."
                    className="cf-input h-9 w-56 pl-8 pr-3 rounded-lg text-xs outline-none"
                  />
                </div>
              </div>
            </div>

            {usersLoading ? (
              <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin cf-muted" /></div>
            ) : usersList.length === 0 ? (
              <p className="cf-muted text-sm italic py-10 text-center">No users found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="cf-divider-border border-b cf-muted text-[11px] font-semibold uppercase tracking-wider">
                      <th className="pb-3 pl-2">User</th>
                      <th className="pb-3">Plan</th>
                      <th className="pb-3">Credits</th>
                      <th className="pb-3">Actions</th>
                      <th className="pb-3">Flows / Chats / Blogs</th>
                      <th className="pb-3 text-right pr-2">Last Active</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usersList.map((u) => (
                      <tr
                        key={u.id}
                        onClick={() => openUserInspector(u.id)}
                        className="cf-divider-border border-b hover:bg-zinc-500/[0.06] cursor-pointer transition"
                      >
                        <td className="py-3 pl-2">
                          <div className="flex items-center gap-2.5">
                            {u.imageUrl ? (
                              <img src={u.imageUrl} alt="" className="w-8 h-8 rounded-full object-cover border border-zinc-700/30" />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-zinc-800 text-white flex items-center justify-center font-semibold">
                                {(u.name || u.email || 'U')[0].toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="cf-title font-semibold truncate">{u.name}</span>
                                {u.banned && (
                                  <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-rose-500">
                                    Banned
                                  </span>
                                )}
                              </div>
                              <p className="cf-muted text-[11px] truncate">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3">
                          <span className="cf-version-badge rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase">
                            {u.plan}
                          </span>
                        </td>
                        <td className="py-3 font-mono cf-title">
                          <span className="inline-flex items-center gap-1">
                            <Coins className="w-3 h-3 cf-muted" />
                            {u.credits}
                          </span>
                        </td>
                        <td className="py-3 font-mono cf-title">{u.totalActions}</td>
                        <td className="py-3 cf-muted font-mono">
                          {u.workflowsCount} / {u.chatsCount} / {u.blogsCount}
                        </td>
                        <td className="py-3 text-right pr-2 cf-muted whitespace-nowrap">
                          {formatRelativeTime(u.lastActiveAt || u.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 text-xs cf-muted">
              <span>
                Page {usersPagination.page} of {usersPagination.totalPages} ({usersPagination.total} users)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={usersPage <= 1}
                  onClick={() => setUsersPage((p) => Math.max(1, p - 1))}
                  className="cf-control-btn h-8 px-2.5 rounded-lg flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                <button
                  type="button"
                  disabled={usersPage >= usersPagination.totalPages}
                  onClick={() => setUsersPage((p) => p + 1)}
                  className="cf-control-btn h-8 px-2.5 rounded-lg flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* ================= AI WORKSPACES TAB ================= */}
        {activeSubTab === 'workspaces' && (
          <motion.div
            key="workspaces"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            {[
              { id: 'codeflow', label: 'AI CodeFlow Blueprints', count: overviewSummary.totalCodeflows, Icon: Workflow, desc: 'Validated 10-stage architectures persisted in NeonDB.' },
              { id: 'chat', label: 'AI Chat Messages', count: overviewSummary.totalChats, Icon: MessageSquare, desc: 'Live SSE chat exchanges saved for auditing.' },
              { id: 'resume', label: 'Resume Reviews & Builds', count: overviewSummary.totalResumes, Icon: FileText, desc: 'ATS reviews, rewrites, and PDFKit exports.' },
              { id: 'media', label: 'Images & BG Removals', count: (overviewSummary.totalImages || 0) + (overviewSummary.totalBgRemovals || 0), Icon: ImageIcon, desc: 'Generated images and chroma background removals.' },
              { id: 'blogs', label: 'Published Blogs', count: overviewSummary.totalBlogs, Icon: Newspaper, desc: 'Community blog articles moderated by admins.' },
              { id: 'payment', label: 'Payments & Credits', count: overviewSummary.totalPayments, Icon: CreditCard, desc: `₹${overviewSummary.totalRevenueInr || 0} total · ${overviewSummary.totalCreditsAdded || 0} credits added.` }
            ].map(({ id, label, count, Icon, desc }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActivityModule(id);
                  setActivityPage(1);
                  setActiveSubTab('activity');
                }}
                className="cf-card rounded-2xl p-5 text-left transition hover:-translate-y-0.5 cursor-pointer"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="cf-version-badge h-9 w-9 rounded-xl flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="cf-muted text-xs font-medium">View logs →</span>
                </div>
                <p className="cf-title text-2xl font-bold">{count}</p>
                <p className="cf-title text-sm font-semibold mt-1">{label}</p>
                <p className="cf-muted text-xs mt-1">{desc}</p>
              </button>
            ))}
          </motion.div>
        )}

        {/* ================= BLOGS MOD (PRESERVED) ================= */}
        {activeSubTab === 'blogs' && (
          <motion.div
            key="blogs-tab"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="cf-card p-6 rounded-2xl"
          >
            <h3 className="cf-title text-base font-semibold mb-4">Global Article Registry</h3>
            {blogs.length === 0 ? (
              <p className="cf-muted text-sm italic py-4">No articles exist in the registry.</p>
            ) : (
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="cf-divider-border border-b cf-muted font-semibold uppercase tracking-wider">
                      <th className="pb-3 pl-2">Title</th>
                      <th className="pb-3">Author</th>
                      <th className="pb-3">Category</th>
                      <th className="pb-3">Views</th>
                      <th className="pb-3 text-right pr-2">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {blogs.map((b) => (
                      <tr key={b.id} className="cf-divider-border border-b hover:bg-zinc-500/[0.06] transition">
                        <td
                          className="py-3.5 pl-2 font-semibold cf-title hover:underline cursor-pointer"
                          onClick={() => navigate(`/ai/blog/${b.id}`)}
                        >
                          {b.title}
                        </td>
                        <td className="py-3.5 cf-muted font-medium">{b.author_name}</td>
                        <td className="py-3.5">
                          <span className="cf-version-badge px-2 py-0.5 rounded-full text-[10px] font-medium">{b.category}</span>
                        </td>
                        <td className="py-3.5 font-mono cf-muted">{b.views_count || 0}</td>
                        <td className="py-3.5 text-right pr-2">
                          <Button
                            onClick={() => handleDeleteBlog(b.id)}
                            className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-500 cursor-pointer"
                            title="Delete post globally"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </motion.div>
        )}

        {/* ================= COMMENTS MOD (PRESERVED) ================= */}
        {activeSubTab === 'comments' && (
          <motion.div
            key="comments-tab"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="cf-card p-6 rounded-2xl"
          >
            <h3 className="cf-title text-base font-semibold mb-4">Global Comments Audit</h3>
            {comments.length === 0 ? (
              <p className="cf-muted text-sm italic py-4">No comments posted yet.</p>
            ) : (
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="cf-divider-border border-b cf-muted font-semibold uppercase tracking-wider">
                      <th className="pb-3 pl-2">Comment</th>
                      <th className="pb-3">Author</th>
                      <th className="pb-3">Blog Context</th>
                      <th className="pb-3">Date</th>
                      <th className="pb-3 text-right pr-2">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comments.map((c) => (
                      <tr key={c.id} className="cf-divider-border border-b hover:bg-zinc-500/[0.06] transition">
                        <td className="py-3.5 pl-2 cf-title max-w-[220px] truncate" title={c.content}>{c.content}</td>
                        <td className="py-3.5 cf-muted font-medium">{c.author_name}</td>
                        <td className="py-3.5 cf-muted italic max-w-[160px] truncate">{c.blog_title}</td>
                        <td className="py-3.5 cf-muted">{new Date(c.created_at).toLocaleDateString()}</td>
                        <td className="py-3.5 text-right pr-2">
                          <Button
                            onClick={() => handleDeleteComment(c.id)}
                            className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-500 cursor-pointer"
                            title="Delete comment globally"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </motion.div>
        )}

        {/* ================= CATEGORIES (PRESERVED) ================= */}
        {activeSubTab === 'categories' && (
          <motion.div
            key="categories-tab"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start"
          >
            <div className="md:col-span-5 cf-card p-5 rounded-2xl space-y-4">
              <h3 className="cf-title text-sm font-semibold cf-divider-border border-b pb-3">Create Category</h3>
              <form onSubmit={handleAddCategory} className="space-y-4">
                <div>
                  <label className="cf-muted block text-[11px] font-semibold uppercase tracking-wider mb-1.5">
                    Category Name
                  </label>
                  <input
                    type="text"
                    required
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="e.g. Cybersecurity, DevOps..."
                    className="cf-input w-full h-9 px-3 rounded-lg text-sm outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={addingCategory}
                  className="cf-charcoal-btn w-full h-9 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  {addingCategory ? 'Creating...' : 'Add Category'}
                </button>
              </form>
            </div>

            <div className="md:col-span-7 cf-card p-5 rounded-2xl space-y-4">
              <h3 className="cf-title text-sm font-semibold cf-divider-border border-b pb-3">Active Categories</h3>
              <div className="space-y-2">
                {categories.map((c) => (
                  <div
                    key={c.id}
                    className="cf-divider-border flex justify-between items-center py-2 px-3 rounded-xl border text-sm font-medium"
                  >
                    <span className="cf-title">{c.name}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(c.id)}
                      className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-500 cursor-pointer"
                      title="Delete category"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* ================= SUBSCRIBERS (PRESERVED) ================= */}
        {activeSubTab === 'subscribers' && (
          <motion.div
            key="subscribers-tab"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="cf-card p-6 rounded-2xl"
          >
            <h3 className="cf-title text-base font-semibold mb-4">Subscribed Readers</h3>
            {subscribers.length === 0 ? (
              <p className="cf-muted text-sm italic py-4">No subscribers registered.</p>
            ) : (
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="cf-divider-border border-b cf-muted font-semibold uppercase tracking-wider">
                      <th className="pb-3 pl-2">Subscriber Email</th>
                      <th className="pb-3">Subscribed Date</th>
                      <th className="pb-3 text-right pr-2">Active</th>
                    </tr>
                  </thead>
                  <tbody>
                    {subscribers.map((s) => (
                      <tr key={s.id} className="cf-divider-border border-b hover:bg-zinc-500/[0.06] transition">
                        <td className="py-3.5 pl-2 font-semibold cf-title">{s.email}</td>
                        <td className="py-3.5 cf-muted">{new Date(s.created_at).toLocaleDateString()}</td>
                        <td className="py-3.5 text-right pr-2">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/25 font-semibold text-[10px] uppercase">
                            Active
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Single-User Audit Dossier Slide-Over Drawer */}
      <UserInspectorDrawer
        isOpen={inspectorOpen}
        loading={inspectorLoading}
        dossier={inspectorDossier}
        onClose={() => setInspectorOpen(false)}
        getAuthConfig={getAuthConfig}
        onRefreshDossier={openUserInspector}
        onUserUpdated={() => {
          fetchCoreData(true);
          if (activeSubTab === 'users') fetchUsers();
          if (activeSubTab === 'activity') fetchActivity();
        }}
      />
    </div>
  );
};

export default AdminDashboard;
