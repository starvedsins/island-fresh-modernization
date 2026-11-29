# 04 · Business Value, KPI Measurement, Affordability & Phased Roadmap
**Project:** Island Fresh Grocery & Variety Store — Business Modernisation Symposium (CIT3021)  
**Important Disclosure:** All baseline metrics, target KPIs, setup budgets, operating costs, payback periods, and ROI figures below are **project assumptions and planning targets** from the CIT3021 Modernisation Study. They are **not** claimed as measured post-deployment outcomes validated by this prototype.

---

## 1. Baseline-to-Target KPI Comparison & Measurement Methodology

| Operational KPI | Assumed Project Baseline | Proposed Modernisation Target | Operational Driver in Prototype | Exact Measurement Method in Production |
|---|---|---|---|---|
| **Inventory record accuracy** | `50–60%` (visual checks & paper notes) | **`90%+`** (monthly cycle counts) | Automatic POS stock deduction + logged receiving + variance-coded cycle counts | `1 − (Sum of |Actual − Expected| ÷ Sum of Expected)` across monthly stratified SKU cycle counts (`/app/#stock-control`). |
| **Priority staple stockouts** | `8–12 incidents / week` | **`Under 3 incidents / week`** | Configurable `minStock` alerts + Staple Threshold Clock + 6-day advisory forecast | Weekly count of Class A staples hitting `qtyOnHand <= 0` during open hours (`07:00–20:00` in `/app/#overview`). |
| **Average checkout time** | `3–4 minutes / customer` | **`Under 60 seconds / customer`** | Barcode/SKU scan, automatic JMD price lookup, change calculator, and pre-packed WhatsApp bags | Median elapsed time from first barcode scan to receipt print in POS transaction logs (`/app/#pos`). |
| **Daily sales reconciliation** | `90–120 minutes / evening` | **`10–15 minutes / evening`** | Automated End-of-Day Sales, Cash vs Digital Tender & Exception Digest | Staff closeout timer comparing physical cash drawer count against the generated Daily Digest (`/app/#forecasting`). |
| **Avoidable food spoilage** | `4–6% of perishable sales` | **`Under 2.0%`** | Batch expiry tracking (`<= 14d` watchlist), FEFO rotation logs, and Manager-approved 20% quick-sale markdowns | Monthly cost/retail value of `EXP-` spoilage write-off movements divided by total perishable category revenue (`/app/#analytics`). |

---

## 2. Strategic Business Dimensions Addressed

1. **Productivity & Process Redesign (BPR):** Replaces duplicate handwritten sales books and manual stock sheets with a single point of capture at checkout and receiving.
2. **Customer Service & Convenience:** Commuters and local cookshops can check live JMD prices and reserve packed pickup bags via the Website or WhatsApp workflow without waiting in peak Friday/Saturday till queues.
3. **Working Capital & Cost Control:** ABC Pareto analysis and slow-mover reporting expose cash tied up in low-turn items (e.g., `J$74,400+` retail sitting in 3 slow movers) so the owner can redirect cash into fast-moving Jamaican staples.
4. **Operational Resilience:** Local browser offline queueing allows cashiers to keep serving customers during broadband/power flickers (paired with a counter UPS and LTE backup SIM).
5. **Sustainability:** Active 14-day perishable expiry alerts and timely 20% quick-sale markdowns directly reduce avoidable food waste across bread, dairy, produce, and chilled meats.

---

## 3. Financial Estimates & Phased Affordability Plan (Indicative Project Assumptions)

### Indicative Cost Structure (JMD)
* **Estimated Initial Setup (`J$1,150,000` one-time project assumption):**
  - Counter POS all-in-one touchscreen / business PC, 2D USB barcode scanner, 80mm thermal receipt printer, cash drawer, and 1500VA UPS battery backup (`~J$480,000`)
  - Back-office/stock clerk tablet for receiving & cycle counts + Dual-WAN LTE failover router (`~J$190,000`)
  - Initial cloud/local software setup, barcode shelf-edge labelling for ~800–1,200 real-store SKUs, opening stock count, and staff training (`~J$360,000`)
  - Contingency reserve (`~J$120,000`)
* **Estimated Annual Operating Cost (`J$500,000 / year` project assumption):**
  - Business broadband + mobile LTE failover data plan (`~J$180,000 / yr`)
  - Lightweight cloud hosting / POS SaaS & WhatsApp Business messaging tier (`~J$170,000 / yr`)
  - Thermal receipt rolls, barcode labels, minor hardware maintenance & refresher training (`~J$150,000 / yr`)
* **Project Financial Projection Disclosure:**
  - Based on assumed annual savings in perishable spoilage reduction, shrinkage control, administrative reconciliation hours, and recovered margin on prevented staple stockouts, the CIT3021 modernisation report projects an **indicative 15.5-month payback period** and **114% three-year ROI**. These figures depend on disciplined staff adoption, clean receiving records, and stable local utility/supplier conditions.

### Phased 18-Month Implementation Roadmap
* **Short-Term · Phase 1 (Months 1–6 — Core Transaction & Stock Control):**
  1. Install counter POS hardware, barcode scanner, receipt printer, and UPS backup.
  2. Digitize master SKU catalogue (barcodes, JMD prices, unit costs, supplier links) and label non-barcoded bulk staples (flour, rice, yam, callaloo).
  3. Go live with POS checkout deduction, digital PO receiving, priority staple `minStock` alerts, and monthly cycle counts.
* **Long-Term · Phase 2 (Months 7–18 — Customer Channels & Advisory AI):**
  1. Launch promotional store catalogue website, grounded customer FAQ/stock chatbot, and structured WhatsApp pickup pre-order workflow.
  2. Roll out Debit Card / Lynk reconciliation and mobile Owner MIS dashboard.
  3. Activate historical demand forecasting and market-basket merchandising once 6+ months of clean store POS history have accumulated.

---

## 4. Known Prototype Limitations & Production Setup Notes

1. **Local JSON Persistence:** The prototype persists state to `data/store-db.json` for zero-configuration academic evaluation; a multi-lane production deployment should migrate the same schema to PostgreSQL or SQLite-WAL with automated daily encrypted cloud backups.
2. **Simulated External Gateways:** WhatsApp Business messaging (`/whatsapp/`), Debit Card POS terminals, and Lynk Mobile Wallet tenders are clearly labelled interactive simulations — live Meta Cloud API webhooks and bank merchant terminals require commercial business registration and provider onboarding.
3. **Physical vs System Stock Lag:** Online/chatbot stock lookups reflect posted POS sales, not items currently in a walk-in shopper’s hand basket; our pre-order workflow therefore requires counter staff verification before customer pickup confirmation.
4. **Forecast Sample Horizon:** The prototype’s advisory forecast runs on 24 seeded trading days; seasonal Jamaican peaks (Easter bun/cheese, Independence, Back-to-School, Christmas ham/sorrel, hurricane preparation) require at least 12 months of live POS history plus human owner judgment.
