# 02 · End-to-End Test Cases, Prerecorded Demo Script & Acceptance Checklist
**Project:** Island Fresh Grocery & Variety Store — Business Modernisation Symposium (CIT3021)

---

## 1. Automated & Manual Test Cases (With Expected Outcomes)

Run the automated verification suite anytime with:
```bash
node scripts/verify-all.mjs
```

| Test ID | Feature Tested | Step-by-Step Action | Expected Outcome |
|---|---|---|---|
| **TC-01** | Normal POS Sale & Stock Deduction | Open `/app/#pos` as **Cashier (`Keisha Brown`)**. Add `2× Wata (600ml)` (`J$130`) and `1× Grace Corned Beef` (`J$690`). Tender `J$1,000` Cash and click **Complete Sale**. | Receipt generated for `J$950` (`J$50` change due). `Wata` drops `58 → 56`, `Corned Beef` drops `31 → 30`, and `SALE` movements are appended to the audit trail. |
| **TC-02** | Low-Stock Trigger & Draft PO Suggestion | In `/app/#pos`, click **Test Case: Trigger Rice Low-Stock** (`3 lb Parboiled White Rice` @ `J$145` + `2× Wata` @ `J$130` = `J$695`) and complete sale. | `Parboiled White Rice` drops `42 → 39 lb` (crossing `40 lb` minimum). Toast alerts low stock and creates a **Draft PO** (`status: draft`) for Derrimon Bulk Staples — pending Owner review. |
| **TC-03** | RBAC Cost Redaction & Negative-Stock Guard | Remain as **Cashier**. Open `/app/#inventory` and inspect columns; then in `/app/#pos` try selling `10× National Hardough Bread` (only `6` on hand). | `Unit Cost` and `Margin` columns are absent for Cashier. Checkout button disables with **Negative Stock Blocked** banner; switching to **Manager** reveals override checkbox with mandatory reason. |
| **TC-04** | Owner PO Approval & Full Delivery Receiving | Switch role to **Manager (`Marcia Campbell`)** in `/app/#purchasing`. Click **Approve PO** on `PO-2026-085` (GraceKennedy). Then click **Receive Stock** on `PO-2026-084` (National Bakery: `30` Bread, `24` Crackers) and post. | `PO-2026-085` moves `draft → approved`. Posting `PO-2026-084` sets status `received`, increases `Hardough Bread` `6 → 36` loaves, and logs `RECEIVING` movements. |
| **TC-05** | Partial Delivery & Discrepancy Note | Switch role to **Stock Clerk (`Andre Daley`)** in `/app/#purchasing`. Click **Receive Stock** on `PO-2026-083` (Seprod), enter `10` of remaining `18` Serge Milk cartons + discrepancy note, and submit. | `Serge UHT Milk` increases `13 → 23` cartons; `PO-2026-083` stays `partially_received` (`28/36` received) with discrepancy note preserved. |
| **TC-06** | Expiry Watch & Manager-Gated Markdown | Open `/app/#stock-control`. Inspect `Tru-Juice 1L` (`2d`), `Callaloo` (`2d`), and `Chicken Frankfurters` (`4d`). Click `Log FEFO` as Clerk, then switch to **Manager** and click `−20% Sale` on `Chicken Frankfurters`. | FEFO timestamp logs for Clerk; Manager approval marks down `Chicken Frankfurters` `J$460 → J$368` (`20%` quick-sale discount). |
| **TC-07** | Cycle Count & Variance Reconciliation | In `/app/#stock-control`, select `Refined Yellow Cornmeal` (Expected `29`), enter Actual `27`, enter reason `"2 torn bags found during count"`, and submit. | Variance `−2` logged (`CC-106`), `qtyOnHand` reconciled to `27`, `CYCLE_COUNT` movement recorded, and accuracy % updated. |
| **TC-08** | Offline Outage Queue & Later Sync | Click **Online** in the `/app/` top bar to enable **Offline Queue Active**. Complete a POS cash sale. Click **Sync Queue (1)**. | Sale issues an `OFFLINE-` receipt stored in `localStorage`; clicking **Sync Queue** posts to `/api/sales/sync`, marks receipt `Synced`, and reconciles central stock. |
| **TC-09** | Website, Grounded Chatbot & Fallback | Open `/` and click **Ask AI Assistant**. Click all 5 test chips (`Hours`, `Check Stock`, `How to Pre-Order`, `Credit / Delivery`, `Out-of-Scope Fallback`), then submit staff handoff. | Bot answers hours/policy accurately, reads live JMD stock for Ackee/Flour/Milk, refuses credit/delivery, refuses to guess on car batteries/painkillers, and logs `ESC-302` in `/app/#whatsapp-queue`. |
| **TC-10** | WhatsApp Sandbox → POS Fulfilment | Open `/whatsapp/`, submit a pre-order slip (`Shanice Walters`, opt-in ticked), click **Confirm Stock & Notify Customer** on the right pane, then load into `/app/#pos`. | Order `WA-1043` logs with live shelf-stock check; staff confirmation bubble appears in customer thread; **Load into POS** populates basket and marks order `Completed at POS` upon payment. |

