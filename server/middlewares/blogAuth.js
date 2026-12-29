import { getAuth } from '@clerk/express';

export const requireBlogAuth = (req, res, next) => {
  try {
    const { userId } = getAuth(req);
    if (userId) {
      req.userId = userId;
      return next();
    }
  } catch {
    return res.status(401).json({ success: false, message: "Unauthorized. Please sign in to perform this action." });
  }

  return res.status(401).json({ success: false, message: "Unauthorized. Please sign in to perform this action." });
};
