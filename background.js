/* Event-driven background: keyboard shortcut, toolbar badge, tab hand-over. Holds no state. */
'use strict';

const SITE = 'https://web.whatsapp.com/*';
const isOn = (value) => value !== false;

const paint = (enabled) =>
  Promise.all([
    chrome.action.setBadgeText({ text: enabled ? '' : 'OFF' }),
    chrome.action.setBadgeBackgroundColor({ color: '#6b7280' }),
    chrome.action.setTitle({ title: enabled ? 'WA Blur — on' : 'WA Blur — off' }),
  ]).catch(() => {});

const refresh = async () => {
  try {
    const { enabled } = await chrome.storage.local.get('enabled');
    await paint(isOn(enabled));
  } catch {
    /* storage unavailable: leave the badge alone */
  }
};

// Chrome does not inject content scripts into tabs that are already open when
// the extension is installed, updated, re-enabled or granted site access, and
// an update leaves the old copy in the page cut off from the extension. Put a
// fresh copy into open WhatsApp tabs; it retires the old one (see content.js).
const reinject = async () => {
  try {
    const tabs = await chrome.tabs.query({ url: SITE });
    await Promise.all(
      tabs.map(async ({ id }) => {
        try {
          await chrome.scripting.insertCSS({ target: { tabId: id }, files: ['blur.css'] });
          await chrome.scripting.executeScript({ target: { tabId: id }, files: ['defaults.js', 'content.js'] });
        } catch {
          /* tab not accessible (discarded, access withheld) */
        }
      }),
    );
  } catch {
    /* scripting unavailable */
  }
};

// Run once each time the extension is loaded (install, update, reload,
// re-enable, browser start). storage.session is emptied on exactly those
// occasions, so the flag separates a fresh load from a mere worker wake-up.
(async () => {
  try {
    const { booted } = await chrome.storage.session.get('booted');
    if (booted) return;
    await chrome.storage.session.set({ booted: true });
  } catch {
    refresh();
    return;
  }
  refresh();
  reinject();
})();

// Wakes the worker at browser start so the block above runs.
chrome.runtime.onStartup.addListener(refresh);

chrome.permissions.onAdded?.addListener(reinject);

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && 'enabled' in changes) paint(isOn(changes.enabled.newValue));
});

// The commands API is missing on Firefox for Android.
chrome.commands?.onCommand.addListener(async (command) => {
  if (command !== 'toggle-blur') return;
  try {
    const { enabled } = await chrome.storage.local.get('enabled');
    await chrome.storage.local.set({ enabled: !isOn(enabled) });
  } catch {
    /* nothing to do */
  }
});
