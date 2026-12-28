import { getAuth } from '@clerk/express';

export const requireAuthenticatedUser = (req, res, next) => {
  const paymentAuth = getAuth(req);
  if (!paymentAuth.userId) {
    return res.status(401).json({
      success: false,
      message: 'Please sign in before starting checkout.'
    });
  }

  req.paymentAuth = paymentAuth;
  next();
};
