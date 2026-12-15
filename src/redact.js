/*
 * AI Safe-Use Kit — the redactor.
 *
 * Finds personal and payment details in text and swaps each one for a
 * placeholder like [EMAIL 1], so the text can be pasted into a chatbot.
 * The placeholders can be swapped back in the chatbot's answer afterwards.
 * Everything runs on this device; nothing is sent anywhere.
 *
 * It uses patterns, not understanding, so it will miss some things (most
 * of all, names it hasn't been told about). Always read the result before
 * pasting it anywhere.
 *
 * Part of Small Business Kit. MIT License.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SafeRedact = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** What each kind is called on screen, and its placeholder word. */
  const KINDS = {
    email: { label: 'Email addresses', tag: 'EMAIL' },
    phone: { label: 'Phone numbers', tag: 'PHONE' },
    card: { label: 'Card numbers', tag: 'CARD' },
    iban: { label: 'IBANs (bank accounts)', tag: 'IBAN' },
    account: { label: 'Account and routing numbers', tag: 'ACCOUNT' },
    govid: { label: 'Government ID numbers (SIN, SSN, NI)', tag: 'ID' },
    address: { label: 'Street addresses and postcodes', tag: 'ADDRESS' },
    dob: { label: 'Dates of birth', tag: 'BIRTHDATE' },
    ip: { label: 'IP addresses', tag: 'IP' },
    secret: { label: 'Passwords, keys and tokens', tag: 'SECRET' },
    name: { label: 'Names (the ones you list, plus likely ones)', tag: 'NAME' },
    custom: { label: 'Your own words to hide', tag: 'PRIVATE' },
  };
  const ORDER = Object.keys(KINDS);

  // ------------------------------------------------------------ checks

  const digitsOf = (s) => s.replace(/\D/g, '');

  /** Luhn check, used by card numbers and Canadian SINs. */
  function luhn(digits) {
    let sum = 0;
    let dbl = false;
    for (let i = digits.length - 1; i >= 0; i--) {
      let d = digits.charCodeAt(i) - 48;
      if (dbl) { d *= 2; if (d > 9) d -= 9; }
      sum += d;
      dbl = !dbl;
    }
    return digits.length > 0 && sum % 10 === 0;
  }

  /** IBAN check: move the first four characters to the end, letters to numbers, mod 97 is 1. */
  function ibanValid(raw) {
    const s = raw.replace(/\s/g, '').toUpperCase();
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)) return false;
    const moved = s.slice(4) + s.slice(0, 4);
    let rem = 0;
    for (const ch of moved) {
      const v = /\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55);
      for (const d of v) rem = (rem * 10 + Number(d)) % 97;
    }
    return rem === 1;
  }

  function ssnValid(s) {
    const [a, g, n] = s.split('-');
    return a !== '000' && a !== '666' && a[0] !== '9' && g !== '00' && n !== '0000';
  }

  const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // ------------------------------------------------------------ detectors
  // Each returns matches as { start, end, kind, value }. Some only redact a
  // part of what they match (the number after "Account:"), using a group.

  function scan(text, re, kind, test, group) {
    const out = [];
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text))) {
      if (m[0] === '') { re.lastIndex++; continue; }
      const value = group ? m[group] : m[0];
      if (!value) continue;
      const start = m.index + (group ? m[0].indexOf(value) : 0);
      const trimmed = value.replace(/[\s.,;:-]+$/, '');
      if (test && !test(trimmed, m)) continue;
      out.push({ start, end: start + trimmed.length, kind, value: trimmed });
    }
    return out;
  }

  const TITLES = 'Mr|Mrs|Ms|Miss|Mx|Dr|Prof|Sir|Madam|Mme|Mlle|Herr|Frau|Sr|Sra';
  const NAME_WORD = "[A-Z][a-zA-Z'\\u00C0-\\u017F-]+";
  const NOT_NAMES = new Set(['The', 'This', 'That', 'Team', 'All', 'There', 'Everyone', 'Sir', 'Madam', 'Customer', 'Client',
    'Support', 'Thanks', 'Thank', 'Hello', 'Hi', 'Dear', 'Good', 'Morning', 'Afternoon', 'Evening', 'Regards', 'Best', 'Kind',
    'Not', 'Sorry', 'Glad', 'Here', 'Back', 'Just', 'Also', 'Me', 'Service', 'Services', 'Care', 'Success', 'Experience', 'Feedback', 'Relations', 'Account', 'Accounts', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'Yes', 'No', 'Please', 'Again', 'Folks',
    'I', "I'm", "I've", "I'll", "I'd", 'It', "It's", 'We', "We're", "We've", 'My', 'Our', 'You', 'Your']);

  const DETECTORS = {
    email: (t) => scan(t, /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g, 'email'),

    secret: (t) => [
      // "password: hunter2", "API key = abc..." and the like: hide the value.
      ...scan(t, /\b(?:password|passcode|passwd|pwd|pin|api[ _-]?key|secret|token|access[ _-]?key|private[ _-]?key)\b\s*(?:is|:|=)\s*["']?(\S{4,})/gi, 'secret', null, 1),
      // "login is admin / hunter2", "log-in: admin/hunter2": hide the pair.
      ...scan(t, /\b(?:login|log-?in|sign-?in|credentials)\b(?:\s+details)?\s*(?:is|are|:|=)\s*["']?(\S+(?:\s*\/\s*\S{3,})?)/gi, 'secret', (v) => v.length >= 4, 1),
      // Well-known key shapes, even without a label.
      ...scan(t, /\b(?:sk-[A-Za-z0-9_-]{16,}|sk_(?:live|test)_[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|AKIA[0-9A-Z]{16}|xox[abposr]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{30,}|sq0(?:atp|csp)-[A-Za-z0-9_-]{16,}|EAAA[A-Za-z0-9_-]{40,}|shp(?:at|ss|ca|pa)_[A-Fa-f0-9]{24,}|rk_(?:live|test)_[A-Za-z0-9]{16,})\b/g, 'secret'),
    ],

    iban: (t) => scan(t, /\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){2,7}(?:[ ]?[A-Z0-9]{1,4})?\b/g, 'iban', ibanValid),

    card: (t) => scan(t, /(?<![\d-])(?:\d[ -]?){12,18}\d(?![\d-])/g, 'card', (v) => {
      const d = digitsOf(v);
      return d.length >= 13 && d.length <= 19 && luhn(d) && !/^(\d)\1+$/.test(d);
    }),

    govid: (t) => [
      // US Social Security number: 123-45-6789
      ...scan(t, /\b\d{3}-\d{2}-\d{4}\b/g, 'govid', ssnValid),
      // Canadian SIN: 123 456 782 or 123-456-782, Luhn valid
      ...scan(t, /\b\d{3}[ -]\d{3}[ -]\d{3}\b/g, 'govid', (v) => luhn(digitsOf(v)) && digitsOf(v)[0] !== '0'),
      // UK National Insurance number: QQ 12 34 56 C
      ...scan(t, /\b(?!BG|GB|KN|NK|NT|TN|ZZ)[A-CEGHJ-PR-TW-Z][A-CEGHJ-NPR-TW-Z] ?\d{2} ?\d{2} ?\d{2} ?[A-D]\b/g, 'govid'),
      // Labelled: "SIN: ...", "SSN ...", "passport no. ...", "driver's licence ..."
      ...scan(t, /\b(?:SIN|SSN|NINO|NI number|social insurance number|social security number|passport(?: number| no\.?)?|driver'?s? licen[cs]e(?: number| no\.?)?|health card(?: number)?|tax ?id|TIN)(?![A-Za-z])(?:\s+(?:is|was))?\s*[:#]?\s*((?:[A-Z]{1,2} ?)?\d[A-Z0-9 -]{3,20}[A-Z0-9])/gi, 'govid', (v) => digitsOf(v).length >= 5, 1),
    ],

    account: (t) => [
      ...scan(t, /\b(?:account|acct|a\/c|routing|transit|sort code|BSB|ABA|institution)(?:\s*(?:number|no\.?|#))?\s*[:#]?\s*(\d[\d -]{3,22}\d)/gi, 'account', null, 1),
    ],

    dob: (t) => scan(t, /\b(?:DOB|D\.O\.B\.?|date of birth|birth ?date|birthday|b-?day|born(?: on)?)\b\s*[:,]?\s*((?:\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4})|(?:[A-Z][a-z]{2,8}\.? \d{1,2},? \d{4})|(?:\d{1,2} [A-Z][a-z]{2,8}\.? \d{4}))/gi, 'dob', null, 1),

    ip: (t) => scan(t, /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g, 'ip'),

    address: (t) => [
      // 221 Baker Street, 12 Queen St W, 4500 Main Ave. Suite 200
      ...scan(t, /\b\d{1,6}[A-Za-z]?\s+(?:[A-Z][a-zA-Z'.-]*\s+){1,4}(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln|Way|Court|Ct|Crescent|Cres|Place|Pl|Terrace|Close|Parkway|Pkwy|Highway|Hwy|Square|Sq|Circle|Cir|Trail)\b\.?(?:\s+(?:[NSEW]|North|South|East|West))?(?:,?\s+(?:Suite|Unit|Apt\.?|Apartment|#)\s*\w+)?/g, 'address'),
      // Canadian postal code: M5V 2T6
      ...scan(t, /\b[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z] ?\d[ABCEGHJ-NPRSTV-Z]\d\b/g, 'address'),
      // UK postcode: SW1A 1AA
      ...scan(t, /\b(?:[A-PR-UWYZ][A-HK-Y]?\d[A-Z\d]?) \d[ABD-HJLNP-UW-Z]{2}\b/g, 'address'),
      // US ZIP+4: 94105-1234 (a bare five-digit number is too often something else)
      ...scan(t, /\b\d{5}-\d{4}\b/g, 'address'),
    ],

    phone: (t) => scan(t, /(?<![\w+])(?:\+\d{1,3}[\s.-]?)?(?:\(\d{1,4}\)[\s.-]?)?\d{2,4}(?:[\s.-]?\d{2,4}){1,4}(?![\w])/g, 'phone', (v) => {
      const d = digitsOf(v);
      if (/^\d{4}-\d{2}-\d{2}$/.test(v) || /^\d{1,2}[./-]\d{1,2}[./-]\d{2,4}$/.test(v)) return false; // a date
      if (v.startsWith('+')) return d.length >= 8 && d.length <= 15;
      return d.length >= 10 && d.length <= 15 && /[\s.()-]/.test(v.slice(1)) ? true : (d.length >= 10 && d.length <= 11);
    }),

    name: (t, opts) => {
      const out = [];
      // Names the owner listed: clients, staff, family.
      (opts.names || []).forEach((n) => {
        const name = String(n).trim();
        if (name.length < 2) return;
        out.push(...scan(t, new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(name)}(?![\\p{L}\\p{N}])`, 'giu'), 'name'));
      });
      if (opts.guessNames === false) return out;
      // Likely names: after a title, after a greeting, after "Name:".
      const pushName = (re) => scan(t, re, 'name', (v) => !NOT_NAMES.has(v.split(/\s+/)[0]), 1).forEach((m) => out.push(m));
      pushName(new RegExp(`\\b(?:${TITLES})\\.?\\s+(${NAME_WORD}(?:\\s+${NAME_WORD})?)`, 'g'));
      pushName(new RegExp(`(?:^|[\\n.!?]\\s*)(?:Hi|Hello|Hey|Dear|Thanks|Thank you)\\s*,?\\s+(${NAME_WORD}(?:\\s+${NAME_WORD})?)`, 'g'));
      // "I'm Priya Shah", "my name is Priya", "this is Priya Shah".
      pushName(new RegExp(`\\b(?:I'm|I am|[Mm]y name is|[Tt]his is|[Ii]t's)\\s+(${NAME_WORD}(?:\\s+${NAME_WORD})?)`, 'g'));
      // A role followed by a full name: "Customer Mark O'Brien", "barista Anne-Marie Dubois".
      pushName(new RegExp(`\\b(?:[Cc]ustomer|[Cc]lient|[Gg]uest|[Pp]atient|[Ee]mployee|[Ss]taff(?: member)?|[Bb]arista|[Ss]erver|[Cc]ook|[Cc]hef|[Mm]anager|[Tt]enant|[Ss]tylist|[Tt]echnician|[Cc]ontractor)\\s+(${NAME_WORD}\\s+${NAME_WORD})`, 'g'));
      pushName(new RegExp(`\\b(?:[Nn]ame|[Cc]ustomer|[Cc]lient|[Pp]atient|[Ee]mployee|[Tt]enant|[Cc]ontact)\\s*:\\s*(${NAME_WORD}(?:\\s+${NAME_WORD}){0,2})`, 'g'));
      // A sign-off line followed by a name on the next line.
      pushName(new RegExp(`(?:Regards|Thanks|Thank you|Cheers|Best|Sincerely|Warmly),?\\s*\\n\\s*(${NAME_WORD}(?:\\s+${NAME_WORD})?)`, 'g'));
      return out;
    },

    custom: (t, opts) => {
      const out = [];
      (opts.words || []).forEach((w) => {
        const word = String(w).trim();
        if (word.length < 2) return;
        out.push(...scan(t, new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(word)}(?![\\p{L}\\p{N}])`, 'giu'), 'custom'));
      });
      return out;
    },
  };

  // When two matches overlap, the more specific kind wins.
  const PRIORITY = ['custom', 'secret', 'email', 'iban', 'card', 'govid', 'account', 'dob', 'ip', 'address', 'name', 'phone'];

  /** Every match in the text, overlaps resolved, in reading order. */
  function find(text, options) {
    const opts = { kinds: ORDER, names: [], words: [], guessNames: true, ...(options || {}) };
    const kinds = new Set(opts.kinds);
    const all = [];
    PRIORITY.forEach((k) => {
      if (kinds.has(k)) all.push(...DETECTORS[k](text, opts));
    });
    // Keep the higher-priority, then longer, match where two overlap.
    all.sort((a, b) => PRIORITY.indexOf(a.kind) - PRIORITY.indexOf(b.kind) || (b.end - b.start) - (a.end - a.start) || a.start - b.start);
    const kept = [];
    all.forEach((m) => {
      if (m.end <= m.start) return;
      if (!kept.some((k) => m.start < k.end && k.start < m.end)) kept.push(m);
    });
    return kept.sort((a, b) => a.start - b.start);
  }

  const normalise = (kind, value) => (['card', 'iban', 'account', 'govid', 'phone'].includes(kind)
    ? value.replace(/[\s().-]/g, '').toUpperCase()
    : value.trim().toLowerCase());

  /**
   * Redact text. Returns
   *   text     the text with placeholders
   *   found    [{ kind, label, placeholder, value, count }] in order found
   *   mapping  { placeholder: original } for restore()
   * The same value always gets the same placeholder.
   */
  function redact(text, options) {
    const src = String(text || '');
    const matches = find(src, options);
    const byValue = new Map();
    const counters = {};
    const found = [];
    const mapping = {};
    let out = '';
    let at = 0;
    matches.forEach((m) => {
      const key = `${m.kind}\u0000${normalise(m.kind, m.value)}`;
      let item = byValue.get(key);
      if (!item) {
        counters[m.kind] = (counters[m.kind] || 0) + 1;
        const placeholder = `[${KINDS[m.kind].tag} ${counters[m.kind]}]`;
        item = { kind: m.kind, label: KINDS[m.kind].label, placeholder, value: m.value, count: 0 };
        byValue.set(key, item);
        found.push(item);
        mapping[placeholder] = m.value;
      }
      item.count++;
      out += src.slice(at, m.start) + item.placeholder;
      at = m.end;
    });
    out += src.slice(at);
    return { text: out, found, mapping };
  }

  /**
   * Put the original values back into an answer that uses the placeholders.
   * Copes with the small changes chatbots make, like [Email 1] or [EMAIL_1].
   */
  function restore(text, mapping) {
    let out = String(text || '');
    const keys = Object.keys(mapping || {}).sort((a, b) => b.length - a.length);
    keys.forEach((ph) => {
      const m = /^\[([A-Z]+) (\d+)\]$/.exec(ph);
      if (!m) return;
      const re = new RegExp(`\\[\\s*${m[1]}[ _-]?${m[2]}\\s*\\]`, 'gi');
      out = out.replace(re, () => mapping[ph]);
    });
    return out;
  }

  /** Placeholders still in the text that have no original (the chatbot made them up). */
  function unknownPlaceholders(text, mapping) {
    const tags = Object.values(KINDS).map((k) => k.tag).join('|');
    const re = new RegExp(`\\[(?:${tags})[ _-]?\\d+\\]`, 'gi');
    const known = new Set(Object.keys(mapping || {}).map((k) => k.toUpperCase().replace(/[ _-]/, ' ')));
    return Array.from(new Set((String(text || '').match(re) || [])
      .filter((p) => !known.has(p.toUpperCase().replace(/[ _-]/, ' ')))));
  }

  return { KINDS, ORDER, luhn, ibanValid, find, redact, restore, unknownPlaceholders };
}));
