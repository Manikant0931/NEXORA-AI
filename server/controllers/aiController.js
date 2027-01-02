import { clerkClient, getAuth } from "@clerk/express";
import { 
  openai, 
  chatModel, 
  createChatCompletion,
  isOpenAIProvider 
} from "../configs/openai.js";
import sql from "../configs/db.js";
import {
  ensureDbReady,
  requirePersistentDatabase
} from "../services/dbHelper.js";
import { consumeAiUsage } from "../middlewares/aiUsage.js";
import { generateValidatedWorkflow, streamChatCompletion } from "../services/aiService.js";
import { deriveWorkflowTitle, saveWorkflowRecord } from "./workflowController.js";
import { logUserActivity, saveChatMessage } from "../services/activityLogger.js";
import { CREDIT_COSTS } from "../middlewares/creditsMiddleware.js";
import { isRedisConfigured } from "../configs/redis.js";
import { enqueueNexoraJob } from "../queues/nexoraQueue.js";
import {
  findSemanticMatch,
  generateEmbedding,
  recordGenerationTelemetry,
  storeSemanticCache
} from "../services/semanticCacheService.js";
import { createRequire } from "module";

const initSseResponse = (res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") {
    res.flushHeaders();
  }
};

const sendSseEvent = (res, payload) => {
  if (res.writableEnded || res.destroyed) return;
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
};

const attachDisconnectAbort = (req, res) => {
  const abortController = new AbortController();
  const handleDisconnect = () => {
    if (!res.writableEnded && !abortController.signal.aborted) {
      abortController.abort();
    }
  };
  res.on("close", handleDisconnect);
  req.on("aborted", handleDisconnect);
  const cleanup = () => {
    res.off("close", handleDisconnect);
    req.off("aborted", handleDisconnect);
  };
  return { abortController, cleanup };
};

const require = createRequire(import.meta.url);
// Ensure Vercel bundles the canvas dependency that pdf-parse loads dynamically.
require("@napi-rs/canvas");
const pdfParse = require("pdf-parse");
const mammoth = require("mammoth");
const PDFDocument = require("pdfkit");

// Defensive helper to parse PDF using either pdf-parse v1 (function) or v2 (class)
const extractTextFromPdf = async (buffer) => {
  if (pdfParse && typeof pdfParse.PDFParse === 'function') {
    console.log("📄 Parsing PDF using pdf-parse v2+ PDFParse class API");
    const parser = new pdfParse.PDFParse({ data: buffer });
    const textResult = await parser.getText();
    return textResult.text;
  }
  
  const pdfParseFn = typeof pdfParse === 'function' ? pdfParse : (pdfParse.default || pdfParse);
  if (typeof pdfParseFn === 'function') {
    console.log("📄 Parsing PDF using pdf-parse v1 standard function API");
    const parsedData = await pdfParseFn(buffer);
    return parsedData.text;
  }
  
  throw new Error("Unable to locate a valid PDF parsing function or class in 'pdf-parse' package.");
};

// Helper to clean JSON string returned by AI models
const cleanJsonString = (str) => {
  if (!str) return "";
  return str
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();
};

const respondWithAiError = (res, error, action) => {
  const isConfigurationError = error?.code === 'AI_NOT_CONFIGURED';
  const isDatabaseUnavailable = error?.code === 'DATABASE_UNAVAILABLE';
  console.error(`${action} failed:`, error?.status ? `HTTP ${error.status}` : '', error?.code || error?.name || 'UNKNOWN_ERROR');
  return res.status(isConfigurationError || isDatabaseUnavailable ? 503 : 500).json({
    success: false,
    message: isConfigurationError
      ? 'AI generation is not configured on the server.'
      : isDatabaseUnavailable
        ? 'Persistent storage is unavailable; generated work cannot be saved.'
        : 'The AI request could not be completed.'
  });
};

export const getDashboardOverview = async (req, res) => {
  const { userId } = req;
  if (!userId) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }

  try {
    await ensureDbReady();
    const [recentCreations, [summary]] = await Promise.all([
      sql`
        SELECT id, prompt, content, type, created_at
        FROM creations
        WHERE user_id = ${userId}
        ORDER BY created_at DESC
        LIMIT 10
      `,
      sql`
        SELECT
          COUNT(*)::int AS total_creations,
          COUNT(*) FILTER (
            WHERE created_at >= date_trunc('month', CURRENT_TIMESTAMP)
          )::int AS creations_this_month
        FROM creations
        WHERE user_id = ${userId}
      `
    ]);

    const totalCreations = Number(summary?.total_creations);
    const creationsThisMonth = Number(summary?.creations_this_month);
    if (
      !Number.isSafeInteger(totalCreations) ||
      !Number.isSafeInteger(creationsThisMonth) ||
      totalCreations < 0 ||
      creationsThisMonth < 0
    ) {
      throw new Error("Dashboard creation counts returned invalid values.");
    }

    return res.json({
      success: true,
      data: {
        creations: recentCreations,
        totalCreations,
        creationsThisMonth
      }
    });
  } catch (error) {
    console.error("getDashboardOverview failed:", error?.code || error?.name || "UNKNOWN_ERROR");
    return res.status(503).json({
      success: false,
      message: "Workspace activity is unavailable right now."
    });
  }
};

// ==========================================
// SECTION 1: AI ARTICLE GENERATOR CONTROLLER
// ==========================================
export const generateArticle = async (req, res) => {
  try {
    const { userId } = req;
    const { prompt, length } = req.body || {};

    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    if (typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ success: false, message: "Prompt is required." });
    }

    const requestedLength = Number(length);
    const maxTokens = Number.isInteger(requestedLength)
      ? Math.min(Math.max(requestedLength, 100), 4000)
      : 500;

    await ensureDbReady();
    requirePersistentDatabase();
    if (!await consumeAiUsage(req, res)) return;

    const response = await createChatCompletion({
      model: chatModel,
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.7,
      max_tokens: maxTokens,
    });

    const content = response.choices[0].message.content;

    await sql`INSERT INTO creations (user_id, prompt, content, type) VALUES (${userId}, ${prompt}, ${content}, 'article')`;

    return res.json({ success: true, content });

  } catch (error) {
    return respondWithAiError(res, error, "generateArticle");
  }
};

// ==========================================
// SECTION 1b: AI BLOG TITLE GENERATOR CONTROLLER
// ==========================================
const ALLOWED_TITLE_TONES = new Set([
  'SEO-Focused',
  'Catchy',
  'Professional',
  'Conversational',
  'How-To',
  'Listicle'
]);

