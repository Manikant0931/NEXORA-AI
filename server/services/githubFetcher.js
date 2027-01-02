import "../env.js";
import axios from "axios";

export const MAX_SOURCE_FILES = 50;
export const MAX_FILE_SIZE_BYTES = 100 * 1024; // 100KB
export const FETCH_CONCURRENCY = 6;
export const PER_REQUEST_TIMEOUT_MS = 8000;

const GITHUB_API_BASE = "https://api.github.com";
const GITHUB_RAW_BASE = "https://raw.githubusercontent.com";

const IGNORED_DIRS = new Set([
  "node_modules",
  "dist",
  "build",
  ".git",
  "coverage",
  ".next",
  ".nuxt",
  ".vercel",
  "vendor",
  "__pycache__",
  "out",
  ".turbo",
  ".cache"
]);

const IGNORED_FILENAMES = new Set([
  "package-lock.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  "bun.lockb",
  "bun.lock",
  "composer.lock",
  "gemfile.lock",
  "cargo.lock",
  "poetry.lock",
  "shrinkwrap.yaml"
]);

const BINARY_OR_MEDIA_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".ico", ".bmp", ".tiff", ".avif",
  ".mp3", ".mp4", ".wav", ".ogg", ".mov", ".avi", ".mkv", ".webm", ".flac",
  ".pdf", ".zip", ".tar", ".gz", ".rar", ".7z", ".bz2",
  ".woff", ".woff2", ".ttf", ".otf", ".eot",
  ".exe", ".dll", ".so", ".dylib", ".bin", ".wasm", ".pyc", ".class", ".jar",
  ".db", ".sqlite", ".sqlite3", ".parquet", ".map", ".lock",
  ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx"
]);

const CODE_EXTENSIONS = new Set([".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs"]);

const OWNER_REPO_SEGMENT = /^[A-Za-z0-9._-]+$/;
const SAFE_BRANCH_PATTERN = /^[A-Za-z0-9._/-]+$/;

export class GitHubFetchError extends Error {
  constructor(message, status = 500, code = "GITHUB_FETCH_ERROR", details = null) {
    super(message);
    this.name = "GitHubFetchError";
    this.status = status;
    this.code = code;
    if (details) this.details = details;
  }
}

const getGitHubToken = () => {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token || /^(your_|placeholder)/i.test(token)) {
    return null;
  }
  return token;
};

const buildHeaders = ({ accept, includeAuth = true } = {}) => {
  const headers = {
    "User-Agent": "Nexora-AI-Repo-Analyzer/1.0"
  };
  if (accept) {
    headers.Accept = accept;
  }
  if (includeAuth) {
    const token = getGitHubToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }
  return headers;
};

const encodeBranchPath = (branch) =>
  String(branch)
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");

const encodeRepoFilePath = (filePath) =>
  String(filePath)
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");

/**
 * Parses and strictly validates a GitHub repository URL.
 * Supports:
 *   - https://github.com/owner/repo
 *   - https://github.com/owner/repo.git
 *   - https://github.com/owner/repo/tree/branch
 *   - https://github.com/owner/repo/tree/feature/sub-branch
 */
