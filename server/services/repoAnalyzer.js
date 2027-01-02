import posixPath from "node:path/posix";
import * as babelParser from "@babel/parser";
import babelTraverseModule from "@babel/traverse";

const traverse = babelTraverseModule.default || babelTraverseModule;

const CODE_EXTENSIONS = new Set([".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs"]);
const RESOLVE_EXTENSIONS = [".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs", ".json"];
const HTTP_METHODS = new Set(["get", "post", "put", "delete", "patch"]);

export const ARCHITECTURAL_LAYERS = [
  { id: "frontend-ui", label: "Frontend UI", color: "#3b82f6" },
  { id: "api-routes", label: "API Routes", color: "#10b981" },
  { id: "controllers-services", label: "Controllers & Services", color: "#8b5cf6" },
  { id: "database-models", label: "Database & Models", color: "#f59e0b" },
  { id: "middleware-config", label: "Middleware & Config", color: "#ec4899" },
  { id: "infrastructure", label: "Infrastructure", color: "#64748b" }
];

const LAYER_META_BY_LABEL = new Map(
  ARCHITECTURAL_LAYERS.map((layer) => [layer.label, layer])
);

const TECH_CATALOG = [
  // Frontend Frameworks
  { pkg: "react", name: "React", category: "Frontend" },
  { pkg: "next", name: "Next.js", category: "Frontend" },
  { pkg: "vue", name: "Vue.js", category: "Frontend" },
  { pkg: "nuxt", name: "Nuxt", category: "Frontend" },
  { pkg: "svelte", name: "Svelte", category: "Frontend" },
  { pkg: "@angular/core", name: "Angular", category: "Frontend" },
  { pkg: "vite", name: "Vite", category: "Build Tool" },
  { pkg: "tailwindcss", name: "Tailwind CSS", category: "Styling" },
  { pkg: "@xyflow/react", name: "React Flow", category: "Frontend" },
  { pkg: "reactflow", name: "React Flow", category: "Frontend" },
  { pkg: "framer-motion", name: "Framer Motion", category: "Frontend" },
  { pkg: "react-router-dom", name: "React Router", category: "Frontend" },
  { pkg: "@tanstack/react-query", name: "TanStack Query", category: "Frontend" },
  { pkg: "zustand", name: "Zustand", category: "State" },
  { pkg: "@reduxjs/toolkit", name: "Redux Toolkit", category: "State" },
  { pkg: "lucide-react", name: "Lucide Icons", category: "Styling" },

  // Backend Frameworks
  { pkg: "express", name: "Express", category: "Backend" },
  { pkg: "fastify", name: "Fastify", category: "Backend" },
  { pkg: "@nestjs/core", name: "NestJS", category: "Backend" },
  { pkg: "koa", name: "Koa", category: "Backend" },
  { pkg: "hono", name: "Hono", category: "Backend" },
  { pkg: "graphql", name: "GraphQL", category: "Backend" },
  { pkg: "@apollo/server", name: "Apollo Server", category: "Backend" },
  { pkg: "socket.io", name: "Socket.io", category: "Realtime" },
  { pkg: "socket.io-client", name: "Socket.io", category: "Realtime" },
  { pkg: "ws", name: "WebSockets (ws)", category: "Realtime" },
  { pkg: "zod", name: "Zod", category: "Validation" },
  { pkg: "joi", name: "Joi", category: "Validation" },
  { pkg: "multer", name: "Multer", category: "Backend" },
  { pkg: "axios", name: "Axios", category: "HTTP Client" },
  { pkg: "cors", name: "CORS", category: "Middleware" },
  { pkg: "helmet", name: "Helmet", category: "Security" },
  { pkg: "express-rate-limit", name: "Express Rate Limit", category: "Security" },

  // Databases & ORMs
  { pkg: "pg", name: "PostgreSQL (pg)", category: "Database" },
  { pkg: "@neondatabase/serverless", name: "Neon Postgres", category: "Database" },
  { pkg: "mongoose", name: "Mongoose / MongoDB", category: "Database" },
  { pkg: "mongodb", name: "MongoDB", category: "Database" },
  { pkg: "prisma", name: "Prisma", category: "ORM" },
  { pkg: "@prisma/client", name: "Prisma", category: "ORM" },
  { pkg: "drizzle-orm", name: "Drizzle ORM", category: "ORM" },
  { pkg: "sequelize", name: "Sequelize", category: "ORM" },
  { pkg: "typeorm", name: "TypeORM", category: "ORM" },
  { pkg: "better-sqlite3", name: "SQLite", category: "Database" },
  { pkg: "sqlite3", name: "SQLite", category: "Database" },
  { pkg: "mysql2", name: "MySQL", category: "Database" },
  { pkg: "redis", name: "Redis", category: "Cache" },
  { pkg: "ioredis", name: "Redis (ioredis)", category: "Cache" },
  { pkg: "@upstash/redis", name: "Upstash Redis", category: "Cache" },
  { pkg: "@supabase/supabase-js", name: "Supabase", category: "Database" },

  // Auth
  { pkg: "@clerk/express", name: "Clerk", category: "Auth" },
  { pkg: "@clerk/clerk-react", name: "Clerk", category: "Auth" },
  { pkg: "@clerk/nextjs", name: "Clerk", category: "Auth" },
  { pkg: "next-auth", name: "NextAuth.js", category: "Auth" },
  { pkg: "better-auth", name: "Better Auth", category: "Auth" },
  { pkg: "passport", name: "Passport.js", category: "Auth" },
  { pkg: "jsonwebtoken", name: "JWT", category: "Auth" },
  { pkg: "bcrypt", name: "bcrypt", category: "Auth" },
  { pkg: "bcryptjs", name: "bcryptjs", category: "Auth" },
  { pkg: "firebase", name: "Firebase", category: "BaaS" },

  // AI & Integrations
  { pkg: "openai", name: "OpenAI SDK", category: "AI" },
  { pkg: "@google/generative-ai", name: "Gemini AI", category: "AI" },
  { pkg: "@anthropic-ai/sdk", name: "Anthropic SDK", category: "AI" },
  { pkg: "groq-sdk", name: "Groq SDK", category: "AI" },
  { pkg: "stripe", name: "Stripe", category: "Payments" },
  { pkg: "razorpay", name: "Razorpay", category: "Payments" },
  { pkg: "cloudinary", name: "Cloudinary", category: "Storage" },
  { pkg: "@aws-sdk/client-s3", name: "AWS S3", category: "Storage" },

  // Tooling & Testing
  { pkg: "typescript", name: "TypeScript", category: "Tooling" },
  { pkg: "vitest", name: "Vitest", category: "Testing" },
  { pkg: "jest", name: "Jest", category: "Testing" },
  { pkg: "mocha", name: "Mocha", category: "Testing" },
  { pkg: "supertest", name: "Supertest", category: "Testing" },
  { pkg: "@playwright/test", name: "Playwright", category: "Testing" },
  { pkg: "cypress", name: "Cypress", category: "Testing" },
  { pkg: "eslint", name: "ESLint", category: "Tooling" },
  { pkg: "nodemon", name: "Nodemon", category: "Tooling" },
  { pkg: "@babel/parser", name: "Babel Parser", category: "Tooling" }
];

