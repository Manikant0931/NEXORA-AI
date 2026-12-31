import { clerkClient } from "@clerk/express";
import sql from "../configs/db.js";
import { ensureDbReady, requirePersistentDatabase } from "../services/dbHelper.js";
import { logUserActivity } from "../services/activityLogger.js";
import { DEFAULT_STARTER_CREDITS } from "../middlewares/creditsMiddleware.js";
import { isValidUuid } from "./workflowController.js";

const getDisplayEmail = (user) => {
  const addresses = Array.isArray(user?.emailAddresses) ? user.emailAddresses : [];
  const primary = addresses.find((entry) => entry.id === user.primaryEmailAddressId);
  return (primary || addresses[0])?.emailAddress || "";
};

const getDisplayName = (user) => {
  const full = [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim();
  return full || user?.username || getDisplayEmail(user) || "Unnamed user";
};

const parsePagination = (query, defaultLimit = 25, maxLimit = 100) => {
  const page = Math.max(1, Number.parseInt(query?.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number.parseInt(query?.limit, 10) || defaultLimit));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
};

const fetchClerkUsers = async (maxUsers = 500) => {
  const collected = [];
  const pageSize = 100;
  let offset = 0;

  while (collected.length < maxUsers) {
    const response = await clerkClient.users.getUserList({
      limit: pageSize,
      offset,
      orderBy: "-created_at"
    });
    const batch = Array.isArray(response?.data) ? response.data : [];
    collected.push(...batch);
    if (batch.length < pageSize) break;
    offset += pageSize;
  }

  return collected;
};

const getEffectivePlan = (user, nowMs = Date.now()) => {
  const privateMeta = user?.privateMetadata || {};
  const paidUntilDate = privateMeta.nexoraPaidUntil ? new Date(privateMeta.nexoraPaidUntil) : null;
  const hasActivePaidPlan = Boolean(
    ["professional", "executive"].includes(privateMeta.nexoraPaidPlan) &&
      paidUntilDate &&
      !Number.isNaN(paidUntilDate.getTime()) &&
      paidUntilDate.getTime() > nowMs
  );
  return {
    plan: hasActivePaidPlan ? privateMeta.nexoraPaidPlan : "starter",
    paidUntil: hasActivePaidPlan ? paidUntilDate.toISOString() : null,
    hasActivePaidPlan
  };
};

const handleAdminError = (res, error, action) => {
  console.error(
    `${action} failed:`,
    error?.status ? `HTTP ${error.status}` : "",
    error?.code || error?.name || "UNKNOWN_ERROR"
  );
  const isDbError = error?.code === "DATABASE_UNAVAILABLE";
  const status = error?.status === 404 ? 404 : isDbError ? 503 : 500;
  return res.status(status).json({
    success: false,
    message:
      status === 404
        ? "Resource not found."
        : isDbError
          ? "Database is temporarily unavailable."
          : "Could not complete admin request."
  });
};

const safeQuery = async (text, params = [], fallback = []) => {
  try {
    return await sql.query(text, params);
  } catch (error) {
    console.warn(
      "[AdminQuery] fallback used:",
      error?.code || error?.name || "UNKNOWN_ERROR"
    );
    return fallback;
  }
};

/**
 * GET /api/admin/overview
 * Fresh Clerk users + live NeonDB aggregates, AI success/fallback rate, 7-day breakdown,
 * and recent live activity preview.
 */
export const getAdminOverview = async (_req, res) => {
  try {
    await ensureDbReady();
    requirePersistentDatabase();

    const [
      clerkUsers,
      [workflowStats],
      [chatStats],
      [creationStats],
      [blogStats],
      [razorpayStats],
      [creditPaymentStats],
      [creditsBalanceStats],
      [activitySummaryStats],
      moduleBreakdownRows,
      dailyBreakdownRows,
      recentActivityRows
    ] = await Promise.all([
      fetchClerkUsers(500),
      safeQuery("SELECT COUNT(*)::int AS total FROM workflows", [], [{ total: 0 }]),
      safeQuery("SELECT COUNT(*)::int AS total FROM chat_messages", [], [{ total: 0 }]),
      safeQuery(
        `SELECT
           COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE type = 'image')::int AS images
         FROM creations`,
        [],
        [{ total: 0, images: 0 }]
      ),
      safeQuery("SELECT COUNT(*)::int AS total FROM blogs", [], [{ total: 0 }]),
      safeQuery(
        `SELECT COUNT(*)::int AS count, COALESCE(SUM(amount_paise), 0)::bigint AS total_paise
         FROM razorpay_payments`,
        [],
        [{ count: 0, total_paise: 0 }]
      ),
      safeQuery(
        `SELECT COUNT(*)::int AS count, COALESCE(SUM(credits_added), 0)::bigint AS total_credits_added
         FROM processed_payments`,
        [],
        [{ count: 0, total_credits_added: 0 }]
      ),
      safeQuery(
        `SELECT COALESCE(SUM(credits), 0)::bigint AS total_remaining, COUNT(*)::int AS accounts
         FROM user_credits`,
        [],
        [{ total_remaining: 0, accounts: 0 }]
      ),
      safeQuery(
        `SELECT
           COUNT(*)::int AS total_events,
           COUNT(DISTINCT user_id) FILTER (WHERE created_at >= NOW() - INTERVAL '24 hours')::int AS active_24h,
           COUNT(DISTINCT user_id) FILTER (WHERE created_at >= NOW() - INTERVAL '7 days')::int AS active_7d,
           COUNT(*) FILTER (WHERE module IN ('codeflow', 'chat', 'resume_review', 'resume_builder', 'image_gen', 'bg_remove'))::int AS total_ai_requests,
           COUNT(*) FILTER (WHERE status = 'success' AND module IN ('codeflow', 'chat', 'resume_review', 'resume_builder', 'image_gen', 'bg_remove'))::int AS ai_success_count,
           COUNT(*) FILTER (WHERE status = 'failed')::int AS failed_count,
           COUNT(*) FILTER (WHERE status = 'rate_limited')::int AS rate_limited_count,
           COUNT(*) FILTER (WHERE module IN ('resume_review', 'resume_builder'))::int AS resume_events,
           COUNT(*) FILTER (WHERE module = 'bg_remove')::int AS bg_remove_events,
           COUNT(*) FILTER (WHERE module = 'codeflow' AND COALESCE((metadata->>'retries')::int, 0) > 0)::int AS fallback_or_retry_count
         FROM activity_logs`,
        [],
        [{
          total_events: 0,
          active_24h: 0,
          active_7d: 0,
          total_ai_requests: 0,
          ai_success_count: 0,
          failed_count: 0,
          rate_limited_count: 0,
          resume_events: 0,
          bg_remove_events: 0,
          fallback_or_retry_count: 0
        }]
      ),
      safeQuery(
        `SELECT module, COUNT(*)::int AS count
         FROM activity_logs
         WHERE created_at >= NOW() - INTERVAL '7 days'
         GROUP BY module
         ORDER BY count DESC`,
        [],
        []
      ),
      safeQuery(
        `SELECT
           to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day,
           module,
           COUNT(*)::int AS count
         FROM activity_logs
         WHERE created_at >= NOW() - INTERVAL '7 days'
         GROUP BY day, module
         ORDER BY day ASC`,
        [],
        []
      ),
      safeQuery(
        `SELECT id, user_id, user_email, user_name, module, action, metadata, status, created_at
         FROM activity_logs
         ORDER BY created_at DESC
         LIMIT 12`,
        [],
        []
      )
    ]);

    const now = Date.now();
    const oneDayMs = 24 * 60 * 60 * 1000;
    const sevenDaysMs = 7 * oneDayMs;
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    let newToday = 0;
    let paidUsers = 0;
    let clerkActive24h = 0;
    let clerkActive7d = 0;

    clerkUsers.forEach((user) => {
      const createdAtMs = user.createdAt ? Number(user.createdAt) : 0;
      if (createdAtMs >= startOfToday.getTime()) newToday += 1;

      const lastSignInMs = user.lastSignInAt || user.lastActiveAt ? Number(user.lastSignInAt || user.lastActiveAt) : 0;
      if (lastSignInMs && now - lastSignInMs <= oneDayMs) clerkActive24h += 1;
      if (lastSignInMs && now - lastSignInMs <= sevenDaysMs) clerkActive7d += 1;

      if (getEffectivePlan(user, now).hasActivePaidPlan) paidUsers += 1;
    });

    const totalAiFromLogs = Number(activitySummaryStats?.total_ai_requests || 0);
    const aiSuccessCount = Number(activitySummaryStats?.ai_success_count || 0);
    const failedCount = Number(activitySummaryStats?.failed_count || 0);
    const rateLimitedCount = Number(activitySummaryStats?.rate_limited_count || 0);
    const aiSuccessRate = totalAiFromLogs > 0
      ? Number(((aiSuccessCount / totalAiFromLogs) * 100).toFixed(1))
      : 100;
    const aiErrorRate = totalAiFromLogs > 0
      ? Number((((failedCount + rateLimitedCount) / Math.max(1, Number(activitySummaryStats?.total_events || 1))) * 100).toFixed(1))
      : 0;

    const totalCodeflows = Number(workflowStats?.total || 0);
    const totalChats = Number(chatStats?.total || 0);
    const totalImages = Number(creationStats?.images || 0);
    const totalBgRemovals = Number(activitySummaryStats?.bg_remove_events || 0);
    const totalResumes = Number(activitySummaryStats?.resume_events || 0);
    const totalBlogs = Number(blogStats?.total || 0);

    return res.status(200).json({
      success: true,
      generatedAt: new Date().toISOString(),
      summary: {
        totalUsers: clerkUsers.length,
        newToday,
        active24h: Math.max(clerkActive24h, Number(activitySummaryStats?.active_24h || 0)),
        active7d: Math.max(clerkActive7d, Number(activitySummaryStats?.active_7d || 0)),
        paidUsers,
        totalCodeflows,
        totalChats,
        totalImages,
        totalBgRemovals,
        totalResumes,
        totalBlogs,
        totalCreations: Number(creationStats?.total || 0),
        totalAiRequests: Math.max(
          totalAiFromLogs,
          totalCodeflows + totalChats + totalImages + totalBgRemovals + totalResumes
        ),
        totalPayments:
          Number(razorpayStats?.count || 0) + Number(creditPaymentStats?.count || 0),
        totalRevenueInr: Math.round(Number(razorpayStats?.total_paise || 0) / 100),
        totalCreditsAdded: Number(creditPaymentStats?.total_credits_added || 0),
        totalCreditsRemaining: Number(creditsBalanceStats?.total_remaining || 0),
        aiSuccessRate,
        aiErrorRate,
        fallbackOrRetryCount: Number(activitySummaryStats?.fallback_or_retry_count || 0),
        rateLimitedCount
      },
      moduleBreakdown: moduleBreakdownRows.map((r) => ({
        module: r.module,
        count: Number(r.count || 0)
      })),
      dailyUsage: dailyBreakdownRows.map((r) => ({
        day: r.day,
        module: r.module,
        count: Number(r.count || 0)
      })),
      recentActivity: recentActivityRows
    });
  } catch (error) {
    return handleAdminError(res, error, "getAdminOverview");
  }
};

/**
 * GET /api/admin/activity?module=&status=&userId=&search=&page=1&limit=25
 */
export const getAdminActivity = async (req, res) => {
  try {
    await ensureDbReady();
    requirePersistentDatabase();

    const { page, limit, offset } = parsePagination(req.query, 25, 100);
    const moduleFilter = typeof req.query?.module === "string" ? req.query.module.trim() : "";
    const statusFilter = typeof req.query?.status === "string" ? req.query.status.trim() : "";
    const userIdFilter = typeof req.query?.userId === "string" ? req.query.userId.trim() : "";
    const search = typeof req.query?.search === "string" ? req.query.search.trim() : "";

    const conditions = [];
    const params = [];

    if (moduleFilter && moduleFilter !== "all") {
      if (moduleFilter === "resume") {
        params.push("resume_review", "resume_builder");
        conditions.push(`module IN ($${params.length - 1}, $${params.length})`);
      } else if (moduleFilter === "media") {
        params.push("image_gen", "bg_remove");
        conditions.push(`module IN ($${params.length - 1}, $${params.length})`);
      } else if (moduleFilter === "blogs") {
        params.push("blog", "comment");
        conditions.push(`module IN ($${params.length - 1}, $${params.length})`);
      } else {
        params.push(moduleFilter);
        conditions.push(`module = $${params.length}`);
      }
    }

    if (statusFilter && statusFilter !== "all") {
      params.push(statusFilter);
      conditions.push(`status = $${params.length}`);
    }

    if (userIdFilter) {
      params.push(userIdFilter);
      conditions.push(`user_id = $${params.length}`);
    }

    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      conditions.push(
        `(COALESCE(user_email, '') ILIKE $${idx} OR COALESCE(user_name, '') ILIKE $${idx} OR action ILIKE $${idx} OR user_id ILIKE $${idx})`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const countRows = await sql.query(
      `SELECT COUNT(*)::int AS total FROM activity_logs ${whereClause}`,
      params
    );
    const total = Number(countRows[0]?.total || 0);

    const dataParams = [...params, limit, offset];
    const items = await sql.query(
      `SELECT id, user_id, user_email, user_name, module, action, metadata, status, created_at
       FROM activity_logs
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    return res.status(200).json({
      success: true,
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit))
      }
    });
  } catch (error) {
    return handleAdminError(res, error, "getAdminActivity");
  }
};

/**
 * GET /api/admin/users?search=&sort=active&page=1&limit=20
 */
export const getAdminUsers = async (req, res) => {
  try {
    await ensureDbReady();
    requirePersistentDatabase();

    const { page, limit, offset } = parsePagination(req.query, 20, 100);
    const search = typeof req.query?.search === "string" ? req.query.search.trim().toLowerCase() : "";
    const sort = req.query?.sort === "newest" ? "newest" : "active";

    const [
      clerkUsers,
      creditRows,
      workflowRows,
      chatRows,
      blogRows,
      creationRows,
      activityRows,
      paymentRows
    ] = await Promise.all([
      fetchClerkUsers(500),
      safeQuery("SELECT user_id, credits FROM user_credits", [], []),
      safeQuery("SELECT user_id, COUNT(*)::int AS count FROM workflows GROUP BY user_id", [], []),
      safeQuery("SELECT user_id, COUNT(*)::int AS count FROM chat_messages GROUP BY user_id", [], []),
      safeQuery("SELECT author_id AS user_id, COUNT(*)::int AS count FROM blogs GROUP BY author_id", [], []),
      safeQuery("SELECT user_id, COUNT(*)::int AS count FROM creations GROUP BY user_id", [], []),
      safeQuery(
        `SELECT user_id, COUNT(*)::int AS total_actions, MAX(created_at) AS last_active_at
         FROM activity_logs
         GROUP BY user_id`,
        [],
        []
      ),
      safeQuery(
        `SELECT user_id, COUNT(*)::int AS count, COALESCE(SUM(amount_paise), 0)::bigint AS total_paise
         FROM razorpay_payments
         GROUP BY user_id`,
        [],
        []
      )
    ]);

    const creditsMap = new Map(creditRows.map((r) => [r.user_id, Number(r.credits ?? DEFAULT_STARTER_CREDITS)]));
    const workflowsMap = new Map(workflowRows.map((r) => [r.user_id, Number(r.count || 0)]));
    const chatsMap = new Map(chatRows.map((r) => [r.user_id, Number(r.count || 0)]));
    const blogsMap = new Map(blogRows.map((r) => [r.user_id, Number(r.count || 0)]));
    const creationsMap = new Map(creationRows.map((r) => [r.user_id, Number(r.count || 0)]));
    const activityMap = new Map(
      activityRows.map((r) => [
        r.user_id,
        { totalActions: Number(r.total_actions || 0), lastActiveAt: r.last_active_at }
      ])
    );
    const paymentsMap = new Map(
      paymentRows.map((r) => [
        r.user_id,
        { count: Number(r.count || 0), totalInr: Math.round(Number(r.total_paise || 0) / 100) }
      ])
    );

    const now = Date.now();
    const ownerEmails = new Set(
      `${process.env.ADMIN_EMAIL || ""},${process.env.ADMIN_EMAILS || ""}`
        .split(",")
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean)
    );

    let enriched = clerkUsers.map((user) => {
      const email = getDisplayEmail(user);
      const name = getDisplayName(user);
      const { plan, paidUntil } = getEffectivePlan(user, now);
      const act = activityMap.get(user.id) || { totalActions: 0, lastActiveAt: null };
      const pay = paymentsMap.get(user.id) || { count: 0, totalInr: 0 };
      const signInIso = user.lastSignInAt ? new Date(user.lastSignInAt).toISOString() : null;
      const lastActiveCandidates = [act.lastActiveAt, signInIso].filter(Boolean).map((v) => new Date(v).getTime());
      const lastActiveMs = lastActiveCandidates.length ? Math.max(...lastActiveCandidates) : 0;

      return {
        id: user.id,
        name,
        email,
        imageUrl: user.imageUrl || null,
        role: user.publicMetadata?.role === "admin" ? "admin" : "user",
        isOwner: ownerEmails.has(email.toLowerCase()),
        banned: Boolean(user.privateMetadata?.banned),
        plan,
        paidUntil,
        credits: creditsMap.has(user.id) ? creditsMap.get(user.id) : DEFAULT_STARTER_CREDITS,
        totalActions: act.totalActions,
        workflowsCount: workflowsMap.get(user.id) || 0,
        chatsCount: chatsMap.get(user.id) || 0,
        blogsCount: blogsMap.get(user.id) || 0,
        creationsCount: creationsMap.get(user.id) || 0,
        paymentsCount: pay.count,
        totalSpentInr: pay.totalInr,
        freeUsage: Number(user.privateMetadata?.free_usage || 0),
        createdAt: user.createdAt ? new Date(user.createdAt).toISOString() : null,
        lastSignInAt: signInIso,
        lastActiveAt: lastActiveMs ? new Date(lastActiveMs).toISOString() : null
      };
    });

    if (search) {
      enriched = enriched.filter(
        (u) =>
          u.name.toLowerCase().includes(search) ||
          u.email.toLowerCase().includes(search) ||
          u.id.toLowerCase().includes(search)
      );
    }

    enriched.sort((a, b) => {
      if (sort === "newest") {
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      }
      return (
        new Date(b.lastActiveAt || b.createdAt || 0).getTime() -
        new Date(a.lastActiveAt || a.createdAt || 0).getTime()
      );
    });

    const total = enriched.length;
    const users = enriched.slice(offset, offset + limit);

    return res.status(200).json({
      success: true,
      users,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit))
      }
    });
  } catch (error) {
    return handleAdminError(res, error, "getAdminUsers");
  }
};

/**
 * GET /api/admin/users/:userId/inspect
 * Full single-user audit dossier.
 */
export const inspectAdminUser = async (req, res) => {
  const targetUserId = req.params?.userId?.trim();
  if (!targetUserId) {
    return res.status(400).json({ success: false, message: "User ID is required." });
  }

  try {
    await ensureDbReady();
    requirePersistentDatabase();

    const user = await clerkClient.users.getUser(targetUserId);
    const { plan, paidUntil } = getEffectivePlan(user);

    const [
      creditRows,
      razorpayPayments,
      creditPayments,
      chats,
      workflows,
      creations,
      blogs,
      comments,
      timeline
    ] = await Promise.all([
      safeQuery("SELECT credits, updated_at FROM user_credits WHERE user_id = $1", [targetUserId], []),
      safeQuery(
        `SELECT razorpay_payment_id AS id, plan_id, amount_paise, currency, expires_at, created_at
         FROM razorpay_payments
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 25`,
        [targetUserId],
        []
      ),
      safeQuery(
        `SELECT payment_id AS id, credits_added, created_at
         FROM processed_payments
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 25`,
        [targetUserId],
        []
      ),
      safeQuery(
        `SELECT id, prompt, response, provider, created_at
         FROM chat_messages
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 50`,
        [targetUserId],
        []
      ),
      safeQuery(
        `SELECT id, title, prompt, version, workflow_data, created_at, updated_at
         FROM workflows
         WHERE user_id = $1
         ORDER BY updated_at DESC
         LIMIT 30`,
        [targetUserId],
        []
      ),
      safeQuery(
        `SELECT id, type, prompt, content, created_at
         FROM creations
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 40`,
        [targetUserId],
        []
      ),
      safeQuery(
        `SELECT id, title, category, views_count, likes_count, created_at
         FROM blogs
         WHERE author_id = $1
         ORDER BY created_at DESC
         LIMIT 25`,
        [targetUserId],
        []
      ),
      safeQuery(
        `SELECT id, blog_id, content, created_at
         FROM blog_comments
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 25`,
        [targetUserId],
        []
      ),
      safeQuery(
        `SELECT id, module, action, metadata, status, created_at
         FROM activity_logs
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 100`,
        [targetUserId],
        []
      )
    ]);

    return res.status(200).json({
      success: true,
      dossier: {
        profile: {
          id: user.id,
          name: getDisplayName(user),
          email: getDisplayEmail(user),
          imageUrl: user.imageUrl || null,
          role: user.publicMetadata?.role === "admin" ? "admin" : "user",
          banned: Boolean(user.privateMetadata?.banned),
          plan,
          paidUntil,
          freeUsage: Number(user.privateMetadata?.free_usage || 0),
          publicMetadata: user.publicMetadata || {},
          createdAt: user.createdAt ? new Date(user.createdAt).toISOString() : null,
          lastSignInAt: user.lastSignInAt ? new Date(user.lastSignInAt).toISOString() : null
        },
        credits: creditRows[0]
          ? { credits: Number(creditRows[0].credits), updated_at: creditRows[0].updated_at }
          : { credits: DEFAULT_STARTER_CREDITS, updated_at: null },
        payments: {
          subscriptions: razorpayPayments.map((p) => ({
            ...p,
            amountInr: Math.round(Number(p.amount_paise || 0) / 100)
          })),
          creditTopUps: creditPayments
        },
        chats,
        workflows,
        creations,
        blogs,
        comments,
        timeline
      }
    });
  } catch (error) {
    return handleAdminError(res, error, "inspectAdminUser");
  }
};

/**
 * PATCH /api/admin/users/:userId/credits
 * Body: { mode: 'add' | 'deduct' | 'set', amount: integer }
 */
export const updateAdminUserCredits = async (req, res) => {
  const targetUserId = req.params?.userId?.trim();
  const { mode = "add", amount } = req.body || {};
  const numericAmount = Number(amount);

  if (!targetUserId) {
    return res.status(400).json({ success: false, message: "User ID is required." });
  }
  if (!["add", "deduct", "set"].includes(mode)) {
    return res.status(400).json({ success: false, message: "Mode must be add, deduct, or set." });
  }
  if (!Number.isInteger(numericAmount) || numericAmount < 0 || numericAmount > 100000) {
    return res.status(400).json({ success: false, message: "Amount must be an integer between 0 and 100000." });
  }

  try {
    await ensureDbReady();
    requirePersistentDatabase();

    await sql.query(
      `INSERT INTO user_credits (user_id, credits, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (user_id) DO NOTHING`,
      [targetUserId, DEFAULT_STARTER_CREDITS]
    );

    let rows;
    if (mode === "set") {
      rows = await sql.query(
        `UPDATE user_credits SET credits = $1, updated_at = NOW() WHERE user_id = $2 RETURNING credits, updated_at`,
        [numericAmount, targetUserId]
      );
    } else if (mode === "deduct") {
      rows = await sql.query(
        `UPDATE user_credits SET credits = GREATEST(0, credits - $1), updated_at = NOW() WHERE user_id = $2 RETURNING credits, updated_at`,
        [numericAmount, targetUserId]
      );
    } else {
      rows = await sql.query(
        `UPDATE user_credits SET credits = credits + $1, updated_at = NOW() WHERE user_id = $2 RETURNING credits, updated_at`,
        [numericAmount, targetUserId]
      );
    }

    const updated = rows[0];
    await logUserActivity({
      userId: targetUserId,
      module: "payment",
      action: `Admin ${mode} credits (${numericAmount}) → balance ${updated?.credits ?? 0}`,
      metadata: {
        adjustedBy: req.userId,
        adjustedByEmail: req.userEmail,
        mode,
        amount: numericAmount,
        newBalance: Number(updated?.credits ?? 0)
      },
      status: "success"
    });

    return res.status(200).json({
      success: true,
      credits: Number(updated?.credits ?? 0),
      updated_at: updated?.updated_at
    });
  } catch (error) {
    return handleAdminError(res, error, "updateAdminUserCredits");
  }
};

/**
 * PATCH /api/admin/users/:userId/plan
 * Body: { plan?: 'starter' | 'professional' | 'executive', banned?: boolean }
 */
export const updateAdminUserPlan = async (req, res) => {
  const targetUserId = req.params?.userId?.trim();
  const { plan, banned } = req.body || {};

  if (!targetUserId) {
    return res.status(400).json({ success: false, message: "User ID is required." });
  }

  const privateMetadata = {};
  if (typeof plan !== "undefined") {
    if (!["starter", "professional", "executive"].includes(plan)) {
      return res.status(400).json({ success: false, message: "Invalid plan value." });
    }
    if (plan === "starter") {
      privateMetadata.nexoraPaidPlan = null;
      privateMetadata.nexoraPaidUntil = null;
    } else {
      const nextExpiry = new Date();
      nextExpiry.setUTCMonth(nextExpiry.getUTCMonth() + 1);
      privateMetadata.nexoraPaidPlan = plan;
      privateMetadata.nexoraPaidUntil = nextExpiry.toISOString();
    }
  }

  if (typeof banned === "boolean") {
    privateMetadata.banned = banned;
  }

  if (Object.keys(privateMetadata).length === 0) {
    return res.status(400).json({ success: false, message: "Provide plan or banned flag to update." });
  }

  try {
    const updatedUser = await clerkClient.users.updateUserMetadata(targetUserId, {
      privateMetadata
    });

    const summary = [
      typeof plan !== "undefined" ? `plan=${plan}` : null,
      typeof banned === "boolean" ? `banned=${banned}` : null
    ].filter(Boolean).join(", ");

    await logUserActivity({
      userId: targetUserId,
      module: "auth",
      action: `Admin updated account (${summary})`,
      metadata: {
        updatedBy: req.userId,
        updatedByEmail: req.userEmail,
        ...privateMetadata
      },
      status: "success"
    });

    const effective = getEffectivePlan(updatedUser);
    return res.status(200).json({
      success: true,
      plan: effective.plan,
      paidUntil: effective.paidUntil,
      banned: Boolean(updatedUser.privateMetadata?.banned)
    });
  } catch (error) {
    return handleAdminError(res, error, "updateAdminUserPlan");
  }
};

/**
 * DELETE /api/admin/workflows/:id
 */
export const deleteAdminWorkflow = async (req, res) => {
  const { id } = req.params || {};
  if (!isValidUuid(id)) {
    return res.status(404).json({ success: false, message: "Workflow not found." });
  }

  try {
    await ensureDbReady();
    requirePersistentDatabase();

    const rows = await sql.query(
      `DELETE FROM workflows WHERE id = $1 RETURNING id, user_id, title`,
      [id.trim()]
    );
    if (!rows[0]) {
      return res.status(404).json({ success: false, message: "Workflow not found." });
    }

    await logUserActivity({
      userId: rows[0].user_id,
      module: "codeflow",
      action: `Admin deleted workflow: ${rows[0].title}`,
      metadata: { deletedBy: req.userId, resourceId: rows[0].id },
      status: "success"
    });

    return res.status(200).json({ success: true, id: rows[0].id });
  } catch (error) {
    return handleAdminError(res, error, "deleteAdminWorkflow");
  }
};

/**
 * DELETE /api/admin/chats/:id
 */
export const deleteAdminChat = async (req, res) => {
  const { id } = req.params || {};
  if (!isValidUuid(id)) {
    return res.status(404).json({ success: false, message: "Chat message not found." });
  }

  try {
    await ensureDbReady();
    requirePersistentDatabase();

    const rows = await sql.query(
      `DELETE FROM chat_messages WHERE id = $1 RETURNING id, user_id`,
      [id.trim()]
    );
    if (!rows[0]) {
      return res.status(404).json({ success: false, message: "Chat message not found." });
    }

    await logUserActivity({
      userId: rows[0].user_id,
      module: "chat",
      action: "Admin deleted chat message",
      metadata: { deletedBy: req.userId, resourceId: rows[0].id },
      status: "success"
    });

    return res.status(200).json({ success: true, id: rows[0].id });
  } catch (error) {
    return handleAdminError(res, error, "deleteAdminChat");
  }
};

/**
 * Backward-compatible GET /api/admin/users-activity
 */
export const getUsersAndActivity = async (_req, res) => {
  try {
    const clerkUsers = await fetchClerkUsers(100);
    const userMap = new Map();
    clerkUsers.forEach((user) => {
      userMap.set(user.id, { name: getDisplayName(user), email: getDisplayEmail(user) });
    });

    await ensureDbReady();
    requirePersistentDatabase();

    const [
      creationCounts,
      blogCounts,
      paymentCounts,
      recentCreationRows,
      recentPaymentRows
    ] = await Promise.all([
      sql`SELECT user_id, COUNT(*)::int AS count FROM creations GROUP BY user_id`,
      sql`SELECT author_id AS user_id, COUNT(*)::int AS count FROM blogs GROUP BY author_id`,
      sql`SELECT user_id, COUNT(*)::int AS count, COALESCE(SUM(amount_paise), 0)::bigint AS total_paise FROM razorpay_payments GROUP BY user_id`,
      sql`SELECT id, user_id, type, prompt, created_at FROM creations ORDER BY created_at DESC LIMIT 50`,
      sql`SELECT razorpay_payment_id, user_id, plan_id, amount_paise, currency, expires_at, created_at FROM razorpay_payments ORDER BY created_at DESC LIMIT 25`
    ]);

    const creationsByUser = new Map(creationCounts.map((r) => [r.user_id, Number(r.count || 0)]));
    const blogsByUser = new Map(blogCounts.map((r) => [r.user_id, Number(r.count || 0)]));
    const paymentsByUser = new Map(
      paymentCounts.map((r) => [
        r.user_id,
        { count: Number(r.count || 0), totalPaise: Number(r.total_paise || 0) }
      ])
    );

    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    let activeLast7Days = 0;
    let paidUsers = 0;

    const users = clerkUsers
      .map((user) => {
        const { plan, paidUntil, hasActivePaidPlan } = getEffectivePlan(user, now);
        if (hasActivePaidPlan) paidUsers += 1;
        const lastActiveTs = user.lastSignInAt || user.lastActiveAt || null;
        if (lastActiveTs && now - Number(lastActiveTs) <= sevenDaysMs) activeLast7Days += 1;
        const paymentStats = paymentsByUser.get(user.id) || { count: 0, totalPaise: 0 };

        return {
          id: user.id,
          name: getDisplayName(user),
          email: getDisplayEmail(user),
          imageUrl: user.imageUrl || null,
          role: user.publicMetadata?.role === "admin" ? "admin" : "user",
          plan,
          paidUntil,
          freeUsage: Number(user.privateMetadata?.free_usage || 0),
          creationsCount: creationsByUser.get(user.id) || 0,
          blogsCount: blogsByUser.get(user.id) || 0,
          paymentsCount: paymentStats.count,
          totalSpentInr: Math.round(paymentStats.totalPaise / 100),
          createdAt: user.createdAt ? new Date(user.createdAt).toISOString() : null,
          lastSignInAt: user.lastSignInAt ? new Date(user.lastSignInAt).toISOString() : null
        };
      })
      .sort((a, b) => new Date(b.lastSignInAt || b.createdAt || 0).getTime() - new Date(a.lastSignInAt || a.createdAt || 0).getTime());

    return res.json({
      success: true,
      summary: {
        totalUsers: users.length,
        activeLast7Days,
        paidUsers,
        totalCreations: creationCounts.reduce((acc, r) => acc + Number(r.count || 0), 0),
        totalPayments: paymentCounts.reduce((acc, r) => acc + Number(r.count || 0), 0),
        totalRevenueInr: Math.round(paymentCounts.reduce((acc, r) => acc + Number(r.total_paise || 0), 0) / 100)
      },
      users,
      recentCreations: recentCreationRows.map((row) => ({
        id: row.id,
        userId: row.user_id,
        userName: userMap.get(row.user_id)?.name || "Unknown user",
        userEmail: userMap.get(row.user_id)?.email || row.user_id,
        type: row.type,
        prompt: row.prompt,
        createdAt: row.created_at
      })),
      recentPayments: recentPaymentRows.map((row) => ({
        id: row.razorpay_payment_id,
        userId: row.user_id,
        userName: userMap.get(row.user_id)?.name || "Unknown user",
        userEmail: userMap.get(row.user_id)?.email || row.user_id,
        planId: row.plan_id,
        amountInr: Math.round(Number(row.amount_paise || 0) / 100),
        currency: row.currency,
        expiresAt: row.expires_at,
        createdAt: row.created_at
      }))
    });
  } catch (error) {
    return handleAdminError(res, error, "getUsersAndActivity");
  }
};
