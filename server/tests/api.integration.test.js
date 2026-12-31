import { createHmac, randomUUID } from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const sharedState = vi.hoisted(() => {
  process.env.NODE_ENV = "test";
  process.env.GEMINI_API_KEY = "test-gemini-key";
  process.env.OPENROUTER_API_KEY = "test-openrouter-key";
  process.env.OPENAI_API_KEY = "test-openai-key";
  process.env.RAZORPAY_WEBHOOK_SECRET = "test-razorpay-webhook-secret";

  return {
    workflows: new Map(),
    credits: new Map(),
    processedPayments: new Set(),
    aiHandler: async () => {
      throw new Error("Mock AI handler not configured");
    }
  };
});

const resetState = () => {
  sharedState.workflows.clear();
  sharedState.credits.clear();
  sharedState.processedPayments.clear();
};

const createValid10PhaseWorkflow = (label = "Nexora 10-Stage SaaS Blueprint") => ({
  root: {
    id: "workflow",
    label,
    children: Array.from({ length: 10 }, (_, idx) => {
      const stageNum = idx + 1;
      const colors = ["#ec4899", "#3b82f6", "#10b981", "#f59e0b", "#f97316", "#a855f7"];
      return {
        id: `stage-${stageNum}`,
        label: `Stage ${stageNum}`,
        color: colors[idx % colors.length],
        children: [
          {
            id: `t${stageNum}`,
            label: `Stage ${stageNum} Deliverable`,
            details: `Complete deliverable checklist for stage ${stageNum}.`,
            tools: ["Node.js"],
            features: [`Feature ${stageNum}`],
            databaseTables: [],
            apiEndpoints: [],
            testingTools: [],
            deploymentTools: []
          }
        ]
      };
    })
  },
  techStack: {
    frontend: "React",
    backend: "Express",
    database: "PostgreSQL",
    hosting: "Vercel",
    aiTools: "Gemini",
    devTools: "Git"
  },
  techStackDetails: [
    {
      name: "React",
      category: "Frontend",
      whyToUse: "Interactive node canvas UI.",
      alternatives: ["Vue"],
      rating: 5
    }
  ],
  bashCommand: "mkdir nexora-app && cd nexora-app"
});

const wrapAiResponse = (content) => ({
  choices: [{ message: { content } }]
});

// Mock OpenAI SDK so real aiService fallback, retry, repair, and Zod logic execute without network calls
vi.mock("openai", () => {
  class MockOpenAI {
    constructor(config = {}) {
      const baseURL = config.baseURL || "";
      this.providerName = baseURL.includes("generativelanguage.googleapis.com")
        ? "gemini"
        : baseURL.includes("openrouter.ai")
          ? "openrouter"
          : "openai";

      this.chat = {
        completions: {
          create: (params, requestOptions) =>
            sharedState.aiHandler(this.providerName, params, requestOptions)
        }
      };
    }
  }
  return { default: MockOpenAI };
});

// Mock Clerk auth middleware so tests can switch cleanly between user_A, user_B, etc.
vi.mock("../middlewares/auth.js", () => ({
  auth: (req, res, next) => {
    const userId = req.get("x-test-user");
    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    req.userId = userId;
    req.plan = "free";
    req.free_usage = 0;
    return next();
  }
}));

// Prevent Clerk API metadata calls from consumeAiUsage
vi.mock("../middlewares/aiUsage.js", () => ({
  consumeAiUsage: async () => true
}));

// Mock Neon DB readiness and tagged-template/parameterized queries entirely in memory
vi.mock("../services/dbHelper.js", () => ({
  dbInitPromise: Promise.resolve(),
  initDb: async () => {},
  ensureDbReady: async () => {},
  requirePersistentDatabase: () => {},
  dbHelper: {}
}));

