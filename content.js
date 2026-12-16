/*
 * WA Blur content script.
 *
 * All blurring is done by blur.css. This script only mirrors the saved
 * settings onto <html> (three attributes + two CSS variables) and runs the
 * optional privacy curtain. It never reads, stores or transmits page content
 * and does not observe the chat DOM.
 */
'use strict';

(() => {
  const { CATEGORIES, DEFAULTS, sanitize } = globalThis.WAB;
  const root = document.documentElement;
  const OFF_ATTR = 'data-wab-off';
  const CURTAIN_ATTR = 'data-wab-curtain';
  const VERSION_ATTR = 'data-wab-v';
  const CSS_VERSION = '3'; // must match the generation in blur.css
  const TAKEOVER = 'wab-takeover';
  // Used when settings cannot be read: blur every category rather than guess.
  const FAIL_CLOSED = { ...DEFAULTS, names: true, avatars: true, composer: true };
  const MODIFIER_KEYS = new Set([
    'Alt', 'AltGraph', 'Control', 'Shift', 'Meta', 'OS', 'CapsLock', 'NumLock', 'ScrollLock', 'Fn',
  ]);

  let settings = { ...DEFAULTS };
  let offValue = null; // null until the first apply(): blur.css fails closed
  let lastActivity = Date.now();
  let idleTimer = 0;
  // Adopt an idle cover left up by the copy of this script we are replacing.
  let idle = root.getAttribute(CURTAIN_ATTR) === 'idle';
  let unfocused = false;
  let listening = false;
  let retired = false;

  /* ---------- settings -> <html> ---------- */

  const setAttr = (name, value) => {
    if (root.getAttribute(name) !== value) root.setAttribute(name, value);
  };

  const setVar = (name, value) => {
    if (root.style.getPropertyValue(name) !== value) root.style.setProperty(name, value);
  };

  const render = () => {
    if (offValue === null) return;
    setAttr(VERSION_ATTR, CSS_VERSION);
    setAttr(OFF_ATTR, offValue);
    setVar('--wab-radius', `${settings.radius}px`);
    setVar('--wab-delay', `${settings.hoverDelay}ms`);
    const curtain = settings.enabled && (idle || unfocused);
    if (curtain) setAttr(CURTAIN_ATTR, idle ? 'idle' : 'unfocus');
    else if (root.hasAttribute(CURTAIN_ATTR)) root.removeAttribute(CURTAIN_ATTR);
  };

  const apply = (raw) => {
    if (retired) return;
    settings = sanitize(raw);
    const off = CATEGORIES.filter((name) => !settings[name]);
    if (!settings.enabled) off.push('all');
    if (!settings.hover) off.push('hover');
    offValue = off.join(' ');
    configureCurtain();
    render();
  };

  /* ---------- privacy curtain (idle / unfocused) ---------- */

  const idleExpired = () => {
    const limit = settings.idleSeconds * 1000;
    return settings.enabled && limit > 0 && Date.now() - lastActivity >= limit;
  };

  // The timer is only a wake-up call; the wall clock decides. Timers can run
  // late (sleep, throttled background tab), so every handler re-checks too.
  const scheduleIdleCheck = () => {
    clearTimeout(idleTimer);
    idleTimer = 0;
    const limit = settings.idleSeconds * 1000;
    if (!settings.enabled || !limit || idle) return;
    const remaining = limit - (Date.now() - lastActivity);
    if (remaining <= 0) {
      idle = true;
      render();
    } else {
      idleTimer = setTimeout(scheduleIdleCheck, remaining + 50);
    }
  };

  // Any real input counts as activity, but only a deliberate click or key
  // press lifts the idle curtain, so a bumped mouse does not reveal the screen.
  const onActivity = (event) => {
    if (!event.isTrusted || idle) return;
    if (idleExpired()) {
      idle = true;
      render();
      return;
    }
    lastActivity = Date.now();
  };

  const onDeliberate = (event) => {
    if (!event.isTrusted) return;
    // A bare modifier is the start of Alt+Tab, Ctrl+T, ...: not a wish to reveal.
    if (event.type === 'keydown' && MODIFIER_KEYS.has(event.key)) return;
    if (!idle && idleExpired()) idle = true;
    lastActivity = Date.now();
    if (!idle) return;
    idle = false;
    // The click/key that lifts the curtain must not also act on WhatsApp.
    event.preventDefault();
    event.stopImmediatePropagation();
    render();
    scheduleIdleCheck();
  };

  const onBlur = () => {
    if (!settings.blurOnUnfocus) return;
    unfocused = true;
    render();
  };

  const onFocus = () => {
    scheduleIdleCheck(); // focus alone is not activity
    if (!unfocused) return;
    unfocused = false;
    render();
  };

  const PASSIVE = { capture: true, passive: true };
  const ACTIVE = { capture: true };

  const configureCurtain = () => {
    const wantIdle = settings.enabled && settings.idleSeconds > 0;
    const wantUnfocus = settings.enabled && settings.blurOnUnfocus;
    const want = wantIdle || wantUnfocus;

    if (want && !listening) {
      listening = true;
      lastActivity = Date.now();
      window.addEventListener('pointermove', onActivity, PASSIVE);
      window.addEventListener('wheel', onActivity, PASSIVE);
      window.addEventListener('pointerdown', onDeliberate, ACTIVE);
      window.addEventListener('keydown', onDeliberate, ACTIVE);
      window.addEventListener('blur', onBlur);
      window.addEventListener('focus', onFocus);
      window.addEventListener('pageshow', scheduleIdleCheck);
      document.addEventListener('visibilitychange', scheduleIdleCheck);
    } else if (!want && listening) {
      listening = false;
      window.removeEventListener('pointermove', onActivity, PASSIVE);
      window.removeEventListener('wheel', onActivity, PASSIVE);
      window.removeEventListener('pointerdown', onDeliberate, ACTIVE);
      window.removeEventListener('keydown', onDeliberate, ACTIVE);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('pageshow', scheduleIdleCheck);
      document.removeEventListener('visibilitychange', scheduleIdleCheck);
    }

    if (!wantIdle) idle = false;
    if (!wantUnfocus) unfocused = false;
    else if (!document.hasFocus()) unfocused = true;
    scheduleIdleCheck();
  };

  /* ---------- boot ---------- */

  // Retire an older copy of this script left behind by an extension update or
  // reload (its link to the extension is dead), then listen for our own successor.
  document.dispatchEvent(new Event(TAKEOVER));

  // If the page rewrites <html>'s attributes, put ours back. This watches a
  // single element's attributes, never the chat DOM. Bursts are capped so that
  // another script fighting over the same attributes cannot freeze the tab;
  // one trailing render makes the state converge once it stops.
  const BURST_LIMIT = 20;
  let burst = 0;
  let burstTimer = 0;
  const heal = () => {
    if (burst < BURST_LIMIT) {
      burst += 1;
      render();
    }
    if (!burstTimer) {
      burstTimer = setTimeout(() => {
        burstTimer = 0;
        const capped = burst >= BURST_LIMIT;
        burst = 0;
        if (capped) render();
      }, 1000);
    }
  };
  const observer = new MutationObserver(heal);
  observer.observe(root, {
    attributes: true,
    attributeFilter: ['style', OFF_ATTR, CURTAIN_ATTR, VERSION_ATTR],
  });

  document.addEventListener(
    TAKEOVER,
    () => {
      // Hand <html> over as it is; the new copy re-renders it.
      observer.disconnect();
      settings = { ...settings, idleSeconds: 0, blurOnUnfocus: false };
      configureCurtain(); // removes listeners, clears the timer
      offValue = null; // render() becomes a no-op
      retired = true;
    },
    { once: true },
  );

  const storage = globalThis.chrome?.storage?.local;
  if (!storage) {
    apply(FAIL_CLOSED);
    return;
  }

  storage.get(null).then(apply, () => apply(FAIL_CLOSED));

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || retired) return;
    const next = { ...settings };
    for (const [key, change] of Object.entries(changes)) {
      if (key in DEFAULTS) next[key] = change.newValue;
    }
    lastActivity = Date.now(); // changing a setting is the user being present
    apply(next);
  });
})();
