import React, { useState } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  CreditCard,
  FileText,
  Image as ImageIcon,
  Loader2,
  MessageSquare,
  Shield,
  Trash2,
  Workflow,
  X
} from 'lucide-react';
import toast from 'react-hot-toast';
import axios from 'axios';
import { API_BASE_URL, logApiFailure } from '../config/api';

const formatRelativeTime = (value) => {
  if (!value) return '—';
  const ms = Date.now() - new Date(value).getTime();
  if (Number.isNaN(ms)) return '—';
  const sec = Math.max(0, Math.floor(ms / 1000));
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  return `${day}d ago`;
};

const SUB_TABS = [
  { id: 'timeline', label: 'Timeline', Icon: Clock },
  { id: 'chats', label: 'Chats', Icon: MessageSquare },
  { id: 'codeflows', label: 'CodeFlows', Icon: Workflow },
  { id: 'media', label: 'Media & Resumes', Icon: ImageIcon },
  { id: 'controls', label: 'Quick Controls', Icon: Shield }
];

const UserInspectorDrawer = ({
  isOpen,
  loading,
  dossier,
  onClose,
  getAuthConfig,
  onRefreshDossier,
  onUserUpdated
}) => {
  const [subTab, setSubTab] = useState('timeline');
  const [customAmount, setCustomAmount] = useState('25');
  const [creditMode, setCreditMode] = useState('add');
  const [savingAction, setSavingAction] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [expandedEventId, setExpandedEventId] = useState(null);

  if (!isOpen) return null;

  const profile = dossier?.profile;
  const creditsBalance = dossier?.credits?.credits ?? 0;

  const handleCopyUserId = async () => {
    if (!profile?.id) return;
    try {
      await navigator.clipboard.writeText(profile.id);
      setCopiedId(true);
      toast.success('Copied userId');
      setTimeout(() => setCopiedId(false), 1500);
    } catch {
      toast.error('Failed to copy userId');
    }
  };

  const adjustCredits = async (mode, amount) => {
    if (!profile?.id) return;
    const numeric = Number(amount);
    if (!Number.isInteger(numeric) || numeric < 0) {
      toast.error('Enter a valid non-negative integer.');
      return;
    }

    setSavingAction(true);
    try {
      const cfg = await getAuthConfig();
      const { data } = await axios.patch(
        `${API_BASE_URL}/api/admin/users/${profile.id}/credits`,
        { mode, amount: numeric },
        cfg
      );
      if (data?.success) {
        toast.success(`Credits updated → ${data.credits}`);
        await onRefreshDossier(profile.id);
        onUserUpdated?.();
      }
    } catch (err) {
      logApiFailure('Admin credit adjustment failed:', err);
      toast.error(err.response?.data?.message || 'Failed to update credits.');
    } finally {
      setSavingAction(false);
    }
  };

  const updatePlanOrBan = async (payload, label) => {
    if (!profile?.id) return;
    setSavingAction(true);
    try {
      const cfg = await getAuthConfig();
      const { data } = await axios.patch(
        `${API_BASE_URL}/api/admin/users/${profile.id}/plan`,
        payload,
        cfg
      );
      if (data?.success) {
        toast.success(label);
        await onRefreshDossier(profile.id);
        onUserUpdated?.();
      }
    } catch (err) {
      logApiFailure('Admin plan update failed:', err);
      toast.error(err.response?.data?.message || 'Failed to update account.');
    } finally {
      setSavingAction(false);
    }
  };

  const handleDeleteWorkflow = async (workflowId) => {
    if (!window.confirm('Delete this user workflow permanently?')) return;
    setSavingAction(true);
    try {
      const cfg = await getAuthConfig();
      await axios.delete(`${API_BASE_URL}/api/admin/workflows/${workflowId}`, cfg);
      toast.success('Workflow deleted.');
      await onRefreshDossier(profile.id);
      onUserUpdated?.();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not delete workflow.');
    } finally {
      setSavingAction(false);
    }
  };

  const handleDeleteChat = async (chatId) => {
    if (!window.confirm('Delete this chat message permanently?')) return;
    setSavingAction(true);
    try {
      const cfg = await getAuthConfig();
      await axios.delete(`${API_BASE_URL}/api/admin/chats/${chatId}`, cfg);
      toast.success('Chat message deleted.');
      await onRefreshDossier(profile.id);
      onUserUpdated?.();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not delete chat.');
    } finally {
      setSavingAction(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
      <button
        type="button"
        aria-label="Close user inspector"
        onClick={onClose}
        className="flex-1 cursor-default"
      />
      <aside className="cf-modal flex h-full w-full max-w-2xl flex-col border-l shadow-2xl overflow-hidden">
        {/* Drawer Header */}
        <div className="cf-divider-border flex items-start justify-between gap-4 border-b px-5 py-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {profile?.imageUrl ? (
              <img
                src={profile.imageUrl}
                alt=""
                className="h-11 w-11 rounded-full object-cover border border-zinc-700/40 shrink-0"
              />
            ) : (
              <div className="grid h-11 w-11 place-items-center rounded-full bg-zinc-800 text-sm font-semibold text-white shrink-0">
                {(profile?.name || 'U')[0].toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="cf-title truncate text-base font-semibold">
                  {profile?.name || (loading ? 'Loading user...' : 'User Inspector')}
                </h2>
                {profile?.plan && (
                  <span className="cf-version-badge rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                    {profile.plan}
                  </span>
                )}
                {profile?.banned && (
                  <span className="rounded-full bg-rose-500/15 border border-rose-500/30 px-2 py-0.5 text-[10px] font-semibold uppercase text-rose-400">
                    Suspended
                  </span>
                )}
              </div>
              <p className="cf-muted truncate text-xs mt-0.5">{profile?.email || ''}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="cf-control-btn h-8 w-8 rounded-lg flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="cf-divider-border border-b px-4 py-2 overflow-x-auto shrink-0">
          <div className="cf-segmented inline-flex items-center gap-0.5 p-1 rounded-xl">
            {SUB_TABS.map(({ id, label, Icon }) => {
              const active = subTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSubTab(id)}
                  className={`flex items-center gap-1.5 h-7 px-3 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                    active ? 'cf-charcoal-pill' : 'cf-tab-inactive'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Drawer Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 gap-2 cf-muted">
              <Loader2 className="h-6 w-6 animate-spin" />
              <span className="text-xs">Loading user audit dossier...</span>
            </div>
          ) : !profile ? (
            <p className="cf-muted text-sm py-8 text-center">No dossier data available.</p>
          ) : (
            <>
              {/* Summary Strip */}
              <div className="grid grid-cols-3 gap-3">
                <div className="cf-card rounded-xl p-3">
                  <span className="cf-muted text-[10px] uppercase font-semibold tracking-wider block">Credits</span>
                  <span className="cf-title text-lg font-bold mt-0.5 block">{creditsBalance}</span>
                </div>
                <div className="cf-card rounded-xl p-3">
                  <span className="cf-muted text-[10px] uppercase font-semibold tracking-wider block">CodeFlows</span>
                  <span className="cf-title text-lg font-bold mt-0.5 block">{dossier.workflows?.length || 0}</span>
                </div>
                <div className="cf-card rounded-xl p-3">
                  <span className="cf-muted text-[10px] uppercase font-semibold tracking-wider block">Chats</span>
                  <span className="cf-title text-lg font-bold mt-0.5 block">{dossier.chats?.length || 0}</span>
                </div>
              </div>

              {/* TIMELINE */}
              {subTab === 'timeline' && (
                <div className="space-y-2">
                  {(dossier.timeline || []).length === 0 ? (
                    <p className="cf-muted text-xs italic py-6 text-center">No activity logged for this user yet.</p>
                  ) : (
                    dossier.timeline.map((event) => {
                      const expanded = expandedEventId === event.id;
                      return (
                        <div key={event.id} className="cf-card rounded-xl p-3 text-xs">
                          <button
                            type="button"
                            onClick={() => setExpandedEventId(expanded ? null : event.id)}
                            className="w-full flex items-start justify-between gap-3 text-left cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="cf-version-badge rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                                  {event.module}
                                </span>
                                <span className={`text-[10px] font-semibold uppercase ${
                                  event.status === 'success'
                                    ? 'text-emerald-500'
                                    : event.status === 'rate_limited'
                                      ? 'text-amber-500'
                                      : 'text-rose-500'
                                }`}>
                                  {event.status}
                                </span>
                              </div>
                              <p className="cf-title mt-1 font-medium leading-snug">{event.action}</p>
                            </div>
                            <span className="cf-muted shrink-0 text-[11px]">{formatRelativeTime(event.created_at)}</span>
                          </button>
                          {expanded && (
                            <pre className="cf-terminal-card cf-terminal-code mt-2.5 rounded-lg p-3 text-[11px] font-mono overflow-x-auto">
                              {JSON.stringify(event.metadata || {}, null, 2)}
                            </pre>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* CHATS */}
              {subTab === 'chats' && (
                <div className="space-y-3">
                  {(dossier.chats || []).length === 0 ? (
                    <p className="cf-muted text-xs italic py-6 text-center">No saved chat messages yet.</p>
                  ) : (
                    dossier.chats.map((chat) => (
                      <div key={chat.id} className="cf-card rounded-xl p-4 space-y-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {chat.provider && (
                              <span className="cf-version-badge rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase">
                                {chat.provider}
                              </span>
                            )}
                            <span className="cf-muted text-[11px]">{formatRelativeTime(chat.created_at)}</span>
                          </div>
                          <button
                            type="button"
                            disabled={savingAction}
                            onClick={() => handleDeleteChat(chat.id)}
                            className="cf-control-btn h-7 w-7 rounded-lg flex items-center justify-center hover:!text-rose-500 cursor-pointer"
                            title="Delete chat message"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="rounded-lg border cf-divider-border p-2.5">
                          <span className="cf-muted text-[10px] font-semibold uppercase tracking-wider block mb-1">User Prompt</span>
                          <p className="cf-title whitespace-pre-wrap leading-relaxed">{chat.prompt}</p>
                        </div>
                        <div className="rounded-lg border cf-divider-border p-2.5">
                          <span className="cf-muted text-[10px] font-semibold uppercase tracking-wider block mb-1">Assistant Response</span>
                          <p className="cf-muted whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">{chat.response}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* CODEFLOWS */}
              {subTab === 'codeflows' && (
                <div className="space-y-2.5">
                  {(dossier.workflows || []).length === 0 ? (
                    <p className="cf-muted text-xs italic py-6 text-center">No saved CodeFlow blueprints.</p>
                  ) : (
                    dossier.workflows.map((wf) => (
                      <div key={wf.id} className="cf-card rounded-xl p-3.5 flex items-start justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="cf-title font-semibold truncate">{wf.title}</span>
                            <span className="cf-version-badge rounded-full px-1.5 py-0.5 text-[10px] font-semibold">
                              v{wf.version}
                            </span>
                          </div>
                          <p className="cf-muted mt-1 line-clamp-2">{wf.prompt}</p>
                          <p className="cf-muted text-[10px] mt-1.5">
                            Updated {formatRelativeTime(wf.updated_at)} · {wf.workflow_data?.root?.children?.length || 0} phases
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={savingAction}
                          onClick={() => handleDeleteWorkflow(wf.id)}
                          className="cf-control-btn h-8 w-8 rounded-lg flex items-center justify-center shrink-0 hover:!text-rose-500 cursor-pointer"
                          title="Delete workflow"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* MEDIA & RESUMES */}
              {subTab === 'media' && (
                <div className="space-y-5 text-xs">
                  <div>
                    <h4 className="cf-muted text-[11px] font-semibold uppercase tracking-wider mb-2.5">
                      Generated Images ({(dossier.creations || []).filter((c) => c.type === 'image').length})
                    </h4>
                    <div className="grid grid-cols-2 gap-3">
                      {(dossier.creations || [])
                        .filter((c) => c.type === 'image')
                        .slice(0, 10)
                        .map((img) => (
                          <div key={img.id} className="cf-card rounded-xl overflow-hidden">
                            <img src={img.content} alt={img.prompt} className="h-28 w-full object-cover" />
                            <p className="cf-muted p-2 text-[11px] line-clamp-2">{img.prompt}</p>
                          </div>
                        ))}
                    </div>
                  </div>

                  <div>
                    <h4 className="cf-muted text-[11px] font-semibold uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5" /> Resume &amp; Article History
                    </h4>
                    <div className="space-y-2">
                      {(dossier.timeline || [])
                        .filter((e) => ['resume_review', 'resume_builder', 'bg_remove'].includes(e.module))
                        .map((e) => (
                          <div key={e.id} className="cf-card rounded-lg p-3 flex items-center justify-between gap-2">
                            <span className="cf-title font-medium truncate">{e.action}</span>
                            <span className="cf-muted shrink-0">{formatRelativeTime(e.created_at)}</span>
                          </div>
                        ))}
                      {(dossier.blogs || []).map((b) => (
                        <div key={b.id} className="cf-card rounded-lg p-3 flex items-center justify-between gap-2">
                          <span className="cf-title font-medium truncate">Blog: {b.title}</span>
                          <span className="cf-muted shrink-0">{b.views_count || 0} views</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* QUICK CONTROLS */}
              {subTab === 'controls' && (
                <div className="space-y-5 text-xs">
                  {/* Copy userId */}
                  <div className="cf-card rounded-xl p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="cf-muted text-[10px] font-semibold uppercase tracking-wider block">Clerk User ID</span>
                      <code className="cf-title font-mono text-xs break-all">{profile.id}</code>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyUserId}
                      className="cf-control-btn h-8 px-3 rounded-lg flex items-center gap-1.5 font-medium shrink-0 cursor-pointer"
                    >
                      {copiedId ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedId ? 'Copied' : 'Copy'}
                    </button>
                  </div>

                  {/* Credit Controls */}
                  <div className="cf-card rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="cf-title font-semibold flex items-center gap-1.5">
                        <Coins className="h-4 w-4 cf-muted" /> Credit Balance: {creditsBalance}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={savingAction}
                        onClick={() => adjustCredits('add', 10)}
                        className="cf-control-btn h-8 px-3 rounded-lg font-semibold cursor-pointer disabled:opacity-50"
                      >
                        +10
                      </button>
                      <button
                        type="button"
                        disabled={savingAction}
                        onClick={() => adjustCredits('add', 50)}
                        className="cf-control-btn h-8 px-3 rounded-lg font-semibold cursor-pointer disabled:opacity-50"
                      >
                        +50
                      </button>
                      <button
                        type="button"
                        disabled={savingAction}
                        onClick={() => adjustCredits('deduct', 10)}
                        className="cf-control-btn h-8 px-3 rounded-lg font-semibold cursor-pointer disabled:opacity-50"
                      >
                        -10
                      </button>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <select
                        value={creditMode}
                        onChange={(e) => setCreditMode(e.target.value)}
                        className="cf-input h-9 px-2.5 rounded-lg outline-none text-xs"
                      >
                        <option value="add">Add</option>
                        <option value="deduct">Deduct</option>
                        <option value="set">Set Exact</option>
                      </select>
                      <input
                        type="number"
                        min="0"
                        value={customAmount}
                        onChange={(e) => setCustomAmount(e.target.value)}
                        className="cf-input h-9 w-28 px-3 rounded-lg outline-none text-xs"
                      />
                      <button
                        type="button"
                        disabled={savingAction}
                        onClick={() => adjustCredits(creditMode, customAmount)}
                        className="cf-charcoal-btn h-9 px-4 rounded-lg font-medium cursor-pointer disabled:opacity-50"
                      >
                        Apply
                      </button>
                    </div>
                  </div>

                  {/* Plan & Suspension Controls */}
                  <div className="cf-card rounded-xl p-4 space-y-3">
                    <span className="cf-title font-semibold flex items-center gap-1.5">
                      <CreditCard className="h-4 w-4 cf-muted" /> Plan &amp; Account Status
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {['starter', 'professional', 'executive'].map((planOpt) => (
                        <button
                          key={planOpt}
                          type="button"
                          disabled={savingAction}
                          onClick={() => updatePlanOrBan({ plan: planOpt }, `Plan set to ${planOpt}`)}
                          className={`h-8 px-3 rounded-lg font-medium capitalize cursor-pointer disabled:opacity-50 ${
                            profile.plan === planOpt ? 'cf-charcoal-pill' : 'cf-control-btn'
                          }`}
                        >
                          {planOpt}
                        </button>
                      ))}
                    </div>
                    <div className="cf-divider-border border-t pt-3">
                      <button
                        type="button"
                        disabled={savingAction}
                        onClick={() =>
                          updatePlanOrBan(
                            { banned: !profile.banned },
                            profile.banned ? 'Account reactivated.' : 'Account suspended.'
                          )
                        }
                        className={`h-9 px-4 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                          profile.banned
                            ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                            : 'bg-rose-600/90 text-white hover:bg-rose-500'
                        }`}
                      >
                        {profile.banned ? (
                          <>
                            <CheckCircle2 className="h-4 w-4" /> Reactivate Account
                          </>
                        ) : (
                          <>
                            <Ban className="h-4 w-4" /> Suspend Account
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Payment History */}
                  <div className="cf-card rounded-xl p-4 space-y-2">
                    <span className="cf-title font-semibold block">Payment History</span>
                    {(dossier.payments?.subscriptions || []).length === 0 &&
                    (dossier.payments?.creditTopUps || []).length === 0 ? (
                      <p className="cf-muted italic">No payments recorded.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {(dossier.payments?.creditTopUps || []).map((p) => (
                          <div key={p.id} className="flex justify-between py-1 border-b cf-divider-border">
                            <span className="cf-title font-mono">{p.id}</span>
                            <span className="text-emerald-500 font-semibold">+{p.credits_added} credits</span>
                          </div>
                        ))}
                        {(dossier.payments?.subscriptions || []).map((p) => (
                          <div key={p.id} className="flex justify-between py-1 border-b cf-divider-border">
                            <span className="cf-title capitalize">{p.plan_id} Plan</span>
                            <span className="text-emerald-500 font-semibold">₹{p.amountInr}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
};

export default UserInspectorDrawer;
