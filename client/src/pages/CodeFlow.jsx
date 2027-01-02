
import Button from '../components/ui/Button';
import SavedWorkflowsPanel from '../components/SavedWorkflowsPanel';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth, useUser } from '@clerk/clerk-react';
import { motion } from 'framer-motion';
import { 
  ArrowRight, 
  Workflow, 
  Cpu, 
  GitBranch, 
  BookOpen, 
  Layers, 
  Lightbulb,
  CloudLightning,
  Settings,
  Terminal,
  Shield,
  ThumbsUp,
  User,
  Zap,
  Layout,
  Code,
  FileText,
  LayoutGrid,
  Bot,
  Plus,
  FolderOpen,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { logApiFailure } from '../config/api';

// Feature items configuration
const featuresList = [
  {
    title: 'Visual Planning',
    desc: 'Map out your entire microservice or serverless system on an interactive drag-and-drop workflow canvas.',
    icon: Workflow,
    color: 'from-purple-500/20 to-pink-500/5',
    borderColor: 'group-hover:border-purple-500/50',
    glow: 'shadow-[0_0_30px_rgba(168,85,247,0.15)]'
  },
  {
    title: 'Smart Tech Stack',
    desc: 'AI chooses the ideal stack for your scale, listing dependencies, alternatives, and rationale automatically.',
    icon: Cpu,
    color: 'from-cyan-500/20 to-blue-500/5',
    borderColor: 'group-hover:border-cyan-500/50',
    glow: 'shadow-[0_0_30px_rgba(6,182,212,0.15)]'
  },
  {
    title: 'Git Integration',
    desc: 'Generate clear commit strategies, branching roadmaps, and boilerplate script setups automatically.',
    icon: GitBranch,
    color: 'from-pink-500/20 to-rose-500/5',
    borderColor: 'group-hover:border-pink-500/50',
    glow: 'shadow-[0_0_30px_rgba(244,63,94,0.15)]'
  },
  {
    title: 'Auto Documentation',
    desc: 'Generate complete API documentation templates, SQL tables, and configuration guidelines.',
    icon: BookOpen,
    color: 'from-amber-500/20 to-orange-500/5',
    borderColor: 'group-hover:border-amber-500/50',
    glow: 'shadow-[0_0_30px_rgba(245,158,11,0.15)]'
  },
  {
    title: 'Testing Framework',
    desc: 'Produce unit, integration, and E2E script templates (Vitest, Playwright) custom-fitted to your architecture.',
    icon: Settings,
    color: 'from-emerald-500/20 to-teal-500/5',
    borderColor: 'group-hover:border-emerald-500/50',
    glow: 'shadow-[0_0_30px_rgba(16,185,129,0.15)]'
  },
  {
    title: 'One Click Deploy',
    desc: 'Receive copy-paste production setup commands, Dockerfiles, and CI/CD pipelines for deployment.',
    icon: CloudLightning,
    color: 'from-indigo-500/20 to-blue-500/5',
    borderColor: 'group-hover:border-indigo-500/50',
    glow: 'shadow-[0_0_30px_rgba(99,102,241,0.15)]'
  }
];

// Step colors and glow configurations matching premium image style
const stepColors = [
  {
    color: '#a855f7', // purple
    badge: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
    dot: 'bg-purple-500 shadow-purple-500/50',
    glow: 'shadow-[0_0_25px_rgba(168,85,247,0.15)]',
    border: 'hover:border-purple-500/30',
  },
  {
    color: '#ec4899', // pink
    badge: 'text-pink-400 bg-pink-500/10 border-pink-500/20',
    dot: 'bg-pink-500 shadow-pink-500/50',
    glow: 'shadow-[0_0_25px_rgba(236,72,153,0.15)]',
    border: 'hover:border-pink-500/30',
  },
  {
    color: '#6366f1', // indigo/blue
    badge: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
    dot: 'bg-indigo-500 shadow-indigo-500/50',
    glow: 'shadow-[0_0_25px_rgba(99,102,241,0.15)]',
    border: 'hover:border-indigo-500/30',
  },
  {
    color: '#10b981', // emerald
    badge: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    dot: 'bg-emerald-500 shadow-emerald-500/50',
    glow: 'shadow-[0_0_25px_rgba(16,185,129,0.15)]',
    border: 'hover:border-emerald-500/30',
  },
  {
    color: '#f59e0b', // amber
    badge: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    dot: 'bg-amber-500 shadow-amber-500/50',
    glow: 'shadow-[0_0_25px_rgba(245,158,11,0.15)]',
    border: 'hover:border-amber-500/30',
  },
  {
    color: '#ef4444', // red
    badge: 'text-red-400 bg-red-500/10 border-red-500/20',
    dot: 'bg-red-500 shadow-red-500/50',
    glow: 'shadow-[0_0_25px_rgba(239,68,68,0.15)]',
    border: 'hover:border-red-500/30',
  }
];

// Timeline steps configuration with customized phases and icons matching Image 2
const timelineSteps = [
  {
    title: 'Describe Your Project',
    desc: 'Provide your app idea or system requirements in plain English in our interactive workspace.',
    icon: FileText,
    glowColor: 'rgba(168, 85, 247, 0.4)',
    phase: 'Planning'
  },
  {
    title: 'Get AI Generated Flowchart',
    desc: 'Explore a fully mapped React Flow diagram splitting your system into structured development phases.',
    icon: LayoutGrid,
    glowColor: 'rgba(236, 72, 153, 0.4)',
    phase: 'Planning'
  },
  {
    title: 'Review Tech Stack',
    desc: 'Browse architectural components, database entity recommendations, and customized alternatives.',
    icon: Cpu,
    glowColor: 'rgba(6, 182, 212, 0.4)',
    phase: 'Planning'
  },
  {
    title: 'Start Coding',
    desc: 'Copy terminal bash setups and boilerplate server files to initialize your directories in seconds.',
    icon: Code,
    glowColor: 'rgba(16, 185, 129, 0.4)',
    phase: 'Coding'
  },
  {
    title: 'Test & Refactor',
    desc: 'Ensure system stability by copying unit test templates and validating output payloads.',
    icon: Shield,
    glowColor: 'rgba(245, 158, 11, 0.4)',
    phase: 'Testing'
  },
  {
    title: 'Deploy & Scale',
    desc: 'Deliver updates automatically using tailored GitHub Actions workflows and Cloud deployments.',
    icon: CloudLightning,
    glowColor: 'rgba(239, 68, 68, 0.4)',
    phase: 'Deploying'
  }
];

// Testimonials data for marquee
const testimonialsColumn1 = [
  { name: 'Alex Rivers', role: 'Staff Engineer', text: 'This tool saved me hours of system design. Went from zero to full architecture diagram in 20 seconds.' },
  { name: 'Maria Chen', role: 'Full Stack Dev', text: 'The React Flow visual layout is highly intuitive. It maps my express routes perfectly.' },
  { name: 'Siddharth M.', role: 'Startup Founder', text: 'CodeFlow is a absolute lifesaver for rapid prototyping. We launched our MVP in half the time.' }
];

const testimonialsColumn2 = [
  { name: 'Derrick K.', role: 'DevOps Lead', text: 'The generated Dockerfiles and CI/CD script suggestions worked out-of-the-box. Absolute gold!' },
  { name: 'Emma Watson', role: 'UI Architect', text: 'Stunning neon dark theme design. The interface is highly responsive and clean.' },
  { name: 'Arjun P.', role: 'Senior Consultant', text: 'Clicking nodes to see database schemas and tooling recommendations is remarkably smart.' }
];

const testimonialsColumn3 = [
  { name: 'Chloe Vance', role: 'Lead Architect', text: 'We plan all our feature workflows in CodeFlow now. It makes onboarding new developers effortless.' },
  { name: 'Tyler Durden', role: 'Software Engineer', text: 'One-click vertical/horizontal layout switching makes reviewing complex systems super easy.' },
  { name: 'Sarah Connor', role: 'Backend Specialist', text: 'The database schema generation saves massive whiteboarding hours. Clean, structured output!' }
];

// Default sample plan in case they want a quick visual check
const SAMPLE_FLOWCHART_DATA = {
  "root": {
    "id": "workflow",
    "label": "workflow",
    "children": [
      {
        "id": "planning",
        "label": "Planning",
        "color": "#ec4899",
        "children": [
          {
            "id": "p1",
            "label": "Project Discovery",
            "details": "Analyze business requirements, map dependencies, and draft high-level scopes.",
            "tools": ["Notion", "Miro"],
            "features": ["System scoping", "Mockups review"],
            "databaseTables": ["configurations"],
            "apiEndpoints": [],
            "testingTools": [],
            "deploymentTools": []
          }
        ]
      },
      {
        "id": "design",
        "label": "Design",
        "color": "#3b82f6",
        "children": [
          {
            "id": "d1",
            "label": "Database Schema Modeling",
            "details": "Model primary tables, index keys, and references for system data stability.",
            "tools": ["PgAdmin", "dbdiagram.io"],
            "features": ["SQL setup", "Data isolation"],
            "databaseTables": ["users", "profiles"],
            "apiEndpoints": [],
            "testingTools": [],
            "deploymentTools": []
          }
        ]
      },
      {
        "id": "implementation",
        "label": "Implementation",
        "color": "#10b981",
        "children": [
          {
            "id": "i1",
            "label": "Authentication & Gateway",
            "details": "Integrate secure auth gates and configure router middleware handlers.",
            "tools": ["Clerk SDK", "Express JWT"],
            "features": ["Token verification", "Session lifecycle"],
            "databaseTables": ["users"],
            "apiEndpoints": ["POST /api/auth/login", "GET /api/auth/session"],
            "testingTools": ["Supertest"],
            "deploymentTools": ["Docker", "Vercel CLI"]
          }
        ]
      },
      {
        "id": "testing",
        "label": "Testing",
        "color": "#f59e0b",
        "children": [
          {
            "id": "t1",
            "label": "Automated Testing Suite",
            "details": "Configure test runners and write integration endpoints checking scripts.",
            "tools": ["Vitest", "Jest"],
            "features": ["Mock databases testing", "Assertions coverage"],
            "databaseTables": [],
            "apiEndpoints": [],
            "testingTools": ["Jest"],
            "deploymentTools": []
          }
        ]
      },
      {
        "id": "deployment",
        "label": "Deployment",
        "color": "#f97316",
        "children": [
          {
            "id": "dep1",
            "label": "CI/CD Pipeline Setup",
            "details": "Compile, run linter testing, and execute target production deployment loops.",
            "tools": ["GitHub Actions", "Vercel Hooks"],
            "features": ["DevOps triggers", "Rollback hooks"],
            "databaseTables": [],
            "apiEndpoints": [],
            "testingTools": [],
            "deploymentTools": ["GitHub Actions"]
          }
        ]
      },
      {
        "id": "maintenance",
        "label": "Maintenance",
        "color": "#a855f7",
        "children": [
          {
            "id": "m1",
            "label": "Metrics & APM Logging",
            "details": "Setup request logger pipelines, monitor container health, and configure alerts.",
            "tools": ["Sentry", "Winston Logger"],
            "features": ["Vitals reporting", "Error logs analytics"],
            "databaseTables": ["logs"],
            "apiEndpoints": ["POST /api/logs/report"],
            "testingTools": [],
            "deploymentTools": []
          }
        ]
      }
    ]
  },
  "techStack": {
    "frontend": "React with Tailwind CSS and Framer Motion.",
    "backend": "Node.js with Express and OpenAI SDK.",
    "database": "MongoDB or PostgreSQL relational database.",
    "hosting": "Vercel for client, Render or AWS for backend services.",
    "aiTools": "OpenAI API completions model Integration.",
    "devTools": "Vite bundling, ESLint checking, and Git control."
  },
  "techStackDetails": [
    { "name": "React", "category": "Frontend", "whyToUse": "Efficient UI updates and large hooks ecosystem.", "alternatives": ["Vue", "Svelte"], "rating": 5 },
    { "name": "Express.js", "category": "Backend", "whyToUse": "Fast, minimal, and fully compatible with Node middleware.", "alternatives": ["Fastify", "NestJS"], "rating": 5 },
    { "name": "OpenAI API", "category": "AI Tools", "whyToUse": "Powerful structured output JSON modes and superior semantic reasoning.", "alternatives": ["Gemini", "Anthropic Claude"], "rating": 5 }
  ],
  "bashCommand": "mkdir sample-flow && cd sample-flow && npm init -y && npm i express dotenv openai cors && echo 'CodeFlow initialized!'"
};

const CodeFlowMarketing = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isLoaded, user } = useUser();
  const showPromotionalSections = true;

  if (!isLoaded) {
    return <div className="min-h-screen animate-pulse bg-[var(--background)]" aria-label="Loading CodeFlow" />;
  }

  if (user) return <Navigate to={`/ai/codeflow${location.search || ''}`} replace />;

  const handleGenerateSample = () => {
    localStorage.setItem('quickai_flowchart_data', JSON.stringify(SAMPLE_FLOWCHART_DATA));
    localStorage.setItem('quickai_flowchart_prompt', "AI Microservices Blogging Sample");
    toast.success("Sample Workflow generated successfully!");
    navigate('/ai/flowchart');
  };

  return (
    <div className="min-h-screen bg-[#020204] text-white relative overflow-hidden font-outfit">
      
      {/* 🌌 Cyber Backdrop Elements */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#0c0c16_1px,transparent_1px),linear-gradient(to_bottom,#0c0c16_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none -z-10"></div>
      
      {/* Glow Orbs */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-purple-500/10 rounded-full blur-[130px] pointer-events-none -z-10"></div>
      <div className="absolute top-[20%] right-1/4 w-[600px] h-[600px] bg-cyan-500/10 rounded-full blur-[150px] pointer-events-none -z-10"></div>

      {/* ================= CODEFLOW HERO SECTION ================= */}
      <section className="relative z-10 max-w-7xl mx-auto px-4 pt-16 pb-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        {/* Left Side Content */}
        <div className="lg:col-span-7 space-y-8 text-center lg:text-left">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-purple-500/30 bg-purple-950/20 text-purple-300 text-xs font-semibold uppercase tracking-widest"
          >
            <Cpu className="w-3.5 h-3.5 text-purple-400" />
            AI Architecture Engine
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.1 }}
            className="text-5xl sm:text-6xl lg:text-7xl font-semibold tracking-[-0.045em] leading-[1.02]"
          >
            Plan First.{' '}
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-slate-100 via-slate-300 to-indigo-300">
              Ship Production-Ready.
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="text-lg text-slate-300 max-w-xl mx-auto lg:mx-0 leading-relaxed font-light"
          >
            Turn your project idea into a complete AI-generated workflow, tech stack, architecture, and development roadmap.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4"
          >
            <Button
              onClick={() => navigate('/ai/describe-problem')}
              className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-gradient-to-r from-purple-600 via-pink-500 to-purple-600 text-white font-bold shadow-lg shadow-purple-500/25 hover:shadow-purple-500/40 hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer"
            >
              Describe Your Problem
              <ArrowRight className="w-5 h-5" />
            </Button>
            <Button
              onClick={handleGenerateSample}
              className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-neutral-900 border border-white/10 hover:border-cyan-500/50 hover:bg-neutral-800 text-white font-bold transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_15px_rgba(255,255,255,0.02)] hover:shadow-[0_0_20px_rgba(6,182,212,0.15)]"
            >
              Generate Sample Flowchart
            </Button>
          </motion.div>
        </div>

        {/* Right Side Illustration */}
        <div className="lg:col-span-5 relative flex justify-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="relative w-80 h-80 sm:w-96 sm:h-96"
          >
            {/* Ambient Radial Gradient behind Robot */}
            <div className="absolute inset-0 bg-gradient-to-br from-purple-500/10 via-pink-500/5 to-cyan-500/10 rounded-full blur-3xl -z-10 animate-pulse"></div>

            {/* Simulated Animated AI Robot Canvas */}
            <div className="w-full h-full border border-white/[0.10] rounded-3xl bg-[#12151c]/95 backdrop-blur-xl p-6 sm:p-8 flex flex-col justify-between overflow-hidden shadow-[0_16px_48px_rgba(0,0,0,0.28)] relative group hover:border-indigo-300/25 transition-colors">
              <div className="flex justify-between items-center">
                <span className="text-[10px] uppercase font-bold tracking-widest text-slate-500 flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping"></div>
                  Core Engine Online
                </span>
                <span className="text-[10px] font-mono text-purple-400">v4.0.0</span>
              </div>

              <div className="my-auto flex items-center justify-center py-6">
                <div className="flex w-full items-center justify-between rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3">
                  {[
                    { label: 'Idea', Icon: FileText },
                    { label: 'Architecture', Icon: Workflow },
                    { label: 'Stack', Icon: Cpu },
                    { label: 'Deploy', Icon: CloudLightning },
                  ].map(({ label, Icon }, index) => (
                    <React.Fragment key={label}>
                      <div className="flex min-w-0 flex-col items-center gap-2">
                        <div className="grid h-9 w-9 place-items-center rounded-xl border border-indigo-300/15 bg-indigo-300/[0.07] text-indigo-200">
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="max-w-[58px] truncate text-[9px] font-semibold text-slate-400">{label}</span>
                      </div>
                      {index < 3 && <ArrowRight className="mx-1 h-3 w-3 shrink-0 text-slate-600" />}
                    </React.Fragment>
                  ))}
                </div>
              </div>

              {/* Bottom stats indicators */}
              <div className="space-y-2">
                <div className="h-1.5 w-full bg-neutral-900 rounded-full overflow-hidden">
                  <motion.div 
                    animate={{ width: ['10%', '90%', '50%', '85%'] }}
                    transition={{ repeat: Infinity, duration: 6, ease: 'easeInOut' }}
                    className="h-full bg-gradient-to-r from-purple-500 to-cyan-400"
                  ></motion.div>
                </div>
                <div className="flex justify-between text-[9px] font-mono text-slate-400">
                  <span>ANALYZING GRAPH SCHEMA</span>
                  <span>85% STABLE</span>
                </div>
              </div>
            </div>

            {/* Glowing Floating cards */}
            <motion.div
              animate={{ y: [0, -12, 0] }}
              transition={{ repeat: Infinity, duration: 5, ease: 'easeInOut', delay: 0.5 }}
              className="absolute -top-6 -left-10 p-3 bg-neutral-900/90 border border-white/10 rounded-xl backdrop-blur-md shadow-xl text-xs flex items-center gap-2 pointer-events-none"
            >
              <Workflow className="w-4 h-4 text-purple-400" />
              <span>React Flow Configured</span>
            </motion.div>
            <motion.div
              animate={{ y: [0, 12, 0] }}
              transition={{ repeat: Infinity, duration: 6, ease: 'easeInOut', delay: 1.5 }}
              className="absolute -bottom-6 -right-6 p-3 bg-neutral-900/90 border border-white/10 rounded-xl backdrop-blur-md shadow-xl text-xs flex items-center gap-2 pointer-events-none"
            >
              <Cpu className="w-4 h-4 text-cyan-400" />
              <span>gpt-4o-mini ready</span>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* ================= FEATURES SECTION ================= */}
      {showPromotionalSections && (
      <section className="relative z-10 w-full py-20 border-y border-white/[0.07] bg-white/[0.018]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="text-center mb-16">
          <span className="text-cyan-400 text-xs font-bold uppercase tracking-widest block mb-3">Core Advantages</span>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black font-outfit tracking-tight">
            CodeFlow Features
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {featuresList.map((feat, idx) => {
            const FeatIcon = feat.icon;
            return (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-50px' }}
                transition={{ duration: 0.5, delay: idx * 0.05 }}
                whileHover={{ y: -4 }}
                className="relative group h-full p-6 rounded-2xl bg-[#12151c]/80 border border-white/[0.09] transition-all duration-200 hover:-translate-y-0.5 hover:border-white/20 overflow-hidden flex flex-col"
              >
                {/* Gradient background hover fade */}
                <div className={`absolute inset-0 bg-gradient-to-br ${feat.color} opacity-0 group-hover:opacity-[0.03] transition-opacity duration-300`}></div>

                <div>
                  <div className="mb-5 grid h-11 w-11 place-items-center rounded-xl border border-indigo-300/15 bg-indigo-300/[0.08] text-indigo-200">
                    <FeatIcon className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-bold font-outfit text-white mb-3">
                    {feat.title}
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed font-light">
                    {feat.desc}
                  </p>
                </div>

              </motion.div>
            );
          })}
        </div>
        </div>
      </section>
      )}

      {/* ================= HOW IT WORKS SECTION ================= */}
      {showPromotionalSections && (
      <section className="relative z-10 max-w-6xl mx-auto px-4 py-20">
        <div className="text-center mb-20">
          <span className="text-purple-400 text-xs font-bold uppercase tracking-widest block mb-3">Roadmap Sequence</span>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black font-outfit tracking-tight mb-4">
            How It Works
          </h2>
          <p className="text-slate-400 max-w-xl mx-auto text-base sm:text-lg font-light">
            A streamlined process from idea to production-ready implementation.
          </p>
        </div>

        {/* Central Vertical Flow Timeline */}
        <div className="relative">
          {/* Vertical central neon line - centered exactly */}
          <div className="absolute left-1/2 top-4 bottom-4 w-0.5 -translate-x-1/2 bg-gradient-to-b from-purple-500 via-pink-500 to-indigo-500 opacity-20 shadow-[0_0_15px_rgba(168,85,247,0.3)]"></div>

          <div className="space-y-16">
            {timelineSteps.map((step, idx) => {
              const StepIcon = step.icon;
              const isEven = idx % 2 === 0;
              const colorInfo = stepColors[idx % stepColors.length];

              return (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-100px' }}
                  transition={{ duration: 0.6 }}
                  className="relative flex justify-center items-center w-full"
                >
                  {/* Timeline Dot on the Top Border of Card */}
                  <div 
                    className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-[#020204] border-2 z-20 flex items-center justify-center transition-all duration-300"
                    style={{ borderColor: colorInfo.color }}
                  >
                    <div className="w-2 h-2 rounded-full transition-transform duration-300 group-hover:scale-125" style={{ backgroundColor: colorInfo.color }}></div>
                  </div>

                  {/* Absolute Floating Icon Box - Hidden on mobile, shown on md+ */}
                  <div className={`hidden md:flex absolute top-1/2 -translate-y-1/2 z-20 items-center justify-center w-14 h-14 rounded-2xl bg-[#090716]/80 backdrop-blur-xl border border-white/5 shadow-lg hover:scale-110 transition-all duration-300 ${
                    isEven ? 'right-full mr-8' : 'left-full ml-8'
                  } ${colorInfo.border} ${colorInfo.glow}`}>
                    <StepIcon className="w-6 h-6" style={{ color: colorInfo.color }} />
                  </div>

                  {/* Step Info Card (Centered) - Spanning wide like Image 2 */}
                  <div className="w-full max-w-[960px] px-4 md:px-0 z-10 group">
                    <div className={`relative p-6 sm:p-8 rounded-3xl bg-[#080614]/50 border border-white/5 backdrop-blur-xl transition-all duration-300 hover:shadow-2xl ${colorInfo.border} ${colorInfo.glow}`}>
                      
                      {/* Decorative internal subtle glow */}
                      <div className="absolute inset-0 rounded-3xl bg-gradient-to-b from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"></div>

                      {/* Header containing Badge & Phase */}
                      <div className="flex items-center gap-3 mb-4">
                        {/* Step Number Badge */}
                        <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold font-mono border ${colorInfo.badge}`}>
                          Step {idx + 1}
                        </span>
                        
                        {/* Phase/Category Text */}
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                          {step.phase}
                        </span>

                        {/* Mobile view only icon - placed top right inside the card */}
                        <div className="md:hidden ml-auto p-2 rounded-xl bg-neutral-900/60 border border-white/5">
                          <StepIcon className="w-4 h-4" style={{ color: colorInfo.color }} />
                        </div>
                      </div>

                      <h3 className="text-xl sm:text-2xl font-bold font-outfit text-white mb-3 group-hover:text-white transition-colors">
                        {step.title}
                      </h3>
                      
                      <p className="text-sm sm:text-base text-slate-400 leading-relaxed font-light">
                        {step.desc}
                      </p>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>
      )}

      {/* ================= DEVELOPER REVIEWS SECTION ================= */}
      {showPromotionalSections && (
      <section className="relative z-10 max-w-7xl mx-auto px-4 py-20 border-t border-white/5 overflow-hidden">
        <div className="text-center mb-16">
          <span className="text-cyan-400 text-xs font-bold uppercase tracking-widest block mb-3">Testimonials</span>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black font-outfit tracking-tight">
            What Developers Say
          </h2>
        </div>

        {/* 3 Infinite Vertical Scrolling Marquee Columns */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-[450px] relative overflow-hidden select-none">
          {/* Top/Bottom Fade mask */}
          <div className="absolute top-0 inset-x-0 h-16 bg-gradient-to-b from-[#020204] to-transparent z-10 pointer-events-none"></div>
          <div className="absolute bottom-0 inset-x-0 h-16 bg-gradient-to-t from-[#020204] to-transparent z-10 pointer-events-none"></div>

          {/* Column 1 (Scroll Up) */}
          <div className="relative overflow-hidden h-full flex flex-col gap-4">
            <motion.div
              animate={{ y: ['0%', '-50%'] }}
              transition={{ repeat: Infinity, ease: 'linear', duration: 18 }}
              className="flex flex-col gap-4"
            >
              {[...testimonialsColumn1, ...testimonialsColumn1].map((test, idx) => (
                <div key={idx} className="p-6 rounded-2xl bg-neutral-950/60 border border-white/5 hover:border-cyan-500/40 transition-colors hover:shadow-[0_0_20px_rgba(6,182,212,0.1)]">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-purple-500 to-cyan-400 flex items-center justify-center font-bold text-xs">
                      {test.name[0]}
                    </div>
                    <div>
                      <h4 className="font-bold text-sm">{test.name}</h4>
                      <p className="text-[10px] text-slate-500">{test.role}</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed font-light">"{test.text}"</p>
                </div>
              ))}
            </motion.div>
          </div>

          {/* Column 2 (Scroll Down) */}
          <div className="relative overflow-hidden h-full flex flex-col gap-4">
            <motion.div
              animate={{ y: ['-50%', '0%'] }}
              transition={{ repeat: Infinity, ease: 'linear', duration: 20 }}
              className="flex flex-col gap-4"
            >
              {[...testimonialsColumn2, ...testimonialsColumn2].map((test, idx) => (
                <div key={idx} className="p-6 rounded-2xl bg-neutral-950/60 border border-white/5 hover:border-purple-500/40 transition-colors hover:shadow-[0_0_20px_rgba(168,85,247,0.1)]">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-cyan-400 to-pink-500 flex items-center justify-center font-bold text-xs">
                      {test.name[0]}
                    </div>
                    <div>
                      <h4 className="font-bold text-sm">{test.name}</h4>
                      <p className="text-[10px] text-slate-500">{test.role}</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed font-light">"{test.text}"</p>
                </div>
              ))}
            </motion.div>
          </div>

          {/* Column 3 (Scroll Up) */}
          <div className="relative overflow-hidden h-full flex flex-col gap-4">
            <motion.div
              animate={{ y: ['0%', '-50%'] }}
              transition={{ repeat: Infinity, ease: 'linear', duration: 22 }}
              className="flex flex-col gap-4"
            >
              {[...testimonialsColumn3, ...testimonialsColumn3].map((test, idx) => (
                <div key={idx} className="p-6 rounded-2xl bg-neutral-950/60 border border-white/5 hover:border-cyan-500/40 transition-colors hover:shadow-[0_0_20px_rgba(6,182,212,0.1)]">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-purple-500 to-pink-500 flex items-center justify-center font-bold text-xs">
                      {test.name[0]}
                    </div>
                    <div>
                      <h4 className="font-bold text-sm">{test.name}</h4>
                      <p className="text-[10px] text-slate-500">{test.role}</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed font-light">"{test.text}"</p>
                </div>
              ))}
            </motion.div>
          </div>
        </div>
      </section>
      )}

    </div>
  );
};

export { CodeFlowMarketing };

const SAMPLE_REPO_URL = 'https://github.com/bradtraversy/mern-tutorial';

const ANALYZE_STEPS = [
  'Fetching repo tree...',
  'Parsing AST & dependencies...',
  'Computing architecture graph...'
];

const CodeFlowWorkspace = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { getToken } = useAuth();
  const textareaRef = useRef(null);
  const repoInputRef = useRef(null);
  const autoRunTriggeredRef = useRef('');

  const paramMode = searchParams.get('mode');
  const paramRepoUrl = searchParams.get('repoUrl') || '';
  const paramAutoRun = searchParams.get('autoRun') === 'true';

  const [composerMode, setComposerMode] = useState(() => (
    paramMode === 'repo' ? 'github' : 'idea'
  )); // 'idea' | 'github'
  const [prompt, setPrompt] = useState(location.state?.prompt || '');
  const [stack, setStack] = useState('React + Node.js');
  const [scale, setScale] = useState('MVP');
  const [repoUrl, setRepoUrl] = useState(paramRepoUrl);
  const [repoBranch, setRepoBranch] = useState('');
  const [isAnalyzingRepo, setIsAnalyzingRepo] = useState(false);
  const [analyzeStepIndex, setAnalyzeStepIndex] = useState(0);
  const [repoError, setRepoError] = useState('');

  useEffect(() => {
    if (paramMode === 'repo') {
      setComposerMode('github');
      if (paramRepoUrl) {
        setRepoUrl(paramRepoUrl);
      }
    } else if (paramMode === 'idea') {
      setComposerMode('idea');
    }
  }, [paramMode, paramRepoUrl]);

  useEffect(() => {
    if (!isAnalyzingRepo) {
      setAnalyzeStepIndex(0);
      return undefined;
    }
    const t1 = setTimeout(() => setAnalyzeStepIndex(1), 1400);
    const t2 = setTimeout(() => setAnalyzeStepIndex(2), 3400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isAnalyzingRepo]);

  const handleGenerate = (event) => {
    event.preventDefault();
    if (!prompt.trim()) {
      toast.error('Describe your project to generate an architecture.');
      textareaRef.current?.focus();
      return;
    }

    const projectPrompt = `${prompt.trim()}\n\nPreferred stack: ${stack}.\nTarget scale: ${scale}.`;
    navigate('/ai/describe-problem', { state: { prompt: projectPrompt } });
  };

  const runRepoAnalysis = useCallback(async (urlToAnalyze, branchToUse = '') => {
    const trimmedUrl = String(urlToAnalyze || '').trim();
    if (!trimmedUrl) {
      setRepoError('Enter a GitHub repository URL (e.g. https://github.com/owner/repo).');
      repoInputRef.current?.focus();
      return;
    }

    setRepoError('');
    setIsAnalyzingRepo(true);
    setAnalyzeStepIndex(0);

    try {
      const token = await getToken();
      const response = await api.post(
        '/api/analyze/repo',
        {
          repoUrl: trimmedUrl,
          ...(branchToUse.trim() ? { branch: branchToUse.trim() } : {})
        },
        {
          timeout: 65000,
          headers: token ? { Authorization: `Bearer ${token}` } : {}
        }
      );

      if (!response.data?.success) {
        throw new Error(response.data?.message || 'Repository analysis failed.');
      }

      const payload = response.data;
      const repoAnalysis = {
        repoMeta: payload.repoMeta,
        graph: payload.graph,
        stack: payload.stack,
        routes: payload.routes,
        metrics: payload.metrics,
        audit: payload.audit ?? null,
        auditStatus: payload.auditStatus || (payload.audit ? 'available' : 'unavailable'),
        auditProvider: payload.auditProvider || null
      };

      const workflowData = payload.workflow || {
        root: { id: 'workflow', label: payload.repoMeta?.fullName || 'Analyzed Repository', children: [] },
        techStackDetails: [],
        bashCommand: '',
        repoAnalysis
      };
      const promptLabel = `GitHub Repo: ${payload.repoMeta?.fullName || trimmedUrl}${payload.repoMeta?.branch ? ` (${payload.repoMeta.branch})` : ''}`;

      localStorage.setItem('quickai_flowchart_data', JSON.stringify(workflowData));
      localStorage.setItem('quickai_flowchart_prompt', promptLabel);
      if (payload.workflowId || payload.id) {
        localStorage.setItem('quickai_flowchart_meta', JSON.stringify({
          id: payload.workflowId || payload.id,
          version: payload.version ?? 1
        }));
      } else {
        localStorage.removeItem('quickai_flowchart_meta');
      }

      toast.success(`Analyzed ${payload.repoMeta?.fullName || 'repository'} in ${payload.metrics?.durationMs ?? 0}ms`);
      navigate('/ai/flowchart', {
        state: {
          flowchartData: workflowData,
          userPrompt: promptLabel,
          workflowId: payload.workflowId || payload.id || null,
          workflowVersion: payload.version ?? 1,
          repoAnalysis
        }
      });
    } catch (err) {
      logApiFailure('Repository analysis failed:', err);
      const message = err?.response?.data?.message || err?.message || 'Could not analyze this repository.';
      setRepoError(message);
      toast.error(message);
    } finally {
      setIsAnalyzingRepo(false);
    }
  }, [getToken, navigate]);

  const handleAnalyzeRepo = (event) => {
    event.preventDefault();
    runRepoAnalysis(repoUrl, repoBranch);
  };

  useEffect(() => {
    if (paramMode !== 'repo' || !paramRepoUrl || !paramAutoRun) return;
    if (autoRunTriggeredRef.current === paramRepoUrl) return;
    autoRunTriggeredRef.current = paramRepoUrl;

    // Strip autoRun from the URL so refreshing or pressing Back won't re-trigger unnecessarily
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('autoRun');
    setSearchParams(nextParams, { replace: true });
    runRepoAnalysis(paramRepoUrl, '');
  }, [paramMode, paramRepoUrl, paramAutoRun, searchParams, setSearchParams, runRepoAnalysis]);

  const handleSwitchMode = (nextMode) => {
    setComposerMode(nextMode);
    setRepoError('');
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('mode', nextMode === 'github' ? 'repo' : 'idea');
    if (nextMode === 'idea') {
      nextParams.delete('repoUrl');
      nextParams.delete('autoRun');
    }
    setSearchParams(nextParams, { replace: true });
  };

  const handleUseSampleRepo = () => {
    setRepoUrl(SAMPLE_REPO_URL);
    setRepoBranch('');
    setRepoError('');
    repoInputRef.current?.focus();
  };

  const loadSample = () => {
    localStorage.setItem('quickai_flowchart_data', JSON.stringify(SAMPLE_FLOWCHART_DATA));
    localStorage.setItem('quickai_flowchart_prompt', 'AI Microservices Blogging Sample');
    localStorage.removeItem('quickai_flowchart_meta');
    toast.success('Sample workflow loaded.');
    navigate('/ai/flowchart');
  };

  const resetComposer = () => {
    setPrompt('');
    setRepoUrl('');
    setRepoBranch('');
    setRepoError('');
    if (composerMode === 'github') {
      repoInputRef.current?.focus();
    } else {
      textareaRef.current?.focus();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSavedWorkflow = (savedWorkflow) => {
    const data = savedWorkflow?.workflow_data;
    if (!data) {
      toast.error('Saved workflow has no flowchart data.');
      return;
    }

    localStorage.setItem('quickai_flowchart_data', JSON.stringify(data));
    localStorage.setItem('quickai_flowchart_prompt', savedWorkflow.prompt || savedWorkflow.title || 'Saved Workflow');
    localStorage.setItem('quickai_flowchart_meta', JSON.stringify({
      id: savedWorkflow.id,
      version: savedWorkflow.version ?? 1
    }));
    navigate('/ai/flowchart', {
      state: {
        flowchartData: data,
        userPrompt: savedWorkflow.prompt || savedWorkflow.title || 'Saved Workflow',
        workflowId: savedWorkflow.id,
        workflowVersion: savedWorkflow.version,
        repoAnalysis: data.repoAnalysis || null
      }
    });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-7">
      <header className="cf-divider-border flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="cf-title text-2xl font-semibold tracking-tight">CodeFlow</h2>
          <p className="cf-muted mt-0.5 text-sm">Ideas or GitHub repos to architecture diagrams.</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={resetComposer}
            className="cf-control-btn inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> New
          </button>
          <button
            type="button"
            onClick={loadSample}
            className="cf-control-btn inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition cursor-pointer"
          >
            <Workflow className="h-3.5 w-3.5" /> Sample
          </button>
        </div>
      </header>

      <div className="space-y-3">
        {/* Charcoal Segmented Mode Toggle */}
        <div className="cf-segmented inline-flex items-center gap-1 rounded-xl p-1" role="tablist" aria-label="CodeFlow input mode">
          <button
            type="button"
            role="tab"
            aria-selected={composerMode === 'idea'}
            onClick={() => handleSwitchMode('idea')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium whitespace-nowrap transition cursor-pointer ${
              composerMode === 'idea' ? 'cf-charcoal-pill' : 'cf-tab-inactive'
            }`}
          >
            <Lightbulb className="h-3.5 w-3.5" />
            From Idea
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={composerMode === 'github'}
            onClick={() => handleSwitchMode('github')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium whitespace-nowrap transition cursor-pointer ${
              composerMode === 'github' ? 'cf-charcoal-pill' : 'cf-tab-inactive'
            }`}
          >
            <GitBranch className="h-3.5 w-3.5" />
            From GitHub URL
          </button>
        </div>

        {composerMode === 'idea' ? (
          <form onSubmit={handleGenerate} className="cf-card rounded-2xl p-4 shadow-[0_1px_2px_rgba(0,0,0,0.12),0_8px_24px_rgba(0,0,0,0.08)] sm:p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-lg border cf-divider-border cf-version-badge">
                <Lightbulb className="h-4 w-4" />
              </span>
              <h3 className="cf-title text-sm font-semibold">Describe your project</h3>
            </div>

            <div>
              <label htmlFor="codeflow-prompt" className="sr-only">Describe your project</label>
              <textarea
                ref={textareaRef}
                id="codeflow-prompt"
                rows={4}
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
                placeholder="e.g. Booking platform with calendar availability and Stripe payments..."
                className="cf-input w-full min-h-[112px] resize-y rounded-xl px-4 py-3 text-sm leading-6 outline-none transition"
              />
            </div>

            <div className="cf-divider-border flex flex-col gap-4 border-t pt-4">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
                  <fieldset className="min-w-0">
                    <legend className="cf-muted mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider">Stack</legend>
                    <div className="cf-segmented inline-flex flex-wrap items-center gap-0.5 rounded-xl p-1">
                      {['React + Node.js', 'Next.js + Neon', 'Flutter + Firebase'].map((option) => (
                        <button
                          key={option}
                          type="button"
                          aria-pressed={stack === option}
                          onClick={() => setStack(option)}
                          className={`h-8 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                            stack === option ? 'cf-charcoal-pill' : 'cf-tab-inactive'
                          }`}
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <fieldset className="min-w-0">
                    <legend className="cf-muted mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider">Scale</legend>
                    <div className="cf-segmented inline-flex flex-wrap items-center gap-0.5 rounded-xl p-1">
                      {['MVP', 'Production-ready', 'High traffic'].map((option) => (
                        <button
                          key={option}
                          type="button"
                          aria-pressed={scale === option}
                          onClick={() => setScale(option)}
                          className={`h-8 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                            scale === option ? 'cf-charcoal-pill' : 'cf-tab-inactive'
                          }`}
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                </div>

                <button
                  type="submit"
                  className="cf-charcoal-btn inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl px-5 text-xs font-semibold whitespace-nowrap transition cursor-pointer"
                >
                  <span>Generate</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </form>
        ) : (
          <form onSubmit={handleAnalyzeRepo} className="cf-card rounded-2xl p-4 shadow-[0_1px_2px_rgba(0,0,0,0.12),0_8px_24px_rgba(0,0,0,0.08)] sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-lg border cf-divider-border cf-version-badge">
                  <GitBranch className="h-4 w-4" />
                </span>
                <h3 className="cf-title text-sm font-semibold">Analyze a GitHub repo</h3>
              </div>
              <button
                type="button"
                onClick={handleUseSampleRepo}
                disabled={isAnalyzingRepo}
                className="cf-control-btn inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-medium whitespace-nowrap transition cursor-pointer disabled:opacity-50"
              >
                <Zap className="h-3 w-3" />
                Sample repo
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-9 space-y-1">
                <label htmlFor="github-repo-url" className="cf-muted block text-[11px] font-semibold uppercase tracking-wide">
                  Repo URL
                </label>
                <input
                  ref={repoInputRef}
                  id="github-repo-url"
                  type="text"
                  value={repoUrl}
                  onChange={(event) => {
                    setRepoUrl(event.target.value);
                    if (repoError) setRepoError('');
                  }}
                  disabled={isAnalyzingRepo}
                  placeholder="https://github.com/owner/repo"
                  className="cf-input h-10 w-full rounded-xl px-3.5 text-sm font-mono outline-none transition disabled:opacity-60"
                />
              </div>
              <div className="sm:col-span-3 space-y-1">
                <label htmlFor="github-repo-branch" className="cf-muted block text-[11px] font-semibold uppercase tracking-wide">
                  Branch
                </label>
                <input
                  id="github-repo-branch"
                  type="text"
                  value={repoBranch}
                  onChange={(event) => setRepoBranch(event.target.value)}
                  disabled={isAnalyzingRepo}
                  placeholder="Auto"
                  className="cf-input h-10 w-full rounded-xl px-3.5 text-sm font-mono outline-none transition disabled:opacity-60"
                />
              </div>
            </div>

            {repoError && (
              <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/[0.08] px-3.5 py-2.5 text-xs text-rose-500">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{repoError}</span>
              </div>
            )}

            {isAnalyzingRepo && (
              <div className="rounded-xl border cf-divider-border px-4 py-3 space-y-2">
                <div className="flex items-center gap-2 text-xs font-medium cf-title">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{ANALYZE_STEPS[analyzeStepIndex]}</span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {ANALYZE_STEPS.map((label, idx) => {
                    const completed = idx < analyzeStepIndex;
                    const active = idx === analyzeStepIndex;
                    return (
                      <div
                        key={label}
                        className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] transition ${
                          active
                            ? 'border-zinc-500/60 cf-title font-medium'
                            : completed
                              ? 'border-emerald-500/25 text-emerald-500'
                              : 'cf-divider-border cf-muted opacity-70'
                        }`}
                      >
                        {completed ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        ) : active ? (
                          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                        ) : (
                          <span className="h-1.5 w-1.5 rounded-full bg-current shrink-0 mx-1" />
                        )}
                        <span className="truncate">{label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="cf-divider-border flex items-center justify-between gap-3 border-t pt-3">
              <span className="cf-muted text-xs">Static AST · max 50 files</span>
              <button
                type="submit"
                disabled={isAnalyzingRepo || !repoUrl.trim()}
                className="cf-charcoal-btn inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg px-4 text-xs font-semibold whitespace-nowrap transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isAnalyzingRepo ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    Analyze
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      <SavedWorkflowsPanel
        variant="inline"
        onSelectWorkflow={handleOpenSavedWorkflow}
      />
    </div>
  );
};

export default CodeFlowWorkspace;
