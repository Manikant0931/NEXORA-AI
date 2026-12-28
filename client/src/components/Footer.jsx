import React, { useState } from 'react';
import { 
  Send, 
  Sparkles, 
  ShieldAlert, 
  ChevronRight,
  RefreshCw
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import api from '../config/api';
import Brand from './Brand';

const Footer = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubscribe = async (e) => {
    e.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) return;

    setLoading(true);
    try {
      const { data } = await api.post('/api/blogs/newsletter', { email: normalizedEmail });
      if (!data.success) {
        toast.error(data.message || 'Unable to save your subscription.');
        return;
      }

      toast.success('You are on the Nexora AI updates list.');
      setEmail('');
    } catch (error) {
      console.error('Newsletter subscription failed:', error);
      toast.error(error.response?.data?.message || 'Unable to save your subscription. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <footer className="relative w-full bg-[#000000] text-gray-400 border-t border-purple-500/10 shadow-[0_-20px_50px_rgba(168,85,247,0.06)] overflow-hidden font-outfit">
      
      {/* 🌌 Cyber Grid Backdrop & Particles */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#0f0f1d_1px,transparent_1px),linear-gradient(to_bottom,#0f0f1d_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_80%,transparent_100%)] pointer-events-none -z-10"></div>
      
      {/* Ambient Pulsing Glow Orbs */}
      <div className="absolute top-0 left-1/4 w-[350px] h-[350px] bg-purple-500/10 rounded-full blur-[100px] pointer-events-none -z-10 animate-pulse"></div>
      <div className="absolute bottom-0 right-1/4 w-[350px] h-[350px] bg-cyan-500/5 rounded-full blur-[100px] pointer-events-none -z-10 animate-pulse"></div>

      <div className="max-w-7xl mx-auto px-6 md:px-12 lg:px-16 pt-20 pb-8 relative z-10">
        
        {/* Main Grid Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-12 border-b border-white/5 pb-16">
          
          {/* Logo & Branding Column */}
          <div className="lg:col-span-4 space-y-6 pl-10">
            <div className="flex items-center gap-3">
              <Brand />
              <span className="text-[9px] font-mono text-purple-400 uppercase tracking-widest">Developer workspace</span>
            </div>
            
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed font-light">
              Plan software architecture, create content, generate visuals, and manage ideas from one AI-powered workspace.
            </p>
          </div>

          {/* Quick Links Column */}
          <div className="lg:col-span-2 space-y-5">
            <h3 className="text-xs font-bold text-slate-200 uppercase tracking-widest font-mono">AI Tools Suite</h3>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              {[
                { name: "CodeFlow Planner", href: "/ai/codeflow" },
                { name: "Image Generator", href: "/ai/generate-images" },
                { name: "Background Remover", href: "/ai/remove-background" },
                { name: "Resume Reviewer", href: "/ai/review-resume" },
                { name: "Write Articles", href: "/ai/write-article" }
              ].map((link, idx) => (
                <li key={idx}>
                  <Link 
                    to={link.href}
                    className="hover:text-purple-400 hover:underline transition-colors flex items-center gap-1 group font-light"
                  >
                    {link.name}
                    <ChevronRight className="w-3 h-3 text-slate-600 group-hover:text-purple-400 transition-colors" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Developer Resources Column */}
          <div className="lg:col-span-2 space-y-5">
            <h3 className="text-xs font-bold text-slate-200 uppercase tracking-widest font-mono">Resources</h3>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              {[
                { name: "Documentation", href: "/documentation" },
                { name: "System Status", href: "/status" },
                { name: "Pricing Plans", href: "/#pricing-plans" },
                { name: "Community Forum", href: "/ai/community" },
                { name: "About Nexora AI", href: "/about" }
              ].map((link, idx) => (
                <li key={idx}>
                  {link.href.startsWith('/#') ? (
                    <a href={link.href} className="hover:text-cyan-400 transition-colors flex items-center gap-1 group font-light">
                      {link.name}
                    </a>
                  ) : (
                    <Link to={link.href} className="hover:text-cyan-400 transition-colors flex items-center gap-1 group font-light">
                      {link.name}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Newsletter Column */}
          <div className="lg:col-span-4 space-y-5">
            <h3 className="text-xs font-bold text-slate-200 uppercase tracking-widest font-mono">Neural Insider Newsletter</h3>
            <p className="text-xs sm:text-sm text-slate-400 font-light leading-relaxed">
              Join the list to hear about Nexora AI product updates.
            </p>
            
            <form onSubmit={handleSubscribe} className="space-y-3 pt-2">
              <div className="flex items-center gap-2 max-w-sm rounded-xl border border-white/10 bg-black/40 p-1.5 focus-within:border-purple-500/50 focus-within:ring-2 focus-within:ring-purple-500/10 transition-all">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-label="Email address"
                  autoComplete="email"
                  disabled={loading}
                  placeholder="name@email.com"
                  className="flex-1 min-w-0 bg-transparent text-xs px-3.5 py-2 border-none outline-none text-white focus:ring-0 placeholder-gray-500"
                  required
                />
                <button
                  type="submit"
                  disabled={loading}
                  aria-label={loading ? 'Saving subscription' : 'Join the newsletter'}
                  className="px-4 py-2 text-xs font-bold bg-gradient-to-r from-purple-600 to-pink-500 hover:from-purple-700 hover:to-pink-600 text-white rounded-lg flex items-center gap-1.5 transition duration-300 shadow-md shadow-purple-500/20 cursor-pointer"
                >
                  {loading ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <>
                      <span>Join</span>
                      <Send className="w-3 h-3" />
                    </>
                  )}
                </button>
              </div>
              <span className="text-[10px] text-slate-500 flex items-center gap-1.5 font-light">
                <ShieldAlert className="w-3 h-3 shrink-0" />
                Your email is saved for future updates.
              </span>
            </form>
          </div>

        </div>

        {/* Gradient Divider Line */}
        <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-purple-500/30 to-transparent my-8"></div>

        {/* Bottom Bar Section */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-6 text-xs text-slate-500">
          <span className="sm:pl-12">{new Date().getFullYear()} © Nexora AI. All rights reserved.</span>

          <div className="flex items-center gap-1.5 font-light">
            <Sparkles className="w-3.5 h-3.5 text-cyan-500" />
            <span>Tools for your next big idea.</span>
          </div>
        </div>

      </div>
    </footer>
  );
};

export default Footer;
