/*
 * AI Safe-Use Kit — the page.
 * Nothing here makes a network request; the page's security policy blocks
 * them anyway. Pasted text and what the redactor finds live only in memory.
 * Part of Small Business Kit. MIT License.
 */
(function () {
  'use strict';

  const R = window.SafeRedact;
  const P = window.SafePolicy;
  const S = window.SafeStore;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  let state = S.load(window.localStorage);
  let mapping = {}; // placeholder -> real value, memory only
  let editing = null; // tool being checked

  // ---------------------------------------------------------------- helpers

  /** Build an element. Text is always set as text, never parsed as HTML. */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'value') el.value = v;
      else if (k === 'checked') el.checked = !!v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : String(v));
    });
    kids.flat(Infinity).forEach((c) => {
      if (c === null || c === undefined || c === false || c === '') return;
      el.append(c instanceof Node ? c : String(c));
    });
    return el;
  }

  function today() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  let toastTimer = null;
  function toast(message) {
    const el = $('#toast');
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3600);
  }

  function save() {
    if (!S.save(window.localStorage, state)) toast("Couldn't save in this browser. Your work is still on screen.");
  }

  async function copy(text, done) {
    try {
      await navigator.clipboard.writeText(text);
      toast(done);
    } catch (_) {
      toast('Select the text and copy it yourself. This browser blocked copying.');
    }
  }

  /** A named control in a form (form.name would be the form's own name). */
  const field = (f, n) => f.elements.namedItem(n);

  const lines = (v) => String(v || '').split('\n').map((s) => s.trim()).filter(Boolean);

  // ---------------------------------------------------------------- tabs

  function showTab(name, focus) {
    $$('[role="tab"]').forEach((t) => {
      const on = t.dataset.tab === name;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    $$('[role="tabpanel"]').forEach((p) => { p.hidden = p.id !== `panel-${name}`; });
    if (name === 'policy') renderPolicy();
    try { history.replaceState(null, '', `#${name}`); } catch (_) { /* file:// */ }
  }

  $('.app-tabs').addEventListener('click', (e) => {
    const t = e.target.closest('[role="tab"]');
    if (t) showTab(t.dataset.tab);
  });
  $('.app-tabs').addEventListener('keydown', (e) => {
    const tabs = $$('[role="tab"]');
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    let j = null;
    if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
    if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
    if (e.key === 'Home') j = 0;
    if (e.key === 'End') j = tabs.length - 1;
    if (j !== null) { e.preventDefault(); showTab(tabs[j].dataset.tab, true); }
  });

  // ---------------------------------------------------------------- redactor

  function renderRedactOptions() {
    const r = state.redact;
    $('#rdNames').value = r.names.join('\n');
    $('#rdWords').value = r.words.join('\n');
    $('#rdGuess').checked = r.guessNames;
    $('#rdRemember').checked = r.remember;
    $('#rdKinds').replaceChildren(...R.ORDER.map((k) => h('label', { class: 'kit-check' },
      h('input', { type: 'checkbox', 'data-kind': k, checked: r.kinds.includes(k) }),
      ` ${R.KINDS[k].label}`)));
  }

  function readRedactOptions() {
    const r = state.redact;
    r.names = lines($('#rdNames').value);
    r.words = lines($('#rdWords').value);
    r.guessNames = $('#rdGuess').checked;
    r.remember = $('#rdRemember').checked;
    r.kinds = $$('#rdKinds input').filter((i) => i.checked).map((i) => i.dataset.kind);
    save();
  }

  $('#rdOptions').addEventListener('change', readRedactOptions);

  function runRedact() {
    readRedactOptions();
    const r = state.redact;
    const text = $('#rdInput').value;
    if (!text.trim()) {
      toast('Paste some text first.');
      $('#rdInput').focus();
      return;
    }
    const out = R.redact(text, { kinds: r.kinds, names: r.names, words: r.words, guessNames: r.guessNames });
    mapping = out.mapping;
    $('#rdOutput').value = out.text;
    $('#copyOutput').disabled = false;
    const n = out.found.length;
    $('#rdSummary').textContent = n
      ? `${n} detail${n === 1 ? '' : 's'} hidden. Read it before you paste.`
      : 'Nothing found. Read it yourself before you paste.';
    $('#foundCard').hidden = !n;
    $('#foundBody').replaceChildren(...out.found.map((f) => h('tr', null,
      h('td', null, h('code', { text: f.placeholder })),
      h('td', { text: f.value }),
      h('td', { text: R.KINDS[f.kind] ? R.KINDS[f.kind].label : f.kind }))));
  }

  function clearRedact() {
    ['#rdInput', '#rdOutput', '#rsInput', '#rsOutput'].forEach((s) => { $(s).value = ''; });
    mapping = {};
    $('#foundBody').replaceChildren();
    $('#foundCard').hidden = true;
    $('#rdSummary').textContent = '';
    $('#rsNote').textContent = '';
    $('#copyOutput').disabled = true;
    $('#copyRestored').disabled = true;
    $('#rdInput').focus();
  }

  function runRestore() {
    const text = $('#rsInput').value;
    if (!Object.keys(mapping).length) {
      $('#rsNote').textContent = 'Nothing to put back yet. Hide details in some text first, on this page.';
      return;
    }
    $('#rsOutput').value = R.restore(text, mapping);
    $('#copyRestored').disabled = !text.trim();
    const unknown = R.unknownPlaceholders(text, mapping);
    $('#rsNote').textContent = unknown.length
      ? `Not recognised: ${unknown.join(', ')}. Check those by hand.`
      : 'Done. Read it before you send it.';
  }

  // ---------------------------------------------------------------- policy

  function checkboxes(container, list, chosen, name) {
    container.replaceChildren(...list.map((x) => h('label', { class: 'kit-check' },
      h('input', { type: 'checkbox', name, value: x.id, checked: chosen.includes(x.id) }), ` ${x.label}`)));
  }

  function renderPolicyForm() {
    const a = state.policy;
    const f = $('#policyForm');
    field(f, 'business').value = a.business;
    field(f, 'contact').value = a.contact;
    field(f, 'tools').value = a.tools;
    field(f, 'extra').value = a.extra;
    field(f, 'disclose').value = a.disclose;
    field(f, 'reviewMonths').value = a.reviewMonths;
    field(f, 'businessAccounts').checked = a.businessAccounts;
    field(f, 'trainingOff').checked = a.trainingOff;
    field(f, 'redactor').checked = a.redactor;
    checkboxes($('#pUses'), P.USES, a.uses, 'uses');
    checkboxes($('#pNever'), P.NEVER, a.never, 'never');
    checkboxes($('#pChecks'), P.CHECKS, a.checks, 'checks');
  }

  function readPolicyForm() {
    const f = $('#policyForm');
    const picked = (name) => $$(`input[name="${name}"]`, f).filter((i) => i.checked).map((i) => i.value);
    state.policy = P.sanitize({
      business: field(f, 'business').value,
      contact: field(f, 'contact').value,
      tools: field(f, 'tools').value,
      extra: field(f, 'extra').value,
      disclose: field(f, 'disclose').value,
      reviewMonths: field(f, 'reviewMonths').value,
      businessAccounts: field(f, 'businessAccounts').checked,
      trainingOff: field(f, 'trainingOff').checked,
      redactor: field(f, 'redactor').checked,
      uses: picked('uses'),
      never: picked('never'),
      checks: picked('checks'),
    });
    save();
  }

  const currentPolicy = () => P.build(state.policy, today(), state.tools);

  function renderPolicy() {
    const pol = currentPolicy();
    $('#policyDoc').replaceChildren(
      h('h2', { text: pol.title }),
      ...pol.sections.map((s) => h('section', null,
        h('h3', { text: s.heading }),
        s.text ? h('p', { text: s.text }) : null,
        s.items && s.items.length ? h('ul', null, s.items.map((i) => h('li', { text: i }))) : null)),
      h('p', { class: 'app-policy-note', text: pol.note }),
    );
  }

  $('#policyForm').addEventListener('input', () => { readPolicyForm(); renderPolicy(); });
  $('#policyForm').addEventListener('change', () => { readPolicyForm(); renderPolicy(); });
  $('#policyForm').addEventListener('submit', (e) => e.preventDefault());

  // ---------------------------------------------------------------- tool checklist

  const VERDICT_LABEL = { green: 'OK for work', amber: 'Check first', red: 'Not for private data', incomplete: 'Not finished' };

  function blankTool() {
    return { id: Math.random().toString(36).slice(2, 10), name: '', notes: '', answers: {}, verdict: 'incomplete', date: '' };
  }

  function renderToolList() {
    $('#toolEmpty').hidden = state.tools.length > 0;
    $('#toolList').replaceChildren(...state.tools.map((t) => h('li', null,
      h('button', {
        type: 'button', class: `app-tool-item${editing && editing.id === t.id ? ' is-current' : ''}`, 'data-tool': t.id,
      },
      h('span', { class: 'app-tool-name', text: t.name }),
      h('span', { class: `kit-badge app-verdict-badge app-v-${t.verdict}`, text: VERDICT_LABEL[t.verdict] })))));
  }

  function renderQuestions() {
    const a = editing.answers;
    $('#tQuestions').replaceChildren(...P.QUESTIONS.map((q) => h('li', { class: 'app-q' },
      h('fieldset', null,
        h('legend', null, q.q, q.key ? h('span', { class: 'app-key', text: ' Key question' }) : null),
        h('p', { class: 'kit-hint', text: q.help }),
        h('div', { class: 'kit-segmented app-answers' },
          [['yes', 'Yes'], ['no', 'No'], ['unsure', 'Not sure']].map(([v, label]) => h('label', null,
            h('input', { type: 'radio', name: `q-${q.id}`, value: v, 'data-q': q.id, checked: a[q.id] === v }),
            ` ${label}`)))))));
  }

  function renderVerdict() {
    const v = P.vet(editing.answers);
    $('#tVerdict').className = `app-verdict app-v-${v.verdict}`;
    $('#tVerdict').replaceChildren(
      h('strong', { text: v.title }),
      h('p', { text: v.advice }),
      v.todo.length ? h('div', null, h('p', { class: 'kit-hint', text: 'Find out:' }), h('ul', null, v.todo.map((t) => h('li', { text: t })))) : null,
    );
  }

  function openTool(tool) {
    editing = JSON.parse(JSON.stringify(tool || blankTool()));
    const f = $('#toolForm');
    field(f, 'name').value = editing.name;
    field(f, 'notes').value = editing.notes;
    $('#deleteTool').hidden = !state.tools.some((t) => t.id === editing.id);
    renderQuestions();
    renderVerdict();
    renderToolList();
  }

  $('#tQuestions').addEventListener('change', (e) => {
    const r = e.target.closest('input[data-q]');
    if (!r) return;
    editing.answers[r.dataset.q] = r.value;
    renderVerdict();
  });

  $('#toolForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = $('#toolForm');
    editing.name = field(f, 'name').value.trim();
    editing.notes = field(f, 'notes').value;
    if (!editing.name) {
      toast('Give the tool a name first.');
      field(f, 'name').focus();
      return;
    }
    editing.date = today();
    const clean = S.sanitizeTool(editing);
    const i = state.tools.findIndex((t) => t.id === clean.id);
    if (i >= 0) state.tools[i] = clean; else state.tools.push(clean);
    editing = JSON.parse(JSON.stringify(clean));
    save();
    $('#deleteTool').hidden = false;
    renderToolList();
    toast(`Saved: ${VERDICT_LABEL[clean.verdict]}.`);
  });

  $('#toolList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tool]');
    if (!b) return;
    openTool(state.tools.find((t) => t.id === b.dataset.tool));
    $('#tName').focus();
  });

  // ---------------------------------------------------------------- actions

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    const act = b.dataset.action;
    if (act === 'redact') runRedact();
    else if (act === 'clear') clearRedact();
    else if (act === 'copy-output') copy($('#rdOutput').value, 'Copied. Read it once more before you paste.');
    else if (act === 'restore') runRestore();
    else if (act === 'copy-restored') copy($('#rsOutput').value, 'Copied.');
    else if (act === 'copy-policy') copy(P.toText(currentPolicy()), 'Policy copied as text.');
    else if (act === 'print-policy') { renderPolicy(); window.print(); }
    else if (act === 'new-tool') { openTool(null); $('#tName').focus(); }
    else if (act === 'delete-tool') {
      if (!editing || !window.confirm(`Delete ${editing.name || 'this tool'} from your list?`)) return;
      state.tools = state.tools.filter((t) => t.id !== editing.id);
      save();
      openTool(null);
      toast('Deleted.');
    }
  });

  // ---------------------------------------------------------------- start

  renderRedactOptions();
  renderPolicyForm();
  renderPolicy();
  openTool(null);
  const start = (location.hash || '').slice(1);
  showTab(['redact', 'policy', 'tools'].includes(start) ? start : 'redact');

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* offline support is optional */ });
  }
}());
