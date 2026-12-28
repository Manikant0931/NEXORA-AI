import React from 'react';
import { Workflow } from 'lucide-react';

const Brand = ({ compact = false }) => (
  <span className="site-brand inline-flex items-center gap-2.5 whitespace-nowrap">
    <span className={`site-brand-mark grid shrink-0 place-items-center rounded-xl ${compact ? 'h-8 w-8' : 'h-9 w-9'}`}>
      <Workflow className={compact ? 'h-4 w-4' : 'h-[18px] w-[18px]'} aria-hidden="true" />
    </span>
    <span className={`site-brand-wordmark font-outfit font-semibold leading-none tracking-[-0.045em] ${compact ? 'text-base' : 'text-xl'}`}>
      Nexora<span className="site-brand-accent"> AI</span>
    </span>
  </span>
);

export default Brand;
