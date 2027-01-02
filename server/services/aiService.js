import "../env.js";
import OpenAI from "openai";
import { validateWorkflowResponse } from "../schemas/workflow.schema.js";

const DEFAULT_TIMEOUT_MS = 20000;
const DEFAULT_MAX_RETRIES = 2;
const MAX_REPAIR_CONTENT_CHARS = 12000;

const loggedMissingProviders = new Set();
const clientCache = new Map();

const readApiKey = (envName) => {
  const value = process.env[envName]?.trim();
  if (!value || /^(your_|placeholder)/i.test(value)) {
    return null;
  }
  return value;
};

const PROVIDER_DEFINITIONS = [
  {
    name: "gemini",
    envKey: "GEMINI_API_KEY",
    baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
    modelEnv: "GEMINI_CHAT_MODEL",
    defaultModel: "gemini-3.5-flash-lite"
  },
  {
    name: "openrouter",
    envKey: "OPENROUTER_API_KEY",
    baseURL: "https://openrouter.ai/api/v1",
    modelEnv: "OPENROUTER_CHAT_MODEL",
    defaultModel: "openai/gpt-4o-mini"
  },
  {
    name: "openai",
    envKey: "OPENAI_API_KEY",
    baseURL: undefined,
    modelEnv: "OPENAI_CHAT_MODEL",
    defaultModel: "gpt-4o-mini"
  }
];

export const getAvailableProviders = () => {
  const activeProviders = [];

  for (const def of PROVIDER_DEFINITIONS) {
    const apiKey = readApiKey(def.envKey);
    if (!apiKey) {
      if (!loggedMissingProviders.has(def.name)) {
        loggedMissingProviders.add(def.name);
        console.warn(`[CodeFlow] Provider "${def.name}" skipped: ${def.envKey} is missing or placeholder.`);
      }
      continue;
    }

    activeProviders.push({
      name: def.name,
      apiKey,
      baseURL: def.baseURL,
      model: process.env[def.modelEnv]?.trim() || def.defaultModel
    });
  }

  return activeProviders;
};

const getClientForProvider = (provider) => {
  const cacheKey = `${provider.name}:${provider.baseURL || "default"}`;
  let client = clientCache.get(cacheKey);
  if (!client) {
    client = new OpenAI({
      apiKey: provider.apiKey,
      timeout: DEFAULT_TIMEOUT_MS,
      maxRetries: 0,
      ...(provider.baseURL ? { baseURL: provider.baseURL } : {})
    });
    clientCache.set(cacheKey, client);
  }
  return client;
};

const getErrorStatus = (error) => {
  const status = error?.status ?? error?.statusCode ?? error?.response?.status;
  return Number.isInteger(status) ? status : null;
};

export const classifyProviderError = (error) => {
  const status = getErrorStatus(error);
  if (status) return String(status);

  if (
    error?.name === "AbortError" ||
    error?.name === "APIConnectionTimeoutError" ||
    error?.code === "AI_TIMEOUT" ||
    error?.code === "ETIMEDOUT"
  ) {
    return "timeout";
  }

  const networkCodes = new Set([
    "ECONNRESET",
    "ENOTFOUND",
    "EAI_AGAIN",
    "ECONNREFUSED",
    "EPIPE",
    "UND_ERR_CONNECT_TIMEOUT",
    "UND_ERR_SOCKET"
  ]);
  if (
    error?.name === "APIConnectionError" ||
    networkCodes.has(error?.code) ||
    (error?.name === "TypeError" && /fetch failed/i.test(error?.message || ""))
  ) {
    return "network_error";
  }

  return error?.code || error?.name || "unknown_error";
};

export const shouldFallbackOnError = (error) => {
  const status = getErrorStatus(error);
  if (status !== null) {
    if (status === 429 || (status >= 500 && status <= 599)) return true;
    // Allow automatic fallback when a provider rejects an invalid/unauthorized API key
    if (status === 401 || status === 403) return true;
    if (status === 400 && /api[\s_-]?key|unauthorized|invalid_api_key/i.test(error?.message || "")) {
      return true;
    }
    return false;
  }

  const reason = classifyProviderError(error);
  return reason === "timeout" || reason === "network_error";
};

