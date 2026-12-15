/*
 * AI Safe-Use Kit — saving settings in this browser.
 *
 * Saved: your policy answers, your list of checked AI tools, and (if you
 * choose) the names and words the redactor should hide.
 * Never saved: text you paste into the redactor, or what it found.
 *
 * Part of Small Business Kit. MIT License.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./policy.js'));
  else root.SafeStore = factory(root.SafePolicy);
}(typeof self !== 'undefined' ? self : this, function (P) {
  'use strict';

  const KEY = 'sbk.ai-safe-use-kit.v1';
  const VERDICTS = ['green', 'amber', 'red', 'incomplete'];
  const KIND_IDS = ['email', 'phone', 'card', 'iban', 'account', 'govid', 'address', 'dob', 'ip', 'secret', 'name', 'custom'];

  const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
  const list = (v, max, each) => (Array.isArray(v) ? v.slice(0, max).map((x) => str(x, each)).filter((x) => x.trim()) : []);

  function defaults() {
    return {
      policy: P.defaults(),
      tools: [],
      redact: { remember: true, names: [], words: [], guessNames: true, kinds: KIND_IDS.slice() },
    };
  }

  function sanitizeTool(t) {
    t = t && typeof t === 'object' ? t : {};
    const answers = {};
    P.QUESTIONS.forEach((q) => {
      const v = t.answers && t.answers[q.id];
      if (['yes', 'no', 'unsure'].includes(v)) answers[q.id] = v;
    });
    return {
      id: str(t.id, 40) || Math.random().toString(36).slice(2, 10),
      name: str(t.name, 80).trim(),
      notes: str(t.notes, 600),
      answers,
      verdict: P.vet(answers).verdict,
      date: /^\d{4}-\d{2}-\d{2}$/.test(str(t.date, 10)) ? t.date : '',
    };
  }

  function sanitize(data) {
    data = data && typeof data === 'object' ? data : {};
    const d = defaults();
    const r = data.redact && typeof data.redact === 'object' ? data.redact : {};
    const remember = typeof r.remember === 'boolean' ? r.remember : true;
    return {
      policy: P.sanitize(data.policy),
      tools: Array.isArray(data.tools) ? data.tools.slice(0, 200).map(sanitizeTool).filter((t) => t.name) : [],
      redact: {
        remember,
        names: remember ? list(r.names, 500, 80) : [],
        words: remember ? list(r.words, 500, 80) : [],
        guessNames: typeof r.guessNames === 'boolean' ? r.guessNames : true,
        kinds: Array.isArray(r.kinds) ? r.kinds.filter((k) => KIND_IDS.includes(k)) : d.redact.kinds,
      },
    };
  }

  function load(storage) {
    try {
      const raw = storage.getItem(KEY);
      return raw ? sanitize(JSON.parse(raw)) : defaults();
    } catch (_) {
      return defaults();
    }
  }

  function save(storage, state) {
    try {
      const clean = sanitize(state);
      storage.setItem(KEY, JSON.stringify(clean));
      return true;
    } catch (_) {
      return false;
    }
  }

  return { KEY, KIND_IDS, VERDICTS, defaults, sanitize, sanitizeTool, load, save };
}));
