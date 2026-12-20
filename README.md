# GLS Moodle Clean

A clean, minimal **Notion / Apple-inspired light-mode redesign** Chrome Extension (Manifest V3) built specifically for `https://btech.glsmoodle.in`.

## Features

- **Clean Minimal Light Aesthetic** — warm off-white canvas (`#F7F7F5`), translucent glass top bar, soft rounded white cards, crisp system typography, and calm cobalt accents.
- **Smart Deadline Countdowns & Div A/B Filtering** — color-coded due-time pills (`Overdue`, `Due in 4h`, `Due in 2d`, etc.) that refresh live, plus an `All | Div A | Div B` segmented filter across the Timeline and Upcoming Events.
- **Editorial Course Cards & Collapsible Sidebar** — replaces stock geometric Moodle banners with soft pastel subject covers, crisp icons, readable 2-line course titles, color-coded sidebar dots, and a one-click slim rail collapse button.
- **One-Click Filename Helper** — builds and copies `Division_Sr. No._Full name` right from the extension popup, Timeline chips, or an inline callout card on assignment pages (supports `_`, `-`, space, and optional `.pdf`). Auto-suggests your name from your Moodle profile.
- **Cleaner Course Documents Layout** — airy section cards, color-coded resource badges (`PDF`, `PPT`, `DOC`, `XLS`, `ZIP`, `ASSIGN`, `QUIZ`, `FORUM`, `LINK`, `FOLDER`, `PAGE`), and a live filter/search bar at the top of every course page.
- **Instant On/Off Toggle** — toggle the redesign off anytime from the popup to immediately restore the original Moodle interface. Everything is stored locally in `chrome.storage.local` with zero external requests or tracking.

## Install in Chrome (30 seconds)

1. Open Chrome and navigate to `chrome://extensions/`.
2. Enable **Developer mode** (toggle in the top-right corner).
3. Click **Load unpacked**.
4. Select this folder: `/Users/manangevaria/codes/moodle`.
5. Pin **GLS Moodle Clean** from the extensions puzzle icon, then visit [btech.glsmoodle.in](https://btech.glsmoodle.in/my/).

## Structure

```
moodle/
├── manifest.json             # Manifest V3 config scoped to btech.glsmoodle.in
├── icons/                    # Generated 16, 48, 128 px PNG icons
├── styles/moodle-clean.css   # Complete clean light-mode design system
├── scripts/early-boot.js     # Prevents flash of unstyled content on load
├── scripts/content.js        # Modular DOM enhancements & live sync
├── popup/                    # Extension toolbar popup (HTML, CSS, JS)
└── tools/generate_icons.py   # Reproducible Pillow icon generator
```
