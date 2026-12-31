import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@clerk/clerk-react';
import {
  ArrowRight,
  Clock,
  FolderOpen,
  History,
  Loader2,
  RefreshCw,
  Trash2,
  X
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { logApiFailure } from '../config/api';
import Button from './ui/Button';

const formatUpdatedAt = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const SavedWorkflowsList = ({
  workflows,
  loading,
  error,
  activeWorkflowId,
  openingId,
  deletingId,
  onRefresh,
  onOpen,
  onDelete
}) => {
  if (loading && workflows.length === 0) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-8 text-xs text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin text-indigo-300" />
        Loading saved workflows...
      </div>
    );
  }

  if (error && workflows.length === 0) {
    return (
      <div className="rounded-xl border border-rose-500/20 bg-rose-500/[0.06] px-4 py-6 text-center">
        <p className="text-xs text-rose-200">{error}</p>
        <Button
          type="button"
          onClick={onRefresh}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </Button>
      </div>
    );
  }

  if (workflows.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-white/[0.09] px-4 py-6 text-center">
        <p className="text-sm text-slate-400">No saved workflows yet.</p>
        <p className="mt-1 text-xs text-slate-500">Generated CodeFlow blueprints will appear here automatically.</p>
      </div>
    );
  }

  return (
    <ul className="space-y-2">
      {workflows.map((item) => {
        const isActive = activeWorkflowId === item.id;
        const isOpening = openingId === item.id;
        const isDeleting = deletingId === item.id;

        return (
          <li
            key={item.id}
            className={`group flex items-stretch gap-2 rounded-xl border p-2.5 transition ${
              isActive
                ? 'border-purple-500/40 bg-purple-950/20'
                : 'border-white/[0.07] bg-white/[0.02] hover:border-indigo-300/25 hover:bg-white/[0.05]'
            }`}
          >
            <button
              type="button"
              onClick={() => onOpen(item.id)}
              disabled={isOpening || isDeleting}
              className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left cursor-pointer disabled:opacity-60"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium text-slate-100">
                    {item.title || 'Untitled Workflow'}
                  </span>
                  <span className="shrink-0 rounded-full border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400">
                    v{item.version ?? 1}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-slate-400">
                  {item.prompt}
                </p>
                <span className="mt-1.5 inline-flex items-center gap-1 text-[10px] text-slate-500">
                  <Clock className="h-3 w-3" />
                  {formatUpdatedAt(item.updated_at)}
                </span>
              </div>
              {isOpening ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-indigo-300" />
              ) : (
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-slate-300" />
              )}
            </button>

            <Button
              type="button"
              onClick={() => onDelete(item)}
              disabled={isDeleting || isOpening}
              title="Delete workflow"
              aria-label={`Delete ${item.title || 'workflow'}`}
              className="flex shrink-0 items-center justify-center rounded-lg border border-transparent px-2.5 text-slate-500 transition hover:border-rose-500/25 hover:bg-rose-500/10 hover:text-rose-300 cursor-pointer disabled:opacity-50"
            >
              {isDeleting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
            </Button>
          </li>
        );
      })}
    </ul>
  );
};

const SavedWorkflowsPanel = ({
  variant = 'inline',
  isOpen = true,
  onClose,
  onSelectWorkflow,
  onWorkflowDeleted,
  activeWorkflowId = null
}) => {
  const { getToken, isSignedIn } = useAuth();
  const [workflows, setWorkflows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [openingId, setOpeningId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const fetchWorkflows = useCallback(async () => {
    if (!isSignedIn) return;
    setLoading(true);
    setError('');
    try {
      const token = await getToken();
      const response = await api.get('/api/workflows', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data?.success) {
        setWorkflows(Array.isArray(response.data.workflows) ? response.data.workflows : []);
      } else {
        setError(response.data?.message || 'Could not load saved workflows.');
      }
    } catch (err) {
      logApiFailure('Failed to fetch saved workflows:', err);
      setError(err.response?.data?.message || 'Could not load saved workflows.');
    } finally {
      setLoading(false);
    }
  }, [getToken, isSignedIn]);

  useEffect(() => {
    if (variant === 'inline' || isOpen) {
      fetchWorkflows();
    }
  }, [variant, isOpen, fetchWorkflows]);

  const handleOpen = async (id) => {
    setOpeningId(id);
    try {
      const token = await getToken();
      const response = await api.get(`/api/workflows/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data?.success && response.data.workflow) {
        onSelectWorkflow?.(response.data.workflow);
      } else {
        toast.error(response.data?.message || 'Workflow could not be loaded.');
      }
    } catch (err) {
      logApiFailure('Failed to open saved workflow:', err);
      toast.error(err.response?.data?.message || 'Failed to load workflow.');
    } finally {
      setOpeningId(null);
    }
  };

  const handleDelete = async (item) => {
    const previous = workflows;
    setDeletingId(item.id);
    setWorkflows((current) => current.filter((w) => w.id !== item.id));

    try {
      const token = await getToken();
      const response = await api.delete(`/api/workflows/${item.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data?.success) {
        toast.success('Workflow deleted.');
        onWorkflowDeleted?.(item.id);
      } else {
        setWorkflows(previous);
        toast.error(response.data?.message || 'Failed to delete workflow.');
      }
    } catch (err) {
      setWorkflows(previous);
      logApiFailure('Failed to delete workflow:', err);
      toast.error(err.response?.data?.message || 'Failed to delete workflow.');
    } finally {
      setDeletingId(null);
    }
  };

  if (variant === 'drawer') {
    if (!isOpen) return null;

    return (
      <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
        <button
          type="button"
          aria-label="Close saved workflows drawer"
          onClick={onClose}
          className="flex-1 cursor-default"
        />
        <aside className="flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#09090D] shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-purple-400" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                Saved Workflows
              </h2>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                onClick={fetchWorkflows}
                disabled={loading}
                title="Refresh saved workflows"
                className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-400 transition hover:text-white cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              </Button>
              <Button
                type="button"
                onClick={onClose}
                title="Close drawer"
                className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-400 transition hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            <SavedWorkflowsList
              workflows={workflows}
              loading={loading}
              error={error}
              activeWorkflowId={activeWorkflowId}
              openingId={openingId}
              deletingId={deletingId}
              onRefresh={fetchWorkflows}
              onOpen={handleOpen}
              onDelete={handleDelete}
            />
          </div>
        </aside>
      </div>
    );
  }

  return (
    <section
      aria-labelledby="saved-workflows-heading"
      className="rounded-2xl border border-white/[0.08] bg-[var(--surface)] p-4 sm:p-5"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FolderOpen className="h-4 w-4 text-indigo-300" />
          <h3 id="saved-workflows-heading" className="text-sm font-semibold text-slate-200">
            Saved Workflows
          </h3>
          {workflows.length > 0 && (
            <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-slate-400">
              {workflows.length}
            </span>
          )}
        </div>
        <Button
          type="button"
          onClick={fetchWorkflows}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] px-2.5 py-1 text-xs font-medium text-slate-400 transition hover:bg-white/[0.05] hover:text-slate-200 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <SavedWorkflowsList
        workflows={workflows}
        loading={loading}
        error={error}
        activeWorkflowId={activeWorkflowId}
        openingId={openingId}
        deletingId={deletingId}
        onRefresh={fetchWorkflows}
        onOpen={handleOpen}
        onDelete={handleDelete}
      />
    </section>
  );
};

export default SavedWorkflowsPanel;
