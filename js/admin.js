(function () {
  "use strict";

  const SESSION_KEY = "smooteas_admin_session";
  const ADMIN_USER = "admin";
  const ADMIN_PASS = "smooteas123";
  const $ = (sel, root = document) => root.querySelector(sel);

  const isLoggedIn = () => { try { return sessionStorage.getItem(SESSION_KEY) === "1"; } catch (e) { return false; } };
  const setLoggedIn = (on) => { try { on ? sessionStorage.setItem(SESSION_KEY, "1") : sessionStorage.removeItem(SESSION_KEY); } catch (e) {  } };

  
  function initLogin() {
    if (isLoggedIn()) { location.replace("admin.html"); return; }
    const form = $("#login-form");
    const err = $("#login-error");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const user = $("#login-user").value.trim();
      const pass = $("#login-pass").value;
      try {
        const res = await fetch("/api/admin/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ user, pass })
        });
        if (res.ok) {
          setLoggedIn(true);
          location.href = "admin.html";
          return;
        }
        const data = await res.json().catch(() => ({}));
        err.textContent = data.error || "Incorrect username or password.";
      } catch (_) {
        if (user === ADMIN_USER && pass === ADMIN_PASS) {
          setLoggedIn(true);
          location.href = "admin.html";
          return;
        }
        err.textContent = "Incorrect username or password.";
      }
      $("#login-pass").value = "";
      $("#login-pass").focus();
    });
  }

  
  const peso = (n) => "\u20B1" + Number(n).toLocaleString("en-PH");
  const SECTIONS = { classic: "#grid-classic", premium: "#grid-premium" };

  function saveState() {
    const state = {};
    ALL_PRODUCTS.forEach((p) => { state[p.id] = { available: p.available, prices: p.prices }; });
    try { localStorage.setItem(ADMIN_STATE_KEY, JSON.stringify(state)); return true; } catch (e) { return false; }
  }

  function updateStats() {
    const total = ALL_PRODUCTS.length;
    const on = ALL_PRODUCTS.filter((p) => p.available).length;
    $("#stat-total").textContent = total;
    $("#stat-on").textContent = on;
    $("#stat-off").textContent = total - on;
  }

  function adminCard(p) {
    const el = document.createElement("article");
    el.className = "a-card" + (p.available ? "" : " off");
    el.innerHTML = `<h3></h3>
      <label class="switch"><input type="checkbox" role="switch" ${p.available ? "checked" : ""}><span class="track"></span><span class="sr-only"></span></label>
      <img src="${p.img}" alt="">
      <div class="a-price"></div>
      <div class="a-price-inputs">
        <label>Medium<input type="number" inputmode="numeric" min="1" max="9999" step="1" data-size="M" placeholder="Change price"></label>
        <label>Large<input type="number" inputmode="numeric" min="1" max="9999" step="1" data-size="L" placeholder="Change price"></label>
      </div>
      <button type="button" class="a-apply">Apply</button>
      <div class="a-msg" role="status"></div>`;
    $("h3", el).textContent = p.name;
    $(".sr-only", el).textContent = `${p.name} available`;

    const priceLine = () => {
      $(".a-price", el).textContent = p.prices.M !== undefined
        ? `M ${peso(p.prices.M)} \u00B7 L ${peso(p.prices.L)}`
        : `L ${peso(p.prices.L)}`;
    };
    priceLine();

    $("input[type=checkbox]", el).addEventListener("change", async (e) => {
      p.available = e.target.checked;
      el.classList.toggle("off", !p.available);
      saveState();
      updateStats();
      try {
        await fetch("/api/admin/products", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: p.id, isAvailable: p.available })
        });
      } catch (_) {}
    });

    $(".a-apply", el).addEventListener("click", async () => {
      const msg = $(".a-msg", el);
      const next = { ...p.prices };
      let changed = false, bad = false;
      el.querySelectorAll("input[data-size]").forEach((inp) => {
        if (inp.value.trim() === "") return;
        const n = Number(inp.value);
        if (!Number.isInteger(n) || n < 1 || n > 9999) { bad = true; return; }
        next[inp.dataset.size] = n; changed = true;
      });
      msg.classList.toggle("err", bad || !changed);
      if (bad) { msg.textContent = "Enter a whole number from 1 to 9999."; return; }
      if (!changed) { msg.textContent = "Type a new price first."; return; }
      p.prices = next;
      saveState();
      priceLine();
      el.querySelectorAll("input[data-size]").forEach((inp) => { inp.value = ""; });
      try {
        const res = await fetch("/api/admin/products", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: p.id, priceM: next.M, priceL: next.L })
        });
        if (!res.ok) throw new Error();
        msg.textContent = "Price updated.";
      } catch (_) {
        msg.classList.add("err");
        msg.textContent = "Saved locally, but failed to sync to database.";
      }
    });
    return el;
  }

  async function initAdmin() {
    if (!isLoggedIn()) { location.replace("login.html"); return; }
    try {
      const res = await fetch("/api/admin/products");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.products) && data.products.length > 0) {
          ALL_PRODUCTS.length = 0;
          data.products.forEach((p) => ALL_PRODUCTS.push({ ...p, available: p.isAvailable }));
          saveState();
        }
      }
    } catch (_) {}
    Object.entries(SECTIONS).forEach(([cat, sel]) => {
      const grid = $(sel);
      ALL_PRODUCTS.filter((p) => p.cat === cat).forEach((p) => grid.appendChild(adminCard(p)));
    });
    updateStats();
    loadOrders();
    document.querySelectorAll(".admin-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.dataset.tab;
        document.querySelectorAll(".admin-tab").forEach((b) => {
          const on = b === btn;
          b.classList.toggle("active", on);
          b.setAttribute("aria-selected", String(on));
        });
        $("#tab-products").hidden = tab !== "products";
        $("#tab-orders").hidden = tab !== "orders";
      });
    });
    $("#admin-logout").addEventListener("click", () => { setLoggedIn(false); location.href = "login.html"; });
  }

  async function loadOrders() {
    const wrap = $("#admin-orders");
    if (!wrap) return;
    try {
      const res = await fetch("/api/admin/orders");
      if (!res.ok) return;
      const data = await res.json();
      const list = Array.isArray(data.orders) ? data.orders : [];
      wrap.replaceChildren();
      if (!list.length) {
        const empty = document.createElement("p");
        empty.textContent = "No orders yet.";
        wrap.appendChild(empty);
        return;
      }
      const statuses = ["Pending", "Confirmed", "Preparing", "Ready", "Completed", "Cancelled"];
      list.forEach((o) => {
        const card = document.createElement("article");
        card.className = "o-card";
        const name = o.customer ? `${o.customer.firstName} ${o.customer.lastName}`.trim() : (o.customerName || "Guest");
        const phone = o.customer ? o.customer.phone : (o.contactNumber || "—");
        const ref = o.orderRef || `#${o.id}`;
        const total = o.totalAmount ?? o.total ?? 0;
        const when = o.createdAt ? new Date(o.createdAt).toLocaleString() : "";
        const items = Array.isArray(o.items) ? o.items : [];
        card.innerHTML = `<div class="o-info"><h3></h3><p class="o-meta"></p><ul class="o-items"></ul></div>
          <div class="o-actions">
            <select class="o-status" aria-label="Order status"></select>
            <button type="button" class="o-remove">Remove</button>
          </div>`;
        $("h3", card).textContent = `${ref} — ${peso(total)}`;
        $(".o-meta", card).textContent = `${name} (${phone}) · ${String(o.paymentMethod || "cash").toUpperCase()}${when ? ` · ${when}` : ""}`;
        const itemsEl = $(".o-items", card);
        items.forEach((it) => {
          const li = document.createElement("li");
          li.textContent = `${it.qty}× ${it.productName} (${it.size}) — ${peso(it.lineTotal ?? (it.unitPrice * it.qty))}`;
          itemsEl.appendChild(li);
        });
        const sel = $(".o-status", card);
        statuses.forEach((s) => {
          const opt = document.createElement("option");
          opt.value = s;
          opt.textContent = s;
          if (s === o.status) opt.selected = true;
          sel.appendChild(opt);
        });
        sel.addEventListener("change", async () => {
          await fetch("/api/admin/orders", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderRef: o.orderRef, status: sel.value })
          });
        });
        $(".o-remove", card).addEventListener("click", async () => {
          const res = await fetch("/api/admin/orders", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderRef: o.orderRef })
          });
          if (res.ok) {
            card.remove();
            if (!wrap.children.length) {
              const empty = document.createElement("p");
              empty.textContent = "No orders yet.";
              wrap.appendChild(empty);
            }
          }
        });
        wrap.appendChild(card);
      });
    } catch (_) {}
  }

  document.addEventListener("DOMContentLoaded", () => {
    const page = document.body.dataset.page;
    if (page === "login") initLogin();
    if (page === "admin") {
      initAdmin();
      const clearAllBtn = $("#clear-all-orders");
      if (clearAllBtn) {
        clearAllBtn.addEventListener("click", async () => {
          if (!confirm("Clear all orders, order items, payments, and customers? Products will stay intact.")) return;
          const res = await fetch("/api/admin/orders", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ clearAll: true })
          });
          if (res.ok) loadOrders();
          else alert("Failed to reset orders. Make sure the dev server was restarted.");
        });
      }
    }
  });
})();
