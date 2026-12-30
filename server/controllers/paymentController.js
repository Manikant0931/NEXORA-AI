import { randomBytes } from 'node:crypto';
import { clerkClient } from '@clerk/express';
import {
  dbHelper,
  ensureDbReady,
  requirePersistentDatabase
} from '../services/dbHelper.js';
import { getRazorpayClient } from '../services/razorpayClient.js';
import {
  addOneCalendarMonth,
  verifyCheckoutSignature,
  verifyWebhookSignature
} from '../services/paymentUtils.js';

const PLAN_CATALOG = {
  professional: {
    name: 'Professional',
    amountPaise: 169900
  },
  executive: {
    name: 'Executive Premium',
    amountPaise: 299900
  }
};

const isRazorpayConfiguredError = (error) => error?.code === 'RAZORPAY_NOT_CONFIGURED';

const reportPaymentError = (res, error, action) => {
  if (isRazorpayConfiguredError(error) || error?.code === 'DATABASE_UNAVAILABLE') {
    return res.status(503).json({
      success: false,
      message: isRazorpayConfiguredError(error)
        ? 'Payments are not configured. Set the Razorpay server environment variables.'
        : 'Payments are temporarily unavailable because persistent storage is offline.'
    });
  }

  console.error(`Payment ${action} failed:`, error?.code || error?.name || 'UNKNOWN_ERROR');
  return res.status(502).json({
    success: false,
    message: 'The payment service could not complete this request. Please try again.'
  });
};

const getVerifiedOrder = async (orderId, userId) => {
  const storedOrder = await dbHelper.paymentOrders.getByOrderId(orderId);
  if (!storedOrder || storedOrder.user_id !== userId) return null;

  const plan = PLAN_CATALOG[storedOrder.plan_id];
  if (
    !plan ||
    storedOrder.amount_paise !== plan.amountPaise ||
    storedOrder.currency !== 'INR'
  ) {
    return null;
  }

  const razorpay = getRazorpayClient();
  const razorpayOrder = await razorpay.orders.fetch(orderId);
  if (
    razorpayOrder.amount !== storedOrder.amount_paise ||
    razorpayOrder.currency !== storedOrder.currency ||
    razorpayOrder.notes?.userId !== userId ||
    razorpayOrder.notes?.planId !== storedOrder.plan_id
  ) {
    return null;
  }

  return { storedOrder, razorpayOrder, plan };
};

const grantPaidAccess = async ({ userId, order, payment, plan }) => {
  await ensureDbReady();
  requirePersistentDatabase();

  if (
    payment.order_id !== order.razorpay_order_id ||
    payment.status !== 'captured' ||
    payment.amount !== order.amount_paise ||
    payment.currency !== order.currency
  ) {
    throw new Error('Captured payment does not match the recorded order.');
  }

  const existing = await dbHelper.payments.getByPaymentId(payment.id);
  if (existing && (
    existing.razorpay_order_id !== order.razorpay_order_id ||
    existing.user_id !== userId ||
    existing.plan_id !== order.plan_id ||
    existing.amount_paise !== order.amount_paise ||
    existing.currency !== order.currency
  )) {
    throw new Error('Payment record conflicts with the verified Razorpay payment.');
  }

  let expiresAt;
  if (existing) {
    expiresAt = new Date(existing.expires_at);
  } else {
    const user = await clerkClient.users.getUser(userId);
    const currentExpiry = new Date(user.privateMetadata?.nexoraPaidUntil || 0);
    const startDate = currentExpiry > new Date() ? currentExpiry : new Date();
    expiresAt = addOneCalendarMonth(startDate);
  }

  const result = await dbHelper.payments.recordVerifiedPayment({
    paymentId: payment.id,
    orderId: order.razorpay_order_id,
    userId,
    planId: order.plan_id,
    amountPaise: order.amount_paise,
    currency: order.currency,
    expiresAt
  });
  const saved = result.payment;

  if (
    saved.razorpay_payment_id !== payment.id ||
    saved.razorpay_order_id !== order.razorpay_order_id ||
    saved.user_id !== userId ||
    saved.plan_id !== order.plan_id ||
    saved.amount_paise !== order.amount_paise ||
    saved.currency !== order.currency
  ) {
    throw new Error('Payment record conflicts with an existing transaction.');
  }

  expiresAt = new Date(saved.expires_at);
  if (Number.isNaN(expiresAt.getTime())) {
    throw new Error('The saved payment expiry is invalid.');
  }

  await clerkClient.users.updateUserMetadata(userId, {
    privateMetadata: {
      nexoraPaidPlan: order.plan_id,
      nexoraPaidUntil: expiresAt.toISOString()
    }
  });

  return {
    planId: order.plan_id,
    planName: plan.name,
    paidUntil: expiresAt.toISOString()
  };
};

