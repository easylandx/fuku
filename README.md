# Fuku

Local-first capture PWA: notes, links, self-emails, files and folders. Vanilla JS, no build step, no external scripts (works offline after first load). English and Spanish, light and dark.

## Deploy (GitHub Pages)
Put `index.html`, `manifest.json`, `sw.js`, `icon.svg`, `icon-192.png`, `icon-512.png` in a `fuku/` folder of your Pages repo (served at `/fuku/`). All paths are relative, so any folder name works.

## Worker (Cloudflare)
Paste `worker/worker.js` over your existing worker (or `cd worker && wrangler deploy`).
- Secret `POLLINATIONS_KEY` (already set): Ask Fuku and AI ideas, via `/chat`.
- Optional text var `POLLINATIONS_MODEL` (default `openai/gpt-5.4-nano`).
- Link titles work with no extra setup (`/preview`).
- Backups (`/backup`): create a KV namespace, bind it as `BACKUP`, add secret `TOKEN`. Then enter the worker URL and token in Fuku Settings and use Push / Restore (24 MB limit).
- Every route only answers requests from `https://easylandx.github.io` (change with `ALLOW_ORIGIN`).

## Data
IndexedDB holds items and file bytes. Folders you add or drop keep their relative path and become a collection. Export writes `fuku.json`, readable `notes/*.md`, `links.md` and `files/`. Import merges, and also reads backups from the previous Fuku version. Settings has a button to import the previous version's data from this browser.

## Password lock (off by default)
PBKDF2-SHA256 (310k iterations) and AES-GCM encrypt item text and file bytes on this device. Auto-locks when the tab is hidden and after the idle time you set. It stops casual viewing and copied databases only: anyone controlling your browser or page code can bypass it. Exported ZIPs are not encrypted.

## Privacy
Ask Fuku sends the text of your notes to your worker. AI ideas send only titles, tags and domains.

## Share into Fuku (Android Chrome and desktop Chrome/Edge, installed PWA)
`manifest.json` declares a share target, so Fuku appears in the system Share menu for links, text, images and files. After updating, remove and reinstall the PWA once so the browser registers it. iOS Safari does not support share targets.

## Select, trash and AI tags
Select (top bar) lets you tag, move, pin, archive or delete many items at once. Deleted items go to the Trash for 30 days (restore, or delete forever). With a worker URL set and the password lock off, new notes and links get AI tag suggestions you can accept with one tap (Settings can turn this off).
