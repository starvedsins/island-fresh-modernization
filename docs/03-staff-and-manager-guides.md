# 03 · Staff Quick-Start Guide & Owner/Manager Guide
**Store:** Island Fresh Grocery & Variety Store (42 Burke Road, Spanish Town — Prototype Training Aid)

---

## Part A · Non-Technical Staff Quick-Start Guide (Cashier & Stock Clerk)

### 1. Cashier Routine (`Keisha Brown` Role · `/app/#pos`)
1. **Check Active Role:** Ensure top-left role dropdown shows **Keisha Brown · Cashier**.
2. **Ring Up Customer Items:**
   - Click the search box (or press `/` on the keyboard) and scan the barcode or type part of the item name (e.g., `flour`, `ackee`, `wata`).
   - Click **+ Add** (use `+` / `−` in the right basket to change quantities).
   - *Note:* If an item has `0` stock on the system, POS blocks the sale so stock never goes negative accidentally. Call Marcia (Manager) if the customer physically has the item from an unposted delivery.
3. **Optional Loyalty / Pickup Customer:** Leave on **Walk-in Customer** unless the shopper asks to use loyalty points or opted in via WhatsApp. Never save a customer’s phone number without asking permission and ticking the consent box.
4. **Take Payment & Print Receipt:** Select **Cash (JMD)** (type cash tendered to see exact change due), **Debit Card**, or **Lynk**, then click **Complete Sale & Print Receipt**.
5. **Fulfilling a WhatsApp Pre-Order (`/app/#whatsapp-queue`):**
   - Check the **Pickup Queue** badge in the left menu.
   - Physically verify the items on the shelf first, pack chilled items in the cooler, and click **Confirm & Pack** so the customer knows their bag is ready.
   - When the customer arrives at the Burke Road counter, click **Load into POS** to pull their entire bag onto the register in one click.
6. **If the Internet Drops:** Click **Online** in the top bar to switch to **Offline Queue Active**. Continue ringing cash sales normally (`OFFLINE-` receipts). Once internet returns, click **Sync Queue**.

---

### 2. Stock Clerk Routine (`Andre Daley` Role · `/app/#purchasing` & `/app/#stock-control`)
1. **Receiving a Supplier Van Delivery (`/app/#purchasing`):**
   - Locate the **Approved** or **Sent** Purchase Order (you cannot receive an unapproved `Draft` PO).
   - Click **Receive Stock**, count every case/unit off the truck before signing the driver’s slip, and enter the exact **Qty delivered now** plus the **Batch expiry date** for perishables.
   - If the supplier short-shipped an item (for example, 18 cartons instead of 36), enter `18` and type a short note — the system automatically keeps the PO in **Partial Delivery** for the remaining balance.
2. **Weekly Cycle Counts (`/app/#stock-control`):**
   - Select the assigned product, physically count the shelf + storeroom, type the **Actual physical count**, and enter a clear reason for any difference (e.g., *bulk bag spillage*, *damaged tin*).
3. **Daily Morning Expiry Check (`/app/#stock-control`):**
   - Check the **Perishable & Batch Expiry Watchlist** each morning at 7:00 a.m.
   - Front-face older batches to the front of the chiller/rack (**FEFO: First-Expired, First-Out**) and click **Log FEFO**. Alert Marcia if any batch is within 4 days of expiry so she can approve a 20% quick-sale markdown.

---

## Part B · Owner / Manager Guide (`Marcia Campbell` Role)

### 1. Daily 10-Minute Morning & Closing Routine
1. **Morning Check (7:00 a.m. · `/app/#overview`):**
   - Check **Low-stock exceptions** and **Perishable expiry watch** on the Overview KPI strip.
   - Inspect the **Staple low-stock threshold clock** to see which priority staples ran low early compared with last Saturday.
2. **Review & Approve Purchase Orders (`/app/#purchasing` & `/app/#forecasting`):**
   - Low-stock triggers and AI forecasts **never order from suppliers automatically** — they create **Draft POs**.
   - Open `/app/#forecasting` to check the **Advisory 6-Day Demand Forecast**, supplier lead time, and ABC classification (prioritize Class A staples; hold off reordering Class C slow movers).
   - Open `/app/#purchasing`, verify quantities and JMD order cost, and click **Approve PO** before telephoning or messaging the supplier rep.
3. **Approve Perishable Markdowns or Spoilage Write-Offs (`/app/#stock-control`):**
   - Review batches with `<= 4 days` remaining. Click **−20% Sale** to authorize a quick-sale promotional price, or **Cull 1** to write off spoiled produce into the audit trail.
4. **End-of-Day Closeout (8:00 p.m. · `/app/#forecasting` → `Generate Automated Daily Summary`):**
   - Click **Generate Automated Daily Summary** to view Cash vs Digital tender totals, transactions closed, low-stock alerts, and urgent 7-day expiry items. Reconcile physical till cash against the Cash (JMD) line in 10–15 minutes.
5. **Weekly MIS Review (`/app/#analytics`):**
   - Filter between **7 days** and **28 days**, review **Actionable Management Insights**, check **Cycle-Count Accuracy %** (target `90%+`), and click **Export CSV** for monthly bookkeeping backup.
