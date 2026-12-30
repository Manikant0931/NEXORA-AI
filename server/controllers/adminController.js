import { clerkClient, getAuth } from '@clerk/express';
import sql from '../configs/db.js';
import { ensureDbReady, requirePersistentDatabase } from '../services/dbHelper.js';

const getPrimaryVerifiedEmail = (user) => {
  const addresses = Array.isArray(user?.emailAddresses) ? user.emailAddresses : [];
  const primary = addresses.find((entry) => entry.id === user.primaryEmailAddressId);
  const candidate = primary || addresses[0];
  if (!candidate?.emailAddress) return null;
  const isVerified = candidate.verification?.status === 'verified';
  return isVerified ? candidate.emailAddress.trim().toLowerCase() : null;
};

const getDisplayEmail = (user) => {
  const addresses = Array.isArray(user?.emailAddresses) ? user.emailAddresses : [];
  const primary = addresses.find((entry) => entry.id === user.primaryEmailAddressId);
  return (primary || addresses[0])?.emailAddress || '';
};

const getDisplayName = (user) => {
  const full = [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim();
  return full || user?.username || getDisplayEmail(user) || 'Unnamed user';
};

export const getUsersAndActivity = async (req, res) => {
  let userId;
  try {
    userId = getAuth(req)?.userId || null;
  } catch {
    userId = null;
  }

  if (!userId) {
    return res.status(401).json({ success: false, message: 'Unauthorized. Please sign in.' });
  }

  try {
    const caller = await clerkClient.users.getUser(userId);
    const hasAdminRole = caller?.publicMetadata?.role === 'admin';
    const configuredOwnerEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() || '';
    const callerVerifiedEmail = getPrimaryVerifiedEmail(caller);
    const emailAllowed = !configuredOwnerEmail || callerVerifiedEmail === configuredOwnerEmail;

    if (!hasAdminRole || !emailAllowed) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. Owner admin access is required.'
      });
    }

    const userListResponse = await clerkClient.users.getUserList({
      limit: 100,
      orderBy: '-created_at'
    });
    const clerkUsers = Array.isArray(userListResponse?.data) ? userListResponse.data : [];

    const userMap = new Map();
    clerkUsers.forEach((user) => {
      userMap.set(user.id, {
        name: getDisplayName(user),
        email: getDisplayEmail(user)
      });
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
      sql`
        SELECT user_id, COUNT(*)::int AS count
        FROM creations
        GROUP BY user_id
      `,
      sql`
        SELECT author_id AS user_id, COUNT(*)::int AS count
        FROM blogs
        GROUP BY author_id
      `,
      sql`
        SELECT user_id, COUNT(*)::int AS count, COALESCE(SUM(amount_paise), 0)::bigint AS total_paise
        FROM razorpay_payments
        GROUP BY user_id
      `,
      sql`
        SELECT id, user_id, type, prompt, created_at
        FROM creations
        ORDER BY created_at DESC
        LIMIT 50
      `,
      sql`
        SELECT razorpay_payment_id, user_id, plan_id, amount_paise, currency, expires_at, created_at
        FROM razorpay_payments
        ORDER BY created_at DESC
        LIMIT 25
      `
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
        const privateMeta = user.privateMetadata || {};
        const paidUntilDate = privateMeta.nexoraPaidUntil ? new Date(privateMeta.nexoraPaidUntil) : null;
        const hasActivePaidPlan = Boolean(
          ['professional', 'executive'].includes(privateMeta.nexoraPaidPlan) &&
          paidUntilDate &&
          !Number.isNaN(paidUntilDate.getTime()) &&
          paidUntilDate.getTime() > now
        );
        if (hasActivePaidPlan) paidUsers += 1;

        const lastActiveTs = user.lastSignInAt || user.lastActiveAt || null;
        if (lastActiveTs && now - Number(lastActiveTs) <= sevenDaysMs) {
          activeLast7Days += 1;
        }

        const email = getDisplayEmail(user);
        const paymentStats = paymentsByUser.get(user.id) || { count: 0, totalPaise: 0 };

        return {
          id: user.id,
          name: getDisplayName(user),
          email,
          imageUrl: user.imageUrl || null,
          role: user.publicMetadata?.role === 'admin' ? 'admin' : 'user',
          isOwner: Boolean(configuredOwnerEmail && email.toLowerCase() === configuredOwnerEmail),
          plan: hasActivePaidPlan ? privateMeta.nexoraPaidPlan : 'starter',
          paidUntil: hasActivePaidPlan ? paidUntilDate.toISOString() : null,
          freeUsage: Number(privateMeta.free_usage || 0),
          creationsCount: creationsByUser.get(user.id) || 0,
          blogsCount: blogsByUser.get(user.id) || 0,
          paymentsCount: paymentStats.count,
          totalSpentInr: Math.round(paymentStats.totalPaise / 100),
          createdAt: user.createdAt ? new Date(user.createdAt).toISOString() : null,
          lastSignInAt: user.lastSignInAt ? new Date(user.lastSignInAt).toISOString() : null
        };
      })
      .sort((a, b) => {
        const aTime = new Date(a.lastSignInAt || a.createdAt || 0).getTime();
        const bTime = new Date(b.lastSignInAt || b.createdAt || 0).getTime();
        return bTime - aTime;
      });

    const totalCreations = creationCounts.reduce((acc, r) => acc + Number(r.count || 0), 0);
    const totalPayments = paymentCounts.reduce((acc, r) => acc + Number(r.count || 0), 0);
    const totalRevenueInr = Math.round(
      paymentCounts.reduce((acc, r) => acc + Number(r.total_paise || 0), 0) / 100
    );

    const recentCreations = recentCreationRows.map((row) => {
      const info = userMap.get(row.user_id);
      return {
        id: row.id,
        userId: row.user_id,
        userName: info?.name || 'Unknown user',
        userEmail: info?.email || row.user_id,
        type: row.type,
        prompt: row.prompt,
        createdAt: row.created_at
      };
    });

    const recentPayments = recentPaymentRows.map((row) => {
      const info = userMap.get(row.user_id);
      return {
        id: row.razorpay_payment_id,
        userId: row.user_id,
        userName: info?.name || 'Unknown user',
        userEmail: info?.email || row.user_id,
        planId: row.plan_id,
        amountInr: Math.round(Number(row.amount_paise || 0) / 100),
        currency: row.currency,
        expiresAt: row.expires_at,
        createdAt: row.created_at
      };
    });

    return res.json({
      success: true,
      summary: {
        totalUsers: users.length,
        activeLast7Days,
        paidUsers,
        totalCreations,
        totalPayments,
        totalRevenueInr
      },
      users,
      recentCreations,
      recentPayments
    });
  } catch (error) {
    console.error(
      'getUsersAndActivity failed:',
      error?.status ? `HTTP ${error.status}` : '',
      error?.code || error?.name || 'UNKNOWN_ERROR'
    );
    const isDbError = error?.code === 'DATABASE_UNAVAILABLE';
    return res.status(isDbError ? 503 : 500).json({
      success: false,
      message: isDbError
        ? 'Database is temporarily unavailable.'
        : 'Could not load user activity right now.'
    });
  }
};
