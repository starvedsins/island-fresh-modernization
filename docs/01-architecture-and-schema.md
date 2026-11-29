# 01 · System Architecture, Data Schema & Integration Map
**Project:** Island Fresh Grocery & Variety Store — Business Modernisation Symposium (CIT3021)  
**Assumed Business Context:** Hypothetical family-owned neighbourhood grocery at 42 Burke Road, Spanish Town, St. Catherine, Jamaica (1,800 sq. ft., 10 employees, Mon–Sat 7:00 a.m.–8:00 p.m.).  
**Data Disclosure:** Every product, supplier, customer, transaction, and projection in this system is **explicitly synthetic demo data**.

---

## 1. Integrated Architecture Overview

All six required symposium technologies operate on a **single shared data model** (`data/store-db.json`) served by a zero-dependency Node.js ES-module HTTP & REST API server (`server.mjs`) and synchronized in real time across open browser tabs via `BroadcastChannel('island_fresh_sync_v1')` (`public/shared/store-client.js`).

```
┌────────────────────────────────────────────────────────────────────────────┐
│                     CUSTOMER-FACING DIGITAL CHANNELS                       │
│  • Promotional & Catalogue Website (/)   • Grounded AI Chatbot (/#assistant)│
│  • Tear-Off Pre-Order Coupon             • WhatsApp Sandbox (/whatsapp/)   │
└───────────────────────────────┬────────────────────────────────────────────┘
                                │ Live REST API (/api/*) + BroadcastChannel
                                ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                SHARED DATA & BUSINESS LOGIC LAYER (server.mjs)             │
│  • Reconciled Store Database (data/store-db.json · 43 SKUs · 279 Sales)    │
│  • Role-Based Redaction Filter (X-Store-Role: manager | cashier | clerk)   │
│  • Offline POS Queue Sync (/api/sales/sync + localStorage fallback)        │
└───────────────────────────────┬────────────────────────────────────────────┘
                                │
        ┌───────────────────────┼───────────────────────┐
        ▼                       ▼                       ▼
┌───────────────────┐ ┌─────────────────────┐ ┌──────────────────────────────┐
│ TPS OPERATIONS    │ │ MIS ANALYTICS       │ │ DSS / ADVISORY AI            │
│ • POS Register    │ │ • 28d/14d/7d/1d KPI │ │ • 6-Day Weighted Forecast    │
│ • Stock Movements │ │ • Top & Slow Movers │ │ • ABC Pareto Classification  │
│ • PO & Receiving  │ │ • Category Revenue  │ │ • Market-Basket Lift Pairs   │
│ • Cycle Counts    │ │ • Cycle Accuracy %  │ │ • Daily Closeout Digest      │
│ • Expiry Watch    │ │ • CSV/Print Export  │ │ • Owner-Gated Draft POs      │
└───────────────────┘ └─────────────────────┘ └──────────────────────────────┘
```

---

## 2. Shared Data Entities & Fields

| Entity | Key Fields | Reconciliation & Business Rules |
|---|---|---|
| `products` (43 records: 42 active, 1 archived) | `id`, `sku`, `barcode`, `name`, `category`, `unit`, `price` (JMD), `cost` (Manager-only), `openingStock`, `qtyOnHand`, `minStock`, `targetStock`, `supplierId`, `isPerishable`, `batchNo`, `expiryDate`, `active`, `shelf` | `openingStock + sum(movements.qtyChange) === qtyOnHand` verified on every write by `verifyDatasetIntegrity()`. `cost` stripped when role ≠ `manager`. |
| `transactions` (279 seeded + live sales) | `id`, `receiptNo`, `date`, `time`, `timestamp`, `cashier`, `customerId`, `customerName`, `lineItems[]`, `subtotal`, `discount`, `taxIncludedNote`, `total`, `costTotal` (Manager-only), `paymentType`, `channel`, `syncedFromOffline` | Posting a sale decrements `qtyOnHand`, logs a `SALE` movement per line, checks `qtyOnHand <= minStock`, and blocks negative stock for Cashiers. |
| `movements` (1,273+ ledger entries) | `id`, `type` (`SALE`, `RECEIVING`, `CYCLE_COUNT`, `ADJUSTMENT`), `productId`, `productName`, `qtyChange`, `timestamp`, `user`, `reason`, `referenceId` | Immutable audit trail linking every stock change to a `TX-`, `PO-`, `CC-`, or `EXP-` reference. |
| `suppliers` (12 synthetic accounts) | `id`, `name`, `contact`, `location`, `terms`, `leadDays`, `balanceJmd` (Manager-only), `categories[]` | Supplier `leadDays` feed safety-stock buffers in advisory forecasting. |
| `purchaseOrders` (5 seeded + live drafts) | `id`, `supplierId`, `supplierName`, `status` (`draft`, `approved`, `sent`, `partially_received`, `received`), `createdAt`, `createdBy`, `approvedBy`, `receivedAt`, `notes`, `items[]` | Low-stock triggers and AI forecasts create `draft` POs only. Only `manager` can transition `draft -> approved`. Receiving supports partial deliveries. |
| `cycleCounts` | `id`, `date`, `productId`, `expectedQty`, `actualQty`, `variance`, `reason`, `countedBy`, `approvedBy`, `status` | Requires mandatory variance reason; updates `qtyOnHand` and recomputes inventory accuracy %. |
| `customers` (CRM-lite) | `id`, `name`, `phone`, `consentGiven`, `consentDate`, `loyaltyPoints`, `preference`, `totalOrders` | Strictly opt-in (`consentGiven === true` enforced by API); minimal personal fields only. |
| `whatsappOrders` | `id` (`WA-104x`), `customerName`, `customerPhone`, `consentOptIn`, `pickupWindow`, `status`, `assignedStaff`, `items[]`, `estimatedTotal`, `transcript[]` | Synced live between Website Coupon, `/whatsapp/` Sandbox, Counter Pickup Queue, and 1-click POS load. |
| `chatbotEscalations` | `id` (`ESC-30x`), `createdAt`, `customerContact`, `question`, `reason`, `status` | Created when customer asks out-of-policy or unverified questions and requests human follow-up. |

