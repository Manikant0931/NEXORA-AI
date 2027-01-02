import "../env.js";
import sql from "../configs/db.js";

const EXPECTED_EMBEDDING_DIMS = 768;
const EMBEDDING_TIMEOUT_MS = 10000;

export const normalizePrompt = (text) =>
  String(text || "").trim().toLowerCase().replace(/\s+/g, " ");

const readApiKey = (envName) => {
  const value = process.env[envName]?.trim();
  if (!value || /^(your_|placeholder)/i.test(value)) return null;
  return value;
};

const isValidEmbedding = (vec) =>
  Array.isArray(vec) &&
  vec.length === EXPECTED_EMBEDDING_DIMS &&
  vec.every((n) => typeof n === "number" && Number.isFinite(n));

export const toPgVectorLiteral = (embedding) => {
  if (!isValidEmbedding(embedding)) {
    throw new Error(`Expected a ${EXPECTED_EMBEDDING_DIMS}-dimensional numeric embedding.`);
  }
  return `[${embedding.join(",")}]`;
};

const executeQuery = (text, params, queryFn) => {
  if (queryFn) return queryFn(text, params);
  return sql.query(text, params);
};

/**
 * Generates a strict 768-dimensional embedding vector.
 * Primary: Gemini text-embedding-004 (768 dims).
 * Fallback: OpenAI text-embedding-3-small (dimensions: 768).
 */
