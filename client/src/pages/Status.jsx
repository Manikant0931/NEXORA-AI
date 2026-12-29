
import Button from '../components/ui/Button';
import React, { useCallback, useEffect, useState } from 'react';
import { Activity, CircleCheck, CircleX, RefreshCw } from 'lucide-react';
import PublicInfoLayout from '../components/PublicInfoLayout';
import api, { logApiFailure } from '../config/api';

const Status = () => {
  const [health, setHealth] = useState({
    state: 'checking',
    message: 'Checking backend connection…',
    checkedAt: null,
    error: '',
  });

  const checkStatus = useCallback(async () => {
    setHealth((current) => ({ ...current, state: 'checking', error: '' }));

    try {
      const { data } = await api.get('/');
      if (data.success !== true) {
        throw new Error(data.message || 'Backend health check did not succeed.');
      }

      setHealth({
        state: 'online',
        message: data.message || 'Backend is responding.',
        checkedAt: new Date(),
        error: '',
      });
    } catch (error) {
      logApiFailure('Backend health check failed:', error);
      setHealth({
        state: 'offline',
        message: 'Backend could not be reached.',
        checkedAt: new Date(),
        error: error.response?.data?.message || error.message || 'Unknown connection error.',
      });
    }
  }, []);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  const isOnline = health.state === 'online';
  const isChecking = health.state === 'checking';
  const StatusIcon = isChecking ? RefreshCw : isOnline ? CircleCheck : CircleX;

  return (
    <PublicInfoLayout>
      <section className="mx-auto min-h-[65vh] max-w-4xl px-5 py-16 sm:px-8 sm:py-20">
        <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-violet-300/15 bg-violet-300/[0.06] px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-violet-200">
          <Activity className="h-4 w-4" />
          Service status
        </div>
        <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
          Nexora AI system status
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-slate-300">
          Check whether the Nexora AI backend is responding right now.
        </p>

        <div
          className="mt-10 rounded-2xl border border-white/10 bg-white/[0.035] p-6 sm:p-8"
          aria-live="polite"
        >
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${
                isChecking
                  ? 'bg-slate-300/10 text-slate-200'
                  : isOnline
                    ? 'bg-emerald-300/10 text-emerald-200'
                    : 'bg-rose-300/10 text-rose-200'
              }`}>
                <StatusIcon className={`h-6 w-6 ${isChecking ? 'animate-spin' : ''}`} />
              </div>
              <div>
                <p className="text-lg font-semibold text-white">{health.message}</p>
                <p className="mt-1 text-sm text-slate-400">
                  {health.checkedAt
                    ? `Last checked ${health.checkedAt.toLocaleTimeString()}`
                    : 'A check is in progress.'}
                </p>
                {health.error && <p className="mt-2 break-words text-sm text-rose-300">{health.error}</p>}
              </div>
            </div>
            <Button
              type="button"
              onClick={checkStatus}
              disabled={isChecking}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/[0.06] disabled:cursor-wait disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${isChecking ? 'animate-spin' : ''}`} />
              Check again
            </Button>
          </div>
        </div>

        <p className="mt-6 text-sm leading-6 text-slate-400">
          This check covers backend HTTP reachability only. It does not verify database availability,
          AI provider keys, billing, or newsletter delivery.
        </p>
      </section>
    </PublicInfoLayout>
  );
};

export default Status;
