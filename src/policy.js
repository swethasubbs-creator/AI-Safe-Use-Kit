/*
 * AI Safe-Use Kit — the one-page AI use policy, and the AI tool checklist.
 *
 * The policy is a plain starting point for a small team, written in everyday
 * words. It is not legal advice; laws and contracts differ by place and by
 * business, so have someone qualified look at it if the stakes are high.
 *
 * Part of Small Business Kit. MIT License.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SafePolicy = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ------------------------------------------------------------ the policy

  const USES = [
    { id: 'drafting', label: 'Drafting emails, posts and documents that a person then edits' },
    { id: 'summaries', label: 'Summarizing long documents that hold nothing private' },
    { id: 'ideas', label: 'Brainstorming ideas, names and plans' },
    { id: 'replies', label: 'First drafts of replies to customers and reviews' },
    { id: 'spreadsheets', label: 'Help with spreadsheet formulas and simple code' },
    { id: 'translation', label: 'Translating non-private text' },
    { id: 'research', label: 'Research, with sources checked by a person' },
    { id: 'images', label: 'Making images for marketing' },
  ];

  const NEVER = [
    { id: 'customer', label: 'Customer names with their contact details, orders or account history' },
    { id: 'payment', label: 'Card, bank or payment details' },
    { id: 'ids', label: 'Government ID numbers (SIN, SSN, NI, passport, driver\'s licence)' },
    { id: 'health', label: 'Health or medical information about anyone' },
    { id: 'staff', label: 'Staff records: pay, reviews, discipline, health or home address' },
    { id: 'passwords', label: 'Passwords, PINs, door codes and API keys' },
    { id: 'contracts', label: 'Contracts, legal letters or anything marked confidential' },
    { id: 'plans', label: 'Unannounced plans, prices or deals' },
    { id: 'kids', label: 'Anything about children' },
  ];

  const CHECKS = [
    { id: 'facts', label: 'Check facts, numbers, dates and prices before anything goes out. AI tools can state wrong things confidently.' },
    { id: 'customer', label: 'A person reads and approves anything a customer, supplier or the public will see.' },
    { id: 'voice', label: 'Make it sound like us. Remove anything we would not say.' },
    { id: 'rights', label: 'Only use images, music or text we have the right to use. Don\'t ask for work "in the style of" a living artist.' },
    { id: 'decisions', label: 'AI never makes the final call on hiring, firing, pay, credit, or refusing a customer.' },
  ];

  function defaults() {
    return {
      business: '',
      contact: '',
      tools: '',
      uses: USES.slice(0, 5).map((u) => u.id),
      never: NEVER.map((n) => n.id),
      checks: CHECKS.map((c) => c.id),
      redactor: true,
      businessAccounts: true,
      trainingOff: true,
      disclose: 'when-asked',
      reviewMonths: '6',
      extra: '',
    };
  }

  const str = (v, max = 2000) => (typeof v === 'string' ? v.slice(0, max) : '');
  const ids = (v, list) => (Array.isArray(v) ? v.filter((x) => list.some((i) => i.id === x)) : []);

  function sanitize(a) {
    a = a && typeof a === 'object' ? a : {};
    const d = defaults();
    return {
      business: str(a.business, 120),
      contact: str(a.contact, 120),
      tools: str(a.tools, 600),
      uses: Array.isArray(a.uses) ? ids(a.uses, USES) : d.uses,
      never: Array.isArray(a.never) ? ids(a.never, NEVER) : d.never,
      checks: Array.isArray(a.checks) ? ids(a.checks, CHECKS) : d.checks,
      redactor: typeof a.redactor === 'boolean' ? a.redactor : d.redactor,
      businessAccounts: typeof a.businessAccounts === 'boolean' ? a.businessAccounts : d.businessAccounts,
      trainingOff: typeof a.trainingOff === 'boolean' ? a.trainingOff : d.trainingOff,
      disclose: ['always', 'when-asked', 'no-rule'].includes(a.disclose) ? a.disclose : d.disclose,
      reviewMonths: ['3', '6', '12'].includes(String(a.reviewMonths)) ? String(a.reviewMonths) : d.reviewMonths,
      extra: str(a.extra, 1200),
    };
  }

  const pick = (list, chosen) => list.filter((x) => chosen.includes(x.id)).map((x) => x.label);
  const toolLines = (tools) => String(tools || '').split(/[\n,;]+/).map((t) => t.trim()).filter(Boolean);

  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  /** 2027-06-15 -> June 15, 2027, so a printed policy reads plainly. */
  function longDate(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    return m ? `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}` : String(iso || '');
  }

  function addMonths(iso, n) {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1 + n, Math.min(d, 28)));
    return dt.toISOString().slice(0, 10);
  }

  /**
   * Build the policy. Returns { title, sections: [{ heading, items?, text? }] }.
   * vetted: [{ name, verdict }] from the tool checklist, used when no tools are typed.
   */
  function build(answers, todayIso, vetted) {
    const a = sanitize(answers);
    const who = a.business.trim() || 'our business';
    const ask = a.contact.trim() || 'the owner';
    const sections = [];

    sections.push({
      heading: 'Why we have this',
      text: `AI tools can save us time. They also keep what we type, can get things wrong, and can't tell what is private. This page sets out how we use them at ${who}, so everyone can use them with confidence. It applies to everyone who works with us, on any device, including personal phones.`,
    });

    let tools = toolLines(a.tools);
    if (!tools.length && Array.isArray(vetted)) tools = vetted.filter((v) => v.verdict === 'green').map((v) => v.name);
    sections.push({
      heading: 'Tools we use',
      items: tools.length
        ? [...tools, `To add a new AI tool, ask ${ask} first. We check it with our AI tool checklist before anyone uses it for work.`]
        : [`Ask ${ask} before using any AI tool for work. We check each one with our AI tool checklist first.`],
    });

    const acct = [];
    if (a.businessAccounts) acct.push('Use the business account for work, not a personal one, so we can manage it and close it when someone leaves.');
    if (a.trainingOff) acct.push('Turn off any setting that lets the tool learn from what we type (often called "improve the model" or "training"). If a tool can\'t turn it off, it isn\'t used for work.');
    acct.push('Use two-step sign-in where the tool offers it. Never share a login.');
    sections.push({ heading: 'Accounts and settings', items: acct });

    const uses = pick(USES, a.uses);
    if (uses.length) sections.push({ heading: 'Good uses', items: uses });

    const never = pick(NEVER, a.never);
    if (never.length) {
      const items = never.slice();
      if (a.redactor) items.push('If you need help with text that holds any of these, take them out first. Our redactor swaps them for placeholders like [NAME 1], and you still read the result before pasting it.');
      sections.push({ heading: 'Never put these into an AI tool', items });
    }

    const checks = pick(CHECKS, a.checks);
    if (checks.length) sections.push({ heading: 'Always check', items: checks });

    const disclose = {
      always: 'We tell customers when they are talking to, or reading something mostly written by, an AI tool.',
      'when-asked': 'If a customer asks whether AI was used, we tell them honestly. We never pretend an AI tool is a person.',
      'no-rule': 'We never pretend an AI tool is a person.',
    }[a.disclose];
    sections.push({ heading: 'Being honest with customers', items: [disclose] });

    sections.push({
      heading: 'Mistakes and questions',
      items: [
        `If you paste something private by mistake, tell ${ask} the same day. It's fixable, and we won't blame you for saying so. Delete the chat, and we'll check whether anyone needs to be told.`,
        `Not sure whether something is OK? Ask ${ask} before you paste it.`,
      ],
    });

    if (a.extra.trim()) sections.push({ heading: 'Also', text: a.extra.trim() });

    const months = Number(a.reviewMonths);
    sections.push({
      heading: 'Review',
      text: `Written on ${longDate(todayIso)}. We look at this again by ${longDate(addMonths(todayIso, months))}, or sooner if we start using a new tool.`,
    });

    return { title: `How we use AI at ${a.business.trim() || 'work'}`, sections, note: 'A starting point written with the AI Safe-Use Kit. It is not legal advice.' };
  }

  /** The policy as plain text, for copying into an email, a doc or a staff handbook. */
  function toText(policy) {
    const out = [policy.title, ''];
    policy.sections.forEach((s) => {
      out.push(s.heading.toUpperCase());
      if (s.text) out.push(s.text);
      (s.items || []).forEach((i) => out.push(`- ${i}`));
      out.push('');
    });
    out.push(policy.note);
    return out.join('\n');
  }

  // ------------------------------------------------------------ the tool checklist

  /**
   * Questions to ask about an AI tool before using it for work.
   * key: a "no" here means don't use it with anything private.
   */
  const QUESTIONS = [
    { id: 'training', key: true, q: 'Can you stop it from learning from what you type?', help: 'Look for "training", "improve the model" or "data controls" in settings, or a business plan where it is off by default.' },
    { id: 'retention', key: true, q: 'Does it say how long it keeps what you type, and can you delete it?', help: 'Look in the privacy policy or help pages for "retention" and "delete".' },
    { id: 'business', key: false, q: 'Is there a business or team plan with an admin?', help: 'An admin can add and remove people, so work stays with the business when someone leaves.' },
    { id: 'signin', key: false, q: 'Does it offer two-step sign-in?', help: 'A code from an app or text as well as a password.' },
    { id: 'owner', key: false, q: 'Do the terms say you own what you put in and can use what comes out for your business?', help: 'Look for "ownership", "your content" or "output" in the terms.' },
    { id: 'where', key: false, q: 'Does it say where your data is stored and which other companies handle it?', help: 'Often a "sub-processors" list. Matters if your customers or contracts need data kept in a certain country.' },
    { id: 'security', key: false, q: 'Does it have a security page or an independent check like SOC 2 or ISO 27001?', help: 'A public "trust" or "security" page is a good sign.' },
    { id: 'company', key: true, q: 'Can you tell who makes it, and how to contact them?', help: 'A real company name, address and support contact. Be wary of apps that only exist as a download.' },
    { id: 'export', key: false, q: 'Can you export your work and leave easily?', help: 'So you are not stuck if prices or terms change.' },
  ];

  /**
   * Score answers { id: 'yes' | 'no' | 'unsure' }.
   * Returns { verdict: 'green' | 'amber' | 'red' | 'incomplete', title, advice, todo: [questions to follow up] }.
   */
  function vet(answers) {
    const a = answers || {};
    const answered = QUESTIONS.filter((q) => ['yes', 'no', 'unsure'].includes(a[q.id]));
    if (answered.length < QUESTIONS.length) {
      return { verdict: 'incomplete', title: `${QUESTIONS.length - answered.length} question${QUESTIONS.length - answered.length === 1 ? '' : 's'} left`, advice: 'Answer every question. "Not sure" is a fine answer.', todo: [] };
    }
    const keyNo = QUESTIONS.filter((q) => q.key && a[q.id] === 'no');
    const keyUnsure = QUESTIONS.filter((q) => q.key && a[q.id] === 'unsure');
    const otherGaps = QUESTIONS.filter((q) => !q.key && a[q.id] !== 'yes');
    if (keyNo.length) {
      return {
        verdict: 'red',
        title: 'Not for anything private',
        advice: 'Fine for public, general things (ideas, rewording a public post), but don\'t put customer, staff, money or business-private information into it.',
        todo: keyNo.map((q) => q.q),
      };
    }
    if (keyUnsure.length || otherGaps.length > 3) {
      return {
        verdict: 'amber',
        title: 'Check a few things first',
        advice: 'Use it for non-private work for now. Find out the answers below before you put anything private in.',
        todo: [...keyUnsure, ...otherGaps].map((q) => q.q),
      };
    }
    return {
      verdict: 'green',
      title: 'OK for work, with your policy',
      advice: 'Looks fine for everyday work. Your policy still applies: no payment details, ID numbers or passwords, and a person checks anything customers see.',
      todo: otherGaps.map((q) => q.q),
    };
  }

  return { USES, NEVER, CHECKS, QUESTIONS, defaults, sanitize, build, toText, vet, addMonths };
}));
