import type { Location, NavigateFunction } from 'react-router-dom';

export interface BackNavState {
  returnTo?: string;
  returnLabel?: string;
  fromInApp?: boolean;
  openFoundationSkillId?: string;
  [key: string]: unknown;
}

const SCROLL_STORAGE_PREFIX = 'alsafwa_nav_scroll_v1:';
const VIEW_STATE_PREFIX = 'alsafwa_nav_view_v1:';

/**
 * Returns the canonical pathname + search string (without hash) for a location.
 */
export function buildFullPath(loc: Pick<Location, 'pathname' | 'search'>): string {
  return `${loc.pathname}${loc.search || ''}`;
}

/**
 * Resolves the one-level-up parent route for deep-link fallback when there is
 * no in-app browser history entry (never jumps straight to `/` from nested pages).
 */
export function getDeepLinkParent(pathname: string): string {
  const clean = pathname.replace(/\/+$/, '') || '/';

  if (clean.startsWith('/labs/')) return '/dashboard';
  if (clean === '/labs') return '/dashboard';
  if (clean.startsWith('/practice/')) return '/dashboard';
  if (clean === '/practice') return '/dashboard';
  if (clean === '/mistakes') return '/dashboard';
  if (clean === '/cbt') return '/dashboard';
  if (clean === '/admin') return '/dashboard';
  if (clean === '/dashboard') return '/tracks';
  if (clean.startsWith('/skills/')) return '/skills';
  if (clean === '/skills') return '/';
  if (clean === '/diagnostic') return '/';
  if (clean === '/pricing' || clean === '/privacy' || clean === '/guarantee') return '/';
  if (clean === '/tracks') return '/tracks';
  return '/dashboard';
}

/**
 * Checks whether React Router has an in-app history entry behind the current page.
 * React Router stores `{ idx: number }` in `window.history.state`, starting at `0`
 * for the first entry loaded in the tab (even if external history exists).
 */
export function hasInAppHistoryEntry(): boolean {
  if (typeof window === 'undefined') return false;
  const histState = window.history.state as { idx?: unknown } | null;
  if (typeof histState?.idx === 'number') {
    return histState.idx > 0;
  }
  return false;
}

/**
 * Resolves the fallback back target for a route: prefers explicit `returnTo`
 * from location state, otherwise one level up via `getDeepLinkParent`.
 */
export function resolveBackTarget(
  state: BackNavState | null | undefined,
  pathname: string,
  explicitFallback?: string
): string {
  const returnTo = typeof state?.returnTo === 'string' ? state.returnTo.trim() : '';
  if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//')) {
    return returnTo;
  }
  return explicitFallback || getDeepLinkParent(pathname);
}

/**
 * Performs a single-step back navigation that behaves identically to browser Back
 * when an in-app history entry exists, and falls back to one level up (never home
 * jump) when opened via direct deep-link.
 */
export function goBackOneStep(
  navigate: NavigateFunction,
  location: Pick<Location, 'pathname' | 'search' | 'state'>,
  explicitFallback?: string
): void {
  const navState = (location.state as BackNavState | null) ?? null;

  if (hasInAppHistoryEntry()) {
    navigate(-1);
    return;
  }

  const target = resolveBackTarget(navState, location.pathname, explicitFallback);
  navigate(target, { replace: true });
}

/**
 * Creates a safe `BackNavState` carrying the current route as `returnTo`
 * so the destination screen knows where it was opened from.
 */
export function createReturnState(
  location: Pick<Location, 'pathname' | 'search'>,
  returnLabel?: string,
  extra?: Record<string, unknown>
): BackNavState {
  return {
    ...(extra ?? {}),
    returnTo: buildFullPath(location),
    returnLabel,
    fromInApp: true,
  };
}

export function saveNavScroll(key: string, scrollY?: number): void {
  if (typeof window === 'undefined' || !key) return;
  try {
    const y = typeof scrollY === 'number' && Number.isFinite(scrollY) ? scrollY : window.scrollY;
    window.sessionStorage.setItem(`${SCROLL_STORAGE_PREFIX}${key}`, String(Math.max(0, Math.round(y))));
  } catch {
    // Ignore storage errors
  }
}

export function readNavScroll(key: string): number | null {
  if (typeof window === 'undefined' || !key) return null;
  try {
    const raw = window.sessionStorage.getItem(`${SCROLL_STORAGE_PREFIX}${key}`);
    if (raw === null) return null;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function clearNavScroll(key: string): void {
  if (typeof window === 'undefined' || !key) return;
  try {
    window.sessionStorage.removeItem(`${SCROLL_STORAGE_PREFIX}${key}`);
  } catch {
    // Ignore storage errors
  }
}

export function saveViewState<T>(key: string, state: T): void {
  if (typeof window === 'undefined' || !key) return;
  try {
    window.sessionStorage.setItem(`${VIEW_STATE_PREFIX}${key}`, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function readViewState<T>(key: string): T | null {
  if (typeof window === 'undefined' || !key) return null;
  try {
    const raw = window.sessionStorage.getItem(`${VIEW_STATE_PREFIX}${key}`);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function clearViewState(key: string): void {
  if (typeof window === 'undefined' || !key) return;
  try {
    window.sessionStorage.removeItem(`${VIEW_STATE_PREFIX}${key}`);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Restores window scroll position after the next animation frames so newly
 * mounted content has layout height before scrolling.
 */
export function scheduleScrollRestore(scrollY: number | null): void {
  if (typeof window === 'undefined' || scrollY === null || scrollY <= 0) return;
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: scrollY, behavior: 'auto' });
    });
  });
}
