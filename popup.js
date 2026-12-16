'use strict';

(async () => {
  const { DEFAULTS, sanitize } = globalThis.WAB;
  const store = chrome.storage.local;
  const controls = [...document.querySelectorAll('[data-key]')];
  const options = document.getElementById('options');

  const FORMAT = {
    radius: (v) => `${v}px`,
    hoverDelay: (v) => (v === 0 ? 'Instant' : `${(v / 1000).toFixed(2)}s`),
  };

  let settings = { ...DEFAULTS };

  const render = () => {
    for (const el of controls) {
      const value = settings[el.dataset.key];
      if (el.type === 'checkbox') el.checked = value;
      else el.value = String(value);
      if (FORMAT[el.dataset.key]) el.setAttribute('aria-valuetext', FORMAT[el.dataset.key](value));
    }
    for (const out of document.querySelectorAll('[data-out]')) {
      out.textContent = FORMAT[out.dataset.out](settings[out.dataset.out]);
    }
    for (const el of document.querySelectorAll('[data-needs]')) {
      el.inert = !settings[el.dataset.needs];
    }
    options.inert = !settings.enabled;
  };

  const read = (el) => (el.type === 'checkbox' ? el.checked : Number(el.value));

  const onInput = (event) => {
    const el = event.target.closest('[data-key]');
    if (!el) return;
    const key = el.dataset.key;
    const next = sanitize({ ...settings, [key]: read(el) });
    if (next[key] === settings[key]) return; // 'change' after 'input': already saved
    settings = next;
    render();
    store.set({ [key]: settings[key] }).catch(() => {});
  };

  // 'input' gives live feedback while dragging a slider; 'change' covers the rest.
  document.addEventListener('input', onInput);
  document.addEventListener('change', onInput);

  document.getElementById('reset').addEventListener('click', () => {
    settings = { ...DEFAULTS };
    render();
    store.set({ ...DEFAULTS }).catch(() => {});
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    const next = { ...settings };
    for (const [key, change] of Object.entries(changes)) {
      if (key in DEFAULTS) next[key] = change.newValue;
    }
    settings = sanitize(next);
    render();
  });

  try {
    settings = sanitize(await store.get(null));
  } catch {
    /* keep defaults */
  }
  render();

  // Site access can be withheld or revoked by the user; offer to restore it.
  const ORIGIN = { origins: ['https://web.whatsapp.com/*'] };
  const access = document.getElementById('access');
  document.getElementById('grant').addEventListener('click', () => {
    // Must be called directly in the click handler (user gesture).
    chrome.permissions.request(ORIGIN).then(
      (granted) => {
        if (!granted) return;
        access.querySelector('p').textContent = 'Access granted. If WhatsApp Web stays unblurred, reload its tab.';
        document.getElementById('grant').hidden = true;
      },
      () => {},
    );
  });
  try {
    access.hidden = await chrome.permissions.contains(ORIGIN);
  } catch {
    /* leave the notice hidden */
  }

  try {
    const commands = await chrome.commands.getAll();
    const shortcut = commands.find((c) => c.name === 'toggle-blur')?.shortcut;
    document.getElementById('shortcut').textContent = shortcut ? `Toggle: ${shortcut}` : '';
  } catch {
    /* shortcut hint is optional */
  }
})();