export const parseGitHubUrl = (rawUrl) => {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    throw new GitHubFetchError(
      "A valid GitHub repository URL is required (e.g. https://github.com/owner/repo).",
      400,
      "INVALID_GITHUB_URL"
    );
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new GitHubFetchError(
      "Invalid GitHub URL format. Expected https://github.com/owner/repo.",
      400,
      "INVALID_GITHUB_URL"
    );
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new GitHubFetchError(
      "Only http(s) GitHub repository URLs are supported.",
      400,
      "INVALID_GITHUB_URL"
    );
  }

  const hostname = parsed.hostname.toLowerCase();
  if (hostname !== "github.com" && hostname !== "www.github.com") {
    throw new GitHubFetchError(
      "URL must point to github.com (e.g. https://github.com/owner/repo).",
      400,
      "INVALID_GITHUB_URL"
    );
  }

  const segments = parsed.pathname
    .split("/")
    .filter(Boolean)
    .map((seg) => {
      try {
        return decodeURIComponent(seg);
      } catch {
        throw new GitHubFetchError("Invalid URL encoding in repository path.", 400, "INVALID_GITHUB_URL");
      }
    });

  if (segments.length < 2) {
    throw new GitHubFetchError(
      "GitHub URL must include both owner and repository name (https://github.com/owner/repo).",
      400,
      "INVALID_GITHUB_URL"
    );
  }

  const owner = segments[0];
  let repo = segments[1].replace(/\.git$/i, "");

  if (
    !owner ||
    !repo ||
    owner === "." ||
    owner === ".." ||
    repo === "." ||
    repo === ".." ||
    !OWNER_REPO_SEGMENT.test(owner) ||
    !OWNER_REPO_SEGMENT.test(repo)
  ) {
    throw new GitHubFetchError(
      "Invalid GitHub owner or repository name.",
      400,
      "INVALID_GITHUB_URL"
    );
  }

  let branch = null;
  if (segments.length > 2) {
    if (segments[2] === "tree") {
      const branchParts = segments.slice(3);
      if (branchParts.length === 0) {
        throw new GitHubFetchError(
          "GitHub tree URL is missing a branch name after /tree/.",
          400,
          "INVALID_GITHUB_URL"
        );
      }
      branch = branchParts.join("/");
      if (
        branch.includes("..") ||
        branch.startsWith("/") ||
        branch.endsWith("/") ||
        !SAFE_BRANCH_PATTERN.test(branch)
      ) {
        throw new GitHubFetchError("Invalid branch name in GitHub URL.", 400, "INVALID_GITHUB_URL");
      }
    } else if (segments[2] === "blob") {
      throw new GitHubFetchError(
        "Please provide a repository URL (or /tree/branch URL), not a single file /blob/ URL.",
        400,
        "INVALID_GITHUB_URL"
      );
    } else {
      throw new GitHubFetchError(
        "Unsupported GitHub URL path. Expected https://github.com/owner/repo or /tree/branch.",
        400,
        "INVALID_GITHUB_URL"
      );
    }
  }

  return {
    owner,
    repo,
    branch,
    canonicalUrl: `https://github.com/${owner}/${repo}`
  };
};

const validateOptionalBranch = (branch) => {
  if (branch === undefined || branch === null || branch === "") return null;
  if (typeof branch !== "string") {
    throw new GitHubFetchError("Branch must be a string.", 400, "INVALID_BRANCH");
  }
  const clean = branch.trim();
  if (!clean) return null;
  if (
    clean.length > 180 ||
    clean.includes("..") ||
    clean.startsWith("/") ||
    clean.endsWith("/") ||
    !SAFE_BRANCH_PATTERN.test(clean)
  ) {
    throw new GitHubFetchError("Invalid branch name.", 400, "INVALID_BRANCH");
  }
  return clean;
};

const getExtension = (filePath) => {
  const base = filePath.split("/").pop() || "";
  const dotIdx = base.lastIndexOf(".");
  return dotIdx > 0 ? base.slice(dotIdx).toLowerCase() : "";
};

const isIgnoredPath = (filePath) => {
  const parts = filePath.split("/");
  for (let i = 0; i < parts.length - 1; i += 1) {
    if (IGNORED_DIRS.has(parts[i].toLowerCase())) {
      return true;
    }
  }
  const filename = (parts[parts.length - 1] || "").toLowerCase();
  if (IGNORED_FILENAMES.has(filename)) {
    return true;
  }
  if (filename.endsWith(".min.js") || filename.endsWith(".min.css") || filename.endsWith(".d.ts")) {
    return true;
  }
  const ext = getExtension(filename);
  if (BINARY_OR_MEDIA_EXTENSIONS.has(ext)) {
    return true;
  }
  return false;
};