export const parseBlogTitlesResponse = (rawContent, fallbackStyle = 'SEO-Focused') => {
  const cleaned = cleanJsonString(rawContent);
  let candidates = [];

  if (cleaned) {
    try {
      const parsed = JSON.parse(cleaned);
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.titles)
          ? parsed.titles
          : [];

      candidates = list.map((entry) => {
        if (typeof entry === 'string') {
          return { title: entry, style: fallbackStyle, hook: '' };
        }
        if (entry && typeof entry === 'object') {
          return {
            title: typeof entry.title === 'string' ? entry.title : '',
            style: typeof entry.style === 'string' && entry.style.trim() ? entry.style.trim() : fallbackStyle,
            hook: typeof entry.hook === 'string' ? entry.hook.trim() : ''
          };
        }
        return null;
      }).filter(Boolean);
    } catch {
      // Fallback: extract numbered/bulleted lines if a model returns plain text
      candidates = cleaned
        .split(/\r?\n/)
        .map((line) => line.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '').trim())
        .map((line) => line.replace(/^\*\*(.+?)\*\*$/, '$1').trim())
        .filter((line) => line.length >= 6 && line.length <= 160 && !/^[{}\[\]]+$/.test(line))
        .map((line) => ({ title: line, style: fallbackStyle, hook: '' }));
    }
  }

  const seen = new Set();
  const normalized = [];
  for (const item of candidates) {
    const cleanTitle = item.title
      .trim()
      .replace(/^["'“”]+|["'“”]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleanTitle) continue;
    const dedupeKey = cleanTitle.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    normalized.push({
      title: cleanTitle,
      style: item.style.slice(0, 40),
      hook: item.hook.slice(0, 180)
    });
  }

  return normalized;
};

export const generateBlogTitles = async (req, res) => {
  try {
    const { userId } = req;
    const { keyword, category, tone, count } = req.body || {};

    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    if (typeof keyword !== 'string' || !keyword.trim()) {
      return res.status(400).json({ success: false, message: "Please enter a keyword or topic." });
    }

    const cleanKeyword = keyword.trim().slice(0, 200);
    const safeCategory = typeof category === 'string' && category.trim()
      ? category.trim().slice(0, 80)
      : 'General';
    const safeTone = typeof tone === 'string' && ALLOWED_TITLE_TONES.has(tone.trim())
      ? tone.trim()
      : 'SEO-Focused';
    const parsedCount = Number(count);
    const requestedCount = Number.isInteger(parsedCount)
      ? Math.min(Math.max(parsedCount, 3), 12)
      : 6;

    await ensureDbReady();
    requirePersistentDatabase();
    if (!await consumeAiUsage(req, res)) return;

    const systemPrompt = `You are a senior editorial strategist and SEO headline writer for Nexora AI.
Generate exactly ${requestedCount} original, compelling, non-clickbait blog post titles tailored to the user's keyword, category, and tone.
Rules:
- Every title must be distinct, natural-sounding, and directly incorporate or clearly reflect the topic.
- Aim for crisp headlines (roughly 40–75 characters when natural) suitable for strong click-through rate and search intent.
- Avoid generic filler words and clichés ("Unlock", "Unleash", "Revolutionize", "Game-Changer").
- Return strictly one valid JSON object matching this exact schema (no markdown fences or commentary):
{
  "titles": [
    {
      "title": "Blog headline text",
      "style": "Short angle label (e.g., How-To, Guide, Insight, Case Study, Listicle, Opinion)",
      "hook": "One crisp sentence explaining why this headline works for readers or SEO"
    }
  ]
}`;

    const userPrompt = `Keyword / Topic: "${cleanKeyword}"
Category: ${safeCategory}
Tone / Style: ${safeTone}
Number of titles: ${requestedCount}`;

    const response = await createChatCompletion({
      model: chatModel,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      response_format: { type: "json_object" },
      temperature: 0.75,
      max_tokens: 1200
    });

    const rawContent = response?.choices?.[0]?.message?.content || "";
    const titles = parseBlogTitlesResponse(rawContent, safeTone).slice(0, requestedCount);

    if (titles.length === 0) {
      throw new Error("AI provider returned no valid blog titles.");
    }

    const promptSummary = `Generate ${titles.length} ${safeTone} blog titles for "${cleanKeyword}" in ${safeCategory}`;
    const markdownContent = titles
      .map((item, index) => `${index + 1}. **${item.title}**${item.hook ? ` — ${item.hook}` : ''}`)
      .join('\n');

    const [saved] = await sql`
      INSERT INTO creations (user_id, prompt, content, type)
      VALUES (${userId}, ${promptSummary}, ${markdownContent}, 'blog-title')
      RETURNING id, prompt, content, type, created_at
    `;

    return res.json({
      success: true,
      titles,
      content: markdownContent,
      creation: saved || null,
      meta: {
        keyword: cleanKeyword,
        category: safeCategory,
        tone: safeTone,
        count: titles.length
      }
    });
  } catch (error) {
    return respondWithAiError(res, error, "generateBlogTitles");
  }
};

// ==========================================
// SECTION 2: AI PLAN GENERATOR CONTROLLER
// ==========================================
export const generatePlan = async (req, res) => {
  try {
    const { prompt } = req.body || {};
    if (typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ success: false, message: "Prompt is required." });
    }
    if (!await consumeAiUsage(req, res)) return;

    const response = await createChatCompletion({
      model: chatModel,
      messages: [
        {
          role: "system",
          content: "Return one valid JSON object describing a project plan with root, techStack, and bashCommand fields. Do not include markdown or extra text."
        },
        { role: "user", content: prompt.trim() }
      ],
      temperature: 0.3
    });
    const plan = JSON.parse(cleanJsonString(response.choices[0].message.content));
    return res.json({ success: true, plan });
  } catch (error) {
    return respondWithAiError(res, error, "generatePlan");
  }
};

// ==========================================
// SECTION 3: AI WORKFLOW BUILDER CONTROLLER
// ==========================================
export const generateWorkflow = async (req, res) => {
  try {
    const { userId } = req;
    const { userPrompt } = req.body || {};

    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    if (typeof userPrompt !== 'string' || !userPrompt.trim()) {
      return res.status(400).json({ success: false, message: "userPrompt is required" });
    }
    if (!await consumeAiUsage(req, res)) return;

    const systemPrompt = `You are a professional software architect. Your task is to analyze the user's project idea and generate a complete structured development roadmap and workflow.
You must output a single JSON object. Do not include any markdown styling, code blocks, or extra text. Output strictly valid JSON.
 conformed to the requested schema.`;

    const response = await createChatCompletion({
      model: chatModel,
      messages: [
        { role: "system", content: "You output strictly valid JSON conforming to the requested schema. No conversational filler or markdown formatting." },
        { role: "user", content: `${systemPrompt}\n\nProject idea: ${userPrompt}` }
      ],
      temperature: 0.3
    });

    const resultText = cleanJsonString(response.choices[0].message.content);
    const parsedData = JSON.parse(resultText);

    return res.json({ success: true, plan: parsedData });
  } catch (error) {
    return respondWithAiError(res, error, "generateWorkflow");
  }
};

