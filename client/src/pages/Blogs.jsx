
import Button from '../components/ui/Button';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser, useClerk, useAuth } from '@clerk/clerk-react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Search, Heart, MessageSquare, Bookmark, Share2, Clock, 
  Calendar, ArrowRight, PenLine, Filter, ChevronDown, 
  Newspaper, Check, Loader2, ArrowUpRight, Edit3, Eye, Trash2
} from 'lucide-react';
import toast from 'react-hot-toast';
import axios from 'axios';
import { API_BASE_URL, logApiFailure } from '../config/api';

const API_BASE = `${API_BASE_URL}/api/blogs`;

const CategoriesList = [
  'All',
  'Technology',
  'Health',
  'Insurance',
  'Lifestyle',
  'Travel',
  'Food',
  'AI & Machine Learning',
  'Web Development',
  'Design & UX',
  'Finance',
  'Startup',
  'Cyber Security',
  'Education',
  'Photography',
  'Sports',
  'Entertainment'
];

const stripHtml = (value = '') =>
  String(value)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const getBlogExcerpt = (blog) => {
  const titleNorm = String(blog?.title || '').trim().toLowerCase();
  const cleanDesc = stripHtml(blog?.description || '');
  if (cleanDesc && cleanDesc.toLowerCase() !== titleNorm) {
    return cleanDesc;
  }
  const cleanContent = stripHtml(blog?.content || '');
  if (cleanContent && cleanContent.toLowerCase() !== titleNorm) {
    return cleanContent;
  }
  return '';
};

const getAuthorInitials = (name = '') =>
  String(name || 'N')
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'N';

const isUsableImageUrl = (url) => {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  return /^(https?:\/\/|data:image\/|\/)/i.test(trimmed);
};