const invokeProviderWithTimeout = async (provider, params, timeoutMs, callCompletion) => {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    const timeoutError = new Error(`AI request timed out after ${timeoutMs}ms`);
    timeoutError.name = "AbortError";
    timeoutError.code = "AI_TIMEOUT";
    controller.abort(timeoutError);
  }, timeoutMs);

  const timeoutPromise = new Promise((_, reject) => {
    controller.signal.addEventListener(
      "abort",
      () => {
        if (timedOut) {
          reject(controller.signal.reason);
        }
      },
      { once: true }
    );
  });

  try {
    const requestPromise = callCompletion
      ? callCompletion(provider, params, controller.signal)
      : getClientForProvider(provider).chat.completions.create(
          {
            ...params,
            model: provider.model
          },
          { signal: controller.signal }
        );

    return await Promise.race([requestPromise, timeoutPromise]);
  } finally {
    clearTimeout(timer);
  }
};

export const WORKFLOW_SCHEMA_PROMPT = `Return STRICT RAW JSON ONLY — no markdown code fences (\`\`\`), no prose, no comments, no trailing commas, and no null values.
Every key name and value type must match this exact schema:
{
  "root": {
    "id": "workflow",
    "label": "Short Project Workflow Title",
    "children": [
      {
        "id": "planning",
        "label": "Planning",
        "color": "#ec4899",
        "children": [
          {
            "id": "p1",
            "label": "Project Scope Definition",
            "details": "Concise non-empty sentence explaining this task.",
            "tools": ["Miro"],
            "features": ["Scope setup"],
            "databaseTables": [],
            "apiEndpoints": [],
            "testingTools": [],
            "deploymentTools": []
          }
        ]
      },
      {
        "id": "design",
        "label": "Design",
        "color": "#3b82f6",
        "children": []
      },
      {
        "id": "implementation",
        "label": "Implementation",
        "color": "#10b981",
        "children": []
      },
      {
        "id": "testing",
        "label": "Testing",
        "color": "#f59e0b",
        "children": []
      },
      {
        "id": "deployment",
        "label": "Deployment",
        "color": "#f97316",
        "children": []
      },
      {
        "id": "maintenance",
        "label": "Maintenance",
        "color": "#a855f7",
        "children": []
      }
    ]
  },
  "techStack": {
    "frontend": "Frontend summary or empty string",
    "backend": "Backend summary or empty string",
    "database": "Database summary or empty string",
    "hosting": "Hosting summary or empty string",
    "aiTools": "AI tooling summary or empty string",
    "devTools": "Dev tooling summary or empty string"
  },
  "techStackDetails": [
    {
      "name": "React",
      "category": "Frontend",
      "whyToUse": "Concise reason to choose this technology.",
      "alternatives": ["Vue"],
      "rating": 5
    }
  ],
  "bashCommand": "mkdir custom-project && cd custom-project"
}

Validation rules (responses failing these checks will be rejected):
- "root.id" and "root.label" must be non-empty strings.
- "root.children" must contain 1 to 10 phases, each with a unique non-empty "id", non-empty "label", valid hex "color" (#RGB/#RRGGBB), and "children" array.
- Each task inside a phase must have a unique non-empty "id" within that phase, non-empty "label", non-empty "details", and string arrays for "tools", "features", "databaseTables", "apiEndpoints", "testingTools", and "deploymentTools" (use [] if none, never null).
- "techStack" values and "bashCommand" must be strings (use "" if omitted/disabled, never null).
- Each item in "techStackDetails" must have non-empty "name", "category", "whyToUse", string array "alternatives", and integer "rating" from 1 to 5.
- Output strictly one raw JSON object starting with { and ending with }.`;

const SECTION_LABELS = {
  flowchart: "Visual flowchart",
  techStack: "Technology stack",
  bashCommands: "Setup commands",
  databaseDesign: "Database design",
  apiStructure: "REST API structure",
  folderStructure: "Folder structure",
  deploymentPlan: "Deployment plan"
};