---

## 2. Timed Prerecorded Symposium Demonstration Script (8–9 Minutes)

### Segment 1 · Opening (0:00 – 0:30)
* **Screen:** `/slides/` Slide 1 → quick pan of `/` Website Hero (`ISLAND FRESH · BURKE ROAD`).
* **Narration:** *"Good day judges, guests, and business owners. We present our digital modernisation prototype for Island Fresh Grocery & Variety Store — an assumed 1,800-square-foot family-owned neighbourhood grocery on Burke Road in Spanish Town, St. Catherine, employing ten staff six days a week. Every dataset and target we show today is clearly labelled as synthetic demo data and project assumptions."*

### Segment 2 · Operational Challenge & Objective (0:30 – 1:25)
* **Screen:** `/slides/` Slide 2.
* **Narration:** *"Today, Island Fresh’s counter runs on a manual till, calculator, and paper notes. Sales never deduct stock automatically, leaving inventory accuracy around an assumed 50 to 60 percent, causing 8 to 12 weekly stockouts on staples like flour, rice, bread, and milk, 4 to 6 percent perishable spoilage, and up to two hours every night reconciling cash. Our objective is Business Process Redesign (BPR) using an affordable, 'lite' integrated stack rather than an expensive enterprise ERP or full online card storefront."*

### Segment 3 · Connected Technology Stack & MIS Concepts (1:25 – 2:05)
* **Screen:** `/slides/` Slide 3 → `/hub/` Launchpad.
* **Narration:** *"All six symposium technologies share one live database. At the Transaction Processing System (TPS) layer, POS sales, deliveries, and cycle counts update stock immediately. Customer channels — our mobile-first promotional website, grounded AI assistant, and simulated WhatsApp pre-order workflow — read that exact inventory. Above them sit our Management Information System (MIS) dashboard and our Decision Support System (DSS) for advisory AI demand forecasting."*

### Segment 4 · Live Store Operations Walkthrough (2:05 – 5:20)
* **Screen:** `/app/#pos` (as Cashier Keisha Brown) → `/app/#inventory` → `/app/#purchasing` (switch to Manager Marcia Campbell, then Clerk Andre Daley) → `/app/#stock-control`.
* **Actions & Narration:**
  1. Show Cashier role in `/app/#inventory`: point out supplier costs and margins are completely hidden.
  2. In `/app/#pos`, click **Test Case: Trigger Rice Low-Stock** (`3 lb Parboiled Rice` + `2 Wata = J$695`), complete cash sale, show JMD receipt, and point to the Low-Stock Toast (`Rice 42 → 39 lb <= 40 min`) and auto-drafted PO.
  3. Toggle **Offline Queue Active** briefly to demonstrate outage resilience during broadband drops, queue one snack sale, and click **Sync Queue**.
  4. Switch role to **Owner/Manager (`Marcia Campbell`)** in `/app/#purchasing`: point out unit costs are now visible; click **Approve PO** on pending `PO-2026-085` (emphasizing zero autonomous purchasing).
  5. Click **Receive Stock** on `PO-2026-084` (National Bakery van) and post delivery — show `Hardough Bread` jumping from `6` to `36` loaves.
  6. Open `/app/#stock-control`: show `Expiry Watchlist` (`Callaloo`, `Tru-Juice`, `Chicken Frankfurters` with 20% manager-approved quick-sale markdown) and submit a physical `Cycle Count` with variance reason.

