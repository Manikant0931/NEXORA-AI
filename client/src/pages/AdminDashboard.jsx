
import Button from '../components/ui/Button';
import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Shield, BarChart2, MessageSquare, Newspaper, Users, 
  Trash2, Plus, X, Loader2, ArrowLeft, RefreshCw, Eye,
  Mail, Settings, Check, Sparkles, FolderKanban, Activity, Search, CreditCard
} from 'lucide-react';
import toast from 'react-hot-toast';
import axios from 'axios';
import { API_BASE_URL, logApiFailure } from '../config/api';

const API_BASE = `${API_BASE_URL}/api/blogs`;
const ADMIN_API_BASE = `${API_BASE_URL}/api/admin`;

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { getToken } = useAuth();

  const getAuthConfig = useCallback(async () => {
    const token = await getToken();
    if (!token) throw new Error('Authentication is required.');
    return { headers: { Authorization: `Bearer ${token}` } };
  }, [getToken]);

  // State Management
  const [activeSubTab, setActiveSubTab] = useState('overview'); // overview, blogs, comments, categories, subscribers
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ totalBlogs: 0, totalComments: 0, totalSubscribers: 0, totalViews: 0, activeUsers: 0 });
  const [blogs, setBlogs] = useState([]);
  const [comments, setComments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subscribers, setSubscribers] = useState([]);
  const [activitySummary, setActivitySummary] = useState({
    totalUsers: 0,
    activeLast7Days: 0,
    paidUsers: 0,
    totalCreations: 0,
    totalPayments: 0,
    totalRevenueInr: 0
  });
  const [allUsers, setAllUsers] = useState([]);
  const [recentCreations, setRecentCreations] = useState([]);
  const [recentPayments, setRecentPayments] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  
  // Category management input
  const [newCategoryName, setNewCategoryName] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);

  // Fetch admin dashboard details
  const fetchAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const authConfig = await getAuthConfig();
      const [blogRes, activityRes] = await Promise.all([
        axios.get(`${API_BASE}/admin/stats`, authConfig),
        axios.get(`${ADMIN_API_BASE}/users-activity`, authConfig).catch((err) => {
          logApiFailure('Admin users-activity request failed:', err);
          return null;
        })
      ]);

      if (blogRes.data.success) {
        setStats(blogRes.data.stats || {});
        setBlogs(blogRes.data.blogs || []);
        setComments(blogRes.data.comments || []);
        setCategories(blogRes.data.categories || []);
        setSubscribers(blogRes.data.subscribers || []);
      } else {
        toast.error(blogRes.data.message || 'Restricted area.');
        navigate('/ai/blogs');
        return;
      }

      if (activityRes?.data?.success) {
        setActivitySummary(activityRes.data.summary || {});
        setAllUsers(activityRes.data.users || []);
        setRecentCreations(activityRes.data.recentCreations || []);
        setRecentPayments(activityRes.data.recentPayments || []);
      }
    } catch (err) {
      logApiFailure('Admin dashboard request failed:', err);
      const status = err.response?.status;
      if (status === 401 || status === 403) {
        toast.error('Unauthorized access. Admin role required.');
        navigate('/ai/blogs');
      } else {
        toast.error(
          err.response?.data?.message || 'Admin dashboard is temporarily unavailable. Please retry.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [getAuthConfig, navigate]);

  useEffect(() => {
    fetchAdminData();
  }, [fetchAdminData]);

  // Add Category
  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;

    setAddingCategory(true);
    try {
      const response = await axios.post(
        `${API_BASE}/categories`,
        { name: newCategoryName },
        await getAuthConfig()
      );
      if (response.data.success) {
        toast.success('New category added! 📂');
        setNewCategoryName('');
        fetchAdminData();
      } else {
        toast.error(response.data.message || 'Failed to add category.');
      }
    } catch {
      toast.error('Server error creating category.');
    } finally {
      setAddingCategory(false);
    }
  };

  // Delete Category
  const handleDeleteCategory = async (catId) => {
    if (!window.confirm('Are you sure you want to delete this category? Blogs inside this category won\'t be deleted, but the category pill will be removed.')) return;
    try {
      const response = await axios.delete(`${API_BASE}/categories/${catId}`, await getAuthConfig());
      if (response.data.success) {
        toast.success('Category removed.');
        fetchAdminData();
      }
    } catch {
      toast.error('Failed to delete category.');
    }
  };

  // Delete Inappropriate Blog
  const handleDeleteBlog = async (blogId) => {
    if (!window.confirm('ADMIN ALERT: Delete this blog post globally? This action is irreversible.')) return;
    try {
      const response = await axios.delete(`${API_BASE}/${blogId}`, await getAuthConfig());
      if (response.data.success) {
        toast.success('Blog deleted globally.');
        fetchAdminData();
      }
    } catch {
      toast.error('Failed to delete blog.');
    }
  };

  // Delete Inappropriate Comment
  const handleDeleteComment = async (commentId) => {
    if (!window.confirm('ADMIN ALERT: Delete this comment globally? This will also remove any nested replies.')) return;
    try {
      const response = await axios.delete(`${API_BASE}/comments/${commentId}`, await getAuthConfig());
      if (response.data.success) {
        toast.success('Comment deleted globally.');
        fetchAdminData();
      }
    } catch {
      toast.error('Failed to delete comment.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050508] text-white flex flex-col justify-center items-center">
        <Loader2 className="w-10 h-10 animate-spin text-purple-500 mb-2" />
        <span className="text-sm font-semibold tracking-wider text-slate-400">Verifying administrator credentials...</span>
      </div>
    );
  }

  return (
    <div className="w-full relative min-h-[calc(100vh-8rem)]">
      
      {/* Admin Title */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-outfit font-black text-white flex items-center gap-2.5">
            <Shield className="w-8 h-8 text-red-500 filter drop-shadow-[0_0_10px_rgba(239,68,68,0.3)]" />
            Admin Moderation Panel
          </h1>
          <p className="text-gray-400 text-sm mt-0.5">Global audit tools, user metrics, category organizers, and content moderators.</p>
        </div>

        {/* Refresh button */}
        <Button
          onClick={fetchAdminData}
          className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 transition-all cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh Analytics
        </Button>
      </div>

      {/* Admin Tabs Toggle Bar */}
      <div className="flex overflow-x-auto gap-2 bg-neutral-900/60 p-1.5 rounded-2xl border border-white/10 mb-8 max-w-max custom-scrollbar">
        {[
          { id: 'overview', label: 'Overview', Icon: BarChart2 },
          { id: 'users', label: 'Users & Activity', Icon: Users },
          { id: 'blogs', label: 'Blogs Mod', Icon: Newspaper },
          { id: 'comments', label: 'Comments Mod', Icon: MessageSquare },
          { id: 'categories', label: 'Categories', Icon: FolderKanban },
          { id: 'subscribers', label: 'Subscribers', Icon: Mail }
        ].map((tab) => {
          const Icon = tab.Icon;
          return (
            <Button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id)}
              className={`px-4 py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeSubTab === tab.id ? 'bg-red-500 text-white shadow-md shadow-red-500/20' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </Button>
          );
        })}
      </div>

      {/* Tabs Layout render */}
      <AnimatePresence mode="wait">
        
        {/* OVERVIEW PANEL */}
        {activeSubTab === 'overview' && (
          <motion.div
            key="overview-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-8"
          >
            {/* Grid stats cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              
              {/* Total Views */}
              <div className="glass-card p-6 flex items-center gap-5 bg-neutral-950/40 border-white/10">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-500 text-white flex items-center justify-center shadow-lg shadow-blue-500/10">
                  <Eye className="w-7 h-7" />
                </div>
                <div>
                  <p className="text-gray-400 text-sm font-medium uppercase tracking-wide">Global Views</p>
                  <h2 className="text-3xl font-bold text-white mt-1">{stats.totalViews}</h2>
                </div>
              </div>

              {/* Total Blogs */}
              <div className="glass-card p-6 flex items-center gap-5 bg-neutral-950/40 border-white/10">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-500 text-white flex items-center justify-center shadow-lg shadow-purple-500/10">
                  <Newspaper className="w-7 h-7" />
                </div>
                <div>
                  <p className="text-gray-400 text-sm font-medium uppercase tracking-wide">Total Blogs</p>
                  <h2 className="text-3xl font-bold text-white mt-1">{stats.totalBlogs}</h2>
                </div>
              </div>

              {/* Total Comments */}
              <div className="glass-card p-6 flex items-center gap-5 bg-neutral-950/40 border-white/10">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-red-500 to-orange-500 text-white flex items-center justify-center shadow-lg shadow-red-500/10">
                  <MessageSquare className="w-7 h-7" />
                </div>
                <div>
                  <p className="text-gray-400 text-sm font-medium uppercase tracking-wide">Total Comments</p>
                  <h2 className="text-3xl font-bold text-white mt-1">{stats.totalComments}</h2>
                </div>
              </div>

              {/* Active Subscribers */}
              <div className="glass-card p-6 flex items-center gap-5 bg-neutral-950/40 border-white/10">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-green-500 to-teal-500 text-white flex items-center justify-center shadow-lg shadow-green-500/10">
                  <Mail className="w-7 h-7" />
                </div>
                <div>
                  <p className="text-gray-400 text-sm font-medium uppercase tracking-wide">Subscribers</p>
                  <h2 className="text-3xl font-bold text-white mt-1">{stats.totalSubscribers}</h2>
                </div>
              </div>

            </div>

            {/* Quick Details Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              
              {/* Category Quickview */}
              <div className="glass-card p-6 bg-neutral-950/40 border-white/10 text-white rounded-3xl">
                <h3 className="text-base font-bold mb-4 border-b border-white/10 pb-3 flex items-center gap-2">
                  <FolderKanban className="w-4 h-4 text-purple-400" /> Categories Overview
                </h3>
                <div className="space-y-3">
                  {categories.map((c) => {
                    const count = blogs.filter(b => b.category === c.name).length;
                    return (
                      <div key={c.id} className="flex justify-between items-center text-xs font-semibold py-1 border-b border-white/5">
                        <span className="text-slate-300">{c.name}</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-400">{count} posts</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Admin info warning */}
              <div className="glass-card p-6 bg-red-950/10 border-red-500/20 text-white rounded-3xl flex flex-col justify-center">
                <Shield className="w-12 h-12 text-red-500 mb-4 animate-pulse" />
                <h3 className="text-lg font-bold text-red-400">Responsible Moderation</h3>
                <p className="text-slate-400 text-xs mt-2 leading-relaxed">
                  As an administrator, you have access to modify global categories and delete any user's blog posts or comments. Deleting entries will permanently wipe related likes, comments, and replies from the database. Please execute moderation tasks with caution.
                </p>
              </div>

            </div>
          </motion.div>
        )}

        {/* BLOG MODERATION */}
        {activeSubTab === 'blogs' && (
          <motion.div
            key="blogs-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="glass-card p-6 bg-neutral-950/40 border-white/10 rounded-3xl"
          >
            <h3 className="text-lg font-bold text-white mb-6">Global Article Registry</h3>
            
            {blogs.length === 0 ? (
              <p className="text-sm text-slate-500 italic py-4">No articles exist in the registry.</p>
            ) : (
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-500 text-xs font-semibold uppercase tracking-wider">
                      <th className="pb-3 pl-4">Title</th>
                      <th className="pb-3">Author</th>
                      <th className="pb-3">Category</th>
                      <th className="pb-3">Views</th>
                      <th className="pb-3 text-right pr-4">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {blogs.map((b) => (
                      <tr key={b.id} className="border-b border-white/5 hover:bg-white/5 transition-colors text-xs">
                        
                        {/* Title and path link */}
                        <td className="py-4 pl-4 font-bold text-white hover:text-purple-400 cursor-pointer" onClick={() => navigate(`/ai/blog/${b.id}`)}>
                          {b.title}
                        </td>
                        
                        {/* Author */}
                        <td className="py-4 text-slate-300 font-semibold">{b.author_name}</td>
                        
                        {/* Category */}
                        <td className="py-4"><span className="px-2 py-0.5 rounded bg-white/5 border border-white/5 text-slate-400">{b.category}</span></td>
                        
                        {/* Views */}
                        <td className="py-4 font-bold text-slate-400">{b.views_count || 0}</td>
                        
                        {/* Action */}
                        <td className="py-4 text-right pr-4">
                          <Button
                            onClick={() => handleDeleteBlog(b.id)}
                            className="p-1.5 rounded-lg hover:bg-red-500/20 text-red-500 hover:text-red-400 cursor-pointer"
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

        {/* COMMENTS MODERATION */}
        {activeSubTab === 'comments' && (
          <motion.div
            key="comments-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="glass-card p-6 bg-neutral-950/40 border-white/10 rounded-3xl"
          >
            <h3 className="text-lg font-bold text-white mb-6">Global Comments Audit</h3>
            
            {comments.length === 0 ? (
              <p className="text-sm text-slate-500 italic py-4">No comments posted yet.</p>
            ) : (
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-500 font-semibold uppercase tracking-wider">
                      <th className="pb-3 pl-4">Comment</th>
                      <th className="pb-3">Author</th>
                      <th className="pb-3">Blog Context</th>
                      <th className="pb-3">Date</th>
                      <th className="pb-3 text-right pr-4">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comments.map((c) => (
                      <tr key={c.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                        
                        {/* Comment Content */}
                        <td className="py-4 pl-4 text-slate-300 max-w-[200px] truncate" title={c.content}>
                          {c.content}
                        </td>
                        
                        {/* Author */}
                        <td className="py-4 text-slate-400 font-bold">{c.author_name}</td>
                        
                        {/* Context Blog */}
                        <td className="py-4 text-slate-400 italic line-clamp-1 max-w-[150px]">{c.blog_title}</td>
                        
                        {/* Date */}
                        <td className="py-4 text-slate-500">{new Date(c.created_at).toLocaleDateString()}</td>
                        
                        {/* Action */}
                        <td className="py-4 text-right pr-4">
                          <Button
                            onClick={() => handleDeleteComment(c.id)}
                            className="p-1.5 rounded-lg hover:bg-red-500/20 text-red-500 hover:text-red-400 cursor-pointer"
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

        {/* CATEGORY MANAGER */}
        {activeSubTab === 'categories' && (
          <motion.div
            key="categories-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start"
          >
            
            {/* Create Category (col-span-5) */}
            <div className="md:col-span-5 glass-card p-6 bg-neutral-950/40 border-white/10 rounded-3xl space-y-4">
              <h3 className="text-base font-bold text-white border-b border-white/10 pb-3">Create Category</h3>
              
              <form onSubmit={handleAddCategory} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Category Name</label>
                  <input
                    type="text"
                    required
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="e.g. Cybersecurity, Devops..."
                    className="w-full px-4 py-3 outline-none border border-white/10 rounded-xl bg-black text-sm text-white focus:border-red-500/50"
                  />
                </div>
                
                <Button
                  type="submit"
                  disabled={addingCategory}
                  className="w-full py-3 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl shadow transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  {addingCategory ? 'Creating...' : 'Add Category'}
                </Button>
              </form>
            </div>

            {/* List categories (col-span-7) */}
            <div className="md:col-span-7 glass-card p-6 bg-neutral-950/40 border-white/10 rounded-3xl space-y-4">
              <h3 className="text-base font-bold text-white border-b border-white/10 pb-3">Active Categories</h3>
              
              <div className="space-y-3">
                {categories.map((c) => (
                  <div key={c.id} className="flex justify-between items-center py-2 px-3 rounded-xl bg-black/30 border border-white/5 text-sm font-semibold">
                    <span className="text-slate-300">{c.name}</span>
                    <Button
                      onClick={() => handleDeleteCategory(c.id)}
                      className="p-1.5 rounded-lg hover:bg-red-500/20 text-red-500 hover:text-red-400 cursor-pointer"
                      title="Delete category"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

          </motion.div>
        )}

        {/* NEWSLETTER SUBSCRIBERS */}
        {activeSubTab === 'users' && (
          <motion.div
            key="users-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-8"
          >
            {/* User KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="glass-card p-5 flex items-center gap-4 bg-neutral-950/40 border-white/10">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-500 text-white flex items-center justify-center">
                  <Users className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-gray-400 text-xs font-medium uppercase tracking-wide">Total Users</p>
                  <h2 className="text-2xl font-bold text-white mt-0.5">{activitySummary.totalUsers || 0}</h2>
                </div>
              </div>
              <div className="glass-card p-5 flex items-center gap-4 bg-neutral-950/40 border-white/10">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white flex items-center justify-center">
                  <Activity className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-gray-400 text-xs font-medium uppercase tracking-wide">Active (7 Days)</p>
                  <h2 className="text-2xl font-bold text-white mt-0.5">{activitySummary.activeLast7Days || 0}</h2>
                </div>
              </div>
              <div className="glass-card p-5 flex items-center gap-4 bg-neutral-950/40 border-white/10">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center">
                  <CreditCard className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-gray-400 text-xs font-medium uppercase tracking-wide">Paid Users</p>
                  <h2 className="text-2xl font-bold text-white mt-0.5">{activitySummary.paidUsers || 0}</h2>
                </div>
              </div>
              <div className="glass-card p-5 flex items-center gap-4 bg-neutral-950/40 border-white/10">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-pink-500 to-rose-500 text-white flex items-center justify-center">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-gray-400 text-xs font-medium uppercase tracking-wide">AI Creations</p>
                  <h2 className="text-2xl font-bold text-white mt-0.5">{activitySummary.totalCreations || 0}</h2>
                </div>
              </div>
            </div>

            {/* Signed-Up Users Table */}
            <div className="glass-card p-6 bg-neutral-950/40 border-white/10 rounded-3xl space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-white">Signed-Up Users</h3>
                  <p className="text-xs text-slate-400">Owner-only view of accounts, plans, usage, and last sign-in.</p>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Filter by name or email..."
                    className="w-full pl-8 pr-3 py-2 bg-black/50 border border-white/10 rounded-xl text-xs text-white placeholder-slate-500 outline-none focus:border-red-500/40"
                  />
                </div>
              </div>

              {allUsers.length === 0 ? (
                <p className="text-sm text-slate-500 italic py-4">No users loaded yet.</p>
              ) : (
                <div className="overflow-x-auto w-full">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-slate-500 font-semibold uppercase tracking-wider">
                        <th className="pb-3 pl-3">User</th>
                        <th className="pb-3">Role</th>
                        <th className="pb-3">Plan</th>
                        <th className="pb-3">Free Usage</th>
                        <th className="pb-3">Creations / Blogs</th>
                        <th className="pb-3">Last Sign-In</th>
                        <th className="pb-3 text-right pr-3">Joined</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allUsers
                        .filter((u) => {
                          const q = userSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            (u.name || '').toLowerCase().includes(q) ||
                            (u.email || '').toLowerCase().includes(q)
                          );
                        })
                        .map((u) => (
                          <tr key={u.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                            <td className="py-3.5 pl-3">
                              <div className="flex items-center gap-2.5">
                                {u.imageUrl ? (
                                  <img src={u.imageUrl} alt="" className="w-8 h-8 rounded-full object-cover border border-white/10" />
                                ) : (
                                  <div className="w-8 h-8 rounded-full bg-purple-500/20 text-purple-300 flex items-center justify-center font-bold">
                                    {(u.name || u.email || 'U')[0].toUpperCase()}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="font-bold text-white truncate">{u.name}</p>
                                  <p className="text-[11px] text-slate-400 truncate">{u.email}</p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                u.isOwner || u.role === 'admin'
                                  ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                                  : 'bg-white/5 text-slate-300 border border-white/10'
                              }`}>
                                {u.isOwner ? 'Owner' : u.role}
                              </span>
                            </td>
                            <td className="py-3.5">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                                u.plan !== 'starter'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-white/5 text-slate-400'
                              }`}>
                                {u.plan}
                              </span>
                            </td>
                            <td className="py-3.5 text-slate-200 font-mono">{u.freeUsage} / 10</td>
                            <td className="py-3.5 text-slate-300">{u.creationsCount} / {u.blogsCount}</td>
                            <td className="py-3.5 text-slate-400">
                              {u.lastSignInAt ? new Date(u.lastSignInAt).toLocaleString('en-IN') : '—'}
                            </td>
                            <td className="py-3.5 text-right pr-3 text-slate-400">
                              {u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN') : '—'}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Recent Activity Feed */}
            <div className="glass-card p-6 bg-neutral-950/40 border-white/10 rounded-3xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Activity className="w-5 h-5 text-emerald-400" /> Recent User Activity
                </h3>
                <span className="text-xs text-slate-500">Latest 50 saved creations</span>
              </div>
              {recentCreations.length === 0 ? (
                <p className="text-sm text-slate-500 italic py-4">No creations logged yet.</p>
              ) : (
                <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                  {recentCreations.map((item) => (
                    <div key={item.id} className="p-3.5 rounded-xl bg-black/30 border border-white/5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 text-[10px] font-bold uppercase tracking-wider">
                            {item.type}
                          </span>
                          <span className="font-semibold text-white">{item.userName}</span>
                          <span className="text-slate-500">({item.userEmail})</span>
                        </div>
                        <p className="text-slate-300 line-clamp-2">{item.prompt}</p>
                      </div>
                      <span className="text-[11px] text-slate-500 shrink-0">
                        {item.createdAt ? new Date(item.createdAt).toLocaleString('en-IN') : '—'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Payments */}
            {recentPayments.length > 0 && (
              <div className="glass-card p-6 bg-neutral-950/40 border-white/10 rounded-3xl space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <CreditCard className="w-5 h-5 text-amber-400" /> Recent Payments
                  </h3>
                  <span className="text-xs font-semibold text-emerald-400">Total: ₹{activitySummary.totalRevenueInr || 0}</span>
                </div>
                <div className="overflow-x-auto w-full">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-slate-500 font-semibold uppercase tracking-wider">
                        <th className="pb-3 pl-3">User</th>
                        <th className="pb-3">Plan</th>
                        <th className="pb-3">Amount</th>
                        <th className="pb-3">Valid Until</th>
                        <th className="pb-3 text-right pr-3">Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentPayments.map((p) => (
                        <tr key={p.id} className="border-b border-white/5 hover:bg-white/5">
                          <td className="py-3 pl-3">
                            <p className="font-semibold text-white">{p.userName}</p>
                            <p className="text-[11px] text-slate-400">{p.userEmail}</p>
                          </td>
                          <td className="py-3 uppercase text-purple-300 font-semibold">{p.planId}</td>
                          <td className="py-3 text-emerald-400 font-bold">₹{p.amountInr}</td>
                          <td className="py-3 text-slate-400">{p.expiresAt ? new Date(p.expiresAt).toLocaleDateString('en-IN') : '—'}</td>
                          <td className="py-3 text-right pr-3 text-slate-400">{p.createdAt ? new Date(p.createdAt).toLocaleString('en-IN') : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* NEWSLETTER SUBSCRIBERS */}
        {activeSubTab === 'subscribers' && (
          <motion.div
            key="subscribers-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="glass-card p-6 bg-neutral-950/40 border-white/10 rounded-3xl"
          >
            <h3 className="text-lg font-bold text-white mb-6">Subscribed Readers</h3>
            
            {subscribers.length === 0 ? (
              <p className="text-sm text-slate-500 italic py-4">No subscribers registered.</p>
            ) : (
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-500 font-semibold uppercase tracking-wider">
                      <th className="pb-3 pl-4">Subscriber Email</th>
                      <th className="pb-3">Subscribed Date</th>
                      <th className="pb-3 text-right pr-4">Active</th>
                    </tr>
                  </thead>
                  <tbody>
                    {subscribers.map((s) => (
                      <tr key={s.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                        <td className="py-4 pl-4 font-bold text-white">{s.email}</td>
                        <td className="py-4 text-slate-400">{new Date(s.created_at).toLocaleDateString()}</td>
                        <td className="py-4 text-right pr-4">
                          <span className="px-2.5 py-0.5 rounded-full bg-green-500/20 text-green-400 font-semibold text-[10px] uppercase tracking-wider">Active</span>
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

    </div>
  );
};

export default AdminDashboard;
