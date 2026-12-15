# Contributing

Thanks for helping. People paste real customer and staff details into this tool, so the bar is: nothing leaves their device, nothing pasted is saved, and the wording is honest about what it can and can't catch.

## Ground rules

- **No network requests, ever.** The page's security policy is `connect-src 'none'`. Don't loosen it.
- **Never save pasted text** or what the redactor found. `src/store.js` has no field for them, and a test checks that.
- **No runtime dependencies.** Plain HTML, CSS and JavaScript. Dev tools for tests are fine.
- **Every new detector comes with tests**, including text it must *not* hide. A redactor that hides ordinary words is one people stop using.
- **Don't overclaim.** Keep "Check before pasting" and "not legal advice" visible.
- **Accessible by default.** Every input has a label, everything works with a keyboard, and colours keep at least 4.5:1 contrast.
- **Plain words.** Write for a shop owner, not a lawyer or a security engineer.

## Getting set up

```sh
git clone https://github.com/Swethasubbs-creator/ai-safe-use-kit.git
cd ai-safe-use-kit
npm install
npm test
npx serve .
```

## Making a change

1. Open an issue first for anything bigger than a small fix.
2. Create a branch, make the change, and add or update tests.
3. Run `npm test`.
4. If you changed any file the page loads, bump `VERSION` in `sw.js`.
5. Open a pull request that says what changed and why.

Please use made-up details in tests and issues, never real ones.

## Shared design

`assets/kit.css` is shared by every tool in Small Business Kit. Tool-specific styling goes in `assets/app.css`.

## Reporting a security problem

If you find a way for typed text to run as code, or for data to leave the browser, please open an issue titled "Security" without the details, and the maintainer will get in touch to arrange a private report.
