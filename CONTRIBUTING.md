# Multi-Developer Collaboration Guide — Island Fresh (CIT3021)

Welcome teammates (**Marlon Cockett, Keno Williams, Paris Scott, Nazir McDonald, Dominic Lawrence**)! This repository contains the full prototype, slide deck, and documentation for our **Island Fresh Grocery & Variety Store** Business Modernisation Symposium submission.

---

## 1. Zero-Setup Local Development

Requires **Node.js 20+** (no `npm install` needed — zero external dependencies).

```bash
git clone https://github.com/starvedsins/island-fresh-modernization.git
cd island-fresh-modernization
node server.mjs
```

Open **http://localhost:3000/hub/** in your browser.

---

## 2. How the Codebase Is Organized (To Avoid Merge Conflicts)

Each surface lives in its own folder so multiple group members can edit in parallel without stepping on each other:

| Area | Files | Safe to Edit Independently |
|---|---|---|
| **Public Website & AI Chatbot** | `public/index.html`, `public/website.css`, `public/website.js` | Copy, FAQ, styling, chatbot UI |
| **Store Operations App (POS / Inventory / MIS / AI)** | `public/app/index.html`, `public/app/app-custom.css`, `public/app/app.js` | POS UI, tables, analytics charts, forecast views |
| **WhatsApp Business Sandbox** | `public/whatsapp/*` | Customer simulator & staff pickup handoff |
| **Symposium Presentation Deck** | `public/slides/index.html` | Slide copy, timings, presenter cues |
| **Backend API & Seeded Jamaica Dataset** | `server.mjs`, `data/seed-generator.mjs` | Run `node data/seed-generator.mjs` after changing products/suppliers |
| **Symposium Documentation Pack** | `docs/01-*.md` through `docs/06-*.md` | Report sections, prompt log, demo narration |

> **Tip on `data/store-db.json`:** Clicking buttons while testing locally mutates `data/store-db.json`. Before committing your branch, run `node data/seed-generator.mjs` so `store-db.json` stays at the clean deterministic baseline and doesn't create noisy diffs!

---

## 3. Recommended Branch & Pull Request Workflow

1. **Pull latest `main` and create a feature branch:**
   ```bash
   git checkout main
   git pull origin main
   git checkout -b feat/your-name-change
   ```
2. **Reset seed data & run the 10-suite acceptance check before pushing:**
   ```bash
   # Terminal 1: keep `node server.mjs` running
   # Terminal 2:
   node scripts/verify-all.mjs
   ```
3. **Push and open a Pull Request:**
   ```bash
   git add -A
   git commit -m "Describe your update"
   git push -u origin feat/your-name-change
   ```
   Push your branch and open a Pull Request on GitHub. Whenever changes are merged into `main`, any collaborator can publish the updated live demo to GitHub Pages with:
   ```bash
   node scripts/deploy-pages.mjs
   ```

---

## 4. Inviting Teammates as Write Collaborators

Repo owner (`@starvedsins`) can add teammates under **Settings → Collaborators → Add people** (or via CLI: `gh api repos/starvedsins/island-fresh-modernization/collaborators/<github-username> -X PUT`).
