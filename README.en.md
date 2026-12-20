<div align="right">
<details>
<summary><b>Languages</b></summary>

- **English**
- [简体中文](README.md)

</details>
</div>

# Maobaoli · Cat Diary, Feline Wiki & Stray Cat Welfare

**Everyday life with a mischievous silver tabby — plus a handy cat-care handbook for first-time owners.**

Daily photos of Maobaoli, a 4-year-old silver tabby American Shorthair, alongside a feline wiki, new-owner tips, a common-ailments guide and notes on caring for stray cats. A static single page: no framework, no build step, bilingual (Chinese / English).

[![Live](https://img.shields.io/badge/Live-blackjaxx.github.io-D96C2C?style=flat)](https://blackjaxx.github.io/maobaoli/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Stars](https://img.shields.io/github/stars/blackjaxx/maobaoli?style=flat)](https://github.com/blackjaxx/maobaoli/stargazers)

![Homepage](screenshot.jpg)

<img src="screenshot-mobile.jpg" width="300" alt="Mobile view">

## Quick start

- **Online**: <https://blackjaxx.github.io/maobaoli/> (append `?lang=en` for English)
- **Local**: double-click `index.html`, or serve the folder:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Features

- **Chinese / English**: one-click 中文 / EN switch in the top-right corner; the English pack loads on demand. Share `?lang=en` to open the English page directly; your choice is remembered in the browser
- **My Cat**: profile table, short bio, hobby tags, selected moments and a **growth log** (dated weight entries with notes and a trend chart; stored only in your browser's `localStorage`, entries can be deleted)
- **Gallery**: 8 everyday photos with a lightbox — prev/next buttons, ←/→ keys, Esc or click-outside to close; each photo ships as two WebP sizes (480w / original) loaded responsively
- **Cat Wiki**: 21 fact cards (senses & body / nutrition & diet / behaviour & habits / fun facts), a cat body-language quick reference (8 common signals), a **cat body-language quiz** (6 random questions with a score), a cat age converter, a **cat care calendar** (enter a birthday to build a vaccine / deworming / neutering / check-up schedule and export it as `.ics`), a **dangerous foods quick check** (30 foods, searchable and filterable by never / caution / safe), 8 popular breeds (filter by trait), a **which-cat-suits-me quiz** (4 questions) and 6 major feline diseases
- **Stray Cats**: the problem and its causes, six things you can do, a five-step guide to helping a stray, a before-you-adopt checklist with a progress bar (plus a shareable readiness card), and a "Light a heart" support button
- **Stray Station** (standalone page [`stray.html`](stray.html)): a local-first toolbox for feeding and managing stray cats — feeding stations and cat profiles (photos compressed locally), daily check-ins and reminders, a rota with handover cards and read-only snapshot links, a TNR board (stage machine + timeline + neuter rate), health watch follow-ups, supply tracking (stock / daily use / restock reminders), a monthly report card, and JSON export & merge; all data stays in `localStorage`
- **Share cards**: quiz results and adoption readiness can be turned into a 1080×1350 image drawn entirely on Canvas (uses the system share sheet on mobile when available)
- **PWA**: ships a manifest and Service Worker — add it to your home screen and open the cached page offline
- **Cat Tips**: six lessons from a first-time cat owner
- **Health Guide**: 10 cards (9 common ailments + a home medicine kit), filterable by body area, each laid out as Spot it / At home / See a vet, plus a "go to the vet now" red-flag list
- **FAQ**: six common questions in an accordion
- **Visitor stats**: footer shows total visits and visitor devices (approximate; UV is de-duplicated per device via localStorage)

## Languages

Page copy uses the Chinese source text as the key; the English pack lives in `lang/en.js`, and any missing key falls back to Chinese. After editing Chinese copy, run the checker:

```bash
node tools/i18n-check.mjs                    # check coverage, placeholders and HTML tags
node tools/i18n-check.mjs --export keys.json # export keys that need translating
```

To add another language, add an entry to `LANGS` in `js/main.js`, create `lang/<code>.js` (same shape as `lang/en.js`) and run the checker again.

## Project layout

```
maobaoli/
├── index.html          # home page structure (home / my cat / gallery / wiki / stray cats / tips / health / faq / footer)
├── stray.html          # Stray Station: feeding & TNR management (standalone page)
├── css/style.css       # design tokens + home page styles
├── css/stray.css       # Stray Station styles
├── js/main.js          # home page photo data, language switching and interactions
├── js/stray.js         # Stray Station data layer, rendering, cards and backups
├── lang/en.js          # English pack (Chinese source text is the key; shared by both pages)
├── tools/i18n-check.mjs # dependency-free i18n checker (scans index.html and stray.html)
├── manifest.webmanifest / sw.js  # PWA: app manifest and offline cache
├── assets/
│   ├── favicon.svg     # paw-print favicon
│   ├── icon-192.png / icon-512.png  # PWA icons
│   ├── cat/            # 8 photos starring Maobaoli (JPG fallback)
│   └── cat/webp/       # the same 8 photos as WebP in two sizes: 480w + original width
├── .github/ISSUE_TEMPLATE/  # issue templates (content correction / feature request)
├── screenshot.jpg / screenshot-mobile.jpg / og.png
├── LICENSE
└── .nojekyll
```

## Common edits

### Photos
1. Drop new photos into `assets/cat/` (longest side ≤1600px recommended; on macOS use `sips -Z 1600 xxx.jpg`).
2. Edit the `PHOTOS` array at the top of `js/main.js`: add or remove entries, or change `cap` (caption) and `alt` (accessibility text). The gallery and the selected moments in "My Cat" update automatically; remember to add the matching English entries in `lang/en.js`.
3. The hero image and profile image are hard-wired to `photo-6-portrait.jpg` and `photo-8-lean.jpg` — replace those files (or the `<img src>` in `index.html`) to swap them.
4. When adding a photo, also drop two WebP versions into `assets/cat/webp/`: `<name>-480.webp` and `<name>-<original-width>.webp` (e.g. `photo-9-new-480.webp`, `photo-9-new-1199.webp`), and add the `webp` and `w` fields in `PHOTOS`; `<picture>` loads WebP first with the JPG as fallback.

### Profile / copy
- The profile table (name, sex, age, breed, origin, temperament), bio, tip cards, FAQ and footer copy all live in `index.html`. After editing Chinese copy, run `node tools/i18n-check.mjs` to see what the English pack is missing.

### Colours / fonts
- Design tokens live in the `:root` block at the top of `css/style.css` — change once, applied everywhere.
- The serif headings load Noto Serif SC from Google Fonts, falling back to system fonts offline.

## Counter service

Visits and support clicks are counted with the free public [Abacus](https://abacus.jasoncameron.dev/) service (no account needed):

- Namespace `maobaoli-v1`, keys: `support` (cheers) / `pageviews` (visits) / `visitors` (visitor devices)
- API: `/hit/{ns}/{key}` increments and returns the total; `/get/{ns}/{key}` reads it (a missing key returns `{"error":"Key not found"}`, treated as 0 in the front end)
- Key names must be 3–64 characters; there is no admin panel — to reset a count, change the key or namespace
- Only click and visit counts are stored; no personal information is involved

## Privacy

A static site: no backend, no build step, no data collection, no third-party analytics. There are only two kinds of external request: the Abacus counter (visits and cheers) and the same-site language pack `lang/en.js` loaded on demand when you switch language. Your language preference, growth log and everything in Stray Station live only in your own browser's `localStorage` (nothing is uploaded; export a backup from Stray Station → Data); the Service Worker caches same-origin static assets only, so the page opens offline.

## Feedback

Spotted a factual error, want to add a photo or detail, or have a feature idea? Open an issue:

- [Content correction](https://github.com/blackjaxx/maobaoli/issues/new?template=content-correction.md)
- [Feature request](https://github.com/blackjaxx/maobaoli/issues/new?template=feature-request.md)

## Notes

- This is a personal cat-sharing site: all photos are taken by the owner, and cat-care content is personal experience — not medical advice. For health concerns, consult a veterinarian.
- Contact details and social links are left as "TBD" placeholders; fill them in as you like.

## References

- Health fields in the profile (neutered / vaccinated / dewormed) and the "window screens required" adoption check follow open-source campus-cat and adoption projects on GitHub: [zhiiee/cats](https://github.com/zhiiee/cats), [rictt/cat-adoption](https://github.com/rictt/cat-adoption)
- Wiki facts draw on the Wikipedia entries for [Cat](https://en.wikipedia.org/wiki/Cat), [Cat food](https://en.wikipedia.org/wiki/Cat_food), [Taurine](https://en.wikipedia.org/wiki/Taurine) and [Feline infectious peritonitis](https://en.wikipedia.org/wiki/Feline_infectious_peritonitis)

## License

[MIT](LICENSE)