const buildWorkflowMessages = (idea, { configs, outputMode }) => {
  const isFastTextMode = outputMode === "text";
  const preferenceDetails =
    configs && typeof configs === "object"
      ? Object.entries(SECTION_LABELS)
          .map(
            ([key, label]) =>
              `${label}: ${configs[key] === true ? "include" : 'omit or leave as empty string "" / empty array []'}`
          )
          .join("\n")
      : "No section preferences were provided; include all sections.";

  const modeInstruction = isFastTextMode
    ? "\n\nFast Text Flow mode: keep the JSON compact to save tokens and time. Provide 1 concise task per phase, 1 short non-empty sentence per details field, and at most 3 items in techStackDetails."
    : "";

  return [
    {
      role: "system",
      content: `You are a professional software architect generating a structured development roadmap for Nexora AI.\n${WORKFLOW_SCHEMA_PROMPT}`
    },
    {
      role: "user",
      content: `Output preferences:\n${preferenceDetails}${modeInstruction}\n\nProject: ${idea.trim()}`
    }
  ];
};

const buildRepairMessages = (invalidOutput, validation) => {
  const clippedOutput =
    typeof invalidOutput === "string"
      ? invalidOutput.slice(0, MAX_REPAIR_CONTENT_CHARS)
      : "";

  return [
    {
      role: "system",
      content: `You are a strict JSON repair assistant. Fix ONLY the invalid or missing fields so the JSON strictly satisfies the schema below. Return STRICT RAW JSON ONLY — no markdown code fences (\`\`\`), no commentary, and no null values.\n${WORKFLOW_SCHEMA_PROMPT}`
    },
    {
      role: "user",
      content: `The previous JSON output failed validation (${validation.stage}).

Exact validation errors:
${JSON.stringify(validation.details, null, 2)}

Invalid JSON output to repair:
${clippedOutput}

Fix only the broken fields and return the complete corrected raw JSON object.`
    }
  ];
};

/**
 * Generates and strictly validates a workflow using:
 * 1) Provider fallback chain: Gemini -> OpenRouter -> OpenAI
 * 2) Per-request AbortController timeout
 * 3) Auto-retry JSON repair loop (up to maxRetries repair attempts per provider)
 */
