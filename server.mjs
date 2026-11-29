// Island Fresh Grocery & Variety Store — Integrated Local HTTP & REST API Server
// Serves:
//   /            -> Promotional & Catalogue Website + Grounded AI Chatbot (public/index.html)
//   /app/        -> Store Operations App: POS, Inventory, Receiving, Cycle Count, Expiry, Suppliers/POs, Analytics & Forecasting
//   /whatsapp/   -> Simulated WhatsApp Business Pre-Order & Staff Handoff Sandbox
//   /slides/     -> Symposium Prerecorded Demonstration Slide Deck
//   /hub/        -> Evaluator & Symposium Quick-Launch Hub
//   /api/*       -> Shared Product/Inventory/POS/PO/Analytics/Forecasting/Chatbot/WhatsApp REST API

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateSeedDatabase, verifyDatasetIntegrity } from './data/seed-generator.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, 'data', 'store-db.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const DOCS_DIR = path.join(__dirname, 'docs');
const PORT = Number(process.env.PORT || 3000);

function loadOrCreateDb() {
  if (fs.existsSync(DB_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
      verifyDatasetIntegrity(parsed);
      return parsed;
    } catch (err) {
      console.warn('Regenerating store-db.json due to parse/reconciliation check:', err.message);
    }
  }
  const fresh = generateSeedDatabase();
  fs.writeFileSync(DB_PATH, JSON.stringify(fresh, null, 2), 'utf8');
  return fresh;
}

let db = loadOrCreateDb();

function saveDb() {
  verifyDatasetIntegrity(db);
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
}

// Role-based redaction: NEVER expose supplier unit costs or profit margins to cashier or stock clerk accounts
function redactForRole(rawDb, role = 'cashier') {
  const isManager = role === 'manager';
  const clone = structuredClone(rawDb);
  if (!isManager) {
    clone.products = clone.products.map(({ cost, ...rest }) => rest);
    clone.transactions = clone.transactions.map(({ costTotal, lineItems, ...rest }) => ({
      ...rest,
      lineItems: lineItems.map(({ unitCost, ...li }) => li)
    }));
    clone.purchaseOrders = clone.purchaseOrders.map((po) => ({
      ...po,
      items: po.items.map(({ unitCost, ...it }) => it)
    }));
    clone.suppliers = clone.suppliers.map(({ balanceJmd, ...sup }) => sup);
  }
  return clone;
}

// Compute days until expiry relative to DEMO_TODAY (2026-11-28)
export function daysUntilExpiry(expiryIso, refDate = db.storeProfile.demoToday) {
  if (!expiryIso) return null;
  const a = new Date(`${expiryIso}T00:00:00Z`).getTime();
  const b = new Date(`${refDate}T00:00:00Z`).getTime();
  return Math.round((a - b) / 86400000);
}