### Segment 5 · Customer-Facing Website, AI Chatbot & WhatsApp Flow (5:20 – 6:55)
* **Screen:** `/` (Desktop + narrow mobile resize) → AI Assistant Drawer → `/whatsapp/` Split Sandbox → `/app/#whatsapp-queue`.
* **Actions & Narration:**
  1. Scroll `/` (`AISLES` live stock badges, clip 2 items onto the `Burke Rd Pickup Slip`).
  2. Open **AI Store Assistant**: click `Check Stock & JMD Price` (shows live stock with in-store caveat) and `Out-of-Scope Fallback` (refuses to guess on car batteries/painkillers and logs staff escalation).
  3. Click **Open in WhatsApp Sandbox** (`/whatsapp/`): clearly note it is a simulated sandbox, submit the pre-order with opt-in phone consent (`WA-1043`), click **Confirm Stock & Notify Customer** on the staff side, and show **Load into POS** in `/app/#whatsapp-queue`.

### Segment 6 · MIS Analytics & Responsible AI Forecasting (6:55 – 8:10)
* **Screen:** `/app/#overview` (Staple Threshold Clock) → `/app/#analytics` → `/app/#forecasting`.
* **Actions & Narration:**
  1. In `/app/#analytics`, switch timeframe filter (`28 days` → `7 days`), explain two concrete decisions: (a) pausing reorders on 3 Class C slow movers tying up shelf cash (`Pine Disinfectant 3.8L`, `Herbal Gift Tin`, `Imported Olive Oil`), and (b) prioritising Friday/Saturday staple cover.
  2. In `/app/#forecasting`, select `Counter Baking Flour`, point to the solid 12-day actuals vs dashed 6-day advisory forecast, explain inputs (weighted moving average + Fri/Sat Spanish Town payday bump) and limitations (24-day synthetic sample cannot predict holidays or storms), show **ABC** + **Market-Basket pairs** (`Ackee + Saltfish`, `Bread + Serge Milk`), click **Create Draft PO**, and open the **Automated Daily Summary**.

### Segment 7 · Business Value, Affordability & Closing (8:10 – 9:00)
* **Screen:** `/slides/` Slides 6 & 7.
* **Narration:** *"Summarize baseline-to-target KPI goals (inventory accuracy 50–60% → 90%+, weekly staple stockouts 8–12 → under 3, reconciliation 90–120 min → 10–15 min) and disclose the project’s indicative financial assumptions (J$1.15M setup, J$500k/yr operating cost, estimated 15.5-month payback and 114% 3-year ROI — presented strictly as planning estimates, rolled out across Months 1–6 and Months 7–18). Thank the panel and invite questions."*

---

## 3. Completed Validation & Acceptance Checklist (Section 9)

- [x] Core prototype is usable end-to-end; key actions are live working workflows, not screenshots.
- [x] Product search (name, SKU, barcode, category) and checkout JMD totals are mathematically verified.
- [x] Completing a sale reduces `qtyOnHand` and creates a reconciled transaction, `SALE` movement, and printable receipt.
- [x] Receiving stock (full or partial) increases `qtyOnHand` and records `RECEIVING` movements and discrepancy notes.
- [x] Low-stock threshold (`qtyOnHand <= minStock`) triggers an alert and creates a pending Draft PO suggestion.
- [x] POs remain `draft` pending Owner/Manager approval (`HTTP 403` for Cashier); no automatic supplier purchase is claimed.
- [x] Expiry watchlist (`<= 14 days`) and cycle-count variance reconciliation are demonstrable with seeded and live records.
- [x] MIS Dashboard metrics tie directly to the 279 seeded + live transactions; timeframe/category filters and CSV export work.
- [x] Forecasting is labelled advisory, plots dashed projections, states its 24-day basis/limitations, and does not promise accuracy.
- [x] Chatbot answers strictly from store profile and live demo stock, with explicit policy/uncertainty fallback and staff escalation.
- [x] Website is responsive (`1440px`, `768px`, `390px` verified) with a clear pickup pre-order path (not full e-commerce).
- [x] Privacy & RBAC: optional customer phone details require explicit opt-in consent; synthetic data only; costs/margins restricted to Manager.
- [x] Known limitations, offline queue behaviour, dependencies, and manual workarounds are documented.