export const generateValidatedWorkflow = async (idea, options = {}) => {
  const {
    configs,
    outputMode = "both",
    maxRetries = DEFAULT_MAX_RETRIES,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    providers: injectedProviders,
    callCompletion,
    onProgress,
    signal
  } = options;

  const isFastTextMode = outputMode === "text";
  const startedAt = Date.now();
  const providers = injectedProviders ?? getAvailableProviders();

  if (!providers.length) {
    const durationMs = Date.now() - startedAt;
    console.error(`[CodeFlow] failed | provider=none | retries=0 | durationMs=${durationMs} | reason=no_configured_providers`);
    return {
      success: false,
      statusCode: 503,
      error: "All AI providers are currently unavailable. Please configure an API key.",
      meta: {
        provider: "none",
        retries: 0,
        durationMs
      }
    };
  }

  let totalAttempts = 0;
  let lastValidation = null;
  let lastValidationProvider = null;
  let lastAttemptedProvider = null;
  let lastProviderError = null;

  for (let i = 0; i < providers.length; i += 1) {
    const provider = providers[i];
    const nextProvider = providers[i + 1] || null;
    lastAttemptedProvider = provider.name;

    let lastInvalidOutput = "";
    let providerValidation = null;
    let shouldAbortProvider = false;

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      totalAttempts += 1;
      const isRepairAttempt = attempt > 0;
      const messages = isRepairAttempt
        ? buildRepairMessages(lastInvalidOutput, providerValidation)
        : buildWorkflowMessages(idea, { configs, outputMode });

      let response;
      try {
        if (signal?.aborted) {
          const abortError = new Error("Client disconnected");
          abortError.name = "AbortError";
          throw abortError;
        }
        onProgress?.(
          isRepairAttempt
            ? { step: "repairing", message: `Repairing blueprint JSON (attempt ${attempt}/${maxRetries})...` }
            : { step: "generating", message: "Generating 10-stage blueprint..." }
        );
        response = await invokeProviderWithTimeout(
          provider,
          {
            messages,
            response_format: { type: "json_object" },
            temperature: isRepairAttempt ? 0.1 : 0.2,
            ...(isFastTextMode ? { max_tokens: 1800 } : {})
          },
          timeoutMs,
          callCompletion
        );
      } catch (error) {
        if (signal?.aborted) {
          throw error;
        }
        lastProviderError = error;
        const reason = classifyProviderError(error);
        const canFallback = Boolean(nextProvider) && shouldFallbackOnError(error);

        if (canFallback) {
          console.warn(`[CodeFlow] ${provider.name} failed (${reason}), switching to ${nextProvider.name}`);
        } else if (nextProvider) {
          console.warn(`[CodeFlow] ${provider.name} failed (${reason}), attempting ${nextProvider.name}`);
        } else {
          console.error(`[CodeFlow] ${provider.name} failed (${reason}), no fallback providers remaining`);
        }

        shouldAbortProvider = true;
        break;
      }

      const rawContent = response?.choices?.[0]?.message?.content ?? "";
      onProgress?.({ step: "validating", message: "Validating schema..." });
      const validation = validateWorkflowResponse(rawContent);

      if (validation.success) {
        const durationMs = Date.now() - startedAt;
        const retries = Math.max(0, totalAttempts - 1);
        console.log(
          `[CodeFlow] success | provider=${provider.name} | retries=${retries} | durationMs=${durationMs}`
        );
        return {
          success: true,
          data: validation.data,
          meta: {
            provider: provider.name,
            retries,
            durationMs
          }
        };
      }

      lastValidation = validation;
      lastValidationProvider = provider.name;
      providerValidation = validation;
      lastInvalidOutput = rawContent;

      if (attempt < maxRetries) {
        console.warn(
          `[CodeFlow] repair retry ${attempt + 1}/${maxRetries} | provider=${provider.name} | stage=${validation.stage}`
        );
      }
    }

    if (!shouldAbortProvider) {
      if (nextProvider) {
        console.warn(
          `[CodeFlow] ${provider.name} failed validation after ${maxRetries} retries, switching to ${nextProvider.name}`
        );
      } else {
        console.error(
          `[CodeFlow] ${provider.name} failed validation after ${maxRetries} retries, no fallback providers remaining`
        );
      }
    }
  }

  const durationMs = Date.now() - startedAt;
  const retries = Math.max(0, totalAttempts - 1);

  if (lastValidation) {
    console.error(
      `[CodeFlow] validation failed | provider=${lastValidationProvider} | retries=${retries} | durationMs=${durationMs} | details=${JSON.stringify(lastValidation.details)}`
    );
    return {
      success: false,
      statusCode: 422,
      error: lastValidation.error,
      details: lastValidation.details,
      meta: {
        provider: lastValidationProvider || lastAttemptedProvider || "none",
        retries,
        durationMs
      }
    };
  }

  const reason = classifyProviderError(lastProviderError);
  console.error(
    `[CodeFlow] all providers down | provider=${lastAttemptedProvider} | retries=${retries} | durationMs=${durationMs} | reason=${reason}`
  );
  return {
    success: false,
    statusCode: 503,
    error: "All AI providers are currently unavailable. Please try again shortly.",
    meta: {
      provider: lastAttemptedProvider || "none",
      retries,
      durationMs
    }
  };
};

/**
 * Streams chat completion tokens through the provider fallback chain
 * (Gemini -> OpenRouter -> OpenAI). Falls back only if a provider fails
 * before emitting any content chunks and the caller has not aborted.
 */