// Compute Analytics, ABC Classification, Market-Basket Co-Occurrence, and Advisory Demand Forecasts
export function computeAnalyticsAndForecasts(rawDb, { days = 28, category = 'all', role = 'manager' } = {}) {
  const isManager = role === 'manager';
  const refIso = rawDb.storeProfile.demoToday;
  const refMs = new Date(`${refIso}T23:59:59Z`).getTime();
  const cutoffMs = days === 1
    ? new Date(`${refIso}T00:00:00Z`).getTime()
    : refMs - (days - 1) * 86400000;

  const prodMap = new Map(rawDb.products.map((p) => [p.id, p]));

  // Filter transactions by timeframe and optional category
  const filteredTx = [];
  for (const tx of rawDb.transactions) {
    const txMs = new Date(`${tx.date}T12:00:00Z`).getTime();
    if (txMs < cutoffMs || txMs > refMs) continue;
    const matchingLines = category === 'all'
      ? tx.lineItems
      : tx.lineItems.filter((li) => prodMap.get(li.productId)?.category === category);
    if (matchingLines.length === 0) continue;
    const sub = matchingLines.reduce((s, li) => s + li.lineTotal, 0);
    const cst = matchingLines.reduce((s, li) => s + (li.unitCost || 0) * li.qty, 0);
    filteredTx.push({ ...tx, lineItems: matchingLines, filteredRevenue: sub, filteredCost: cst });
  }

  const totalRevenue = filteredTx.reduce((s, tx) => s + tx.filteredRevenue, 0);
  const totalCost = filteredTx.reduce((s, tx) => s + tx.filteredCost, 0);
  const grossProfit = totalRevenue - totalCost;
  const grossMarginPct = totalRevenue > 0 ? +((grossProfit / totalRevenue) * 100).toFixed(1) : 0;
  const txCount = filteredTx.length;
  const avgBasket = txCount > 0 ? +(totalRevenue / txCount).toFixed(2) : 0;

  // Daily series across window
  const dailyMap = new Map();
  for (let d = days - 1; d >= 0; d--) {
    const dt = new Date(new Date(`${refIso}T12:00:00Z`).getTime() - d * 86400000);
    const iso = dt.toISOString().slice(0, 10);
    const dow = dt.getUTCDay();
    if (dow !== 0 || iso === refIso) {
      dailyMap.set(iso, { date: iso, revenue: 0, txCount: 0, units: 0 });
    }
  }
  for (const tx of filteredTx) {
    if (!dailyMap.has(tx.date)) {
      dailyMap.set(tx.date, { date: tx.date, revenue: 0, txCount: 0, units: 0 });
    }
    const bucket = dailyMap.get(tx.date);
    bucket.revenue += tx.filteredRevenue;
    bucket.txCount += 1;
    bucket.units += tx.lineItems.reduce((s, li) => s + li.qty, 0);
  }
  const dailySeries = [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date));

  // Product performance in selected window
  const perfMap = new Map();
  for (const p of rawDb.products) {
    if (!p.active) continue;
    if (category !== 'all' && p.category !== category) continue;
    perfMap.set(p.id, {
      productId: p.id,
      sku: p.sku,
      name: p.name,
      category: p.category,
      unit: p.unit,
      qtyOnHand: p.qtyOnHand,
      minStock: p.minStock,
      price: p.price,
      ...(isManager ? { cost: p.cost } : {}),
      unitsSold: 0,
      revenue: 0,
      ...(isManager ? { costOfSales: 0, grossProfit: 0 } : {})
    });
  }
  for (const tx of filteredTx) {
    for (const li of tx.lineItems) {
      const rec = perfMap.get(li.productId);
      if (!rec) continue;
      rec.unitsSold += li.qty;
      rec.revenue += li.lineTotal;
      if (isManager) {
        rec.costOfSales += (li.unitCost || 0) * li.qty;
        rec.grossProfit = rec.revenue - rec.costOfSales;
      }
    }
  }

  const allPerf = [...perfMap.values()];
  const topMovers = [...allPerf].sort((a, b) => b.revenue - a.revenue).slice(0, 8);
  const slowMovers = [...allPerf]
    .sort((a, b) => a.unitsSold - b.unitsSold || b.qtyOnHand - a.qtyOnHand)
    .slice(0, 6)
    .map((item) => {
      const p = prodMap.get(item.productId);
      return {
        ...item,
        ...(isManager ? { tiedUpCostJmd: p.qtyOnHand * p.cost } : {}),
        retailValueOnShelfJmd: p.qtyOnHand * p.price
      };
    });

  // Category breakdown
  const catAgg = new Map();
  for (const item of allPerf) {
    if (!catAgg.has(item.category)) {
      catAgg.set(item.category, { category: item.category, revenue: 0, unitsSold: 0, skuCount: 0, lowStockCount: 0 });
    }
    const c = catAgg.get(item.category);
    c.revenue += item.revenue;
    c.unitsSold += item.unitsSold;
    c.skuCount += 1;
    if (item.qtyOnHand <= item.minStock) c.lowStockCount += 1;
  }
  const categoryBreakdown = [...catAgg.values()].sort((a, b) => b.revenue - a.revenue);

  // Low-stock exceptions
  const lowStockItems = rawDb.products
    .filter((p) => p.active && p.qtyOnHand <= p.minStock && (category === 'all' || p.category === category))
    .map((p) => ({
      id: p.id,
      sku: p.sku,
      name: p.name,
      category: p.category,
      unit: p.unit,
      qtyOnHand: p.qtyOnHand,
      minStock: p.minStock,
      targetStock: p.targetStock,
      shortfallToTarget: Math.max(0, p.targetStock - p.qtyOnHand),
      supplierId: p.supplierId,
      supplierName: rawDb.suppliers.find((s) => s.id === p.supplierId)?.name || p.supplierId,
      ...(isManager ? { estimatedOrderCostJmd: Math.max(0, p.targetStock - p.qtyOnHand) * p.cost } : {})
    }))
    .sort((a, b) => a.qtyOnHand / Math.max(1, a.minStock) - b.qtyOnHand / Math.max(1, b.minStock));

  // Expiry-risk list (within 14 days of DEMO_TODAY)
  const expiryRiskItems = rawDb.products
    .filter((p) => p.active && p.expiryDate && (category === 'all' || p.category === category))
    .map((p) => {
      const daysLeft = daysUntilExpiry(p.expiryDate, refIso);
      let recommendedAction = 'Monitor FEFO rotation';
      let riskLevel = 'normal';
      if (daysLeft <= 0) {
        riskLevel = 'expired';
        recommendedAction = 'Remove from shelf immediately & log spoilage adjustment (Owner review)';
      } else if (daysLeft <= 3) {
        riskLevel = 'critical';
        recommendedAction = 'Propose 20% quick-sale markdown (requires Manager approval) or culinary bundle';
      } else if (daysLeft <= 7) {
        riskLevel = 'warning';
        recommendedAction = 'Front-face batch (FEFO) & highlight on daily counter board';
      } else if (daysLeft <= 14) {
        riskLevel = 'watch';
        recommendedAction = 'Verify shelf rotation before next supplier PO';
      }
      return {
        id: p.id,
        sku: p.sku,
        name: p.name,
        category: p.category,
        batchNo: p.batchNo,
        expiryDate: p.expiryDate,
        daysLeft,
        qtyOnHand: p.qtyOnHand,
        unit: p.unit,
        retailAtRiskJmd: p.qtyOnHand * p.price,
        ...(isManager ? { costAtRiskJmd: p.qtyOnHand * p.cost } : {}),
        riskLevel,
        recommendedAction
      };
    })
    .filter((x) => x.daysLeft <= 14)
    .sort((a, b) => a.daysLeft - b.daysLeft);

  // Cycle-count accuracy metrics
  const totalExpectedCounted = rawDb.cycleCounts.reduce((s, c) => s + c.expectedQty, 0);
  const totalAbsVariance = rawDb.cycleCounts.reduce((s, c) => s + Math.abs(c.variance), 0);
  const cycleCountAccuracyPct = totalExpectedCounted > 0
    ? +(((totalExpectedCounted - totalAbsVariance) / totalExpectedCounted) * 100).toFixed(1)
    : 100;

  // ABC Inventory Classification (always over full 28-day revenue to avoid single-day distortion)
  const full28Perf = rawDb.products.filter((p) => p.active).map((p) => {
    let rev28 = 0;
    let units28 = 0;
    for (const tx of rawDb.transactions) {
      for (const li of tx.lineItems) {
        if (li.productId === p.id) {
          rev28 += li.lineTotal;
          units28 += li.qty;
        }
      }
    }
    return { id: p.id, sku: p.sku, name: p.name, category: p.category, rev28, units28, qtyOnHand: p.qtyOnHand, minStock: p.minStock };
  }).sort((a, b) => b.rev28 - a.rev28);

  const grandRev28 = full28Perf.reduce((s, x) => s + x.rev28, 0) || 1;
  let cumRev = 0;
  const abcAnalysis = full28Perf.map((item) => {
    cumRev += item.rev28;
    const cumShare = cumRev / grandRev28;
    const abcClass = cumShare <= 0.70 ? 'A' : cumShare <= 0.90 ? 'B' : 'C';
    return {
      ...item,
      revenueSharePct: +((item.rev28 / grandRev28) * 100).toFixed(1),
      cumulativeSharePct: +(cumShare * 100).toFixed(1),
      abcClass
    };
  });

  // Market-Basket Co-Occurrence Analysis across all 28-day transactions
  const pairCounts = new Map();
  const itemTxCounts = new Map();
  const totalBaskets = rawDb.transactions.length || 1;
  for (const tx of rawDb.transactions) {
    const uniqueIds = [...new Set(tx.lineItems.map((li) => li.productId))].sort();
    for (const id of uniqueIds) {
      itemTxCounts.set(id, (itemTxCounts.get(id) || 0) + 1);
    }
    for (let i = 0; i < uniqueIds.length; i++) {
      for (let j = i + 1; j < uniqueIds.length; j++) {
        const key = `${uniqueIds[i]}|${uniqueIds[j]}`;
        pairCounts.set(key, (pairCounts.get(key) || 0) + 1);
      }
    }
  }
  const marketBasketPairs = [...pairCounts.entries()]
    .map(([key, count]) => {
      const [aId, bId] = key.split('|');
      const pA = prodMap.get(aId);
      const pB = prodMap.get(bId);
      const supportPct = +((count / totalBaskets) * 100).toFixed(1);
      const confAtoBPct = +((count / (itemTxCounts.get(aId) || 1)) * 100).toFixed(1);
      const probB = (itemTxCounts.get(bId) || 1) / totalBaskets;
      const lift = +((count / (itemTxCounts.get(aId) || 1)) / probB).toFixed(2);
      return {
        pairKey: key,
        itemA: pA?.name || aId,
        itemB: pB?.name || bId,
        coPurchases: count,
        supportPct,
        confidencePct: confAtoBPct,
        lift
      };
    })
    .filter((x) => x.coPurchases >= 12)
    .sort((a, b) => b.coPurchases - a.coPurchases)
    .slice(0, 6);

  // Advisory 7-Day (6 open trading days) Demand Forecast using weighted weekly moving average + Fri/Sat seasonality
  // Strictly labelled ADVISORY — explains inputs & sample-size limitations, requires Manager approval for any PO.
  const allTradingDates = [...new Set(rawDb.transactions.map((t) => t.date))].sort();
  const last12Dates = allTradingDates.slice(-12); // last 2 trading weeks (12 open days)
  const prior12Dates = allTradingDates.slice(0, Math.max(1, allTradingDates.length - 12));

  const forecasts = rawDb.products.filter((p) => p.active).map((p) => {
    const dailyQtyByDate = new Map(allTradingDates.map((d) => [d, 0]));
    for (const tx of rawDb.transactions) {
      for (const li of tx.lineItems) {
        if (li.productId === p.id) {
          dailyQtyByDate.set(tx.date, (dailyQtyByDate.get(tx.date) || 0) + li.qty);
        }
      }
    }
    const recentUnits = last12Dates.reduce((s, d) => s + (dailyQtyByDate.get(d) || 0), 0);
    const priorUnits = prior12Dates.reduce((s, d) => s + (dailyQtyByDate.get(d) || 0), 0);
    const recentDailyAvg = recentUnits / Math.max(1, last12Dates.length);
    const priorDailyAvg = priorUnits / Math.max(1, prior12Dates.length);

    // 65% weight on recent 2 weeks, 35% on prior 2 weeks
    const weightedDailyRate = recentDailyAvg * 0.65 + priorDailyAvg * 0.35;
    // Next 6 open trading days (Mon Nov 30 – Sat Dec 5; closed Sun Nov 29)
    const next6Days = [
      { date: '2026-11-30', label: 'Mon 30 Nov', factor: 0.95 },
      { date: '2026-12-01', label: 'Tue 1 Dec', factor: 0.90 },
      { date: '2026-12-02', label: 'Wed 2 Dec', factor: 0.92 },
      { date: '2026-12-03', label: 'Thu 3 Dec', factor: 0.98 },
      { date: '2026-12-04', label: 'Fri 4 Dec', factor: 1.22 }, // end-of-week payday bump
      { date: '2026-12-05', label: 'Sat 5 Dec', factor: 1.32 }  // Saturday market rush
    ];
    const projectedDaily = next6Days.map((d) => ({
      date: d.date,
      label: d.label,
      predictedUnits: Math.max(0, Math.round(weightedDailyRate * d.factor))
    }));
    const predictedNext6Days = projectedDaily.reduce((s, d) => s + d.predictedUnits, 0);
    const supplier = rawDb.suppliers.find((s) => s.id === p.supplierId);
    const leadDays = supplier?.leadDays || 2;
    const safetyBuffer = Math.ceil(weightedDailyRate * leadDays) + Math.ceil(p.minStock * 0.5);
    const daysOfCover = weightedDailyRate > 0 ? +(p.qtyOnHand / weightedDailyRate).toFixed(1) : 99;

    const rawNeed = predictedNext6Days + safetyBuffer - p.qtyOnHand;
    const recommendedReorderQty = rawNeed > 0
      ? Math.max(rawNeed, p.qtyOnHand <= p.minStock ? p.targetStock - p.qtyOnHand : rawNeed)
      : 0;

    let priority = 'Sufficient Cover';
    if (p.qtyOnHand <= p.minStock || daysOfCover <= leadDays + 1) {
      priority = 'High — Reorder Now';
    } else if (daysOfCover <= 5.5 || recommendedReorderQty > 0) {
      priority = 'Medium — Review This Week';
    }

    const historySeries = allTradingDates.slice(-12).map((d) => ({
      date: d,
      actualUnits: dailyQtyByDate.get(d) || 0
    }));

    return {
      productId: p.id,
      sku: p.sku,
      name: p.name,
      category: p.category,
      unit: p.unit,
      supplierId: p.supplierId,
      supplierName: supplier?.name || p.supplierId,
      leadDays,
      qtyOnHand: p.qtyOnHand,
      minStock: p.minStock,
      targetStock: p.targetStock,
      historical28dUnits: recentUnits + priorUnits,
      weightedDailyRate: +weightedDailyRate.toFixed(2),
      predictedNext6Days,
      daysOfCover,
      recommendedReorderQty,
      ...(isManager ? { estimatedOrderCostJmd: recommendedReorderQty * p.cost } : {}),
      priority,
      advisoryBasis: 'Weighted moving average (65% recent 12 trading days, 35% prior 12 trading days) + Fri/Sat Spanish Town payday/weekend multiplier.',
      limitationsNote: 'Advisory estimate based on 24 synthetic trading days only; excludes public holidays, storm stocking, supplier price shifts, and unrecorded walk-away demand.',
      historySeries,
      projectedDaily
    };
  }).sort((a, b) => {
    const rank = { 'High — Reorder Now': 0, 'Medium — Review This Week': 1, 'Sufficient Cover': 2 };
    return rank[a.priority] - rank[b.priority] || a.daysOfCover - b.daysOfCover;
  });

  // Actionable Management Insights derived directly from current numbers
  const tiedUpSlowValue = slowMovers.slice(0, 3).reduce((s, x) => s + (x.retailValueOnShelfJmd || 0), 0);
  const insights = [
    {
      id: 'INS-1',
      title: 'Prevent weekend staple stockouts before Friday rush',
      finding: `${lowStockItems.length} active SKUs are at or below minimum stock — led by National Hardough Bread (${prodMap.get('PRD-025')?.qtyOnHand} loaves left), Grace Ackee (${prodMap.get('PRD-011')?.qtyOnHand} tins), and Counter Baking Flour (${prodMap.get('PRD-001')?.qtyOnHand} lb).`,
      decision: 'Approve pending Draft PO-2026-085 (GraceKennedy) and receive dispatched National Bakery van order PO-2026-084 before midday.',
      moduleLink: 'purchasing'
    },
    {
      id: 'INS-2',
      title: 'Protect perishable margin on 4-day expiry window',
      finding: `${expiryRiskItems.filter((x) => x.daysLeft <= 4).length} perishable batches expire within 4 days (J$${expiryRiskItems.filter((x) => x.daysLeft <= 4).reduce((s, x) => s + x.retailAtRiskJmd, 0).toLocaleString()} retail value), including Tru-Juice 1L, Fresh Callaloo, Ripe Plantain, and Chicken Frankfurters.`,
      decision: 'Apply Manager-approved 20% quick-sale markdown on 4-day batches and pair Plantain + Callaloo on the Burke Road WhatsApp daily board.',
      moduleLink: 'stock-control'
    },
    {
      id: 'INS-3',
      title: 'Reallocate working capital from slow-moving imported SKUs',
      finding: `Bottom 3 slow movers sold 8 units combined across 28 days while holding J$${tiedUpSlowValue.toLocaleString()} in shelf retail value (Pine Disinfectant 3.8L, Herbal Spa Gift Tin, Imported Olive Oil).`,
      decision: 'Pause reordering on Class C slow movers and redirect working capital into Class A staples (Rice, Flour, Chicken Parts, Bread, Serge Milk).',
      moduleLink: 'forecasting'
    }
  ];

  return {
    timeframeDays: days,
    categoryFilter: category,
    referenceDate: refIso,
    syntheticNotice: 'SYNTHETIC DEMO ANALYTICS — Recomputed live from seeded & session transactions.',
    kpis: {
      totalRevenue,
      txCount,
      avgBasket,
      ...(isManager ? { totalCost, grossProfit, grossMarginPct } : {}),
      lowStockCount: lowStockItems.length,
      expiryRiskCount: expiryRiskItems.length,
      cycleCountAccuracyPct,
      pendingPoCount: rawDb.purchaseOrders.filter((po) => po.status === 'draft').length
    },
    dailySeries,
    topMovers,
    slowMovers,
    categoryBreakdown,
    lowStockItems,
    expiryRiskItems,
    abcAnalysis,
    marketBasketPairs,
    forecasts,
    insights
  };
}

