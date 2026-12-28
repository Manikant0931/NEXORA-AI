import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { 
  Sparkles, 
  UserPlus, 
  PenTool, 
  UploadCloud, 
  FileText, 
  Send, 
  Compass, 
  Heart, 
  Filter, 
  LayoutDashboard, 
  Workflow,
  Cpu,
  Layers,
  Code2,
  Server,
  Database,
  ShieldCheck
} from 'lucide-react';
import myImg from '../assets/manikant-mishra.png';

// Workflow steps configuration
const workflowSteps = [
  {
    id: 1,
    title: 'Sign In / Register',
    subtitle: 'Clerk Secure Authentication',
    desc: 'Access your secure personalized dashboard in seconds using advanced social log-ins or email credentials.',
    icon: UserPlus,
    color: 'from-purple-500 to-indigo-500'
  },
  {
    id: 2,
    title: 'Initiate Creation',
    subtitle: 'Create Blog Workspace',
    desc: 'Navigate to the creation suite with a single click and access state-of-the-art content tools.',
    icon: PenTool,
    color: 'from-pink-500 to-rose-500'
  },
  {
    id: 3,
    title: 'Provide Context',
    subtitle: 'Visuals & Topics',
    desc: 'Upload reference images for AI analysis or write custom text prompts to seed your blog ideas.',
    icon: UploadCloud,
    color: 'from-blue-500 to-cyan-500'
  },
  {
    id: 4,
    title: 'AI Generation (Optional)',
    subtitle: 'Automated Title & Body',
    desc: 'Let our advanced LLM models draft SEO-friendly titles and outline complete drafts automatically.',
    icon: Sparkles,
    color: 'from-amber-500 to-orange-500'
  },
  {
    id: 5,
    title: 'Refine in Rich Editor',
    subtitle: 'Immersive Editing Suite',
    desc: 'Polishing your blog post is simple with formatting, tables, images, and visual components.',
    icon: FileText,
    color: 'from-emerald-500 to-teal-500'
  },
  {
    id: 6,
    title: 'Publish Real-Time',
    subtitle: 'Deploy to the Cloud',
    desc: 'Instantly publish your written blog and render it live on our performant hosting architecture.',
    icon: Send,
    color: 'from-indigo-500 to-blue-500'
  },
  {
    id: 7,
    title: 'Appear in Explore',
    subtitle: 'Discover Feed',
    desc: 'Your blog is indexed immediately in our centralized feed for worldwide reading and sharing.',
    icon: Compass,
    color: 'from-fuchsia-500 to-pink-500'
  },
  {
    id: 8,
    title: 'Social Engagement',
    subtitle: 'Likes, Comments, Shares',
    desc: 'Readers can like, write comments, copy sharing links, and bookmark your post for later viewing.',
    icon: Heart,
    color: 'from-red-500 to-rose-500'
  },
  
  {
    id: 9,
    title: 'Categorize & Filter',
    subtitle: 'Taxonomy & Navigation',
    desc: 'Easily filter published blogs by custom categories (Technology, Lifestyle, Business, etc.).',
    icon: Filter,
    color: 'from-violet-500 to-purple-500'
  }
];

// Feature list configuration
const features = [
  {
    title: 'AI Workflow Planning',
    desc: 'Turn a project description into a development plan and visual architecture workflow.',
    icon: Workflow,
    glowColor: 'rgba(168, 85, 247, 0.4)'
  },
  {
    title: 'AI Article Writing',
    desc: 'Generate a draft article from a topic using the article writing tool.',
    icon: PenTool,
    glowColor: 'rgba(236, 72, 153, 0.4)'
  },
  {
    title: 'AI Image Generation',
    desc: 'Create images from a text prompt with the image generation tool.',
    icon: Sparkles,
    glowColor: 'rgba(59, 130, 246, 0.4)'
  },
  {
    title: 'Background Removal',
    desc: 'Upload an image and remove its background with the background removal tool.',
    icon: Layers,
    glowColor: 'rgba(16, 185, 129, 0.4)'
  },
  {
    title: 'Resume Review and Generation',
    desc: 'Review a resume against a job description, or create and refine resume content.',
    icon: FileText,
    glowColor: 'rgba(239, 68, 68, 0.4)'
  },
  {
    title: 'Blog Publishing and Discovery',
    desc: 'Create and browse blog posts, with categories, comments, likes, and bookmarks.',
    icon: Compass,
    glowColor: 'rgba(20, 184, 166, 0.4)'
  }
];

