// Island Fresh Public Promotional & Catalogue Website Controller
// - Syncs live product availability & JMD prices with POS database
// - Drives "The Live Thing": Burke Road Pickup Slip + Tear-Off Pre-Order Coupon
// - Runs Grounded AI Customer Assistant with uncertainty fallback & staff escalation
// - Progressive motion reveal & Spanish Town live store clock

(() => {
  const store = window.IslandFreshStore;
  let currentProducts = window.__ISLAND_FRESH_SEED__?.db?.products || [];
  let stockFilter = 'all';
  let searchQuery = '';
  let lastEscalationContext = '';

  // 1. Live Spanish Town Store Status Clock (America/Jamaica, UTC-5 year-round)
  function updateJamaicaStoreClock() {
    const statusEl = document.getElementById('live-store-status');
    if (!statusEl) return;
    try {
      const fmt = new Intl.DateTimeFormat('en-JM', {
        timeZone: 'America/Jamaica',
        weekday: 'short',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });
      const parts = fmt.formatToParts(new Date());
      const wk = parts.find((p) => p.type === 'weekday')?.value || '';
      const hr24 = Number(
        new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Jamaica', hour: '2-digit', hour12: false }).format(new Date())
      );
      const isSunday = wk.toLowerCase().startsWith('sun');
      const isOpen = !isSunday && hr24 >= 7 && hr24 < 20;
      statusEl.textContent = isOpen
        ? `OPEN NOW IN SPANISH TOWN (${fmt.format(new Date())}) · Closes 8:00 p.m.`
        : `CLOSED RIGHT NOW IN SPANISH TOWN (${fmt.format(new Date())}) · Pre-Orders Open for Mon–Sat 7 a.m.–8 p.m.`;
    } catch {
      statusEl.textContent = 'Monday – Saturday · 7:00 a.m. – 8:00 p.m. · Closed Sundays';
    }
  }

  // 2. Render 10 Grocery Aisles from live shared dataset
  function renderAisles() {
    const root = document.getElementById('aisle-bars-root');
    if (!root) return;

    const q = searchQuery.trim().toLowerCase();
    const activeItems = currentProducts.filter((p) => {
      if (!p.active) return false;
      if (stockFilter === 'in' && p.qtyOnHand <= 0) return false;
      if (stockFilter === 'low' && p.qtyOnHand > p.minStock) return false;
      if (q && !`${p.name} ${p.category} ${p.sku}`.toLowerCase().includes(q)) return false;
      return true;
    });

    const grouped = new Map();
    for (const p of activeItems) {
      if (!grouped.has(p.category)) grouped.set(p.category, []);
      grouped.get(p.category).push(p);
    }

    if (grouped.size === 0) {
      root.innerHTML = `<div class="aisle-bar"><div class="aisle-panel"><p class="aisle-item-sub">No active grocery items match "${escapeHtml(searchQuery)}". Try clearing the filter or ask our Store Assistant.</p></div></div>`;
      return;
    }

    // Preserve currently expanded categories when re-rendering
    const openTitles = new Set(
      [...root.querySelectorAll('details.aisle-bar[open]')].map((d) => d.dataset.category)
    );
    const isFirstRender = root.children.length === 0;

    let idx = 0;
    const html = [];
    for (const [category, items] of grouped.entries()) {
      const shouldOpen = q.length > 0 || stockFilter === 'low' || openTitles.has(category) || (isFirstRender && idx === 0);
      idx += 1;
      const lowCount = items.filter((i) => i.qtyOnHand <= i.minStock).length;
      html.push(`
        <details class="aisle-bar" data-category="${escapeHtml(category)}" ${shouldOpen ? 'open' : ''}>
          <summary>
            <span>${escapeHtml(category)}</span>
            <span class="aisle-bar-meta">
              <span class="num">${items.length} items${lowCount ? ` · ${lowCount} low` : ''}</span>
              <span class="aisle-plus" aria-hidden="true">+</span>
            </span>
          </summary>
          <div class="aisle-panel">
            ${items.map((item) => {
              const out = item.qtyOnHand <= 0;
              const low = !out && item.qtyOnHand <= item.minStock;
              const stockText = out
                ? '<span class="stock-low">Out of stock</span>'
                : low
                  ? `<span class="stock-low">Low stock · ${item.qtyOnHand} ${escapeHtml(item.unit)} left</span>`
                  : `In stock · ${item.qtyOnHand} ${escapeHtml(item.unit)}`;
              return `
                <div class="aisle-item-row">
                  <div class="aisle-item-info">
                    <p class="aisle-item-name">${escapeHtml(item.name)}</p>
                    <p class="aisle-item-sub">${stockText} · ${escapeHtml(item.shelf || item.sku)}</p>
                  </div>
                  <div class="aisle-item-right">
                    <span class="aisle-item-price num">${store.formatJmd(item.price)} / ${escapeHtml(item.unit)}</span>
                    <button
                      type="button"
                      class="slip-add-btn"
                      data-add-slip="${escapeHtml(item.id)}"
                      ${out ? 'disabled' : ''}
                      aria-label="Add ${escapeHtml(item.name)} to pickup slip"
                    >${out ? 'Sold Out' : '+ Slip'}</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </details>
      `);
    }
    root.innerHTML = html.join('');
  }

  // 3. Render & manage the Burke Road Pickup Slip + sync to Coupon Preview
  function renderPickupSlip() {
    const listEl = document.getElementById('pickup-slip-list');
    const totalEl = document.getElementById('pickup-slip-total');
    const couponPreview = document.getElementById('coupon-items-preview');
    if (!listEl || !totalEl) return;

    const slip = store.getPickupSlip();
    if (slip.length === 0) {
      listEl.innerHTML = '<li class="slip-empty">No items clipped yet. Tap “+ Slip” beside any grocery item in the aisles.</li>';
      totalEl.textContent = 'J$0';
      if (couponPreview) {
        couponPreview.textContent = 'No custom items clipped yet: submitting sends a sample commuter basket (2 lb Parboiled Rice, 1 Serge UHT Milk, 1 Hardough Bread) so you can test the counter queue immediately.';
      }
      return;
    }

    let sum = 0;
    listEl.innerHTML = slip.map((entry) => {
      const prod = currentProducts.find((p) => p.id === entry.productId) || entry;
      const lineTotal = prod.price * entry.qty;
      sum += lineTotal;
      return `
        <li class="slip-line">
          <span class="slip-line-name">${escapeHtml(prod.name)} <span class="num">(${store.formatJmd(lineTotal)})</span></span>
          <span class="slip-qty-controls">
            <button type="button" class="slip-qty-btn" data-slip-delta="-1" data-pid="${escapeHtml(entry.productId)}" aria-label="Decrease quantity of ${escapeHtml(prod.name)}">−</button>
            <strong class="num">${entry.qty}</strong>
            <button type="button" class="slip-qty-btn" data-slip-delta="1" data-pid="${escapeHtml(entry.productId)}" aria-label="Increase quantity of ${escapeHtml(prod.name)}">+</button>
          </span>
        </li>
      `;
    }).join('');

    totalEl.textContent = store.formatJmd(sum);
    if (couponPreview) {
      const summaryText = slip.map((e) => {
        const p = currentProducts.find((x) => x.id === e.productId) || e;
        return `${e.qty}× ${p.name}`;
      }).join(', ');
      couponPreview.textContent = `Pickup Slip (${store.formatJmd(sum)} est.): ${summaryText}`;
    }
  }

  function addToSlip(productId) {
    const prod = currentProducts.find((p) => p.id === productId);
    if (!prod || prod.qtyOnHand <= 0) return;
    const slip = store.getPickupSlip();
    const existing = slip.find((x) => x.productId === productId);
    if (existing) {
      existing.qty = Math.min(prod.qtyOnHand, existing.qty + 1);
    } else {
      slip.push({ productId: prod.id, name: prod.name, price: prod.price, unit: prod.unit, qty: 1 });
    }
    store.setPickupSlip(slip);
    renderPickupSlip();
  }

  function adjustSlipQty(productId, delta) {
    const prod = currentProducts.find((p) => p.id === productId);
    const maxQty = prod ? Math.max(1, prod.qtyOnHand) : 99;
    let slip = store.getPickupSlip();
    const target = slip.find((x) => x.productId === productId);
    if (!target) return;
    target.qty += delta;
    if (target.qty <= 0) {
      slip = slip.filter((x) => x.productId !== productId);
    } else {
      target.qty = Math.min(maxQty, target.qty);
    }
    store.setPickupSlip(slip);
    renderPickupSlip();
  }

  // 4. Coupon Pre-Order Form Validation (modern-web-guidance accessible-error-announcement: dynamic aria-describedby + polite live summary)
  function wireCouponForm() {
    const form = document.getElementById('coupon-preorder-form');
    if (!form) return;

    const hasUserInvalid = typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('selector(:user-invalid)');
    const summary = document.getElementById('coupon-error-summary');
    const confirmBox = document.getElementById('coupon-confirmation');
    const nameInput = document.getElementById('cp-name');
    const phoneInput = document.getElementById('cp-phone');
    const windowSelect = document.getElementById('cp-window');
    const notesInput = document.getElementById('cp-notes');
    const consentInput = document.getElementById('cp-consent');

    function setFieldError(input, msg) {
      const errId = input.dataset.error;
      const errEl = errId ? document.getElementById(errId) : null;
      input.setAttribute('aria-invalid', 'true');
      if (!hasUserInvalid) input.classList.add('user-invalid-fallback');
      if (errEl) {
        errEl.textContent = msg;
        errEl.hidden = false;
        input.setAttribute('aria-describedby', errId);
      }
    }

    function clearFieldError(input) {
      const errId = input.dataset.error;
      const errEl = errId ? document.getElementById(errId) : null;
      input.setAttribute('aria-invalid', 'false');
      input.removeAttribute('aria-describedby');
      input.classList.remove('user-invalid-fallback');
      if (errEl) {
        errEl.textContent = '';
        errEl.hidden = true;
      }
    }

    [nameInput, phoneInput].forEach((inp) => {
      inp?.addEventListener('input', () => {
        if (inp.getAttribute('aria-invalid') === 'true' && inp.value.trim()) clearFieldError(inp);
      });
    });
    consentInput?.addEventListener('change', () => {
      if (consentInput.getAttribute('aria-invalid') === 'true' && consentInput.checked) clearFieldError(consentInput);
    });

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      [nameInput, phoneInput, consentInput].forEach((inp) => inp && clearFieldError(inp));
      summary.hidden = true;
      summary.textContent = '';
      confirmBox.hidden = true;

      const errors = [];
      if (!nameInput.value.trim()) {
        const msg = 'Enter your name or cookshop name so we can label your bag.';
        setFieldError(nameInput, msg);
        errors.push({ input: nameInput, id: 'cp-name', msg });
      }
      if (!phoneInput.value.trim()) {
        const msg = 'Enter a contact phone number (for example +1 876 555 0199).';
        setFieldError(phoneInput, msg);
        errors.push({ input: phoneInput, id: 'cp-phone', msg });
      }
      if (!consentInput.checked) {
        const msg = 'Tick the opt-in consent box before submitting your contact number.';
        setFieldError(consentInput, msg);
        errors.push({ input: consentInput, id: 'cp-consent', msg });
      }

      if (errors.length > 0) {
        summary.innerHTML = `Please check ${errors.length} field${errors.length > 1 ? 's' : ''}: ` +
          errors.map((e) => `<a href="#${e.id}" style="color:inherit;text-decoration:underline">${escapeHtml(e.msg)}</a>`).join(' · ');
        summary.hidden = false;
        errors[0].input.focus();
        return;
      }

      let items = store.getPickupSlip();
      if (items.length === 0) {
        items = [
          { productId: 'PRD-002', qty: 2 },
          { productId: 'PRD-026', qty: 1 },
          { productId: 'PRD-025', qty: 1 }
        ];
      }

      try {
        const res = await store.apiFetch('/api/whatsapp/order', {
          method: 'POST',
          body: {
            customerName: nameInput.value.trim(),
            customerPhone: phoneInput.value.trim(),
            pickupWindow: windowSelect.value,
            notes: notesInput.value.trim(),
            consentOptIn: true,
            items
          }
        });
        store.setPickupSlip([]);
        renderPickupSlip();
        store.notifyPeers('whatsapp_order_created', { orderId: res.order.id });
        confirmBox.innerHTML = `
          <strong>Pre-order ${escapeHtml(res.order.id)} sent to Burke Road Counter!</strong><br>
          ${escapeHtml(res.botNote)}<br>
          <a href="./whatsapp/">View in WhatsApp Sandbox →</a> &nbsp;·&nbsp; <a href="./app/#whatsapp-queue">View in Staff Queue →</a>
        `;
        confirmBox.hidden = false;
        form.reset();
      } catch (err) {
        // Offline / static demo fallback
        const mockId = `WA-${Math.floor(1050 + Math.random() * 90)}`;
        confirmBox.innerHTML = `
          <strong>Simulated Pre-Order ${mockId} recorded locally!</strong><br>
          Estimated pickup window: ${escapeHtml(windowSelect.value)}. <a href="./whatsapp/">Open WhatsApp Sandbox →</a>
        `;
        confirmBox.hidden = false;
      }
    });
  }

  // 5. Grounded AI Customer Assistant Drawer
  function wireAssistant() {
    const drawer = document.getElementById('assistant-drawer');
    const backdrop = document.getElementById('assistant-backdrop');
    const closeBtn = document.getElementById('assistant-close');
    const form = document.getElementById('assistant-form');
    const input = document.getElementById('assistant-input');
    const msgBox = document.getElementById('assistant-messages');
    const escBox = document.getElementById('assistant-escalation-box');
    const escContact = document.getElementById('esc-contact');
    const escBtn = document.getElementById('esc-send-btn');
    let lastTrigger = null;

    function openDrawer(triggerEl) {
      lastTrigger = triggerEl || document.activeElement;
      drawer.hidden = false;
      backdrop.hidden = false;
      requestAnimationFrame(() => {
        drawer.classList.add('is-open');
        backdrop.classList.add('is-open');
        input.focus();
      });
    }

    function closeDrawer() {
      drawer.classList.remove('is-open');
      backdrop.classList.remove('is-open');
      setTimeout(() => {
        drawer.hidden = true;
        backdrop.hidden = true;
        if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
      }, 220);
    }

    document.querySelectorAll('[data-open-assistant]').forEach((btn) => {
      btn.addEventListener('click', () => openDrawer(btn));
    });
    closeBtn?.addEventListener('click', closeDrawer);
    backdrop?.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawer && !drawer.hidden) closeDrawer();
    });

    function appendMessage(role, text, meta) {
      const div = document.createElement('div');
      div.className = `chat-msg ${role === 'user' ? 'chat-msg-user' : 'chat-msg-bot'}`;
      const p = document.createElement('p');
      p.textContent = text;
      div.appendChild(p);
      if (meta) {
        const m = document.createElement('span');
        m.className = 'chat-meta';
        m.textContent = meta;
        div.appendChild(m);
      }
      msgBox.appendChild(div);
      msgBox.scrollTop = msgBox.scrollHeight;
    }

    async function handleQuestion(qText) {
      const trimmed = qText.trim();
      if (!trimmed) return;
      appendMessage('user', trimmed, 'Customer Enquiry');
      input.value = '';
      const res = await store.askChatbot(trimmed);
      const badgeMap = {
        grounded: 'Verified Store Policy',
        grounded_inventory: 'Live POS Demo Stock Lookup',
        fallback_escalation: 'Policy Boundary · Staff Escalation Available',
        fallback_uncertainty: 'Uncertainty Fallback · Refused to Guess'
      };
      appendMessage('bot', res.reply, badgeMap[res.confidence] || 'Store Assistant');
      if (res.escalateSuggested) {
        lastEscalationContext = trimmed;
        escBox.hidden = false;
      } else {
        escBox.hidden = true;
      }
    }

    form?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      handleQuestion(input.value);
    });

    document.querySelectorAll('[data-ask]').forEach((chip) => {
      chip.addEventListener('click', () => handleQuestion(chip.dataset.ask));
    });

    escBtn?.addEventListener('click', async () => {
      const contact = escContact.value.trim() || 'Web Visitor (No phone supplied)';
      await store.askChatbot('', {
        escalate: true,
        customerContact: contact,
        question: lastEscalationContext,
        reason: 'Customer requested counter staff follow-up from chatbot fallback'
      });
      escBox.hidden = true;
      escContact.value = '';
      appendMessage('bot', `Handoff logged for ${contact}. Counter staff (Marcia / Keisha) will see your enquiry in the Store Operations Console.`, 'Escalated to Human Staff');
    });

    if (window.location.hash === '#assistant') {
      openDrawer();
    }
  }

  // 6. Drag-row Carousel Controls & Progress Bar
  function wireCarousel() {
    const track = document.getElementById('moments-track');
    const prev = document.getElementById('moments-prev');
    const next = document.getElementById('moments-next');
    const bar = document.getElementById('moments-progress-bar');
    if (!track) return;

    function updateProgress() {
      const maxScroll = Math.max(1, track.scrollWidth - track.clientWidth);
      const pct = Math.min(100, Math.max(18, (track.scrollLeft / maxScroll) * 82 + 18));
      if (bar) bar.style.width = `${pct.toFixed(1)}%`;
    }

    prev?.addEventListener('click', () => track.scrollBy({ left: -320, behavior: 'smooth' }));
    next?.addEventListener('click', () => track.scrollBy({ left: 320, behavior: 'smooth' }));
    track.addEventListener('scroll', updateProgress, { passive: true });
    updateProgress();
  }

  // 7. Progressive Staggered Entrance & Scroll-Linked Photo Drift
  function wireMotion() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.documentElement.classList.add('js-motion');

    document.querySelectorAll('.reveal-group').forEach((group) => {
      group.querySelectorAll('.reveal-item').forEach((el, idx) => {
        el.style.setProperty('--stagger', `${Math.min(idx * 75, 240)}ms`);
      });
    });

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );

    document.querySelectorAll('.reveal-item').forEach((el) => io.observe(el));

    // Gentle GPU-only scale/translateY drift on Spanish Town photo
    const driftPhoto = document.querySelector('.drift-photo');
    if (driftPhoto) {
      let ticking = false;
      window.addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          const rect = driftPhoto.getBoundingClientRect();
          const progress = Math.max(-1, Math.min(1, (window.innerHeight * 0.5 - rect.top) / window.innerHeight));
          driftPhoto.style.transform = `scale(1.05) translateY(${(progress * 14).toFixed(1)}px)`;
          ticking = false;
        });
      }, { passive: true });
    }
  }

  function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  async function refreshFromSharedStore() {
    try {
      const state = await store.loadState({ role: 'cashier' });
      if (state?.db?.products) {
        currentProducts = state.db.products;
        const syncBadge = document.getElementById('slip-sync-badge');
        if (syncBadge) {
          syncBadge.textContent = state.source === 'live_api' ? 'Live POS Sync' : 'Demo Snapshot';
        }
        renderAisles();
        renderPickupSlip();
      }
    } catch {}
  }

  // Boot immediately
  updateJamaicaStoreClock();
  setInterval(updateJamaicaStoreClock, 30000);
  renderAisles();
  renderPickupSlip();
  wireCouponForm();
  wireAssistant();
  wireCarousel();
  wireMotion();
  refreshFromSharedStore();

  // Delegated clicks for "+ Slip", qty buttons, and filters
  document.addEventListener('click', (ev) => {
    const addBtn = ev.target.closest('[data-add-slip]');
    if (addBtn) {
      addToSlip(addBtn.dataset.addSlip);
      return;
    }
    const qtyBtn = ev.target.closest('[data-slip-delta]');
    if (qtyBtn) {
      adjustSlipQty(qtyBtn.dataset.pid, Number(qtyBtn.dataset.slipDelta));
      return;
    }
    const filterBtn = ev.target.closest('[data-stock-filter]');
    if (filterBtn) {
      stockFilter = filterBtn.dataset.stockFilter;
      document.querySelectorAll('[data-stock-filter]').forEach((b) => b.classList.toggle('is-active', b === filterBtn));
      renderAisles();
    }
  });

  document.getElementById('catalogue-search')?.addEventListener('input', (ev) => {
    searchQuery = ev.target.value;
    renderAisles();
  });

  // Live cross-tab updates whenever POS makes a sale or clerk receives stock!
  store.onSync((msg) => {
    if (msg.eventType !== 'pickup_slip_updated') {
      refreshFromSharedStore();
    } else {
      renderPickupSlip();
    }
  });
})();
