import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  Database,
  Lock,
  Radio,
  Server,
  Share2,
  ShieldCheck
} from 'lucide-react';
import Button from './ui/Button';

const capabilities = [
  'Clerk JWT-authenticated Socket.io rooms',
  'Zoom-accurate live cursors & instant node sync',
  'Granular Private / View-Only / Can-Edit links with instant revoke'
];

const canvasNodes = [
  { id: 'gateway', title: 'API Gateway', meta: 'REST · Rate Limit', Icon: Server },
  { id: 'auth', title: 'Auth Guard', meta: 'Clerk JWT Verify', Icon: ShieldCheck },
  { id: 'db', title: 'NeonDB', meta: 'PostgreSQL · Shares', Icon: Database }
];

const CursorBadge = ({ name, role, color, className, animateOffset }) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      animate={prefersReducedMotion ? undefined : animateOffset}
      transition={{ duration: 4.5, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }}
      className={`pointer-events-none absolute z-10 flex items-start gap-0.5 ${className}`}
      aria-hidden="true"
    >
      <svg width="16" height="16" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path
          d="M2.2 1.8L15.1 7.2L8.9 9.1L6.6 15.2L2.2 1.8Z"
          fill={color}
          stroke="#09090B"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className="mt-3 inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold leading-none text-zinc-950 shadow-sm"
        style={{ backgroundColor: color }}
      >
        {name} • {role}
      </span>
    </motion.div>
  );
};

const MultiplayerShowcase = () => {
  const navigate = useNavigate();

  return (
    <section
      id="multiplayer"
      className="relative w-full border-b border-zinc-200/80 bg-white px-5 py-20 dark:border-zinc-800/80 dark:bg-[#09090B] sm:px-8 lg:px-12 lg:py-24"
    >
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-12 lg:grid-cols-[0.98fr_1.02fr] lg:gap-14">
        {/* Left Column: Live Canvas Preview Card */}
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.45 }}
          className="relative order-2 mx-auto w-full max-w-xl lg:order-1 lg:mr-auto"
        >
          <div className="cf-card overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-[0_20px_60px_rgba(15,23,42,0.08)] dark:border-zinc-800 dark:bg-zinc-900/80 dark:shadow-[0_24px_70px_rgba(0,0,0,0.42)]">
            {/* Top mini-bar */}
            <div className="flex items-center justify-between gap-2 border-b border-zinc-200/80 px-4 py-3 dark:border-zinc-800 sm:px-5">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-[10px] font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  2 live
                </span>
                <span className="cf-version-badge whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold">
                  Can Edit
                </span>
              </div>
              <span className="cf-control-btn inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-medium whitespace-nowrap">
                <Share2 className="h-3 w-3" />
                Share
              </span>
            </div>

            {/* Connected Nodes Canvas Preview */}
            <div className="cf-canvas-bg relative min-h-[296px] p-5 sm:p-6">
              <div
                className="pointer-events-none absolute inset-0 opacity-50"
                style={{
                  backgroundImage: 'radial-gradient(rgba(113,113,122,0.28) 1px, transparent 1px)',
                  backgroundSize: '18px 18px'
                }}
                aria-hidden="true"
              />

              <div className="relative z-[1] mx-auto flex max-w-[260px] flex-col items-stretch">
                {canvasNodes.map(({ id, title, meta, Icon }, index) => (
                  <React.Fragment key={id}>
                    <div className="cf-node flex items-center gap-3 rounded-xl px-4 py-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="cf-node-title truncate text-xs font-semibold">{title}</p>
                        <p className="cf-node-meta truncate text-[10.5px] font-mono">{meta}</p>
                      </div>
                    </div>
                    {index < canvasNodes.length - 1 && (
                      <div className="flex justify-center" aria-hidden="true">
                        <span className="h-5 w-px bg-zinc-400/70 dark:bg-zinc-600" />
                      </div>
                    )}
                  </React.Fragment>
                ))}
              </div>

              <CursorBadge
                name="Mani"
                role="editing"
                color="#93c5fd"
                className="right-6 top-16 sm:right-10"
                animateOffset={{ x: [0, -10, 4, 0], y: [0, 8, -4, 0] }}
              />
              <CursorBadge
                name="Riya"
                role="viewing"
                color="#a7f3d0"
                className="bottom-10 left-5 sm:left-8"
                animateOffset={{ x: [0, 12, -3, 0], y: [0, -6, 5, 0] }}
              />
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-zinc-200/80 px-4 py-2.5 text-[11px] cf-muted dark:border-zinc-800 sm:px-5">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3 w-3" />
                Zero email or token exposure
              </span>
              <span className="font-mono text-[10px]">Socket.io</span>
            </div>
          </div>
        </motion.div>

        {/* Right Column: Narrative & CTA */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.4, delay: 0.06 }}
          className="order-1 space-y-6 lg:order-2"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-700 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
            <Radio className="h-3.5 w-3.5" />
            Real-Time Multiplayer
          </span>

          <h2 className="text-3xl font-semibold leading-[1.1] tracking-[-0.04em] text-zinc-950 dark:text-white sm:text-4xl lg:text-[2.65rem]">
            Architect systems together—live.
          </h2>

          <p className="max-w-xl text-base leading-7 text-zinc-600 dark:text-zinc-400">
            Teammates sign in with their own Clerk accounts and collaborate live over authenticated WebSockets—never sharing credentials or losing control over private blueprints.
          </p>

          <ul className="space-y-2.5 pt-1">
            {capabilities.map((item) => (
              <li
                key={item}
                className="flex items-center gap-2.5 text-sm font-medium text-zinc-800 dark:text-zinc-200"
              >
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-zinc-300 bg-zinc-50 text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
                  <Check className="h-3 w-3" />
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="pt-2">
            <Button
              type="button"
              onClick={() => navigate('/shared-rooms')}
              className="cf-charcoal-btn inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold whitespace-nowrap transition"
            >
              Start a Collab Room
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default MultiplayerShowcase;
