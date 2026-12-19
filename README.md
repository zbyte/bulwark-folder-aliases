# Folder Aliases for Bulwark Webmail

[English](README.md) · [Русский](README.ru.md) · [v0.3.0](https://github.com/zbyte/bulwark-folder-aliases/releases/tag/v0.3.0) · [MIT](LICENSE)

One server folder, different labels for each interface language. A user sees **Счета** in Russian and **Rechnungen** in German. The folder stays `Bills` on the mail server. IMAP clients and Sieve rules keep working with the original name.

> **Compatibility** — Requires full Bulwark Webmail with [PR #2207](https://github.com/bulwarkmail/webmail/pull/2207). Version 1.23.0 lacks this feature. The manifest floor of 1.23.1 blocks older builds. Check that your stable release includes the change before installing. Lite does not support plugins.

| Русский | Deutsch |
| --- | --- |
| ![Счета, Рассылки, Госуслуги, Чеки](screenshots/ru-dialog-light.png) | ![Rechnungen, Newsletter, Behördenpost, Belege](screenshots/de-panel-dark.png) |

The previews use sample folders in Bulwark's move picker. The same dictionary applies in the folder tree and the move/copy menus.

## Install for all users

1. Download [Folder-Aliases-0.3.0.zip](https://github.com/zbyte/bulwark-folder-aliases/releases/download/v0.3.0/Folder-Aliases-0.3.0.zip) from the release assets. Back up your JSON before upgrading. An existing dictionary takes precedence over the examples.
2. Enable plugins in the admin console, upload the ZIP and enable **Folder Aliases**. Select **Force on for everyone** for a server-wide rollout.
3. Sign in to webmail and the admin console in the same browser. Open **Plugins → Folder Aliases → Plugin panel**.

## Add a language

![Translation editor with Russian sample labels](screenshots/editor-850.png)

Choose **+ Add language** and select Italian. Enter `Fatture` next to `Bills`. Switch languages freely before saving. To include another folder, use **Add folder** with its exact server name, including case, at any nesting depth. Enter the name alone, without a path.

Select **Save translations** and reload webmail. If asked to confirm the first save, compare the editor with the built-in JSON field first. If existing data is missing from the editor, refresh your session before saving. The editor checks for changes just before writing. Simultaneous edits can still race.

The editor has English and Russian controls and a picker for 34 languages. Sample labels cover Russian, German, French and Spanish. Clear a translation to remove it. Bulwark tries the exact locale, then its base language, then the original name. System roles and sibling name collisions retain the standard labels.

## Configuration and privacy

The only permission is `admin:config`, used to read and save the shared dictionary. The plugin does not access messages or contact external services. **Use only public folder names and translations** because the dictionary is available to users of this instance.

Edit either the panel or the built-in `mailboxDisplayNamesV1` JSON field at a time. Here is a small example.

```json
{
  "ru": { "Bills": "Счета", "Receipts": "Чеки" },
  "de": { "Bills": "Rechnungen" },
  "it": { "Bills": "Fatture" }
}
```

Use `{}` to clear the dictionary or paste [the defaults](labels.json) to restore it. Limits are 256 translations in total, 16,384 UTF-16 code units for the JSON and 128 per name or label. Avoid surrounding whitespace, slashes, backslashes, control and formatting characters.

## Build and test

Use Node.js 24 and npm from the repository root.

```sh
npm ci --ignore-scripts
npm run build
npm test
```

The build writes the unpacked plugin to `dist/` and the installer and SHA-256 checksum to `artifacts/`. Tests run against the dictionary and the packaged JavaScript with a simulated host. CI builds twice and verifies that the hashes match. See the [changelog](CHANGELOG.md) for compatibility notes.
