# Notes for AI agents

A static GitHub Pages site (served from the root of `main`) with no build step except `standalone.html`. Plain Node.js, no packages.

- Check the data: `node validate.mjs`. Rebuild the offline edition: `node build.mjs`. Preview: `python3 -m http.server 8000`.
- Wording or translation of anything a reader sees: follow [i18n/README.md](i18n/README.md). Do not edit texts in `app.js`, `catalog.json` and the other files by hand; produce an output file, check it with `node i18n/check.mjs`, and write it back with `node i18n/apply.mjs` only when the maintainer asks.
- New survey results: follow [.github/data-watch.md](.github/data-watch.md) and the "Updating the data" section of [README.md](README.md).
- Never push to `main`; work on a branch and open a pull request only when asked.
