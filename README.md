# AI Safe-Use Kit

Use AI at work without leaking what's private. Three small tools for a small team:

1. **Hide private details** before you paste into ChatGPT, Claude, Gemini or any other AI tool. Names, emails, phone numbers, card and bank numbers, ID numbers, addresses, dates of birth, passwords and keys are swapped for placeholders like `[NAME 1]`. When the AI answers, put the real details back with one click, on your own device.
2. **Write a one-page AI policy** your team can read in five minutes: which tools you use, good uses, what never goes in, what a person always checks, and when you look at it again. Copy it as text or save it as a PDF.
3. **Check an AI tool** before anyone uses it for work. Nine plain questions about training on your data, keeping and deleting it, admin control, sign-in, ownership and security give you a clear verdict: OK for work, check first, or not for anything private.

It's free, needs no sign-up, and works offline. **Nothing you type leaves your device.** The page's security policy (`connect-src 'none'`) stops it from making any network request at all.

Part of [Small Business Kit](https://github.com/Swethasubbs-creator/small-business-kit), free open source tools for small businesses anywhere.

## Who it's for

Small teams, from one person to a few dozen, that already use AI chatbots and want simple rules without hiring a security team: shops, clinics' front desks, agencies, trades, nonprofits and offices.

## Quick start

1. Open the kit in any modern browser. It has three tabs.
2. **Hide private details:** paste text into **Text to clean up** and press **Hide private details**. Copy the **Safer text to paste** into your AI tool. Paste the AI's reply back and press **Put details back**.
3. **AI policy:** answer the short questions (which tools, good uses, what never goes in, what a person always checks), then **Copy as text** or **Print or save PDF**.
4. **Check a tool:** press **Check a new tool**, answer nine questions about the tool, and save the verdict. Your checked tools stay listed under **Tools you've checked**.

## Two things to know

- **Check before pasting.** The redactor catches common patterns, not everything. A name inside a business name ("Chen's Hardware"), a nickname or an unusual detail can slip through. Read the result before you paste it.
- **The policy is not legal advice.** It's a plain-language starting point. If you work in a regulated field such as health, finance or law, have it checked by someone who knows your rules.

## Why

Most small teams already use AI chatbots, usually on personal accounts, with no rules and no idea what happens to what they paste. Customer details, card numbers and staff matters end up in tools nobody checked. Big companies have security teams for this. A five-person shop has this page.

## What's saved

| Saved in this browser | Never saved |
| --- | --- |
| Your policy answers | Text you paste into the redactor |
| Your tool checklist | What the redactor found |
| Names and words to hide, if you tick "Remember" | The placeholder mapping (it lives in memory until you clear or reload) |

There is no server, account, analytics or cookie.

## How the redactor works

`src/redact.js` looks for:

- emails, phone numbers and IP addresses;
- card numbers (checked with the Luhn formula), IBANs (checked with mod 97), and account, routing, transit and sort code numbers when they are labelled;
- US Social Security numbers, Canadian SINs (Luhn-checked), UK National Insurance numbers and labelled ID numbers;
- street addresses, Canadian and UK postcodes and US ZIP+4 codes;
- labelled dates of birth;
- labelled passwords and PINs, and common key and token shapes;
- names you list, plus likely names after "Hi", "Dear", "Mr", "Name:" and sign-offs;
- any other words you list.

The same value always gets the same placeholder, so the AI can still follow who is who.

## Run it

Open `index.html` in a browser. That's it.

Or serve the folder, which also turns on offline support and lets you install it like an app:

```sh
npx serve .
```

## Tests

```sh
npm install   # only needed for the page tests (jsdom)
npm test
```

The redactor, policy and storage tests run with plain Node 20+. The page tests drive `index.html` in jsdom and are skipped if it isn't installed.

## Layout

```
index.html            the page
assets/kit.css        shared Small Business Kit styles
assets/app.css        this tool's styles
src/redact.js         finding and hiding private details
src/policy.js         the policy builder and the tool checklist
src/store.js          what is saved, and what never is
src/app.js            the page wiring
sw.js                 offline support
tests/                node:test tests
```

## Common questions

**Does the redactor send my text anywhere?** No. The page's security policy blocks every network request, so it can't. It runs entirely in your browser.

**Will it catch everything?** No. It catches common patterns and any names or words you list. Unusual details can slip through, so read the safer text before you paste it.

**Can I edit the policy after I make it?** Yes. Your answers are saved in this browser, so you can come back and change them. Copy or print it again after a change.

**Is the tool check a security audit?** No. It's nine plain questions that most vendors answer on their own websites. It helps you spot the tools that need a closer look.

**Does it use AI?** No. Nothing in the kit calls an AI service.

## Roadmap

Ideas, not promises:

- Translations
- More detail types for the redactor, with tests for each
- Policy templates for common kinds of business
- Export and import of a team's checked-tool list

## Good first issues

- More ID number formats (Australian TFN, Indian Aadhaar and PAN, and others), each with a test.
- Catch names inside business names ("Chen's Hardware") without hiding ordinary words.
- Translations of the policy text.
- A printable one-page version of the tool checklist.

## License

MIT. See [LICENSE](LICENSE).