export const generateEmbedding = async (text, { fetchFn = fetch } = {}) => {
  const normalized = normalizePrompt(text);
  if (!normalized) return null;

  const geminiKey = readApiKey("GEMINI_API_KEY");
  if (geminiKey) {
    try {
      const response = await fetchFn(
        `https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "models/text-embedding-004",
            content: { parts: [{ text: normalized }] },
            outputDimensionality: EXPECTED_EMBEDDING_DIMS
          }),
          signal: AbortSignal.timeout(EMBEDDING_TIMEOUT_MS)
        }
      );

      if (response.ok) {
        const payload = await response.json();
        const values = payload?.embedding?.values;
        if (isValidEmbedding(values)) {
          return values;
        }
      } else {
        console.warn(`[SemanticCache] Gemini embedding HTTP ${response.status}, trying fallback.`);
      }
    } catch (error) {
      console.warn("[SemanticCache] Gemini embedding failed:", error?.name || "UNKNOWN_ERROR");
    }
  }

  const openaiKey = readApiKey("OPENAI_API_KEY");
  if (openaiKey) {
    try {
      const response = await fetchFn("https://api.openai.com/v1/embeddings", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openaiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "text-embedding-3-small",
          input: normalized,
          dimensions: EXPECTED_EMBEDDING_DIMS
        }),
        signal: AbortSignal.timeout(EMBEDDING_TIMEOUT_MS)
      });

      if (response.ok) {
        const payload = await response.json();
        const values = payload?.data?.[0]?.embedding;
        if (isValidEmbedding(values)) {
          return values;
        }
      } else {
        console.warn(`[SemanticCache] OpenAI embedding HTTP ${response.status}.`);
      }
    } catch (error) {
      console.warn("[SemanticCache] OpenAI embedding failed:", error?.name || "UNKNOWN_ERROR");
    }
  }

  return null;
};

/**
 * Finds the closest cached workflow with cosine similarity >= threshold.
 * Increments hit_count and updates last_hit_at on hit.
 */
export const findSemanticMatch = async (embedding, threshold = 0.90, queryFn) => {
  if (!isValidEmbedding(embedding)) return null;
  const safeThreshold = Number.isFinite(threshold) ? threshold : 0.90;
  const vectorLiteral = toPgVectorLiteral(embedding);

  try {
    const rows = await executeQuery(
      `SELECT id, prompt_text, workflow_data, (1 - (embedding <=> $1::vector)) AS similarity
       FROM semantic_cache
       WHERE (1 - (embedding <=> $1::vector)) >= $2
       ORDER BY embedding <=> $1::vector ASC
       LIMIT 1`,
      [vectorLiteral, safeThreshold],
      queryFn
    );

    const match = rows[0];
    if (!match || !match.workflow_data) return null;

    // Non-blocking hit counter update
    executeQuery(
      `UPDATE semantic_cache
       SET hit_count = hit_count + 1,
           last_hit_at = NOW()
       WHERE id = $1`,
      [match.id],
      queryFn
    ).catch(() => {});

    return {
      id: match.id,
      promptText: match.prompt_text,
      workflowData: match.workflow_data,
      similarity: Number(match.similarity)
    };
  } catch (error) {
    console.warn("[SemanticCache] lookup skipped:", error?.code || error?.name || "UNKNOWN_ERROR");
    return null;
  }
};

/**
 * Persists a validated workflow + 768-dim vector in semantic_cache (non-blocking).
 */
export const storeSemanticCache = async (promptText, embedding, workflowData, queryFn) => {
  const normalized = normalizePrompt(promptText);
  if (!normalized || !isValidEmbedding(embedding) || !workflowData || typeof workflowData !== "object") {
    return false;
  }

  try {
    const vectorLiteral = toPgVectorLiteral(embedding);
    await executeQuery(
      `INSERT INTO semantic_cache (prompt_text, embedding, workflow_data)
       VALUES ($1, $2::vector, $3::jsonb)`,
      [normalized, vectorLiteral, JSON.stringify(workflowData)],
      queryFn
    );
    return true;
  } catch (error) {
    console.warn("[SemanticCache] store skipped:", error?.code || error?.name || "UNKNOWN_ERROR");
    return false;
  }
};

export const recordGenerationTelemetry = async (
  {
    userId,
    jobType = "generate-codeflow",
    cacheHit = false,
    similarity = null,
    provider = null,
    durationMs = 0,
    status = "success"
  },
  queryFn
) => {
  if (!userId) return false;
  try {
    await executeQuery(
      `INSERT INTO generation_telemetry
         (user_id, job_type, cache_hit, similarity, provider, duration_ms, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        String(userId),
        String(jobType),
        Boolean(cacheHit),
        Number.isFinite(similarity) ? similarity : null,
        provider ? String(provider).slice(0, 40) : null,
        Math.max(0, Math.round(Number(durationMs) || 0)),
        String(status).slice(0, 24)
      ],
      queryFn
    );
    return true;
  } catch (error) {
    console.warn("[Telemetry] insert skipped:", error?.code || error?.name || "UNKNOWN_ERROR");
    return false;
  }
};

export const getTelemetrySummary = async (queryFn) => {
  try {
    const rows = await executeQuery(
      `SELECT
         COUNT(*)::int AS total_generations,
         COUNT(*) FILTER (WHERE cache_hit = TRUE)::int AS cache_hits,
         COALESCE(ROUND(AVG(duration_ms) FILTER (WHERE cache_hit = TRUE)), 0)::int AS avg_cache_latency_ms,
         COALESCE(ROUND(AVG(duration_ms) FILTER (WHERE cache_hit = FALSE)), 0)::int AS avg_fresh_latency_ms
       FROM generation_telemetry
       WHERE status = 'success'`,
      [],
      queryFn
    );

    const row = rows[0] || {};
    const totalGenerations = Number(row.total_generations) || 0;
    const cacheHits = Number(row.cache_hits) || 0;
    const cacheHitRatePct =
      totalGenerations > 0 ? Number(((cacheHits / totalGenerations) * 100).toFixed(1)) : 0;

    return {
      totalGenerations,
      cacheHits,
      cacheHitRatePct,
      avgCacheLatencyMs: Number(row.avg_cache_latency_ms) || 0,
      avgFreshLatencyMs: Number(row.avg_fresh_latency_ms) || 0
    };
  } catch (error) {
    console.warn("[Telemetry] summary skipped:", error?.code || error?.name || "UNKNOWN_ERROR");
    return {
      totalGenerations: 0,
      cacheHits: 0,
      cacheHitRatePct: 0,
      avgCacheLatencyMs: 0,
      avgFreshLatencyMs: 0
    };
  }
};
