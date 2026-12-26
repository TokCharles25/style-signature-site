// The friend-link page (404.html): a link shared from the StyleClick app, opened on a phone without the app, or on
// a computer.
// - It reads the link's details only here, in the browser, and only after '#': a browser never sends that part to a
//   server. It never reads what comes after '?'.
// - It sends nothing anywhere and keeps nothing: no network, no storage. The page's security policy blocks
//   connections and outside files anyway. "Copy link" puts the link on her own phone's clipboard, nowhere else.
// - "Open in StyleClick" is the app's own address (styleclick://) with the same path and details.
// - A name goes on the page with textContent only, never as HTML, and only once it is cleaned as the app cleans one
//   (its cleanName): nothing hidden, no direction flips, no web addresses, at most 20 letters. A name that fails the
//   cleaning isn't shown: the page says "Someone".
(function () {
  'use strict';

  // ---- The app's name cleaner, in plain JavaScript, kept the same as the app's own. ----
  const LINE_BREAK = /[\n\v\f\r\u0085\u2028\u2029]/;
  const HIDDEN = /[\0-\x08\x0E-\x1F\x7F-\x9F\u00AD\u061C\u115F\u1160\u180E\u200B\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u206F\u3164\uFEFF\uFFA0\uFFF9-\uFFFB]/g;
  const TAGS = /\u{1F3F4}[\u{E0061}-\u{E007A}]{2,6}\u{E007F}|[\u{E0000}-\u{E007F}]/gu;
  const flagsOnly = (m) => (m.length > 2 ? m : '');
  const FORMAT = /\p{Cf}/gu;
  const joinersAndFlags = (c) => (c === '\u200C' || c === '\u200D' || (c.codePointAt(0) || 0) >= 0xe0000 ? c : '');
  const SPACES = /[\t\p{Zs}\u2800]+/gu;
  const DOT = '[.\\u2024\\u3002\\uFE52\\uFF0E\\uFF61]';
  const WEB = new RegExp(
    `[a-z][a-z0-9+.-]{0,30}://|\\b(?:https?|javascript|vbscript|data|file|blob|intent|mailto|sms|tel)\\s?:|www${DOT}|[\\p{L}\\p{N}_-]${DOT}\\p{L}{2}|\\d{1,3}(?:${DOT}\\d{1,3}){3}`,
    'iu',
  );
  const looksLikeWeb = (s) => WEB.test(s) || WEB.test(s.normalize('NFKC').replace(/[\p{M}\u200C\u200D]/gu, ''));

  function cutTo(s, most) {
    let out = '';
    for (const c of s) {
      if (c.length === 1 && c >= '\uD800' && c <= '\uDFFF') continue;
      if (out.length + c.length > most) break;
      out += c;
    }
    return out.replace(/\u200D+$/, '');
  }

  const wholeOnly = (s) => { let out = ''; for (const c of s) if (c.length > 1 || c < '\uD800' || c > '\uDFFF') out += c; return out; };

  function oneLine(raw, most) {
    if (typeof raw !== 'string') return '';
    const s = wholeOnly(raw.slice(0, most * 8 + 64)).trimStart();
    const cut = LINE_BREAK.exec(s);
    return (cut ? s.slice(0, cut.index) : s).replace(TAGS, flagsOnly).replace(HIDDEN, '').replace(FORMAT, joinersAndFlags).replace(SPACES, ' ').trim();
  }

  const finish = (line, most) => cutTo(line, most).replace(TAGS, flagsOnly).trim();

  function cleanName(raw, most) {
    const line = oneLine(raw, most);
    return looksLikeWeb(line) ? '' : finish(line, most);
  }

  // ---- Reading the link ----

  /** The most of a name the page shows. */
  const MOST = 20;
  /** What the app writes when there is no name. */
  const NO_NAME = ['My', 'A friend'];

  /** Which part of each kind of link holds the sender's name, and whether the name is the part before its first '~'. */
  function namePart(path) {
    if (/^\/list(?:\/.*)?$/.test(path)) return { key: 'list', beforeTilde: true };
    if (/^\/(?:invite|guess)(?:\/.*)?$/.test(path)) return { key: 'from', beforeTilde: false };
    if (/^\/game\/[^/]+\/?$/.test(path)) return { key: 'vs', beforeTilde: true };
    return null;
  }

  /** One part of what comes after '#', decoded, or '' (a '+' is a space, as in the app's own links). */
  function partAfterHash(hash, key) {
    for (const part of hash.replace(/^#/, '').split('&')) {
      const at = part.indexOf('=');
      if (at < 1 || part.slice(0, at) !== key) continue;
      try { return decodeURIComponent(part.slice(at + 1).replace(/\+/g, ' ')); } catch (e) { return ''; }
    }
    return '';
  }

  /** The sender's name from the link, cleaned, or '' when there is none or it fails the cleaning. */
  function senderName(path, hash) {
    const where = namePart(path);
    if (!where || !hash) return '';
    let raw = partAfterHash(hash.slice(0, 4000), where.key);
    if (where.beforeTilde) raw = raw.split('~')[0];
    const name = cleanName(raw, MOST);
    return NO_NAME.includes(name) ? '' : name;
  }

  // ---- The page ----

  /** The app's own paths: every kind of link the app makes (a list, an invite, a guess, a rating, a chip-in, a game). */
  const APP_PATH = /^\/(?:list|invite|guess|rated|chipin)(?:\/.*)?$|^\/game\/[^/]+\/?$/;
  /** Everything after the site's own address, as the browser already wrote it: path, '?' part and '#' part, unread. */
  const SITE = /^[a-z][a-z0-9+.-]*:\/\/[^/]*\//i;

  /**
   * The app's own address for this link: styleclick:// with the same path and details. Safari keeps a link to the
   * same website in Safari, so the https link would only reload this page. Not a link: the
   * app opens at its start.
   */
  const appAddress = (loc) => (APP_PATH.test(loc.pathname) ? loc.href.replace(SITE, 'styleclick://') : 'styleclick://');

  /** Fills in the page from the link. Run again when only the part after '#' changes. */
  function show(doc, loc) {
    const who = doc.getElementById('who');
    if (who) who.textContent = senderName(loc.pathname, loc.hash) || 'Someone';
    const open = doc.getElementById('open');
    if (open) open.href = appAddress(loc);
  }

  /** "Copy link": the https link, for pasting into "I have a link" in the app. It stays on her phone. */
  function offerCopy(doc, loc, clipboard) {
    const copy = doc.getElementById('copy');
    const said = doc.getElementById('copied');
    if (!copy || !said || !clipboard) return;
    copy.hidden = false;
    copy.addEventListener('click', () => clipboard.writeText(loc.href).then(
      () => { said.textContent = 'Copied'; },
      () => { said.textContent = 'Couldn’t copy it: copy the address at the top instead'; },
    ));
  }

  if (typeof module === 'object' && module && module.exports) module.exports = { cleanName, senderName };
  else {
    show(document, location);
    offerCopy(document, location, navigator.clipboard);
    window.addEventListener('hashchange', () => show(document, location));
  }
})();
