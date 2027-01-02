import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  Loader2,
  Lock,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Users,
  X
} from 'lucide-react';
import { useAuth } from '@clerk/clerk-react';
import toast from 'react-hot-toast';
import api, { logApiFailure } from '../config/api';

const ACCESS_OPTIONS = [
  {
    id: 'private',
    label: 'Private',
    desc: 'Only you can open or edit this workflow.',
    Icon: Lock
  },
  {
    id: 'view',
    label: 'View Only',
    desc: 'Signed-in guests see live cursors and updates, read-only.',
    Icon: Eye
  },
  {
    id: 'edit',
    label: 'Can Edit',
    desc: 'Signed-in guests can drag, edit, add nodes, and save.',
    Icon: Pencil
  }
];

const ShareRoomModal = ({ isOpen, onClose, workflowId, workflowTitle, participantCount = 0 }) => {
  const { getToken } = useAuth();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [accessRole, setAccessRole] = useState('private');
  const [shareUrl, setShareUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const loadShareState = useCallback(async () => {
    if (!workflowId) return;
    setLoading(true);
    setError('');
    try {
      const token = await getToken();
      const response = await api.get(`/api/workflows/${workflowId}/access`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data?.success) {
        setAccessRole(response.data.accessRole || 'private');
        setShareUrl(response.data.shareUrl || '');
      }
    } catch (err) {
      logApiFailure('Load share settings failed:', err);
      setError(err.response?.data?.message || 'Could not load share settings.');
    } finally {
      setLoading(false);
    }
  }, [getToken, workflowId]);

  useEffect(() => {
    if (isOpen && workflowId) {
      setCopied(false);
      loadShareState();
    }
  }, [isOpen, workflowId, loadShareState]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleEsc = (event) => {
      if (event.key === 'Escape' && !saving && !rotating) onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose, rotating, saving]);

  if (!isOpen) return null;

  const updateShareSettings = async (nextRole, { rotateToken = false } = {}) => {
    if (!workflowId) return;
    if (rotateToken) setRotating(true);
    else setSaving(true);
    setError('');

    try {
      const token = await getToken();
      const response = await api.post(
        `/api/workflows/${workflowId}/share`,
        { accessRole: nextRole, rotateToken },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!response.data?.success) {
        throw new Error(response.data?.message || 'Could not update share settings.');
      }

      setAccessRole(response.data.accessRole);
      setShareUrl(response.data.shareUrl || '');
      setCopied(false);

      const kicked = response.data.kickedGuests || 0;
      if (rotateToken) {
        toast.success(
          kicked > 0
            ? `Link regenerated. ${kicked} guest${kicked === 1 ? '' : 's'} disconnected.`
            : 'Invite link revoked and regenerated.'
        );
      } else if (nextRole === 'private') {
        toast.success(
          kicked > 0
            ? `Set to Private. ${kicked} guest${kicked === 1 ? '' : 's'} disconnected.`
            : 'Workflow is now private.'
        );
      } else {
        toast.success(
          nextRole === 'edit' ? 'Anyone with the link can edit.' : 'Anyone with the link can view.'
        );
      }
    } catch (err) {
      logApiFailure('Update share settings failed:', err);
      const message = err.response?.data?.message || err.message || 'Could not update sharing.';
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
      setRotating(false);
    }
  };

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success('Invite link copied!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Copy failed. Please select and copy the URL manually.');
    }
  };

  const activeMeta = ACCESS_OPTIONS.find((opt) => opt.id === accessRole) || ACCESS_OPTIONS[0];
  const isBusy = loading || saving || rotating;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-room-modal-title"
      onClick={() => {
        if (!saving && !rotating) onClose();
      }}
    >
      <div
        className="cf-modal relative w-full max-w-md rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="cf-divider-border flex items-start justify-between gap-3 border-b px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 cf-muted shrink-0" />
              <h2 id="share-room-modal-title" className="cf-title text-sm font-semibold tracking-tight">
                Share Live Canvas
              </h2>
            </div>
            <p className="cf-muted mt-1 truncate text-xs">
              {workflowTitle || 'Architecture Workflow'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving || rotating}
            aria-label="Close share dialog"
            className="cf-tab-inactive flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition cursor-pointer disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {error && (
            <div className="rounded-xl border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-500">
              {error}
            </div>
          )}

          {/* Access Level Segmented Control */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="cf-muted text-[11px] font-semibold uppercase tracking-wider">
                Access Level
              </span>
              {participantCount > 1 && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  {participantCount} live
                </span>
              )}
            </div>

            <div className="cf-segmented grid grid-cols-3 gap-1 rounded-xl p-1">
              {ACCESS_OPTIONS.map(({ id, label, Icon }) => {
                const selected = accessRole === id;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={isBusy}
                    aria-pressed={selected}
                    onClick={() => updateShareSettings(id)}
                    className={`flex h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium whitespace-nowrap transition cursor-pointer disabled:opacity-60 ${
                      selected ? 'cf-charcoal-pill' : 'cf-tab-inactive'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <p className="cf-muted flex items-center gap-1.5 text-xs leading-relaxed">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>{activeMeta.desc}</span>
            </p>
          </div>

          {/* Invite URL Box */}
          <div className="space-y-2">
            <span className="cf-muted block text-[11px] font-semibold uppercase tracking-wider">
              Invite Link
            </span>
            {loading ? (
              <div className="cf-input flex h-10 items-center gap-2 rounded-xl px-3 text-xs cf-muted">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Loading share link…</span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={
                    accessRole === 'private'
                      ? 'Set access to View Only or Can Edit to enable link'
                      : shareUrl || 'Generating link...'
                  }
                  onFocus={(e) => {
                    if (accessRole !== 'private' && shareUrl) e.target.select();
                  }}
                  aria-label="Workflow invite URL"
                  className="cf-input h-10 min-w-0 flex-1 rounded-xl px-3 font-mono text-[11.5px] outline-none disabled:opacity-60"
                  disabled={accessRole === 'private'}
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  disabled={isBusy || accessRole === 'private' || !shareUrl}
                  className="cf-charcoal-btn inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium whitespace-nowrap transition cursor-pointer disabled:opacity-45"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Copied!' : 'Copy Link'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Revoke & Regenerate Action */}
          <div className="cf-divider-border flex items-center justify-between gap-3 border-t pt-4">
            <p className="cf-muted text-[11px] leading-snug">
              Rotating disconnects existing guests immediately.
            </p>
            <button
              type="button"
              disabled={isBusy || accessRole === 'private'}
              onClick={() => updateShareSettings(accessRole, { rotateToken: true })}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-rose-500/35 px-3 text-xs font-medium text-rose-500 whitespace-nowrap transition hover:border-rose-500/65 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {rotating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>Revoke &amp; Regenerate</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ShareRoomModal;