export const createWorkflow = async (req, res) => {
  const wantsStream = req.query?.stream === 'true' || req.body?.stream === true;
  let disconnectCleanup = null;
  const startedAt = Date.now();

  try {
    const { userId } = req;
    const { userPrompt, prompt, configs, outputMode = 'both', forceRefresh = false } = req.body || {};
    const finalPrompt = userPrompt || prompt;

    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    if (typeof finalPrompt !== 'string' || !finalPrompt.trim()) {
      return res.status(400).json({ success: false, message: "Prompt is required" });
    }

    await ensureDbReady();
    requirePersistentDatabase();
    if (!await consumeAiUsage(req, res)) return;

    const cleanPrompt = finalPrompt.trim();

    // 1. Semantic pgvector cache lookup (skipped on forceRefresh or test mode)
    let promptEmbedding = null;
    if (!forceRefresh && !wantsStream && process.env.NODE_ENV !== "test") {
      promptEmbedding = await generateEmbedding(cleanPrompt);
      if (promptEmbedding) {
        const match = await findSemanticMatch(promptEmbedding, 0.90);
        if (match?.workflowData) {
          const clonedData = structuredClone(match.workflowData);
          const savedClone = await saveWorkflowRecord({
            userId,
            title: deriveWorkflowTitle(clonedData, cleanPrompt),
            prompt: cleanPrompt,
            workflowData: clonedData,
            version: 1
          });
          const durationMs = Math.max(0, Date.now() - startedAt);
          recordGenerationTelemetry({
            userId,
            jobType: "generate-codeflow",
            cacheHit: true,
            similarity: match.similarity,
            provider: "pgvector-cache",
            durationMs,
            status: "success"
          }).catch(() => {});

          res.set("X-Cache", "HIT");
          return res.status(200).json({
            success: true,
            cacheHit: true,
            similarity: match.similarity,
            durationMs,
            id: savedClone?.id || null,
            workflowId: savedClone?.id || null,
            version: savedClone?.version ?? 1,
            created_at: savedClone?.created_at || null,
            workflow: clonedData,
            plan: clonedData
          });
        }
      }
    }

    // 2. BullMQ async queue path when Redis is configured (non-streaming requests)
    if (!wantsStream && isRedisConfigured()) {
      try {
        const job = await enqueueNexoraJob("generate-codeflow", {
          userId,
          prompt: cleanPrompt,
          configs,
          outputMode,
          embedding: promptEmbedding,
          userEmail: req.userEmail,
          userName: req.userName
        });
        if (job?.id) {
          res.set("X-Cache", "MISS");
          return res.status(202).json({
            success: true,
            async: true,
            jobId: String(job.id),
            status: "queued"
          });
        }
      } catch (queueErr) {
        console.warn("[Queue] enqueue failed, falling back to sync:", queueErr?.code || queueErr?.name || "UNKNOWN_ERROR");
      }
    }

    if (wantsStream) {
      initSseResponse(res);
      const { abortController, cleanup } = attachDisconnectAbort(req, res);
      disconnectCleanup = cleanup;

      sendSseEvent(res, {
        type: "status",
        step: "starting",
        message: "Starting CodeFlow architect..."
      });

      const result = await generateValidatedWorkflow(cleanPrompt, {
        configs,
        outputMode,
        signal: abortController.signal,
        onProgress: (progress) => {
          sendSseEvent(res, {
            type: "status",
            step: progress.step,
            message: progress.message
          });
        }
      });

      if (abortController.signal.aborted) {
        return res.end();
      }

      if (!result.success) {
        logUserActivity({
          userId,
          userEmail: req.userEmail,
          userName: req.userName,
          module: "codeflow",
          action: `CodeFlow failed: ${cleanPrompt.slice(0, 80)}`,
          metadata: {
            prompt: cleanPrompt.slice(0, 200),
            provider: result.meta?.provider || "none",
            retries: result.meta?.retries ?? 0,
            latencyMs: result.meta?.durationMs ?? 0,
            creditsUsed: CREDIT_COSTS.workflow,
            error: result.error
          },
          status: "failed"
        });
        sendSseEvent(res, {
          type: "error",
          statusCode: result.statusCode,
          error: result.error,
          message: result.error,
          ...(result.details ? { details: result.details } : {})
        });
        return res.end();
      }

      sendSseEvent(res, {
        type: "status",
        step: "saving",
        message: "Saving to database..."
      });

      const saved = await saveWorkflowRecord({
        userId,
        title: deriveWorkflowTitle(result.data, cleanPrompt),
        prompt: cleanPrompt,
        workflowData: result.data,
        version: 1
      });

      logUserActivity({
        userId,
        userEmail: req.userEmail,
        userName: req.userName,
        module: "codeflow",
        action: `Generated CodeFlow: ${saved?.title || cleanPrompt.slice(0, 80)}`,
        metadata: {
          prompt: cleanPrompt.slice(0, 200),
          provider: result.meta?.provider || "none",
          retries: result.meta?.retries ?? 0,
          latencyMs: result.meta?.durationMs ?? 0,
          creditsUsed: CREDIT_COSTS.workflow,
          resourceId: saved?.id || null
        },
        status: "success"
      });

      sendSseEvent(res, {
        type: "done",
        id: saved?.id,
        version: saved?.version ?? 1,
        created_at: saved?.created_at,
        provider: result.meta?.provider || "none",
        retries: result.meta?.retries ?? 0,
        workflow: result.data,
        plan: result.data
      });
      return res.end();
    }

    const result = await generateValidatedWorkflow(cleanPrompt, {
      configs,
      outputMode
    });

    res.set('X-Cache', 'MISS');
    res.set('X-AI-Provider', result.meta?.provider || 'none');
    res.set('X-AI-Retries', String(result.meta?.retries ?? 0));

    if (!result.success) {
      logUserActivity({
        userId,
        userEmail: req.userEmail,
        userName: req.userName,
        module: "codeflow",
        action: `CodeFlow failed: ${cleanPrompt.slice(0, 80)}`,
        metadata: {
          prompt: cleanPrompt.slice(0, 200),
          provider: result.meta?.provider || "none",
          retries: result.meta?.retries ?? 0,
          latencyMs: result.meta?.durationMs ?? 0,
          creditsUsed: CREDIT_COSTS.workflow,
          error: result.error
        },
        status: "failed"
      });
      return res.status(result.statusCode).json({
        success: false,
        error: result.error,
        message: result.error,
        ...(result.details ? { details: result.details } : {})
      });
    }

    const saved = await saveWorkflowRecord({
      userId,
      title: deriveWorkflowTitle(result.data, cleanPrompt),
      prompt: cleanPrompt,
      workflowData: result.data,
      version: 1
    });

    if (process.env.NODE_ENV !== "test") {
      const vec = promptEmbedding || await generateEmbedding(cleanPrompt);
      if (vec) {
        storeSemanticCache(cleanPrompt, vec, result.data).catch(() => {});
      }
      recordGenerationTelemetry({
        userId,
        jobType: "generate-codeflow",
        cacheHit: false,
        provider: result.meta?.provider || "none",
        durationMs: Math.max(0, Date.now() - startedAt),
        status: "success"
      }).catch(() => {});
    }

    logUserActivity({
      userId,
      userEmail: req.userEmail,
      userName: req.userName,
      module: "codeflow",
      action: `Generated CodeFlow: ${saved?.title || cleanPrompt.slice(0, 80)}`,
      metadata: {
        prompt: cleanPrompt.slice(0, 200),
        provider: result.meta?.provider || "none",
        retries: result.meta?.retries ?? 0,
        latencyMs: result.meta?.durationMs ?? 0,
        creditsUsed: CREDIT_COSTS.workflow,
        resourceId: saved?.id || null
      },
      status: "success"
    });

    return res.status(200).json({
      success: true,
      cacheHit: false,
      durationMs: Math.max(0, Date.now() - startedAt),
      id: saved?.id,
      workflowId: saved?.id,
      version: saved?.version ?? 1,
      created_at: saved?.created_at,
      workflow: result.data,
      plan: result.data
    });
  } catch (error) {
    if (res.headersSent) {
      if (error?.name !== "AbortError") {
        console.error("createWorkflow stream failed:", error?.code || error?.name || "UNKNOWN_ERROR");
        sendSseEvent(res, {
          type: "error",
          message: "The AI workflow stream could not be completed."
        });
      }
      return res.end();
    }
    return respondWithAiError(res, error, "createWorkflow");
  } finally {
    disconnectCleanup?.();
  }
};

