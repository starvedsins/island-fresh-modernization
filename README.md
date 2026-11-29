# Island Fresh Grocery & Variety Store — Business Modernisation Prototype
**CIT3021 / AI in Business Symposium Consolidated Solution**

> **Academic & Synthetic Data Disclosure:** Island Fresh Grocery & Variety Store (`42 Burke Road, Spanish Town, St. Catherine, Jamaica`) is a hypothetical neighbourhood grocery defined in the project brief. All 43 products, 12 suppliers, 279 historical sales, customer records, forecasts, and financial payback targets (`J$1,150,000` setup, `J$500,000/yr` operating cost, `15.5-month` payback, `114%` 3-yr ROI) are **synthetic demo data and project assumptions**, never claimed as real company results or live third-party API deployments.

## Live Shareable Demo Links (No Install Needed for Colleagues!)

* **Evaluator Launchpad Hub:** https://starvedsins.github.io/island-fresh-modernization/hub/
* **Promotional & Catalogue Website + AI Chatbot:** https://starvedsins.github.io/island-fresh-modernization/
* **Store Operations App (POS, Inventory, MIS, AI Forecast):** https://starvedsins.github.io/island-fresh-modernization/app/
* **WhatsApp Business Pre-Order Sandbox:** https://starvedsins.github.io/island-fresh-modernization/whatsapp/
* **Symposium Presentation Slide Deck:** https://starvedsins.github.io/island-fresh-modernization/slides/
* **Multi-Developer Collaboration Guide:** [CONTRIBUTING.md](CONTRIBUTING.md)

## Quick Start (Local Full-Stack Node Server — Zero `npm install` Required)

Requires **Node.js 20+**. From this folder (`island-fresh`), run:

```bash
node server.mjs
```

Open **http://localhost:3000/hub/** to access all six integrated symposium technologies:

1. **Promotional & Live-Stock Website:** `http://localhost:3000/`
2. **AI-Powered Customer Chatbot:** `http://localhost:3000/#assistant`
3. **Store Operations App (POS, Inventory, Receiving, Cycle Count, Expiry):** `http://localhost:3000/app/`
   - Switch between **Marcia Campbell (Owner/Manager)**, **Keisha Brown (Cashier)**, and **Andre Daley (Stock Clerk)** in the top-left RBAC selector.
4. **Simulated WhatsApp Business Pre-Order Sandbox:** `http://localhost:3000/whatsapp/`
5. **MIS Management Analytics Dashboard:** `http://localhost:3000/app/#analytics`
6. **Advisory AI Demand Forecasting, ABC, Market-Basket & Daily Digest:** `http://localhost:3000/app/#forecasting`
7. **Symposium Presentation Slide Deck:** `http://localhost:3000/slides/`

## Verify All Acceptance Criteria End-to-End

With `node server.mjs` running, execute:

```bash
node scripts/verify-all.mjs
```

## Documentation & Evidence Suite (`docs/`)

* [01 · Architecture, Data Schema & Real-vs-Simulated Matrix](docs/01-architecture-and-schema.md)
* [02 · End-to-End Test Cases, Prerecorded Video Script & Validation Checklist](docs/02-test-cases-and-demo-script.md)
* [03 · Non-Technical Staff Quick-Start & Owner/Manager Guide](docs/03-staff-and-manager-guides.md)
* [04 · Business Value, KPI Measurement, Affordability & 18-Month Roadmap](docs/04-business-value-and-feasibility.md)
* [05 · Prompt Engineering & AI Usage Evidence Log](docs/05-prompt-engineering-log.md)
* [06 · Symposium Section 10 Presentation Description & Submission Summary](docs/06-symposium-submission-summary.md)
