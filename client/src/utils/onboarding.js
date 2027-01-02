export const getOnboardingStorageKey = (userId) =>
  userId ? `nexora_onboarding_done_${userId}` : null;

export const isOnboardingCompleted = (userId) => {
  const key = getOnboardingStorageKey(userId);
  if (!key || typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(key) === 'true';
  } catch {
    return true;
  }
};

export const markOnboardingCompleted = (userId) => {
  const key = getOnboardingStorageKey(userId);
  if (!key || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, 'true');
  } catch {
    // Ignore storage write errors
  }
};
