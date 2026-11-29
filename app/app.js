// Island Fresh Store Operations App — Complete Multi-Module Frontend Controller
// Modules: Overview, POS Checkout (+ Offline Queue), Pickup Queue, Inventory & Ledger,
//          POs & Receiving (Full/Partial), Expiry & Cycle Count, MIS Analytics, AI Forecasting & ABC

(() => {
  const store = window.IslandFreshStore;
  const Charts = window.Charts;

  // Initial state seeded synchronously from snapshot so screens render at 0ms without blank states
  let role = store.getRole() || 'manager';
  let db = window.__ISLAND_FRESH_SEED__?.db || null;
  let analytics = window.__ISLAND_FRESH_SEED__?.analytics || null;

  // View & UI state
  let activeView = (window.location.hash || '#overview').replace('#', '') || 'overview';
  let overviewSeriesKey = 'revenue'; // 'revenue' | 'txCount' | 'units'
  let posSearch = '';
  let posCategory = 'all';
  let posCart = [
    // Preload 2 realistic items if empty? Better start with clean ready basket or 1 click! Let's start empty with 1-click presets + fast tap!
  ];
  let posPayment = 'Cash (JMD)';
  let posCashTendered = '';
  let posCustomerId = '';
  let posWhatsappOrderId = null;
  let posManagerOverride = false;
  let posOverrideReason = '';

  let invFilter = 'active'; // 'all' | 'active' | 'low' | 'expiry' | 'archived'
  let invSearch = '';

  let poFilter = 'all'; // 'all' | 'draft' | 'open' | 'received'
  let analyticsDays = 28;
  let analyticsCategory = 'all';
  let selectedForecastProductId = 'PRD-001';
  let abcFilter = 'all';

  const ROLE_VIEWS = {
    manager: ['overview', 'pos', 'whatsapp-queue', 'inventory', 'purchasing', 'stock-control', 'analytics', 'forecasting'],
    cashier: ['pos', 'whatsapp-queue', 'inventory'],
    clerk: ['inventory', 'purchasing', 'stock-control']
  };

  const ROLE_NOTES = {
    manager: 'Full access: costs/margins, PO approvals, MIS & AI forecast',
    cashier: 'Cashier access: POS, stock lookup & pickup queue (costs/margins hidden)',
    clerk: 'Stock clerk access: receiving, cycle counts & expiry (costs/margins hidden)'
  };

  function esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function showToast(msg) {
    const el = document.getElementById('ops-toast');
    if (!el) return;
    el.innerHTML = `<span>${esc(msg)}</span><button type="button" class="row-text-action" id="toast-dismiss">Dismiss</button>`;
    el.hidden = false;
    document.getElementById('toast-dismiss')?.addEventListener('click', () => { el.hidden = true; });
  }

  function openModal(title, bodyHtml) {
    const dialog = document.getElementById('ops-modal-dialog');
    const titleEl = document.getElementById('ops-modal-title');
    const bodyEl = document.getElementById('ops-modal-body');
    if (!dialog || !titleEl || !bodyEl) return;
    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHtml;
    if (!dialog.open) dialog.showModal();
  }

  function closeModal() {
    const dialog = document.getElementById('ops-modal-dialog');
    if (dialog?.open) dialog.close();
  }

  function ensureAllowedView() {
    const allowed = ROLE_VIEWS[role] || ROLE_VIEWS.cashier;
    if (!allowed.includes(activeView)) {
      activeView = allowed[0];
      history.replaceState(null, '', `#${activeView}`);
    }
  }

  function syncChromeControls() {
    const roleSelect = document.getElementById('role-select');
    if (roleSelect) roleSelect.value = role;
    const roleNote = document.getElementById('role-perm-note');
    if (roleNote) roleNote.textContent = ROLE_NOTES[role] || '';

    const intelGroup = document.getElementById('manager-intel-group');
    if (intelGroup) intelGroup.hidden = role !== 'manager';

    document.querySelectorAll('.ops-nav-item').forEach((link) => {
      const roles = (link.dataset.roles || '').split(',');
      const visible = roles.includes(role);
      link.hidden = !visible;
      link.classList.toggle('is-active', link.dataset.view === activeView);
    });

    // Actionable queue badges (only shown when > 0)
    if (db) {
      const openWa = (db.whatsappOrders || []).filter((w) => w.status !== 'completed_pos').length;
      const draftPos = (db.purchaseOrders || []).filter((p) => p.status === 'draft').length;
      const expCrit = (analytics?.expiryRiskItems || []).filter((e) => e.daysLeft <= 7).length;

      const bWa = document.getElementById('nav-badge-wa');
      if (bWa) { bWa.textContent = String(openWa); bWa.hidden = openWa === 0; }
      const bPo = document.getElementById('nav-badge-po');
      if (bPo) { bPo.textContent = String(draftPos); bPo.hidden = draftPos === 0; }
      const bExp = document.getElementById('nav-badge-exp');
      if (bExp) { bExp.textContent = String(expCrit); bExp.hidden = expCrit === 0; }
    }

    // Offline indicator & sync queue button
    const offline = store.isOfflineSimulated();
    const qLen = store.getOfflineQueue().length;
    const dot = document.getElementById('offline-dot');
    const lbl = document.getElementById('offline-label');
    const syncBtn = document.getElementById('sync-queue-btn');
    const syncCnt = document.getElementById('sync-queue-count');

    if (dot) {
      dot.classList.toggle('is-online', !offline);
      dot.classList.toggle('is-offline', offline);
    }
    if (lbl) lbl.textContent = offline ? 'Offline Queue Active' : 'Online';
    if (syncBtn && syncCnt) {
      syncCnt.textContent = String(qLen);
      syncBtn.hidden = qLen === 0;
    }
  }

  // =========================================================================
  // 1. OVERVIEW SCREEN (Manager)
  // =========================================================================
  function renderOverview() {
    const todayIso = db.storeProfile.demoToday;
    const todayTx = db.transactions.filter((t) => t.date === todayIso);
    const todayRev = todayTx.reduce((s, t) => s + t.total, 0);
    const rev28 = analytics.kpis.totalRevenue;
    const lowCount = analytics.kpis.lowStockCount;
    const expCount = analytics.kpis.expiryRiskCount;
    const draftPos = db.purchaseOrders.filter((p) => p.status === 'draft');
    const openWa = db.whatsappOrders.filter((w) => w.status !== 'completed_pos');

    return `
      <div class="page-title-row">
        <div>
          <h1>Store Overview</h1>
          <p class="page-finding-line">
            ${lowCount} priority items are at or below minimum stock and ${draftPos.length} draft PO${draftPos.length === 1 ? '' : 's'} await owner approval on Sat 28 Nov.
          </p>
        </div>
        <div class="title-actions">
          <button type="button" class="ops-secondary-btn" data-goto="purchasing">Review Draft POs (${draftPos.length})</button>
          <button type="button" class="ops-primary-btn" data-goto="pos">Open POS Register</button>
        </div>
      </div>

      <div class="kpi-strip">
        <div class="kpi-cell">
          <span class="kpi-label">Today’s revenue (28 Nov)</span>
          <span class="kpi-val is-lead">${store.formatJmd(todayRev)}</span>
          <span class="kpi-delta">${todayTx.length} counter sales logged today</span>
        </div>
        <div class="kpi-cell">
          <span class="kpi-label">28-day gross revenue</span>
          <span class="kpi-val">${store.formatJmd(rev28)}</span>
          <span class="kpi-delta"><span class="delta-pos">${analytics.kpis.grossMarginPct}%</span> gross margin across 24 open days</span>
        </div>
        <div class="kpi-cell">
          <span class="kpi-label">Low-stock exceptions</span>
          <span class="kpi-val">${lowCount} <span style="font-size:14px;color:var(--muted)">SKUs</span></span>
          <span class="kpi-delta"><span class="delta-neg">${lowCount} at/below min</span> vs target &lt; 3/wk</span>
        </div>
        <div class="kpi-cell">
          <span class="kpi-label">Perishable expiry watch</span>
          <span class="kpi-val">${expCount} <span style="font-size:14px;color:var(--muted)">batches</span></span>
          <span class="kpi-delta">Expiring within 14 days of 28 Nov</span>
        </div>
      </div>

      <!-- Main Chart Card with KPI Series Tabs (framed-sheet overview pattern) -->
      <section class="ops-card" aria-labelledby="ov-chart-heading">
        <div class="ops-card-head">
          <h2 id="ov-chart-heading">28-day trading performance (2 Nov – 28 Nov)</h2>
          <span class="ops-card-meta">Closed Sundays · Straight-segment daily totals</span>
        </div>
        <div class="kpi-strip kpi-tabs-3" role="tablist" aria-label="Chart metric">
          <button type="button" role="tab" aria-selected="${overviewSeriesKey === 'revenue'}" class="kpi-cell is-tab ${overviewSeriesKey === 'revenue' ? 'is-selected' : ''}" data-ov-series="revenue">
            <span class="kpi-label">Daily revenue (JMD)</span>
            <span class="kpi-val" style="font-size:22px">${store.formatJmd(rev28)}</span>
          </button>
          <button type="button" role="tab" aria-selected="${overviewSeriesKey === 'txCount'}" class="kpi-cell is-tab ${overviewSeriesKey === 'txCount' ? 'is-selected' : ''}" data-ov-series="txCount">
            <span class="kpi-label">Transactions</span>
            <span class="kpi-val" style="font-size:22px">${analytics.kpis.txCount.toLocaleString()}</span>
          </button>
          <button type="button" role="tab" aria-selected="${overviewSeriesKey === 'units'}" class="kpi-cell is-tab ${overviewSeriesKey === 'units' ? 'is-selected' : ''}" data-ov-series="units">
            <span class="kpi-label">Units sold</span>
            <span class="kpi-val" style="font-size:22px">${analytics.dailySeries.reduce((s, d) => s + d.units, 0).toLocaleString()}</span>
          </button>
        </div>
        <div id="ov-main-chart" style="width:100%;min-height:210px"></div>
      </section>

      <!-- SIGNATURE ELEMENT: Staple Threshold / Sell-Out Time Strip (Charts.timeStrip) -->
      <section class="ops-card" aria-labelledby="strip-heading">
        <div class="ops-card-head">
          <div>
            <h2 id="strip-heading">Staple low-stock threshold clock (07:00 – 20:00)</h2>
            <span class="ops-card-meta">When priority staples crossed minimum shelf stock today vs last Saturday (21 Nov)</span>
          </div>
          <div id="strip-legend"></div>
        </div>
        <div id="ov-timestrip-chart" style="width:100%"></div>
        <p class="ops-card-meta" style="margin:10px 0 0">37 other active SKUs remained above minimum threshold through 20:00 close.</p>
      </section>

      <!-- Balanced 2-Column Action Queues -->
      <div class="ops-grid-2">
        <section class="ops-card" aria-labelledby="ov-po-q">
          <div class="ops-card-head">
            <h2 id="ov-po-q">Reorder &amp; PO queue</h2>
            <button type="button" class="row-text-action" data-goto="purchasing">View all (${db.purchaseOrders.length})</button>
          </div>
          <table class="ops-table">
            <thead>
              <tr>
                <th>PO / Supplier</th>
                <th>Status</th>
                <th class="num">Action</th>
              </tr>
            </thead>
            <tbody>
              ${db.purchaseOrders.slice(0, 4).map((po) => `
                <tr>
                  <td>
                    <span class="mono-id">${esc(po.id)}</span> · ${esc(po.supplierName.replace(' (Demo)', ''))}
                    <span class="cell-sub">${po.items.length} line${po.items.length === 1 ? '' : 's'} · ${esc(po.createdBy)}</span>
                  </td>
                  <td>${renderPoStatusPill(po.status)}</td>
                  <td class="num">
                    ${po.status === 'draft'
                      ? `<button type="button" class="row-text-action" data-approve-po="${esc(po.id)}">Approve PO</button>`
                      : po.status === 'sent' || po.status === 'approved' || po.status === 'partially_received'
                        ? `<button type="button" class="row-text-action" data-receive-modal="${esc(po.id)}">Receive</button>`
                        : `<span class="cell-sub">Closed</span>`}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </section>

        <section class="ops-card" aria-labelledby="ov-wa-q">
          <div class="ops-card-head">
            <h2 id="ov-wa-q">WhatsApp pickup &amp; staff handoffs</h2>
            <button type="button" class="row-text-action" data-goto="whatsapp-queue">Open queue (${openWa.length})</button>
          </div>
          <table class="ops-table">
            <thead>
              <tr>
                <th>Order / Customer</th>
                <th>Status</th>
                <th class="num">Est. JMD</th>
              </tr>
            </thead>
            <tbody>
              ${db.whatsappOrders.slice(0, 4).map((w) => `
                <tr>
                  <td>
                    <span class="mono-id">${esc(w.id)}</span> · ${esc(w.customerName.replace(' (Demo)', ''))}
                    <span class="cell-sub">${esc(w.pickupWindow)}</span>
                  </td>
                  <td>${renderWaStatusPill(w.status)}</td>
                  <td class="num">${store.formatJmd(w.estimatedTotal)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </section>
      </div>
    `;
  }

  function mountOverviewCharts() {
    if (!Charts || !analytics) return;
    const chartEl = document.getElementById('ov-main-chart');
    if (chartEl && analytics.dailySeries.length > 0) {
      const labels = analytics.dailySeries.map((d) => d.date.slice(5)); // MM-DD
      const values = analytics.dailySeries.map((d) => d[overviewSeriesKey]);
      const fmt = overviewSeriesKey === 'revenue'
        ? (v) => `J$${Math.round(v).toLocaleString()}`
        : Charts.fmt.int;
      const tickFmt = overviewSeriesKey === 'revenue'
        ? (v) => `J$${(v / 1000).toFixed(0)}k`
        : Charts.fmt.int;
      Charts.line(chartEl, {
        height: 210,
        labels,
        series: [{ name: overviewSeriesKey, values }],
        format: fmt,
        tickFormat: tickFmt,
        annotations: [
          { at: labels.length - 1, label: 'Sat 28 Nov payday rush', short: 'Sat rush' }
        ]
      });
    }

    const stripEl = document.getElementById('ov-timestrip-chart');
    if (stripEl && db.thresholdTimeStrip) {
      Charts.timeStrip(stripEl, db.thresholdTimeStrip, {
        open: '07:00',
        close: '20:00',
        compareLabel: 'Last Saturday (21 Nov)',
        legend: '#strip-legend'
      });
    }
  }

  // =========================================================================
  // 2. POS CHECKOUT SCREEN (Cashier & Manager)
  // =========================================================================
  function renderPos() {
    const activeProds = db.products.filter((p) => p.active);
    const categories = [...new Set(activeProds.map((p) => p.category))];
    const q = posSearch.trim().toLowerCase();
    const filtered = activeProds.filter((p) => {
      if (posCategory !== 'all' && p.category !== posCategory) return false;
      if (q && !`${p.name} ${p.sku} ${p.barcode} ${p.category}`.toLowerCase().includes(q)) return false;
      return true;
    });

    let cartSubtotal = 0;
    let hasNegativeConflict = false;
    const enrichedCart = posCart.map((c) => {
      const p = db.products.find((x) => x.id === c.productId);
      const unitPrice = p ? p.price : c.unitPrice;
      const lineTotal = unitPrice * c.qty;
      cartSubtotal += lineTotal;
      const overStock = p ? c.qty > p.qtyOnHand : false;
      if (overStock) hasNegativeConflict = true;
      return { ...c, p, unitPrice, lineTotal, overStock };
    });

    const tenderedNum = Number(posCashTendered || 0);
    const changeDue = posPayment === 'Cash (JMD)' && tenderedNum >= cartSubtotal && cartSubtotal > 0
      ? tenderedNum - cartSubtotal
      : 0;
    const offline = store.isOfflineSimulated();

    return `
      <div class="page-title-row">
        <div>
          <h1>POS Register</h1>
          <p class="page-finding-line">
            Cashier: ${role === 'manager' ? 'Marcia Campbell (Manager)' : 'Keisha Brown (Cashier)'} · Every completed sale deducts live shelf inventory automatically.
          </p>
        </div>
        <div class="title-actions">
          <button type="button" class="ops-secondary-btn" id="pos-demo-preset-low">Test Case: Trigger Rice Low-Stock</button>
          <button type="button" class="ops-secondary-btn" id="pos-new-customer-btn">+ Opt-In Customer</button>
        </div>
      </div>

      ${offline ? `
        <div class="advisory-banner">
          <strong>Simulated Internet Outage Active (Offline-Resilience Mode):</strong> Sales completed right now are captured in the browser’s local queue (<code>localStorage</code>) with an <code>OFFLINE-</code> receipt and will reconcile with central stock when you click <strong>Sync Queue</strong> in the top bar.
        </div>
      ` : ''}

      <div class="ops-grid-pos">
        <!-- Left: Product Search & Barcode Table -->
        <section class="ops-card" aria-labelledby="pos-cat-heading">
          <div class="ops-card-head">
            <h2 id="pos-cat-heading">Active product catalogue (${filtered.length})</h2>
            <span class="ops-card-meta">Tap row or + Add to ring up</span>
          </div>

          <search class="pos-toolbar">
            <label for="pos-search-input" class="sr-only">Scan barcode or search product</label>
            <input
              id="pos-search-input"
              class="ops-input"
              type="search"
              enterkeyhint="search"
              value="${esc(posSearch)}"
              placeholder="Scan barcode (e.g. 742100010028) or type item name…"
            >
          </search>

          <div class="pos-cat-bar" role="tablist" aria-label="Product category">
            <button type="button" class="pos-cat-chip ${posCategory === 'all' ? 'is-active' : ''}" data-pos-cat="all">All aisles</button>
            ${categories.map((cat) => `
              <button type="button" class="pos-cat-chip ${posCategory === cat ? 'is-active' : ''}" data-pos-cat="${esc(cat)}">${esc(cat.split('&')[0].trim())}</button>
            `).join('')}
          </div>

          <div class="ops-table-wrap" style="max-height:460px;overflow-y:auto">
            <table class="ops-table">
              <thead>
                <tr>
                  <th>Product / SKU</th>
                  <th class="num">On hand</th>
                  <th class="num">Price (JMD)</th>
                  <th class="num">Add</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.map((p) => {
                  const isLow = p.qtyOnHand <= p.minStock && p.qtyOnHand > 0;
                  const isOut = p.qtyOnHand <= 0;
                  return `
                    <tr>
                      <td>
                        <strong>${esc(p.name)}</strong>
                        <span class="cell-sub"><span class="mono-id">${esc(p.sku)}</span> · ${esc(p.barcode)}</span>
                      </td>
                      <td class="num">
                        ${p.qtyOnHand} <span style="color:var(--muted)">${esc(p.unit)}</span>
                        ${isOut ? '<div><span class="status-pill pill-neg">Out</span></div>' : isLow ? '<div><span class="status-pill pill-warn">Low</span></div>' : ''}
                      </td>
                      <td class="num">${store.formatJmd(p.price)}</td>
                      <td class="num">
                        <button type="button" class="ops-secondary-btn btn-sm" data-pos-add="${esc(p.id)}">+ Add</button>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </section>

        <!-- Right: Current Checkout Basket & Receipt Action -->
        <section class="ops-card" aria-labelledby="pos-basket-heading">
          <div class="ops-card-head">
            <h2 id="pos-basket-heading">Current customer basket</h2>
            ${posCart.length > 0 ? `<button type="button" class="row-text-action" id="pos-clear-btn">Clear</button>` : `<span class="ops-card-meta">Empty</span>`}
          </div>

          ${posWhatsappOrderId ? `
            <div class="advisory-banner" style="margin-bottom:12px">
              Fulfilling WhatsApp Pre-Order <strong class="mono-id">${esc(posWhatsappOrderId)}</strong>
            </div>
          ` : ''}

          ${enrichedCart.length === 0 ? `
            <div class="empty-slot-box" style="margin-bottom:16px">
              Scan or click <strong>+ Add</strong> on any grocery item to begin checkout.
            </div>
          ` : `
            <div class="pos-cart-lines">
              ${enrichedCart.map((item) => `
                <div class="pos-cart-row">
                  <div style="min-width:0;flex:1">
                    <strong style="display:block;font-size:13px">${esc(item.p?.name || item.name)}</strong>
                    <span class="cell-sub num">${store.formatJmd(item.unitPrice)} × ${item.qty} = <strong>${store.formatJmd(item.lineTotal)}</strong></span>
                    ${item.overStock ? `<span class="cell-sub" style="color:var(--negative);font-weight:500">Exceeds shelf stock (${item.p?.qtyOnHand ?? 0} on hand)</span>` : ''}
                  </div>
                  <div class="pos-stepper">
                    <button type="button" class="pos-step-btn" data-cart-delta="-1" data-pid="${esc(item.productId)}" aria-label="Decrease quantity">−</button>
                    <span class="num" style="min-width:20px;text-align:center;font-weight:600">${item.qty}</span>
                    <button type="button" class="pos-step-btn" data-cart-delta="1" data-pid="${esc(item.productId)}" aria-label="Increase quantity">+</button>
                  </div>
                </div>
              `).join('')}
            </div>
          `}

          <div class="form-stack" style="margin-bottom:14px">
            <div class="form-field">
              <label for="pos-customer-select">Customer (Optional CRM-lite · Opt-in only)</label>
              <select id="pos-customer-select" class="ops-select">
                <option value="">Walk-in Customer (No personal data stored)</option>
                ${(db.customers || []).map((c) => `
                  <option value="${esc(c.id)}" ${posCustomerId === c.id ? 'selected' : ''}>${esc(c.name)} · ${c.loyaltyPoints} pts</option>
                `).join('')}
              </select>
            </div>

            <div class="form-field">
              <label for="pos-payment-select">Payment method</label>
              <select id="pos-payment-select" class="ops-select">
                <option value="Cash (JMD)" ${posPayment === 'Cash (JMD)' ? 'selected' : ''}>Cash (JMD) — Default</option>
                <option value="Debit Card (POS)" ${posPayment === 'Debit Card (POS)' ? 'selected' : ''}>Debit Card (Simulated Terminal)</option>
                <option value="Lynk Mobile Wallet" ${posPayment === 'Lynk Mobile Wallet' ? 'selected' : ''}>Lynk Mobile Wallet (Demo)</option>
              </select>
            </div>

            ${posPayment === 'Cash (JMD)' ? `
              <div class="form-field">
                <label for="pos-tendered-input">Cash tendered (JMD, optional change calculator)</label>
                <input id="pos-tendered-input" class="ops-input num" type="number" inputmode="decimal" min="0" step="50" value="${esc(posCashTendered)}" placeholder="${cartSubtotal || 1000}">
              </div>
            ` : ''}

            ${hasNegativeConflict ? (
              role === 'manager' ? `
                <div class="advisory-banner" style="margin-bottom:0">
                  <label style="display:flex;gap:8px;align-items:flex-start;cursor:pointer">
                    <input type="checkbox" id="pos-override-chk" ${posManagerOverride ? 'checked' : ''}>
                    <span><strong>Manager Negative-Stock Override:</strong> Physical item is in customer’s hand despite system count.</span>
                  </label>
                  <input id="pos-override-reason" class="ops-input" style="margin-top:8px" type="text" value="${esc(posOverrideReason)}" placeholder="Reason (e.g. Unposted morning van pack)">
                </div>
              ` : `
                <div class="advisory-banner" style="margin-bottom:0;background:var(--pill-negative-bg);color:var(--pill-negative-ink);border-color:#f2b8ba">
                  <strong>Negative Stock Blocked:</strong> Cashier accounts cannot sell below 0 stock. Reduce quantity or switch to Manager for override.
                </div>
              `
            ) : ''}
          </div>

          <div class="pos-summary-well">
            <div class="pos-well-row">
              <span>Subtotal (${enrichedCart.reduce((s, i) => s + i.qty, 0)} units)</span>
              <span class="num">${store.formatJmd(cartSubtotal)}</span>
            </div>
            <div class="pos-well-row" style="font-size:12px;color:var(--muted)">
              <span>Tax policy</span>
              <span>Shelf prices incl. GCT</span>
            </div>
            ${posPayment === 'Cash (JMD)' && changeDue > 0 ? `
              <div class="pos-well-row" style="color:var(--positive);font-weight:500">
                <span>Change due</span>
                <span class="num">${store.formatJmd(changeDue)}</span>
              </div>
            ` : ''}
            <div class="pos-well-row pos-well-total">
              <span>Total due</span>
              <span class="num">${store.formatJmd(cartSubtotal)}</span>
            </div>
          </div>

          <button
            type="button"
            id="pos-complete-btn"
            class="ops-primary-btn"
            style="width:100%;height:42px;font-size:14px"
            ${enrichedCart.length === 0 || (hasNegativeConflict && !(role === 'manager' && posManagerOverride)) ? 'disabled' : ''}
          >
            ${offline ? 'Queue Offline Sale & Print Receipt' : 'Complete Sale & Print Receipt'}
          </button>
        </section>
      </div>

      <!-- Recent Sales Ledger -->
      <section class="ops-card" aria-labelledby="pos-recent-heading">
        <div class="ops-card-head">
          <h2 id="pos-recent-heading">Recent POS transactions</h2>
          <span class="ops-card-meta">Showing latest 6 of ${db.transactions.length} synthetic &amp; live sales</span>
        </div>
        <div class="ops-table-wrap">
          <table class="ops-table">
            <thead>
              <tr>
                <th>Receipt / Time</th>
                <th>Cashier &amp; Customer</th>
                <th>Items</th>
                <th>Payment</th>
                <th class="num">Total (JMD)</th>
                <th class="num">Receipt</th>
              </tr>
            </thead>
            <tbody>
              ${db.transactions.slice(-6).toReversed().map((tx) => `
                <tr>
                  <td>
                    <span class="mono-id">${esc(tx.receiptNo)}</span>
                    <span class="cell-sub">${esc(tx.date)} · ${esc(tx.time)}</span>
                  </td>
                  <td>
                    ${esc(tx.cashier)}
                    <span class="cell-sub">${esc(tx.customerName)}</span>
                  </td>
                  <td>
                    ${tx.lineItems.slice(0, 2).map((li) => `${li.qty}× ${esc(li.name)}`).join(', ')}${tx.lineItems.length > 2 ? ` +${tx.lineItems.length - 2} more` : ''}
                  </td>
                  <td>
                    <span class="status-pill pill-neu">${esc(tx.paymentType)}</span>
                    ${tx.syncedFromOffline ? '<span class="status-pill pill-pos">Synced</span>' : ''}
                  </td>
                  <td class="num"><strong>${store.formatJmd(tx.total)}</strong></td>
                  <td class="num"><button type="button" class="row-text-action" data-view-receipt="${esc(tx.id)}">View</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>
    `;
  }

  // =========================================================================
  // 3. INVENTORY & MOVEMENTS LEDGER (All Roles — Cost/Margin Manager-Only!)
  // =========================================================================
  function renderInventory() {
    const isManager = role === 'manager';
    const allCount = db.products.length;
    const activeCount = db.products.filter((p) => p.active).length;
    const lowCount = db.products.filter((p) => p.active && p.qtyOnHand <= p.minStock).length;
    const expCount = (analytics?.expiryRiskItems || []).length;
    const archivedCount = db.products.filter((p) => !p.active).length;

    const q = invSearch.trim().toLowerCase();
    const expIds = new Set((analytics?.expiryRiskItems || []).map((e) => e.id));
    const rows = db.products.filter((p) => {
      if (invFilter === 'active' && !p.active) return false;
      if (invFilter === 'low' && (!p.active || p.qtyOnHand > p.minStock)) return false;
      if (invFilter === 'expiry' && !expIds.has(p.id)) return false;
      if (invFilter === 'archived' && p.active) return false;
      if (q && !`${p.name} ${p.sku} ${p.barcode} ${p.category}`.toLowerCase().includes(q)) return false;
      return true;
    });

    return `
      <div class="page-title-row">
        <div>
          <h1>Inventory &amp; Movements Ledger</h1>
          <p class="page-finding-line">
            ${isManager
              ? 'Owner/Manager view includes supplier unit cost and gross margin %.'
              : 'Supplier unit costs and profit margins are restricted to Owner/Manager accounts.'}
          </p>
        </div>
        <div class="title-actions">
          ${role !== 'cashier' ? `<button type="button" class="ops-secondary-btn" data-goto="stock-control">Log Cycle Count</button>` : ''}
          ${role !== 'cashier' ? `<button type="button" class="ops-primary-btn" data-goto="purchasing">POs &amp; Receiving</button>` : ''}
        </div>
      </div>

      <!-- Count cards filter (framed-sheet list blueprint) -->
      <div class="count-cards-row" role="tablist" aria-label="Inventory status filter">
        <button type="button" class="count-filter-card ${invFilter === 'active' ? 'is-selected' : ''}" data-inv-filter="active">
          <span class="count-filter-label">Active SKUs</span>
          <span class="count-filter-val">${activeCount}</span>
        </button>
        <button type="button" class="count-filter-card ${invFilter === 'low' ? 'is-selected' : ''}" data-inv-filter="low">
          <span class="count-filter-label">Low / out of stock</span>
          <span class="count-filter-val">${lowCount}</span>
        </button>
        <button type="button" class="count-filter-card ${invFilter === 'expiry' ? 'is-selected' : ''}" data-inv-filter="expiry">
          <span class="count-filter-label">Near expiry (≤14d)</span>
          <span class="count-filter-val">${expCount}</span>
        </button>
        <button type="button" class="count-filter-card ${invFilter === 'archived' ? 'is-selected' : ''}" data-inv-filter="archived">
          <span class="count-filter-label">Inactive / archived</span>
          <span class="count-filter-val">${archivedCount}</span>
        </button>
        <button type="button" class="count-filter-card ${invFilter === 'all' ? 'is-selected' : ''}" data-inv-filter="all">
          <span class="count-filter-label">All records</span>
          <span class="count-filter-val">${allCount}</span>
        </button>
      </div>

      <section class="ops-card" aria-labelledby="inv-table-heading">
        <div class="ops-card-head">
          <h2 id="inv-table-heading">Product master (${rows.length} shown)</h2>
          <search style="width:min(320px,100%)">
            <label for="inv-search-input" class="sr-only">Filter inventory</label>
            <input id="inv-search-input" class="ops-input" type="search" value="${esc(invSearch)}" placeholder="Filter by SKU, barcode, name, aisle…">
          </search>
        </div>

        <div class="ops-table-wrap">
          <table class="ops-table">
            <thead>
              <tr>
                <th>SKU / Barcode</th>
                <th>Product &amp; Shelf</th>
                <th>Category</th>
                <th class="num">Retail Price</th>
                ${isManager ? '<th class="num">Unit Cost</th><th class="num">Margin</th>' : ''}
                <th class="num">On Hand / Min</th>
                <th>Batch / Expiry</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map((p) => {
                const marginPct = isManager && p.price > 0 && p.cost != null
                  ? (((p.price - p.cost) / p.price) * 100).toFixed(1)
                  : null;
                const isLow = p.active && p.qtyOnHand <= p.minStock;
                return `
                  <tr>
                    <td>
                      <span class="mono-id">${esc(p.sku)}</span>
                      <span class="cell-sub mono-id">${esc(p.barcode)}</span>
                    </td>
                    <td>
                      <strong>${esc(p.name)}</strong>
                      <span class="cell-sub">${esc(p.shelf)}</span>
                    </td>
                    <td>${esc(p.category)}</td>
                    <td class="num">${store.formatJmd(p.price)} <span class="cell-sub">per ${esc(p.unit)}</span></td>
                    ${isManager ? `
                      <td class="num">${store.formatJmd(p.cost)}</td>
                      <td class="num">${marginPct}%</td>
                    ` : ''}
                    <td class="num">
                      <strong>${p.qtyOnHand}</strong> <span style="color:var(--muted)">/ ${p.minStock}</span>
                    </td>
                    <td>
                      ${p.expiryDate
                        ? `<span class="mono-id">${esc(p.expiryDate)}</span><span class="cell-sub">${esc(p.batchNo || '')}</span>`
                        : `<span style="color:var(--muted)">—</span>`}
                    </td>
                    <td>
                      ${!p.active
                        ? '<span class="status-pill pill-neu">Inactive</span>'
                        : p.qtyOnHand <= 0
                          ? '<span class="status-pill pill-neg">Out of stock</span>'
                          : isLow
                            ? '<span class="status-pill pill-warn">Low stock</span>'
                            : '<span class="status-pill pill-pos">Healthy</span>'}
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </section>

      <section class="ops-card" aria-labelledby="mov-heading">
        <div class="ops-card-head">
          <h2 id="mov-heading">Inventory movements audit trail</h2>
          <span class="ops-card-meta">Latest 12 of ${db.movements.length.toLocaleString()} reconciled stock movements</span>
        </div>
        <div class="ops-table-wrap">
          <table class="ops-table">
            <thead>
              <tr>
                <th>Movement / Time</th>
                <th>Type</th>
                <th>Product</th>
                <th class="num">Qty Change</th>
                <th>Staff &amp; Reference</th>
              </tr>
            </thead>
            <tbody>
              ${db.movements.slice(-12).toReversed().map((m) => `
                <tr>
                  <td>
                    <span class="mono-id">${esc(m.id)}</span>
                    <span class="cell-sub">${esc(m.timestamp.slice(0, 16).replace('T', ' '))}</span>
                  </td>
                  <td>
                    <span class="status-pill ${m.type === 'RECEIVING' ? 'pill-pos' : m.type === 'SALE' ? 'pill-neu' : 'pill-warn'}">${esc(m.type)}</span>
                  </td>
                  <td>${esc(m.productName)}</td>
                  <td class="num"><strong>${m.qtyChange > 0 ? `+${m.qtyChange}` : m.qtyChange}</strong></td>
                  <td>
                    ${esc(m.user)} · <span class="mono-id">${esc(m.referenceId)}</span>
                    <span class="cell-sub">${esc(m.reason)}</span>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>
    `;
  }

  // =========================================================================
  // 4. PURCHASING, SUPPLIERS & RECEIVING (Manager & Stock Clerk)
  // =========================================================================
  function renderPurchasing() {
    const isManager = role === 'manager';
    const pos = db.purchaseOrders.filter((po) => {
      if (poFilter === 'draft') return po.status === 'draft';
      if (poFilter === 'open') return ['approved', 'sent', 'partially_received'].includes(po.status);
      if (poFilter === 'received') return po.status === 'received';
      return true;
    });

    return `
      <div class="page-title-row">
        <div>
          <h1>Purchase Orders, Receiving &amp; Suppliers</h1>
          <p class="page-finding-line">
            Purchase order suggestions stay in Draft until approved by Marcia Campbell (Owner/Manager) — no autonomous supplier ordering occurs.
          </p>
        </div>
        <div class="title-actions">
          <button type="button" class="ops-primary-btn" id="open-new-po-modal">+ New Draft PO</button>
        </div>
      </div>

      <div class="count-cards-row" style="grid-template-columns:repeat(4,minmax(0,1fr))">
        <button type="button" class="count-filter-card ${poFilter === 'all' ? 'is-selected' : ''}" data-po-filter="all">
          <span class="count-filter-label">All purchase orders</span>
          <span class="count-filter-val">${db.purchaseOrders.length}</span>
        </button>
        <button type="button" class="count-filter-card ${poFilter === 'draft' ? 'is-selected' : ''}" data-po-filter="draft">
          <span class="count-filter-label">Draft (Pending Owner)</span>
          <span class="count-filter-val">${db.purchaseOrders.filter((p) => p.status === 'draft').length}</span>
        </button>
        <button type="button" class="count-filter-card ${poFilter === 'open' ? 'is-selected' : ''}" data-po-filter="open">
          <span class="count-filter-label">Approved / Awaiting delivery</span>
          <span class="count-filter-val">${db.purchaseOrders.filter((p) => ['approved', 'sent', 'partially_received'].includes(p.status)).length}</span>
        </button>
        <button type="button" class="count-filter-card ${poFilter === 'received' ? 'is-selected' : ''}" data-po-filter="received">
          <span class="count-filter-label">Received complete</span>
          <span class="count-filter-val">${db.purchaseOrders.filter((p) => p.status === 'received').length}</span>
        </button>
      </div>

      <section class="ops-card" aria-labelledby="po-list-heading">
        <div class="ops-card-head">
          <h2 id="po-list-heading">Purchase orders (${pos.length})</h2>
          <span class="ops-card-meta">Supports owner approval, partial deliveries, and discrepancy logging</span>
        </div>
        <div class="ops-table-wrap">
          <table class="ops-table">
            <thead>
              <tr>
                <th>PO # / Created</th>
                <th>Supplier</th>
                <th>Line Items (Received / Requested)</th>
                ${isManager ? '<th class="num">Est. Cost</th>' : ''}
                <th>Status</th>
                <th class="num">Workflow Action</th>
              </tr>
            </thead>
            <tbody>
              ${pos.map((po) => {
                const poCost = isManager
                  ? po.items.reduce((s, it) => s + (it.unitCost || 0) * it.requestedQty, 0)
                  : 0;
                return `
                  <tr>
                    <td>
                      <span class="mono-id">${esc(po.id)}</span>
                      <span class="cell-sub">${esc(po.createdAt.slice(0, 10))} · ${esc(po.createdBy)}</span>
                    </td>
                    <td>
                      <strong>${esc(po.supplierName)}</strong>
                      <span class="cell-sub">${esc(po.notes || '')}</span>
                    </td>
                    <td>
                      ${po.items.map((it) => `<div>${esc(it.name)}: <strong class="num">${it.receivedQty}/${it.requestedQty}</strong></div>`).join('')}
                    </td>
                    ${isManager ? `<td class="num">${store.formatJmd(poCost)}</td>` : ''}
                    <td>${renderPoStatusPill(po.status)}</td>
                    <td class="num">
                      ${po.status === 'draft'
                        ? (isManager
                            ? `<button type="button" class="ops-primary-btn btn-sm" data-approve-po="${esc(po.id)}">Approve PO</button>`
                            : `<span class="cell-sub">Awaiting Owner</span>`)
                        : po.status === 'approved'
                          ? `<button type="button" class="ops-secondary-btn btn-sm" data-receive-modal="${esc(po.id)}">Record Delivery</button>`
                          : po.status === 'sent' || po.status === 'partially_received'
                            ? `<button type="button" class="ops-primary-btn btn-sm" data-receive-modal="${esc(po.id)}">Receive Stock</button>`
                            : `<span class="cell-sub">Complete</span>`}
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </section>

      <section class="ops-card" aria-labelledby="sup-heading">
        <div class="ops-card-head">
          <h2 id="sup-heading">Jamaican distributor &amp; farm co-op directory (12 synthetic accounts)</h2>
          <span class="ops-card-meta">Lead times drive advisory safety-stock calculations</span>
        </div>
        <div class="ops-table-wrap">
          <table class="ops-table">
            <thead>
              <tr>
                <th>ID / Supplier</th>
                <th>Depot / Parish</th>
                <th>Contact</th>
                <th>Terms &amp; Lead Time</th>
                ${isManager ? '<th class="num">Sim. Balance</th>' : ''}
              </tr>
            </thead>
            <tbody>
              ${db.suppliers.map((s) => `
                <tr>
                  <td><span class="mono-id">${esc(s.id)}</span> · <strong>${esc(s.name)}</strong></td>
                  <td>${esc(s.location)}</td>
                  <td>${esc(s.contact)}</td>
                  <td>${esc(s.terms)} · <span class="num">${s.leadDays}d lead</span></td>
                  ${isManager ? `<td class="num">${store.formatJmd(s.balanceJmd || 0)}</td>` : ''}
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>
    `;
  }

  // =========================================================================
  // 5. EXPIRY MANAGEMENT & CYCLE COUNTS (Stock Clerk & Manager)
  // =========================================================================
  function renderStockControl() {
    const isManager = role === 'manager';
    const expItems = analytics?.expiryRiskItems || [];
    const accPct = analytics?.kpis?.cycleCountAccuracyPct ?? 97.6;

    return `
      <div class="page-title-row">
        <div>
          <h1>Expiry Watch &amp; Cycle Count Variance</h1>
          <p class="page-finding-line">
            Measured sample cycle-count accuracy is ${accPct}% (project target: 90%+ vs 50–60% manual baseline); ${expItems.length} perishable batches expire within 14 days.
          </p>
        </div>
      </div>

      <div class="ops-grid-2">
        <!-- Cycle Count Entry Form -->
        <section class="ops-card" aria-labelledby="cc-form-heading">
          <div class="ops-card-head">
            <h2 id="cc-form-heading">Record physical cycle count</h2>
            <span class="ops-card-meta">Compares shelf count vs system qty</span>
          </div>
          <form id="cycle-count-form" class="form-stack">
            <div class="form-field">
              <label for="cc-product">Select product to count</label>
              <select id="cc-product" class="ops-select" required>
                ${db.products.filter((p) => p.active).map((p) => `
                  <option value="${esc(p.id)}" data-expected="${p.qtyOnHand}">
                    ${esc(p.sku)} · ${esc(p.name)} (System: ${p.qtyOnHand} ${esc(p.unit)})
                  </option>
                `).join('')}
              </select>
            </div>
            <div class="ops-grid-2" style="margin-bottom:0;gap:12px">
              <div class="form-field">
                <label for="cc-expected">Expected system qty</label>
                <input id="cc-expected" class="ops-input num" type="number" readonly value="${db.products.find((p) => p.active)?.qtyOnHand ?? 0}">
              </div>
              <div class="form-field">
                <label for="cc-actual">Actual physical count</label>
                <input id="cc-actual" class="ops-input num" type="number" inputmode="numeric" min="0" required value="${db.products.find((p) => p.active)?.qtyOnHand ?? 0}">
              </div>
            </div>
            <div id="cc-variance-preview" class="ops-card-meta">Variance: 0 units (Exact match)</div>
            <div class="form-field">
              <label for="cc-reason">Variance / count reason (Required for audit log)</label>
              <input id="cc-reason" class="ops-input" type="text" required placeholder="e.g. Unrecorded bulk flour spillage / Routine shelf verification">
            </div>
            <button type="submit" class="ops-primary-btn">Post Cycle Count &amp; Reconcile Stock</button>
          </form>
        </section>

        <!-- Cycle Count History -->
        <section class="ops-card" aria-labelledby="cc-hist-heading">
          <div class="ops-card-head">
            <h2 id="cc-hist-heading">Cycle count variance log</h2>
            <span class="ops-card-meta">Accuracy: <strong class="num">${accPct}%</strong></span>
          </div>
          <div class="ops-table-wrap">
            <table class="ops-table">
              <thead>
                <tr>
                  <th>Product / Date</th>
                  <th class="num">Exp / Act</th>
                  <th class="num">Var</th>
                  <th>Reason &amp; Status</th>
                </tr>
              </thead>
              <tbody>
                ${db.cycleCounts.slice(0, 6).map((c) => `
                  <tr>
                    <td>
                      <strong>${esc(c.productName)}</strong>
                      <span class="cell-sub"><span class="mono-id">${esc(c.id)}</span> · ${esc(c.date)}</span>
                    </td>
                    <td class="num">${c.expectedQty} → ${c.actualQty}</td>
                    <td class="num">
                      <span class="status-pill ${c.variance === 0 ? 'pill-pos' : 'pill-neg'}">${c.variance > 0 ? `+${c.variance}` : c.variance}</span>
                    </td>
                    <td>
                      <span class="cell-sub">${esc(c.reason)}</span>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <!-- Expiry Watchlist -->
      <section class="ops-card" aria-labelledby="exp-table-heading">
        <div class="ops-card-head">
          <h2 id="exp-table-heading">Perishable &amp; batch expiry watchlist (≤ 14 days)</h2>
          <span class="ops-card-meta">Advisory actions only — markdowns &amp; write-offs require Owner/Manager approval</span>
        </div>
        <div class="ops-table-wrap">
          <table class="ops-table">
            <thead>
              <tr>
                <th>Product &amp; Batch</th>
                <th>Expiry Date</th>
                <th class="num">Days Left</th>
                <th class="num">Qty on Hand</th>
                <th class="num">Retail at Risk</th>
                <th>Recommended Staff Action</th>
                <th class="num">Action</th>
              </tr>
            </thead>
            <tbody>
              ${expItems.map((e) => `
                <tr>
                  <td>
                    <strong>${esc(e.name)}</strong>
                    <span class="cell-sub mono-id">${esc(e.batchNo || 'BATCH')}</span>
                  </td>
                  <td class="mono-id">${esc(e.expiryDate)}</td>
                  <td class="num">
                    <span class="status-pill ${e.daysLeft <= 3 ? 'pill-neg' : e.daysLeft <= 7 ? 'pill-warn' : 'pill-neu'}">${e.daysLeft}d</span>
                  </td>
                  <td class="num">${e.qtyOnHand} ${esc(e.unit)}</td>
                  <td class="num">${store.formatJmd(e.retailAtRiskJmd)}</td>
                  <td><span class="cell-sub">${esc(e.recommendedAction)}</span></td>
                  <td class="num" style="white-space:nowrap">
                    <button type="button" class="row-text-action" data-exp-action="rotate" data-pid="${esc(e.id)}">Log FEFO</button>
                    ${isManager ? `
                      <button type="button" class="row-text-action" data-exp-action="markdown20" data-pid="${esc(e.id)}">−20% Sale</button>
                      <button type="button" class="row-text-action" style="color:var(--negative)" data-exp-action="remove_spoilage" data-pid="${esc(e.id)}">Cull 1</button>
                    ` : ''}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>
    `;
  }

  // =========================================================================
  // 6. WHATSAPP PICKUP & ESCALATION QUEUE (Cashier & Manager)
  // =========================================================================
  function renderWhatsappQueue() {
    return `
      <div class="page-title-row">
        <div>
          <h1>WhatsApp Pickup Queue &amp; Staff Handoffs</h1>
          <p class="page-finding-line">
            Synced live with the Customer Website Coupon and Simulated WhatsApp Business Sandbox (no live Meta API claimed).
          </p>
        </div>
        <div class="title-actions">
          <a href="../whatsapp/" class="ops-secondary-btn" style="text-decoration:none">Open Customer WhatsApp Simulator ↗</a>
        </div>
      </div>

      <section class="ops-card" aria-labelledby="wa-orders-heading">
        <div class="ops-card-head">
          <h2 id="wa-orders-heading">Incoming pickup pre-orders (${db.whatsappOrders.length})</h2>
          <span class="ops-card-meta">Verify physical shelf stock before confirming customer travel</span>
        </div>
        <div class="ops-table-wrap">
          <table class="ops-table">
            <thead>
              <tr>
                <th>Order / Customer</th>
                <th>Pickup Window</th>
                <th>Requested Items &amp; Live Stock Check</th>
                <th class="num">Est. Total</th>
                <th>Status</th>
                <th class="num">Counter Handoff</th>
              </tr>
            </thead>
            <tbody>
              ${db.whatsappOrders.map((w) => `
                <tr>
                  <td>
                    <span class="mono-id">${esc(w.id)}</span> · <strong>${esc(w.customerName)}</strong>
                    <span class="cell-sub">${esc(w.customerPhone)} (Opt-in)</span>
                  </td>
                  <td>${esc(w.pickupWindow)}</td>
                  <td>
                    ${w.items.map((it) => {
                      const p = db.products.find((x) => x.id === it.productId);
                      const have = p ? p.qtyOnHand : 0;
                      const warn = have < it.qty ? ` (Only ${have} left!)` : '';
                      return `<div>${it.qty}× ${esc(it.name)} <span style="color:${warn ? 'var(--negative)' : 'var(--muted)'};font-size:12px">[Shelf: ${have}${warn}]</span></div>`;
                    }).join('')}
                  </td>
                  <td class="num"><strong>${store.formatJmd(w.estimatedTotal)}</strong></td>
                  <td>${renderWaStatusPill(w.status)}</td>
                  <td class="num" style="white-space:nowrap">
                    ${w.status === 'pending_staff_review' ? `
                      <button type="button" class="ops-secondary-btn btn-sm" data-wa-pack="${esc(w.id)}">Confirm &amp; Pack</button>
                    ` : ''}
                    ${w.status !== 'completed_pos' ? `
                      <button type="button" class="ops-primary-btn btn-sm" data-wa-to-pos="${esc(w.id)}">Load into POS</button>
                    ` : `<span class="cell-sub mono-id">${esc(w.completedTxId || 'Paid')}</span>`}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>

      <section class="ops-card" aria-labelledby="esc-heading">
        <div class="ops-card-head">
          <h2 id="esc-heading">Chatbot human escalations (${(db.chatbotEscalations || []).length})</h2>
          <span class="ops-card-meta">Questions outside grounded bot policy routed to staff</span>
        </div>
        ${(db.chatbotEscalations || []).length === 0 ? `
          <div class="empty-slot-box">No pending chatbot escalations.</div>
        ` : `
          <div class="ops-table-wrap">
            <table class="ops-table">
              <thead>
                <tr>
                  <th>ID / Contact</th>
                  <th>Customer Question</th>
                  <th>Escalation Reason</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${db.chatbotEscalations.map((e) => `
                  <tr>
                    <td><span class="mono-id">${esc(e.id)}</span><span class="cell-sub">${esc(e.customerContact)}</span></td>
                    <td>${esc(e.question)}</td>
                    <td><span class="cell-sub">${esc(e.reason)}</span></td>
                    <td><span class="status-pill pill-warn">${esc(e.status)}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
      </section>
    `;
  }

  // =========================================================================
  // 7. DATA ANALYTICS DASHBOARD — MIS (Manager Only)
  // =========================================================================
  function renderAnalytics() {
    const categories = [...new Set(db.products.filter((p) => p.active).map((p) => p.category))];
    const k = analytics.kpis;

    return `
      <div class="page-title-row">
        <div>
          <h1>Management Analytics (MIS)</h1>
          <p class="page-finding-line">
            ${analytics.timeframeDays === 1 ? 'Today (28 Nov)' : `Last ${analytics.timeframeDays} calendar days`} · ${analyticsCategory === 'all' ? 'All 10 categories' : analyticsCategory} · Seeded synthetic dataset reconciled to POS ledger.
          </p>
        </div>
        <div class="title-actions">
          <label for="an-days" class="sr-only">Timeframe</label>
          <select id="an-days" class="ops-select" style="width:auto">
            <option value="1" ${analyticsDays === 1 ? 'selected' : ''}>Today (Sat 28 Nov)</option>
            <option value="7" ${analyticsDays === 7 ? 'selected' : ''}>Last 7 days</option>
            <option value="14" ${analyticsDays === 14 ? 'selected' : ''}>Last 14 days</option>
            <option value="28" ${analyticsDays === 28 ? 'selected' : ''}>Full 28 days (Nov)</option>
          </select>

          <label for="an-cat" class="sr-only">Category filter</label>
          <select id="an-cat" class="ops-select" style="width:auto">
            <option value="all" ${analyticsCategory === 'all' ? 'selected' : ''}>All categories</option>
            ${categories.map((c) => `<option value="${esc(c)}" ${analyticsCategory === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
          </select>

          <button type="button" class="ops-secondary-btn" id="export-analytics-csv">Export CSV</button>
          <button type="button" class="ops-secondary-btn" id="print-analytics-btn">Print Report</button>
        </div>
      </div>

      <div class="kpi-strip">
        <div class="kpi-cell">
          <span class="kpi-label">Gross sales revenue</span>
          <span class="kpi-val is-lead">${store.formatJmd(k.totalRevenue)}</span>
          <span class="kpi-delta">${k.txCount} transactions · Avg ${store.formatJmd(k.avgBasket)}</span>
        </div>
        <div class="kpi-cell">
          <span class="kpi-label">Gross profit &amp; margin</span>
          <span class="kpi-val">${store.formatJmd(k.grossProfit || 0)}</span>
          <span class="kpi-delta"><span class="delta-pos">${k.grossMarginPct ?? 0}%</span> realized margin</span>
        </div>
        <div class="kpi-cell">
          <span class="kpi-label">Inventory record accuracy</span>
          <span class="kpi-val">${k.cycleCountAccuracyPct}%</span>
          <span class="kpi-delta">Sampled cycle counts (Target: 90%+)</span>
        </div>
        <div class="kpi-cell">
          <span class="kpi-label">Exceptions requiring action</span>
          <span class="kpi-val">${k.lowStockCount + k.expiryRiskCount}</span>
          <span class="kpi-delta">${k.lowStockCount} low-stock · ${k.expiryRiskCount} near-expiry</span>
        </div>
      </div>

      <!-- Actionable Insights Strip -->
      <section class="ops-card" aria-labelledby="ins-heading">
        <div class="ops-card-head">
          <h2 id="ins-heading">Actionable management insights &amp; decisions</h2>
          <span class="ops-card-meta">Derived directly from current filtered dataset</span>
        </div>
        <div class="ops-table-wrap">
          <table class="ops-table">
            <thead>
              <tr>
                <th>Management Issue</th>
                <th>Data Evidence</th>
                <th>Recommended Owner Decision</th>
                <th class="num">Go</th>
              </tr>
            </thead>
            <tbody>
              ${analytics.insights.map((ins) => `
                <tr>
                  <td><strong>${esc(ins.title)}</strong></td>
                  <td><span class="cell-sub">${esc(ins.finding)}</span></td>
                  <td><span class="cell-sub" style="color:var(--text)">${esc(ins.decision)}</span></td>
                  <td class="num"><button type="button" class="row-text-action" data-goto="${esc(ins.moduleLink)}">Open →</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>

      <div class="ops-grid-2">
        <section class="ops-card" aria-labelledby="an-daily-heading">
          <div class="ops-card-head">
            <h2 id="an-daily-heading">Daily sales revenue (JMD)</h2>
            <span class="ops-card-meta">Peak bars mark Saturday market traffic</span>
          </div>
          <div id="an-daily-bars" style="width:100%;min-height:210px"></div>
        </section>

        <section class="ops-card" aria-labelledby="an-cat-heading">
          <div class="ops-card-head">
            <h2 id="an-cat-heading">Revenue by product category</h2>
            <span class="ops-card-meta">Sorted highest to lowest</span>
          </div>
          <div id="an-cat-barlist" style="width:100%"></div>
        </section>
      </div>

      <div class="ops-grid-2">
        <section class="ops-card" aria-labelledby="an-top-heading">
          <div class="ops-card-head">
            <h2 id="an-top-heading">Top revenue movers</h2>
            <span class="ops-card-meta">Top 6 SKUs in selected window</span>
          </div>
          <table class="ops-table">
            <thead>
              <tr>
                <th>Product</th>
                <th class="num">Units</th>
                <th class="num">Revenue</th>
                <th class="num">Stock</th>
              </tr>
            </thead>
            <tbody>
              ${analytics.topMovers.slice(0, 6).map((m) => `
                <tr>
                  <td><strong>${esc(m.name)}</strong><span class="cell-sub mono-id">${esc(m.sku)}</span></td>
                  <td class="num">${m.unitsSold}</td>
                  <td class="num">${store.formatJmd(m.revenue)}</td>
                  <td class="num">${m.qtyOnHand <= m.minStock ? `<span class="status-pill pill-warn">${m.qtyOnHand}</span>` : m.qtyOnHand}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </section>

        <section class="ops-card" aria-labelledby="an-slow-heading">
          <div class="ops-card-head">
            <h2 id="an-slow-heading">Slow movers &amp; tied-up shelf capital</h2>
            <span class="ops-card-meta">Candidates to pause reordering</span>
          </div>
          <table class="ops-table">
            <thead>
              <tr>
                <th>Product</th>
                <th class="num">Sold</th>
                <th class="num">On Hand</th>
                <th class="num">Cost Tied Up</th>
              </tr>
            </thead>
            <tbody>
              ${analytics.slowMovers.slice(0, 6).map((m) => `
                <tr>
                  <td><strong>${esc(m.name)}</strong><span class="cell-sub mono-id">${esc(m.sku)}</span></td>
                  <td class="num">${m.unitsSold}</td>
                  <td class="num">${m.qtyOnHand}</td>
                  <td class="num">${store.formatJmd(m.tiedUpCostJmd || m.retailValueOnShelfJmd)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </section>
      </div>
    `;
  }

  function mountAnalyticsCharts() {
    if (!Charts || !analytics) return;
    const barsEl = document.getElementById('an-daily-bars');
    if (barsEl && analytics.dailySeries.length > 0) {
      const labels = analytics.dailySeries.map((d) => d.date.slice(5));
      const values = analytics.dailySeries.map((d) => d.revenue);
      const satIndices = analytics.dailySeries
        .map((d, idx) => (new Date(`${d.date}T12:00:00Z`).getUTCDay() === 6 ? idx : -1))
        .filter((i) => i >= 0);
      Charts.bars(barsEl, {
        height: 210,
        labels,
        values,
        highlight: satIndices,
        format: (v) => `J$${Math.round(v).toLocaleString()}`,
        tickFormat: (v) => `J$${(v / 1000).toFixed(0)}k`
      });
    }

    const catEl = document.getElementById('an-cat-barlist');
    if (catEl && analytics.categoryBreakdown.length > 0) {
      Charts.barList(
        catEl,
        analytics.categoryBreakdown.slice(0, 6).map((c) => ({
          label: c.category,
          value: c.revenue
        })),
        { format: (v) => store.formatJmd(v), thin: true }
      );
    }
  }

  // =========================================================================
  // 8. AI FORECASTING, ABC, MARKET-BASKET & AUTOMATED DAILY SUMMARY (DSS)
  // =========================================================================
  function renderForecasting() {
    const forecasts = analytics.forecasts || [];
    const selectedFc = forecasts.find((f) => f.productId === selectedForecastProductId) || forecasts[0];
    const abcRows = (analytics.abcAnalysis || []).filter((r) => abcFilter === 'all' || r.abcClass === abcFilter);

    return `
      <div class="page-title-row">
        <div>
          <h1>Advisory AI Demand Forecasting &amp; Workflow Automation</h1>
          <p class="page-finding-line">
            Forecasts 6-day open-store demand and proposes owner-approved draft POs, ABC inventory tiers, and daily closeout summaries.
          </p>
        </div>
        <div class="title-actions">
          <button type="button" class="ops-primary-btn" id="open-daily-digest-btn">Generate Automated Daily Summary</button>
        </div>
      </div>

      <div class="advisory-banner">
        <strong>Responsible AI &amp; Forecast Limitation Notice:</strong> Demand projections are <strong>advisory estimates</strong> computed from a weighted moving average (65% recent 12 trading days, 35% prior 12 trading days) plus a Spanish Town Friday/Saturday payday &amp; market-day multiplier. Because the demo sample spans 24 synthetic trading days, it cannot predict holiday surges, hurricane stocking, or supplier price changes. <strong>All purchase orders require explicit Owner/Manager review and approval.</strong>
      </div>

      <!-- Interactive Product Forecast Curve (Actuals solid -> Forecast dashed!) -->
      ${selectedFc ? `
        <section class="ops-card" aria-labelledby="fc-chart-heading">
          <div class="ops-card-head">
            <div>
              <h2 id="fc-chart-heading">Product demand curve: 12-day actuals vs 6-day advisory forecast</h2>
              <span class="ops-card-meta">Dashed segment after Sat 28 Nov marks projected daily units (Mon 30 Nov – Sat 5 Dec)</span>
            </div>
            <div style="width:min(320px,100%)">
              <label for="fc-product-select" class="sr-only">Choose SKU to inspect forecast</label>
              <select id="fc-product-select" class="ops-select">
                ${forecasts.slice(0, 20).map((f) => `
                  <option value="${esc(f.productId)}" ${f.productId === selectedFc.productId ? 'selected' : ''}>
                    ${esc(f.name)} (${f.priority.split('—')[0].trim()})
                  </option>
                `).join('')}
              </select>
            </div>
          </div>

          <div class="kpi-strip" style="margin-bottom:16px">
            <div class="kpi-cell">
              <span class="kpi-label">Current stock on hand</span>
              <span class="kpi-val">${selectedFc.qtyOnHand} <span style="font-size:14px;color:var(--muted)">${esc(selectedFc.unit)}</span></span>
              <span class="kpi-delta">Min threshold: ${selectedFc.minStock} ${esc(selectedFc.unit)}</span>
            </div>
            <div class="kpi-cell">
              <span class="kpi-label">Weighted daily velocity</span>
              <span class="kpi-val">${selectedFc.weightedDailyRate} <span style="font-size:14px;color:var(--muted)">/${esc(selectedFc.unit)}</span></span>
              <span class="kpi-delta">28-day total sold: ${selectedFc.historical28dUnits}</span>
            </div>
            <div class="kpi-cell">
              <span class="kpi-label">Advisory 6-day demand</span>
              <span class="kpi-val">${selectedFc.predictedNext6Days} <span style="font-size:14px;color:var(--muted)">${esc(selectedFc.unit)}</span></span>
              <span class="kpi-delta">Est. cover: ${selectedFc.daysOfCover} trading days</span>
            </div>
            <div class="kpi-cell">
              <span class="kpi-label">Recommended reorder</span>
              <span class="kpi-val">${selectedFc.recommendedReorderQty} <span style="font-size:14px;color:var(--muted)">${esc(selectedFc.unit)}</span></span>
              <span class="kpi-delta">${selectedFc.recommendedReorderQty > 0 ? `Est. ${store.formatJmd(selectedFc.estimatedOrderCostJmd || 0)} (${selectedFc.leadDays}d lead)` : 'No order needed yet'}</span>
            </div>
          </div>

          <div id="fc-line-chart" style="width:100%;min-height:200px"></div>
        </section>
      ` : ''}

      <!-- Priority Reorder Recommendations Table -->
      <section class="ops-card" aria-labelledby="fc-table-heading">
        <div class="ops-card-head">
          <h2 id="fc-table-heading">Advisory reorder recommendations (Owner approval required)</h2>
          <span class="ops-card-meta">Clicking “Create Draft PO” places a pending draft in POs &amp; Receiving</span>
        </div>
        <div class="ops-table-wrap">
          <table class="ops-table">
            <thead>
              <tr>
                <th>Product &amp; Supplier</th>
                <th class="num">On Hand / Min</th>
                <th class="num">Cover (Days)</th>
                <th class="num">6-Day Forecast</th>
                <th class="num">Suggested Order</th>
                <th>Priority</th>
                <th class="num">Manager Action</th>
              </tr>
            </thead>
            <tbody>
              ${forecasts.filter((f) => f.recommendedReorderQty > 0).slice(0, 10).map((f) => `
                <tr>
                  <td>
                    <strong>${esc(f.name)}</strong>
                    <span class="cell-sub">${esc(f.supplierName.replace(' (Demo)', ''))} (${f.leadDays}d lead)</span>
                  </td>
                  <td class="num">${f.qtyOnHand} / ${f.minStock}</td>
                  <td class="num">${f.daysOfCover}d</td>
                  <td class="num">${f.predictedNext6Days} ${esc(f.unit)}</td>
                  <td class="num"><strong>${f.recommendedReorderQty} ${esc(f.unit)}</strong><span class="cell-sub">${store.formatJmd(f.estimatedOrderCostJmd || 0)}</span></td>
                  <td>
                    <span class="status-pill ${f.priority.startsWith('High') ? 'pill-neg' : 'pill-warn'}">${esc(f.priority)}</span>
                  </td>
                  <td class="num">
                    <button
                      type="button"
                      class="ops-secondary-btn btn-sm"
                      data-draft-forecast-po="${esc(f.productId)}"
                      data-sup="${esc(f.supplierId)}"
                      data-qty="${f.recommendedReorderQty}"
                    >Create Draft PO</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>

      <!-- Market-Basket Co-Occurrence + ABC Inventory Analysis -->
      <div class="ops-grid-2">
        <section class="ops-card" aria-labelledby="mb-heading">
          <div class="ops-card-head">
            <h2 id="mb-heading">Market-basket co-occurrence associations</h2>
            <span class="ops-card-meta">Frequent item pairs across ${db.transactions.length} baskets</span>
          </div>
          <table class="ops-table">
            <thead>
              <tr>
                <th>Frequently Bought Together</th>
                <th class="num">Baskets</th>
                <th class="num">Conf.</th>
                <th class="num">Lift</th>
              </tr>
            </thead>
            <tbody>
              ${(analytics.marketBasketPairs || []).map((pair) => `
                <tr>
                  <td>
                    <strong>${esc(pair.itemA)}</strong>
                    <span class="cell-sub">+ ${esc(pair.itemB)}</span>
                  </td>
                  <td class="num">${pair.coPurchases} <span class="cell-sub">${pair.supportPct}%</span></td>
                  <td class="num">${pair.confidencePct}%</td>
                  <td class="num"><span class="status-pill pill-pos">${pair.lift}×</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </section>

        <section class="ops-card" aria-labelledby="abc-heading">
          <div class="ops-card-head">
            <h2 id="abc-heading">ABC Pareto stock classification</h2>
            <div style="display:flex;gap:4px">
              ${['all', 'A', 'B', 'C'].map((cls) => `
                <button type="button" class="pos-cat-chip ${abcFilter === cls ? 'is-active' : ''}" data-abc-filter="${cls}">${cls === 'all' ? 'All' : `Class ${cls}`}</button>
              `).join('')}
            </div>
          </div>
          <table class="ops-table">
            <thead>
              <tr>
                <th>Class</th>
                <th>Product</th>
                <th class="num">28d Revenue</th>
                <th class="num">Cum. %</th>
              </tr>
            </thead>
            <tbody>
              ${abcRows.slice(0, 6).map((r) => `
                <tr>
                  <td><span class="status-pill ${r.abcClass === 'A' ? 'pill-pos' : r.abcClass === 'B' ? 'pill-neu' : 'pill-warn'}">${r.abcClass}</span></td>
                  <td><strong>${esc(r.name)}</strong></td>
                  <td class="num">${store.formatJmd(r.rev28)}</td>
                  <td class="num">${r.cumulativeSharePct}%</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </section>
      </div>
    `;
  }

  function mountForecastCharts() {
    if (!Charts || !analytics) return;
    const fcEl = document.getElementById('fc-line-chart');
    const forecasts = analytics.forecasts || [];
    const selectedFc = forecasts.find((f) => f.productId === selectedForecastProductId) || forecasts[0];
    if (fcEl && selectedFc) {
      const histLabels = selectedFc.historySeries.map((h) => h.date.slice(5));
      const projLabels = selectedFc.projectedDaily.map((p) => p.label.replace(' ', '\u00a0'));
      const labels = [...histLabels, ...projLabels];
      const values = [
        ...selectedFc.historySeries.map((h) => h.actualUnits),
        ...selectedFc.projectedDaily.map((p) => p.predictedUnits)
      ];
      Charts.line(fcEl, {
        height: 200,
        labels,
        series: [{ name: `${selectedFc.name} (${selectedFc.unit})`, values }],
        today: selectedFc.historySeries.length - 1,
        todayLabel: 'Sat 28 Nov (Today)',
        endLabel: true,
        format: (v) => `${Math.round(v)} ${selectedFc.unit}`,
        tickFormat: Charts.fmt.int
      });
    }
  }

  // =========================================================================
  // STATUS PILL HELPERS & MODALS
  // =========================================================================
  function renderPoStatusPill(st) {
    const map = {
      draft: ['pill-warn', 'Pending Approval'],
      approved: ['pill-neu', 'Approved'],
      sent: ['pill-neu', 'Sent to Supplier'],
      partially_received: ['pill-warn', 'Partial Delivery'],
      received: ['pill-pos', 'Received']
    };
    const [cls, label] = map[st] || ['pill-neu', st];
    return `<span class="status-pill ${cls}">${esc(label)}</span>`;
  }

  function renderWaStatusPill(st) {
    const map = {
      pending_staff_review: ['pill-warn', 'Needs Stock Check'],
      ready_for_pickup: ['pill-pos', 'Packed · Ready'],
      completed_pos: ['pill-neu', 'Completed at POS']
    };
    const [cls, label] = map[st] || ['pill-neu', st];
    return `<span class="status-pill ${cls}">${esc(label)}</span>`;
  }

  function showReceiptModal(tx) {
    openModal(`Receipt ${tx.receiptNo}`, `
      <div class="receipt-paper">
        <div style="text-align:center;margin-bottom:10px">
          <strong>ISLAND FRESH GROCERY &amp; VARIETY</strong><br>
          42 Burke Road, Spanish Town, St. Catherine<br>
          Tel: +1 (876) 555-0142 · DEMO PROTOTYPE RECEIPT
        </div>
        <div style="border-top:1px dashed #999;border-bottom:1px dashed #999;padding:6px 0;margin-bottom:8px">
          Receipt: ${esc(tx.receiptNo)} (${esc(tx.id)})<br>
          Date/Time: ${esc(tx.date)} ${esc(tx.time)}<br>
          Cashier: ${esc(tx.cashier)}<br>
          Customer: ${esc(tx.customerName)}<br>
          Payment: ${esc(tx.paymentType)}
        </div>
        ${tx.lineItems.map((li) => `
          <div style="display:flex;justify-content:space-between;gap:8px">
            <span>${li.qty}× ${esc(li.name)}</span>
            <span class="num">${store.formatJmd(li.lineTotal ?? li.qty * li.unitPrice)}</span>
          </div>
        `).join('')}
        <div style="border-top:1px dashed #999;margin-top:8px;padding-top:8px;display:flex;justify-content:space-between;font-weight:600;font-size:14px">
          <span>TOTAL PAID (JMD)</span>
          <span class="num">${store.formatJmd(tx.total)}</span>
        </div>
        <div style="margin-top:8px;font-size:11px;color:var(--muted)">
          ${esc(tx.taxIncludedNote || 'Thank you for shopping local in Spanish Town!')}
        </div>
      </div>
      <div style="margin-top:14px;display:flex;justify-content:flex-end;gap:8px">
        <button type="button" class="ops-secondary-btn" data-print-action>Print Receipt</button>
        <button type="button" class="ops-primary-btn" id="modal-done-btn">Done</button>
      </div>
    `);
    document.getElementById('modal-done-btn')?.addEventListener('click', closeModal);
  }

  function showReceivePoModal(poId) {
    const po = db.purchaseOrders.find((p) => p.id === poId);
    if (!po) return;
    openModal(`Receive Delivery · ${po.id}`, `
      <form id="receive-po-form" class="form-stack">
        <p style="margin:0;font-size:13px;color:var(--muted)">
          Supplier: <strong>${esc(po.supplierName)}</strong>. Enter physical quantities delivered today (enter less than remaining to record a partial delivery).
        </p>
        ${po.items.map((it, idx) => {
          const rem = Math.max(0, it.requestedQty - it.receivedQty);
          return `
            <div style="padding:10px;border:1px solid var(--border);border-radius:6px">
              <strong>${esc(it.name)}</strong>
              <div class="cell-sub">Ordered: ${it.requestedQty} · Already received: ${it.receivedQty} · Remaining: ${rem}</div>
              <div class="ops-grid-2" style="margin-top:8px;margin-bottom:0;gap:10px">
                <div class="form-field">
                  <label for="rec-qty-${idx}">Qty delivered now</label>
                  <input id="rec-qty-${idx}" data-rec-pid="${esc(it.productId)}" class="ops-input num" type="number" min="0" max="${rem + 50}" value="${rem}">
                </div>
                <div class="form-field">
                  <label for="rec-exp-${idx}">Batch expiry (if perishable)</label>
                  <input id="rec-exp-${idx}" data-rec-exp-pid="${esc(it.productId)}" class="ops-input" type="date" value="2026-12-14">
                </div>
              </div>
            </div>
          `;
        }).join('')}
        <div class="form-field">
          <label for="rec-note">Delivery / discrepancy note (Optional)</label>
          <input id="rec-note" class="ops-input" type="text" placeholder="e.g. Checked by Andre Daley against supplier invoice">
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button type="button" class="ops-secondary-btn" id="rec-cancel">Cancel</button>
          <button type="submit" class="ops-primary-btn">Post Receipt &amp; Increase Stock</button>
        </div>
      </form>
    `);
    document.getElementById('rec-cancel')?.addEventListener('click', closeModal);
    document.getElementById('receive-po-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const items = [...document.querySelectorAll('[data-rec-pid]')].map((inp) => {
        const pid = inp.dataset.recPid;
        const expInp = document.querySelector(`[data-rec-exp-pid="${pid}"]`);
        return {
          productId: pid,
          qtyReceivedNow: Number(inp.value || 0),
          newExpiryDate: expInp?.value || undefined
        };
      });
      const discrepancyNote = document.getElementById('rec-note')?.value.trim() || '';
      try {
        await store.apiFetch('/api/po/receive', {
          method: 'POST',
          role,
          body: { poId: po.id, items, discrepancyNote }
        });
        closeModal();
        store.notifyPeers('po_received', { poId: po.id });
        await reloadAll();
        showToast(`Delivery posted on ${po.id}. Stock on hand and Inventory Movements updated.`);
      } catch (err) {
        alert(err.message);
      }
    });
  }

  function showNewPoModal() {
    openModal('Create Draft Purchase Order (Pending Owner Approval)', `
      <form id="new-po-form" class="form-stack">
        <div class="form-field">
          <label for="npo-sup">Supplier</label>
          <select id="npo-sup" class="ops-select">
            ${db.suppliers.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label for="npo-prod">Product</label>
          <select id="npo-prod" class="ops-select">
            ${db.products.filter((p) => p.active).map((p) => `<option value="${esc(p.id)}" data-sup="${esc(p.supplierId)}">${esc(p.name)} (On hand: ${p.qtyOnHand}, Min: ${p.minStock})</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label for="npo-qty">Requested quantity</label>
          <input id="npo-qty" class="ops-input num" type="number" min="1" value="36" required>
        </div>
        <div class="form-field">
          <label for="npo-notes">Notes</label>
          <input id="npo-notes" class="ops-input" type="text" placeholder="e.g. Weekend restock request for Owner review">
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button type="button" class="ops-secondary-btn" id="npo-cancel">Cancel</button>
          <button type="submit" class="ops-primary-btn">Save Draft PO</button>
        </div>
      </form>
    `);
    const supSel = document.getElementById('npo-sup');
    const prodSel = document.getElementById('npo-prod');
    prodSel?.addEventListener('change', () => {
      const opt = prodSel.selectedOptions[0];
      if (opt?.dataset?.sup && supSel) supSel.value = opt.dataset.sup;
    });
    document.getElementById('npo-cancel')?.addEventListener('click', closeModal);
    document.getElementById('new-po-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try {
        const res = await store.apiFetch('/api/po/create', {
          method: 'POST',
          role,
          body: {
            supplierId: supSel.value,
            notes: document.getElementById('npo-notes')?.value.trim(),
            items: [{ productId: prodSel.value, requestedQty: Number(document.getElementById('npo-qty').value) }]
          }
        });
        closeModal();
        await reloadAll();
        showToast(`Created Draft ${res.po.id} — awaiting Owner/Manager approval.`);
      } catch (err) {
        alert(err.message);
      }
    });
  }

  function showOptInCustomerModal() {
    openModal('Add Opt-In Loyalty / Pickup Customer (CRM-Lite)', `
      <form id="new-cus-form" class="form-stack">
        <p style="margin:0;font-size:13px;color:var(--muted)">
          Privacy minimization: collect only name and phone with explicit customer consent.
        </p>
        <div class="form-field">
          <label for="nc-name">Customer name (Synthetic demo data only)</label>
          <input id="nc-name" class="ops-input" type="text" autocomplete="name" required placeholder="e.g. Nadine Clarke (Demo)">
        </div>
        <div class="form-field">
          <label for="nc-phone">Phone number (+1 876)</label>
          <input id="nc-phone" class="ops-input" type="tel" autocomplete="tel" required placeholder="+1 (876) 555-0277">
        </div>
        <div class="form-field">
          <label for="nc-pref">Shopping / pickup note (Optional)</label>
          <input id="nc-pref" class="ops-input" type="text" placeholder="e.g. Evening commuter pickup">
        </div>
        <label style="display:flex;gap:8px;align-items:flex-start;font-size:13px;cursor:pointer">
          <input id="nc-consent" type="checkbox" required style="margin-top:3px">
          <span>Customer explicitly consented to store phone number for pickup notifications and loyalty points.</span>
        </label>
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button type="button" class="ops-secondary-btn" id="nc-cancel">Cancel</button>
          <button type="submit" class="ops-primary-btn">Save Opt-In Record</button>
        </div>
      </form>
    `);
    document.getElementById('nc-cancel')?.addEventListener('click', closeModal);
    document.getElementById('new-cus-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try {
        const res = await store.apiFetch('/api/customers', {
          method: 'POST',
          role,
          body: {
            name: document.getElementById('nc-name').value,
            phone: document.getElementById('nc-phone').value,
            preference: document.getElementById('nc-pref').value,
            consentGiven: document.getElementById('nc-consent').checked
          }
        });
        posCustomerId = res.customer.id;
        closeModal();
        await reloadAll();
        showToast(`Saved opt-in customer ${res.customer.name}.`);
      } catch (err) {
        alert(err.message);
      }
    });
  }

  function showDailyDigestModal() {
    const todayIso = db.storeProfile.demoToday;
    const todayTx = db.transactions.filter((t) => t.date === todayIso);
    const todayRev = todayTx.reduce((s, t) => s + t.total, 0);
    const cashRev = todayTx.filter((t) => t.paymentType.startsWith('Cash')).reduce((s, t) => s + t.total, 0);
    const digitalRev = todayRev - cashRev;
    const lowList = (analytics?.lowStockItems || []).slice(0, 5);
    const expList = (analytics?.expiryRiskItems || []).filter((e) => e.daysLeft <= 7);

    const summaryText = [
      `ISLAND FRESH GROCERY — AUTOMATED DAILY CLOSEOUT & ALERT DIGEST`,
      `Date: ${todayIso} (Synthetic Demo Summary)`,
      `------------------------------------------------------------`,
      `• Transactions Closed Today : ${todayTx.length}`,
      `• Gross Counter Revenue     : ${store.formatJmd(todayRev)}`,
      `  - Cash (JMD)              : ${store.formatJmd(cashRev)}`,
      `  - Card & Lynk Digital     : ${store.formatJmd(digitalRev)}`,
      `• Low-Stock Exceptions (${analytics.kpis.lowStockCount} total):`,
      ...lowList.map((l) => `  - ${l.name}: ${l.qtyOnHand} ${l.unit} left (Min ${l.minStock}) -> Suggest +${l.shortfallToTarget}`),
      `• Urgent 7-Day Expiry Alerts (${expList.length} batches):`,
      ...expList.map((e) => `  - ${e.name} [${e.batchNo}]: expires ${e.expiryDate} (${e.daysLeft}d) -> ${e.recommendedAction}`),
      `• Pending Owner Approvals   : ${db.purchaseOrders.filter((p) => p.status === 'draft').length} Draft PO(s), ${db.whatsappOrders.filter((w) => w.status !== 'completed_pos').length} Open Pickup Pre-Order(s)`
    ].join('\n');

    openModal('Automated End-of-Day Sales & Exception Digest', `
      <pre class="receipt-paper" style="white-space:pre-wrap;margin:0">${esc(summaryText)}</pre>
      <div style="margin-top:14px;display:flex;justify-content:flex-end;gap:8px">
        <button type="button" class="ops-secondary-btn" id="copy-digest-btn">Copy Digest</button>
        <button type="button" class="ops-primary-btn" data-print-action>Print Closeout</button>
      </div>
    `);
    document.getElementById('copy-digest-btn')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(summaryText);
      showToast('Copied Daily Closeout Digest to clipboard.');
    });
  }

  function exportAnalyticsCsv() {
    const lines = [
      ['SKU', 'Product Name', 'Category', 'Units Sold', 'Revenue JMD', 'Qty On Hand', 'Min Stock'].join(',')
    ];
    for (const row of analytics.topMovers.concat(analytics.slowMovers)) {
      lines.push([
        row.sku,
        `"${String(row.name).replace(/"/g, '""')}"`,
        `"${String(row.category).replace(/"/g, '""')}"`,
        row.unitsSold,
        row.revenue,
        row.qtyOnHand,
        row.minStock
      ].join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `island-fresh-analytics-${analyticsDays}d.csv`;
    a.click();
  }

  // =========================================================================
  // RENDER DISPATCHER & EVENT DELEGATION
  // =========================================================================
  function render() {
    if (!db || !analytics) return;
    ensureAllowedView();
    syncChromeControls();

    const root = document.getElementById('ops-view-root');
    if (!root) return;

    if (activeView === 'overview') {
      root.innerHTML = renderOverview();
      mountOverviewCharts();
    } else if (activeView === 'pos') {
      root.innerHTML = renderPos();
      wirePosInputs();
    } else if (activeView === 'inventory') {
      root.innerHTML = renderInventory();
      wireInventoryInputs();
    } else if (activeView === 'purchasing') {
      root.innerHTML = renderPurchasing();
    } else if (activeView === 'stock-control') {
      root.innerHTML = renderStockControl();
      wireCycleCountForm();
    } else if (activeView === 'whatsapp-queue') {
      root.innerHTML = renderWhatsappQueue();
    } else if (activeView === 'analytics') {
      root.innerHTML = renderAnalytics();
      mountAnalyticsCharts();
      wireAnalyticsFilters();
    } else if (activeView === 'forecasting') {
      root.innerHTML = renderForecasting();
      mountForecastCharts();
      wireForecastControls();
    }
  }

  function wirePosInputs() {
    const sInp = document.getElementById('pos-search-input');
    sInp?.addEventListener('input', (ev) => {
      posSearch = ev.target.value;
      const pos = sInp.selectionStart;
      render();
      const fresh = document.getElementById('pos-search-input');
      if (fresh) { fresh.focus(); fresh.setSelectionRange(pos, pos); }
    });
    sInp?.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        if (ev.isComposing || ev.keyCode === 229) return;
        const q = posSearch.trim();
        const exact = db.products.find((p) => p.active && (p.barcode === q || p.sku.toLowerCase() === q.toLowerCase()));
        if (exact) {
          ev.preventDefault();
          addToPosCart(exact.id, 1);
          posSearch = '';
          render();
          document.getElementById('pos-search-input')?.focus();
        }
      }
    });

    document.getElementById('pos-customer-select')?.addEventListener('change', (e) => { posCustomerId = e.target.value; });
    document.getElementById('pos-payment-select')?.addEventListener('change', (e) => { posPayment = e.target.value; render(); });
    document.getElementById('pos-tendered-input')?.addEventListener('input', (e) => { posCashTendered = e.target.value; render(); });
    document.getElementById('pos-override-chk')?.addEventListener('change', (e) => { posManagerOverride = e.target.checked; render(); });
    document.getElementById('pos-override-reason')?.addEventListener('input', (e) => { posOverrideReason = e.target.value; });

    document.getElementById('pos-clear-btn')?.addEventListener('click', () => {
      posCart = [];
      posWhatsappOrderId = null;
      posManagerOverride = false;
      render();
    });

    // 1-Click Test Case Preset: Parboiled Rice starts at 42 lb (minStock 40) -> ring 3 lb to drop to 39 & trigger Low-Stock + Draft PO!
    document.getElementById('pos-demo-preset-low')?.addEventListener('click', () => {
      posCart = [
        { productId: 'PRD-002', qty: 3 },
        { productId: 'PRD-020', qty: 2 }
      ];
      render();
      showToast('Loaded Test Case Basket: 3 lb Parboiled White Rice (currently 42 lb vs 40 min) + 2 Wata. Complete sale to trigger Low-Stock Alert & Draft PO!');
    });

    document.getElementById('pos-new-customer-btn')?.addEventListener('click', showOptInCustomerModal);

    document.getElementById('pos-complete-btn')?.addEventListener('click', async () => {
      if (posCart.length === 0) return;
      const itemsWithDetails = posCart.map((c) => {
        const p = db.products.find((x) => x.id === c.productId);
        return {
          productId: c.productId,
          name: p?.name || c.productId,
          qty: c.qty,
          unitPrice: p?.price || 0,
          lineTotal: (p?.price || 0) * c.qty
        };
      });
      const computedTotal = itemsWithDetails.reduce((s, x) => s + x.lineTotal, 0);
      try {
        const res = await store.submitSale({
          items: posCart,
          itemsWithDetails,
          computedTotal,
          paymentType: posPayment,
          cashier: role === 'manager' ? 'Marcia Campbell' : 'Keisha Brown',
          customerId: posCustomerId || null,
          allowNegativeOverride: posManagerOverride,
          overrideReason: posOverrideReason,
          whatsappOrderId: posWhatsappOrderId
        });
        posCart = [];
        posCashTendered = '';
        posWhatsappOrderId = null;
        posManagerOverride = false;
        await reloadAll();
        showReceiptModal(res.transaction);
        if (res.triggeredLowStock?.length > 0) {
          const names = res.triggeredLowStock.map((x) => `${x.name} (${x.qtyOnHand} ${x.unit} left)`).join(', ');
          const poMsg = res.draftedPos?.length ? ` Draft PO ${res.draftedPos.map((d) => d.id).join(', ')} queued for Owner approval.` : '';
          showToast(`Low-stock alert triggered: ${names}.${poMsg}`);
        } else if (res.queuedOffline) {
          showToast(`Offline sale ${res.transaction.id} saved to local queue.`);
        }
      } catch (err) {
        alert(err.message);
      }
    });
  }

  function wireInventoryInputs() {
    const inp = document.getElementById('inv-search-input');
    inp?.addEventListener('input', (ev) => {
      invSearch = ev.target.value;
      const p = inp.selectionStart;
      render();
      const fresh = document.getElementById('inv-search-input');
      if (fresh) { fresh.focus(); fresh.setSelectionRange(p, p); }
    });
  }

  function wireCycleCountForm() {
    const sel = document.getElementById('cc-product');
    const expInp = document.getElementById('cc-expected');
    const actInp = document.getElementById('cc-actual');
    const prev = document.getElementById('cc-variance-preview');
    const form = document.getElementById('cycle-count-form');

    function updatePreview() {
      const eVal = Number(expInp.value || 0);
      const aVal = Number(actInp.value || 0);
      const diff = aVal - eVal;
      prev.textContent = diff === 0
        ? 'Variance: 0 units (Exact system match)'
        : `Variance: ${diff > 0 ? `+${diff}` : diff} units (${diff < 0 ? 'Shortage / shrinkage' : 'Overage'})`;
    }

    sel?.addEventListener('change', () => {
      const p = db.products.find((x) => x.id === sel.value);
      if (p) {
        expInp.value = p.qtyOnHand;
        actInp.value = p.qtyOnHand;
        updatePreview();
      }
    });
    actInp?.addEventListener('input', updatePreview);

    form?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try {
        const res = await store.apiFetch('/api/cycle-count', {
          method: 'POST',
          role,
          body: {
            productId: sel.value,
            actualQty: Number(actInp.value),
            reason: document.getElementById('cc-reason').value
          }
        });
        store.notifyPeers('cycle_count_logged', {});
        await reloadAll();
        showToast(`Cycle count ${res.cycleCount.id} recorded (Variance: ${res.cycleCount.variance}). Stock reconciled to ${res.updatedQty}.`);
      } catch (err) {
        alert(err.message);
      }
    });
  }

  function wireAnalyticsFilters() {
    document.getElementById('an-days')?.addEventListener('change', async (ev) => {
      analyticsDays = Number(ev.target.value);
      await reloadAll();
    });
    document.getElementById('an-cat')?.addEventListener('change', async (ev) => {
      analyticsCategory = ev.target.value;
      await reloadAll();
    });
    document.getElementById('export-analytics-csv')?.addEventListener('click', exportAnalyticsCsv);
    document.getElementById('print-analytics-btn')?.addEventListener('click', () => window.print());
  }

  function wireForecastControls() {
    document.getElementById('fc-product-select')?.addEventListener('change', (ev) => {
      selectedForecastProductId = ev.target.value;
      render();
    });
    document.getElementById('open-daily-digest-btn')?.addEventListener('click', showDailyDigestModal);
  }

  function addToPosCart(productId, delta = 1) {
    const existing = posCart.find((c) => c.productId === productId);
    if (existing) {
      existing.qty += delta;
      if (existing.qty <= 0) {
        posCart = posCart.filter((c) => c.productId !== productId);
      }
    } else if (delta > 0) {
      posCart.push({ productId, qty: delta });
    }
  }

  async function reloadAll() {
    try {
      const state = await store.loadState({ days: analyticsDays, category: analyticsCategory, role });
      db = state.db;
      analytics = state.analytics;
      render();
    } catch {
      render();
    }
  }

  // =========================================================================
  // GLOBAL SHELL LISTENERS (Navigation, Role Switcher, Offline Mode, Modals)
  // =========================================================================
  window.addEventListener('hashchange', () => {
    const h = (window.location.hash || '#overview').replace('#', '');
    if (h) {
      activeView = h;
      closeMobileSidebar();
      render();
    }
  });

  document.getElementById('role-select')?.addEventListener('change', async (ev) => {
    role = ev.target.value;
    store.setRole(role);
    await reloadAll();
    showToast(`Switched active session to ${ev.target.selectedOptions[0]?.textContent || role}.`);
  });

  document.getElementById('offline-toggle-btn')?.addEventListener('click', () => {
    const next = !store.isOfflineSimulated();
    store.setOfflineSimulated(next);
    render();
    showToast(next
      ? 'Simulated internet outage enabled: POS sales now queue locally in browser storage.'
      : 'Online connection restored.');
  });

  document.getElementById('sync-queue-btn')?.addEventListener('click', async () => {
    try {
      const res = await store.syncOfflineSales();
      await reloadAll();
      showToast(`Synchronized ${res.syncedCount} queued offline sale(s) to central inventory ledger.`);
    } catch (err) {
      alert(err.message);
    }
  });

  document.getElementById('reset-demo-btn')?.addEventListener('click', async () => {
    if (!confirm('Reset the demo database back to the clean 28-day Jamaican seeded state?')) return;
    try {
      await store.apiFetch('/api/reset', { method: 'POST', role: 'manager' });
      localStorage.removeItem('island_fresh_offline_pos_queue_v1');
      store.setOfflineSimulated(false);
      await reloadAll();
      showToast('Database reset to clean initial 28-day Jamaican dataset.');
    } catch (err) {
      alert(err.message);
    }
  });

  // Global top search bar quick jump (0ms keyboard shortcut `/`)
  const globalJump = document.getElementById('global-sku-jump');
  document.addEventListener('keydown', (ev) => {
    if (ev.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
      ev.preventDefault();
      const posInp = document.getElementById('pos-search-input');
      (posInp || globalJump)?.focus();
    }
    if (ev.key === 'Escape') {
      closeMobileSidebar();
    }
  });

  globalJump?.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && globalJump.value.trim()) {
      if (ev.isComposing || ev.keyCode === 229) return;
      const val = globalJump.value.trim();
      globalJump.value = '';
      if (ROLE_VIEWS[role]?.includes('pos')) {
        posSearch = val;
        activeView = 'pos';
        window.location.hash = '#pos';
      } else {
        invSearch = val;
        activeView = 'inventory';
        window.location.hash = '#inventory';
      }
      render();
    }
  });

  // Mobile sidebar drawer controls
  const sidebar = document.getElementById('ops-sidebar');
  const sbBackdrop = document.getElementById('mobile-sidebar-backdrop');
  function closeMobileSidebar() {
    sidebar?.classList.remove('is-open');
    if (sbBackdrop) sbBackdrop.hidden = true;
  }
  document.getElementById('mobile-nav-open')?.addEventListener('click', () => {
    sidebar?.classList.add('is-open');
    if (sbBackdrop) sbBackdrop.hidden = false;
  });
  document.getElementById('mobile-nav-close')?.addEventListener('click', closeMobileSidebar);
  sbBackdrop?.addEventListener('click', closeMobileSidebar);

  const opsModal = document.getElementById('ops-modal-dialog');
  document.getElementById('ops-modal-close')?.addEventListener('click', closeModal);
  if (opsModal && !('closedBy' in HTMLDialogElement.prototype)) {
    let pointerDownOutside = false;
    const isOutsideModal = (ev) => {
      const r = opsModal.getBoundingClientRect();
      return ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom;
    };
    opsModal.addEventListener('pointerdown', (ev) => {
      pointerDownOutside = ev.target === opsModal && isOutsideModal(ev);
    });
    opsModal.addEventListener('pointerup', (ev) => {
      if (pointerDownOutside && ev.target === opsModal && isOutsideModal(ev)) opsModal.close();
      pointerDownOutside = false;
    });
  }

  // Delegated view actions
  document.addEventListener('click', async (ev) => {
    if (ev.target.closest('[data-print-action]')) {
      window.print();
      return;
    }
    const gotoBtn = ev.target.closest('[data-goto]');
    if (gotoBtn) {
      activeView = gotoBtn.dataset.goto;
      window.location.hash = `#${activeView}`;
      render();
      return;
    }

    const ovTab = ev.target.closest('[data-ov-series]');
    if (ovTab) {
      overviewSeriesKey = ovTab.dataset.ovSeries;
      render();
      return;
    }

    const posCat = ev.target.closest('[data-pos-cat]');
    if (posCat) {
      posCategory = posCat.dataset.posCat;
      render();
      return;
    }

    const posAdd = ev.target.closest('[data-pos-add]');
    if (posAdd) {
      addToPosCart(posAdd.dataset.posAdd, 1);
      render();
      return;
    }

    const cartDelta = ev.target.closest('[data-cart-delta]');
    if (cartDelta) {
      addToPosCart(cartDelta.dataset.pid, Number(cartDelta.dataset.cartDelta));
      render();
      return;
    }

    const viewRec = ev.target.closest('[data-view-receipt]');
    if (viewRec) {
      const tx = db.transactions.find((t) => t.id === viewRec.dataset.viewReceipt);
      if (tx) showReceiptModal(tx);
      return;
    }

    const invCard = ev.target.closest('[data-inv-filter]');
    if (invCard) {
      invFilter = invCard.dataset.invFilter;
      render();
      return;
    }

    const poCard = ev.target.closest('[data-po-filter]');
    if (poCard) {
      poFilter = poCard.dataset.poFilter;
      render();
      return;
    }

    if (ev.target.closest('#open-new-po-modal')) {
      showNewPoModal();
      return;
    }

    const approveBtn = ev.target.closest('[data-approve-po]');
    if (approveBtn) {
      try {
        await store.apiFetch('/api/po/status', {
          method: 'POST',
          role,
          body: { poId: approveBtn.dataset.approvePo, status: 'approved' }
        });
        await reloadAll();
        showToast(`Purchase Order ${approveBtn.dataset.approvePo} approved by Marcia Campbell — ready for supplier delivery.`);
      } catch (err) {
        alert(err.message);
      }
      return;
    }

    const recModalBtn = ev.target.closest('[data-receive-modal]');
    if (recModalBtn) {
      showReceivePoModal(recModalBtn.dataset.receiveModal);
      return;
    }

    const expActBtn = ev.target.closest('[data-exp-action]');
    if (expActBtn) {
      try {
        const res = await store.apiFetch('/api/expiry-action', {
          method: 'POST',
          role,
          body: { productId: expActBtn.dataset.pid, actionType: expActBtn.dataset.expAction, qty: 1 }
        });
        await reloadAll();
        showToast(res.message);
      } catch (err) {
        alert(err.message);
      }
      return;
    }

    const waPack = ev.target.closest('[data-wa-pack]');
    if (waPack) {
      try {
        await store.apiFetch('/api/whatsapp/status', {
          method: 'POST',
          role,
          body: {
            orderId: waPack.dataset.waPack,
            status: 'ready_for_pickup',
            assignedStaff: role === 'manager' ? 'Marcia Campbell' : 'Keisha Brown',
            staffReply: 'Your Island Fresh bag is verified, packed, and ready at the 42 Burke Road pickup counter!'
          }
        });
        store.notifyPeers('whatsapp_status_updated', {});
        await reloadAll();
        showToast(`Order ${waPack.dataset.waPack} confirmed & marked Ready for Pickup.`);
      } catch (err) {
        alert(err.message);
      }
      return;
    }

    const waToPos = ev.target.closest('[data-wa-to-pos]');
    if (waToPos) {
      const ord = db.whatsappOrders.find((w) => w.id === waToPos.dataset.waToPos);
      if (ord) {
        posCart = ord.items.map((it) => ({ productId: it.productId, qty: it.qty }));
        posWhatsappOrderId = ord.id;
        activeView = 'pos';
        window.location.hash = '#pos';
        render();
        showToast(`Loaded WhatsApp Pre-Order ${ord.id} (${ord.customerName}) into POS Register.`);
      }
      return;
    }

    const draftFcBtn = ev.target.closest('[data-draft-forecast-po]');
    if (draftFcBtn) {
      try {
        const res = await store.apiFetch('/api/po/create', {
          method: 'POST',
          role,
          body: {
            supplierId: draftFcBtn.dataset.sup,
            createdBy: 'Advisory AI Forecast (Pending Owner Approval)',
            notes: 'Generated from 6-day weighted demand forecast — requires Owner review before ordering.',
            items: [{
              productId: draftFcBtn.dataset.draftForecastPo,
              suggestedQty: Number(draftFcBtn.dataset.qty),
              requestedQty: Number(draftFcBtn.dataset.qty)
            }]
          }
        });
        await reloadAll();
        showToast(`Created Draft ${res.po.id} from AI forecast — pending Owner approval in POs & Receiving.`);
      } catch (err) {
        alert(err.message);
      }
      return;
    }

    const abcBtn = ev.target.closest('[data-abc-filter]');
    if (abcBtn) {
      abcFilter = abcBtn.dataset.abcFilter;
      render();
    }
  });

  // Re-render charts cleanly on window resize
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (activeView === 'overview') mountOverviewCharts();
      if (activeView === 'analytics') mountAnalyticsCharts();
      if (activeView === 'forecasting') mountForecastCharts();
    }, 150);
  });

  store.onSync((ev) => {
    if (ev.eventType !== 'role_changed') reloadAll();
  });

  // Render immediately from synchronous snapshot, then hydrate from live API
  render();
  reloadAll();
})();
