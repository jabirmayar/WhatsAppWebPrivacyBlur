# WA Blur

A browser extension that blurs WhatsApp Web until you hover. It keeps messages,
media, names and profile pictures unreadable to anyone who can see your screen:
in an open office, in public, or while screen sharing.

![Messages stay blurred until hovered](docs/hover-reveal.png)

Not affiliated with WhatsApp or Meta.

## Features

- Separate switches for messages, media, chat-list previews, names, profile
  pictures and the text you are typing.
- Reveal on hover, limited to the bubble, chat row or picture under the
  pointer, with an adjustable delay.
- Adjustable blur strength. Media is blurred more strongly than text.
- Optional cover over the whole app when you are idle or the window loses focus.
- `Alt+Shift+X` turns blur on and off.
- Settings apply immediately, with no page reload.
- Blurred from the first paint. If settings cannot be read, everything is blurred.

![Settings popup](docs/settings.png)

The screenshots show an illustrative chat layout, not real conversations.

## Install

Chrome, Edge or Brave, version 121 or newer:

1. Download or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the repository folder.

Open WhatsApp Web tabs are picked up straight away.

Firefox 140 or newer (untested): copy the folder, replace `manifest.json` with
`manifest.firefox.json` renamed to `manifest.json`, then load it from
`about:debugging#/runtime/this-firefox`.

## Settings

| Setting | Effect |
| --- | --- |
| Messages | Text in the open conversation, quoted replies, the reply bar, the pinned bar |
| Photos, videos & stickers | Media in chats, the media viewer and galleries |
| Chat list previews | The last-message line under each chat |
| Names | Chat titles, the conversation header, group sender names |
| Profile pictures | Avatars |
| Text you are typing | The message box |
| Blur amount | 2 to 24 px |
| Reveal on hover, Hover delay | Show the hovered item after the delay |
| Hide everything when idle | Cover the app after a period without input; a click or key press lifts it |
| Hide everything when the window loses focus | Cover the app while another window is active |

Change the shortcut at `chrome://extensions/shortcuts`.

## Privacy

- Runs on `web.whatsapp.com` only.
- Makes no network requests. No analytics, no remote code, no third-party libraries.
- Does not read, store or send chat content. Blurring is a static stylesheet;
  the content script only sets three attributes and two CSS variables on the
  page's `<html>` element.
- Permissions: `storage` for your settings, and `scripting` to load the
  extension's own files into WhatsApp tabs that are already open when it starts
  (install, update, re-enable, browser start, site access granted).
- With a "Hide everything" option on, it listens for pointer, wheel, key and
  focus events to time the cover. Of what they carry it only checks whether a
  key press is a bare modifier (Shift, Ctrl, Alt); nothing is stored or sent.
- Stored settings are validated and clamped before use.

## Limits

- Blur hides content from onlookers. The text stays in the page, so copy and
  paste, screen readers and anyone with access to the computer can still read it.
- WhatsApp changes its page structure from time to time. If something stops
  being blurred, the selectors in `blur.css` need updating; please open an issue.
- The selectors were written from published research on the current WhatsApp
  Web page structure and tested against a mock page, not against every
  WhatsApp surface.
- With **Reveal on hover** off, items stay blurred until blur is turned off,
  and links inside blurred messages are not clickable.
- In Chrome, after disabling or removing the extension, reload the WhatsApp tab
  to clear the blur.

## How it works

| File | Purpose |
| --- | --- |
| `manifest.json` | Manifest V3 for Chrome, Edge and Brave |
| `manifest.firefox.json` | The same manifest with the background entry Firefox needs |
| `blur.css` | Every blur rule. Categories are switched by attributes on `<html>` |
| `defaults.js` | Settings schema and validation |
| `content.js` | Mirrors settings onto the page; runs the idle and unfocus cover |
| `background.js` | Keyboard shortcut, toolbar badge, loading into already-open tabs |
| `popup.html`, `popup.css`, `popup.js` | Settings popup |

There is no build step and no dependency. When `blur.css` changes, raise the
generation number at the top of its rules and `CSS_VERSION` in `content.js`
together, so stale copies of the stylesheet in open tabs switch themselves off.

## License

MIT. See [LICENSE](LICENSE).
