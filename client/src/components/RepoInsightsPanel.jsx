import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCode2,
  GitBranch,
  GitFork,
  Layers,
  Network,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  Wrench
} from 'lucide-react';

const METHOD_BADGE_CLASSES = {
  GET: 'bg-emerald-500/12 text-emerald-500 border-emerald-500/25',
  POST: 'bg-blue-500/12 text-blue-500 border-blue-500/25',
  PUT: 'bg-amber-500/12 text-amber-500 border-amber-500/25',
  PATCH: 'bg-violet-500/12 text-violet-400 border-violet-500/25',
  DELETE: 'bg-rose-500/12 text-rose-500 border-rose-500/25'
};

const SEVERITY_BADGE_CLASSES = {
  high: 'bg-rose-500/12 text-rose-500 border-rose-500/25',
  medium: 'bg-amber-500/12 text-amber-500 border-amber-500/25',
  low: 'bg-zinc-500/15 text-zinc-400 border-zinc-500/25'
};

const RepoInsightsPanel = ({ repoAnalysis, compact = false }) => {
  const [routeFilter, setRouteFilter] = useState('');

  const repoMeta = repoAnalysis?.repoMeta || {};
  const stack = Array.isArray(repoAnalysis?.stack) ? repoAnalysis.stack : [];
  const routes = useMemo(
    () => (Array.isArray(repoAnalysis?.routes) ? repoAnalysis.routes : []),
    [repoAnalysis]
  );
  const metrics = repoAnalysis?.metrics || {};
  const audit = repoAnalysis?.audit || null;
  const auditStatus = repoAnalysis?.auditStatus || (audit ? 'available' : 'unavailable');
  const circularDependencies = Array.isArray(metrics.circularDependencies) ? metrics.circularDependencies : [];
  const hubFiles = Array.isArray(metrics.hubFiles) ? metrics.hubFiles : [];
  const orphanFiles = Array.isArray(metrics.orphanFiles) ? metrics.orphanFiles : [];
  const hygieneFlags = Array.isArray(metrics.hygieneFlags) ? metrics.hygieneFlags : [];
  const layerCounts = metrics.layerCounts && typeof metrics.layerCounts === 'object' ? metrics.layerCounts : {};

  const filteredRoutes = useMemo(() => {
    const query = routeFilter.trim().toLowerCase();
    if (!query) return routes;
    return routes.filter((route) =>
      `${route.method} ${route.path} ${route.file}`.toLowerCase().includes(query)
    );
  }, [routes, routeFilter]);

  if (!repoAnalysis) {
    return null;
  }

  // Compact collapsible sidebar summary mode
  if (compact) {
    return (
      <div className="space-y-4">
        <div className="rounded-xl border cf-divider-border p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="cf-title text-xs font-semibold truncate">
              {repoMeta.fullName || repoMeta.repo || 'Repository'}
            </span>
            {repoMeta.branch && (
              <span className="cf-version-badge rounded-full px-2 py-0.5 text-[10px] font-mono shrink-0">
                {repoMeta.branch}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="rounded-lg border cf-divider-border px-2.5 py-1.5">
              <span className="cf-muted block text-[10px]">Files Scanned</span>
              <span className="cf-title text-sm font-semibold">{metrics.filesAnalyzed ?? 0}</span>
            </div>
            <div className="rounded-lg border cf-divider-border px-2.5 py-1.5">
              <span className="cf-muted block text-[10px]">Analysis Time</span>
              <span className="cf-title text-sm font-semibold">{metrics.durationMs ?? 0}ms</span>
            </div>
            <div className="rounded-lg border cf-divider-border px-2.5 py-1.5">
              <span className="cf-muted block text-[10px]">REST Routes</span>
              <span className="cf-title text-sm font-semibold">{routes.length}</span>
            </div>
            <div className="rounded-lg border cf-divider-border px-2.5 py-1.5">
              <span className="cf-muted block text-[10px]">Cycles</span>
              <span className={`text-sm font-semibold ${circularDependencies.length > 0 ? 'text-amber-500' : 'cf-title'}`}>
                {circularDependencies.length}
              </span>
            </div>
          </div>
        </div>

        {stack.length > 0 && (
          <div className="space-y-1.5">
            <span className="cf-muted text-[10px] font-semibold uppercase tracking-wider">Tech Stack</span>
            <div className="flex flex-wrap gap-1.5">
              {stack.slice(0, 14).map((item, idx) => (
                <span key={`${item.name}-${idx}`} className="cf-version-badge rounded-full px-2 py-0.5 text-[10px] font-medium">
                  {item.name}
                </span>
              ))}
              {stack.length > 14 && (
                <span className="cf-muted text-[10px] self-center">+{stack.length - 14} more</span>
              )}
            </div>
          </div>
        )}

        {hubFiles.length > 0 && (
          <div className="space-y-1.5">
            <span className="cf-muted text-[10px] font-semibold uppercase tracking-wider">Top Hub Files</span>
            <ul className="space-y-1">
              {hubFiles.slice(0, 4).map((hub) => (
                <li key={hub.file} className="rounded-lg border cf-divider-border px-2.5 py-1.5 text-[11px]">
                  <p className="cf-title font-mono truncate" title={hub.file}>{hub.file}</p>
                  <p className="cf-muted text-[10px] mt-0.5">{hub.inDegree} in · {hub.outDegree} out</p>
                </li>
              ))}
            </ul>
          </div>
        )}

        {hygieneFlags.length > 0 && (
          <div className="space-y-1.5">
            <span className="cf-muted text-[10px] font-semibold uppercase tracking-wider">Hygiene Flags</span>
            <ul className="space-y-1">
              {hygieneFlags.slice(0, 4).map((flag, idx) => (
                <li key={flag.id || idx} className="rounded-lg border cf-divider-border px-2.5 py-1.5 text-[11px] flex items-start gap-2">
                  <span className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase border ${SEVERITY_BADGE_CLASSES[flag.severity] || SEVERITY_BADGE_CLASSES.low}`}>
                    {flag.severity}
                  </span>
                  <span className="cf-title leading-snug">{flag.title}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex-1 min-w-0 overflow-y-auto p-6 sm:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Repository Overview Banner */}
        <section className="cf-card rounded-2xl p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="cf-title text-xl font-semibold tracking-tight truncate">
                  {repoMeta.fullName || repoMeta.repo || 'Repository Insights'}
                </h2>
                {repoMeta.branch && (
                  <span className="cf-version-badge inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-mono">
                    <GitBranch className="h-3 w-3" />
                    {repoMeta.branch}
                  </span>
                )}
                <span className="cf-version-badge rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                  AST Static Analysis
                </span>
              </div>
              {repoMeta.description && (
                <p className="cf-muted text-sm leading-relaxed max-w-3xl">{repoMeta.description}</p>
              )}
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs cf-muted">
                {Number.isFinite(repoMeta.stars) && (
                  <span className="inline-flex items-center gap-1">
                    <Star className="h-3.5 w-3.5" />
                    {repoMeta.stars.toLocaleString()}
                  </span>
                )}
                {Number.isFinite(repoMeta.forks) && (
                  <span className="inline-flex items-center gap-1">
                    <GitFork className="h-3.5 w-3.5" />
                    {repoMeta.forks.toLocaleString()}
                  </span>
                )}
                {repoMeta.totalTrackedFiles > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <FileCode2 className="h-3.5 w-3.5" />
                    {metrics.filesAnalyzed ?? 0} of {repoMeta.totalTrackedFiles} tracked files scanned
                    {repoMeta.treeTruncated ? ' (tree truncated)' : ''}
                  </span>
                )}
              </div>
            </div>

            {repoMeta.htmlUrl && (
              <a
                href={repoMeta.htmlUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="cf-control-btn h-9 px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium shrink-0 transition"
              >
                Open on GitHub
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </section>

        {/* Deterministic Static Analysis KPIs */}
        <section className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {[
            { label: 'Files Scanned', value: metrics.filesAnalyzed ?? 0, icon: FileCode2 },
            { label: 'Analysis Time', value: `${metrics.durationMs ?? 0} ms`, icon: Clock },
            { label: 'AST Import Edges', value: metrics.dependencyEdges ?? 0, icon: Network },
            { label: 'REST Endpoints', value: routes.length, icon: Layers },
            {
              label: 'Circular Deps',
              value: circularDependencies.length,
              icon: RefreshCw,
              highlight: circularDependencies.length > 0
            }
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="cf-card rounded-2xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="cf-muted text-[11px] font-semibold uppercase tracking-wide">
                    {stat.label}
                  </span>
                  <Icon className="h-3.5 w-3.5 cf-muted shrink-0" />
                </div>
                <p className={`mt-2 text-2xl font-semibold tracking-tight ${stat.highlight ? 'text-amber-500' : 'cf-title'}`}>
                  {stat.value}
                </p>
              </div>
            );
          })}
        </section>

        {/* Detected Tech Stack Pills */}
        <section className="cf-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="cf-title text-sm font-semibold">Detected Tech Stack</h3>
            <span className="cf-muted text-xs">{stack.length} detected</span>
          </div>
          {stack.length === 0 ? (
            <p className="cf-muted text-xs">No package dependencies or infrastructure manifests detected.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {stack.map((item, idx) => (
                <span
                  key={`${item.name}-${idx}`}
                  title={`Source: ${item.source || 'package.json'}`}
                  className="cf-version-badge inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
                >
                  <span className="cf-title">{item.name}</span>
                  <span className="cf-muted text-[10px] uppercase tracking-wider">{item.category}</span>
                </span>
              ))}
            </div>
          )}
        </section>

        {/* Extracted REST Endpoints Table */}
        <section className="cf-card rounded-2xl overflow-hidden">
          <div className="cf-divider-border border-b px-5 py-3.5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <h3 className="cf-title text-sm font-semibold">Extracted REST Endpoints</h3>
              <span className="cf-version-badge rounded-full px-2 py-0.5 text-[10px] font-semibold">
                {routes.length}
              </span>
            </div>
            {routes.length > 5 && (
              <div className="relative w-full sm:w-64">
                <Search className="h-3.5 w-3.5 cf-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={routeFilter}
                  onChange={(e) => setRouteFilter(e.target.value)}
                  placeholder="Filter endpoints..."
                  className="cf-input w-full h-8 pl-8 pr-3 rounded-lg text-xs outline-none"
                />
              </div>
            )}
          </div>

          {filteredRoutes.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <p className="cf-muted text-xs">
                {routes.length === 0
                  ? 'No Express/Router HTTP route declarations were detected in the scanned files.'
                  : 'No endpoints match your filter.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[360px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 cf-toolbar border-b cf-divider-border">
                  <tr className="text-[10px] font-semibold uppercase tracking-wider cf-muted">
                    <th className="px-5 py-2.5 w-24">Method</th>
                    <th className="px-5 py-2.5">Path</th>
                    <th className="px-5 py-2.5">File</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/60 dark:divide-white/[0.06]">
                  {filteredRoutes.map((route, idx) => (
                    <tr key={`${route.method}-${route.path}-${route.file}-${idx}`} className="text-xs">
                      <td className="px-5 py-2.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center justify-center rounded-md border px-2 py-0.5 text-[10px] font-mono font-semibold ${
                            METHOD_BADGE_CLASSES[route.method] || SEVERITY_BADGE_CLASSES.low
                          }`}
                        >
                          {route.method}
                        </span>
                      </td>
                      <td className="px-5 py-2.5 font-mono cf-title whitespace-nowrap">
                        {route.path}
                      </td>
                      <td className="px-5 py-2.5 font-mono cf-muted whitespace-nowrap">
                        {route.file}
                        {route.line ? `:${route.line}` : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Static Analysis Graph Details: Circular Deps, Hub Files, Layers & Hygiene */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {/* Circular Dependencies & Orphan Summary */}
          <div className="cf-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="cf-title text-sm font-semibold flex items-center gap-2">
                <RefreshCw className="h-4 w-4 cf-muted" />
                Circular Dependencies
              </h3>
              <span className="cf-version-badge rounded-full px-2 py-0.5 text-[10px] font-semibold">
                {circularDependencies.length}
              </span>
            </div>

            {circularDependencies.length === 0 ? (
              <div className="flex items-center gap-2 rounded-xl border cf-divider-border px-3.5 py-3 text-xs cf-muted">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>No circular dependency cycles detected via DFS traversal.</span>
              </div>
            ) : (
              <ul className="space-y-2">
                {circularDependencies.map((cycle, idx) => (
                  <li
                    key={idx}
                    className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-3.5 py-2.5 text-xs font-mono leading-relaxed break-all cf-title"
                  >
                    {Array.isArray(cycle) ? cycle.join(' → ') : String(cycle)}
                  </li>
                ))}
              </ul>
            )}

            <div className="cf-divider-border border-t pt-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="cf-muted font-medium">Architectural Layer Distribution</span>
                <span className="cf-muted">Orphans: {orphanFiles.length}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(layerCounts)
                  .filter(([, count]) => count > 0)
                  .map(([layerName, count]) => (
                    <div key={layerName} className="rounded-lg border cf-divider-border px-3 py-1.5 flex items-center justify-between text-xs">
                      <span className="cf-muted truncate pr-2">{layerName}</span>
                      <span className="cf-title font-semibold">{count}</span>
                    </div>
                  ))}
              </div>
            </div>
          </div>

          {/* Top Coupled Hub Files */}
          <div className="cf-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="cf-title text-sm font-semibold flex items-center gap-2">
                <Activity className="h-4 w-4 cf-muted" />
                Top Coupled Hub Files
              </h3>
              <span className="cf-muted text-xs">Sorted by fan-in</span>
            </div>

            {hubFiles.length === 0 ? (
              <p className="cf-muted text-xs">No internal relative import edges resolved between scanned source files.</p>
            ) : (
              <div className="space-y-2">
                {hubFiles.map((hub) => (
                  <div key={hub.file} className="rounded-xl border cf-divider-border px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <span className="cf-title font-mono text-xs truncate" title={hub.file}>
                      {hub.file}
                    </span>
                    <div className="flex items-center gap-2 shrink-0 text-[11px] font-mono">
                      <span className="cf-version-badge rounded-md px-2 py-0.5" title="Imported by (fan-in)">
                        in: {hub.inDegree}
                      </span>
                      <span className="cf-muted" title="Imports (fan-out)">
                        out: {hub.outDegree}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {hygieneFlags.length > 0 && (
              <div className="cf-divider-border border-t pt-3 space-y-2">
                <h4 className="cf-muted text-[11px] font-semibold uppercase tracking-wider">
                  Deterministic Hygiene Flags
                </h4>
                <ul className="space-y-1.5">
                  {hygieneFlags.map((flag, idx) => (
                    <li key={flag.id || idx} className="rounded-lg border cf-divider-border px-3 py-2 text-xs space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className={`rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase ${SEVERITY_BADGE_CLASSES[flag.severity] || SEVERITY_BADGE_CLASSES.low}`}>
                          {flag.severity}
                        </span>
                        <span className="cf-title font-medium">{flag.title}</span>
                      </div>
                      <p className="cf-muted text-[11px] leading-relaxed">{flag.description}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        {/* Optional Non-Blocking AI Architecture & Security Audit */}
        <section className="cf-card rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="cf-title text-sm font-semibold flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 cf-muted" />
              AI Architecture &amp; Security Audit
            </h3>
            <span className="cf-version-badge rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
              {auditStatus === 'available' && repoAnalysis?.auditProvider
                ? `Summary audit · ${repoAnalysis.auditProvider}`
                : auditStatus === 'available'
                  ? 'Optional audit'
                  : 'Unavailable'}
            </span>
          </div>

          {!audit || auditStatus !== 'available' ? (
            <div className="rounded-xl border border-dashed cf-divider-border px-4 py-5 text-xs cf-muted">
              Optional AI audit is unavailable for this run. All deterministic AST metrics, routes, tech stack detections, and graph edges above were computed statically and are complete.
            </div>
          ) : (
            <div className="space-y-4">
              {audit.summary && (
                <div className="rounded-xl border cf-divider-border px-4 py-3.5 text-sm leading-relaxed cf-title">
                  {audit.summary}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Bottlenecks */}
                <div className="space-y-2.5">
                  <h4 className="cf-muted text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Bottlenecks ({audit.bottlenecks?.length || 0})
                  </h4>
                  {(audit.bottlenecks || []).length === 0 ? (
                    <p className="cf-muted text-xs rounded-xl border cf-divider-border p-3">No major bottlenecks flagged.</p>
                  ) : (
                    audit.bottlenecks.map((item, idx) => (
                      <article key={idx} className="rounded-xl border cf-divider-border p-3.5 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h5 className="cf-title text-xs font-semibold leading-snug">{item.title}</h5>
                          <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase ${SEVERITY_BADGE_CLASSES[item.severity] || SEVERITY_BADGE_CLASSES.medium}`}>
                            {item.severity}
                          </span>
                        </div>
                        {item.evidence && (
                          <p className="cf-muted text-[11px] font-mono break-words">{item.evidence}</p>
                        )}
                        <p className="cf-muted text-xs leading-relaxed">{item.recommendation}</p>
                      </article>
                    ))
                  )}
                </div>

                {/* Security Findings */}
                <div className="space-y-2.5">
                  <h4 className="cf-muted text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Security Findings ({audit.securityFindings?.length || 0})
                  </h4>
                  {(audit.securityFindings || []).length === 0 ? (
                    <p className="cf-muted text-xs rounded-xl border cf-divider-border p-3">No critical security issues flagged from summary.</p>
                  ) : (
                    audit.securityFindings.map((item, idx) => (
                      <article key={idx} className="rounded-xl border cf-divider-border p-3.5 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h5 className="cf-title text-xs font-semibold leading-snug">{item.title}</h5>
                          <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase ${SEVERITY_BADGE_CLASSES[item.severity] || SEVERITY_BADGE_CLASSES.medium}`}>
                            {item.severity}
                          </span>
                        </div>
                        {item.evidence && (
                          <p className="cf-muted text-[11px] font-mono break-words">{item.evidence}</p>
                        )}
                        <p className="cf-muted text-xs leading-relaxed">{item.recommendation}</p>
                      </article>
                    ))
                  )}
                </div>

                {/* Refactor Suggestions */}
                <div className="space-y-2.5">
                  <h4 className="cf-muted text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5">
                    <Wrench className="h-3.5 w-3.5" />
                    Refactor Suggestions ({audit.refactorSuggestions?.length || 0})
                  </h4>
                  {(audit.refactorSuggestions || []).length === 0 ? (
                    <p className="cf-muted text-xs rounded-xl border cf-divider-border p-3">No urgent refactors suggested.</p>
                  ) : (
                    audit.refactorSuggestions.map((item, idx) => (
                      <article key={idx} className="rounded-xl border cf-divider-border p-3.5 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h5 className="cf-title text-xs font-semibold leading-snug">{item.title}</h5>
                          <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase ${SEVERITY_BADGE_CLASSES[item.priority] || SEVERITY_BADGE_CLASSES.medium}`}>
                            {item.priority}
                          </span>
                        </div>
                        {item.target && (
                          <p className="cf-muted text-[11px] font-mono break-words">{item.target}</p>
                        )}
                        <p className="cf-muted text-xs leading-relaxed">{item.recommendation}</p>
                      </article>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default RepoInsightsPanel;
