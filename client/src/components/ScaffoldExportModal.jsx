import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  Folder,
  FolderOpen,
  Github,
  Globe,
  Loader2,
  Lock,
  Package,
  ShieldCheck,
  X
} from 'lucide-react';
import { useAuth } from '@clerk/clerk-react';
import toast from 'react-hot-toast';
import api from '../config/api';

const formatBytes = (bytes) => {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  return `${(n / 1024).toFixed(1)} KB`;
};

const groupFilesByFolder = (files = []) => {
  const groups = {
    root: [],
    server: [],
    client: []
  };

  for (const file of files) {
    if (file.path.startsWith('server/')) {
      groups.server.push(file);
    } else if (file.path.startsWith('client/')) {
      groups.client.push(file);
    } else {
      groups.root.push(file);
    }
  }

  return [
    { key: 'root', label: 'Project Root', items: groups.root },
    { key: 'server', label: 'server/', items: groups.server },
    { key: 'client', label: 'client/', items: groups.client }
  ].filter((g) => g.items.length > 0);
};

const ScaffoldExportModal = ({
  isOpen,
  onClose,
  initialTab = 'zip',
  workflowId,
  workflowData,
  inviteToken
}) => {
  const { getToken } = useAuth();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [preview, setPreview] = useState(null);
  const [selectedPath, setSelectedPath] = useState('');
  const [copiedFile, setCopiedFile] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState({
    root: true,
    server: true,
    client: true
  });

  // ZIP state
  const [downloadingZip, setDownloadingZip] = useState(false);

  // GitHub state (token stays strictly in ephemeral component state, cleared on close/push)
  const [githubConnected, setGithubConnected] = useState(false);
  const [checkingGithub, setCheckingGithub] = useState(false);
  const [repoName, setRepoName] = useState('');
  const [description, setDescription] = useState('');
  const [isPrivate, setIsPrivate] = useState(true);
  const [githubToken, setGithubToken] = useState('');
  const [pushing, setPushing] = useState(false);
  const [pushStage, setPushStage] = useState('');
  const [pushError, setPushError] = useState('');
  const [pushResult, setPushResult] = useState(null);
  const [copiedClone, setCopiedClone] = useState(false);

  const loadPreviewAndStatus = useCallback(async () => {
    setLoadingPreview(true);
    setCheckingGithub(true);
    setPreviewError('');
    setPushError('');

    try {
      const authToken = await getToken();
      const headers = { Authorization: `Bearer ${authToken}` };
      const body = {
        ...(workflowId ? { workflowId } : {}),
        ...(workflowData ? { workflowData } : {}),
        ...(inviteToken ? { inviteToken } : {})
      };

      const [previewRes, ghStatusRes] = await Promise.allSettled([
        api.post('/api/scaffold/preview', body, { headers }),
        api.get('/api/scaffold/github-status', { headers })
      ]);

      if (previewRes.status === 'fulfilled' && previewRes.value.data?.success) {
        const data = previewRes.value.data;
        setPreview(data);
        setRepoName(data.projectSlug || 'nexora-starter-app');
        setDescription(data.description || '');
        const defaultFile =
          data.files?.find((f) => f.path === 'server/db/schema.sql') ||
          data.files?.find((f) => f.path === 'README.md') ||
          data.files?.[0];
        setSelectedPath(defaultFile?.path || '');
      } else {
        const err = previewRes.status === 'rejected' ? previewRes.reason : null;
        setPreviewError(
          err?.response?.data?.message || 'Could not synthesize starter project preview.'
        );
      }

      if (ghStatusRes.status === 'fulfilled' && ghStatusRes.value.data?.success) {
        setGithubConnected(Boolean(ghStatusRes.value.data.connected));
      } else {
        setGithubConnected(false);
      }
    } catch (err) {
      setPreviewError(err?.response?.data?.message || 'Failed to load scaffold preview.');
    } finally {
      setLoadingPreview(false);
      setCheckingGithub(false);
    }
  }, [getToken, inviteToken, workflowData, workflowId]);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setCopiedFile(false);
    setCopiedClone(false);
    setPushResult(null);
    setPushError('');
    setPushStage('');
    setGithubToken('');
    loadPreviewAndStatus();
  }, [isOpen, initialTab, loadPreviewAndStatus]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleEsc = (event) => {
      if (event.key === 'Escape' && !pushing && !downloadingZip) {
        setGithubToken('');
        onClose();
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [downloadingZip, isOpen, onClose, pushing]);

  const fileGroups = useMemo(() => groupFilesByFolder(preview?.files), [preview]);

  const activeFile = useMemo(
    () => preview?.files?.find((f) => f.path === selectedPath) || preview?.files?.[0] || null,
    [preview, selectedPath]
  );

  if (!isOpen) return null;

  const handleClose = () => {
    if (pushing || downloadingZip) return;
    setGithubToken('');
    onClose();
  };

  const handleCopyFile = async () => {
    if (!activeFile?.content) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedFile(true);
      toast.success(`Copied ${activeFile.path}`);
      setTimeout(() => setCopiedFile(false), 1800);
    } catch {
      toast.error('Copy failed.');
    }
  };

  const handleDownloadZip = async () => {
    if (downloadingZip) return;
    setDownloadingZip(true);
    try {
      const authToken = await getToken();
      const response = await api.post(
        '/api/scaffold/zip',
        {
          ...(workflowId ? { workflowId } : {}),
          ...(workflowData ? { workflowData } : {}),
          ...(inviteToken ? { inviteToken } : {})
        },
        {
          headers: { Authorization: `Bearer ${authToken}` },
          responseType: 'blob'
        }
      );

      const slug = preview?.projectSlug || 'nexora-starter-app';
      const blob = new Blob([response.data], { type: 'application/zip' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${slug}-starter.zip`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);

      const count = response.headers?.['x-file-count'] || preview?.fileCount || '';
      toast.success(
        count ? `Downloaded ${slug}-starter.zip (${count} files)` : `Downloaded ${slug}-starter.zip`
      );
    } catch {
      toast.error('Could not download starter ZIP.');
    } finally {
      setDownloadingZip(false);
    }
  };

  const handlePushToGitHub = async (event) => {
    event.preventDefault();
    if (pushing) return;

    const cleanRepo = repoName.trim();
    if (!cleanRepo) {
      setPushError('Enter a repository name.');
      return;
    }
    if (!githubConnected && !githubToken.trim()) {
      setPushError('Provide a one-time GitHub Personal Access Token with repo scope.');
      return;
    }

    setPushing(true);
    setPushError('');
    setPushResult(null);
    setPushStage('Creating repo...');

    const stageTimer = setTimeout(() => {
      const count = preview?.fileCount || 'scaffold';
      setPushStage(`Uploading ${count} files in 1 atomic commit...`);
    }, 1100);

    try {
      const authToken = await getToken();
      const payload = {
        ...(workflowId ? { workflowId } : {}),
        ...(workflowData ? { workflowData } : {}),
        ...(inviteToken ? { inviteToken } : {}),
        repoName: cleanRepo,
        description: description.trim(),
        isPrivate,
        ...(!githubConnected && githubToken.trim() ? { githubToken: githubToken.trim() } : {})
      };

      const response = await api.post('/api/scaffold/github', payload, {
        headers: { Authorization: `Bearer ${authToken}` }
      });

      if (!response.data?.success) {
        throw new Error(response.data?.message || 'Push failed.');
      }

      setGithubToken('');
      setPushResult(response.data);
      toast.success('Repository created with 1 atomic commit!');
    } catch (err) {
      const message =
        err?.response?.data?.message || 'Failed to push scaffold to GitHub. Check token scope.';
      setPushError(message);
    } finally {
      clearTimeout(stageTimer);
      setPushStage('');
      setPushing(false);
    }
  };

  const handleCopyClone = async () => {
    if (!pushResult?.cloneUrl) return;
    try {
      await navigator.clipboard.writeText(`git clone ${pushResult.cloneUrl}`);
      setCopiedClone(true);
      toast.success('Clone command copied!');
      setTimeout(() => setCopiedClone(false), 1800);
    } catch {
      toast.error('Copy failed.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scaffold-modal-title"
      onClick={handleClose}
    >
      <div
        className="cf-modal flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-200 shadow-2xl dark:border-zinc-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="cf-divider-border flex items-start justify-between gap-3 border-b px-5 py-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Package className="cf-muted h-4 w-4 shrink-0" />
              <h2 id="scaffold-modal-title" className="cf-title text-sm font-semibold tracking-tight">
                Export Runnable Code
              </h2>
              {preview?.fileCount ? (
                <span className="cf-version-badge rounded-full px-2 py-0.5 text-[10px] font-medium whitespace-nowrap">
                  {preview.fileCount} files · {formatBytes(preview.totalBytes)}
                </span>
              ) : null}
            </div>
            <p className="cf-muted mt-1 truncate text-xs">
              Deterministic starter workspace generated locally from your blueprint — zero LLM calls.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={pushing || downloadingZip}
            aria-label="Close export modal"
            className="cf-tab-inactive flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition cursor-pointer disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="cf-divider-border border-b px-5 py-3 shrink-0">
          <div className="cf-segmented inline-grid grid-cols-2 gap-1 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setActiveTab('zip')}
              aria-pressed={activeTab === 'zip'}
              className={`flex h-8 items-center justify-center gap-1.5 rounded-lg px-3 !text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                activeTab === 'zip' ? 'cf-charcoal-pill' : 'cf-tab-inactive'
              }`}
            >
              <Package className="h-3.5 w-3.5 shrink-0" />
              <span>Preview &amp; Download ZIP</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('github')}
              aria-pressed={activeTab === 'github'}
              className={`flex h-8 items-center justify-center gap-1.5 rounded-lg px-3 !text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                activeTab === 'github' ? 'cf-charcoal-pill' : 'cf-tab-inactive'
              }`}
            >
              <Github className="h-3.5 w-3.5 shrink-0" />
              <span>Push to GitHub</span>
            </button>
          </div>
        </div>

        {/* Body */}
        {loadingPreview ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2.5 py-20 text-xs cf-muted">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>Synthesizing deterministic starter project...</span>
          </div>
        ) : previewError ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <p className="text-xs text-rose-500">{previewError}</p>
            <button
              type="button"
              onClick={loadPreviewAndStatus}
              className="cf-control-btn h-8 rounded-lg px-3 !text-xs font-medium cursor-pointer"
            >
              Retry Preview
            </button>
          </div>
        ) : activeTab === 'zip' ? (
          <>
            <div className="flex min-h-[380px] flex-1 flex-col overflow-hidden md:flex-row">
              {/* Left pane: File Tree */}
              <aside className="cf-divider-border flex w-full shrink-0 flex-col border-b md:w-64 md:border-b-0 md:border-r">
                <div className="cf-divider-border flex items-center justify-between border-b px-3.5 py-2.5">
                  <span className="cf-muted text-[10px] font-semibold uppercase tracking-wider">
                    Files
                  </span>
                  <span className="cf-version-badge rounded-full px-2 py-0.5 text-[10px] font-medium">
                    {preview?.fileCount || 0}
                  </span>
                </div>
                <div className="max-h-48 overflow-y-auto p-2 md:max-h-none md:flex-1">
                  {fileGroups.map((group) => {
                    const isExpanded = expandedGroups[group.key] !== false;
                    return (
                      <div key={group.key} className="mb-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedGroups((prev) => ({
                              ...prev,
                              [group.key]: !isExpanded
                            }))
                          }
                          className="cf-muted flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-left text-[11px] font-semibold transition hover:bg-zinc-500/10 cursor-pointer"
                        >
                          {isExpanded ? (
                            <FolderOpen className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <Folder className="h-3.5 w-3.5 shrink-0" />
                          )}
                          <span className="truncate">{group.label}</span>
                        </button>
                        {isExpanded && (
                          <div className="mt-0.5 space-y-0.5 pl-2">
                            {group.items.map((file) => {
                              const isSelected = activeFile?.path === file.path;
                              const shortLabel =
                                group.key === 'root'
                                  ? file.path
                                  : file.path.replace(`${group.key}/`, '');
                              return (
                                <button
                                  key={file.path}
                                  type="button"
                                  onClick={() => {
                                    setSelectedPath(file.path);
                                    setCopiedFile(false);
                                  }}
                                  className={`flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left font-mono text-[11px] transition cursor-pointer ${
                                    isSelected
                                      ? 'cf-charcoal-pill'
                                      : 'cf-tab-inactive'
                                  }`}
                                >
                                  <FileCode2 className="h-3.5 w-3.5 shrink-0 opacity-75" />
                                  <span className="truncate">{shortLabel}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </aside>

              {/* Right pane: High-contrast terminal code preview */}
              <div className="flex min-w-0 flex-1 flex-col bg-[#09090B]">
                <div className="flex items-center justify-between gap-2 border-b border-zinc-800 px-4 py-2.5 shrink-0">
                  <span className="truncate font-mono text-[11.5px] text-zinc-300">
                    {activeFile?.path || 'No file selected'}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyFile}
                    disabled={!activeFile}
                    className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 !text-[11px] font-medium text-zinc-200 transition hover:bg-zinc-800 cursor-pointer disabled:opacity-40"
                  >
                    {copiedFile ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy File</span>
                      </>
                    )}
                  </button>
                </div>
                <pre
                  className="flex-1 overflow-auto p-4 text-[12px] leading-relaxed text-zinc-200"
                  style={{ fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace" }}
                >
                  <code>{activeFile?.content || ''}</code>
                </pre>
              </div>
            </div>

            {/* Footer CTA */}
            <div className="cf-divider-border flex items-center justify-between gap-3 border-t px-5 py-3.5 shrink-0">
              <span className="cf-muted truncate font-mono text-[11px]">
                {preview?.projectSlug}-starter.zip
              </span>
              <button
                type="button"
                onClick={handleDownloadZip}
                disabled={downloadingZip || !preview?.fileCount}
                className="cf-charcoal-btn inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-4 !text-xs font-medium whitespace-nowrap transition cursor-pointer disabled:opacity-55"
              >
                {downloadingZip ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Streaming ZIP...</span>
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5" />
                    <span>Download Starter ZIP ({preview?.fileCount || 0} files)</span>
                  </>
                )}
              </button>
            </div>
          </>
        ) : (
          <div className="flex-1 overflow-y-auto p-5">
            {pushResult ? (
              <div className="mx-auto max-w-lg space-y-4 py-6">
                <div className="cf-divider-border rounded-2xl border p-5 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500">
                      <Check className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="cf-title text-sm font-semibold">
                        Repository created in 1 atomic commit
                      </h3>
                      <p className="cf-muted mt-0.5 truncate text-xs">
                        {pushResult.fileCount} files committed to branch{' '}
                        <span className="font-mono">{pushResult.defaultBranch}</span>
                        {pushResult.commitSha ? (
                          <> · <span className="font-mono">{pushResult.commitSha.slice(0, 7)}</span></>
                        ) : null}
                      </p>
                    </div>
                  </div>

                  <a
                    href={pushResult.repoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="cf-charcoal-btn flex h-10 w-full items-center justify-center gap-2 rounded-xl !text-xs font-medium transition"
                  >
                    <Github className="h-4 w-4" />
                    <span>Open on GitHub</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>

                  <div className="space-y-1.5">
                    <span className="cf-muted block text-[10px] font-semibold uppercase tracking-wider">
                      Clone locally
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={`git clone ${pushResult.cloneUrl}`}
                        onFocus={(e) => e.target.select()}
                        className="cf-input h-9 min-w-0 flex-1 rounded-lg px-3 font-mono text-[11.5px] outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleCopyClone}
                        className="cf-control-btn inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 !text-xs font-medium cursor-pointer"
                      >
                        {copiedClone ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedClone ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handlePushToGitHub} className="mx-auto max-w-lg space-y-4">
                {pushError && (
                  <div className="rounded-xl border border-rose-500/35 px-3.5 py-2.5 text-xs text-rose-500">
                    {pushError}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="scaffold-repo-name" className="cf-muted block text-[11px] font-semibold uppercase tracking-wider">
                    Repository Name
                  </label>
                  <input
                    id="scaffold-repo-name"
                    type="text"
                    value={repoName}
                    onChange={(e) => setRepoName(e.target.value)}
                    placeholder="my-nexora-app"
                    disabled={pushing}
                    className="cf-input h-10 w-full rounded-xl px-3 font-mono text-xs outline-none transition"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="scaffold-repo-desc" className="cf-muted block text-[11px] font-semibold uppercase tracking-wider">
                    Description
                  </label>
                  <input
                    id="scaffold-repo-desc"
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Full-stack starter scaffold generated by Nexora AI"
                    disabled={pushing}
                    className="cf-input h-10 w-full rounded-xl px-3 text-xs outline-none transition"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="cf-muted block text-[11px] font-semibold uppercase tracking-wider">
                    Visibility
                  </span>
                  <div className="cf-segmented inline-grid grid-cols-2 gap-1 rounded-xl p-1">
                    <button
                      type="button"
                      disabled={pushing}
                      aria-pressed={isPrivate}
                      onClick={() => setIsPrivate(true)}
                      className={`flex h-8 items-center justify-center gap-1.5 rounded-lg px-3.5 !text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                        isPrivate ? 'cf-charcoal-pill' : 'cf-tab-inactive'
                      }`}
                    >
                      <Lock className="h-3.5 w-3.5" />
                      <span>Private</span>
                    </button>
                    <button
                      type="button"
                      disabled={pushing}
                      aria-pressed={!isPrivate}
                      onClick={() => setIsPrivate(false)}
                      className={`flex h-8 items-center justify-center gap-1.5 rounded-lg px-3.5 !text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                        !isPrivate ? 'cf-charcoal-pill' : 'cf-tab-inactive'
                      }`}
                    >
                      <Globe className="h-3.5 w-3.5" />
                      <span>Public</span>
                    </button>
                  </div>
                </div>

                {checkingGithub ? (
                  <div className="cf-muted flex items-center gap-2 text-xs">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Checking connected GitHub account...</span>
                  </div>
                ) : githubConnected ? (
                  <div className="cf-divider-border flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs cf-title">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-500" />
                    <span>Using your connected GitHub OAuth account.</span>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="scaffold-gh-token" className="cf-muted text-[11px] font-semibold uppercase tracking-wider">
                        GitHub Access Token
                      </label>
                      <a
                        href="https://github.com/settings/tokens/new?scopes=repo&description=Nexora+AI+Scaffold"
                        target="_blank"
                        rel="noreferrer"
                        className="cf-muted inline-flex items-center gap-1 text-[11px] underline underline-offset-2 transition hover:opacity-80"
                      >
                        <span>Create token (repo scope)</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                    <input
                      id="scaffold-gh-token"
                      type="password"
                      value={githubToken}
                      onChange={(e) => setGithubToken(e.target.value)}
                      autoComplete="off"
                      placeholder="ghp_... or github_pat_..."
                      disabled={pushing}
                      className="cf-input h-10 w-full rounded-xl px-3 font-mono text-xs outline-none transition"
                    />
                    <p className="cf-muted flex items-center gap-1.5 text-[11px] leading-snug">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                      <span>Used once to create &amp; push your repo. Never stored on our servers.</span>
                    </p>
                  </div>
                )}

                {pushing && pushStage && (
                  <div className="cf-divider-border flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs cf-title">
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                    <span>{pushStage}</span>
                  </div>
                )}

                <div className="cf-divider-border flex items-center justify-end gap-2 border-t pt-4">
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={pushing}
                    className="cf-control-btn h-9 rounded-lg px-3.5 !text-xs font-medium cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={pushing}
                    className="cf-charcoal-btn inline-flex h-9 items-center gap-1.5 rounded-lg px-4 !text-xs font-medium whitespace-nowrap transition cursor-pointer disabled:opacity-55"
                  >
                    {pushing ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Pushing...</span>
                      </>
                    ) : (
                      <>
                        <Github className="h-3.5 w-3.5" />
                        <span>Create &amp; Push Repo ({preview?.fileCount || 0} files)</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ScaffoldExportModal;