// Grounded Customer Chatbot Responder — strictly uses storeProfile + live products, never invents policies or stock!
export function answerCustomerChat(rawDb, rawMessage = '') {
  const msg = String(rawMessage || '').trim();
  const q = msg.toLowerCase();

  if (!msg) {
    return {
      reply: 'Welcome to Island Fresh Grocery & Variety Store on Burke Road! Ask me about opening hours, directions, product prices and current demo stock, or how to place a WhatsApp pickup pre-order.',
      confidence: 'grounded',
      escalateSuggested: false,
      matchedProducts: []
    };
  }

  // Check explicit out-of-scope / escalation triggers FIRST so it never hallucinates!
  const escalationTriggers = [
    { kw: ['credit', 'trust', 'pay friday', 'tab', 'account term', '30-day', 'invoice'], reason: 'Store credit / business account terms require Owner/Manager approval.' },
    { kw: ['deliver', 'delivery', 'drop off', 'courier', 'kingston', 'portmore', 'home delivery'], reason: 'Island Fresh currently offers in-store shopping and Burke Road counter pickup pre-orders only — not courier home delivery.' },
    { kw: ['job', 'hiring', 'vacancy', 'work here', 'apply'], reason: 'Staffing enquiries are handled directly in-store by Manager Marcia Campbell.' },
    { kw: ['medicine', 'prescription', 'antibiotic', 'painkiller', 'pharmacy', 'dosage'], reason: 'Medical and pharmacy questions are outside our grocery catalogue.' },
    { kw: ['refund', 'spoiled', 'complaint', 'overcharged', 'damaged', 'manager', 'human', 'agent', 'staff'], reason: 'Customer service adjustments and manager assistance are routed directly to counter staff.' },
    { kw: ['western union', 'cambio', 'bill pay', 'jps', 'nwc', 'phone card', 'lottery', 'cash pot'], reason: 'Utility bill payments, remittances, and gaming are not configured at Island Fresh.' }
  ];

  for (const trig of escalationTriggers) {
    if (trig.kw.some((k) => q.includes(k))) {
      return {
        reply: `I cannot confirm or process that automatically: ${trig.reason} Would you like me to log a callback/handoff note for our store staff at +1 (876) 555-0142 (Simulated)?`,
        confidence: 'fallback_escalation',
        escalateSuggested: true,
        escalationReason: trig.reason,
        matchedProducts: []
      };
    }
  }

  // Opening hours & Sunday check
  if (/(hour|open|close|sunday|time|when are you|holiday)/.test(q)) {
    return {
      reply: `Island Fresh is open ${rawDb.storeProfile.hours} at ${rawDb.storeProfile.address}. You can send a pickup pre-order anytime and collect during store hours.`,
      confidence: 'grounded',
      escalateSuggested: false,
      matchedProducts: []
    };
  }

  // Location / Address / Contact
  if (/(where|address|location|burke|spanish town|direction|phone|call|contact)/.test(q) && !/(have|stock|price|how much|cost)/.test(q)) {
    return {
      reply: `We are located at ${rawDb.storeProfile.address} (two blocks from Spanish Town Square). Phone / Simulated WhatsApp: ${rawDb.storeProfile.phone}. Open ${rawDb.storeProfile.hours}.`,
      confidence: 'grounded',
      escalateSuggested: false,
      matchedProducts: []
    };
  }

  // Pre-order / WhatsApp ordering steps
  if (/(pre-order|preorder|whatsapp|how to order|pickup|pick up|order online|reserve)/.test(q) && !/(have|stock|ackee|flour|rice|milk|bread)/.test(q)) {
    return {
      reply: 'To place a Burke Road Pickup Pre-Order: (1) Check item availability here or in our Catalogue, (2) Add items to your Pickup Slip or open our WhatsApp Pre-Order Sandbox, (3) Choose your pickup window and opt in with your phone number, and (4) Staff confirm shelf stock and pack your bag — you pay Cash, Debit Card, or Lynk at the pickup counter.',
      confidence: 'grounded',
      escalateSuggested: false,
      matchedProducts: []
    };
  }

  // Category listing question
  if (/(categor|what do you sell|aisle|department|kind of item|products do you carry)/.test(q)) {
    const cats = [...new Set(rawDb.products.filter((p) => p.active).map((p) => p.category))];
    return {
      reply: `We carry ${cats.length} grocery & variety departments: ${cats.join(', ')}. Ask me about any specific item (for example: "Do you have Grace Ackee, Counter Flour, or Serge Milk?") to check current demo stock and JMD price.`,
      confidence: 'grounded',
      escalateSuggested: false,
      matchedProducts: []
    };
  }

  // Product / Price / Availability search against live shared inventory
  const stopWords = new Set(['do', 'you', 'have', 'any', 'in', 'stock', 'how', 'much', 'is', 'are', 'for', 'the', 'a', 'an', 'of', 'price', 'cost', 'available', 'today', 'right', 'now', 'get', 'can', 'i', 'buy', 'sell', 'got', 'check', 'please', 'island', 'fresh']);
  const tokens = q
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w));

  if (tokens.length > 0) {
    const scored = [];
    for (const p of rawDb.products) {
      if (!p.active) continue;
      const hayWords = `${p.name} ${p.sku} ${p.unit}`.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/);
      let hits = 0;
      for (const tok of tokens) {
        const stem = tok.endsWith('s') && tok.length > 4 ? tok.slice(0, -1) : tok;
        if (hayWords.some((hw) => hw === tok || hw === stem || (stem.length >= 4 && hw.startsWith(stem)))) {
          hits += 1;
        }
      }
      if (hits > 0) scored.push({ p, hits });
    }
    scored.sort((a, b) => b.hits - a.hits || b.p.qtyOnHand - a.p.qtyOnHand);
    const top = scored.slice(0, 4).map((s) => s.p);

    if (top.length > 0) {
      const lines = top.map((p) => {
        const status = p.qtyOnHand <= 0
          ? 'OUT OF STOCK'
          : p.qtyOnHand <= p.minStock
            ? `LOW STOCK (${p.qtyOnHand} ${p.unit} left)`
            : `In Stock (${p.qtyOnHand} ${p.unit})`;
        return `• ${p.name}: J$${p.price.toLocaleString()} / ${p.unit} — ${status}`;
      });
      return {
        reply: `Here is what our live demo inventory shows right now:\n${lines.join('\n')}\nNote: Shelf quantities come from our shared POS demo database and can change with in-store shoppers. Want to reserve these for Burke Road counter pickup via our WhatsApp workflow?`,
        confidence: 'grounded_inventory',
        escalateSuggested: false,
        matchedProducts: top.map((p) => ({ id: p.id, name: p.name, price: p.price, unit: p.unit, qtyOnHand: p.qtyOnHand, minStock: p.minStock }))
      };
    }
  }

  // Uncertainty fallback — never guess!
  return {
    reply: `I don't see a verified match for "${msg}" in our active 42-item demo catalogue or store policy sheet, and I never guess prices or stock. You can browse our 10 aisles on this page or click "Escalate to Counter Staff" so Keisha or Marcia can check the storeroom for you.`,
    confidence: 'fallback_uncertainty',
    escalateSuggested: true,
    escalationReason: `Unmatched customer product/policy query: "${msg}"`,
    matchedProducts: []
  };
}