export const createRazorpayOrder = async (req, res) => {
  const { planId } = req.body || {};
  const plan = PLAN_CATALOG[planId];
  if (!plan) {
    return res.status(400).json({ success: false, message: 'Choose a valid paid plan.' });
  }

  try {
    await ensureDbReady();
    requirePersistentDatabase();
    const razorpay = getRazorpayClient();
    const order = await razorpay.orders.create({
      amount: plan.amountPaise,
      currency: 'INR',
      receipt: `nx_${randomBytes(12).toString('hex')}`,
      notes: {
        userId: req.paymentAuth.userId,
        planId
      }
    });

    await dbHelper.paymentOrders.recordCreatedOrder({
      orderId: order.id,
      userId: req.paymentAuth.userId,
      planId,
      amountPaise: plan.amountPaise,
      currency: 'INR'
    });

    return res.status(201).json({
      success: true,
      keyId: process.env.RAZORPAY_KEY_ID,
      order: {
        id: order.id,
        amount: plan.amountPaise,
        currency: 'INR'
      },
      plan: { id: planId, name: plan.name }
    });
  } catch (error) {
    return reportPaymentError(res, error, 'order creation');
  }
};

export const verifyRazorpayPayment = async (req, res) => {
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } =
    req.body || {};

  if (
    typeof orderId !== 'string' ||
    typeof paymentId !== 'string' ||
    typeof signature !== 'string'
  ) {
    return res.status(400).json({ success: false, message: 'Payment verification details are incomplete.' });
  }

  try {
    await ensureDbReady();
    requirePersistentDatabase();
    const storedOrder = await dbHelper.paymentOrders.getByOrderId(orderId);
    if (!storedOrder || storedOrder.user_id !== req.paymentAuth.userId) {
      return res.status(404).json({ success: false, message: 'Checkout order was not found.' });
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!verifyCheckoutSignature(orderId, paymentId, signature, keySecret)) {
      return res.status(400).json({ success: false, message: 'Payment signature is invalid.' });
    }

    const verifiedOrder = await getVerifiedOrder(orderId, req.paymentAuth.userId);
    if (!verifiedOrder) {
      return res.status(400).json({ success: false, message: 'Payment does not match this checkout order.' });
    }

    const razorpay = getRazorpayClient();
    let payment = await razorpay.payments.fetch(paymentId);
    if (
      payment.order_id !== orderId ||
      payment.amount !== storedOrder.amount_paise ||
      payment.currency !== storedOrder.currency ||
      !['authorized', 'captured'].includes(payment.status)
    ) {
      return res.status(400).json({ success: false, message: 'Payment is not valid for this order.' });
    }

    if (payment.status === 'authorized') {
      payment = await razorpay.payments.capture(
        paymentId,
        storedOrder.amount_paise,
        storedOrder.currency
      );
    }

    const latestOrder = await razorpay.orders.fetch(orderId);
    if (latestOrder.status !== 'paid' || payment.status !== 'captured') {
      return res.status(409).json({
        success: false,
        message: 'Payment is not captured yet. Please wait and check your payment status.'
      });
    }

    const access = await grantPaidAccess({
      userId: req.paymentAuth.userId,
      order: storedOrder,
      payment,
      plan: verifiedOrder.plan
    });

    return res.json({ success: true, message: 'Payment verified and plan activated.', access });
  } catch (error) {
    return reportPaymentError(res, error, 'verification');
  }
};