const SECRET_PATTERNS = [
  { name: "AWS Access Key", regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: "GitHub Personal Access Token", regex: /\bgh[pousr]_[A-Za-z0-9_]{30,}\b/ },
  { name: "OpenAI / Stripe-style Secret Key", regex: /\b(?:sk_live|sk_test|sk-proj)-[A-Za-z0-9_-]{20,}\b/ },
  { name: "Slack Token", regex: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/ },
  { name: "Google API Key", regex: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: "Private Key Block", regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/ }
];

const getExtension = (filePath) => {
  const base = posixPath.basename(filePath);
  const dotIdx = base.lastIndexOf(".");
  return dotIdx > 0 ? base.slice(dotIdx).toLowerCase() : "";
};

const normalizeRepoPath = (p) => String(p || "").replace(/\\/g, "/").replace(/^\.\//, "");

const isCodeFile = (filePath) => CODE_EXTENSIONS.has(getExtension(filePath));

const isTestFile = (filePath) => {
  const lower = filePath.toLowerCase();
  return (
    /(^|\/)(__tests__|tests?|spec|e2e|cypress)\//.test(lower) ||
    /\.(test|spec)\.[jt]sx?$/.test(lower)
  );
};

const parseAstSafely = (code, filePath) => {
  const plugins = [
    "jsx",
    "typescript",
    "decorators-legacy",
    "classProperties",
    "dynamicImport",
    "optionalChaining",
    "nullishCoalescingOperator",
    "topLevelAwait",
    "objectRestSpread",
    "numericSeparator",
    "exportDefaultFrom"
  ];

  try {
    return {
      ast: babelParser.parse(code, {
        sourceType: "unambiguous",
        plugins,
        errorRecovery: false
      }),
      error: null
    };
  } catch (primaryError) {
    // Fallback for legacy .js/.jsx files that fail TS plugin heuristics
    const ext = getExtension(filePath);
    if (ext === ".js" || ext === ".jsx" || ext === ".cjs" || ext === ".mjs") {
      try {
        return {
          ast: babelParser.parse(code, {
            sourceType: "unambiguous",
            plugins: plugins.filter((p) => p !== "typescript"),
            errorRecovery: false
          }),
          error: null
        };
      } catch (fallbackError) {
        return { ast: null, error: fallbackError.message };
      }
    }
    return { ast: null, error: primaryError.message };
  }
};

const resolveRelativeImport = (fromFile, rawSpecifier, knownPathSet) => {
  if (typeof rawSpecifier !== "string") return null;
  const specifier = rawSpecifier.split("?")[0].split("#")[0].trim();
  if (!specifier.startsWith("./") && !specifier.startsWith("../")) {
    return null;
  }

  const fromDir = posixPath.dirname(fromFile);
  const candidateBase = normalizeRepoPath(posixPath.join(fromDir, specifier));

  const tryCandidates = [candidateBase];

  // Exact extension remap for TS projects importing ".js"
  const ext = getExtension(candidateBase);
  if (ext === ".js") {
    const stem = candidateBase.slice(0, -3);
    tryCandidates.push(`${stem}.ts`, `${stem}.tsx`, `${stem}.jsx`, `${stem}.mjs`, `${stem}.cjs`);
  } else if (ext === ".jsx") {
    const stem = candidateBase.slice(0, -4);
    tryCandidates.push(`${stem}.tsx`);
  } else if (!ext) {
    for (const resolveExt of RESOLVE_EXTENSIONS) {
      tryCandidates.push(`${candidateBase}${resolveExt}`);
    }
  }

  for (const resolveExt of RESOLVE_EXTENSIONS) {
    tryCandidates.push(`${candidateBase}/index${resolveExt}`);
  }

  for (const candidate of tryCandidates) {
    if (knownPathSet.has(candidate)) {
      return candidate;
    }
  }

  return null;
};

const extractStaticString = (node) => {
  if (!node) return null;
  if (node.type === "StringLiteral") return node.value;
  if (node.type === "TemplateLiteral" && node.expressions.length === 0) {
    return node.quasis.map((q) => q.value.cooked ?? q.value.raw).join("");
  }
  return null;
};

const joinRoutePaths = (prefix, routePath) => {
  const cleanPrefix = String(prefix || "").trim().replace(/\/+$/, "");
  const cleanRoute = String(routePath || "").trim();
  if (!cleanPrefix || cleanPrefix === "/") {
    return cleanRoute.startsWith("/") ? cleanRoute : `/${cleanRoute}`;
  }
  if (!cleanRoute || cleanRoute === "/") {
    return cleanPrefix.startsWith("/") ? cleanPrefix : `/${cleanPrefix}`;
  }
  const combined = `${cleanPrefix}/${cleanRoute.replace(/^\/+/, "")}`;
  return combined.startsWith("/") ? combined : `/${combined}`;
};

const looksLikeRouterIdentifier = (name, routerVars) => {
  if (!name || typeof name !== "string") return false;
  if (routerVars.has(name)) return true;
  const lower = name.toLowerCase();
  if (lower === "app" || lower === "router" || lower === "api" || lower === "route") {
    return true;
  }
  return /(router|route|app)$/i.test(name);
};

const isExpressRouterInit = (initNode) => {
  if (!initNode || initNode.type !== "CallExpression") return false;
  const callee = initNode.callee;
  if (callee.type === "Identifier" && (callee.name === "express" || callee.name === "Router")) {
    return true;
  }
  if (
    callee.type === "MemberExpression" &&
    callee.object?.type === "Identifier" &&
    callee.object.name === "express" &&
    callee.property?.type === "Identifier" &&
    callee.property.name === "Router"
  ) {
    return true;
  }
  return false;
};

const extractFileAstFacts = (file, knownPathSet) => {
  const { ast, error } = parseAstSafely(file.content, file.path);
  if (!ast) {
    return {
      parsed: false,
      parseError: { file: file.path, message: error || "Unknown parse error" },
      dependencies: [],
      routes: [],
      routerMounts: [],
      hasDefaultExport: false
    };
  }

  const rawSpecifiers = [];
  const importedIdentifierToPath = new Map();
  const routerVars = new Set();
  const routes = [];
  const routerMounts = [];
  let hasDefaultExport = false;

  const recordRoute = (method, routePath, line, ownerName) => {
    const cleanPath = String(routePath || "").trim();
    if (!cleanPath || (!cleanPath.startsWith("/") && cleanPath !== "*")) return;
    routes.push({
      method: method.toUpperCase(),
      path: cleanPath,
      file: file.path,
      line: line || null,
      owner: ownerName || ""
    });
  };

  traverse(ast, {
    ImportDeclaration(pathNode) {
      const sourceVal = pathNode.node.source?.value;
      if (typeof sourceVal === "string") {
        rawSpecifiers.push(sourceVal);
        const resolved = resolveRelativeImport(file.path, sourceVal, knownPathSet);
        if (resolved) {
          for (const spec of pathNode.node.specifiers || []) {
            if (spec.local?.name) {
              importedIdentifierToPath.set(spec.local.name, resolved);
            }
          }
        }
      }
    },
    ExportDefaultDeclaration() {
      hasDefaultExport = true;
    },
    ExportNamedDeclaration(pathNode) {
      const sourceVal = pathNode.node.source?.value;
      if (typeof sourceVal === "string") {
        rawSpecifiers.push(sourceVal);
      }
    },
    ExportAllDeclaration(pathNode) {
      const sourceVal = pathNode.node.source?.value;
      if (typeof sourceVal === "string") {
        rawSpecifiers.push(sourceVal);
      }
    },
    VariableDeclarator(pathNode) {
      const id = pathNode.node.id;
      const init = pathNode.node.init;
      if (id?.type === "Identifier" && init) {
        if (isExpressRouterInit(init)) {
          routerVars.add(id.name);
        }
        // Track CommonJS: const userRouter = require('./routes/userRoutes')
        if (
          init.type === "CallExpression" &&
          init.callee?.type === "Identifier" &&
          init.callee.name === "require"
        ) {
          const reqArg = extractStaticString(init.arguments?.[0]);
          if (reqArg) {
            const resolved = resolveRelativeImport(file.path, reqArg, knownPathSet);
            if (resolved) {
              importedIdentifierToPath.set(id.name, resolved);
            }
          }
        }
      }
    },
    CallExpression(pathNode) {
      const node = pathNode.node;
      const callee = node.callee;

      // require('./foo')
      if (callee?.type === "Identifier" && callee.name === "require") {
        const arg = extractStaticString(node.arguments?.[0]);
        if (arg) rawSpecifiers.push(arg);
        return;
      }

      // import('./foo')
      if (callee?.type === "Import") {
        const arg = extractStaticString(node.arguments?.[0]);
        if (arg) rawSpecifiers.push(arg);
        return;
      }

      // Express method declarations: app.get('/...', ...), router.post('/...', ...), router.route('/...').get(...)
      if (callee?.type === "MemberExpression" && !callee.computed && callee.property?.type === "Identifier") {
        const methodName = callee.property.name.toLowerCase();

        // Mount prefix: app.use('/api/users', userRouter) OR inline app.use('/api/users', require('./routes/userRoutes'))
        if (methodName === "use" && callee.object?.type === "Identifier") {
          const prefix = extractStaticString(node.arguments?.[0]);
          if (prefix && prefix.startsWith("/")) {
            for (const arg of node.arguments.slice(1)) {
              if (arg?.type === "Identifier" && importedIdentifierToPath.has(arg.name)) {
                routerMounts.push({
                  prefix,
                  targetFile: importedIdentifierToPath.get(arg.name)
                });
              } else if (
                arg?.type === "CallExpression" &&
                arg.callee?.type === "Identifier" &&
                arg.callee.name === "require"
              ) {
                const reqArg = extractStaticString(arg.arguments?.[0]);
                const resolved = reqArg ? resolveRelativeImport(file.path, reqArg, knownPathSet) : null;
                if (resolved) {
                  routerMounts.push({
                    prefix,
                    targetFile: resolved
                  });
                }
              }
            }
          }
          return;
        }

        if (!HTTP_METHODS.has(methodName)) return;

        // Direct form: router.get('/path', handler)
        if (callee.object?.type === "Identifier") {
          const objName = callee.object.name;
          if (!looksLikeRouterIdentifier(objName, routerVars)) return;
          const routePath = extractStaticString(node.arguments?.[0]);
          if (routePath && node.arguments.length >= 2) {
            recordRoute(methodName, routePath, node.loc?.start?.line, objName);
          }
          return;
        }

        // Chained form: router.route('/path').get(h1).post(h2)
        let cursor = callee.object;
        let depth = 0;
        while (cursor && cursor.type === "CallExpression" && depth < 8) {
          depth += 1;
          const innerCallee = cursor.callee;
          if (
            innerCallee?.type === "MemberExpression" &&
            innerCallee.property?.type === "Identifier" &&
            innerCallee.property.name === "route" &&
            innerCallee.object?.type === "Identifier" &&
            looksLikeRouterIdentifier(innerCallee.object.name, routerVars)
          ) {
            const chainedPath = extractStaticString(cursor.arguments?.[0]);
            if (chainedPath) {
              recordRoute(methodName, chainedPath, node.loc?.start?.line, innerCallee.object.name);
            }
            break;
          }
          cursor = innerCallee?.object;
        }
      }
    }
  });

  const resolvedSet = new Set();
  for (const spec of rawSpecifiers) {
    const resolved = resolveRelativeImport(file.path, spec, knownPathSet);
    if (resolved && resolved !== file.path) {
      resolvedSet.add(resolved);
    }
  }

  return {
    parsed: true,
    parseError: null,
    dependencies: [...resolvedSet],
    routes,
    routerMounts,
    hasDefaultExport
  };
};

const detectTechStack = (files, allTreePaths) => {
  const detectedMap = new Map();
  const addTech = (name, category, pkg, source) => {
    const key = name.toLowerCase();
    if (!detectedMap.has(key)) {
      detectedMap.set(key, { name, category, package: pkg || name.toLowerCase(), source });
    }
  };

  for (const file of files) {
    if (posixPath.basename(file.path).toLowerCase() !== "package.json") continue;
    try {
      const pkgJson = JSON.parse(file.content);
      const allDeps = {
        ...(pkgJson.dependencies || {}),
        ...(pkgJson.devDependencies || {}),
        ...(pkgJson.peerDependencies || {})
      };
      for (const entry of TECH_CATALOG) {
        if (Object.prototype.hasOwnProperty.call(allDeps, entry.pkg)) {
          addTech(entry.name, entry.category, entry.pkg, file.path);
        }
      }
    } catch {
      // Malformed package.json must never crash static analysis
    }
  }

  // Detect infra/DB stack from repository tree structure
  for (const p of allTreePaths) {
    const lower = p.toLowerCase();
    const base = posixPath.basename(lower);
    if (base === "dockerfile" || base.startsWith("dockerfile.")) {
      addTech("Docker", "Infrastructure", "Dockerfile", p);
    } else if (base === "docker-compose.yml" || base === "docker-compose.yaml") {
      addTech("Docker Compose", "Infrastructure", "docker-compose", p);
    } else if (base === "schema.prisma") {
      addTech("Prisma Schema", "Database", "schema.prisma", p);
    } else if (base.endsWith(".sql")) {
      addTech("SQL", "Database", "*.sql", p);
    } else if (base === "vercel.json") {
      addTech("Vercel", "Infrastructure", "vercel.json", p);
    } else if (lower.startsWith(".github/workflows/")) {
      addTech("GitHub Actions", "CI/CD", "github-actions", p);
    }
  }

  return [...detectedMap.values()];
};

const classifyLayer = (filePath, routeCount = 0) => {
  const lower = filePath.toLowerCase();
  const base = posixPath.basename(lower);
  const ext = getExtension(base);

  // Infrastructure files
  if (
    base === "package.json" ||
    base === "dockerfile" ||
    base.startsWith("dockerfile.") ||
    base.startsWith("docker-compose.") ||
    base === "vercel.json" ||
    base.startsWith("vite.config.") ||
    base.startsWith("vitest.config.") ||
    base.startsWith("webpack.config.") ||
    base.startsWith("tsconfig") ||
    base.startsWith("eslint.config.") ||
    lower.startsWith(".github/") ||
    /(^|\/)(infra|infrastructure|terraform|k8s|helm|deploy|deployment|docker|scripts)\//.test(lower)
  ) {
    return "Infrastructure";
  }

  // Database & Models
  if (
    base === "schema.prisma" ||
    ext === ".sql" ||
    /(^|\/)(db|database|models?|schemas?|migrations?|prisma|drizzle|repositories?|entities?)\//.test(lower) ||
    /(^|\/)configs?\/db\.[cm]?[jt]sx?$/.test(lower) ||
    /(^|\/)model\./.test(base)
  ) {
    return "Database & Models";
  }

  // Frontend UI
  if (
    ext === ".jsx" ||
    ext === ".tsx" ||
    /(^|\/)(client|frontend|web|ui)\//.test(lower) ||
    /(^|\/)(components?|pages?|views?|screens?|layouts?|hooks?|styles?)\//.test(lower)
  ) {
    return "Frontend UI";
  }

  // API Routes
  if (
    /(^|\/)(routes?|routers?|endpoints?)\//.test(lower) ||
    /(^|\/)(pages|app)\/api\//.test(lower) ||
    /routes?\.[cm]?[jt]sx?$/.test(base) ||
    (routeCount > 0 && !/(^|\/)(server|app|index|main)\.[cm]?[jt]sx?$/.test(lower))
  ) {
    return "API Routes";
  }

  // Middleware & Config
  if (
    /(^|\/)(middlewares?|configs?|config|settings?)\//.test(lower) ||
    /^(server|app|index|main|env)\.[cm]?[jt]sx?$/.test(base) ||
    /(middleware|auth|env)\.[cm]?[jt]sx?$/.test(base)
  ) {
    return "Middleware & Config";
  }

  // Controllers & Services (default backend logic)
  return "Controllers & Services";
};

/**
 * Deterministic DFS 3-color cycle detection across directed file dependency graph.
 */
export const detectCircularDependencies = (adjacencyMap, maxCycles = 20) => {
  const color = new Map(); // 0/undefined = white, 1 = gray, 2 = black
  const stack = [];
  const seenSignatures = new Set();
  const cycles = [];

  const canonicalize = (cycleNodes) => {
    const core = cycleNodes.slice(0, -1); // exclude duplicated closing node
    if (core.length === 0) return "";
    let minIdx = 0;
    for (let i = 1; i < core.length; i += 1) {
      if (core[i] < core[minIdx]) minIdx = i;
    }
    return [...core.slice(minIdx), ...core.slice(0, minIdx)].join(" -> ");
  };

  const dfs = (node) => {
    if (cycles.length >= maxCycles) return;
    color.set(node, 1);
    stack.push(node);

    const neighbors = [...(adjacencyMap.get(node) || [])].sort();
    for (const next of neighbors) {
      if (cycles.length >= maxCycles) break;
      const state = color.get(next) || 0;
      if (state === 1) {
        const startIdx = stack.indexOf(next);
        if (startIdx !== -1) {
          const cyclePath = [...stack.slice(startIdx), next];
          const signature = canonicalize(cyclePath);
          if (signature && !seenSignatures.has(signature)) {
            seenSignatures.add(signature);
            cycles.push(cyclePath);
          }
        }
      } else if (state === 0) {
        dfs(next);
      }
    }

    stack.pop();
    color.set(node, 2);
  };

  const sortedNodes = [...adjacencyMap.keys()].sort();
  for (const node of sortedNodes) {
    if ((color.get(node) || 0) === 0) {
      dfs(node);
    }
  }

  return cycles;
};

const scanHygieneFlags = ({ files, allTreePaths, circularDependencies, parseErrors }) => {
  const flags = [];
  const lowerAllPaths = allTreePaths.map((p) => p.toLowerCase());

  // 1. Check .env.example presence
  const hasEnvExample = lowerAllPaths.some((p) => {
    const base = posixPath.basename(p);
    return base === ".env.example" || base === ".env.sample" || base === ".env.template";
  });
  const usesEnvVars = files.some((f) => /\b(process\.env|import\.meta\.env)\b/.test(f.content));
  if (usesEnvVars && !hasEnvExample) {
    flags.push({
      id: "missing-env-example",
      severity: "medium",
      title: "Missing .env.example",
      description: "Environment variables are referenced in source code, but no .env.example template was found in the repository."
    });
  }

  // 2. Check test files presence across full tracked repo tree
  const hasTests = lowerAllPaths.some((p) => isTestFile(p));
  if (!hasTests) {
    flags.push({
      id: "no-test-files",
      severity: "medium",
      title: "No test files detected",
      description: "No *.test.*, *.spec.*, or tests/ directory files were detected in the repository tree."
    });
  }

  // 3. Hardcoded secret regex scan (never exposes matched secret values)
  const secretHits = [];
  for (const file of files) {
    const lowerPath = file.path.toLowerCase();
    const base = posixPath.basename(lowerPath);
    if (base.startsWith(".env.example") || base.startsWith(".env.sample") || isTestFile(lowerPath)) {
      continue;
    }

    const lines = file.content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (/placeholder|example|your_|dummy|mock|process\.env/i.test(line)) continue;
      for (const pattern of SECRET_PATTERNS) {
        if (pattern.regex.test(line)) {
          secretHits.push({ file: file.path, line: i + 1, type: pattern.name });
          break;
        }
      }
      if (secretHits.length >= 10) break;
    }
    if (secretHits.length >= 10) break;
  }

  for (const hit of secretHits) {
    flags.push({
      id: `secret-${hit.file}-${hit.line}`,
      severity: "high",
      title: `Potential hardcoded secret (${hit.type})`,
      description: `Pattern matched in ${hit.file}:${hit.line}. Move credentials to environment variables and rotate if real.`,
      file: hit.file,
      line: hit.line
    });
  }

  // 4. Circular dependency flag
  if (circularDependencies.length > 0) {
    flags.push({
      id: "circular-dependencies",
      severity: "medium",
      title: `${circularDependencies.length} circular dependenc${circularDependencies.length === 1 ? "y" : "ies"} detected`,
      description: "Circular imports complicate bundling, testing, and module ownership."
    });
  }

  // 5. Partial parse warnings
  if (parseErrors.length > 0) {
    flags.push({
      id: "ast-parse-warnings",
      severity: "low",
      title: `${parseErrors.length} file${parseErrors.length === 1 ? "" : "s"} skipped by AST parser`,
      description: "Some source files contained syntax that could not be parsed cleanly."
    });
  }

  return flags;
};