// Helper to parse JSON request body
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 2_000_000) reject(new Error('Payload too large'));
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, code, data) {
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,X-Store-Role'
  });
  res.end(JSON.stringify(data));
}

// Auto-create or update an advisory Draft PO suggestion when a product hits/drops below minStock
function ensureLowStockDraftSuggestion(product) {
  if (!product.active || product.qtyOnHand > product.minStock) return null;
  const existingOpen = db.purchaseOrders.find(
    (po) =>
      (po.status === 'draft' || po.status === 'approved' || po.status === 'sent' || po.status === 'partially_received') &&
      po.items.some((it) => it.productId === product.id)
  );
  if (existingOpen) return existingOpen;

  const supplier = db.suppliers.find((s) => s.id === product.supplierId);
  const suggestedQty = Math.max(product.minStock, product.targetStock - product.qtyOnHand);
  const newPo = {
    id: `PO-2026-${String(db.purchaseOrders.length + 81).padStart(3, '0')}`,
    supplierId: product.supplierId,
    supplierName: supplier ? supplier.name : product.supplierId,
    status: 'draft',
    createdAt: new Date().toISOString(),
    createdBy: 'Low-Stock Threshold Trigger (Advisory)',
    approvedBy: null,
    receivedAt: null,
    notes: `Auto-drafted when ${product.name} reached ${product.qtyOnHand} ${product.unit} (min ${product.minStock}). Requires Owner/Manager approval — never auto-ordered.`,
    items: [
      {
        productId: product.id,
        name: product.name,
        suggestedQty,
        requestedQty: suggestedQty,
        receivedQty: 0,
        unitCost: product.cost
      }
    ]
  };
  db.purchaseOrders.unshift(newPo);
  return newPo;
}

