import { clerkClient } from '@clerk/express';

const FREE_AI_USAGE_LIMIT = 10;

export const consumeAiUsage = async (
  req,
  res,
  updateUserMetadata = (userId, metadata) => clerkClient.users.updateUserMetadata(userId, metadata)
) => {
  if (req.plan === 'premium') {
    return true;
  }

  const { userId } = req;
  const freeUsage = req.free_usage;

  if (!userId) {
    res.status(401).json({ success: false, message: 'Unauthorized. Please sign in.' });
    return false;
  }

  if (!Number.isSafeInteger(freeUsage) || freeUsage < 0) {
    res.status(503).json({
      success: false,
      message: 'Usage status is temporarily unavailable.'
    });
    return false;
  }

  if (freeUsage >= FREE_AI_USAGE_LIMIT) {
    res.status(429).json({
      success: false,
      message: `AI limit reached (${FREE_AI_USAGE_LIMIT} free generations / day). Upgrade to continue.`
    });
    return false;
  }

  try {
    await updateUserMetadata(userId, {
      privateMetadata: { free_usage: freeUsage + 1 }
    });
    req.free_usage = freeUsage + 1;
    return true;
  } catch (error) {
    console.error('Could not update AI usage metadata:', error?.code || error?.name || 'UNKNOWN_ERROR');
    res.status(503).json({
      success: false,
      message: 'Usage status is temporarily unavailable.'
    });
    return false;
  }
};