---

## 3. Transparency Matrix: Real Prototype Logic vs Simulated vs Out-of-Scope

| Capability | Status in Prototype | Exact Behaviour & Honest Boundary |
|---|---|---|
| POS Checkout, Stock Deduction & Receipts | **Working End-to-End** | Real math, barcode/SKU search, negative-stock guard, printable JMD receipt, and reconciled inventory ledger persistence. |
| Low-Stock Alerts & Owner-Approved POs | **Working End-to-End** | Crossing `minStock` drafts a pending PO; Cashier/Clerk cannot approve (`HTTP 403`); no autonomous supplier emails/EDI sent. |
| Supplier Receiving (Full & Partial) | **Working End-to-End** | Clerk/Manager enters delivered quantities; partial drops set `partially_received` and increment `qtyOnHand` accurately. |
| Cycle Count Variance & Expiry Watch | **Working End-to-End** | Computes variance & accuracy %; Manager-gated 20% quick-sale markdowns and spoilage write-offs. |
| Promotional Website & Live Stock Badges | **Working End-to-End** | Reads live shared POS inventory; intentionally excludes online card checkout (routes to counter pickup pre-order). |
| Grounded AI Customer Chatbot | **Working Deterministic KB + Live DB** | Queries live `store-db.json` & policy rules; refuses to invent stock/policies and logs real `ESC-` staff escalations. |
| WhatsApp Business Integration | **Working Interactive Sandbox** | Clearly labelled simulated WhatsApp Business UI (`/whatsapp/`) connected live to Staff Pickup Queue; **no live Meta WhatsApp Cloud API claimed**. |
| Payment Processing (Card / Lynk) | **Simulated Tender Selection** | Cash (with change calculator) is default; Debit Card and Lynk record tender type on receipt without live bank gateway connection. |
| Offline Internet Outage Resilience | **Working Local Queue + Sync** | Toggleable outage mode stores POS sales in `localStorage` (`OFFLINE-` receipts) and syncs to `/api/sales/sync` on reconnect. |
| Demand Forecasting & ABC / Market-Basket | **Working Advisory Analytics** | Weighted 24-day moving average + Fri/Sat seasonality, Pareto ABC, and co-occurrence lift; explicitly labelled advisory. |

---

## 4. Security, Privacy, Reliability & Responsible AI Controls

1. **Role-Based Access Control (RBAC):** Enforced both in the UI (`app.js`) and server-side (`redactForRole()` and `403` checks in `server.mjs`). Cashiers and Stock Clerks never receive `cost`, `unitCost`, `costTotal`, `grossProfit`, or `grossMarginPct` in API responses.
2. **Data Minimization & Opt-In Consent:** Customer records are optional for walk-in cash sales. Saving a customer loyalty profile or submitting a WhatsApp/Website pickup pre-order requires ticking an explicit opt-in consent checkbox (`HTTP 400` if omitted). No real personal data are used, and no compliance certification (e.g., ISO 27001 / PCI-DSS) is claimed.
3. **Human-in-the-Loop AI:** Neither the demand forecaster nor the low-stock trigger can dispatch orders to suppliers, change shelf prices, or write off stock autonomously. Every consequential action requires Owner/Manager approval.