function processSingleSale(payload, role) {
  const {
    items = [],
    paymentType = 'Cash (JMD)',
    cashier = role === 'manager' ? 'Marcia Campbell' : 'Keisha Brown',
    customerId = null,
    allowNegativeOverride = false,
    overrideReason = '',
    whatsappOrderId = null,
    syncedFromOffline = false,
    offlineCreatedAt = null
  } = payload;

  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Checkout basket is empty.');
  }

  // Validate stock first
  for (const reqItem of items) {
    const p = db.products.find((x) => x.id === reqItem.productId);
    if (!p || !p.active) throw new Error(`Product ${reqItem.productId} is inactive or not found.`);
    const qty = Number(reqItem.qty);
    if (!Number.isFinite(qty) || qty <= 0) throw new Error(`Invalid quantity for ${p.name}.`);
    if (p.qtyOnHand - qty < 0) {
      if (!(role === 'manager' && allowNegativeOverride)) {
        throw new Error(`Insufficient stock for ${p.name}: ${p.qtyOnHand} ${p.unit} on hand, tried to sell ${qty}. Manager override required.`);
      }
    }
  }

  const nowIso = offlineCreatedAt || `${db.storeProfile.demoToday}T16:${String(10 + (db.transactions.length % 48)).padStart(2, '0')}:00-05:00`;
  const datePart = nowIso.slice(0, 10);
  const timePart = nowIso.slice(11, 16);

  const txId = `TX-${1001 + db.transactions.length}`;
  const receiptNo = `IF-${datePart.replace(/-/g, '')}-${String(db.transactions.length + 1).padStart(3, '0')}`;
  const customer = customerId ? db.customers.find((c) => c.id === customerId) : null;

  const lineItems = [];
  let subtotal = 0;
  let costTotal = 0;
  const triggeredLowStock = [];
  const draftedPos = [];

  for (const reqItem of items) {
    const p = db.products.find((x) => x.id === reqItem.productId);
    const qty = Number(reqItem.qty);
    const unitPrice = reqItem.unitPrice != null ? Number(reqItem.unitPrice) : p.price;
    const lineTotal = +(unitPrice * qty).toFixed(2);
    subtotal += lineTotal;
    costTotal += p.cost * qty;

    p.qtyOnHand -= qty;

    lineItems.push({
      productId: p.id,
      sku: p.sku,
      name: p.name,
      unit: p.unit,
      qty,
      unitPrice,
      unitCost: p.cost,
      lineTotal
    });

    db.movements.push({
      id: `MOV-${5001 + db.movements.length}`,
      type: 'SALE',
      productId: p.id,
      productName: p.name,
      qtyChange: -qty,
      timestamp: nowIso,
      user: cashier,
      reason: syncedFromOffline
        ? `Offline Queue Sync Checkout (${paymentType})`
        : allowNegativeOverride && p.qtyOnHand < 0
          ? `POS Checkout w/ Manager Override: ${overrideReason || 'Shelf stock verified'}`
          : `POS Checkout (${paymentType})`,
      referenceId: txId
    });

    if (p.qtyOnHand <= p.minStock) {
      triggeredLowStock.push({ id: p.id, name: p.name, qtyOnHand: p.qtyOnHand, minStock: p.minStock, unit: p.unit });
      const draftPo = ensureLowStockDraftSuggestion(p);
      if (draftPo && !draftedPos.some((d) => d.id === draftPo.id)) {
        draftedPos.push({ id: draftPo.id, supplierName: draftPo.supplierName, status: draftPo.status });
      }
    }
  }

  if (customer) {
    customer.totalOrders = (customer.totalOrders || 0) + 1;
    customer.loyaltyPoints = (customer.loyaltyPoints || 0) + Math.floor(subtotal / 100);
  }

  if (whatsappOrderId) {
    const wa = db.whatsappOrders.find((w) => w.id === whatsappOrderId);
    if (wa) {
      wa.status = 'completed_pos';
      wa.completedTxId = txId;
    }
  }

  const tx = {
    id: txId,
    receiptNo,
    date: datePart,
    time: timePart,
    timestamp: nowIso,
    cashier,
    customerId: customer ? customer.id : null,
    customerName: customer ? customer.name : 'Walk-in Customer',
    lineItems,
    subtotal,
    discount: 0,
    taxIncludedNote: 'Shelf price incl. GCT where applicable',
    total: subtotal,
    costTotal,
    paymentType,
    channel: whatsappOrderId ? `WhatsApp Pre-Order (${whatsappOrderId})` : 'In-Store POS',
    syncedFromOffline
  };

  db.transactions.push(tx);
  return { tx, triggeredLowStock, draftedPos };
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.md': 'text/markdown; charset=utf-8',
  '.ico': 'image/x-icon'
};

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'OPTIONS') {
      return sendJson(res, 200, { ok: true });
    }

    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(url.pathname);
    const role = req.headers['x-store-role'] || url.searchParams.get('role') || 'cashier';

    // --- REST API ROUTES ---
    if (pathname === '/api/state' && req.method === 'GET') {
      const redacted = redactForRole(db, role);
      const summary = computeAnalyticsAndForecasts(db, {
        days: Number(url.searchParams.get('days') || 28),
        category: url.searchParams.get('category') || 'all',
        role
      });
      return sendJson(res, 200, { db: redacted, analytics: summary });
    }

    if (pathname === '/api/analytics' && req.method === 'GET') {
      const summary = computeAnalyticsAndForecasts(db, {
        days: Number(url.searchParams.get('days') || 28),
        category: url.searchParams.get('category') || 'all',
        role
      });
      return sendJson(res, 200, summary);
    }

    if (pathname === '/api/sales' && req.method === 'POST') {
      const body = await readBody(req);
      const out = processSingleSale(body, role);
      saveDb();
      const redactedTx = role === 'manager'
        ? out.tx
        : { ...out.tx, costTotal: undefined, lineItems: out.tx.lineItems.map(({ unitCost, ...rest }) => rest) };
      return sendJson(res, 201, { ok: true, transaction: redactedTx, triggeredLowStock: out.triggeredLowStock, draftedPos: out.draftedPos });
    }

    if (pathname === '/api/sales/sync' && req.method === 'POST') {
      const body = await readBody(req);
      const queued = Array.isArray(body.queuedSales) ? body.queuedSales : [];
      const synced = [];
      for (const qSale of queued) {
        const out = processSingleSale({ ...qSale, syncedFromOffline: true }, role);
        synced.push(out.tx.id);
      }
      saveDb();
      return sendJson(res, 200, { ok: true, syncedCount: synced.length, transactionIds: synced });
    }

    if (pathname === '/api/po/create' && req.method === 'POST') {
      const body = await readBody(req);
      const supplier = db.suppliers.find((s) => s.id === body.supplierId);
      if (!supplier) return sendJson(res, 400, { error: 'Supplier not found.' });
      if (!Array.isArray(body.items) || body.items.length === 0) {
        return sendJson(res, 400, { error: 'PO requires at least one product line.' });
      }
      const items = body.items.map((it) => {
        const p = db.products.find((x) => x.id === it.productId);
        if (!p) throw new Error(`Product ${it.productId} not found.`);
        const qty = Math.max(1, Number(it.requestedQty || it.suggestedQty || 1));
        return {
          productId: p.id,
          name: p.name,
          suggestedQty: Number(it.suggestedQty || qty),
          requestedQty: qty,
          receivedQty: 0,
          unitCost: p.cost
        };
      });
      const newPo = {
        id: `PO-2026-${String(db.purchaseOrders.length + 81).padStart(3, '0')}`,
        supplierId: supplier.id,
        supplierName: supplier.name,
        status: 'draft',
        createdAt: `${db.storeProfile.demoToday}T16:30:00-05:00`,
        createdBy: body.createdBy || (role === 'manager' ? 'Marcia Campbell' : 'Advisory Forecast Suggestion'),
        approvedBy: null,
        receivedAt: null,
        notes: body.notes || 'Draft PO created for Owner/Manager review — no autonomous supplier order placed.',
        items
      };
      db.purchaseOrders.unshift(newPo);
      saveDb();
      return sendJson(res, 201, { ok: true, po: newPo });
    }

    if (pathname === '/api/po/status' && req.method === 'POST') {
      if (role !== 'manager') {
        return sendJson(res, 403, { error: 'Only Owner/Manager can approve or dispatch purchase orders.' });
      }
      const body = await readBody(req);
      const po = db.purchaseOrders.find((p) => p.id === body.poId);
      if (!po) return sendJson(res, 404, { error: 'Purchase order not found.' });
      if (body.status === 'approved') {
        po.status = 'approved';
        po.approvedBy = 'Marcia Campbell';
      } else if (body.status === 'sent') {
        po.status = 'sent';
        if (!po.approvedBy) po.approvedBy = 'Marcia Campbell';
      } else if (body.status === 'cancelled') {
        po.status = 'cancelled';
      }
      saveDb();
      return sendJson(res, 200, { ok: true, po });
    }

    if (pathname === '/api/po/receive' && req.method === 'POST') {
      if (role !== 'manager' && role !== 'clerk') {
        return sendJson(res, 403, { error: 'Only Stock Clerk or Owner/Manager can post supplier deliveries.' });
      }
      const body = await readBody(req);
      const po = db.purchaseOrders.find((p) => p.id === body.poId);
      if (!po) return sendJson(res, 404, { error: 'Purchase order not found.' });
      if (po.status === 'draft') {
        return sendJson(res, 400, { error: 'PO must be approved by Owner/Manager before receiving stock.' });
      }

      const nowIso = `${db.storeProfile.demoToday}T16:45:00-05:00`;
      const receivedLines = Array.isArray(body.items) ? body.items : [];
      let anyAdded = false;

      for (const rLine of receivedLines) {
        const poItem = po.items.find((it) => it.productId === rLine.productId);
        const prod = db.products.find((p) => p.id === rLine.productId);
        const addQty = Math.max(0, Number(rLine.qtyReceivedNow || 0));
        if (poItem && prod && addQty > 0) {
          anyAdded = true;
          poItem.receivedQty += addQty;
          prod.qtyOnHand += addQty;
          if (rLine.newExpiryDate) prod.expiryDate = rLine.newExpiryDate;
          if (rLine.newBatchNo) prod.batchNo = rLine.newBatchNo;

          db.movements.push({
            id: `MOV-${5001 + db.movements.length}`,
            type: 'RECEIVING',
            productId: prod.id,
            productName: prod.name,
            qtyChange: addQty,
            timestamp: nowIso,
            user: role === 'manager' ? 'Marcia Campbell' : 'Andre Daley',
            reason: body.discrepancyNote
              ? `PO Delivery (${po.id}): ${body.discrepancyNote}`
              : `PO Delivery (${po.id})`,
            referenceId: po.id
          });
        }
      }

      if (!anyAdded) {
        return sendJson(res, 400, { error: 'Enter a delivered quantity greater than zero for at least one line.' });
      }

      const allComplete = po.items.every((it) => it.receivedQty >= it.requestedQty);
      po.status = allComplete ? 'received' : 'partially_received';
      po.receivedAt = nowIso;
      if (body.discrepancyNote) po.notes = `${po.notes ? po.notes + ' | ' : ''}${body.discrepancyNote}`;
      saveDb();
      return sendJson(res, 200, { ok: true, po });
    }

    if (pathname === '/api/cycle-count' && req.method === 'POST') {
      if (role !== 'manager' && role !== 'clerk') {
        return sendJson(res, 403, { error: 'Only Stock Clerk or Owner/Manager can submit cycle counts.' });
      }
      const body = await readBody(req);
      const prod = db.products.find((p) => p.id === body.productId);
      if (!prod) return sendJson(res, 404, { error: 'Product not found.' });
      const actualQty = Number(body.actualQty);
      if (!Number.isFinite(actualQty) || actualQty < 0) {
        return sendJson(res, 400, { error: 'Actual counted quantity must be zero or a positive number.' });
      }
      const reason = String(body.reason || '').trim();
      if (!reason) {
        return sendJson(res, 400, { error: 'A variance/count reason is required for audit trail.' });
      }

      const expectedQty = prod.qtyOnHand;
      const variance = actualQty - expectedQty;
      const nowIso = `${db.storeProfile.demoToday}T17:05:00-05:00`;
      const ccId = `CC-${101 + db.cycleCounts.length}`;

      prod.qtyOnHand = actualQty;
      if (variance !== 0) {
        db.movements.push({
          id: `MOV-${5001 + db.movements.length}`,
          type: 'CYCLE_COUNT',
          productId: prod.id,
          productName: prod.name,
          qtyChange: variance,
          timestamp: nowIso,
          user: role === 'manager' ? 'Marcia Campbell' : 'Andre Daley',
          reason: `Cycle Count (${ccId}): ${reason}`,
          referenceId: ccId
        });
      }
      if (prod.qtyOnHand <= prod.minStock) {
        ensureLowStockDraftSuggestion(prod);
      }

      const record = {
        id: ccId,
        date: db.storeProfile.demoToday,
        timestamp: nowIso,
        productId: prod.id,
        productName: prod.name,
        sku: prod.sku,
        expectedQty,
        actualQty,
        variance,
        reason,
        countedBy: role === 'manager' ? 'Marcia Campbell' : 'Andre Daley',
        approvedBy: role === 'manager' ? 'Marcia Campbell' : 'Pending Manager Review',
        status: role === 'manager' || variance === 0 ? 'approved' : 'logged_pending_review'
      };
      db.cycleCounts.unshift(record);
      saveDb();
      return sendJson(res, 201, { ok: true, cycleCount: record, updatedQty: prod.qtyOnHand });
    }

    if (pathname === '/api/expiry-action' && req.method === 'POST') {
      const body = await readBody(req);
      const prod = db.products.find((p) => p.id === body.productId);
      if (!prod) return sendJson(res, 404, { error: 'Product not found.' });
      const actionType = body.actionType; // 'rotate' | 'markdown20' | 'remove_spoilage'
      const nowIso = `${db.storeProfile.demoToday}T17:15:00-05:00`;

      if (actionType === 'markdown20') {
        if (role !== 'manager') {
          return sendJson(res, 403, { error: 'Promotional markdowns require Owner/Manager approval.' });
        }
        prod.markdownOriginalPrice = prod.markdownOriginalPrice || prod.price;
        prod.price = Math.round(prod.markdownOriginalPrice * 0.8);
        saveDb();
        return sendJson(res, 200, { ok: true, message: `Approved 20% quick-sale markdown on ${prod.name}: now J$${prod.price}/${prod.unit}.`, product: prod });
      }

      if (actionType === 'remove_spoilage') {
        if (role !== 'manager') {
          return sendJson(res, 403, { error: 'Spoilage write-offs require Owner/Manager approval.' });
        }
        const removeQty = Math.min(prod.qtyOnHand, Math.max(1, Number(body.qty || 1)));
        if (removeQty <= 0) return sendJson(res, 400, { error: 'No units on hand to remove.' });
        prod.qtyOnHand -= removeQty;
        db.movements.push({
          id: `MOV-${5001 + db.movements.length}`,
          type: 'ADJUSTMENT',
          productId: prod.id,
          productName: prod.name,
          qtyChange: -removeQty,
          timestamp: nowIso,
          user: 'Marcia Campbell',
          reason: `Expiry / Spoilage Removal (${prod.batchNo || 'Batch'})`,
          referenceId: `EXP-${db.movements.length}`
        });
        ensureLowStockDraftSuggestion(prod);
        saveDb();
        return sendJson(res, 200, { ok: true, message: `Removed ${removeQty} ${prod.unit} of ${prod.name} from active stock and logged spoilage movement.`, product: prod });
      }

      // FEFO rotation note (any stock role)
      prod.lastRotatedAt = nowIso;
      saveDb();
      return sendJson(res, 200, { ok: true, message: `Logged FEFO front-facing shelf rotation for ${prod.name} (${prod.batchNo}).`, product: prod });
    }

    if (pathname === '/api/customers' && req.method === 'POST') {
      const body = await readBody(req);
      if (!body.consentGiven) {
        return sendJson(res, 400, { error: 'Explicit customer opt-in consent is required before saving phone/loyalty details.' });
      }
      const name = String(body.name || '').trim();
      const phone = String(body.phone || '').trim();
      if (!name || !phone) {
        return sendJson(res, 400, { error: 'Customer name and +1-876 phone number are required.' });
      }
      const newCus = {
        id: `CUS-${String(db.customers.length + 1).padStart(2, '0')}`,
        name,
        phone,
        consentGiven: true,
        consentDate: db.storeProfile.demoToday,
        loyaltyPoints: 0,
        preference: String(body.preference || 'In-store & WhatsApp pickup').trim(),
        totalOrders: 0
      };
      db.customers.push(newCus);
      saveDb();
      return sendJson(res, 201, { ok: true, customer: newCus });
    }

    if (pathname === '/api/chatbot' && req.method === 'POST') {
      const body = await readBody(req);
      if (body.escalate) {
        const esc = {
          id: `ESC-${301 + db.chatbotEscalations.length}`,
          createdAt: new Date().toISOString(),
          customerContact: String(body.customerContact || 'Anonymous Web Visitor'),
          question: String(body.question || 'Customer requested staff callback'),
          reason: String(body.reason || 'Customer initiated staff handoff'),
          status: 'pending_staff'
        };
        db.chatbotEscalations.unshift(esc);
        saveDb();
        return sendJson(res, 201, { ok: true, escalation: esc });
      }
      const resBot = answerCustomerChat(db, body.message);
      return sendJson(res, 200, resBot);
    }

    if (pathname === '/api/whatsapp/order' && req.method === 'POST') {
      const body = await readBody(req);
      if (!body.consentOptIn) {
        return sendJson(res, 400, { error: 'Please tick the opt-in consent box so staff can message your pickup confirmation.' });
      }
      const customerName = String(body.customerName || '').trim();
      const customerPhone = String(body.customerPhone || '').trim();
      if (!customerName || !customerPhone) {
        return sendJson(res, 400, { error: 'Customer name and phone number are required for pickup coordination.' });
      }
      const rawItems = Array.isArray(body.items) ? body.items : [];
      if (rawItems.length === 0) {
        return sendJson(res, 400, { error: 'Add at least one grocery item to submit a pickup pre-order.' });
      }

      const builtItems = [];
      let estimatedTotal = 0;
      const stockWarnings = [];
      for (const it of rawItems) {
        const p = db.products.find((x) => x.id === it.productId && x.active);
        if (!p) continue;
        const qty = Math.max(1, Number(it.qty || 1));
        builtItems.push({ productId: p.id, name: p.name, qty, unitPrice: p.price, unit: p.unit });
        estimatedTotal += p.price * qty;
        if (p.qtyOnHand < qty) {
          stockWarnings.push(`${p.name}: requested ${qty}, demo stock shows ${p.qtyOnHand}`);
        } else if (p.qtyOnHand <= p.minStock) {
          stockWarnings.push(`${p.name}: low stock (${p.qtyOnHand} left)`);
        }
      }

      const orderId = `WA-${1041 + db.whatsappOrders.length}`;
      const pickupWindow = String(body.pickupWindow || 'Today · Within 60 mins');
      const botNote = stockWarnings.length > 0
        ? `Pre-order ${orderId} logged (Est. J$${estimatedTotal.toLocaleString()}). Stock check flag: ${stockWarnings.join('; ')} — counter staff will confirm before you head over.`
        : `Pre-order ${orderId} logged (Est. J$${estimatedTotal.toLocaleString()}). All items currently show available in demo stock; handed off to counter staff to pack for ${pickupWindow}.`;

      const order = {
        id: orderId,
        customerName,
        customerPhone,
        consentOptIn: true,
        createdAt: new Date().toISOString(),
        pickupWindow,
        status: 'pending_staff_review',
        assignedStaff: 'Unassigned (Counter Queue)',
        notes: String(body.notes || 'Submitted via Simulated WhatsApp / Website Pre-Order flow'),
        items: builtItems,
        estimatedTotal,
        transcript: [
          { sender: 'customer', time: 'Just now', text: `Pre-order request for ${customerName} (${pickupWindow}): ${builtItems.map((i) => `${i.qty}× ${i.name}`).join(', ')}` },
          { sender: 'bot', time: 'Just now', text: `[Simulated WhatsApp Sandbox] ${botNote}` }
        ]
      };
      db.whatsappOrders.unshift(order);
      saveDb();
      return sendJson(res, 201, { ok: true, order, botNote });
    }

    if (pathname === '/api/whatsapp/status' && req.method === 'POST') {
      const body = await readBody(req);
      const order = db.whatsappOrders.find((w) => w.id === body.orderId);
      if (!order) return sendJson(res, 404, { error: 'WhatsApp pre-order not found.' });
      if (body.status) order.status = body.status;
      if (body.assignedStaff) order.assignedStaff = body.assignedStaff;
      if (body.staffReply) {
        order.transcript.push({
          sender: 'staff',
          time: 'Staff update',
          text: String(body.staffReply)
        });
      }
      saveDb();
      return sendJson(res, 200, { ok: true, order });
    }

    if (pathname === '/api/reset' && req.method === 'POST') {
      db = generateSeedDatabase();
      saveDb();
      return sendJson(res, 200, { ok: true, message: 'Demo database reset to clean initial 28-day Jamaican dataset.' });
    }

    // Serve markdown docs cleanly at /docs/<filename> so links in /hub/ work directly in browser too!
    if (pathname.startsWith('/docs/')) {
      const relDoc = pathname.slice('/docs/'.length);
      const safeDoc = path.normalize(relDoc).replace(/^(\.\.(\/|\\|$))+/, '');
      const docFile = path.join(DOCS_DIR, safeDoc);
      if (fs.existsSync(docFile) && fs.statSync(docFile).isFile()) {
        res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8' });
        return res.end(fs.readFileSync(docFile));
      }
    }

    // --- STATIC FILE SERVING FROM public/ ---
    let relPath = pathname === '/' ? '/index.html' : pathname;
    if (relPath.endsWith('/')) relPath += 'index.html';
    const safePath = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, '');
    let filePath = path.join(PUBLIC_DIR, safePath);

    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    }

    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('404 Not Found');
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    sendJson(res, 400, { error: err.message || 'Unexpected error' });
  }
});

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  server.listen(PORT, () => {
    console.log(`Island Fresh Modernization Server running at http://localhost:${PORT}`);
    console.log(`  • Public Website & AI Chatbot : http://localhost:${PORT}/`);
    console.log(`  • Store Operations App (POS)  : http://localhost:${PORT}/app/`);
    console.log(`  • WhatsApp Business Sandbox   : http://localhost:${PORT}/whatsapp/`);
    console.log(`  • Symposium Slide Deck        : http://localhost:${PORT}/slides/`);
    console.log(`  • Evaluator Launchpad Hub     : http://localhost:${PORT}/hub/`);
  });
}

export { server };
