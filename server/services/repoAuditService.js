import { z } from "zod";
import { generateJsonCompletion } from "./aiService.js";
import { extractJsonFromAiResponse } from "../schemas/workflow.schema.js";

const findingSchema = z.object({
  title: z.string().trim().min(1).max(120),
  severity: z.enum(["high", "medium", "low"]).catch("medium"),
  evidence: z.string().trim().max(260).default(""),
  recommendation: z.string().trim().min(1).max(320)
});

const refactorSuggestionSchema = z.object({
  title: z.string().trim().min(1).max(120),
  priority: z.enum(["high", "medium", "low"]).catch("medium"),
  target: z.string().trim().max(180).default(""),
  recommendation: z.string().trim().min(1).max(320)
});

const normalizeStringOrFinding = (item, kind) => {
  if (typeof item === "string" && item.trim()) {
    const clean = item.trim().slice(0, 320);
    return kind === "refactor"
      ? { title: clean.slice(0, 90), priority: "medium", target: "", recommendation: clean }
      : { title: clean.slice(0, 90), severity: "medium", evidence: "", recommendation: clean };
  }
  if (item && typeof item === "object") {
    return item;
  }
  return null;
};

export const repoAuditSchema = z.object({
  summary: z.string().trim().min(1).max(600),
  bottlenecks: z
    .array(z.preprocess((v) => normalizeStringOrFinding(v, "finding"), findingSchema))
    .max(8)
    .default([]),
  securityFindings: z
    .array(z.preprocess((v) => normalizeStringOrFinding(v, "finding"), findingSchema))
    .max(8)
    .default([]),
  refactorSuggestions: z
    .array(z.preprocess((v) => normalizeStringOrFinding(v, "refactor"), refactorSuggestionSchema))
    .max(8)
    .default([])
});

/**
 * Builds the compact deterministic summary JSON sent to the LLM.
 * Explicitly NEVER includes raw source file contents.
 */
export const buildCompactAuditPayload = ({ repoMeta = {}, stack = [], routes = [], metrics = {} }) => ({
  repo: {
    fullName: repoMeta.fullName || repoMeta.repo || "",
    branch: repoMeta.branch || "",
    description: typeof repoMeta.description === "string" ? repoMeta.description.slice(0, 200) : "",
    language: repoMeta.language || "",
    totalTrackedFiles: Number(repoMeta.totalTrackedFiles) || 0,
    treeTruncated: Boolean(repoMeta.treeTruncated)
  },
  techStack: stack.slice(0, 30).map((item) => ({
    name: item.name,
    category: item.category
  })),
  layerCounts: metrics.layerCounts || {},
  routes: routes.slice(0, 40).map((r) => ({
    method: r.method,
    path: r.path,
    file: r.file
  })),
  metrics: {
    filesAnalyzed: Number(metrics.filesAnalyzed) || 0,
    codeFilesParsed: Number(metrics.codeFilesParsed) || 0,
    dependencyEdges: Number(metrics.dependencyEdges) || 0,
    circularDependencies: (metrics.circularDependencies || []).slice(0, 10),
    hubFiles: (metrics.hubFiles || []).slice(0, 8),
    orphanCount: Array.isArray(metrics.orphanFiles) ? metrics.orphanFiles.length : 0,
    hygieneFlags: (metrics.hygieneFlags || []).slice(0, 12).map((flag) => ({
      id: flag.id,
      severity: flag.severity,
      title: flag.title,
      file: flag.file || undefined,
      line: flag.line || undefined
    }))
  }
});

const buildAuditMessages = (compactSummary) => [
  {
    role: "system",
    content: `You are a Staff Software Architect auditing a deterministic static-analysis summary of a GitHub repository.
Analyze ONLY the provided JSON summary (do not hallucinate unseen code or file contents).
Return STRICT RAW JSON ONLY (no markdown fences, no commentary) matching this exact schema:
{
  "summary": "2-3 concise sentences summarizing architecture shape, coupling, and readiness.",
  "bottlenecks": [
    { "title": "Short title", "severity": "high|medium|low", "evidence": "Reference metric/file/cycle", "recommendation": "Actionable fix" }
  ],
  "securityFindings": [
    { "title": "Short title", "severity": "high|medium|low", "evidence": "Reference hygiene flag or route", "recommendation": "Actionable mitigation" }
  ],
  "refactorSuggestions": [
    { "title": "Short title", "priority": "high|medium|low", "target": "File path or layer", "recommendation": "Actionable refactor" }
  ]
}
Keep arrays concise (0-4 high-signal items each). If no issues exist for a section, return [].`
  },
  {
    role: "user",
    content: `Deterministic repository analysis summary:\n${JSON.stringify(compactSummary)}`
  }
];

/**
 * Optional, strictly non-blocking AI architecture & security audit.
 * Uses Gemini -> OpenRouter -> OpenAI fallback via aiService.js.
 * On any failure or timeout, returns { audit: null, auditStatus: "unavailable" }.
 */
export const runRepoAudit = async (
  analysisSummary,
  options = {}
) => {
  const {
    timeoutMs = 14000,
    generateCompletion = generateJsonCompletion
  } = options;

  try {
    const compactPayload = buildCompactAuditPayload(analysisSummary);
    const messages = buildAuditMessages(compactPayload);

    const aiResult = await generateCompletion(messages, {
      temperature: 0.2,
      maxTokens: 1100,
      timeoutMs
    });

    if (!aiResult?.success || !aiResult.content) {
      return {
        audit: null,
        auditStatus: "unavailable",
        auditProvider: null
      };
    }

    const extracted = extractJsonFromAiResponse(aiResult.content);
    if (!extracted) {
      return {
        audit: null,
        auditStatus: "unavailable",
        auditProvider: null
      };
    }

    const parsedJson = JSON.parse(extracted);
    const validated = repoAuditSchema.safeParse(parsedJson);
    if (!validated.success) {
      console.warn("[RepoAudit] invalid audit JSON schema; falling back to unavailable.");
      return {
        audit: null,
        auditStatus: "unavailable",
        auditProvider: null
      };
    }

    return {
      audit: validated.data,
      auditStatus: "available",
      auditProvider: aiResult.meta?.provider || null
    };
  } catch (error) {
    console.warn("[RepoAudit] skipped:", error?.code || error?.name || "UNKNOWN_ERROR");
    return {
      audit: null,
      auditStatus: "unavailable",
      auditProvider: null
    };
  }
};