const generateImageWithCloudflare = async (prompt) => {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!accountId || !apiToken) return null;

  const model = process.env.CLOUDFLARE_IMAGE_MODEL?.trim() || '@cf/black-forest-labs/flux-1-schnell';
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ prompt, num_steps: 4 }),
      signal: AbortSignal.timeout(25000)
    }
  );
  if (!response.ok) {
    const err = new Error(`Cloudflare image request failed (${response.status})`);
    err.status = response.status;
    throw err;
  }

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const payload = await response.json();
    const base64 = payload?.result?.image;
    if (!base64) throw new Error('Cloudflare returned no image payload.');
    return `data:image/png;base64,${base64}`;
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  return `data:${contentType.split(';')[0] || 'image/png'};base64,${buffer.toString('base64')}`;
};

const generateImageWithHuggingFace = async (prompt) => {
  const token = process.env.HF_TOKEN?.trim() || process.env.HUGGINGFACE_API_KEY?.trim();
  if (!token) return null;

  const model = process.env.HF_IMAGE_MODEL?.trim() || 'black-forest-labs/FLUX.1-schnell';
  const response = await fetch(
    `https://router.huggingface.co/hf-inference/models/${model}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'image/png'
      },
      body: JSON.stringify({ inputs: prompt }),
      signal: AbortSignal.timeout(30000)
    }
  );
  if (!response.ok) {
    const err = new Error(`Hugging Face image request failed (${response.status})`);
    err.status = response.status;
    throw err;
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  const mimeType = (response.headers.get('content-type') || 'image/png').split(';')[0];
  return `data:${mimeType};base64,${buffer.toString('base64')}`;
};

const generateImageWithOpenRouter = async (prompt) => {
  const key = process.env.OPENROUTER_API_KEY?.trim();
  if (!key) return null;

  const model = process.env.OPENROUTER_IMAGE_MODEL?.trim() || 'google/gemini-3.1-flash-lite-image';
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model,
      modalities: ['image', 'text'],
      messages: [{ role: 'user', content: prompt }]
    }),
    signal: AbortSignal.timeout(30000)
  });
  if (!response.ok) {
    const err = new Error(`OpenRouter image request failed (${response.status})`);
    err.status = response.status;
    throw err;
  }

  const payload = await response.json();
  const imgUrl = payload?.choices?.[0]?.message?.images?.[0]?.image_url?.url;
  if (!imgUrl) throw new Error('OpenRouter returned no image URL.');
  return imgUrl;
};

const generateImageWithGemini = async (prompt) => {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;

  const model = process.env.GEMINI_IMAGE_MODEL?.trim() || 'gemini-2.5-flash-image';
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseModalities: ['IMAGE'] }
      }),
      signal: AbortSignal.timeout(30000)
    }
  );
  if (!response.ok) {
    const err = new Error(`Gemini image request failed (${response.status})`);
    err.status = response.status;
    throw err;
  }

  const payload = await response.json();
  const part = payload?.candidates?.[0]?.content?.parts?.find((p) => p?.inlineData?.data);
  if (!part) throw new Error('Gemini returned no image bytes.');
  return `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
};

const generateImageWithPollinations = (prompt) => {
  const seed = Math.floor(Math.random() * 1000000);
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&nologo=true&seed=${seed}`;
};

const synthesizeImage = async (finalPrompt) => {
  const preferred = process.env.IMAGE_PROVIDER?.trim().toLowerCase() || 'auto';
  const candidates = [];

  if (preferred === 'openai' || (preferred === 'auto' && isOpenAIProvider)) {
    candidates.push(['openai', async () => {
      const response = await openai.images.generate({
        model: 'dall-e-3',
        prompt: finalPrompt,
        n: 1,
        size: '1024x1024'
      });
      return response.data[0].url;
    }]);
  }
  if (preferred === 'cloudflare' || preferred === 'auto') {
    candidates.push(['cloudflare', () => generateImageWithCloudflare(finalPrompt)]);
  }
  if (preferred === 'huggingface' || preferred === 'auto') {
    candidates.push(['huggingface', () => generateImageWithHuggingFace(finalPrompt)]);
  }
  if (preferred === 'openrouter') {
    candidates.push(['openrouter', () => generateImageWithOpenRouter(finalPrompt)]);
  }
  if (preferred === 'gemini') {
    candidates.push(['gemini', () => generateImageWithGemini(finalPrompt)]);
  }

  for (const [providerName, run] of candidates) {
    try {
      const result = await run();
      if (result) {
        console.log(`🎨 Image synthesized via ${providerName}.`);
        return result;
      }
    } catch (err) {
      console.warn(
        `Image provider ${providerName} failed; trying next fallback:`,
        err?.status ? `HTTP ${err.status}` : '',
        err?.code || err?.name || 'UNKNOWN_ERROR'
      );
    }
  }

  return generateImageWithPollinations(finalPrompt);
};

// ==========================================
// SECTION 4: AI IMAGE GENERATOR CONTROLLER
// ==========================================
export const generateImage = async (req, res) => {
  try {
    const { userId } = req;
    const { prompt, style } = req.body || {};

    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    if (typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ success: false, message: "Prompt is required" });
    }

    await ensureDbReady();
    requirePersistentDatabase();
    if (!await consumeAiUsage(req, res)) return;

    const finalPrompt = style && style !== 'None' 
      ? `${prompt}, high-fidelity ${style} style, futuristic premium AI SaaS style, 8k resolution, photorealistic` 
      : `${prompt}, futuristic premium AI SaaS style, 8k resolution, photorealistic`;

    const imageUrl = await synthesizeImage(finalPrompt);

    await sql`INSERT INTO creations (user_id, prompt, content, type) VALUES (${userId}, ${prompt}, ${imageUrl}, 'image')`;

    logUserActivity({
      userId,
      userEmail: req.userEmail,
      userName: req.userName,
      module: "image_gen",
      action: `Generated image: ${prompt.trim().slice(0, 80)}`,
      metadata: {
        prompt: prompt.trim().slice(0, 200),
        style: style || "None",
        creditsUsed: CREDIT_COSTS.image
      },
      status: "success"
    });

    return res.json({
      success: true,
      imageUrl: imageUrl
    });
  } catch (error) {
    return respondWithAiError(res, error, "generateImage");
  }
};

// ==========================================
// COMMUNITY CREATIONS GALLERY CONTROLLERS
// ==========================================
export const getCommunityCreations = async (req, res) => {
  try {
    let viewerId = null;
    try {
      viewerId = getAuth(req)?.userId || null;
    } catch {
      viewerId = null;
    }

    const scope = req.query.scope === 'mine' ? 'mine' : 'all';
    const sort = req.query.sort === 'popular' ? 'popular' : 'newest';
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const searchPattern = rawQuery ? `%${rawQuery}%` : null;

    if (scope === 'mine' && !viewerId) {
      return res.json({ success: true, creations: [] });
    }

    await ensureDbReady();
    requirePersistentDatabase();

    const rows = scope === 'mine'
      ? await sql`
          SELECT
            c.id,
            c.prompt,
            c.content,
            c.type,
            c.created_at,
            (c.user_id = ${viewerId}) AS is_mine,
            COUNT(cl.user_id)::int AS likes_count,
            BOOL_OR(cl.user_id = ${viewerId}) AS liked_by_me
          FROM creations c
          LEFT JOIN creation_likes cl ON cl.creation_id = c.id
          WHERE c.type = 'image'
            AND c.user_id = ${viewerId}
            AND (${searchPattern}::text IS NULL OR c.prompt ILIKE ${searchPattern})
          GROUP BY c.id
          ORDER BY
            CASE WHEN ${sort}::text = 'popular' THEN COUNT(cl.user_id)::int ELSE 0 END DESC,
            c.created_at DESC
          LIMIT 60
        `
      : await sql`
          SELECT
            c.id,
            c.prompt,
            c.content,
            c.type,
            c.created_at,
            COALESCE(c.user_id = ${viewerId}::text, FALSE) AS is_mine,
            COUNT(cl.user_id)::int AS likes_count,
            COALESCE(BOOL_OR(cl.user_id = ${viewerId}::text), FALSE) AS liked_by_me
          FROM creations c
          LEFT JOIN creation_likes cl ON cl.creation_id = c.id
          WHERE c.type = 'image'
            AND (${searchPattern}::text IS NULL OR c.prompt ILIKE ${searchPattern})
          GROUP BY c.id
          ORDER BY
            CASE WHEN ${sort}::text = 'popular' THEN COUNT(cl.user_id)::int ELSE 0 END DESC,
            c.created_at DESC
          LIMIT 60
        `;

    return res.json({
      success: true,
      creations: rows.map((row) => ({
        id: row.id,
        prompt: row.prompt,
        content: row.content,
        type: row.type,
        created_at: row.created_at,
        likesCount: Number(row.likes_count || 0),
        likedByMe: Boolean(row.liked_by_me),
        isMine: Boolean(row.is_mine)
      }))
    });
  } catch (error) {
    console.error("getCommunityCreations failed:", error?.status ? `HTTP ${error.status}` : '', error?.code || error?.name || "UNKNOWN_ERROR");
    return res.status(503).json({
      success: false,
      message: "Community creations are temporarily unavailable."
    });
  }
};

export const toggleCreationLike = async (req, res) => {
  try {
    const { userId } = req;
    const creationId = Number(req.params.id);

    if (!userId) {
      return res.status(401).json({ success: false, message: "Please sign in to like creations." });
    }
    if (!Number.isInteger(creationId) || creationId <= 0) {
      return res.status(400).json({ success: false, message: "Invalid creation ID." });
    }

    await ensureDbReady();
    requirePersistentDatabase();

    const [exists] = await sql`SELECT id FROM creations WHERE id = ${creationId} AND type = 'image'`;
    if (!exists) {
      return res.status(404).json({ success: false, message: "Creation not found." });
    }

    const [existingLike] = await sql`
      SELECT 1 FROM creation_likes
      WHERE creation_id = ${creationId} AND user_id = ${userId}
    `;

    let liked;
    if (existingLike) {
      await sql`
        DELETE FROM creation_likes
        WHERE creation_id = ${creationId} AND user_id = ${userId}
      `;
      liked = false;
    } else {
      await sql`
        INSERT INTO creation_likes (creation_id, user_id)
        VALUES (${creationId}, ${userId})
        ON CONFLICT (creation_id, user_id) DO NOTHING
      `;
      liked = true;
    }

    const [summary] = await sql`
      SELECT COUNT(*)::int AS likes_count
      FROM creation_likes
      WHERE creation_id = ${creationId}
    `;

    return res.json({
      success: true,
      liked,
      likesCount: Number(summary?.likes_count || 0)
    });
  } catch (error) {
    console.error("toggleCreationLike failed:", error?.status ? `HTTP ${error.status}` : '', error?.code || error?.name || "UNKNOWN_ERROR");
    return res.status(503).json({
      success: false,
      message: "Could not update like right now."
    });
  }
};

// ==========================================
// SECTION 5: BACKGROUND REMOVER CONTROLLER
// ==========================================
export const removeBackground = async (req, res) => {
  try {
    let base64Image = req.body.image;

    // Handle direct file uploads via Multer
    if (req.file) {
      base64Image = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
      console.log("📂 Multer upload captured in removeBackground");
    }

    if (!base64Image) {
      return res.status(400).json({ success: false, message: "No image file or base64 representation provided" });
    }
    if (!await consumeAiUsage(req, res)) return;

    // Mirror image data back to be rendered interactively on high fidelity client canvas chroma mask
    logUserActivity({
      userId: req.userId,
      userEmail: req.userEmail,
      userName: req.userName,
      module: "bg_remove",
      action: "Processed background removal",
      metadata: {
        creditsUsed: CREDIT_COSTS.removeBackground,
        hasFileUpload: Boolean(req.file)
      },
      status: "success"
    });

    res.json({
      success: true,
      processedImage: base64Image
    });
  } catch (error) {
    console.error("removeBackground failed:", error?.code || error?.name || "UNKNOWN_ERROR");
    return res.status(500).json({ success: false, message: "The image could not be processed." });
  }
};

// ==========================================
// SECTION 6: RESUME REVIEWER CONTROLLER
// ==========================================
export const reviewResume = async (req, res) => {
  try {
    const body = req.body || {};
    let resumeText = typeof body.resumeText === 'string' ? body.resumeText : "";
    const { jobDescription } = body;

    // Handle direct file uploads in memory buffers
    if (req.file) {
      const buffer = req.file.buffer;
      const fileName = req.file.originalname.toLowerCase();
      
      if (fileName.endsWith('.pdf')) {
        try {
          resumeText = await extractTextFromPdf(buffer);
        } catch (pdfErr) {
          console.error("PDF parsing failed:", pdfErr?.code || pdfErr?.name || "UNKNOWN_ERROR");
          return res.status(400).json({ success: false, message: "Failed to parse the uploaded PDF file." });
        }
      } else if (fileName.endsWith('.docx')) {
        try {
          const parsedData = await mammoth.extractRawText({ buffer });
          resumeText = parsedData.value;
        } catch (docxErr) {
          console.error("DOCX parsing failed:", docxErr?.code || docxErr?.name || "UNKNOWN_ERROR");
          return res.status(400).json({ success: false, message: "Failed to parse the uploaded DOCX file." });
        }
      } else {
        // Plain text buffer conversion
        resumeText = buffer.toString('utf-8');
      }
    }

    if (!resumeText || !resumeText.trim()) {
      return res.status(400).json({ success: false, message: "Resume text content is empty or unsupported" });
    }
    if (!await consumeAiUsage(req, res)) return;

    const targetJob = typeof jobDescription === 'string' && jobDescription.trim()
      ? jobDescription.trim()
      : "General Professional Software Engineer / Developer role";

    const systemPrompt = `You are a deeply empathetic Principal Recruiter, Executive Career Coach, and master resume writer who has helped thousands of engineers and creators land life-changing roles.

Your job is to review the candidate's resume for the target role: "${targetJob}".
Be warm, sharp, deeply specific to THIS person's real work, and genuinely uplifting—when they read your feedback and rewritten resume, they should feel *seen*, proud of what they've built, and excited to send it out.

Strict integrity rules:
- NEVER invent fake employers, degrees, certifications, dates, or fabricated numbers.
- Where a metric would make a bullet shine and the candidate didn't give one, write a subtle placeholder like [X%] or [N users] so they can plug in their real figure.
- Avoid tired AI clichés ("results-driven", "dynamic team player", "passionate self-starter", "leveraged synergies"). Write with human clarity, rhythm, and conviction.

Produce a single valid JSON object (no markdown code fences, no text outside JSON) matching this EXACT schema:
{
  "atsScore": 78,
  "skills": ["Categorized or crisp core skills actually present in the resume"],
  "education": ["Degree, institution, graduation year / honors extracted accurately"],
  "projects": ["Project Name — sharp 1-line summary highlighting stack and real problem solved"],
  "experience": ["Role @ Company (Dates) — concise high-signal summary of scope & impact"],
  "keywords": ["High-value role keywords already well-represented in this resume"],
  "missingKeywords": ["Specific high-signal skills, patterns, or keywords from the target role that are missing"],
  "formattingIssues": ["Concrete, resume-specific layout/hierarchy/scannability improvements (e.g., where the eye gets lost or spacing feels dense)"],
  "grammarSuggestions": ["Exact before → after rewrites quoted from their resume (e.g., 'Worked on backend APIs' → 'Engineered REST APIs handling [N] req/day, cutting latency by [X%]')"],
  "improvementSuggestions": ["4-6 heartfelt, high-leverage coaching notes blending WHY a hiring manager cares with exactly how to elevate this resume from good to unforgettable"],
  "improvedResume": "# Full Name\\n*Target Role Positioning Headline*\\n\\n## Executive Summary\\n3 vivid, human sentences capturing their craft, trajectory, and unique value.\\n\\n## Core Competencies\\n- **Languages & Core:** ...\\n- **Frameworks & Systems:** ...\\n- **Cloud, Data & Tooling:** ...\\n\\n## Experience\\n### Role Title | Company | Dates\\n- Strong **Action → What You Built → Why It Mattered** bullet.\\n\\n## Selected Projects\\n### Project Name — Crisp Tagline\\n- Architecture, technical craft, and real user impact bullet.\\n\\n## Education\\n- Degree, Institution | Dates & Honors"
}`;

    const response = await createChatCompletion({
      model: chatModel,
      messages: [
        {
          role: "system",
          content: "You are an elite human career coach and ATS expert. Return strictly one valid JSON object matching the requested schema with rich, authentic, cliché-free writing. No markdown code fences or extra commentary."
        },
        { role: "user", content: `${systemPrompt}\n\nCandidate Resume Text:\n${resumeText}` }
      ],
      response_format: { type: "json_object" },
      temperature: 0.35,
      max_tokens: 3800
    });

    const resultText = cleanJsonString(response.choices[0].message.content);
    const parsedData = JSON.parse(resultText);

    if (typeof parsedData.atsScore !== 'undefined') {
      const numericScore = Math.round(Number(parsedData.atsScore));
      if (Number.isFinite(numericScore)) {
        parsedData.atsScore = Math.min(100, Math.max(0, numericScore));
      }
    }

    logUserActivity({
      userId: req.userId,
      userEmail: req.userEmail,
      userName: req.userName,
      module: "resume_review",
      action: `Reviewed resume${typeof jobDescription === "string" && jobDescription.trim() ? `: ${jobDescription.trim().slice(0, 60)}` : ""}`,
      metadata: {
        atsScore: parsedData.atsScore ?? null,
        creditsUsed: CREDIT_COSTS.resume
      },
      status: "success"
    });

    return res.json({
      success: true,
      analysis: parsedData
    });
  } catch (error) {
    return respondWithAiError(res, error, "reviewResume");
  }
};

// ==========================================
// SECTION 6a: LIVE RESUME MODIFIER CONTROLLER
// ==========================================
export const modifyResume = async (req, res) => {
  try {
    const { resumeText, prompt, jobDescription } = req.body || {};

    if (typeof resumeText !== 'string' || !resumeText.trim()) {
      return res.status(400).json({ success: false, message: "Resume text is empty or missing" });
    }
    if (typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ success: false, message: "User prompt is empty or missing" });
    }
    if (!await consumeAiUsage(req, res)) return;

    const targetJob = typeof jobDescription === 'string' && jobDescription.trim()
      ? jobDescription.trim()
      : "General Professional Software Engineer / Developer role";

    const systemPrompt = `You are an elite executive resume writer and human storyteller refining a candidate's resume live.
Apply the user's exact request: "${prompt}"
Target role: "${targetJob}"

Craft standards:
1. Execute the requested change completely and seamlessly so it reads naturally alongside the rest of the resume.
2. Elevate tone, cadence, and precision—every bullet should follow **Action → Craft/Decision → Real Impact**, written so the candidate feels genuinely proud reading it.
3. Preserve factual integrity: NEVER invent fake employers, dates, or fabricated numbers. Use subtle [X%] / [N] placeholders if a real metric would strengthen a new bullet.
4. Avoid clichés ("results-driven", "hard-working", "synergy", "passionate self-starter"). Keep it crisp, human, and ATS-friendly.
5. Output ONLY pure, clean Markdown (# Name, ## Sections, ### Roles/Projects, **bold** emphasis, - bullets). Do NOT wrap in \`\`\`markdown fences and include zero conversational text.`;

    const response = await createChatCompletion({
      model: chatModel,
      messages: [
        { role: "system", content: "You refine resumes in pure, publication-grade Markdown. Return only the updated Markdown document with no code fences, intros, or commentary." },
        { role: "user", content: `${systemPrompt}\n\nCurrent Resume Text:\n${resumeText}` }
      ],
      temperature: 0.45,
      max_tokens: 3000
    });

    const updatedResume = (response.choices[0].message.content || "")
      .replace(/^```(?:markdown|md)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    return res.json({
      success: true,
      updatedResume: updatedResume
    });
  } catch (error) {
    return respondWithAiError(res, error, "modifyResume");
  }
};

// ==========================================
// SECTION 6b: AI RESUME GENERATOR CONTROLLER
// ==========================================
export const generateResume = async (req, res) => {
  try {
    const { name, skills, projects, education, experience, jobTitle } = req.body || {};

    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ success: false, message: "Full Name is required to build a resume." });
    }
    if (!await consumeAiUsage(req, res)) return;

    const targetTitle = typeof jobTitle === 'string' && jobTitle.trim()
      ? jobTitle.trim()
      : "Software Engineer & Builder";

    const hasExperience = typeof experience === 'string' && experience.trim() && !/^(none|n\/a|fresher|-)+$/i.test(experience.trim());

    const systemPrompt = `You are a master career biographer and executive resume designer whose writing makes people pause and feel deeply proud of their own journey.

Craft an unforgettable, publication-grade, ATS-ready resume in pure Markdown for "${name.trim()}" targeting "${targetTitle}".
Even if the candidate provided brief or humble notes, honor their real craft, growth mindset, and ambition—reflect their best self with dignity, clarity, and unmistakable human warmth.

Strict authenticity rules:
- NEVER invent fake employers, degrees, GPAs, certifications, or fabricated metrics.
- Only cite facts the candidate shared; if a metric would elevate a bullet, include at most one subtle placeholder like [X%] or [N users] where genuinely helpful.
- ZERO generic clichés ("results-driven", "hard-working team player", "passionate self-starter", "leveraged synergies"). Every sentence must feel thoughtfully written for this exact human being.

Candidate details:
- Full Name: ${name.trim()}
- Target Role: ${targetTitle}
- Skills: ${skills || "Not specified yet"}
- Experience: ${experience || "Early-career / project-focused"}
- Projects: ${projects || "Not specified yet"}
- Education: ${education || "Not specified yet"}

Required Markdown structure (pure Markdown only, NO code fences, NO intros/outros):
# ${name.trim()}
*${targetTitle} — concise 5-to-8 word positioning line capturing their craft*

## Executive Summary
Write 3 evocative, confident, human sentences connecting what they build, how they think, and the value they bring to a team.

## Core Skills
Organize their skills into 3-4 crisp categorized bullets using bold labels, e.g.:
- **Languages & Core:** ...
- **Frameworks & Product:** ...
- **Data, Cloud & Craft:** ...

${hasExperience ? `## Experience
For each role, use:
### Role Title | Company | Timeline
Followed by 3-4 crisp bullets using strong opening verbs and **Action → Decision/Craft → Impact** structure.` : `## Highlighted Strengths & Focus
Since formal experience wasn't listed, craft 3 sharp, dignified bullets showcasing their builder mindset, hands-on project execution, and readiness to ship in production.`}

## Selected Projects
For each project, use:
### Project Name — Short Vivid Tagline
Followed by 2-3 high-craft bullets highlighting the real problem solved, architecture/engineering choices, and outcome.

## Education
Present their education cleanly (degree, institution, timeline/focus).

Formatting rules:
- Use # for name only, *italics* for the single positioning line right beneath it, ## for major sections, ### for role/project subheadings, and - for bullets.
- Bold key labels cleanly with **text**; keep total length crisp and scannable (fits beautifully in 1-2 clean PDF pages).`;

    const response = await createChatCompletion({
      model: chatModel,
      messages: [
        { role: "system", content: "You craft deeply authentic, executive-caliber resumes in pure Markdown that make candidates proud of their story. Return only the Markdown resume with zero commentary or code fences." },
        { role: "user", content: systemPrompt }
      ],
      temperature: 0.55,
      max_tokens: 3000
    });

    const markdownResume = (response.choices[0].message.content || "")
      .replace(/^```(?:markdown|md)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    // Helper: write a line supporting inline **bold** segments without leaking raw asterisks
    const writeRichText = (doc, text, options = {}) => {
      const {
        fontSize = 9.5,
        color = '#334155',
        boldColor = '#0f172a',
        align = 'left',
        indent = 0,
        lineGap = 2.2,
        prefix = ''
      } = options;

      const segments = [];
      const regex = /\*\*(.+?)\*\*/g;
      let lastIndex = 0;
      let match;
      while ((match = regex.exec(text)) !== null) {
        if (match.index > lastIndex) {
          segments.push({ text: text.slice(lastIndex, match.index), bold: false });
        }
        segments.push({ text: match[1], bold: true });
        lastIndex = regex.lastIndex;
      }
      if (lastIndex < text.length) {
        segments.push({ text: text.slice(lastIndex), bold: false });
      }
      if (segments.length === 0) {
        segments.push({ text, bold: false });
      }

      const startX = doc.page.margins.left + indent;
      const maxWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right - indent;

      segments.forEach((seg, idx) => {
        const isLast = idx === segments.length - 1;
        doc
          .fontSize(fontSize)
          .font(seg.bold ? 'Helvetica-Bold' : 'Helvetica')
          .fillColor(seg.bold ? boldColor : color)
          .text(seg.text, idx === 0 ? startX : undefined, idx === 0 ? doc.y : undefined, {
            width: maxWidth,
            align,
            lineGap,
            continued: !isLast
          });
      });
    };

    // Dynamically compile Markdown to a refined, editorial-grade PDF via PDFKit
    const pdfBuffer = await new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({
          margin: 48,
          size: 'A4',
          bufferPages: true
        });
        const buffers = [];
        doc.on('data', chunk => buffers.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(buffers)));
        doc.on('error', err => reject(err));

        const left = doc.page.margins.left;
        const right = doc.page.width - doc.page.margins.right;
        const pageBottom = () => doc.page.height - doc.page.margins.bottom - 20;

        // Subtle top editorial accent stripe
        doc.rect(0, 0, doc.page.width, 6).fill('#312e81');
        doc.rect(0, 6, doc.page.width, 1.5).fill('#6366f1');
        doc.y = 40;

        const ensureSpace = (needed = 48) => {
          if (doc.y + needed > pageBottom()) {
            doc.addPage();
            doc.y = 44;
          }
        };

        const lines = markdownResume.split(/\r?\n/);
        let justSawTitle = false;

        lines.forEach((rawLine) => {
          const trimmed = rawLine.trim();
          if (!trimmed) {
            return;
          }

          if (trimmed.startsWith('# ')) {
            const titleText = trimmed.slice(2).replace(/\*\*/g, '').trim();
            doc.fontSize(24).font('Helvetica-Bold').fillColor('#0f172a').text(titleText, left, doc.y, {
              width: right - left,
              align: 'center'
            });
            doc.moveDown(0.25);
            justSawTitle = true;
            return;
          }

          if (justSawTitle && /^\*[^*].*[^*]\*$/.test(trimmed)) {
            const subtitle = trimmed.slice(1, -1).trim();
            doc.fontSize(10).font('Helvetica-Oblique').fillColor('#475569').text(subtitle, left, doc.y, {
              width: right - left,
              align: 'center'
            });
            doc.moveDown(0.45);
            doc.moveTo(left + 70, doc.y).lineTo(right - 70, doc.y).strokeColor('#c7d2fe').lineWidth(1).stroke();
            doc.moveDown(0.65);
            justSawTitle = false;
            return;
          }

          justSawTitle = false;

          if (trimmed.startsWith('## ')) {
            ensureSpace(58);
            doc.moveDown(0.55);
            const heading = trimmed.slice(3).replace(/\*\*/g, '').trim().toUpperCase();
            doc.fontSize(10).font('Helvetica-Bold').fillColor('#3730a3').text(heading, left, doc.y, {
              width: right - left,
              characterSpacing: 1.2
            });
            doc.moveDown(0.2);
            doc.moveTo(left, doc.y).lineTo(right, doc.y).strokeColor('#cbd5e1').lineWidth(0.9).stroke();
            doc.moveDown(0.45);
            return;
          }

          if (trimmed.startsWith('### ')) {
            ensureSpace(40);
            doc.moveDown(0.35);
            const subheading = trimmed.slice(4).replace(/\*\*/g, '').trim();
            doc.fontSize(10.5).font('Helvetica-Bold').fillColor('#0f172a').text(subheading, left, doc.y, {
              width: right - left
            });
            doc.moveDown(0.2);
            return;
          }

          if (/^[-*]\s+/.test(trimmed)) {
            ensureSpace(26);
            const bulletContent = trimmed.replace(/^[-*]\s+/, '');
            const bulletY = doc.y;
            doc.fontSize(9.5).font('Helvetica-Bold').fillColor('#4f46e5').text('•', left + 4, bulletY, {
              lineBreak: false
            });
            doc.y = bulletY;
            writeRichText(doc, bulletContent, {
              fontSize: 9.3,
              color: '#334155',
              boldColor: '#0f172a',
              indent: 15,
              lineGap: 2.0
            });
            doc.moveDown(0.22);
            return;
          }

          ensureSpace(24);
          writeRichText(doc, trimmed.replace(/^_(.+)_$/, '$1').replace(/^\*([^*]+)\*$/, '$1'), {
            fontSize: 9.4,
            color: '#334155',
            boldColor: '#0f172a',
            lineGap: 2.2
          });
          doc.moveDown(0.32);
        });

        // Subtle footer with page numbers across all generated pages (prevent blank overflow page)
        const range = doc.bufferedPageRange();
        for (let i = range.start; i < range.start + range.count; i += 1) {
          doc.switchToPage(i);
          const originalBottomMargin = doc.page.margins.bottom;
          doc.page.margins.bottom = 0;
          doc.fontSize(7.5).font('Helvetica').fillColor('#94a3b8').text(
            `${name.trim()}  •  Page ${i + 1} of ${range.count}`,
            left,
            doc.page.height - 28,
            { width: right - left, align: 'center', lineBreak: false }
          );
          doc.page.margins.bottom = originalBottomMargin;
        }

        doc.end();
      } catch (pdfErr) {
        reject(pdfErr);
      }
    });

    logUserActivity({
      userId: req.userId,
      userEmail: req.userEmail,
      userName: req.userName,
      module: "resume_builder",
      action: `Built resume PDF for ${name.trim().slice(0, 60)}`,
      metadata: {
        targetRole: targetTitle,
        creditsUsed: CREDIT_COSTS.resume
      },
      status: "success"
    });

    return res.json({
      success: true,
      markdownResume,
      pdfBase64: pdfBuffer.toString('base64')
    });

  } catch (error) {
    return respondWithAiError(res, error, "generateResume");
  }
};

