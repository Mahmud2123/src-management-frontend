const REDIRECT_ORIGIN = 'https://portal.invalid';

export function getSafeRedirectPath(
  redirect: string | null | undefined,
  fallback = '/dashboard',
): string {
  if (!redirect) {
    return fallback;
  }

  try {
    const destination = new URL(redirect, REDIRECT_ORIGIN);
    if (destination.origin !== REDIRECT_ORIGIN) {
      return fallback;
    }

    return `${destination.pathname}${destination.search}${destination.hash}`;
  } catch {
    return fallback;
  }
}