export const streamChatCompletion = async (messages, options = {}) => {
  const {
    temperature = 0.5,
    maxTokens,
    signal,
    timeoutMs = 30000,
    providers: injectedProviders,
    createStream,
    onChunk
  } = options;

  const providers = injectedProviders ?? getAvailableProviders();
  if (!providers.length) {
    const error = new Error("All AI providers are currently unavailable. Please configure an API key.");
    error.code = "AI_NOT_CONFIGURED";
    throw error;
  }

  let lastError;
  for (let i = 0; i < providers.length; i += 1) {
    if (signal?.aborted) {
      const abortError = new Error("Stream aborted by client");
      abortError.name = "AbortError";
      throw abortError;
    }

    const provider = providers[i];
    const nextProvider = providers[i + 1] || null;
    const providerController = new AbortController();
    let timedOut = false;
    let emittedAnyChunk = false;
    let fullText = "";

    const forwardAbort = () => providerController.abort(signal.reason);
    if (signal) {
      signal.addEventListener("abort", forwardAbort, { once: true });
    }

    const timer = setTimeout(() => {
      timedOut = true;
      const timeoutError = new Error(`AI stream timed out after ${timeoutMs}ms`);
      timeoutError.name = "AbortError";
      timeoutError.code = "AI_TIMEOUT";
      providerController.abort(timeoutError);
    }, timeoutMs);

    try {
      const params = {
        model: provider.model,
        messages,
        temperature,
        stream: true,
        ...(Number.isInteger(maxTokens) ? { max_tokens: maxTokens } : {})
      };

      const stream = createStream
        ? await createStream(provider, params, providerController.signal)
        : await getClientForProvider(provider).chat.completions.create(params, {
            signal: providerController.signal
          });

      for await (const part of stream) {
        if (signal?.aborted) {
          const abortError = new Error("Stream aborted by client");
          abortError.name = "AbortError";
          throw abortError;
        }
        const delta = part?.choices?.[0]?.delta?.content;
        if (typeof delta === "string" && delta.length > 0) {
          emittedAnyChunk = true;
          fullText += delta;
          onChunk?.(delta, provider.name);
        }
      }

      if (!fullText.trim()) {
        throw new Error("AI provider returned an empty stream.");
      }

      return { provider: provider.name, fullText };
    } catch (error) {
      lastError = error;

      // Never retry/fallback after client cancelled or after partial text was sent
      if (signal?.aborted || emittedAnyChunk) {
        throw error;
      }

      const reason = timedOut ? "timeout" : classifyProviderError(error);
      if (nextProvider && shouldFallbackOnError(error)) {
        console.warn(`[ChatStream] ${provider.name} failed (${reason}), switching to ${nextProvider.name}`);
        continue;
      }
      if (nextProvider) {
        console.warn(`[ChatStream] ${provider.name} failed (${reason}), trying ${nextProvider.name}`);
        continue;
      }
      throw error;
    } finally {
      clearTimeout(timer);
      if (signal) {
        signal.removeEventListener("abort", forwardAbort);
      }
    }
  }

  throw lastError || new Error("All AI providers failed to stream response.");
};

/**
 * Generates a JSON completion using the existing provider fallback chain
 * (Gemini -> OpenRouter -> OpenAI) with per-provider AbortController timeout.
 */
export const generateJsonCompletion = async (messages, options = {}) => {
  const {
    temperature = 0.2,
    maxTokens = 1200,
    timeoutMs = 15000,
    providers: injectedProviders,
    callCompletion
  } = options;

  const startedAt = Date.now();
  const providers = injectedProviders ?? getAvailableProviders();

  if (!providers.length) {
    return {
      success: false,
      error: "No AI providers configured.",
      meta: { provider: "none", durationMs: Date.now() - startedAt }
    };
  }

  let lastError = null;
  let lastProvider = "none";

  for (let i = 0; i < providers.length; i += 1) {
    const provider = providers[i];
    const nextProvider = providers[i + 1] || null;
    lastProvider = provider.name;

    try {
      const response = await invokeProviderWithTimeout(
        provider,
        {
          messages,
          response_format: { type: "json_object" },
          temperature,
          max_tokens: maxTokens
        },
        timeoutMs,
        callCompletion
      );

      const content = response?.choices?.[0]?.message?.content ?? "";
      if (!content || !content.trim()) {
        throw new Error("AI provider returned an empty response.");
      }

      return {
        success: true,
        content,
        meta: {
          provider: provider.name,
          durationMs: Date.now() - startedAt
        }
      };
    } catch (error) {
      lastError = error;
      const reason = classifyProviderError(error);
      if (nextProvider && shouldFallbackOnError(error)) {
        console.warn(`[RepoAudit] ${provider.name} failed (${reason}), switching to ${nextProvider.name}`);
      } else if (nextProvider) {
        console.warn(`[RepoAudit] ${provider.name} failed (${reason}), attempting ${nextProvider.name}`);
      } else {
        console.warn(`[RepoAudit] ${provider.name} failed (${reason}), no fallback providers remaining`);
      }
    }
  }

  return {
    success: false,
    error: classifyProviderError(lastError),
    meta: {
      provider: lastProvider,
      durationMs: Date.now() - startedAt
    }
  };
};