// ==========================================
// SECTION 7: AI CHATBOT CONTROLLER
// ==========================================
export const handleChat = async (req, res) => {
  let disconnectCleanup = null;
  let abortController = null;

  try {
    const { message, history, stream } = req.body || {};

    if (typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ success: false, message: "Message is required" });
    }

    if (history != null && !Array.isArray(history)) {
      return res.status(400).json({ success: false, message: "Chat history must be an array." });
    }
    if (!await consumeAiUsage(req, res)) return;

    const chatHistory = (history || [])
      .filter((entry) =>
        entry &&
        ['user', 'assistant'].includes(entry.role) &&
        typeof entry.content === 'string'
      )
      .slice(-10)
      .map(({ role, content }) => ({ role, content }));
    const messages = [
      { 
        role: "system", 
        content: `You are Nexora AI's premium 24/7 AI Architect and Coding Assistant. 
You provide clear, accurate, and comprehensive help with code development, API design, system architecture, database modeling, tech stack optimization, and deployment scripts.
Support full Markdown formatting, code blocks, structured lists, and step-by-step guides. Keep your tone supportive, smart, and futuristic.`
      },
      ...chatHistory,
      { role: "user", content: message }
    ];

    // Allow explicit non-streaming fallback when caller requests stream: false
    if (stream === false || req.query?.stream === 'false') {
      const chatStart = Date.now();
      const response = await createChatCompletion({
        model: chatModel,
        messages: messages,
        temperature: 0.5
      });

      const responseText = response?.choices?.[0]?.message?.content?.trim();
      if (!responseText) {
        throw new Error('AI provider returned an empty response.');
      }

      const savedChat = await saveChatMessage({
        userId: req.userId,
        userEmail: req.userEmail,
        userName: req.userName,
        prompt: message.trim(),
        response: responseText,
        provider: chatModel
      });

      logUserActivity({
        userId: req.userId,
        userEmail: req.userEmail,
        userName: req.userName,
        module: "chat",
        action: `Sent AI Chat prompt: ${message.trim().slice(0, 80)}`,
        metadata: {
          prompt: message.trim().slice(0, 200),
          provider: chatModel,
          latencyMs: Date.now() - chatStart,
          creditsUsed: CREDIT_COSTS.chat,
          resourceId: savedChat?.id || null
        },
        status: "success"
      });

      return res.json({
        success: true,
        response: responseText
      });
    }

    initSseResponse(res);
    const disconnect = attachDisconnectAbort(req, res);
    abortController = disconnect.abortController;
    disconnectCleanup = disconnect.cleanup;
    const chatStreamStart = Date.now();

    const { provider, fullText } = await streamChatCompletion(messages, {
      temperature: 0.5,
      signal: abortController.signal,
      onChunk: (content) => {
        sendSseEvent(res, { type: "chunk", content });
      }
    });

    if (!abortController.signal.aborted) {
      const savedChat = await saveChatMessage({
        userId: req.userId,
        userEmail: req.userEmail,
        userName: req.userName,
        prompt: message.trim(),
        response: fullText,
        provider
      });

      logUserActivity({
        userId: req.userId,
        userEmail: req.userEmail,
        userName: req.userName,
        module: "chat",
        action: `Sent AI Chat prompt: ${message.trim().slice(0, 80)}`,
        metadata: {
          prompt: message.trim().slice(0, 200),
          provider,
          latencyMs: Date.now() - chatStreamStart,
          creditsUsed: CREDIT_COSTS.chat,
          resourceId: savedChat?.id || null
        },
        status: "success"
      });

      sendSseEvent(res, { type: "done", provider });
    }
    return res.end();
  } catch (error) {
    logUserActivity({
      userId: req.userId,
      userEmail: req.userEmail,
      userName: req.userName,
      module: "chat",
      action: "AI Chat request failed",
      metadata: {
        error: error?.code || error?.name || "UNKNOWN_ERROR",
        creditsUsed: CREDIT_COSTS.chat
      },
      status: "failed"
    });
    if (res.headersSent) {
      if (!abortController?.signal?.aborted && error?.name !== "AbortError") {
        const isConfigError = error?.code === 'AI_NOT_CONFIGURED';
        console.error(
          "handleChat stream failed:",
          error?.status ? `HTTP ${error.status}` : '',
          error?.code || error?.name || 'UNKNOWN_ERROR'
        );
        sendSseEvent(res, {
          type: "error",
          message: isConfigError
            ? "AI generation is not configured on the server."
            : "The AI response stream was interrupted. Please try again."
        });
      }
      return res.end();
    }
    return respondWithAiError(res, error, "handleChat");
  } finally {
    disconnectCleanup?.();
  }
};