vi.mock("../configs/db.js", () => {
  const sql = async () => [];

  sql.query = async (text, params = []) => {
    const normalized = text.replace(/\s+/g, " ").trim();

    // workflows CRUD
    if (normalized.startsWith("INSERT INTO workflows")) {
      const [userId, title, prompt, rawJson, version] = params;
      const id = randomUUID();
      const now = new Date().toISOString();
      const record = {
        id,
        user_id: userId,
        title,
        prompt,
        workflow_data: typeof rawJson === "string" ? JSON.parse(rawJson) : rawJson,
        version: Number(version ?? 1),
        created_at: now,
        updated_at: now
      };
      sharedState.workflows.set(id, record);
      return [record];
    }

    if (normalized.startsWith("SELECT id, title, prompt, version, updated_at FROM workflows")) {
      const [userId] = params;
      return [...sharedState.workflows.values()]
        .filter((w) => w.user_id === userId)
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
        .map(({ id, title, prompt, version, updated_at }) => ({
          id,
          title,
          prompt,
          version,
          updated_at
        }));
    }

    if (normalized.startsWith("SELECT id, title, prompt, workflow_data, version, created_at, updated_at FROM workflows")) {
      const [id, userId] = params;
      const row = sharedState.workflows.get(id);
      if (!row || row.user_id !== userId) return [];
      return [row];
    }

    if (normalized.startsWith("UPDATE workflows")) {
      const [rawJson, title, id, userId] = params;
      const row = sharedState.workflows.get(id);
      if (!row || row.user_id !== userId) return [];
      const updated = {
        ...row,
        title,
        workflow_data: typeof rawJson === "string" ? JSON.parse(rawJson) : rawJson,
        version: row.version + 1,
        updated_at: new Date().toISOString()
      };
      sharedState.workflows.set(id, updated);
      return [
        {
          id: updated.id,
          title: updated.title,
          version: updated.version,
          updated_at: updated.updated_at,
          workflow_data: updated.workflow_data
        }
      ];
    }

    if (normalized.startsWith("DELETE FROM workflows")) {
      const [id, userId] = params;
      const row = sharedState.workflows.get(id);
      if (!row || row.user_id !== userId) return [];
      sharedState.workflows.delete(id);
      return [{ id }];
    }

    // user_credits
    if (normalized.startsWith("INSERT INTO user_credits")) {
      const [userId, starterCredits] = params;
      if (!sharedState.credits.has(userId)) {
        sharedState.credits.set(userId, Number(starterCredits));
      }
      return [];
    }

    if (normalized.startsWith("UPDATE user_credits")) {
      const [cost, userId] = params;
      const current = sharedState.credits.get(userId) ?? 0;
      if (current < Number(cost)) return [];
      const next = current - Number(cost);
      sharedState.credits.set(userId, next);
      return [{ credits: next }];
    }

    if (normalized.startsWith("SELECT credits, updated_at FROM user_credits")) {
      const [userId] = params;
      if (!sharedState.credits.has(userId)) return [];
      return [{ credits: sharedState.credits.get(userId), updated_at: new Date().toISOString() }];
    }

    // Atomic Razorpay idempotency CTE
    if (normalized.includes("WITH inserted AS") && normalized.includes("processed_payments")) {
      const [paymentId, userId, creditsToAdd, starterCredits] = params;
      if (sharedState.processedPayments.has(paymentId)) {
        return [{ processed_payment_id: null, new_balance: null }];
      }
      sharedState.processedPayments.add(paymentId);
      const current = sharedState.credits.has(userId)
        ? sharedState.credits.get(userId)
        : Number(starterCredits);
      const next = current + Number(creditsToAdd);
      sharedState.credits.set(userId, next);
      return [{ processed_payment_id: paymentId, new_balance: next }];
    }

    throw new Error(`Unexpected SQL query in integration test: ${normalized}`);
  };

  return { default: sql };
});

// Import app AFTER mocks are registered
const { default: app } = await import("../server.js");

const signWebhookPayload = (rawPayload) =>
  createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawPayload)
    .digest("hex");

