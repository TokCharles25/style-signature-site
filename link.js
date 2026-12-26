// The friend-link page (404.html): a link shared from the StyleClick app, opened on a phone without the app, or on
// a computer. It says what the person who sent it wants, by kind of link, with their name (Tok, 26 Dec 2026: "Maybe
// Jess wants to know XYZ"), and its one button says what happens.
// - It reads the link's details only here, in the browser, and only after '#': a browser never sends that part to a
//   server. It never reads what comes after '?'.
// - It sends nothing anywhere and keeps nothing: no network, no storage. The page's security policy blocks
//   connections and outside files anyway. "Copy link" puts the link on her own phone's clipboard, nowhere else.
// - The button is the app's own address (styleclick://) with the same path and details.
// - Words go on the page with textContent only, never as HTML. A name shows only once it is cleaned as the app cleans
//   one (its cleanName): nothing hidden, no direction flips, no web addresses, at most 20 letters. A name that fails
//   the cleaning isn't shown. An occasion shows only if it is one the app offers, in the page's own words.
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

  /** The kind of link at this path: list, invite, guess, rated, chipin or game; '' for any other address. */
  function kindOf(path) {
    const m = /^\/(list|invite|guess|rated|chipin)(?:\/.*)?$/.exec(path);
    return m ? m[1] : /^\/game\/[^/]+\/?$/.test(path) ? 'game' : '';
  }

  /**
   * Which part of each kind of link holds the name it shows, and whether the name is the part before its first '~':
   * the sender's, or for a chip-in the name of the person the gift is for. A rating carries no name.
   */
  const NAME_PARTS = {
    list: { key: 'list', beforeTilde: true },
    invite: { key: 'from', beforeTilde: false },
    guess: { key: 'from', beforeTilde: false },
    game: { key: 'vs', beforeTilde: true },
    chipin: { key: 'for', beforeTilde: false },
  };

  /** One part of what comes after '#', decoded, or '' (a '+' is a space, as in the app's own links). */
  function partAfterHash(hash, key) {
    for (const part of hash.replace(/^#/, '').split('&')) {
      const at = part.indexOf('=');
      if (at < 1 || part.slice(0, at) !== key) continue;
      try { return decodeURIComponent(part.slice(at + 1).replace(/\+/g, ' ')); } catch (e) { return ''; }
    }
    return '';
  }

  /** The name the link carries, cleaned, or '' when there is none or it fails the cleaning. */
  function nameIn(path, hash) {
    const kind = kindOf(path);
    const where = Object.hasOwn(NAME_PARTS, kind) ? NAME_PARTS[kind] : null;
    if (!where || !hash) return '';
    let raw = partAfterHash(hash.slice(0, 4000), where.key);
    if (where.beforeTilde) raw = raw.split('~')[0];
    const name = cleanName(raw, MOST);
    return NO_NAME.includes(name) ? '' : name;
  }

  // ---- What the page says ----

  /** Tok's line (26 Dec 2026): what StyleClick does, in plain words. */
  const SWIPE = 'Swipe on clothes you like and find more of the clothes you love.';

  /**
   * The occasions the app offers (Christmas, Birthday, Anniversary and Just because: src/screens/BuyFor.tsx; then
   * Valentine's Day, Mother's Day and Father's Day, from the calendar: Gifts, 26 Dec 2026), as the page words them.
   * Each is found by its name in small letters, with no apostrophes and single spaces, so "Mother’s Day" and
   * "Mother's Day" read the same. Any other occasion in a link isn't shown, so a made-up link can't add words of its
   * own. "Just because" has no words: the page says no occasion.
   */
  const VALENTINES = { forIt: ' for Valentine’s Day', list: 'Valentine’s Day list' };
  const MOTHERS = { forIt: ' for Mother’s Day', list: 'Mother’s Day list' };
  const OCCASIONS = {
    christmas: { forIt: ' for Christmas', list: 'Christmas list' },
    birthday: { forIt: ' for your birthday', list: 'birthday list' },
    anniversary: { forIt: ' for your anniversary', list: 'anniversary list' },
    'valentines day': VALENTINES,
    valentines: VALENTINES,
    'mothers day': MOTHERS,
    'mothering sunday': MOTHERS, // the UK's own name for Mother's Day
    'fathers day': { forIt: ' for Father’s Day', list: 'Father’s Day list' },
  };
  function occasionIn(hash, key) {
    const said = partAfterHash((hash || '').slice(0, 4000), key).toLowerCase().replace(/['’‘`]/g, '').replace(/\s+/g, ' ').trim();
    return Object.hasOwn(OCCASIONS, said) ? OCCASIONS[said] : null;
  }

  /** The heading, the line under it and the button's words, for the link at `path` with `hash` after '#'. */
  function words(path, hash) {
    const name = nameIn(path, hash);
    switch (kindOf(path)) {
      case 'invite': {
        const o = occasionIn(hash, 'o');
        return {
          heading: `${name || 'Someone'} wants to know what to get you${o ? o.forIt : ''}`,
          line: `${SWIPE} Your picks go back to ${name || 'the person who sent this'}.`,
          button: 'Start swiping',
        };
      }
      case 'list': {
        const o = occasionIn(hash, 'on');
        return {
          heading: `${name ? `${name}’s` : 'A friend’s'} ${o ? o.list : 'gift list'}`,
          line: `The clothes ${name || 'your friend'} would love, each with a link to the shop.`,
          button: 'See the list',
        };
      }
      case 'guess': return {
        heading: `Can you guess which clothes ${name || 'your friend'} likes?`,
        line: `Say whether ${name || 'your friend'} would like each piece, then see your score.`,
        button: 'Start guessing',
      };
      case 'game': return {
        heading: `${name || 'A friend'} put together an outfit. Can you do better?`,
        line: 'Make your own outfit on the same budget, then see both side by side.',
        button: 'Play',
      };
      case 'chipin': return {
        heading: name ? `Chip in on a gift for ${name}` : 'Chip in on a gift',
        line: 'See the gift and who’s in so far, then say how much you’ll put in.',
        button: 'Chip in',
      };
      case 'rated': {
        const stars = partAfterHash((hash || '').slice(0, 4000), 's');
        return {
          heading: /^[1-5]$/.test(stars) ? `Your list got ${stars} out of 5` : 'Your list got a rating',
          line: 'That’s for how well it knows you. Add the rating to your app to keep it.',
          button: 'Add the rating',
        };
      }
      default: return {
        heading: 'There’s nothing at this address',
        line: 'Check the link, or see what StyleClick does.',
        button: 'Go to the home page',
      };
    }
  }

  /**
   * The app's pages in the two stores. Empty until the app is in each store: set each here, in this one place, and
   * its button shows under the main one. Only an address on that store's own site is used.
   */
  const STORE_LINKS = { apple: '', google: '' };
  const STORE_SITES = { apple: 'https://apps.apple.com/', google: 'https://play.google.com/store/apps/' };

  // ---- The page ----

  /** Everything after the site's own address, as the browser already wrote it: path, '?' part and '#' part, unread. */
  const SITE = /^[a-z][a-z0-9+.-]*:\/\/[^/]*\//i;

  /**
   * Where the button goes: for a link from the app, the app's own address, styleclick://, with the same path and
   * details (Safari keeps a link to the same website in Safari, so the https link would only reload this page); for
   * any other address, the home page.
   */
  const buttonTo = (loc) => (kindOf(loc.pathname) ? loc.href.replace(SITE, 'styleclick://') : '/');

  /** Fills in the page from the link. Run again when only the part after '#' changes. */
  function show(doc, loc) {
    const w = words(loc.pathname, loc.hash);
    const put = (id, text) => { const el = doc.getElementById(id); if (el) el.textContent = text; };
    put('heading', w.heading);
    put('line', w.line);
    doc.title = `${w.heading} · StyleClick`;
    const open = doc.getElementById('open');
    if (open) {
      open.textContent = w.button;
      open.href = buttonTo(loc);
    }
    const help = doc.getElementById('help');
    if (help) help.hidden = !kindOf(loc.pathname);
  }

  /** The store buttons, once their links are set above. */
  function showStores(doc) {
    let any = false;
    for (const id of ['apple', 'google']) {
      const a = doc.getElementById(id);
      const href = STORE_LINKS[id];
      if (!a || typeof href !== 'string' || !href.startsWith(STORE_SITES[id])) continue;
      a.href = href;
      a.hidden = false;
      any = true;
    }
    const box = doc.getElementById('stores');
    if (box) box.hidden = !any;
  }

  /** "Copy link": the https link, for pasting into "I have a link" in the app. It stays on her phone. */
  function offerCopy(doc, loc, clipboard) {
    const copy = doc.getElementById('copy');
    const said = doc.getElementById('copied');
    if (!copy || !said || !clipboard || !kindOf(loc.pathname)) return;
    copy.hidden = false;
    copy.addEventListener('click', () => clipboard.writeText(loc.href).then(
      () => { said.textContent = 'Copied'; },
      () => { said.textContent = 'Couldn’t copy it: copy the address at the top instead'; },
    ));
  }

  if (typeof module === 'object' && module && module.exports) module.exports = { cleanName, nameIn, words };
  else {
    show(document, location);
    showStores(document);
    offerCopy(document, location, navigator.clipboard);
    window.addEventListener('hashchange', () => show(document, location));
  }
})();
