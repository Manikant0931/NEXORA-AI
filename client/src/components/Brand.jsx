import React from 'react';
import { Workflow } from 'lucide-react';

const Brand = ({ compact = false }) => (
  <span className="site-brand inline-flex items-center gap-3 whitespace-nowrap" aria-label="Nexora AI">
    <span className={`site-brand-mark grid shrink-0 place-items-center rounded-xl ${compact ? 'h-9 w-9' : 'h-10 w-10'}`}>
      <Workflow className={compact ? 'h-5 w-5' : 'h-[22px] w-[22px]'} strokeWidth={2.25} aria-hidden="true" />
    </span>
    <span className={`site-brand-wordmark inline-flex items-center gap-1.5 font-outfit font-bold leading-none tracking-[-0.04em] ${compact ? 'text-lg' : 'text-xl'}`}>
      Nexora<span className="site-brand-accent">AI</span>
    </span>
  </span>
);

export default Brand;
