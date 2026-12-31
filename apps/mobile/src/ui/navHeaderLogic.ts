// Pure rules behind the shared screen header, so they can be unit-tested without a renderer.

export type NavKind = 'none' | 'home' | 'start';

/** Screens that are the destination themselves: the five tabs, the landing page and the full-screen splash-like steps. */
const NO_HEADER = new Set(['/', '/index', '/plan', '/nutrition', '/progress', '/settings', '/quick-log', '/landing', '/generating', '/onboarding/generating', '/onboarding/welcome', '/scan-photo', '/workout-summary']);

/** Signed-out areas: they go back to the start page instead of Today. */
const SIGNED_OUT = [/^\/onboarding(\/|$)/, /^\/sign-in$/, /^\/auth$/, /^\/reset-password$/];

/** What the header at the top of a screen offers for this path. Legal pages depend on whether someone is signed in. */
export function navKind(pathname: string, signedIn: boolean): NavKind {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (NO_HEADER.has(path)) return 'none';
  if (/^\/legal(\/|$)/.test(path)) return signedIn ? 'home' : 'start';
  if (SIGNED_OUT.some((r) => r.test(path))) return 'start';
  return 'home';
}

/** Where the Home action goes: Today when signed in (`home`), the start page when signed out (`start`). */
export function homeHref(kind: Exclude<NavKind, 'none'>): '/' | '/landing' {
  return kind === 'home' ? '/' : '/landing';
}