const shortenPathLabel = (filePath) => {
  const parts = filePath.split("/");
  if (parts.length <= 2) return filePath;
  return `${parts[parts.length - 2]}/${parts[parts.length - 1]}`;
};

const buildArchitectureGraph = ({
  repoMeta,
  filesByLayer,
  fileStatsMap,
  resolvedEdges,
  routesByFile,
  techStack
}) => {
  const nodes = [];
  const edges = [];

  const activeLayers = ARCHITECTURAL_LAYERS.filter(
    (layer) => (filesByLayer.get(layer.label) || []).length > 0
  );

  const layerSpacingX = 300;
  const layerY = 140;
  const moduleSpacingY = 112;
  const rootX = activeLayers.length > 0
    ? ((activeLayers.length - 1) * layerSpacingX) / 2
    : 0;

  // Root Architecture Hub Node (matches existing CodeFlow workflowNode)
  nodes.push({
    id: "root",
    type: "workflowNode",
    position: { x: rootX, y: 0 },
    data: {
      label: repoMeta.fullName || repoMeta.repo || "Repository Architecture",
      direction: "vertical"
    }
  });

  const displayedNodeByFile = new Map();
  const layerIdByFile = new Map();
  const workflowPhases = [];

  activeLayers.forEach((layer, layerIndex) => {
    const layerFiles = filesByLayer.get(layer.label) || [];
    const layerX = layerIndex * layerSpacingX;

    // Pick top 3 key modules per layer by coupling + route count so graph stays crisp
    const ranked = [...layerFiles].sort((a, b) => {
      const sa = fileStatsMap.get(a.path) || { inDegree: 0, outDegree: 0 };
      const sb = fileStatsMap.get(b.path) || { inDegree: 0, outDegree: 0 };
      const ra = (routesByFile.get(a.path) || []).length;
      const rb = (routesByFile.get(b.path) || []).length;
      const scoreA = sa.inDegree * 3 + sa.outDegree + ra * 2;
      const scoreB = sb.inDegree * 3 + sb.outDegree + rb * 2;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return a.path.localeCompare(b.path);
    });

    const topModules = ranked.slice(0, 3);
    const remainingCount = Math.max(0, ranked.length - topModules.length);

    layerFiles.forEach((f) => {
      layerIdByFile.set(f.path, layer.id);
    });

    // Layer Node (matches existing CodeFlow phaseNode)
    nodes.push({
      id: layer.id,
      type: "phaseNode",
      position: { x: layerX, y: layerY },
      data: {
        label: layer.label,
        color: layer.color,
        direction: "vertical",
        fileCount: layerFiles.length
      }
    });

    edges.push({
      id: `e-root-${layer.id}`,
      source: "root",
      target: layer.id,
      type: "smoothstep",
      style: {
        stroke: layer.color,
        strokeWidth: 2
      },
      markerEnd: {
        type: "arrowclosed",
        width: 15,
        height: 15,
        color: layer.color
      }
    });

    const phaseTasks = [];

    topModules.forEach((modFile, modIndex) => {
      const nodeId = `${layer.id}-mod-${modIndex + 1}`;
      const stats = fileStatsMap.get(modFile.path) || { inDegree: 0, outDegree: 0 };
      const modRoutes = routesByFile.get(modFile.path) || [];
      const routeLabels = modRoutes.slice(0, 6).map((r) => `${r.method} ${r.path}`);
      const isLastDisplayed = modIndex === topModules.length - 1;
      const overflowNote = isLastDisplayed && remainingCount > 0
        ? ` (+${remainingCount} more files in layer)`
        : "";

      const summary = `${modFile.path} · ${stats.inDegree} in / ${stats.outDegree} out${
        modRoutes.length > 0 ? ` · ${modRoutes.length} route${modRoutes.length === 1 ? "" : "s"}` : ""
      }${overflowNote}`;

      const features = [
        `Path: ${modFile.path}`,
        `Fan-in (imported by): ${stats.inDegree}`,
        `Fan-out (imports): ${stats.outDegree}`
      ];
      if (isLastDisplayed && remainingCount > 0) {
        features.push(`Layer contains ${remainingCount} additional file${remainingCount === 1 ? "" : "s"}`);
      }

      const taskObj = {
        id: `mod-${modIndex + 1}`,
        label: shortenPathLabel(modFile.path),
        details: summary,
        tools: techStack.slice(0, 4).map((t) => t.name),
        features,
        databaseTables: [],
        apiEndpoints: routeLabels,
        testingTools: [],
        deploymentTools: []
      };

      phaseTasks.push(taskObj);
      displayedNodeByFile.set(modFile.path, nodeId);

      nodes.push({
        id: nodeId,
        type: "taskNode",
        position: { x: layerX, y: layerY + 114 + modIndex * moduleSpacingY },
        data: {
          phaseId: layer.id,
          taskId: taskObj.id,
          label: taskObj.label,
          details: taskObj.details,
          tools: taskObj.tools,
          features: taskObj.features,
          databaseTables: [],
          apiEndpoints: taskObj.apiEndpoints,
          testingTools: [],
          deploymentTools: [],
          phaseName: layer.label,
          direction: "vertical",
          color: layer.color,
          filePath: modFile.path,
          inDegree: stats.inDegree,
          outDegree: stats.outDegree
        }
      });

      edges.push({
        id: `e-${layer.id}-${nodeId}`,
        source: layer.id,
        target: nodeId,
        type: "smoothstep",
        style: {
          stroke: layer.color,
          strokeWidth: 1.75
        },
        markerEnd: {
          type: "arrowclosed",
          width: 14,
          height: 14,
          color: layer.color
        }
      });
    });

    workflowPhases.push({
      id: layer.id,
      label: layer.label,
      color: layer.color,
      children: phaseTasks
    });
  });

  // Real inter-layer dependency edges aggregated from AST imports
  const interLayerCounts = new Map();
  for (const edge of resolvedEdges) {
    const srcLayer = layerIdByFile.get(edge.from);
    const dstLayer = layerIdByFile.get(edge.to);
    if (!srcLayer || !dstLayer || srcLayer === dstLayer) continue;
    const key = `${srcLayer}=>${dstLayer}`;
    interLayerCounts.set(key, (interLayerCounts.get(key) || 0) + 1);
  }

  for (const [key, count] of interLayerCounts.entries()) {
    const [sourceLayerId, targetLayerId] = key.split("=>");
    edges.push({
      id: `e-layer-${sourceLayerId}-${targetLayerId}`,
      source: sourceLayerId,
      target: targetLayerId,
      type: "bezier",
      animated: count >= 3,
      label: `${count} dep${count === 1 ? "" : "s"}`,
      style: {
        stroke: "#71717a",
        strokeWidth: Math.min(3, 1.2 + count * 0.25),
        strokeDasharray: "6 3"
      },
      labelStyle: {
        fill: "#a1a1aa",
        fontSize: 10,
        fontWeight: 600
      },
      labelBgStyle: {
        fill: "#18181b",
        fillOpacity: 0.85
      },
      labelBgPadding: [4, 2],
      labelBgBorderRadius: 4,
      markerEnd: {
        type: "arrowclosed",
        width: 14,
        height: 14,
        color: "#71717a"
      }
    });
  }

  // Real key-module dependency edges between displayed taskNodes (capped for readability)
  const moduleEdgeSet = new Set();
  let moduleEdgeCount = 0;
  for (const edge of resolvedEdges) {
    if (moduleEdgeCount >= 24) break;
    const srcNode = displayedNodeByFile.get(edge.from);
    const dstNode = displayedNodeByFile.get(edge.to);
    if (!srcNode || !dstNode || srcNode === dstNode) continue;
    const key = `${srcNode}=>${dstNode}`;
    if (moduleEdgeSet.has(key)) continue;
    moduleEdgeSet.add(key);
    moduleEdgeCount += 1;

    edges.push({
      id: `e-dep-${srcNode}-${dstNode}`,
      source: srcNode,
      target: dstNode,
      type: "smoothstep",
      style: {
        stroke: "#52525b",
        strokeWidth: 1.2,
        strokeDasharray: "3 3",
        opacity: 0.72
      },
      markerEnd: {
        type: "arrowclosed",
        width: 12,
        height: 12,
        color: "#52525b"
      }
    });
  }

  return {
    graph: { nodes, edges },
    workflowPhases
  };
};

