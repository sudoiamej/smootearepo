(function () {
  "use strict";

  const peso = (n) => "\u20B1" + Number(n).toLocaleString("en-PH");
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  let products = typeof PRODUCTS !== "undefined" ? PRODUCTS : [];
  let bestSellers = typeof BEST_SELLERS !== "undefined" ? BEST_SELLERS : [];

  async function loadCatalog() {
    try {
      const res = await fetch("/api/products");
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.products) && data.products.length > 0) {
        products = data.products;
      }
      if (Array.isArray(data.bestSellers)) {
        bestSellers = data.bestSellers;
      }
    } catch (_) {
     
    }
  }

  const byId = (id) => products.find((p) => p.id === id);
  const SIZE_NAMES = { M: "Medium", L: "Large" };
  const MAX_QTY = 20;

  
  const CART_KEY = "smooteas_cart_v1";
  let memoryCart = [];
  const Cart = {
    load() {
      try {
        const raw = localStorage.getItem(CART_KEY);
        const items = raw ? JSON.parse(raw) : [];
        return Array.isArray(items) ? items.filter((i) => byId(i.id) && SIZES[byId(i.id).cat][i.size]) : [];
      } catch (e) { return memoryCart; }
    },
    save(items) {
      memoryCart = items;
      try { localStorage.setItem(CART_KEY, JSON.stringify(items)); } catch (e) {  }
    },
    add(id, size, qty) {
      const items = this.load();
      const line = items.find((i) => i.id === id && i.size === size);
      if (line) line.qty = Math.min(MAX_QTY, line.qty + qty);
      else items.push({ id, size, qty: Math.min(MAX_QTY, qty) });
      this.save(items);
    },
    setQty(id, size, qty) {
      let items = this.load();
      items = items.map((i) => (i.id === id && i.size === size ? { ...i, qty } : i)).filter((i) => i.qty > 0);
      this.save(items);
    },
    remove(id, size) { this.save(this.load().filter((i) => !(i.id === id && i.size === size))); },
    clear() { this.save([]); },
    count() { return this.load().reduce((n, i) => n + i.qty, 0); },
    lineTotal(i) { return byId(i.id).prices[i.size] * i.qty; },
    total() { return this.load().reduce((s, i) => s + this.lineTotal(i), 0); }
  };

  
  function initNav() {
    const toggle = $(".nav-toggle");
    const nav = $("#site-nav");
    if (!toggle || !nav) return;
    toggle.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    nav.addEventListener("click", (e) => {
      if (e.target.closest("a")) { nav.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && nav.classList.contains("open")) { nav.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); toggle.focus(); }
    });
  }

  
  function orderCard(p) {
    const el = document.createElement("div");
    el.className = "card card-order";
    el.setAttribute("role", "button");
    el.tabIndex = 0;
    el.dataset.id = p.id;
    el.setAttribute("aria-label", `Order ${p.name}, from ${peso(p.prices.M ?? p.prices.L)}`);
    el.innerHTML = `<img src="${p.img}" alt="" loading="lazy" width="${150}" height="${150}"><h3></h3><p></p>`;
    $("h3", el).textContent = p.name;
    $("p", el).textContent = p.desc;
    return el;
  }

  function menuCard(p) {
    const el = document.createElement("article");
    el.className = "card";
    el.tabIndex = 0;
    el.setAttribute("role", "link");
    el.setAttribute("aria-label", `Order ${p.name}, from ${peso(p.prices.M ?? p.prices.L)}`);
    el.innerHTML = `<a class="price-pill" href="order.html?item=${p.id}" tabindex="-1">${peso(p.prices.M ?? p.prices.L)}</a>
      <img src="${p.img}" alt="${p.name}" loading="lazy"><h3></h3><p></p>`;
    $("h3", el).textContent = p.name;
    $("p", el).textContent = p.desc;
    el.addEventListener("click", (e) => {
      if (!e.target.closest("a")) {
        window.location.href = `order.html?item=${p.id}`;
      }
    });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        window.location.href = `order.html?item=${p.id}`;
      }
    });
    return el;
  }

  const matches = (p, q) => !q || (p.name + " " + p.desc).toLowerCase().includes(q.toLowerCase().trim());

  
  function initHome() {
    const wrap = $("#best-sellers");
    if (!wrap) return;
    bestSellers.map(byId).filter(Boolean).forEach((p) => {
      const a = document.createElement("a");
      a.className = "best-card";
      a.href = `order.html?item=${p.id}`;
      a.innerHTML = `<img src="${p.img}" alt="" loading="lazy"><h3></h3>`;
      $("h3", a).textContent = p.name;
      wrap.appendChild(a);
    });
  }

  
  function initMenu() {
    const grids = { classic: $("#grid-classic"), premium: $("#grid-premium") };
    const search = $("#menu-search");
    function render() {
      const q = search.value;
      Object.entries(grids).forEach(([cat, grid]) => {
        grid.replaceChildren();
        const list = products.filter((p) => p.cat === cat && matches(p, q));
        list.forEach((p) => grid.appendChild(menuCard(p)));
        if (!list.length) {
          const none = document.createElement("p");
          none.className = "empty";
          none.textContent = "No drinks match your search in this category.";
          grid.appendChild(none);
        }
      });
    }
    search.addEventListener("input", render);
    $(".search", document).addEventListener("submit", (e) => e.preventDefault());
    render();
  }

  
  function initOrder() {
    const grid = $("#order-grid");
    const detail = $("#detail");
    const success = $("#success");
    const search = $("#order-search");
    const catBtns = $$(".cat-btn");
    let category = "all";
    let current = null;

    
    function renderGrid() {
      grid.replaceChildren();
      const list = products.filter((p) => (category === "all" || p.cat === category) && matches(p, search.value));
      list.forEach((p) => grid.appendChild(orderCard(p)));
      if (!list.length) {
        const none = document.createElement("p");
        none.className = "empty";
        none.textContent = "No drinks found. Try another search or category.";
        grid.appendChild(none);
      }
    }
    function showView(view) {
      grid.hidden = view !== "grid";
      detail.hidden = view !== "detail";
      success.hidden = view !== "success";
    }

    catBtns.forEach((b) => b.addEventListener("click", () => {
      category = b.dataset.cat;
      catBtns.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      showView("grid");
      renderGrid();
    }));
    search.addEventListener("input", () => { showView("grid"); renderGrid(); });
    $(".search").addEventListener("submit", (e) => e.preventDefault());

    grid.addEventListener("click", (e) => { const c = e.target.closest(".card-order"); if (c) openDetail(c.dataset.id); });
    grid.addEventListener("keydown", (e) => {
      const c = e.target.closest(".card-order");
      if (c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openDetail(c.dataset.id); }
    });

    
    const sizesEl = $("#sizes");
    const qtyOut = $("#qty-value");
    const minus = $("#qty-minus");
    const plus = $("#qty-plus");
    const lineTotal = $("#line-total");
    const addBtn = $("#add-btn");
    const hint = $("#hint");

    function openDetail(id) {
      const p = byId(id);
      if (!p) return;
      const sizeEntries = Object.entries(p.prices);
      current = { product: p, size: sizeEntries.length === 1 ? sizeEntries[0][0] : null, qty: 1 };
      $("#detail-img").src = p.img;
      $("#detail-img").alt = p.name;
      $("#detail-name").textContent = p.name;
      sizesEl.replaceChildren();
      Object.entries(p.prices).forEach(([size, price]) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "size-btn";
        b.dataset.size = size;
        b.setAttribute("aria-pressed", "false");
        const oz = size === "M" ? "16oz" : (p.id === "mango-overload" ? "22oz" : "20oz");
        b.textContent = `${size} (${oz}) - ${peso(price)}`;
        b.setAttribute("aria-label", `${SIZE_NAMES[size]} ${oz}, ${peso(price)}`);
        sizesEl.appendChild(b);
      });
      updateDetail();
      showView("detail");
      detail.scrollIntoView({ block: "start", behavior: "smooth" });
      $(".size-btn", sizesEl).focus({ preventScroll: true });
    }

    function updateDetail() {
      const { product, size, qty } = current;
      $$(".size-btn", sizesEl).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.size === size)));
      qtyOut.textContent = qty;
      minus.disabled = qty <= 1;
      plus.disabled = qty >= MAX_QTY;
      addBtn.disabled = !size;
      lineTotal.textContent = size ? `Total ${peso(product.prices[size] * qty)}` : "Pick a size to see the total";
      hint.textContent = size ? "" : "Choose a size to add this drink to your order.";
    }

    sizesEl.addEventListener("click", (e) => {
      const b = e.target.closest(".size-btn");
      if (!b || !current) return;
      current.size = b.dataset.size;
      updateDetail();
    });
    minus.addEventListener("click", () => { if (current.qty > 1) { current.qty--; updateDetail(); } });
    plus.addEventListener("click", () => { if (current.qty < MAX_QTY) { current.qty++; updateDetail(); } });
    addBtn.addEventListener("click", () => {
      if (!current || !current.size) { hint.textContent = "Please choose a size first."; return; }
      Cart.add(current.product.id, current.size, current.qty);
      updateBadge();
      renderDrawer();
      showView("success");
      success.scrollIntoView({ block: "start", behavior: "smooth" });
      $("#order-again").focus({ preventScroll: true });
    });
    $("#detail-back").addEventListener("click", () => { showView("grid"); renderGrid(); });
    $("#order-again").addEventListener("click", () => { showView("grid"); renderGrid(); window.scrollTo({ top: 0, behavior: "smooth" }); });

    
    const drawer = $("#drawer");
    const scrim = $("#scrim");
    const list = $("#drawer-list");
    const emptyMsg = $("#drawer-empty");
    const foot = $("#drawer-foot");
    const openBtn = $("#cart-btn");
    let lastFocus = null;

    function openDrawer() {
      lastFocus = document.activeElement;
      renderDrawer();
      drawer.classList.add("open");
      drawer.removeAttribute("inert");
      scrim.hidden = false;
      $("#drawer-close").focus();
    }
    function closeDrawer() {
      drawer.classList.remove("open");
      drawer.setAttribute("inert", "");
      scrim.hidden = true;
      if (lastFocus) lastFocus.focus();
    }
    function renderDrawer() {
      const items = Cart.load();
      list.replaceChildren();
      emptyMsg.hidden = items.length > 0;
      list.hidden = items.length === 0;
      foot.hidden = items.length === 0;
      items.forEach((i) => {
        const p = byId(i.id);
        const li = document.createElement("li");
        li.innerHTML = `<img src="${p.img}" alt="">
          <div><div class="nm"></div><div class="sub">${SIZE_NAMES[i.size]} &middot; ${peso(p.prices[i.size])} each</div>
            <div class="stepper small" role="group" aria-label="Quantity"><button type="button" data-act="dec" aria-label="Decrease quantity">&minus;</button><output>${i.qty}</output><button type="button" data-act="inc" aria-label="Increase quantity">+</button></div>
            <button type="button" class="rm" data-act="rm">Remove</button></div>
          <div class="amt">${peso(Cart.lineTotal(i))}</div>`;
        $(".nm", li).textContent = p.name;
        li.dataset.id = i.id; li.dataset.size = i.size;
        list.appendChild(li);
      });
      $("#drawer-total").textContent = peso(Cart.total());
    }
    list.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-act]");
      if (!btn) return;
      const li = btn.closest("li");
      const { id, size } = li.dataset;
      const line = Cart.load().find((i) => i.id === id && i.size === size);
      if (!line) return;
      if (btn.dataset.act === "inc") Cart.setQty(id, size, Math.min(MAX_QTY, line.qty + 1));
      if (btn.dataset.act === "dec") Cart.setQty(id, size, line.qty - 1);
      if (btn.dataset.act === "rm") Cart.remove(id, size);
      renderDrawer(); updateBadge();
    });
    openBtn.addEventListener("click", openDrawer);
    $("#drawer-close").addEventListener("click", closeDrawer);
    scrim.addEventListener("click", closeDrawer);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && drawer.classList.contains("open")) closeDrawer(); });
    drawer.setAttribute("inert", "");

    
    renderGrid();
    updateBadge();
    const wanted = new URLSearchParams(location.search).get("item");
    if (wanted && byId(wanted)) openDetail(wanted);
    else showView("grid");
  }

  let lastCount = null;
  function updateBadge() {
    const badge = $("#cart-count");
    if (!badge) return;
    const n = Cart.count();
    badge.textContent = n;
    badge.hidden = n === 0;
    if (lastCount !== null && n > lastCount) {
      badge.classList.remove("bump");
      void badge.offsetWidth;
      badge.classList.add("bump");
    }
    lastCount = n;
    const btn = $("#cart-btn");
    if (btn) btn.setAttribute("aria-label", `Open cart, ${n} item${n === 1 ? "" : "s"}`);
  }

  
  function initCheckout() {
    const summary = $("#summary-list");
    const form = $("#checkout-form");
    const emptyBox = $("#empty-cart");
    const content = $("#checkout-content");

    function renderSummary() {
      const items = Cart.load();
      const n = items.reduce((s, i) => s + i.qty, 0);
      content.hidden = items.length === 0;
      emptyBox.hidden = items.length > 0;
      $("#bag-count").textContent = `${n} item${n === 1 ? "" : "s"} in your pickup bag`;
      summary.replaceChildren();
      items.forEach((i) => {
        const p = byId(i.id);
        const li = document.createElement("li");
        li.innerHTML = `<span><span class="nm"></span><span class="meta">${SIZE_NAMES[i.size]} &times; ${i.qty}</span></span><span class="amt">${peso(Cart.lineTotal(i))}</span>`;
        $(".nm", li).textContent = p.name;
        summary.appendChild(li);
      });
      $("#total-due").textContent = peso(Cart.total());
    }
    renderSummary();

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      const items = Cart.load();
      if (!items.length) return;

      const errEl = $("#checkout-error");
      const submitBtn = $(".place-btn", form);
      if (errEl) { errEl.hidden = true; errEl.textContent = ""; }
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Placing Order..."; }

      const payEl = $("input[name='pay']:checked", form);
      const payload = {
        customer: {
          firstName: $("#first-name").value.trim(),
          lastName: ($("#last-name") ? $("#last-name").value.trim() : ""),
          phone: $("#phone").value.trim(),
          email: ($("#email") ? $("#email").value.trim() : "")
        },
        paymentMethod: payEl ? payEl.value : "cash",
        items: items.map((i) => ({ id: i.id, size: i.size, qty: i.qty }))
      };

      try {
        const res = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.order) {
          throw new Error(data.error || "Unable to place order. Please try again.");
        }

        const order = data.order;
        Cart.clear();
        content.hidden = true;
        const done = $("#placed");
        $("#placed-name").textContent = order.customer.firstName;
        $("#placed-code").textContent = order.orderRef;
        $("#placed-total").textContent = peso(order.totalAmount);
        done.hidden = false;
        done.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch (err) {
        if (errEl) {
          errEl.textContent = err.message || "Network error. Your cart has been preserved.";
          errEl.hidden = false;
        }
      } finally {
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = "Place Pickup Order"; }
      }
    });
  }

  
  document.addEventListener("DOMContentLoaded", async () => {
    initNav();
    await loadCatalog();
    const page = document.body.dataset.page;
    if (page === "home") initHome();
    if (page === "menu") initMenu();
    if (page === "order") initOrder();
    if (page === "checkout") initCheckout();
  });
})();