const isTestPath = (filePath) => {
  const lower = filePath.toLowerCase();
  return (
    /(^|\/)(__tests__|tests?|spec|e2e|cypress)\//.test(lower) ||
    /\.(test|spec)\.[jt]sx?$/.test(lower)
  );
};

const computeFilePriority = (item) => {
  const filePath = item.path;
  const lower = filePath.toLowerCase();
  const parts = lower.split("/");
  const base = parts[parts.length - 1];
  const ext = getExtension(base);
  const depth = parts.length - 1;

  // Tier 0: critical manifests, infra, DB schemas (highest priority)
  if (base === "package.json") {
    if (depth === 0) return 0;
    if (depth === 1 && ["client", "server", "frontend", "backend", "api", "web", "app"].includes(parts[0])) {
      return 1;
    }
    return 2;
  }
  if (base === "schema.prisma") return 3;
  if (base === "dockerfile" || base.startsWith("dockerfile.")) return 4;
  if (ext === ".sql") return 5;
  if (base === "docker-compose.yml" || base === "docker-compose.yaml") return 6;
  if (base === "vercel.json" || base === "prisma.config.ts" || base === "prisma.config.js") return 7;

  // Only prioritize JS/JSX/TS/TSX/MJS/CJS for source analysis beyond manifests
  if (!CODE_EXTENSIONS.has(ext)) return 999;

  // Deprioritize test files so the 50-file cap focuses on production architecture
  if (isTestPath(lower)) return 80 + depth;

  // Tier 1: Server entrypoints & backend core
  if (/^(server|app|index|main)\.[cm]?[jt]sx?$/.test(base) && depth <= 2) return 10 + depth;
  if (/(^|\/)(routes?|routers?)\//.test(lower)) return 15 + depth;
  if (/(^|\/)(controllers?|handlers?)\//.test(lower)) return 20 + depth;
  if (/(^|\/)(models?|schemas?|db|database|migrations?|repositories?|entities?)\//.test(lower)) return 24 + depth;
  if (/(^|\/)(middlewares?|configs?|config)\//.test(lower)) return 28 + depth;
  if (/(^|\/)(services?|usecases?|core|lib)\//.test(lower)) return 32 + depth;

  // Tier 2: Frontend entrypoints, pages, state, components
  if (/(^|\/)(src\/)?(app|main|router)\.[jt]sx?$/.test(lower)) return 36 + depth;
  if (/(^|\/)(pages?|views?|screens?)\//.test(lower)) return 40 + depth;
  if (/(^|\/)(utils?|helpers?|hooks?|context|store|api)\//.test(lower)) return 44 + depth;
  if (/(^|\/)(components?)\//.test(lower)) return 50 + depth;

  return 60 + depth;
};

/**
 * Filters noisy entries from a GitHub recursive tree and selects up to MAX_SOURCE_FILES
 * highest-priority files while returning all non-noise repo paths for hygiene checks.
 */
export const selectRepositoryFiles = (treeEntries = [], maxFiles = MAX_SOURCE_FILES) => {
  const allTreePaths = [];
  const candidates = [];

  for (const entry of treeEntries) {
    if (!entry || entry.type !== "blob" || typeof entry.path !== "string") continue;
    if (isIgnoredPath(entry.path)) continue;

    allTreePaths.push(entry.path);

    const size = typeof entry.size === "number" ? entry.size : 0;
    if (size > MAX_FILE_SIZE_BYTES) continue;

    const priority = computeFilePriority(entry);
    if (priority >= 999) continue;

    candidates.push({
      path: entry.path,
      size,
      priority
    });
  }

  candidates.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    const depthDiff = a.path.split("/").length - b.path.split("/").length;
    if (depthDiff !== 0) return depthDiff;
    return a.path.localeCompare(b.path);
  });

  return {
    allTreePaths,
    selectedFiles: candidates.slice(0, maxFiles)
  };
};

const mapGitHubApiError = (error, context = {}) => {
  if (error instanceof GitHubFetchError) return error;

  const status = error?.response?.status;
  const headers = error?.response?.headers || {};
  const apiMessage = error?.response?.data?.message || "";
  const remaining = headers["x-ratelimit-remaining"];
  const resetEpoch = Number(headers["x-ratelimit-reset"]);

  if (status === 404) {
    if (context.stage === "tree" && context.branch) {
      return new GitHubFetchError(
        `Branch "${context.branch}" was not found in ${context.owner}/${context.repo}.`,
        404,
        "BRANCH_NOT_FOUND"
      );
    }
    return new GitHubFetchError(
      "Repository not found or is private. Ensure the GitHub repo is public or accessible with your GITHUB_TOKEN.",
      404,
      "REPO_NOT_FOUND"
    );
  }

  if (status === 429 || (status === 403 && (remaining === "0" || /rate limit/i.test(apiMessage)))) {
    const resetHint = Number.isFinite(resetEpoch) && resetEpoch > 0
      ? ` Resets at ${new Date(resetEpoch * 1000).toISOString()}.`
      : "";
    return new GitHubFetchError(
      `GitHub API rate limit exceeded. Configure a valid GITHUB_TOKEN in server/.env or retry later.${resetHint}`,
      429,
      "GITHUB_RATE_LIMIT"
    );
  }

  if (status === 403) {
    return new GitHubFetchError(
      "Access to this GitHub repository was denied. Verify repository visibility and token permissions.",
      403,
      "GITHUB_FORBIDDEN"
    );
  }

  if (status === 401) {
    return new GitHubFetchError(
      "GitHub authentication failed. Check that GITHUB_TOKEN in server/.env is valid and not expired.",
      401,
      "GITHUB_AUTH_FAILED"
    );
  }

  if (error?.code === "ECONNABORTED" || error?.code === "ETIMEDOUT") {
    return new GitHubFetchError(
      "GitHub request timed out. Please try again.",
      504,
      "GITHUB_TIMEOUT"
    );
  }

  return new GitHubFetchError(
    "Failed to communicate with GitHub API.",
    502,
    "GITHUB_UPSTREAM_ERROR"
  );
};

const runWithConcurrency = async (items, limit, worker) => {
  const results = new Array(items.length);
  let nextIndex = 0;

  const runner = async () => {
    while (true) {
      const current = nextIndex;
      nextIndex += 1;
      if (current >= items.length) return;
      results[current] = await worker(items[current], current);
    }
  };

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => runner());
  await Promise.all(workers);
  return results;
};

/**
 * Fetches repository metadata, recursive tree, and raw contents for up to 50
 * prioritized source files with controlled concurrency (6) and 8000ms timeouts.
 */
export const fetchRepositoryContents = async (
  { repoUrl, branch: requestedBranch },
  options = {}
) => {
  const httpClient = options.httpClient || axios;
  const maxFiles = options.maxFiles || MAX_SOURCE_FILES;
  const concurrency = options.concurrency || FETCH_CONCURRENCY;
  const timeoutMs = options.timeoutMs || PER_REQUEST_TIMEOUT_MS;

  const parsedUrl = parseGitHubUrl(repoUrl);
  const explicitBranch = validateOptionalBranch(requestedBranch);
  const { owner, repo } = parsedUrl;

  // Step A: Fetch repo metadata
  let repoData;
  try {
    const metaResponse = await httpClient.get(
      `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      {
        timeout: timeoutMs,
        headers: buildHeaders({ accept: "application/vnd.github+json" })
      }
    );
    repoData = metaResponse?.data || {};
  } catch (error) {
    throw mapGitHubApiError(error, { stage: "metadata", owner, repo });
  }

  const targetBranch = explicitBranch || parsedUrl.branch || repoData.default_branch || "main";

  // Step B: Fetch recursive tree
  let treeData;
  try {
    const treeResponse = await httpClient.get(
      `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeBranchPath(targetBranch)}?recursive=1`,
      {
        timeout: timeoutMs,
        headers: buildHeaders({ accept: "application/vnd.github+json" })
      }
    );
    treeData = treeResponse?.data || {};
  } catch (error) {
    throw mapGitHubApiError(error, { stage: "tree", owner, repo, branch: targetBranch });
  }

  const rawTree = Array.isArray(treeData.tree) ? treeData.tree : [];
  const { allTreePaths, selectedFiles } = selectRepositoryFiles(rawTree, maxFiles);

  // Step C: Fetch raw file contents concurrently in controlled batches
  const skippedFiles = [];
  const fetchedResults = await runWithConcurrency(selectedFiles, concurrency, async (fileEntry) => {
    const rawUrl = `${GITHUB_RAW_BASE}/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeBranchPath(targetBranch)}/${encodeRepoFilePath(fileEntry.path)}`;
    try {
      const response = await httpClient.get(rawUrl, {
        timeout: timeoutMs,
        responseType: "text",
        transformResponse: [(data) => data],
        maxContentLength: MAX_FILE_SIZE_BYTES + 1024,
        headers: buildHeaders({ accept: "text/plain" })
      });

      const content = typeof response?.data === "string"
        ? response.data
        : response?.data != null
          ? String(response.data)
          : "";

      if (Buffer.byteLength(content, "utf8") > MAX_FILE_SIZE_BYTES) {
        skippedFiles.push({ path: fileEntry.path, reason: "exceeds_100kb" });
        return null;
      }

      return {
        path: fileEntry.path,
        size: fileEntry.size || Buffer.byteLength(content, "utf8"),
        content
      };
    } catch (error) {
      // Fallback via GitHub Contents API only if raw URL failed with auth/404 and repo might be private
      const status = error?.response?.status;
      if (status === 404 && getGitHubToken()) {
        try {
          const fallbackUrl = `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodeRepoFilePath(fileEntry.path)}?ref=${encodeURIComponent(targetBranch)}`;
          const fallbackRes = await httpClient.get(fallbackUrl, {
            timeout: timeoutMs,
            responseType: "text",
            transformResponse: [(data) => data],
            maxContentLength: MAX_FILE_SIZE_BYTES + 1024,
            headers: buildHeaders({ accept: "application/vnd.github.raw+json" })
          });
          const fallbackContent = typeof fallbackRes?.data === "string" ? fallbackRes.data : "";
          if (Buffer.byteLength(fallbackContent, "utf8") <= MAX_FILE_SIZE_BYTES) {
            return {
              path: fileEntry.path,
              size: fileEntry.size || Buffer.byteLength(fallbackContent, "utf8"),
              content: fallbackContent
            };
          }
        } catch {
          // Record as skipped below
        }
      }

      skippedFiles.push({
        path: fileEntry.path,
        reason: status ? `http_${status}` : (error?.code || "fetch_failed")
      });
      return null;
    }
  });

  const files = fetchedResults.filter(Boolean);

  return {
    repoMeta: {
      owner: repoData.owner?.login || owner,
      repo: repoData.name || repo,
      fullName: repoData.full_name || `${owner}/${repo}`,
      description: repoData.description || "",
      defaultBranch: repoData.default_branch || targetBranch,
      branch: targetBranch,
      stars: Number(repoData.stargazers_count) || 0,
      forks: Number(repoData.forks_count) || 0,
      language: repoData.language || "",
      htmlUrl: repoData.html_url || parsedUrl.canonicalUrl,
      isPrivate: Boolean(repoData.private),
      sizeKb: Number(repoData.size) || 0,
      updatedAt: repoData.updated_at || null,
      treeTruncated: Boolean(treeData.truncated),
      totalTrackedFiles: allTreePaths.length
    },
    allTreePaths,
    files,
    skippedFiles
  };
};