// Tech stack configurations
const techStack = [
  { name: 'React', desc: 'Front-end library', icon: Code2 },
  { name: 'Node.js', desc: 'JavaScript runtime', icon: Server },
  { name: 'Express.js', desc: 'Web API framework', icon: Workflow },
  { name: 'Neon PostgreSQL', desc: 'Relational database', icon: Database },
  { name: 'Tailwind CSS', desc: 'Utility-first styling', icon: Layers },
  { name: 'Framer Motion', desc: 'UI animation library', icon: Sparkles },
  { name: 'Clerk Auth', desc: 'Authentication', icon: ShieldCheck },
  { name: 'Gemini / OpenRouter', desc: 'AI model APIs', icon: Cpu }
];

const About = () => {
  return (
    <div className="about-page min-h-screen bg-[#050508] text-white relative overflow-hidden pt-28 pb-16 px-4 sm:px-6 lg:px-8">
      <Navbar />
      
      {/* 🔮 Background Futuristic Glowing Blobs */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-purple-600/10 rounded-full blur-[120px] pointer-events-none -z-10 animate-blob"></div>
      <div className="absolute top-1/3 right-1/4 w-[600px] h-[600px] bg-pink-500/10 rounded-full blur-[140px] pointer-events-none -z-10 animate-blob animation-delay-2000"></div>
      <div className="absolute bottom-1/4 left-10 w-[400px] h-[400px] bg-indigo-500/10 rounded-full blur-[100px] pointer-events-none -z-10 animate-blob animation-delay-4000"></div>

      {/* ================= SECTION 1: HERO / INTRO ================= */}
      <section className="relative z-10 max-w-5xl mx-auto text-center pt-8 pb-20">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          className="relative inline-block"
        >
          {/* Neon Glow under title */}
          <div className="absolute inset-0 bg-gradient-to-r from-purple-500 to-pink-500 blur-xl opacity-20 -z-10"></div>
          <span className="px-4 py-1.5 rounded-full border border-purple-500/30 bg-purple-950/20 text-purple-300 text-xs font-semibold uppercase tracking-widest mb-6 inline-block">
            Revolutionizing Content Creation
          </span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.1, ease: 'easeOut' }}
          className="text-5xl sm:text-6xl lg:text-7xl font-outfit font-black tracking-tight mb-8"
        >
          About{' '}
          <span className="bg-clip-text text-transparent bg-gradient-to-r from-purple-400 via-fuchsia-500 to-pink-500 drop-shadow-[0_0_30px_rgba(236,72,153,0.3)]">
            Nexora AI
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2, ease: 'easeOut' }}
          className="text-lg sm:text-xl text-slate-300 max-w-3xl mx-auto leading-relaxed font-light"
        >
          Nexora AI is a next-generation AI-powered blogging and content creation platform designed to help users create, generate, manage, and publish high-quality blogs effortlessly. Whether users want to write content manually or use advanced AI tools for automatic blog generation, Nexora AI provides a seamless and futuristic experience with smart editing, AI-powered content suggestions, image-based content generation, real-time publishing, category filtering, community engagement, and modern interactive features — all inside a beautifully crafted responsive dashboard built for creators, developers, and digital storytellers.
        </motion.p>

        {/* Floating elements */}
        <div className="absolute left-1/10 top-1/4 hidden lg:block">
          <motion.div
            animate={{ y: [0, -15, 0], rotate: [0, 5, 0] }}
            transition={{ repeat: Infinity, duration: 5, ease: 'easeInOut' }}
            className="p-3 bg-purple-950/30 border border-purple-500/20 rounded-2xl backdrop-blur-md shadow-2xl"
          >
            <Sparkles className="w-6 h-6 text-purple-400" />
          </motion.div>
        </div>
        <div className="absolute right-1/10 top-1/3 hidden lg:block">
          <motion.div
            animate={{ y: [0, 15, 0], rotate: [0, -5, 0] }}
            transition={{ repeat: Infinity, duration: 6, ease: 'easeInOut', delay: 1 }}
            className="p-3 bg-pink-950/30 border border-pink-500/20 rounded-2xl backdrop-blur-md shadow-2xl"
          >
            <Cpu className="w-6 h-6 text-pink-400" />
          </motion.div>
        </div>
      </section>

      {/* ================= SECTION 2: HOW NEXORA AI WORKS ================= */}
      <section className="relative z-10 py-16 max-w-6xl mx-auto">
        <div className="text-center mb-20">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-3xl sm:text-4xl lg:text-5xl font-outfit font-black tracking-tight mb-4"
          >
            How{' '}
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-pink-500">
              Nexora AI Works
            </span>
          </motion.h2>
          <p className="text-slate-400 max-w-2xl mx-auto text-base sm:text-lg font-light">
            Embark on a fluid, AI-driven workflow that turns raw ideas into globally accessible blogs.
          </p>
        </div>

        {/* Central Vertical Flow Timeline */}
        <div className="relative">
          {/* Center Line for desktop, Left Line for mobile */}
          <div className="absolute left-6 sm:left-1/2 top-4 bottom-4 w-1 -translate-x-1/2 bg-gradient-to-b from-purple-600 via-pink-500 to-indigo-600 rounded-full opacity-30 shadow-[0_0_15px_rgba(168,85,247,0.3)]"></div>

          <div className="space-y-12">
            {workflowSteps.map((step, idx) => {
              const StepIcon = step.icon;
              const isEven = idx % 2 === 0;

              return (
                <motion.div
                  key={step.id}
                  initial={{ opacity: 0, y: 40 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-100px' }}
                  transition={{ duration: 0.7, ease: 'easeOut' }}
                  className={`flex flex-col sm:flex-row items-stretch sm:justify-between relative ${
                    isEven ? 'sm:flex-row-reverse' : ''
                  }`}
                >
                  {/* Timeline Dot with Glow */}
                  <div className="absolute left-6 sm:left-1/2 -translate-x-1/2 top-6 w-8 h-8 rounded-full bg-[#050508] border-2 border-purple-500 shadow-[0_0_15px_rgba(168,85,247,0.6)] flex items-center justify-center z-20">
                    <div className="w-2.5 h-2.5 rounded-full bg-pink-500 animate-pulse"></div>
                  </div>

                  {/* Flow Arrow Decorator (desktop only) */}
                  <div 
                    className={`hidden sm:block absolute top-9 w-6 h-[2px] bg-gradient-to-r opacity-40 ${
                      isEven 
                        ? 'right-1/2 translate-x-[-16px] from-purple-500 to-transparent' 
                        : 'left-1/2 translate-x-[16px] from-transparent to-purple-500'
                    }`}
                  ></div>

                  {/* Step Card */}
                  <div className="w-full sm:w-[45%] pl-14 sm:pl-0">
                    <div className="relative group p-6 sm:p-8 rounded-2xl bg-neutral-900/30 border border-white/5 backdrop-blur-xl transition-all duration-300 hover:border-purple-500/40 hover:shadow-[0_0_30px_rgba(168,85,247,0.15)] overflow-hidden h-full flex flex-col justify-between">
                      {/* Gradient Backing Mesh */}
                      <div className={`absolute inset-0 bg-gradient-to-br ${step.color} opacity-0 group-hover:opacity-[0.03] transition-opacity duration-300`}></div>
                      
                      <div>
                        <div className="flex items-center justify-between mb-4">
                          <div className={`p-3 rounded-xl bg-gradient-to-br ${step.color} bg-opacity-20 text-white shadow-lg`}>
                            <StepIcon className="w-6 h-6" />
                          </div>
                          <span className="text-sm font-outfit font-black tracking-widest text-slate-500 group-hover:text-purple-400 transition-colors">
                            STEP {step.id.toString().padStart(2, '0')}
                          </span>
                        </div>

                        <h3 className="text-xl font-bold font-outfit text-white mb-1 group-hover:text-purple-300 transition-colors">
                          {step.title}
                        </h3>
                        <p className="text-xs text-purple-400/80 font-medium tracking-wide uppercase mb-3">
                          {step.subtitle}
                        </p>
                        <p className="text-sm text-slate-400 leading-relaxed font-light">
                          {step.desc}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Desktop spacer */}
                  <div className="hidden sm:block w-[45%]"></div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================= SECTION 3: FEATURES BOXES ================= */}
      <section className="relative z-10 py-16 max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-3xl sm:text-4xl lg:text-5xl font-outfit font-black tracking-tight mb-4"
          >
            Core Features of{' '}
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-pink-500">
              Nexora AI
            </span>
          </motion.h2>
          <p className="text-slate-400 max-w-2xl mx-auto text-base sm:text-lg font-light">
            A clear overview of the tools currently available in the Nexora workspace.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature, idx) => {
            const FeatureIcon = feature.icon;

            return (
              <motion.div
                key={idx}
                initial={{ opacity: 0, scale: 0.95 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true, margin: '-50px' }}
                transition={{ duration: 0.5, delay: idx * 0.05 }}
                className="relative group p-6 rounded-2xl bg-neutral-900/20 border border-white/5 backdrop-blur-md overflow-hidden transition-all duration-300 hover:-translate-y-2 hover:border-purple-500/30 flex flex-col justify-between"
                style={{
                  '--glow-color': feature.glowColor
                }}
              >
                {/* Background Hover Glow Halo */}
                <div 
                  className="absolute -right-20 -bottom-20 w-44 h-44 rounded-full bg-gradient-to-br from-purple-600 to-pink-500 opacity-0 group-hover:opacity-10 blur-2xl transition-all duration-500"
                ></div>

                <div className="relative z-10">
                  <div className="mb-6 inline-block p-3 rounded-xl bg-purple-950/40 border border-purple-500/20 group-hover:border-purple-500/50 group-hover:bg-purple-950/60 transition-all text-purple-400 shadow-md">
                    <FeatureIcon className="w-6 h-6" />
                  </div>

                  <h3 className="text-xl font-bold font-outfit text-white mb-2 group-hover:text-purple-300 transition-colors">
                    {feature.title}
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed font-light">
                    {feature.desc}
                  </p>
                </div>

                {/* Subtle bottom accent line */}
                <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-purple-500 to-pink-500 transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left"></div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* ================= SECTION 4: MEET THE CREATOR ================= */}
      <section className="relative z-10 py-16 max-w-5xl mx-auto">
        <div className="text-center mb-12">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-3xl sm:text-4xl lg:text-5xl font-outfit font-black tracking-tight"
          >
            Meet the{' '}
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-pink-500">
              Creator
            </span>
          </motion.h2>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="relative p-1 rounded-3xl bg-gradient-to-br from-purple-500/30 via-pink-500/10 to-indigo-500/30 backdrop-blur-xl shadow-2xl"
        >
          {/* Innermost Dark Container */}
          <div className="bg-[#09090e]/95 rounded-3xl p-8 sm:p-12 flex flex-col md:flex-row items-center gap-8 md:gap-12 relative overflow-hidden">
            {/* Ambient inner glow */}
            <div className="absolute -top-24 -left-24 w-48 h-48 bg-purple-500/10 rounded-full blur-2xl"></div>

            {/* Profile Avatar Frame */}
            <div className="relative shrink-0">
              {/* Spinning / Glowing Gradient Ring */}
              <div className="absolute -inset-1.5 rounded-full bg-gradient-to-r from-purple-500 via-fuchsia-500 to-pink-500 blur-sm opacity-70 animate-pulse"></div>
              
              <div className="relative w-40 h-40 sm:w-48 sm:h-48 rounded-full overflow-hidden border-2 border-white/20 shadow-xl bg-neutral-900 flex items-center justify-center">
                <img 
                  src={myImg} 
                  alt="Manikant Mishra" 
                  className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                />
              </div>
            </div>

            {/* Profile Content */}
            <div className="flex-1 text-center md:text-left space-y-6">
              <div>
                <h3 className="about-creator-name text-3xl font-black font-outfit bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-100 to-slate-300 mb-1">
                  Manikant Mishra
                </h3>
                <p className="text-sm font-semibold tracking-wider text-purple-400 uppercase font-outfit">
                  Full-Stack Developer
                </p>
              </div>

              <p className="text-slate-300 text-base leading-relaxed font-light">
                Passionate full-stack developer focused on building futuristic AI-powered web experiences with clean UI/UX and smart automation.
              </p>

              {/* Styled Quote */}
              <div className="relative pl-6 py-1.5 border-l-2 border-pink-500 text-left bg-white/[0.02] rounded-r-lg pr-4">
                <p className="text-sm text-slate-300 italic font-light">
                  "Nexora AI was built to help creators generate and share content faster with the power of AI."
                </p>
              </div>

              {/* Platform Links */}
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Explore Nexora AI</p>
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-4">
                <Link
                  to="/documentation"
                  className="about-platform-link px-5 py-2.5 rounded-xl flex items-center gap-2 text-xs font-bold"
                >
                  <FileText className="w-4 h-4" aria-hidden="true" />
                  Documentation
                </Link>
                <Link
                  to="/ai/community"
                  className="about-platform-link px-5 py-2.5 rounded-xl flex items-center gap-2 text-xs font-bold"
                >
                  <Compass className="w-4 h-4" aria-hidden="true" />
                  Community
                </Link>
                <Link
                  to="/ai"
                  className="about-platform-link px-5 py-2.5 rounded-xl flex items-center gap-2 text-xs font-bold"
                >
                  <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
                  Open workspace
                </Link>
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* ================= SECTION 5: TECH STACK ================= */}
      <section className="relative z-10 py-16 max-w-5xl mx-auto">
        <div className="text-center mb-16">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-3xl sm:text-4xl lg:text-5xl font-outfit font-black tracking-tight mb-4"
          >
            Built With{' '}
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-pink-500">
              Modern Tech
            </span>
          </motion.h2>
          <p className="text-slate-400 max-w-2xl mx-auto text-base sm:text-lg font-light">
            The frontend, backend, database, authentication, and AI integrations used by Nexora AI.
          </p>
        </div>

        {/* Tech Stack Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6">
          {techStack.map((tech, idx) => (
            <motion.div
              key={tech.name}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: idx * 0.05 }}
              whileHover={{ y: -8 }}
              className="about-tech-card relative p-5 rounded-2xl border backdrop-blur-md overflow-hidden text-center transition-all duration-300"
            >
              <div className="about-tech-icon w-11 h-11 mx-auto mb-3 rounded-xl border flex items-center justify-center">
                <tech.icon className="w-5 h-5" aria-hidden="true" />
              </div>
              <h4 className="font-bold text-base text-white font-outfit mb-0.5">{tech.name}</h4>
              <p className="text-xs text-slate-400 font-light">{tech.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default About;
