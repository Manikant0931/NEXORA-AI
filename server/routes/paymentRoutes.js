import express from 'express';
import {
  createRazorpayOrder,
  getPaymentStatus,
  verifyRazorpayPayment
} from '../controllers/paymentController.js';
import { requireAuthenticatedUser } from '../middlewares/requireAuthenticatedUser.js';

const paymentRouter = express.Router();

paymentRouter.get('/status', requireAuthenticatedUser, getPaymentStatus);
paymentRouter.post('/orders', requireAuthenticatedUser, createRazorpayOrder);
paymentRouter.post('/verify', requireAuthenticatedUser, verifyRazorpayPayment);

export default paymentRouter;
