// Island Fresh Simulated WhatsApp Business Sandbox & Staff Handoff Controller

(() => {
  const store = window.IslandFreshStore;
  let db = window.__ISLAND_FRESH_SEED__?.db || null;
  let draftItems = [];

  function esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function appendChatBubble(sender, text, meta) {
    const stream = document.getElementById('wa-chat-stream');
    if (!stream) return;
    const div = document.createElement('div');
    const cls = sender === 'customer' ? 'wa-bubble-cust' : sender === 'staff' ? 'wa-bubble-staff' : 'wa-bubble-bot';
    div.className = `wa-bubble ${cls}`;
    div.textContent = text;
    if (meta) {
      const m = document.createElement('span');
      m.className = 'wa-bubble-meta';
      m.textContent = meta;
      div.appendChild(m);
    }
    stream.appendChild(div);
    stream.scrollTop = stream.scrollHeight;
  }

  function seedInitialConversation() {
    const stream = document.getElementById('wa-chat-stream');
    if (!stream || stream.children.length > 0) return;

    appendChatBubble(
      'bot',
      'Welcome to Island Fresh Grocery & Variety Store (42 Burke Rd, Spanish Town)!\n\n[Simulated WhatsApp Business Flow]\nAsk about store hours, check live demo stock & JMD prices, or tap "+ Build Pre-Order Slip" to reserve a packed bag for pickup.',
      'Automated Store Greeting · Demo Sandbox'
    );

    // If customer clipped items on the Website, pre-load them automatically!
    const websiteSlip = store.getPickupSlip();
    if (websiteSlip.length > 0) {
      draftItems = websiteSlip.map((x) => ({ productId: x.productId, qty: x.qty }));
      document.getElementById('wa-preorder-drawer').hidden = false;
      appendChatBubble(
        'bot',
        `Loaded ${websiteSlip.length} item(s) from your Website Pickup Slip into the pre-order sheet below. Confirm your pickup window to submit!`,
        'Website → WhatsApp Handoff'
      );
    } else {
      draftItems = [
        { productId: 'PRD-011', qty: 1 }, // Grace Ackee
        { productId: 'PRD-033', qty: 1 }, // Saltfish
        { productId: 'PRD-001', qty: 2 }  // Counter Flour
      ];
    }
  }

  function renderDraftBuilder() {
    if (!db) return;
    const picker = document.getElementById('wa-item-picker');
    if (picker && picker.options.length === 0) {
      picker.innerHTML = db.products
        .filter((p) => p.active && p.qtyOnHand > 0)
        .map((p) => `<option value="${esc(p.id)}">${esc(p.name)} — ${store.formatJmd(p.price)}/${esc(p.unit)} (${p.qtyOnHand} left)</option>`)
        .join('');
    }

    const listEl = document.getElementById('wa-draft-items');
    if (!listEl) return;
    if (draftItems.length === 0) {
      listEl.innerHTML = '<li>No items selected yet. Choose an item above and click + Add.</li>';
      return;
    }
    listEl.innerHTML = draftItems.map((it) => {
      const p = db.products.find((x) => x.id === it.productId);
      if (!p) return '';
      return `
        <li>
          <span><strong>${it.qty}× ${esc(p.name)}</strong> (${store.formatJmd(p.price * it.qty)})</span>
          <button type="button" class="wa-link-btn" data-remove-draft="${esc(it.productId)}">Remove</button>
        </li>
      `;
    }).join('');
  }

  function renderStaffHandoffQueue() {
    const container = document.getElementById('wa-staff-orders');
    if (!container || !db) return;

    container.innerHTML = db.whatsappOrders.map((ord) => {
      const pillCls = ord.status === 'ready_for_pickup' ? 'wa-pill-pos' : ord.status === 'completed_pos' ? 'wa-pill-pos' : 'wa-pill-warn';
      const pillText = ord.status === 'ready_for_pickup'
        ? 'Confirmed & Packed for Pickup'
        : ord.status === 'completed_pos'
          ? `Paid at POS (${ord.completedTxId || 'Closed'})`
          : 'Awaiting Staff Shelf Check';

      return `
        <article class="wa-order-card">
          <div class="wa-order-top">
            <div>
              <strong style="font-family:'IBM Plex Mono',monospace">${esc(ord.id)}</strong> · <strong>${esc(ord.customerName)}</strong>
              <div style="font-size:12px;color:var(--muted)">${esc(ord.customerPhone)} · Opt-in consent verified · ${esc(ord.pickupWindow)}</div>
            </div>
            <span class="wa-pill ${pillCls}">${esc(pillText)}</span>
          </div>

          <ul class="wa-order-items">
            ${ord.items.map((it) => {
              const p = db.products.find((x) => x.id === it.productId);
              const shelf = p ? p.qtyOnHand : 0;
              const lowFlag = shelf <= (p?.minStock || 0);
              return `
                <li>
                  ${it.qty}× <strong>${esc(it.name)}</strong> (${store.formatJmd(it.qty * it.unitPrice)}) —
                  <span style="color:${lowFlag ? 'var(--neg-ink)' : 'var(--pos-ink)'};font-weight:500">
                    Live POS Stock: ${shelf} ${esc(it.unit)} ${lowFlag ? '(Low-stock threshold!)' : ''}
                  </span>
                </li>
              `;
            }).join('')}
          </ul>

          <div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;padding-top:4px;border-top:1px solid var(--border)">
            <span>Assigned: <strong>${esc(ord.assignedStaff)}</strong></span>
            <strong>Est. Total: ${store.formatJmd(ord.estimatedTotal)}</strong>
          </div>

          ${ord.status !== 'completed_pos' ? `
            <div class="wa-staff-actions">
              <button type="button" class="wa-btn-secondary" data-staff-confirm="${esc(ord.id)}">
                Confirm Stock &amp; Notify Customer
              </button>
              <a href="../app/#whatsapp-queue" class="wa-btn-primary" style="text-decoration:none;display:inline-flex;align-items:center">
                Hand Off to POS Checkout →
              </a>
            </div>
          ` : ''}
        </article>
      `;
    }).join('');
  }

  async function sendCustomerMessage(text) {
    const trimmed = text.trim();
    if (!trimmed) return;
    appendChatBubble('customer', trimmed, 'Customer');
    const res = await store.askChatbot(trimmed);
    appendChatBubble(
      'bot',
      res.reply,
      res.confidence === 'grounded_inventory'
        ? 'Bot · Live Shared Inventory Lookup'
        : res.escalateSuggested
          ? 'Bot · Escalated to Human Counter Staff'
          : 'Bot · Store Knowledge Base'
    );
  }

  async function refreshState() {
    try {
      const state = await store.loadState({ role: 'cashier' });
      db = state.db;
      renderDraftBuilder();
      renderStaffHandoffQueue();
    } catch {
      renderDraftBuilder();
      renderStaffHandoffQueue();
    }
  }

  // Wire controls
  document.getElementById('wa-msg-form')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const inp = document.getElementById('wa-msg-input');
    if (!inp.value.trim()) return;
    const v = inp.value;
    inp.value = '';
    sendCustomerMessage(v);
  });

  document.querySelectorAll('[data-wa-msg]').forEach((chip) => {
    chip.addEventListener('click', () => sendCustomerMessage(chip.dataset.waMsg));
  });

  document.getElementById('toggle-preorder-sheet')?.addEventListener('click', () => {
    const d = document.getElementById('wa-preorder-drawer');
    d.hidden = !d.hidden;
  });
  document.getElementById('close-preorder-sheet')?.addEventListener('click', () => {
    document.getElementById('wa-preorder-drawer').hidden = true;
  });

  document.getElementById('wa-add-item-btn')?.addEventListener('click', () => {
    const pid = document.getElementById('wa-item-picker')?.value;
    if (!pid) return;
    const ex = draftItems.find((x) => x.productId === pid);
    if (ex) ex.qty += 1;
    else draftItems.push({ productId: pid, qty: 1 });
    renderDraftBuilder();
  });

  document.addEventListener('click', async (ev) => {
    const rem = ev.target.closest('[data-remove-draft]');
    if (rem) {
      draftItems = draftItems.filter((x) => x.productId !== rem.dataset.removeDraft);
      renderDraftBuilder();
      return;
    }

    const staffBtn = ev.target.closest('[data-staff-confirm]');
    if (staffBtn) {
      const orderId = staffBtn.dataset.staffConfirm;
      const replyMsg = `Hi! Cashier Keisha Brown here — we checked the shelf and packed order ${orderId}. Ready at the 42 Burke Rd pickup counter whenever you pass by!`;
      try {
        await store.apiFetch('/api/whatsapp/status', {
          method: 'POST',
          body: {
            orderId,
            status: 'ready_for_pickup',
            assignedStaff: 'Keisha Brown (Cashier)',
            staffReply: replyMsg
          }
        });
        appendChatBubble('staff', replyMsg, `Human Staff Handoff · ${orderId}`);
        store.notifyPeers('whatsapp_status_updated', { orderId });
        await refreshState();
      } catch (err) {
        alert(err.message);
      }
      return;
    }

    const mobTab = ev.target.closest('[data-wa-pane]');
    if (mobTab) {
      const target = mobTab.dataset.waPane;
      document.querySelectorAll('.wa-mob-tab').forEach((t) => t.classList.toggle('is-active', t === mobTab));
      document.getElementById('pane-customer')?.classList.toggle('is-hidden-mob', target !== 'customer');
      document.getElementById('pane-staff')?.classList.toggle('is-hidden-mob', target !== 'staff');
    }
  });

  document.getElementById('wa-preorder-drawer')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (draftItems.length === 0) {
      alert('Add at least one item to your pre-order slip.');
      return;
    }
    const customerName = document.getElementById('wa-cust-name').value.trim();
    const customerPhone = document.getElementById('wa-cust-phone').value.trim();
    const pickupWindow = document.getElementById('wa-pickup-time').value;
    const consentOptIn = document.getElementById('wa-consent-chk').checked;

    try {
      const res = await store.apiFetch('/api/whatsapp/order', {
        method: 'POST',
        body: { customerName, customerPhone, pickupWindow, consentOptIn, items: draftItems }
      });
      store.setPickupSlip([]);
      document.getElementById('wa-preorder-drawer').hidden = true;

      appendChatBubble(
        'customer',
        `Pre-order request (${pickupWindow}):\n` + res.order.items.map((i) => `• ${i.qty}× ${i.name}`).join('\n'),
        `${customerName} · Opt-in verified`
      );
      appendChatBubble('bot', res.botNote, `Order ${res.order.id} · Queued for Staff Handoff`);

      store.notifyPeers('whatsapp_order_created', { orderId: res.order.id });
      await refreshState();
    } catch (err) {
      alert(err.message);
    }
  });

  // Mobile default: show customer chat first
  document.getElementById('pane-staff')?.classList.add('is-hidden-mob');

  seedInitialConversation();
  refreshState();
  store.onSync(() => refreshState());
})();