const BlogCover = ({ blog, readingTime, isBookmarked, bookmarkBusy, onBookmark, canDelete, deleteBusy, onDelete, onOpen }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = isUsableImageUrl(blog.thumbnail) && !imgFailed;

  return (
    <div
      className="relative aspect-[16/10] w-full overflow-hidden border-b border-zinc-200/80 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 cursor-pointer"
      onClick={onOpen}
    >
      {showImage ? (
        <>
          <img
            src={blog.thumbnail}
            alt={blog.title}
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            loading="lazy"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/15" />
        </>
      ) : (
        <div className="relative flex h-full w-full flex-col justify-end overflow-hidden bg-gradient-to-br from-zinc-100 via-white to-zinc-200/80 p-5 dark:from-zinc-900 dark:via-zinc-950 dark:to-zinc-900">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-45 dark:opacity-25"
            style={{
              backgroundImage: 'radial-gradient(circle, rgba(113,113,122,0.32) 1px, transparent 1px)',
              backgroundSize: '18px 18px'
            }}
          />
          <div className="relative z-10 space-y-1">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
              {blog.category || 'Article'}
            </p>
            <p className="line-clamp-2 font-outfit text-lg font-semibold leading-snug tracking-tight text-zinc-800 dark:text-zinc-100">
              {blog.title}
            </p>
          </div>
        </div>
      )}

      {/* Top Overlay: Reading Time + Bookmark + Delete */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex items-center justify-between gap-2">
        <span className="blog-reading-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-medium backdrop-blur-sm">
          <Clock className="h-3 w-3 shrink-0" />
          {readingTime}
        </span>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={onBookmark}
            disabled={bookmarkBusy}
            aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark article'}
            title={isBookmarked ? 'Remove bookmark' : 'Bookmark article'}
            className={`blog-cover-action grid h-8 w-8 place-items-center rounded-full backdrop-blur-sm transition cursor-pointer disabled:opacity-50 ${
              isBookmarked ? 'blog-cover-action-active' : ''
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" fill={isBookmarked ? 'currentColor' : 'none'} />
          </button>

          {canDelete && (
            <button
              type="button"
              onClick={onDelete}
              disabled={deleteBusy}
              aria-label={`Delete ${blog.title}`}
              title="Delete post"
              className="blog-cover-action blog-cover-delete grid h-8 w-8 place-items-center rounded-full backdrop-blur-sm transition cursor-pointer disabled:opacity-50"
            >
              {deleteBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

const AuthorAvatar = ({ src, name }) => {
  const [failed, setFailed] = useState(false);
  if (!isUsableImageUrl(src) || failed) {
    return (
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-zinc-200 bg-zinc-100 text-[10px] font-semibold text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
        {getAuthorInitials(name)}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={name || 'Author'}
      onError={() => setFailed(true)}
      className="h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-zinc-200 dark:ring-zinc-700"
    />
  );
};

const Blogs = () => {
  const navigate = useNavigate();
  const { user } = useUser();
  const { openSignIn } = useClerk();
  const { getToken } = useAuth();

  const getAuthConfig = async () => {
    const token = await getToken();
    if (!token) throw new Error('Authentication is required.');
    return { headers: { Authorization: `Bearer ${token}` } };
  };

  // State Management
  const [blogs, setBlogs] = useState([]);
  const categories = CategoriesList;
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedTag, setSelectedTag] = useState(null);
  const [sort, setSort] = useState('Latest');
  
  // Infinite Scroll State
  const [visibleBlogsCount, setVisibleBlogsCount] = useState(6);
  const [loadingMore, setLoadingMore] = useState(false);
  const [likesInProgress, setLikesInProgress] = useState({});
  const [bookmarksInProgress, setBookmarksInProgress] = useState({});
  const [deletingBlogId, setDeletingBlogId] = useState(null);
  const isAdmin = user?.publicMetadata?.role === 'admin';
  
  // Local state cache for likes and bookmarks to update UI instantly
  const [userLikes, setUserLikes] = useState({});
  const [userBookmarks, setUserBookmarks] = useState({});

  const loadMoreRef = useRef(null);
  const currentSearchRef = useRef(search);
  const currentFiltersRef = useRef({ category: selectedCategory, tag: selectedTag, sort });

  useEffect(() => {
    currentSearchRef.current = search;
  }, [search]);

  useEffect(() => {
    currentFiltersRef.current = { category: selectedCategory, tag: selectedTag, sort };
  }, [selectedCategory, selectedTag, sort]);

  // Fetch blogs (sends optional auth token so server flags can_delete for owners/admins)
  const fetchBlogs = useCallback(async ({ category, tag, sort, search: searchTerm }) => {
    setLoading(true);
    try {
      let url = `${API_BASE}?sort=${sort}`;
      if (category && category !== 'All') {
        url += `&category=${encodeURIComponent(category)}`;
      }
      if (searchTerm) {
        url += `&search=${encodeURIComponent(searchTerm)}`;
      }
      if (tag) {
        url += `&tag=${encodeURIComponent(tag)}`;
      }

      const token = user ? await getToken().catch(() => null) : null;
      const config = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
      const response = await axios.get(url, config);
      if (response.data.success) {
        setBlogs(response.data.blogs || []);
        if (response.data.tags) {
          setTags(response.data.tags);
        }
      }
    } catch (error) {
      logApiFailure('Blog list request failed:', error);
      toast.error('Failed to load blogs. Make sure server is running.');
    } finally {
      setLoading(false);
    }
  }, [getToken, user]);

  useEffect(() => {
    fetchBlogs({
      category: selectedCategory,
      tag: selectedTag,
      sort,
      search: currentSearchRef.current
    });
    setVisibleBlogsCount(6); // reset page count
  }, [selectedCategory, selectedTag, sort, fetchBlogs]);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchBlogs({ ...currentFiltersRef.current, search });
    }, 400);
    return () => clearTimeout(timer);
  }, [search, fetchBlogs]);

  // Infinite Scroll Trigger
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && visibleBlogsCount < blogs.length) {
          setLoadingMore(true);
          setTimeout(() => {
            setVisibleBlogsCount((prev) => Math.min(prev + 6, blogs.length));
            setLoadingMore(false);
          }, 800);
        }
      },
      { threshold: 0.1 }
    );

    const loadMoreElement = loadMoreRef.current;
    if (loadMoreElement) {
      observer.observe(loadMoreElement);
    }

    return () => {
      if (loadMoreElement) {
        observer.unobserve(loadMoreElement);
      }
    };
  }, [blogs.length, visibleBlogsCount]);

  // Handle Like Interaction
  const handleLike = async (blogId, e) => {
    e.stopPropagation();
    if (!user) {
      toast.error('Please log in to like blog posts!');
      openSignIn({ signUpUrl: '/sign-up' });
      return;
    }

    if (likesInProgress[blogId]) return;

    setLikesInProgress(prev => ({ ...prev, [blogId]: true }));
    try {
      const response = await axios.post(
        `${API_BASE}/${blogId}/like`,
        {},
        await getAuthConfig()
      );
      if (response.data.success) {
        setBlogs(prev => prev.map(b => {
          if (b.id === blogId) {
            return {
              ...b,
              likes_count: response.data.likes_count
            };
          }
          return b;
        }));
        setUserLikes(prev => ({ ...prev, [blogId]: response.data.liked }));
        toast.success(response.data.liked ? 'Added to Liked posts! ❤️' : 'Like removed');
      }
    } catch (err) {
      logApiFailure('Blog like request failed:', err);
      toast.error('Failed to update like status');
    } finally {
      setLikesInProgress(prev => ({ ...prev, [blogId]: false }));
    }
  };

  // Handle Bookmark
  const handleBookmark = async (blogId, e) => {
    e.stopPropagation();
    if (!user) {
      toast.error('Please log in to bookmark articles!');
      openSignIn({ signUpUrl: '/sign-up' });
      return;
    }

    if (bookmarksInProgress[blogId]) return;

    setBookmarksInProgress(prev => ({ ...prev, [blogId]: true }));
    try {
      const response = await axios.post(
        `${API_BASE}/${blogId}/bookmark`,
        {},
        await getAuthConfig()
      );
      if (response.data.success) {
        setUserBookmarks(prev => ({ ...prev, [blogId]: response.data.bookmarked }));
        toast.success(response.data.bookmarked ? 'Saved to Bookmarks! 🔖' : 'Bookmark removed');
      }
    } catch (err) {
      logApiFailure('Blog bookmark request failed:', err);
      toast.error('Failed to update bookmark status');
    } finally {
      setBookmarksInProgress(prev => ({ ...prev, [blogId]: false }));
    }
  };

  // Handle Share
  const handleShare = (blogId, title, e) => {
    e.stopPropagation();
    const blogUrl = `${window.location.origin}/ai/blog/${blogId}`;
    navigator.clipboard.writeText(blogUrl);
    toast.success('Link copied to clipboard! 🔗');
  };

  // Handle Delete (owner or admin only; enforced on server too)
  const handleDeleteBlog = async (blogId, e) => {
    e.stopPropagation();
    if (!user || deletingBlogId === blogId) return;
    if (!window.confirm('Delete this blog post? This action cannot be undone.')) return;

    setDeletingBlogId(blogId);
    try {
      const response = await axios.delete(`${API_BASE}/${blogId}`, await getAuthConfig());
      if (response.data?.success) {
        setBlogs((prev) => prev.filter((b) => b.id !== blogId));
        toast.success('Blog post deleted.');
      } else {
        toast.error(response.data?.message || 'Failed to delete blog post.');
      }
    } catch (err) {
      logApiFailure('Blog delete request failed:', err);
      toast.error(err.response?.data?.message || 'Failed to delete blog post.');
    } finally {
      setDeletingBlogId(null);
    }
  };

  // Estimate reading time
  const calculateReadingTime = (content) => {
    if (!content) return '3 min read';
    const words = content.replace(/<[^>]*>/g, '').split(/\s+/).length;
    const minutes = Math.max(1, Math.ceil(words / 200));
    return `${minutes} min read`;
  };

  return (
    <div className="w-full relative text-white bg-transparent">
      
      {/* 🚀 Welcome Landing Section */}
      <motion.section 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="blogs-welcome-hero relative overflow-hidden p-6 md:p-10 rounded-3xl bg-gradient-to-br from-indigo-950/20 via-[#050508]/40 to-purple-950/20 border border-white/10 flex flex-col lg:flex-row items-center gap-8 mb-12 shadow-[0_12px_40px_rgba(0,0,0,0.15)]"
      >
        {/* Glow Orb inside card */}
        <div className="absolute -top-12 -left-12 w-64 h-64 bg-purple-600/10 rounded-full blur-[60px] pointer-events-none"></div>
        <div className="absolute -bottom-12 -right-12 w-64 h-64 bg-pink-500/10 rounded-full blur-[60px] pointer-events-none"></div>
 
        {/* Left Side Content */}
        <div className="flex-1 space-y-5 text-center lg:text-left relative z-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-purple-500/30 bg-purple-500/10 text-purple-400 font-bold text-[10px] tracking-wider uppercase mb-1 shadow-[0_0_15px_rgba(168,85,247,0.15)]">
            Nexora AI Publishing
          </div>
          
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-outfit font-black tracking-tight leading-tight text-transparent bg-clip-text bg-gradient-to-r from-white via-purple-100 to-pink-300">
            Welcome to Nexora AI Blogging
          </h2>
          
          <p className="text-sm md:text-base text-slate-400 max-w-xl mx-auto lg:mx-0 leading-relaxed font-medium">
            Create, share, and explore powerful AI-generated blogs. Write rich tutorials manually, or let Gemini build draft layouts complete with thumbnail interpretation.
          </p>
 
          <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 pt-2">
            <Button
              as={motion.button}
              variant="primary"
              whileHover={{ scale: 1.03, boxShadow: '0 0 20px rgba(168, 85, 247, 0.4)' }}
              whileTap={{ scale: 0.97 }}
              onClick={() => navigate("/ai/create-blog/editor")}
              className="flex items-center gap-2 bg-gradient-to-r from-purple-600 to-pink-500 text-white font-semibold px-6 py-3 rounded-xl text-sm cursor-pointer shadow border border-white/10 group transition-all"
            >
              Get Started 
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Button>
 
            <Button
              as={motion.button}
              variant="secondary"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                navigate('/ai/blogs');
                setTimeout(() => {
                  document.getElementById('feed-hub')?.scrollIntoView({ behavior: 'smooth' });
                }, 100);
              }}
              className="flex items-center gap-2 bg-white/5 hover:bg-white/10 text-white font-semibold px-6 py-3 rounded-xl text-sm cursor-pointer border border-white/10 transition-all"
            >
              Explore Blogs
            </Button>
          </div>
        </div>

        {/* Right Side Illustration */}
        <div className="flex-1 w-full max-w-xs md:max-w-none flex justify-center items-center relative z-10">
          <svg className="w-full h-auto max-w-[280px] filter drop-shadow-[0_8px_20px_rgba(168,85,247,0.1)]" viewBox="0 0 500 500" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="250" cy="250" r="160" stroke="#a855f7" strokeWidth="0.5" strokeDasharray="5 5" opacity="0.3" />
            <circle cx="250" cy="250" r="120" stroke="#ec4899" strokeWidth="1" strokeDasharray="10 5" opacity="0.4" />
            
            <defs>
              <radialGradient id="illustrationGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ec4899" stopOpacity="0.6" />
                <stop offset="70%" stopColor="#8b5cf6" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#050508" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="250" cy="250" r="100" fill="url(#illustrationGlow)" />

            {/* Simulated browser card mockup */}
            <rect x="175" y="190" width="150" height="120" rx="16" fill="rgba(255, 255, 255, 0.03)" stroke="rgba(255, 255, 255, 0.15)" strokeWidth="1.5" backdrop-filter="blur(8px)" />
            <circle cx="195" cy="205" r="4" fill="#ef4444" />
            <circle cx="205" cy="205" r="4" fill="#eab308" />
            <circle cx="215" cy="205" r="4" fill="#22c55e" />

            <rect x="195" y="222" width="110" height="8" rx="4" fill="#a855f7" opacity="0.8" />
            <rect x="195" y="240" width="80" height="5" rx="2" fill="#cbd5e1" opacity="0.6" />
            <rect x="195" y="252" width="95" height="5" rx="2" fill="#cbd5e1" opacity="0.6" />
            <rect x="195" y="264" width="50" height="5" rx="2" fill="#ec4899" opacity="0.7" />

            {/* Node Dots */}
            <circle cx="250" cy="90" r="6" fill="#a855f7" />
            <circle cx="350" cy="180" r="4" fill="#ec4899" />
            <circle cx="150" cy="320" r="5" fill="#6366f1" />
            <circle cx="250" cy="410" r="7" fill="#14b8a6" />
          </svg>
        </div>
      </motion.section>

      {/* 🧭 FEED HUB */}
      <section id="feed-hub" className="space-y-8">
        
        {/* Controls Header */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-white/5 pb-6">
          <div>
            <h3 className="text-2xl font-outfit font-black tracking-tight flex items-center gap-2">
              Explore Articles
            </h3>
            <p className="text-slate-400 text-xs mt-0.5">Filter category items, query topics, and read nested community discussions.</p>
          </div>
          
          {/* Search, Filter, Sort Row */}
          <div className="flex flex-col sm:flex-row gap-3 items-center w-full xl:w-auto">
            {/* Live Search Bar */}
            <div className="relative flex-1 sm:flex-initial w-full sm:w-80 border border-white/10 rounded-xl flex items-center px-3.5 bg-black/40 shadow-inner focus-within:border-purple-500/50">
              <Search className="w-4 h-4 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search blogs..."
                className="w-full outline-none border-none py-2.5 px-2.5 text-xs bg-transparent placeholder-slate-500 text-slate-200"
              />
            </div>
            
            {/* Sorting Select */}
            <div className="relative w-full sm:w-auto flex-shrink-0">
              <select 
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="w-full sm:w-44 appearance-none outline-none font-semibold text-xs rounded-xl pl-4 pr-10 py-3 border border-white/10 bg-black text-white cursor-pointer focus:border-purple-500/50"
              >
                <option value="Latest">Latest</option>
                <option value="Most liked">Most Liked</option>
                <option value="Trending">Trending</option>
                <option value="Most viewed">Most Viewed</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Categories checklist wrapped grid */}
        <div className="w-full">
          <div className="flex flex-wrap gap-2 py-2">
            {categories.map((cat) => (
              <Button
                key={cat}
                onClick={() => {
                  setSelectedCategory(cat);
                  setSelectedTag(null);
                }}
                className={`blog-category-chip rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                  selectedCategory === cat ? 'blog-category-chip-selected' : ''
                }`}
              >
                {cat}
              </Button>
            ))}
          </div>
        </div>

        {/* Tags cloud */}
        {tags.length > 0 && (
          <div className="cf-divider-border flex flex-wrap items-center gap-2 border-y py-3 text-xs">
            <span className="cf-muted inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider mr-1">
              <Filter className="h-3.5 w-3.5" /> Tags
            </span>
            {tags.map((tg) => (
              <button
                key={tg}
                type="button"
                onClick={() => setSelectedTag(selectedTag === tg ? null : tg)}
                className={`h-7 rounded-full px-3 text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  selectedTag === tg
                    ? 'cf-charcoal-pill'
                    : 'cf-control-btn'
                }`}
              >
                #{tg}
              </button>
            ))}
            {selectedTag && (
              <button
                type="button"
                onClick={() => setSelectedTag(null)}
                className="cf-tab-inactive h-7 rounded-full px-2.5 text-xs font-medium whitespace-nowrap transition hover:underline cursor-pointer"
              >
                Clear filter
              </button>
            )}
          </div>
        )}

        {/* FEED BLOG CARD LISTING */}
        {loading ? (
          /* SKELETON LOADER GRID */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="glass border border-white/10 rounded-2xl overflow-hidden shadow-lg h-[460px] flex flex-col p-4 space-y-4">
                <div className="w-full h-44 bg-neutral-900 animate-pulse rounded-xl"></div>
                <div className="h-5 w-24 bg-neutral-900 animate-pulse rounded-md"></div>
                <div className="h-7 w-5/6 bg-neutral-900 animate-pulse rounded-md"></div>
                <div className="h-4 w-full bg-neutral-900 animate-pulse rounded-md"></div>
                <div className="h-4 w-2/3 bg-neutral-900 animate-pulse rounded-md"></div>
                <div className="pt-4 border-t border-white/5 flex items-center justify-between mt-auto">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-neutral-900 animate-pulse"></div>
                    <div className="h-3 w-16 bg-neutral-900 animate-pulse rounded"></div>
                  </div>
                  <div className="h-4 w-12 bg-neutral-900 animate-pulse rounded-md"></div>
                </div>
              </div>
            ))}
          </div>
        ) : blogs.length === 0 ? (
          /* 🎨 MAPPED EMPTY STATE FIX */
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-16 flex flex-col items-center justify-center border border-dashed border-white/10 rounded-3xl p-8 max-w-xl mx-auto mt-8 bg-neutral-950/20"
          >
            {/* Glowing Illustration SVG */}
            <div className="relative w-20 h-20 bg-purple-500/10 rounded-full border border-purple-500/25 flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(168,85,247,0.1)] animate-pulse">
              <Newspaper className="w-10 h-10 text-purple-400" />
              <div className="absolute inset-0 bg-pink-500/5 rounded-full blur-md"></div>
            </div>
            
            <h3 className="text-xl font-bold text-white mb-2">No Blogs Found</h3>
            
            <p className="text-slate-400 text-xs max-w-xs mb-8">
              We couldn't find any articles matching your category, tag or search term. Be the first to publish a post!
            </p>
            
            <Button
              as={motion.button}
              variant="primary"
              whileHover={{ scale: 1.05, boxShadow: '0 0 20px rgba(168, 85, 247, 0.4)' }}
              whileTap={{ scale: 0.95 }}
              onClick={() => navigate("/ai/create-blog/editor")}
              className="flex items-center gap-2 bg-gradient-to-r from-purple-600 to-pink-500 text-white text-xs font-semibold px-6 py-3.5 rounded-xl cursor-pointer border border-white/10"
            >
              Write First Blog <PenLine className="w-4 h-4" />
            </Button>
          </motion.div>
        ) : (
          /* BLOGS GRID */
          <>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {blogs.slice(0, visibleBlogsCount).map((blog, index) => {
                const isLiked = userLikes[blog.id] ?? false;
                const isBookmarked = userBookmarks[blog.id] ?? false;
                const canDelete = Boolean(user && (blog.can_delete || blog.author_id === user.id || isAdmin));
                const excerpt = getBlogExcerpt(blog);
                const blogDetailPath = `/ai/blog/${blog._id || blog.id}`;

                return (
                  <motion.article
                    key={blog.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: (index % 3) * 0.05 }}
                    className="cf-card group flex h-full flex-col overflow-hidden rounded-2xl transition duration-200 hover:-translate-y-0.5 hover:border-zinc-300 dark:hover:border-zinc-700"
                  >
                    <BlogCover
                      blog={blog}
                      readingTime={calculateReadingTime(blog.content)}
                      isBookmarked={isBookmarked}
                      bookmarkBusy={Boolean(bookmarksInProgress[blog.id])}
                      onBookmark={(e) => handleBookmark(blog.id, e)}
                      canDelete={canDelete}
                      deleteBusy={deletingBlogId === blog.id}
                      onDelete={(e) => handleDeleteBlog(blog.id, e)}
                      onOpen={() => navigate(blogDetailPath)}
                    />

                    {/* Card Body */}
                    <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
                      <div className="flex-1">
                        {/* Category Pill & Date */}
                        <div className="mb-2.5 flex items-center justify-between gap-2">
                          <span className="cf-version-badge inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider truncate">
                            {blog.category || 'General'}
                          </span>
                          <span className="cf-muted inline-flex shrink-0 items-center gap-1 text-[11px] whitespace-nowrap">
                            <Calendar className="h-3 w-3" />
                            {new Date(blog.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                          </span>
                        </div>

                        {/* Title */}
                        <h4
                          onClick={() => navigate(blogDetailPath)}
                          className="cf-title cursor-pointer font-outfit text-[17px] font-semibold leading-snug tracking-tight line-clamp-2 transition-opacity group-hover:opacity-80"
                        >
                          {blog.title}
                        </h4>

                        {/* Excerpt (hidden when identical to title) */}
                        {excerpt && (
                          <p className="cf-muted mt-1.5 text-[13px] leading-relaxed line-clamp-2">
                            {excerpt}
                          </p>
                        )}
                      </div>

                      {/* Spacious Collision-Free Footer */}
                      <div className="cf-divider-border mt-auto flex items-center justify-between gap-3 border-t pt-3">
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <AuthorAvatar src={blog.author_image} name={blog.author_name} />
                          <span className="cf-title truncate text-xs font-medium">
                            {blog.author_name || 'Anonymous'}
                          </span>
                        </div>

                        <div className="flex shrink-0 items-center gap-2.5">
                          <button
                            type="button"
                            onClick={(e) => handleLike(blog.id, e)}
                            disabled={Boolean(likesInProgress[blog.id])}
                            aria-label={isLiked ? 'Unlike post' : 'Like post'}
                            className={`inline-flex items-center gap-1 text-xs font-medium transition cursor-pointer disabled:opacity-50 ${
                              isLiked ? 'text-rose-500' : 'cf-muted hover:text-zinc-900 dark:hover:text-zinc-100'
                            }`}
                          >
                            <Heart className="h-3.5 w-3.5" fill={isLiked ? 'currentColor' : 'none'} />
                            <span>{blog.likes_count || 0}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => navigate(blogDetailPath)}
                            aria-label="View comments"
                            className="cf-muted inline-flex items-center gap-1 text-xs font-medium transition hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                            <span>{blog.comments_count || 0}</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => handleShare(blog.id, blog.title, e)}
                            aria-label="Copy post link"
                            title="Copy link"
                            className="cf-muted inline-flex h-7 w-7 items-center justify-center rounded-full transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
                          >
                            <Share2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>

            {/* Load More Trigger */}
            <div ref={loadMoreRef} className="w-full py-10 flex justify-center items-center">
              {loadingMore && (
                <div className="flex items-center gap-2 text-purple-400 text-xs font-semibold">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Loading more posts...
                </div>
              )}
              {!loadingMore && visibleBlogsCount >= blogs.length && blogs.length > 0 && (
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-600">
                  Dashboard feed up to date
                </span>
              )}
            </div>
          </>
        )}
      </section>
      
    </div>
  );
};

export default Blogs;