const summarizeTechStackForWorkflow = (techStack) => {
  const byCategory = (categories) =>
    techStack
      .filter((t) => categories.includes(t.category))
      .map((t) => t.name)
      .join(", ");

  return {
    frontend: byCategory(["Frontend", "Styling", "State", "Build Tool"]),
    backend: byCategory(["Backend", "Realtime", "Validation", "HTTP Client", "Middleware", "Security"]),
    database: byCategory(["Database", "ORM", "Cache", "BaaS"]),
    hosting: byCategory(["Infrastructure", "CI/CD", "Storage"]),
    aiTools: byCategory(["AI"]),
    devTools: byCategory(["Tooling", "Testing", "Auth", "Payments"])
  };
};

const buildTechStackDetails = (techStack) =>
  techStack.slice(0, 18).map((item) => ({
    name: item.name,
    category: item.category,
    whyToUse: `Detected deterministically in ${item.source} via package/manifest inspection.`,
    alternatives: [],
    rating: 5
  }));

/**
 * Runs deterministic static AST & dependency graph analysis on fetched GitHub files.
 * Never executes or eval()s repository code.
 */
export const analyzeRepository = ({
  repoMeta = {},
  files = [],
  allTreePaths = [],
  skippedFiles = [],
  startedAt = Date.now()
}) => {
  const normalizedFiles = files.map((f) => ({
    ...f,
    path: normalizeRepoPath(f.path),
    content: typeof f.content === "string" ? f.content : ""
  }));

  const normalizedTreePaths = [...new Set([
    ...allTreePaths.map(normalizeRepoPath),
    ...normalizedFiles.map((f) => f.path)
  ])];

  const knownPathSet = new Set(normalizedTreePaths);
  const codeFiles = normalizedFiles.filter((f) => isCodeFile(f.path));

  // Step 1: Parse ASTs and collect raw facts
  const parseErrors = [];
  const rawFactsByFile = new Map();
  const mountPrefixesByTarget = new Map();

  for (const file of codeFiles) {
    const facts = extractFileAstFacts(file, knownPathSet);
    rawFactsByFile.set(file.path, facts);
    if (!facts.parsed && facts.parseError) {
      parseErrors.push(facts.parseError);
    }
    for (const mount of facts.routerMounts) {
      const list = mountPrefixesByTarget.get(mount.targetFile) || [];
      if (!list.includes(mount.prefix)) {
        list.push(mount.prefix);
      }
      mountPrefixesByTarget.set(mount.targetFile, list);
    }
  }

  // Step 2: Resolve routes (applying mounted router prefix when uniquely known)
  const routes = [];
  const seenRoutes = new Set();
  const routesByFile = new Map();

  for (const [filePath, facts] of rawFactsByFile.entries()) {
    const mountPrefixes = mountPrefixesByTarget.get(filePath) || [];
    const applyPrefix = mountPrefixes.length === 1 ? mountPrefixes[0] : "";

    for (const route of facts.routes) {
      const fullPath = applyPrefix && !route.path.startsWith(applyPrefix)
        ? joinRoutePaths(applyPrefix, route.path)
        : route.path;
      const dedupeKey = `${route.method} ${fullPath} @ ${filePath}`;
      if (seenRoutes.has(dedupeKey)) continue;
      seenRoutes.add(dedupeKey);

      const entry = {
        method: route.method,
        path: fullPath,
        rawPath: route.path,
        file: filePath,
        line: route.line
      };
      routes.push(entry);

      const fileList = routesByFile.get(filePath) || [];
      fileList.push(entry);
      routesByFile.set(filePath, fileList);
    }
  }

  routes.sort((a, b) => {
    const pathCmp = a.path.localeCompare(b.path);
    if (pathCmp !== 0) return pathCmp;
    return a.method.localeCompare(b.method);
  });

  // Step 3: Build dependency graph (only edges between analyzed files are tracked in graph metrics)
  const analyzedCodeSet = new Set(codeFiles.map((f) => f.path));
  const adjacencyMap = new Map();
  const inDegreeMap = new Map();
  const outDegreeMap = new Map();
  const resolvedEdges = [];

  for (const file of codeFiles) {
    adjacencyMap.set(file.path, new Set());
    inDegreeMap.set(file.path, 0);
    outDegreeMap.set(file.path, 0);
  }

  for (const [fromPath, facts] of rawFactsByFile.entries()) {
    const deps = adjacencyMap.get(fromPath);
    for (const toPath of facts.dependencies) {
      if (!analyzedCodeSet.has(toPath)) continue;
      if (deps.has(toPath)) continue;
      deps.add(toPath);
      resolvedEdges.push({ from: fromPath, to: toPath });
      outDegreeMap.set(fromPath, (outDegreeMap.get(fromPath) || 0) + 1);
      inDegreeMap.set(toPath, (inDegreeMap.get(toPath) || 0) + 1);
    }
  }

  const fileStatsMap = new Map();
  for (const file of codeFiles) {
    fileStatsMap.set(file.path, {
      inDegree: inDegreeMap.get(file.path) || 0,
      outDegree: outDegreeMap.get(file.path) || 0
    });
  }

  // Step 4: Graph algorithms (DFS cycle detection, hubs, orphans)
  const circularDependencies = detectCircularDependencies(adjacencyMap);

  const hubFiles = codeFiles
    .map((file) => ({
      file: file.path,
      inDegree: inDegreeMap.get(file.path) || 0,
      outDegree: outDegreeMap.get(file.path) || 0
    }))
    .filter((entry) => entry.inDegree > 0)
    .sort((a, b) => {
      if (b.inDegree !== a.inDegree) return b.inDegree - a.inDegree;
      if (b.outDegree !== a.outDegree) return b.outDegree - a.outDegree;
      return a.file.localeCompare(b.file);
    })
    .slice(0, 8);

  const orphanFiles = codeFiles
    .map((file) => ({
      file: file.path,
      inDegree: inDegreeMap.get(file.path) || 0,
      outDegree: outDegreeMap.get(file.path) || 0
    }))
    .filter((entry) => entry.inDegree === 0 && entry.outDegree === 0)
    .map((entry) => entry.file)
    .sort();

  // Step 5: Tech stack & architectural layers
  const techStack = detectTechStack(normalizedFiles, normalizedTreePaths);

  const filesByLayer = new Map();
  const layerCounts = {};
  for (const layer of ARCHITECTURAL_LAYERS) {
    filesByLayer.set(layer.label, []);
    layerCounts[layer.label] = 0;
  }

  for (const file of normalizedFiles) {
    const fileRoutes = routesByFile.get(file.path) || [];
    const layerLabel = classifyLayer(file.path, fileRoutes.length);
    const meta = LAYER_META_BY_LABEL.get(layerLabel);
    const key = meta ? meta.label : "Controllers & Services";
    filesByLayer.get(key).push(file);
    layerCounts[key] += 1;
  }

  // Step 6: Hygiene scan
  const hygieneFlags = scanHygieneFlags({
    files: normalizedFiles,
    allTreePaths: normalizedTreePaths,
    circularDependencies,
    parseErrors
  });

  // Step 7: React Flow graph & CodeFlow-compatible workflow schema
  const { graph, workflowPhases } = buildArchitectureGraph({
    repoMeta,
    filesByLayer,
    fileStatsMap,
    resolvedEdges,
    routesByFile,
    techStack
  });

  const durationMs = Math.max(0, Date.now() - startedAt);
  const metrics = {
    filesAnalyzed: normalizedFiles.length,
    codeFilesParsed: codeFiles.length - parseErrors.length,
    dependencyEdges: resolvedEdges.length,
    layerCounts,
    circularDependencies,
    hubFiles,
    orphanFiles,
    hygieneFlags,
    parseErrors,
    skippedFiles,
    durationMs
  };

  const repoTitle = repoMeta.fullName || repoMeta.repo || "Analyzed Repository";
  const workflowData = {
    root: {
      id: "workflow",
      label: repoTitle,
      children: workflowPhases.length > 0
        ? workflowPhases
        : [
            {
              id: "infrastructure",
              label: "Infrastructure",
              color: "#64748b",
              children: [
                {
                  id: "empty-repo",
                  label: "No analyzable source files",
                  details: "No JS/TS or manifest files were found within the repository scan limits.",
                  tools: [],
                  features: [],
                  databaseTables: [],
                  apiEndpoints: [],
                  testingTools: [],
                  deploymentTools: []
                }
              ]
            }
          ]
    },
    techStack: summarizeTechStackForWorkflow(techStack),
    techStackDetails: buildTechStackDetails(techStack),
    bashCommand: repoMeta.htmlUrl
      ? `git clone ${repoMeta.htmlUrl}.git && cd ${repoMeta.repo || "repo"}`
      : ""
  };

  return {
    graph,
    stack: techStack,
    routes,
    metrics,
    workflowData
  };
};
