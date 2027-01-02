import React from 'react';
import { CheckCircle2, Loader2, RefreshCw, X } from 'lucide-react';

const PIPELINE_STEPS = [
  { id: 'queued', label: 'Queued' },
  { id: 'generating', label: 'Generating' },
  { id: 'validating', label: 'Validating' },
  { id: 'indexing', label: 'Indexing Cache' },
  { id: 'ready', label: 'Ready' }
];

const resolveStepIndex = (stepName, state) => {
  if (state === 'completed' || stepName === 'ready') return 4;
  if (stepName === 'indexing' || stepName === 'persisting' || stepName === 'saving') return 3;
  if (stepName === 'validating' || stepName === 'repairing') return 2;
  if (stepName === 'generating' || stepName === 'starting') return 1;
  return 0;
};

const LiveJobPipelineCard = ({
  prompt,
  jobState = 'waiting',
  progress = null,
  attemptsMade = 0,
  elapsedMs = 0,
  onCancel
}) => {
  const activeStep = resolveStepIndex(progress?.step, jobState);
  const percent = Number.isFinite(progress?.percent)
    ? Math.min(100, Math.max(8, progress.percent))
    : Math.min(95, (activeStep + 1) * 18);
  const message = progress?.message || (jobState === 'waiting' ? 'Queued in BullMQ worker...' : 'Processing blueprint...');
  const elapsedSec = (Math.max(0, elapsedMs) / 1000).toFixed(1);

  return (
    <div className="cf-card mx-auto max-w-2xl rounded-2xl p-6 shadow-xl space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="cf-version-badge inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
              <Loader2 className="h-3 w-3 animate-spin" />
              {jobState === 'waiting' ? 'Queued' : jobState === 'completed' ? 'Ready' : 'Running'}
            </span>
            {attemptsMade > 1 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-500">
                <RefreshCw className="h-2.5 w-2.5" />
                Attempt {attemptsMade}
              </span>
            )}
            <span className="cf-muted font-mono text-[11px] tabular-nums">{elapsedSec}s</span>
          </div>
          <h2 className="cf-title mt-2 text-base font-semibold tracking-tight">{message}</h2>
          {prompt && (
            <p className="cf-muted mt-1 line-clamp-1 text-xs">{prompt}</p>
          )}
        </div>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel tracking"
            title="Stop waiting"
            className="cf-control-btn inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Progress bar */}
      <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200/80 dark:bg-zinc-800">
        <div
          className="h-full rounded-full bg-zinc-800 transition-all duration-300 ease-out dark:bg-zinc-200"
          style={{ width: `${percent}%` }}
        />
      </div>

      {/* Step tracker */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {PIPELINE_STEPS.map((step, idx) => {
          const isDone = idx < activeStep || jobState === 'completed';
          const isCurrent = idx === activeStep && jobState !== 'completed';
          return (
            <div
              key={step.id}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[11px] transition ${
                isDone
                  ? 'border-emerald-500/25 bg-emerald-500/[0.06] text-emerald-600 dark:text-emerald-400'
                  : isCurrent
                    ? 'border-zinc-400 cf-title font-medium dark:border-zinc-600'
                    : 'cf-divider-border cf-muted opacity-65'
              }`}
            >
              {isDone ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              ) : isCurrent ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
              ) : (
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current mx-1" />
              )}
              <span className="truncate">{step.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default LiveJobPipelineCard;