export const handleRazorpayWebhook = async (req, res) => {
  const signature = req.get('x-razorpay-signature');
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

  if (!webhookSecret) {
    return res.status(503).json({ success: false, message: 'Razorpay webhook is not configured.' });
  }

  if (!Buffer.isBuffer(req.body) || !verifyWebhookSignature(req.body, signature, webhookSecret)) {
    return res.status(400).json({ success: false, message: 'Webhook signature is invalid.' });
  }

  let payload;
  try {
    payload = JSON.parse(req.body.toString('utf8'));
  } catch (error) {
    return res.status(400).json({ success: false, message: 'Webhook body is not valid JSON.' });
  }

  if (payload.event !== 'payment.captured') {
    return res.json({ success: true, received: true });
  }

  const paymentId = payload.payload?.payment?.entity?.id;
  const orderId = payload.payload?.payment?.entity?.order_id;
  if (typeof paymentId !== 'string' || typeof orderId !== 'string') {
    return res.status(400).json({ success: false, message: 'Webhook payment details are incomplete.' });
  }

  try {
    await ensureDbReady();
    requirePersistentDatabase();
    const storedOrder = await dbHelper.paymentOrders.getByOrderId(orderId);
    if (!storedOrder) {
      return res.status(404).json({ success: false, message: 'Checkout order was not found.' });
    }

    const verifiedOrder = await getVerifiedOrder(orderId, storedOrder.user_id);
    if (!verifiedOrder) {
      return res.status(400).json({ success: false, message: 'Payment does not match its checkout order.' });
    }

    const razorpay = getRazorpayClient();
    const payment = await razorpay.payments.fetch(paymentId);
    if (payment.status !== 'captured') {
      return res.status(409).json({ success: false, message: 'Razorpay payment is not captured.' });
    }

    const access = await grantPaidAccess({
      userId: storedOrder.user_id,
      order: storedOrder,
      payment,
      plan: verifiedOrder.plan
    });

    return res.json({ success: true, received: true, access });
  } catch (error) {
    return reportPaymentError(res, error, 'webhook fulfillment');
  }
};

export const getPaymentStatus = async (req, res) => {
  try {
    const user = await clerkClient.users.getUser(req.paymentAuth.userId);
    const metadata = user.privateMetadata || {};
    const paidUntil = metadata.nexoraPaidUntil ? new Date(metadata.nexoraPaidUntil) : null;
    const paidPlan = PLAN_CATALOG[metadata.nexoraPaidPlan];
    const hasNexoraPlan = Boolean(
      paidPlan && paidUntil && !Number.isNaN(paidUntil.getTime()) && paidUntil > new Date()
    );
    const hasClerkPremium = req.paymentAuth.has ? await req.paymentAuth.has({ plan: 'premium' }) : false;

    return res.json({
      success: true,
      planId: hasNexoraPlan ? metadata.nexoraPaidPlan : hasClerkPremium ? 'premium' : 'starter',
      planName: hasNexoraPlan ? paidPlan.name : hasClerkPremium ? 'Premium' : 'Starter',
      paidUntil: hasNexoraPlan ? paidUntil.toISOString() : null,
      isPaid: hasNexoraPlan || hasClerkPremium
    });
  } catch (error) {
    console.error('Payment status lookup failed:', error?.code || error?.name || 'UNKNOWN_ERROR');
    return res.status(500).json({ success: false, message: 'Could not load your plan status.' });
  }
};
