/* Shared settings schema. Loaded by the content script and the popup. */
'use strict';

(() => {
  const CATEGORIES = Object.freeze(['messages', 'media', 'previews', 'names', 'avatars', 'composer']);

  const DEFAULTS = Object.freeze({
    enabled: true,
    messages: true,
    media: true,
    previews: true,
    names: false,
    avatars: false,
    composer: false,
    radius: 8, // px
    hover: true, // reveal on hover
    hoverDelay: 150, // ms before a hovered item is revealed
    idleSeconds: 0, // 0 = never; otherwise blur the whole app after N idle seconds
    blurOnUnfocus: false, // blur the whole app while the window is not focused
  });

  const LIMITS = Object.freeze({
    radius: [2, 24],
    hoverDelay: [0, 1500],
    idleSeconds: [0, 3600],
  });

  const clampInt = (value, [min, max], fallback) => {
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };

  /**
   * Turn anything read from storage into a well-formed settings object.
   * Storage is never trusted: unknown keys are dropped, booleans must be real
   * booleans and numbers are clamped, so nothing but a bounded integer can
   * ever reach the page's CSS.
   */
  const sanitize = (raw) => {
    const src = raw && typeof raw === 'object' ? raw : {};
    const out = {};
    for (const key of Object.keys(DEFAULTS)) {
      const fallback = DEFAULTS[key];
      const value = src[key];
      if (typeof fallback === 'boolean') {
        out[key] = typeof value === 'boolean' ? value : fallback;
      } else {
        out[key] = clampInt(value, LIMITS[key], fallback);
      }
    }
    return out;
  };

  globalThis.WAB = Object.freeze({ CATEGORIES, DEFAULTS, LIMITS, sanitize });
})();
