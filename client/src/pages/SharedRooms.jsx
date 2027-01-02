import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Copy,
  GitBranch,
  Link2,
  Loader2,
  Radio,
  Settings2,
  Workflow
} from 'lucide-react';
import { useAuth } from '@clerk/clerk-react';
import toast from 'react-hot-toast';
import ShareRoomModal from '../components/ShareRoomModal';
import api, { logApiFailure } from '../config/api';
import { parseInviteLink } from '../utils/parseInviteLink';

const formatUpdatedAt = (isoValue) => {
  if (!isoValue) return '—';
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const SharedRooms = () => {
  const navigate = useNavigate();
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const outletContext = useOutletContext() || {};
  const { refreshSharedLiveCount } = outletContext;

  const [tab, setTab] = useState('owned'); // 'owned' | 'joined'
  const [sharedByMe, setSharedByMe] = useState([]);
  const [joinedRooms, setJoinedRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [joinLink, setJoinLink] = useState('');
  const [joinError, setJoinError] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [manageRoom, setManageRoom] = useState(null);

  const loadRooms = useCallback(async () => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const token = await getToken();
      const { data } = await api.get('/api/workflows/shared', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!data?.success) {
        throw new Error(data?.message || 'Could not load shared rooms.');
      }
      setSharedByMe(Array.isArray(data.sharedByMe) ? data.sharedByMe : []);
      setJoinedRooms(Array.isArray(data.joinedRooms) ? data.joinedRooms : []);
      refreshSharedLiveCount?.();
    } catch (err) {
      logApiFailure('Shared rooms fetch failed:', err);
      setError(err.response?.data?.message || 'Could not load shared rooms right now.');
    } finally {
      setLoading(false);
    }
  }, [getToken, isLoaded, isSignedIn, refreshSharedLiveCount]);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  const handleJoinSubmit = (event) => {
    event.preventDefault();
    const result = parseInviteLink(joinLink);
    if (result.error) {
      setJoinError(result.error);
      return;
    }
    setJoinError('');
    navigate(result.targetPath);
  };

  const handleCopyLink = async (room) => {
    const shareUrl = room.shareUrl || `${window.location.origin}/codeflow/${room.id}?invite=${encodeURIComponent(room.invite_token)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(room.id);
      toast.success('Invite link copied!');
      setTimeout(() => setCopiedId((curr) => (curr === room.id ? null : curr)), 2000);
    } catch {
      toast.error('Copy failed. Please copy manually.');
    }
  };

  const handleOpenRoom = (room) => {
    if (tab === 'owned') {
      navigate(`/codeflow/${room.id}`);
      return;
    }
    navigate(`/codeflow/${room.id}?invite=${encodeURIComponent(room.invite_token)}`);
  };

  const rooms = tab === 'owned' ? sharedByMe : joinedRooms;

  return (
    <div className="w-full space-y-6">
      {/* Header Row with Inline Join-by-Link */}
      <header className="cf-divider-border flex flex-col gap-4 border-b pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="cf-title text-2xl font-semibold tracking-tight sm:text-3xl">
            Shared Rooms
          </h1>
          <p className="cf-muted mt-1 text-sm">
            Manage active invite links and jump back into collaborative canvases.
          </p>
        </div>

        <form
          onSubmit={handleJoinSubmit}
          className="flex w-full flex-col gap-1.5 sm:max-w-md lg:w-auto lg:min-w-[380px]"
        >
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Link2 className="cf-muted pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2" />
              <input
                type="text"
                value={joinLink}
                onChange={(event) => {
                  setJoinLink(event.target.value);
                  if (joinError) setJoinError('');
                }}
                placeholder="Join by link..."
                aria-label="Room invite link"
                className="cf-input h-9 w-full rounded-lg pl-8 pr-3 font-mono text-xs outline-none transition"
              />
            </div>
            <button
              type="submit"
              className="cf-charcoal-btn inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap transition cursor-pointer"
            >
              Join
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {joinError && (
            <p className="text-[11px] text-rose-500">{joinError}</p>
          )}
        </form>
      </header>

      {/* Segmented Filter Tabs */}
      <div className="flex items-center justify-between gap-3">
        <div className="cf-segmented inline-flex items-center gap-1 rounded-xl p-1" role="tablist" aria-label="Shared rooms filter">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'owned'}
            onClick={() => setTab('owned')}
            className={`inline-flex h-8 items-center gap-2 rounded-lg px-3.5 !text-xs font-medium whitespace-nowrap transition cursor-pointer ${
              tab === 'owned' ? 'cf-charcoal-pill' : 'cf-tab-inactive'
            }`}
          >
            <span>Shared by Me</span>
            <span
              className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1.5 font-sans text-[10.5px] font-semibold leading-none tabular-nums"
              style={
                tab === 'owned'
                  ? { backgroundColor: 'rgba(255,255,255,0.16)', color: '#f4f4f5' }
                  : { backgroundColor: 'rgba(113,113,122,0.14)', color: 'inherit' }
              }
            >
              {sharedByMe.length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'joined'}
            onClick={() => setTab('joined')}
            className={`inline-flex h-8 items-center gap-2 rounded-lg px-3.5 !text-xs font-medium whitespace-nowrap transition cursor-pointer ${
              tab === 'joined' ? 'cf-charcoal-pill' : 'cf-tab-inactive'
            }`}
          >
            <span>Joined by Me</span>
            <span
              className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1.5 font-sans text-[10.5px] font-semibold leading-none tabular-nums"
              style={
                tab === 'joined'
                  ? { backgroundColor: 'rgba(255,255,255,0.16)', color: '#f4f4f5' }
                  : { backgroundColor: 'rgba(113,113,122,0.14)', color: 'inherit' }
              }
            >
              {joinedRooms.length}
            </span>
          </button>
        </div>
      </div>

      {/* Room List Card */}
      <section className="cf-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-14 text-xs cf-muted">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading shared rooms...</span>
          </div>
        ) : error ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm cf-muted">{error}</p>
            <button
              type="button"
              onClick={loadRooms}
              className="cf-control-btn mt-4 inline-flex h-8 items-center rounded-lg px-3 text-xs font-medium cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : rooms.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <div className="cf-divider-border mb-4 grid h-12 w-12 place-items-center rounded-2xl border">
              <Radio className="h-5 w-5 cf-muted" />
            </div>
            <p className="cf-title text-sm font-semibold">
              {tab === 'owned' ? 'No active shared rooms yet' : 'No joined rooms yet'}
            </p>
            <p className="cf-muted mt-1 max-w-sm text-xs leading-relaxed">
              {tab === 'owned'
                ? 'Open any CodeFlow blueprint and click Share to generate a View-Only or Can-Edit link.'
                : 'Paste a shared invite link above to collaborate on someone else’s live canvas.'}
            </p>
            <button
              type="button"
              onClick={() => navigate('/ai/codeflow')}
              className="cf-charcoal-btn mt-5 inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap transition cursor-pointer"
            >
              Open CodeFlow to Share a Blueprint
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
            {rooms.map((room) => {
              const isRepo = Boolean(room.is_repo_analysis);
              const isLive = (room.liveCount || 0) > 0;
              const isCopied = copiedId === room.id;

              return (
                <div
                  key={room.id}
                  className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3.5">
                    <span className="cf-divider-border grid h-9 w-9 shrink-0 place-items-center rounded-lg border">
                      {isRepo ? <GitBranch className="h-4 w-4 cf-muted" /> : <Workflow className="h-4 w-4 cf-muted" />}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="cf-title truncate text-sm font-semibold">
                          {room.title}
                        </span>
                        <span className="cf-version-badge shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold">
                          {isRepo ? 'GitHub AST' : 'Idea'}
                        </span>
                        <span className="cf-version-badge shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold">
                          {room.access_role === 'edit' ? 'Can Edit' : 'View Only'}
                        </span>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                            isLive
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                              : 'cf-divider-border cf-muted'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isLive ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-400 dark:bg-zinc-600'
                            }`}
                          />
                          {isLive ? `${room.liveCount} online` : 'Idle'}
                        </span>
                      </div>
                      <p className="cf-muted mt-0.5 text-[11px]">
                        Updated {formatUpdatedAt(room.updated_at)}
                      </p>
                    </div>
                  </div>

                  {/* Uniform h-8 zero-wrap actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0 lg:flex-nowrap">
                    <button
                      type="button"
                      onClick={() => handleOpenRoom(room)}
                      className="cf-charcoal-btn inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition cursor-pointer"
                    >
                      Open Room
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyLink(room)}
                      className="cf-control-btn inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition cursor-pointer"
                    >
                      {isCopied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                      {isCopied ? 'Copied!' : 'Copy Link'}
                    </button>

                    {tab === 'owned' && (
                      <button
                        type="button"
                        onClick={() => setManageRoom(room)}
                        className="cf-control-btn inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition cursor-pointer"
                      >
                        <Settings2 className="h-3.5 w-3.5" />
                        Manage
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ShareRoomModal
        isOpen={Boolean(manageRoom)}
        onClose={() => {
          setManageRoom(null);
          loadRooms();
        }}
        workflowId={manageRoom?.id}
        workflowTitle={manageRoom?.title}
        participantCount={manageRoom?.liveCount || 0}
      />
    </div>
  );
};

export default SharedRooms;
