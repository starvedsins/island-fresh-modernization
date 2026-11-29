// Unified Island Fresh Data & Sync Client (Server + Serverless GitHub Pages Compatible!)
// - When served by `node server.mjs` (local or Render/Railway), uses live `/api/*` REST endpoints.
// - When hosted statically on GitHub Pages (`starvedsins.github.io/...`), executes identical
//   POS, Inventory, PO Approval, Partial Receiving, Cycle Count, Expiry, Chatbot, WhatsApp,
//   and Analytics/Forecasting logic in browser localStorage + BroadcastChannel!

(() => {
  const CHANNEL_NAME = 'island_fresh_sync_v1';
  const LOCAL_DB_KEY = 'island_fresh_live_db_v2';
  const OFFLINE_QUEUE_KEY = 'island_fresh_offline_pos_queue_v1';
  const OFFLINE_MODE_KEY = 'island_fresh_simulated_offline_v1';
  const ROLE_KEY = 'island_fresh_active_role_v1';
  const PICKUP_DRAFT_KEY = 'island_fresh_pickup_slip_v1';

  // Resolve project root relative to wherever store-client.js was loaded from
  const scriptEl = document.currentScript;
  const ROOT_PREFIX = scriptEl && scriptEl.src
    ? new URL('..', scriptEl.src).href.replace(/\/$/, '')
    : '';

  function resolveApiUrl(apiPath) {
    if (!ROOT_PREFIX) return apiPath;
    return `${ROOT_PREFIX}${apiPath}`;
  }

  const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;
  const listeners = new Set();

  if (bc) {
    bc.onmessage = (ev) => {
      for (const fn of listeners) {
        try { fn(ev.data); } catch {}
      }
    };
  }

  function notifyPeers(eventType, detail = {}) {
    const payload = { eventType, detail, ts: Date.now() };
    if (bc) {
      try { bc.postMessage(payload); } catch {}
    }
    for (const fn of listeners) {
      try { fn(payload); } catch {}
    }
  }

  function getRole() {
    try { return localStorage.getItem(ROLE_KEY) || 'manager'; } catch { return 'manager'; }
  }

  function setRole(role) {
    try { localStorage.setItem(ROLE_KEY, role); } catch {}
    notifyPeers('role_changed', { role });
  }

  function isOfflineSimulated() {
    try { return localStorage.getItem(OFFLINE_MODE_KEY) === '1'; } catch { return false; }
  }

  function setOfflineSimulated(flag) {
    try { localStorage.setItem(OFFLINE_MODE_KEY, flag ? '1' : '0'); } catch {}
    notifyPeers('offline_mode_changed', { offline: Boolean(flag) });
  }

  function getOfflineQueue() {
    try { return JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]'); } catch { return []; }
  }

  function setOfflineQueue(arr) {
    try { localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(arr)); } catch {}
  }

  function getPickupSlip() {
    try { return JSON.parse(localStorage.getItem(PICKUP_DRAFT_KEY) || '[]'); } catch { return []; }
  }

  function setPickupSlip(items) {
    try { localStorage.setItem(PICKUP_DRAFT_KEY, JSON.stringify(items)); } catch {}
    notifyPeers('pickup_slip_updated', { count: items.length });
  }

  // --- LOCAL SERVERLESS ENGINE (Used automatically on GitHub Pages when /api/* is absent) ---
  function getLocalDb() {
    try {
      const saved = JSON.parse(localStorage.getItem(LOCAL_DB_KEY) || 'null');
      if (saved && Array.isArray(saved.products)) return saved;
    } catch {}
    if (window.__ISLAND_FRESH_SEED__?.db) {
      const fresh = JSON.parse(JSON.stringify(window.__ISLAND_FRESH_SEED__.db));
      try { localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(fresh)); } catch {}
      return fresh;
    }
    throw new Error('Seed database not loaded.');
  }

  function saveLocalDb(dbObj) {
    try { localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(dbObj)); } catch {}
  }

  function redactDb(rawDb, role) {
    const clone = JSON.parse(JSON.stringify(rawDb));
    if (role !== 'manager') {
      clone.products = clone.products.map(({ cost, ...r }) => r);
      clone.transactions = clone.transactions.map(({ costTotal, lineItems, ...r }) => ({
        ...r,
        lineItems: lineItems.map(({ unitCost, ...li }) => li)
      }));
      clone.purchaseOrders = clone.purchaseOrders.map((po) => ({
        ...po,
        items: po.items.map(({ unitCost, ...it }) => it)
      }));
      clone.suppliers = clone.suppliers.map(({ balanceJmd, ...s }) => s);
    }
    return clone;
  }

  function daysUntilExpiry(expiryIso, refDate) {
    if (!expiryIso) return null;
    const a = new Date(`${expiryIso}T00:00:00Z`).getTime();
    const b = new Date(`${refDate}T00:00:00Z`).getTime();
    return Math.round((a - b) / 86400000);
  }

  function computeLocalAnalytics(rawDb, { days = 28, category = 'all', role = 'manager' } = {}) {
    const isManager = role === 'manager';
    const refIso = rawDb.storeProfile.demoToday;
    const refMs = new Date(`${refIso}T23:59:59Z`).getTime();
    const cutoffMs = days === 1
      ? new Date(`${refIso}T00:00:00Z`).getTime()
      : refMs - (days - 1) * 86400000;
    const prodMap = new Map(rawDb.products.map((p) => [p.id, p]));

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

    const dailyMap = new Map();
    for (let d = days - 1; d >= 0; d--) {
      const dt = new Date(new Date(`${refIso}T12:00:00Z`).getTime() - d * 86400000);
      const iso = dt.toISOString().slice(0, 10);
      if (dt.getUTCDay() !== 0 || iso === refIso) {
        dailyMap.set(iso, { date: iso, revenue: 0, txCount: 0, units: 0 });
      }
    }
    for (const tx of filteredTx) {
      if (!dailyMap.has(tx.date)) dailyMap.set(tx.date, { date: tx.date, revenue: 0, txCount: 0, units: 0 });
      const b = dailyMap.get(tx.date);
      b.revenue += tx.filteredRevenue;
      b.txCount += 1;
      b.units += tx.lineItems.reduce((s, li) => s + li.qty, 0);
    }
    const dailySeries = [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date));

    const perfMap = new Map();
    for (const p of rawDb.products) {
      if (!p.active || (category !== 'all' && p.category !== category)) continue;
      perfMap.set(p.id, {
        productId: p.id, sku: p.sku, name: p.name, category: p.category, unit: p.unit,
        qtyOnHand: p.qtyOnHand, minStock: p.minStock, price: p.price,
        ...(isManager ? { cost: p.cost, costOfSales: 0, grossProfit: 0 } : {}),
        unitsSold: 0, revenue: 0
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
        return { ...item, ...(isManager ? { tiedUpCostJmd: p.qtyOnHand * p.cost } : {}), retailValueOnShelfJmd: p.qtyOnHand * p.price };
      });

    const catAgg = new Map();
    for (const item of allPerf) {
      if (!catAgg.has(item.category)) catAgg.set(item.category, { category: item.category, revenue: 0, unitsSold: 0, skuCount: 0, lowStockCount: 0 });
      const c = catAgg.get(item.category);
      c.revenue += item.revenue;
      c.unitsSold += item.unitsSold;
      c.skuCount += 1;
      if (item.qtyOnHand <= item.minStock) c.lowStockCount += 1;
    }
    const categoryBreakdown = [...catAgg.values()].sort((a, b) => b.revenue - a.revenue);

    const lowStockItems = rawDb.products
      .filter((p) => p.active && p.qtyOnHand <= p.minStock && (category === 'all' || p.category === category))
      .map((p) => ({
        id: p.id, sku: p.sku, name: p.name, category: p.category, unit: p.unit,
        qtyOnHand: p.qtyOnHand, minStock: p.minStock, targetStock: p.targetStock,
        shortfallToTarget: Math.max(0, p.targetStock - p.qtyOnHand),
        supplierId: p.supplierId,
        supplierName: rawDb.suppliers.find((s) => s.id === p.supplierId)?.name || p.supplierId,
        ...(isManager ? { estimatedOrderCostJmd: Math.max(0, p.targetStock - p.qtyOnHand) * p.cost } : {})
      }));

    const expiryRiskItems = rawDb.products
      .filter((p) => p.active && p.expiryDate && (category === 'all' || p.category === category))
      .map((p) => {
        const daysLeft = daysUntilExpiry(p.expiryDate, refIso);
        const recommendedAction = daysLeft <= 0
          ? 'Remove from shelf immediately & log spoilage adjustment (Owner review)'
          : daysLeft <= 3
            ? 'Propose 20% quick-sale markdown (requires Manager approval) or culinary bundle'
            : daysLeft <= 7
              ? 'Front-face batch (FEFO) & highlight on daily counter board'
              : 'Verify shelf rotation before next supplier PO';
        return {
          id: p.id, sku: p.sku, name: p.name, category: p.category, batchNo: p.batchNo,
          expiryDate: p.expiryDate, daysLeft, qtyOnHand: p.qtyOnHand, unit: p.unit,
          retailAtRiskJmd: p.qtyOnHand * p.price,
          ...(isManager ? { costAtRiskJmd: p.qtyOnHand * p.cost } : {}),
          recommendedAction
        };
      })
      .filter((x) => x.daysLeft <= 14)
      .sort((a, b) => a.daysLeft - b.daysLeft);

    const totalExpected = rawDb.cycleCounts.reduce((s, c) => s + c.expectedQty, 0);
    const totalAbsVar = rawDb.cycleCounts.reduce((s, c) => s + Math.abs(c.variance), 0);
    const cycleCountAccuracyPct = totalExpected > 0 ? +(((totalExpected - totalAbsVar) / totalExpected) * 100).toFixed(1) : 100;

    // Reuse seeded forecasts/ABC/market-basket refreshed with current qtyOnHand
    const baseAn = window.__ISLAND_FRESH_SEED__?.analytics || {};
    const forecasts = (baseAn.forecasts || []).map((f) => {
      const p = prodMap.get(f.productId);
      if (!p) return f;
      const daysOfCover = f.weightedDailyRate > 0 ? +(p.qtyOnHand / f.weightedDailyRate).toFixed(1) : 99;
      const safety = Math.ceil(f.weightedDailyRate * f.leadDays) + Math.ceil(p.minStock * 0.5);
      const rawNeed = f.predictedNext6Days + safety - p.qtyOnHand;
      const recQty = rawNeed > 0 ? Math.max(rawNeed, p.qtyOnHand <= p.minStock ? p.targetStock - p.qtyOnHand : rawNeed) : 0;
      const priority = (p.qtyOnHand <= p.minStock || daysOfCover <= f.leadDays + 1)
        ? 'High — Reorder Now'
        : (daysOfCover <= 5.5 || recQty > 0) ? 'Medium — Review This Week' : 'Sufficient Cover';
      return {
        ...f,
        qtyOnHand: p.qtyOnHand,
        daysOfCover,
        recommendedReorderQty: recQty,
        ...(isManager ? { estimatedOrderCostJmd: recQty * p.cost } : { estimatedOrderCostJmd: undefined }),
        priority
      };
    });

    return {
      timeframeDays: days,
      categoryFilter: category,
      referenceDate: refIso,
      kpis: {
        totalRevenue, txCount, avgBasket,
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
      abcAnalysis: baseAn.abcAnalysis || [],
      marketBasketPairs: baseAn.marketBasketPairs || [],
      forecasts,
      insights: baseAn.insights || []
    };
  }

  function ensureLocalDraftPo(localDb, prod) {
    if (!prod.active || prod.qtyOnHand > prod.minStock) return null;
    const open = localDb.purchaseOrders.find(
      (po) => ['draft', 'approved', 'sent', 'partially_received'].includes(po.status) && po.items.some((i) => i.productId === prod.id)
    );
    if (open) return open;
    const sup = localDb.suppliers.find((s) => s.id === prod.supplierId);
    const qty = Math.max(prod.minStock, prod.targetStock - prod.qtyOnHand);
    const po = {
      id: `PO-2026-${String(localDb.purchaseOrders.length + 81).padStart(3, '0')}`,
      supplierId: prod.supplierId,
      supplierName: sup ? sup.name : prod.supplierId,
      status: 'draft',
      createdAt: new Date().toISOString(),
      createdBy: 'Low-Stock Threshold Trigger (Advisory)',
      approvedBy: null,
      receivedAt: null,
      notes: `Auto-drafted when ${prod.name} reached ${prod.qtyOnHand} ${prod.unit} (min ${prod.minStock}). Pending Owner approval.`,
      items: [{ productId: prod.id, name: prod.name, suggestedQty: qty, requestedQty: qty, receivedQty: 0, unitCost: prod.cost }]
    };
    localDb.purchaseOrders.unshift(po);
    return po;
  }

  function handleLocalMutation(path, method, body = {}, role = getRole()) {
    const localDb = getLocalDb();

    if (path.startsWith('/api/reset')) {
      const fresh = JSON.parse(JSON.stringify(window.__ISLAND_FRESH_SEED__.db));
      saveLocalDb(fresh);
      return { ok: true };
    }

    if (path.startsWith('/api/sales/sync')) {
      const queued = Array.isArray(body.queuedSales) ? body.queuedSales : [];
      for (const q of queued) {
        handleLocalMutation('/api/sales', 'POST', { ...q, syncedFromOffline: true }, role);
      }
      return { ok: true, syncedCount: queued.length };
    }

    if (path === '/api/sales') {
      const items = body.items || [];
      for (const it of items) {
        const p = localDb.products.find((x) => x.id === it.productId);
        if (!p || !p.active) throw new Error('Product unavailable.');
        if (p.qtyOnHand - Number(it.qty) < 0 && !(role === 'manager' && body.allowNegativeOverride)) {
          throw new Error(`Insufficient stock for ${p.name}: ${p.qtyOnHand} on hand. Manager override required.`);
        }
      }
      const txId = `TX-${1001 + localDb.transactions.length}`;
      const nowIso = `${localDb.storeProfile.demoToday}T16:${String(10 + (localDb.transactions.length % 48)).padStart(2, '0')}:00-05:00`;
      const lineItems = [];
      let subtotal = 0;
      let costTotal = 0;
      const triggeredLowStock = [];
      const draftedPos = [];

      for (const it of items) {
        const p = localDb.products.find((x) => x.id === it.productId);
        const qty = Number(it.qty);
        const lineTotal = p.price * qty;
        subtotal += lineTotal;
        costTotal += p.cost * qty;
        p.qtyOnHand -= qty;
        lineItems.push({ productId: p.id, sku: p.sku, name: p.name, unit: p.unit, qty, unitPrice: p.price, unitCost: p.cost, lineTotal });
        localDb.movements.push({
          id: `MOV-${5001 + localDb.movements.length}`,
          type: 'SALE',
          productId: p.id,
          productName: p.name,
          qtyChange: -qty,
          timestamp: nowIso,
          user: body.cashier || (role === 'manager' ? 'Marcia Campbell' : 'Keisha Brown'),
          reason: body.syncedFromOffline ? 'Offline Queue Sync Checkout' : `POS Checkout (${body.paymentType || 'Cash (JMD)'})`,
          referenceId: txId
        });
        if (p.qtyOnHand <= p.minStock) {
          triggeredLowStock.push({ id: p.id, name: p.name, qtyOnHand: p.qtyOnHand, minStock: p.minStock, unit: p.unit });
          const dPo = ensureLocalDraftPo(localDb, p);
          if (dPo && !draftedPos.some((d) => d.id === dPo.id)) draftedPos.push({ id: dPo.id, status: dPo.status });
        }
      }
      if (body.whatsappOrderId) {
        const w = localDb.whatsappOrders.find((x) => x.id === body.whatsappOrderId);
        if (w) { w.status = 'completed_pos'; w.completedTxId = txId; }
      }
      const customer = body.customerId ? localDb.customers.find((c) => c.id === body.customerId) : null;
      const tx = {
        id: txId,
        receiptNo: `IF-20261128-${String(localDb.transactions.length + 1).padStart(3, '0')}`,
        date: localDb.storeProfile.demoToday,
        time: nowIso.slice(11, 16),
        timestamp: nowIso,
        cashier: body.cashier || (role === 'manager' ? 'Marcia Campbell' : 'Keisha Brown'),
        customerId: customer?.id || null,
        customerName: customer?.name || 'Walk-in Customer',
        lineItems,
        subtotal,
        discount: 0,
        taxIncludedNote: 'Shelf price incl. GCT where applicable',
        total: subtotal,
        costTotal,
        paymentType: body.paymentType || 'Cash (JMD)',
        syncedFromOffline: Boolean(body.syncedFromOffline)
      };
      localDb.transactions.push(tx);
      saveLocalDb(localDb);
      return { ok: true, transaction: tx, triggeredLowStock, draftedPos };
    }

    if (path === '/api/po/create') {
      const sup = localDb.suppliers.find((s) => s.id === body.supplierId);
      const items = (body.items || []).map((it) => {
        const p = localDb.products.find((x) => x.id === it.productId);
        const qty = Math.max(1, Number(it.requestedQty || it.suggestedQty || 1));
        return { productId: p.id, name: p.name, suggestedQty: qty, requestedQty: qty, receivedQty: 0, unitCost: p.cost };
      });
      const po = {
        id: `PO-2026-${String(localDb.purchaseOrders.length + 81).padStart(3, '0')}`,
        supplierId: sup.id,
        supplierName: sup.name,
        status: 'draft',
        createdAt: `${localDb.storeProfile.demoToday}T16:30:00-05:00`,
        createdBy: body.createdBy || 'Advisory Suggestion',
        approvedBy: null,
        receivedAt: null,
        notes: body.notes || 'Pending Owner approval.',
        items
      };
      localDb.purchaseOrders.unshift(po);
      saveLocalDb(localDb);
      return { ok: true, po };
    }

    if (path === '/api/po/status') {
      if (role !== 'manager') throw new Error('Only Owner/Manager can approve purchase orders.');
      const po = localDb.purchaseOrders.find((p) => p.id === body.poId);
      po.status = body.status;
      po.approvedBy = 'Marcia Campbell';
      saveLocalDb(localDb);
      return { ok: true, po };
    }

    if (path === '/api/po/receive') {
      if (role !== 'manager' && role !== 'clerk') throw new Error('Only Stock Clerk or Manager can receive deliveries.');
      const po = localDb.purchaseOrders.find((p) => p.id === body.poId);
      if (po.status === 'draft') throw new Error('Approve Draft PO before receiving stock.');
      const nowIso = `${localDb.storeProfile.demoToday}T16:45:00-05:00`;
      for (const rLine of body.items || []) {
        const poIt = po.items.find((i) => i.productId === rLine.productId);
        const prod = localDb.products.find((p) => p.id === rLine.productId);
        const add = Math.max(0, Number(rLine.qtyReceivedNow || 0));
        if (poIt && prod && add > 0) {
          poIt.receivedQty += add;
          prod.qtyOnHand += add;
          if (rLine.newExpiryDate) prod.expiryDate = rLine.newExpiryDate;
          localDb.movements.push({
            id: `MOV-${5001 + localDb.movements.length}`,
            type: 'RECEIVING',
            productId: prod.id,
            productName: prod.name,
            qtyChange: add,
            timestamp: nowIso,
            user: role === 'manager' ? 'Marcia Campbell' : 'Andre Daley',
            reason: body.discrepancyNote ? `PO Delivery (${po.id}): ${body.discrepancyNote}` : `PO Delivery (${po.id})`,
            referenceId: po.id
          });
        }
      }
      po.status = po.items.every((i) => i.receivedQty >= i.requestedQty) ? 'received' : 'partially_received';
      po.receivedAt = nowIso;
      saveLocalDb(localDb);
      return { ok: true, po };
    }

    if (path === '/api/cycle-count') {
      const prod = localDb.products.find((p) => p.id === body.productId);
      const actualQty = Number(body.actualQty);
      const expectedQty = prod.qtyOnHand;
      const variance = actualQty - expectedQty;
      const ccId = `CC-${101 + localDb.cycleCounts.length}`;
      prod.qtyOnHand = actualQty;
      if (variance !== 0) {
        localDb.movements.push({
          id: `MOV-${5001 + localDb.movements.length}`,
          type: 'CYCLE_COUNT',
          productId: prod.id,
          productName: prod.name,
          qtyChange: variance,
          timestamp: `${localDb.storeProfile.demoToday}T17:05:00-05:00`,
          user: role === 'manager' ? 'Marcia Campbell' : 'Andre Daley',
          reason: `Cycle Count (${ccId}): ${body.reason}`,
          referenceId: ccId
        });
      }
      const rec = { id: ccId, date: localDb.storeProfile.demoToday, productId: prod.id, productName: prod.name, sku: prod.sku, expectedQty, actualQty, variance, reason: body.reason, status: 'approved' };
      localDb.cycleCounts.unshift(rec);
      saveLocalDb(localDb);
      return { ok: true, cycleCount: rec, updatedQty: prod.qtyOnHand };
    }

    if (path === '/api/expiry-action') {
      const prod = localDb.products.find((p) => p.id === body.productId);
      if (body.actionType === 'markdown20') {
        if (role !== 'manager') throw new Error('Markdowns require Owner/Manager approval.');
        prod.markdownOriginalPrice = prod.markdownOriginalPrice || prod.price;
        prod.price = Math.round(prod.markdownOriginalPrice * 0.8);
        saveLocalDb(localDb);
        return { ok: true, message: `Approved 20% quick-sale markdown on ${prod.name}: now J$${prod.price}/${prod.unit}.` };
      }
      if (body.actionType === 'remove_spoilage') {
        if (role !== 'manager') throw new Error('Spoilage write-offs require Owner/Manager approval.');
        if (prod.qtyOnHand > 0) prod.qtyOnHand -= 1;
        saveLocalDb(localDb);
        return { ok: true, message: `Removed 1 ${prod.unit} of ${prod.name} and logged spoilage.` };
      }
      return { ok: true, message: `Logged FEFO shelf rotation for ${prod.name}.` };
    }

    if (path === '/api/customers') {
      if (!body.consentGiven) throw new Error('Explicit customer opt-in consent is required.');
      const customer = { id: `CUS-${String(localDb.customers.length + 1).padStart(2, '0')}`, name: body.name, phone: body.phone, consentGiven: true, loyaltyPoints: 0, preference: body.preference || '' };
      localDb.customers.push(customer);
      saveLocalDb(localDb);
      return { ok: true, customer };
    }

    if (path === '/api/whatsapp/order') {
      if (!body.consentOptIn) throw new Error('Tick opt-in consent before submitting phone number.');
      const built = (body.items || []).map((it) => {
        const p = localDb.products.find((x) => x.id === it.productId) || it;
        return { productId: p.id || it.productId, name: p.name, qty: Number(it.qty || 1), unitPrice: p.price || 0, unit: p.unit || 'unit' };
      });
      const estimatedTotal = built.reduce((s, i) => s + i.qty * i.unitPrice, 0);
      const order = {
        id: `WA-${1041 + localDb.whatsappOrders.length}`,
        customerName: body.customerName,
        customerPhone: body.customerPhone,
        consentOptIn: true,
        createdAt: new Date().toISOString(),
        pickupWindow: body.pickupWindow || 'Today · Within 45 mins',
        status: 'pending_staff_review',
        assignedStaff: 'Unassigned (Counter Queue)',
        items: built,
        estimatedTotal,
        transcript: []
      };
      localDb.whatsappOrders.unshift(order);
      saveLocalDb(localDb);
      return { ok: true, order, botNote: `Pre-order ${order.id} logged (Est. J$${estimatedTotal.toLocaleString()}) and sent to Burke Rd Staff Queue.` };
    }

    if (path === '/api/whatsapp/status') {
      const ord = localDb.whatsappOrders.find((w) => w.id === body.orderId);
      if (ord) {
        if (body.status) ord.status = body.status;
        if (body.assignedStaff) ord.assignedStaff = body.assignedStaff;
        saveLocalDb(localDb);
      }
      return { ok: true, order: ord };
    }

    throw new Error(`Unhandled path: ${path}`);
  }

  function answerLocalChatbot(localDb, rawMessage = '') {
    const msg = String(rawMessage || '').trim();
    const q = msg.toLowerCase();
    const escRules = [
      { kw: ['credit', 'trust', '30-day', 'invoice'], reason: 'Store credit terms require Owner/Manager approval.' },
      { kw: ['deliver', 'delivery', 'courier', 'kingston', 'portmore'], reason: 'Island Fresh offers in-store shopping and Burke Road counter pickup pre-orders only.' },
      { kw: ['medicine', 'prescription', 'painkiller', 'pharmacy'], reason: 'Medical and pharmacy items are outside our grocery catalogue.' },
      { kw: ['refund', 'complaint', 'manager', 'staff'], reason: 'Customer service adjustments are routed directly to counter staff.' }
    ];
    for (const r of escRules) {
      if (r.kw.some((k) => q.includes(k))) {
        return {
          reply: `I cannot confirm or process that automatically: ${r.reason} Would you like to log a callback note for counter staff?`,
          confidence: 'fallback_escalation',
          escalateSuggested: true,
          matchedProducts: []
        };
      }
    }
    if (/(hour|open|close|sunday|time)/.test(q)) {
      return { reply: `Island Fresh is open ${localDb.storeProfile.hours} at ${localDb.storeProfile.address}.`, confidence: 'grounded', escalateSuggested: false, matchedProducts: [] };
    }
    if (/(where|address|location|burke|spanish town|phone)/.test(q) && !/(have|stock|price|how much)/.test(q)) {
      return { reply: `We are at ${localDb.storeProfile.address}. Phone / Simulated WhatsApp: ${localDb.storeProfile.phone}.`, confidence: 'grounded', escalateSuggested: false, matchedProducts: [] };
    }
    if (/(pre-order|preorder|whatsapp|how to order|pickup)/.test(q) && !/(have|stock|ackee|flour|rice|milk|bread)/.test(q)) {
      return { reply: 'To place a Burke Road Pickup Pre-Order: (1) Clip items in our Aisles or WhatsApp Sandbox, (2) Pick a window & tick opt-in phone consent, (3) Staff confirm shelf stock & pack your bag — pay Cash, Card, or Lynk at pickup.', confidence: 'grounded', escalateSuggested: false, matchedProducts: [] };
    }
    const stop = new Set(['do', 'you', 'have', 'any', 'in', 'stock', 'how', 'much', 'is', 'are', 'for', 'the', 'price', 'cost', 'sell', 'today']);
    const tokens = q.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length >= 3 && !stop.has(w));
    if (tokens.length > 0) {
      const scored = [];
      for (const p of localDb.products) {
        if (!p.active) continue;
        const words = `${p.name} ${p.sku} ${p.unit}`.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/);
        let hits = 0;
        for (const tok of tokens) {
          const stem = tok.endsWith('s') && tok.length > 4 ? tok.slice(0, -1) : tok;
          if (words.some((hw) => hw === tok || hw === stem || (stem.length >= 4 && hw.startsWith(stem)))) hits += 1;
        }
        if (hits > 0) scored.push({ p, hits });
      }
      scored.sort((a, b) => b.hits - a.hits);
      const top = scored.slice(0, 4).map((s) => s.p);
      if (top.length > 0) {
        const lines = top.map((p) => `• ${p.name}: J$${p.price.toLocaleString()} / ${p.unit} — ${p.qtyOnHand <= 0 ? 'OUT OF STOCK' : p.qtyOnHand <= p.minStock ? `LOW STOCK (${p.qtyOnHand} left)` : `In Stock (${p.qtyOnHand} ${p.unit})`}`);
        return {
          reply: `Live demo inventory:\n${lines.join('\n')}\nNote: Quantities come from our shared demo POS ledger and can change in-store.`,
          confidence: 'grounded_inventory',
          escalateSuggested: false,
          matchedProducts: top
        };
      }
    }
    return {
      reply: `I don't see a verified match for "${msg}" in our active 42-item demo catalogue, and I never guess prices or stock. Click "Log Staff Handoff" below so Marcia or Keisha can assist.`,
      confidence: 'fallback_uncertainty',
      escalateSuggested: true,
      matchedProducts: []
    };
  }

  // --- NETWORK WITH AUTOMATIC SERVERLESS FALLBACK ---
  async function apiFetch(path, options = {}) {
    const role = options.role || getRole();
    try {
      const res = await fetch(resolveApiUrl(path), {
        method: options.method || 'GET',
        headers: {
          'Content-Type': 'application/json',
          'X-Store-Role': role,
          ...(options.headers || {})
        },
        body: options.body ? JSON.stringify(options.body) : undefined
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        // Static host (e.g. GitHub Pages 404 HTML) -> execute in local serverless engine!
        return handleLocalMutation(path, options.method || 'GET', options.body, role);
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
      return data;
    } catch (err) {
      if (err.message && /Only Owner|Insufficient stock|Explicit|Tick opt-in|Approve Draft|Markdowns|Spoilage/.test(err.message)) {
        throw err;
      }
      return handleLocalMutation(path, options.method || 'GET', options.body, role);
    }
  }

  async function loadState({ days = 28, category = 'all', role = getRole() } = {}) {
    if (!isOfflineSimulated()) {
      try {
        const res = await fetch(resolveApiUrl(`/api/state?days=${encodeURIComponent(days)}&category=${encodeURIComponent(category)}`), {
          headers: { 'X-Store-Role': role }
        });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          const out = await res.json();
          saveLocalDb(out.db);
          return { ...out, source: 'live_api' };
        }
      } catch {}
    }
    const localDb = getLocalDb();
    const analytics = computeLocalAnalytics(localDb, { days, category, role });
    return {
      db: redactDb(localDb, role),
      analytics,
      source: isOfflineSimulated() ? 'offline_cache' : 'browser_live_db'
    };
  }

  async function submitSale(salePayload) {
    const role = getRole();
    if (isOfflineSimulated()) {
      const q = getOfflineQueue();
      const offlineId = `OFF-${Date.now().toString().slice(-5)}`;
      q.push({
        ...salePayload,
        offlineQueueId: offlineId,
        offlineCreatedAt: `2026-11-28T17:${String(10 + q.length).padStart(2, '0')}:00-05:00`
      });
      setOfflineQueue(q);
      const localDb = getLocalDb();
      for (const it of salePayload.items) {
        const p = localDb.products.find((x) => x.id === it.productId);
        if (p) p.qtyOnHand -= Number(it.qty);
      }
      saveLocalDb(localDb);
      notifyPeers('offline_sale_queued', { offlineId, queueLength: q.length });
      return {
        ok: true,
        queuedOffline: true,
        transaction: {
          id: offlineId,
          receiptNo: `OFFLINE-${offlineId}`,
          date: '2026-11-28',
          time: 'Queued Offline',
          cashier: salePayload.cashier || (role === 'manager' ? 'Marcia Campbell' : 'Keisha Brown'),
          customerName: 'Walk-in (Offline Queue)',
          paymentType: salePayload.paymentType || 'Cash (JMD)',
          lineItems: salePayload.itemsWithDetails || salePayload.items,
          subtotal: salePayload.computedTotal || 0,
          total: salePayload.computedTotal || 0,
          taxIncludedNote: 'CAPTURED OFFLINE · Pending Sync'
        },
        triggeredLowStock: [],
        draftedPos: []
      };
    }

    const res = await apiFetch('/api/sales', { method: 'POST', body: salePayload, role });
    notifyPeers('sale_completed', { txId: res.transaction.id });
    return res;
  }

  async function syncOfflineSales() {
    const q = getOfflineQueue();
    if (q.length === 0) return { ok: true, syncedCount: 0 };
    setOfflineSimulated(false);
    const res = await apiFetch('/api/sales/sync', { method: 'POST', body: { queuedSales: q } });
    setOfflineQueue([]);
    notifyPeers('offline_queue_synced', { syncedCount: res.syncedCount });
    return res;
  }

  async function askChatbot(message, options = {}) {
    try {
      const res = await fetch(resolveApiUrl('/api/chatbot'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, ...options })
      });
      if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
        const data = await res.json();
        if (options.escalate) notifyPeers('chatbot_escalated', {});
        return data;
      }
    } catch {}
    const localDb = getLocalDb();
    if (options.escalate) {
      const esc = {
        id: `ESC-${301 + (localDb.chatbotEscalations || []).length}`,
        createdAt: new Date().toISOString(),
        customerContact: options.customerContact || 'Web Visitor',
        question: options.question || 'Staff follow-up requested',
        reason: options.reason || 'Customer initiated staff handoff',
        status: 'pending_staff'
      };
      localDb.chatbotEscalations = [esc, ...(localDb.chatbotEscalations || [])];
      saveLocalDb(localDb);
      notifyPeers('chatbot_escalated', {});
      return { ok: true, escalation: esc };
    }
    return answerLocalChatbot(localDb, message);
  }

  function formatJmd(n, decimals = 0) {
    const val = Number(n || 0);
    const abs = Math.abs(val).toLocaleString('en-JM', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
    return `${val < 0 ? '−' : ''}J$${abs}`;
  }

  window.IslandFreshStore = {
    getRole,
    setRole,
    isOfflineSimulated,
    setOfflineSimulated,
    getOfflineQueue,
    getPickupSlip,
    setPickupSlip,
    loadState,
    apiFetch,
    submitSale,
    syncOfflineSales,
    askChatbot,
    formatJmd,
    onSync: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    notifyPeers
  };
})();
