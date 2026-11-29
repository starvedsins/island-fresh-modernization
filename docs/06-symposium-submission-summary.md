# 06 · Symposium Presentation Description, Links & Setup Instructions
**Event:** AI in Business Symposium 2026–2027 (Section 10 Group Deliverables)  
**Module:** CIT3021 — Foundations of Information Systems / Business Modernisation Project

---

## 1. Symposium-Ready Presentation Description

* **Presentation Title:** *From Calculator Till to Connected Counter: Affordable AI-Enabled POS, Inventory & Pre-Order Modernisation for Island Fresh Grocery & Variety Store*
* **Business Sector:** Neighbourhood Retail — Grocery & Variety Store (Small & Medium Enterprise, Jamaica)
* **Participating Group Members:**
  - Marlon Cockett
  - Keno Williams
  - Paris Scott
  - Nazir McDonald
  - Dominic Lawrence
* **Assumed Business Challenge:** Island Fresh Grocery & Variety Store (a hypothetical 1,800 sq. ft., 10-employee store at 42 Burke Road, Spanish Town, St. Catherine) relies on unlinked till/calculator sales, visual shelf checks, manual phone reordering, and unstructured WhatsApp enquiries — resulting in assumed 50–60% stock record accuracy, 8–12 weekly staple stockouts, 4–6% perishable waste, and 90–120 minute nightly cash reconciliations.
* **Solution Overview:** A modular, lightweight digital modernisation suite built on one shared product, inventory, and transaction ledger — deliberately scoped without complex ERP, heavy CRM, or full online card e-commerce. Every POS checkout deducts stock automatically, flags low-stock staples and near-expiry perishables, drafts owner-approved supplier purchase orders, powers live stock lookups on a mobile-first store website and grounded AI chatbot, coordinates opt-in WhatsApp pickup pre-orders, and feeds an MIS analytics dashboard plus advisory 6-day AI demand forecasting.
* **Symposium Technologies Demonstrated:**
  1. **Application Development (Core Operations App):** Role-based POS checkout, JMD receipts, stock movements, full/partial PO receiving, cycle-count variance, expiry management, and offline outage queue synchronization (`/app/`).
  2. **Website Development:** Responsive mobile-first promotional & live-stock catalogue website with Burke Road pickup slip and perforated pre-order coupon (`/`).
  3. **AI-Powered Chatbot:** Grounded customer assistant answering hours, policies, and live JMD demo availability with explicit uncertainty fallback and human staff escalation (`/#assistant`).
  4. **WhatsApp & AI Integration:** Clearly labelled interactive WhatsApp Business sandbox + live counter staff handoff queue referencing POS stock (`/whatsapp/` & `/app/#whatsapp-queue`).
  5. **Data Analytics (MIS):** Multi-timeframe management dashboard (`Today`, `7d`, `14d`, `28d`), realized margins (Manager-only), top/slow movers, category breakdown, cycle-count accuracy %, actionable insights, and CSV/print export (`/app/#analytics`).
  6. **Additional AI Technology (DSS & Automation):** Advisory 6-day weighted demand forecasting with Fri/Sat seasonality, ABC Pareto classification, market-basket co-occurrence pairs, owner-gated Draft PO creation, and automated daily closeout digest (`/app/#forecasting`).

---

## 2. Prototype Links & Demo Role Credentials

Once the local server is started (`node server.mjs`), open any link below in your browser:

| Surface / Deliverable | Local URL | Notes & Demo Credentials |
|---|---|---|
| **Public GitHub Repository** | `https://github.com/starvedsins/island-fresh-modernization` | Open-source repo for multi-developer collaboration |
| **Live Hosted Launchpad Hub** | `https://starvedsins.github.io/island-fresh-modernization/hub/` | Live on GitHub Pages — shareable directly with colleagues & judges |
| **Evaluator Launchpad Hub (Local)** | `http://localhost:3000/hub/` | One-click access to all 6 technologies, role presets, and docs |
| **Promotional & Catalogue Website** | `http://localhost:3000/` | Live 10-aisle stock badges, pickup slip, FAQ, pre-order coupon |
| **Grounded AI Customer Chatbot** | `http://localhost:3000/#assistant` | Includes 5 1-click symposium test chips + staff escalation |
| **Store Operations App (POS & Inventory)** | `http://localhost:3000/app/` | Switch roles anytime in top-left dropdown: **Marcia Campbell (Owner/Manager)**, **Keisha Brown (Cashier)**, **Andre Daley (Stock Clerk)** |
| **WhatsApp Business Sandbox** | `http://localhost:3000/whatsapp/` | Simulated customer chat + live counter staff handoff inspector |
| **MIS Analytics Dashboard** | `http://localhost:3000/app/#analytics` | Manager-only view; timeframe/category filters + CSV export |
| **AI Demand Forecasting & ABC** | `http://localhost:3000/app/#forecasting` | Advisory 6-day forecast, ABC, Market-Basket & Daily Digest |
| **Symposium Slide Deck** | `http://localhost:3000/slides/` | 7-slide HTML presentation aligned to Section 10 video plan |
| **Prerecorded Demo Video Link** | `[Insert Group Screen-Recording / Drive / YouTube Unlisted URL Before Submission]` | Record using `docs/02-test-cases-and-demo-script.md` sequence |

---

## 3. Setup, Reset & Verification Instructions

### Prerequisites
* **Node.js v20+** (tested on Node v26.12.1; uses zero external `npm` packages — runs out of the box!).

### Quick Start
```bash
cd "island-fresh"
node server.mjs
```
Then open **http://localhost:3000/hub/** in Chrome, Edge, or Safari.

### Resetting Seeded Demo Data Before Recording
Click **Reset Seeded Demo Data** at the bottom of the `/app/` sidebar (or run `node data/seed-generator.mjs`) to restore the exact 28-day synthetic Jamaica dataset (`43` products, `12` suppliers, `279` transactions, `5` POs).

### Running Automated Acceptance Tests
```bash
node scripts/verify-all.mjs
```
Verifies all 10 functional, mathematical, RBAC, privacy, chatbot fallback, offline sync, and forecasting checks against `http://localhost:3000` and resets the database cleanly upon completion.
