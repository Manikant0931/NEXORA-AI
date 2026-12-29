import { getAuth } from '@clerk/express';

export const requireAuthenticatedUser = (req, res, next) => {
  let paymentAuth;
  try {
    paymentAuth = getAuth(req);
  } catch {
    return res.status(401).json({
      success: false,
      message: 'Please sign in before starting checkout.'
    });
  }

  if (!paymentAuth?.userId) {
    return res.status(401).json({
      success: false,
      message: 'Please sign in before starting checkout.'
    });
  }
  req.paymentAuth = paymentAuth;
  req.userId = paymentAuth.userId;
  next();
};
