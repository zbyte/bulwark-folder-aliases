# Changelog

## 0.3.0

First public release.

- Edit translations for multiple interface languages in one admin panel.
- Start with sample dictionaries for Russian, German, French and Spanish.
- Keep existing translations when adding a language or clearing a single label.
- Validate folder names, check for intervening edits and verify the saved value.
- Build a reproducible installation ZIP and test its bundled editor.

Requires full Bulwark Webmail with [#2207](https://github.com/bulwarkmail/webmail/pull/2207). Tested locally against development sources with sample folders and a simulated admin API. Bulwark 1.23.0 is incompatible. The manifest floor of 1.23.1 is provisional pending a compatible stable release.