describe("Nexora AI Backend Integration Tests (Days 1-6)", () => {
  beforeEach(() => {
    resetState();
    sharedState.aiHandler = async () => wrapAiResponse(JSON.stringify(createValid10PhaseWorkflow()));
  });

  // 1. Valid 10-stage JSON returns 200 and passes Zod validation
  it("1. POST /api/generate/workflow validates 10-stage JSON and returns 200", async () => {
    const res = await request(app)
      .post("/api/generate/workflow")
      .set("x-test-user", "user_wf_valid")
      .send({ userPrompt: "Build a 10-stage SaaS platform" });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.id).toBeTruthy();
    expect(res.body.version).toBe(1);
    expect(res.body.workflow.root.children).toHaveLength(10);
    expect(res.headers["x-ai-provider"]).toBe("gemini");
    expect(res.headers["x-ai-retries"]).toBe("0");
    expect(res.headers["x-credits-remaining"]).toBe("8");
  });

  // 2. Malformed JSON triggers repair retry and succeeds
  it("2. POST /api/generate/workflow repairs malformed JSON on retry", async () => {
    let calls = 0;
    sharedState.aiHandler = async () => {
      calls += 1;
      if (calls === 1) {
        return wrapAiResponse('```json\n{ "root": { "id": "workflow", \n```');
      }
      return wrapAiResponse(JSON.stringify(createValid10PhaseWorkflow("Repaired Blueprint")));
    };

    const res = await request(app)
      .post("/api/generate/workflow")
      .set("x-test-user", "user_wf_repair")
      .send({ userPrompt: "Build a billing API" });

    expect(res.status).toBe(200);
    expect(calls).toBe(2);
    expect(res.body.workflow.root.label).toBe("Repaired Blueprint");
    expect(res.headers["x-ai-retries"]).toBe("1");
  });

  // 3. Primary provider 429 triggers automatic fallback to secondary provider
  it("3. POST /api/generate/workflow falls back on primary 429 and sets X-AI-Provider", async () => {
    sharedState.aiHandler = async (providerName) => {
      if (providerName === "gemini") {
        throw Object.assign(new Error("Rate limit"), { status: 429 });
      }
      return wrapAiResponse(JSON.stringify(createValid10PhaseWorkflow("Fallback Blueprint")));
    };

    const res = await request(app)
      .post("/api/generate/workflow")
      .set("x-test-user", "user_wf_fallback")
      .send({ userPrompt: "Build a CRM" });

    expect(res.status).toBe(200);
    expect(res.body.workflow.root.label).toBe("Fallback Blueprint");
    expect(res.headers["x-ai-provider"]).toBe("openrouter");
  });

  // 4. Unrecoverable invalid output returns 422
  it("4. POST /api/generate/workflow returns 422 when all retries and fallbacks stay invalid", async () => {
    sharedState.aiHandler = async () => wrapAiResponse('{"broken": true}');

    const res = await request(app)
      .post("/api/generate/workflow")
      .set("x-test-user", "user_wf_422")
      .send({ userPrompt: "Build an invalid plan" });

    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toBe("Invalid workflow structure generated by AI");
    expect(res.body.details?.fieldErrors?.root?.length).toBeGreaterThan(0);
  });

  // 5. Owner (user_A) can fetch, update (version increments), and delete their workflow
  it("5. owner user_A can GET, PUT (version increments), and DELETE workflow", async () => {
    const created = await request(app)
      .post("/api/generate/workflow")
      .set("x-test-user", "user_crud_a")
      .send({ userPrompt: "Build an issue tracker" });
    expect(created.status).toBe(200);
    const workflowId = created.body.id;

    const fetched = await request(app)
      .get(`/api/workflows/${workflowId}`)
      .set("x-test-user", "user_crud_a");
    expect(fetched.status).toBe(200);
    expect(fetched.body.workflow.id).toBe(workflowId);
    expect(fetched.body.workflow.version).toBe(1);

    const updatedPayload = createValid10PhaseWorkflow("Updated Issue Tracker");
    const updated = await request(app)
      .put(`/api/workflows/${workflowId}`)
      .set("x-test-user", "user_crud_a")
      .send({ workflow_data: updatedPayload });
    expect(updated.status).toBe(200);
    expect(updated.body.workflow.version).toBe(2);
    expect(updated.body.workflow.title).toBe("Updated Issue Tracker");

    const deleted = await request(app)
      .delete(`/api/workflows/${workflowId}`)
      .set("x-test-user", "user_crud_a");
    expect(deleted.status).toBe(200);
    expect(deleted.body.success).toBe(true);

    const afterDelete = await request(app)
      .get(`/api/workflows/${workflowId}`)
      .set("x-test-user", "user_crud_a");
    expect(afterDelete.status).toBe(404);
  });

  // 6. Another user (user_B) receives 404 attempting to access/update/delete user_A's workflow
  it("6. user_B receives 404 on user_A workflow (IDOR protection)", async () => {
    const created = await request(app)
      .post("/api/generate/workflow")
      .set("x-test-user", "user_idor_a")
      .send({ userPrompt: "Private workflow" });
    expect(created.status).toBe(200);
    const workflowId = created.body.id;

    const getRes = await request(app)
      .get(`/api/workflows/${workflowId}`)
      .set("x-test-user", "user_idor_b");
    expect(getRes.status).toBe(404);

    const putRes = await request(app)
      .put(`/api/workflows/${workflowId}`)
      .set("x-test-user", "user_idor_b")
      .send({ workflow_data: createValid10PhaseWorkflow("Hijacked") });
    expect(putRes.status).toBe(404);

    const delRes = await request(app)
      .delete(`/api/workflows/${workflowId}`)
      .set("x-test-user", "user_idor_b");
    expect(delRes.status).toBe(404);
  });

  // 7. Exceeding per-user rate limit returns 429 Too Many Requests
  it("7. exceeding heavy AI rate limit returns 429 Too Many Requests", async () => {
    sharedState.credits.set("user_rl_test", 100);
    for (let i = 0; i < 5; i += 1) {
      const ok = await request(app)
        .post("/api/generate/workflow")
        .set("x-test-user", "user_rl_test")
        .send({ userPrompt: `Prompt ${i + 1}` });
      expect(ok.status).toBe(200);
    }

    const limited = await request(app)
      .post("/api/generate/workflow")
      .set("x-test-user", "user_rl_test")
      .send({ userPrompt: "Prompt 6" });
    expect(limited.status).toBe(429);
    expect(limited.body.error).toBe("Rate limit exceeded. Please try again shortly.");
    expect(Number(limited.headers["retry-after"])).toBeGreaterThanOrEqual(1);
  });

  // 8. Requesting an AI route with 0 credits returns 402 Payment Required
  it("8. requesting AI route with 0 credits returns 402 Payment Required", async () => {
    sharedState.credits.set("user_zero_credits", 0);

    const res = await request(app)
      .post("/api/chat")
      .set("x-test-user", "user_zero_credits")
      .send({ message: "Hello AI" });

    expect(res.status).toBe(402);
    expect(res.body.error).toBe("Insufficient credits");
    expect(res.headers["x-credits-remaining"]).toBe("0");
  });

  // 9. Invalid x-razorpay-signature returns 400
  it("9. POST /api/webhooks/razorpay rejects invalid signature with 400", async () => {
    const rawPayload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_bad_sig_001",
            amount: 169900,
            notes: { userId: "user_webhook_bad", credits: 50 }
          }
        }
      }
    });

    const res = await request(app)
      .post("/api/webhooks/razorpay")
      .set("Content-Type", "application/json")
      .set("x-razorpay-signature", "0".repeat(64))
      .send(rawPayload);

    expect(res.status).toBe(400);
    expect(sharedState.credits.has("user_webhook_bad")).toBe(false);
  });

  // 10. Sending exact same signed payment_id twice returns 200 both times and credits only once
  it("10. POST /api/webhooks/razorpay is idempotent for duplicate payment_id", async () => {
    const rawPayload = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_idem_001",
            amount: 169900,
            notes: { userId: "user_webhook_ok", credits: 50 }
          }
        }
      }
    });
    const signature = signWebhookPayload(rawPayload);

    const first = await request(app)
      .post("/api/webhooks/razorpay")
      .set("Content-Type", "application/json")
      .set("x-razorpay-signature", signature)
      .send(rawPayload);

    expect(first.status).toBe(200);
    expect(first.body.status).toBe("processed");
    expect(first.body.credits).toBe(60);

    const second = await request(app)
      .post("/api/webhooks/razorpay")
      .set("Content-Type", "application/json")
      .set("x-razorpay-signature", signature)
      .send(rawPayload);

    expect(second.status).toBe(200);
    expect(second.body.status).toBe("already_processed");

    const balance = await request(app)
      .get("/api/credits")
      .set("x-test-user", "user_webhook_ok");
    expect(balance.status).toBe(200);
    expect(balance.body.credits).toBe(60);
  });
});
