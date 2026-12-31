(() => {
  "use strict";

  const CFG = window.STORE_CONFIG;
  const $ = id => document.getElementById(id);
  const CART_KEY = "bala.cart";
  const CACHE_KEY = "bala.inventory";
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  /* ==========================================================
     أدوات صغيرة
     ========================================================== */
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const money = n => n == null ? "السعر قريباً" : `${n.toLocaleString("en-US")} ${CFG.currency}`;
  const latinDigits = v => String(v ?? "")
    .replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));

  const store = {
    get(key, fallback) {
      try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* التخزين معطّل: نكمل بدونه */ }
    }
  };

  // عدد القطع بصيغة عربية صحيحة
  const countLabel = n =>
    n === 0 ? "ماكو قطع" : n === 1 ? "قطعة واحدة" : n === 2 ? "قطعتان" : n <= 10 ? `${n} قطع` : `${n} قطعة`;

  let toastTimer;
  function toast(message) {
    const el = $("toast");
    el.textContent = message;
    if (el.showPopover) {
      // إعادة الفتح تضعه فوق أي نافذة مفتوحة
      if (el.matches(":popover-open")) el.hidePopover();
      el.showPopover();
    }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.hidePopover?.(), 2600);
  }

  /* ==========================================================
     المخزون: قراءة Google Sheets وتنظيف البيانات
     ========================================================== */
  const REQUIRED = ["id", "name", "category", "size", "condition", "price", "section_type", "image_url", "available"];

  /* يحوّل أي شكل من روابط Google Sheets إلى رابط بيانات مباشر */
  function dataUrl(raw) {
    const url = raw.trim();
    const gid = (url.match(/[?&#]gid=(\d+)/) || [])[1];
    if (/\/spreadsheets\/d\/e\//.test(url)) {
      return url.replace(/\/pub(html)?([?#].*)?$/, `/pub?${gid ? `gid=${gid}&single=true&` : ""}output=csv`);
    }
    const sheet = url.match(/\/spreadsheets\/d\/([\w-]+)/);
    if (sheet) return `https://docs.google.com/spreadsheets/d/${sheet[1]}/export?format=csv${gid ? `&gid=${gid}` : ""}`;
    return url;
  }

  function parseCSV(text) {
    const rows = [];
    let row = [], cell = "", quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c !== '"') cell += c;
        else if (text[i + 1] === '"') { cell += '"'; i++; }
        else quoted = false;
      } else if (c === '"') quoted = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
      else if (c !== "\r") cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }

    const head = (rows.shift() || []).map(h => h.trim().toLowerCase().replace(/[\s-]+/g, "_"));
    const missing = REQUIRED.filter(col => !head.includes(col));
    if (missing.length) throw new Error(`أعمدة ناقصة في الشيت: ${missing.join(", ")}`);
    return rows.map(cells => Object.fromEntries(head.map((h, i) => [h, cells[i] ?? ""])));
  }

  /* يفهم: 25000 / 25,000 / 25.000 / ٢٥٠٠٠ / 25 ألف */
  function parsePrice(value) {
    const text = latinDigits(value).replace(/[,،٬\s]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "");
    const n = parseFloat(text.replace(/[^\d.]/g, ""));
    // 5 تعني 5 آلاف: ماكو سعر بالدينار أقل من 250
    return n < 250 || (n < 1000 && /[أا]لف/.test(text)) ? n * 1000 : n;
  }

  // الخانة الفارغة تعني "متوفرة"
  const isAvailable = v => !/^(false|no|0|لا|مباع|مباعة|غير متوفر|sold)$/i.test(String(v ?? "").trim());

  function sectionsOf(value) {
    const v = String(value ?? "").trim().toLowerCase();
    if (/both|كلاهما|الاثنين/.test(v)) return ["rack", "pile"];
    return /pile|كوم/.test(v) ? ["pile"] : ["rack"];
  }

  function imageUrl(value) {
    const url = String(value ?? "").trim();
    if (!url) return "";
    const drive = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?.*?id=)([\w-]+)/);
    if (drive) return `https://drive.google.com/thumbnail?id=${drive[1]}&sz=w1000`;
    // نقبل روابط الويب أو مساراً داخل المشروع مثل images/a.jpg
    return /^https?:\/\//i.test(url) || !/^[a-z][\w+.-]*:/i.test(url) ? url : "";
  }

  function normalize(rows) {
    const seen = new Set();
    const items = [];
    rows.forEach((row, i) => {
      const id = String(row.id ?? "").trim();
      const name = String(row.name ?? "").trim();
      if (!id && !name) return; // صف فارغ
      // بدون سعر = تظهر القطعة بدون إمكانية شرائها
      const price = String(row.price ?? "").trim() ? parsePrice(row.price) : null;
      const problem = !id ? "بدون id" : !name ? "بدون name" : seen.has(id) ? `id مكرر (${id})` : price !== null && !(price >= 0) ? "السعر غير صحيح" : "";
      if (problem) { console.warn(`[المخزون] تم تجاهل الصف ${i + 2}: ${problem}`); return; }
      seen.add(id);
      if (!isAvailable(row.available)) return;
      const text = key => String(row[key] ?? "").trim();
      items.push({
        id, name, price,
        category: text("category") || "أخرى",
        size: text("size"), condition: text("condition"), description: text("description"),
        color: text("color"), pattern: text("pattern"),
        image: imageUrl(row.image_url),
        sections: sectionsOf(row.section_type)
      });
    });
    return items;
  }

  async function fetchInventory() {
    const res = await fetch(dataUrl(CFG.sheetUrl), { cache: "no-store", signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`الشيت رجّع الخطأ ${res.status}`);
    const text = (await res.text()).replace(/^\uFEFF/, "").trim();
    if (text.startsWith("<")) throw new Error("الرابط رجّع صفحة وليس بيانات. تأكد أن الشيت منشور أو مُشارك للجميع.");
    if (/^[[{]/.test(text)) {
      const json = JSON.parse(text);
      const rows = Array.isArray(json) ? json : json.items;
      if (!Array.isArray(rows)) throw new Error(json.error || "صيغة JSON غير متوقعة");
      return normalize(rows);
    }
    return normalize(parseCSV(text));
  }

  /* ==========================================================
     الحالة
     ========================================================== */
  const live = Boolean(CFG.sheetUrl.trim());
  let items = [];
  let cart = store.get(CART_KEY, []);
  if (!Array.isArray(cart)) cart = [];
  let filter = { category: "", size: "" };
  let inventoryReady = false;

  const byId = id => items.find(i => i.id === id);
  const inSection = s => items.filter(i => i.sections.includes(s));
  const cartItems = () => cart.map(byId).filter(Boolean);
  const canBuy = id => byId(id) !== undefined && byId(id).price !== null;
  const pileItems = () => inSection("pile").filter(i => !cart.includes(i.id));

  // صور PNG و WebP نعتبرها مفرّغة الخلفية: تنعلق مباشرة على العمود وتدخل بالكومة
  const isCutout = item => /\.(png|webp)$/i.test(item.image);

  function media(item) {
    return item.image
      ? `<img class="${isCutout(item) ? "cut" : ""}" src="${esc(item.image)}" alt="${esc(item.name)}" data-id="${esc(item.id)}" loading="lazy" referrerpolicy="no-referrer">`
      : drawing(item);
  }
  const drawing = item => Garments.svg({ category: item.category, color: item.color, pattern: item.pattern, seed: item.id });

  const heapArt = item => isCutout(item) ? media(item).replace('loading="lazy" ', "") : drawing(item);

  // صورة لا تعمل ← نعرض الرسمة بدلها
  document.addEventListener("error", e => {
    const item = e.target.matches?.("img[data-id]") && byId(e.target.dataset.id);
    if (item) e.target.outerHTML = drawing(item);
  }, true);

  /* يستبدل المخزون ويرجع أسماء القطع التي اختفت من السلة */
  function applyInventory(next) {
    const before = new Map(items.map(i => [i.id, i.name]));
    items = next;
    inventoryReady = true;
    const gone = cart.filter(id => !canBuy(id));
    if (gone.length) { cart = cart.filter(canBuy); store.set(CART_KEY, cart); orderId = ""; unconfirmed = false; }
    renderAll();
    return gone.map(id => before.get(id) || "قطعة من سلتك");
  }

  /* ==========================================================
     الستاند
     ========================================================== */
  const HOOK = `<svg class="hanger hook" viewBox="0 0 112 60" aria-hidden="true"><path d="M56 60V22c8-2 10-8 8-13-3-7-14-6-15 2" fill="none" stroke="#dfe4ff" stroke-width="3.5" stroke-linecap="round"/></svg>`;
  const HANGER = `<svg class="hanger" viewBox="0 0 112 60" aria-hidden="true"><path d="M56 30V22c8-2 10-8 8-13-3-7-14-6-15 2" fill="none" stroke="#dfe4ff" stroke-width="3.5" stroke-linecap="round"/><path d="M56 30L104 54H8Z" fill="none" stroke="#c99a63" stroke-width="6" stroke-linejoin="round"/></svg>`;

  function renderFilters() {
    const rack = inSection("rack");
    const unique = key => [...new Set(rack.map(i => i[key]).filter(Boolean))];
    const cats = unique("category"), sizes = unique("size");
    if (!cats.includes(filter.category)) filter.category = "";
    if (!sizes.includes(filter.size)) filter.size = "";

    $("chips").innerHTML = ["", ...cats].map(c =>
      `<button type="button" data-cat="${esc(c)}" aria-pressed="${c === filter.category}">${esc(c || "الكل")}</button>`).join("");

    const order = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "2XL", "XXXL", "3XL"];
    const rank = s => { const i = order.indexOf(s.toUpperCase()); return i < 0 ? 100 + (parseFloat(s) || 0) : i; };
    sizes.sort((a, b) => rank(a) - rank(b));
    $("sizeFilter").innerHTML = `<option value="">الكل</option>` + sizes.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join("");
    $("sizeFilter").value = filter.size;
  }

  function renderRack() {
    const list = inSection("rack").filter(i =>
      (!filter.category || i.category === filter.category) && (!filter.size || i.size === filter.size));
    $("rackCount").textContent = list.length ? countLabel(list.length) : "";
    $("rail").hidden = !list.length;
    $("rail").innerHTML = list.map((item, i) => `
      <li class="hang" style="--i:${i}">
        <button type="button" data-id="${esc(item.id)}">
          <span class="swing">${isCutout(item) ? HOOK : HANGER}${media(item)}<span class="tag">${esc(money(item.price))}</span></span>
          <span class="name">${esc(item.name)}</span>
          <span class="meta">${cart.includes(item.id) ? `<span class="in">بالسلة</span>` : item.size ? `مقاس <bdi>${esc(item.size)}</bdi>` : ""}</span>
        </button>
      </li>`).join("");

    $("rackEmpty").hidden = Boolean(list.length);
    if (!list.length) {
      const filtered = filter.category || filter.size;
      $("rackEmpty").innerHTML = filtered
        ? `<p>ماكو قطعة بهالمواصفات حالياً.</p><button class="btn" type="button" id="clearFilters">اعرض كل القطع</button>`
        : `<p>الستاند فارغ حالياً. ارجع لنا قريباً، القطع تتجدد.</p>`;
    }
  }

  $("chips").addEventListener("click", e => {
    const btn = e.target.closest("button");
    if (!btn) return;
    filter.category = btn.dataset.cat;
    $("chips").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === btn));
    renderRack();
  });
  $("sizeFilter").addEventListener("change", e => { filter.size = e.target.value; renderRack(); });
  $("rackEmpty").addEventListener("click", e => {
    if (e.target.id === "clearFilters") { filter = { category: "", size: "" }; renderFilters(); renderRack(); }
    if (e.target.id === "retry") start();
  });
  $("rail").addEventListener("click", e => {
    const btn = e.target.closest("button[data-id]");
    if (btn) openItem(byId(btn.dataset.id), false);
  });

  /* ==========================================================
     الكومة: كل قطعة مربوطة بنابض يرجعها لمكانها
     ========================================================== */
  const heap = $("heap");
  let pieces = [];
  let pieceSize = 150;
  let running = false;
  let digging = false;
  let seenIds = new Set();

  // عشوائية ثابتة حتى لا يتغير شكل الكومة مع كل تغيير حجم
  function seeded(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function buildHeap() {
    const list = inSection("pile");
    heap.innerHTML = "";
    pieces = [];
    if (!list.length) return;
    const total = innerWidth < 760 ? 28 : 42;
    // مع 5 صور مفرّغة أو أكثر تُبنى الكومة كلها من القطع الحقيقية، وقبلها نكمّلها برسومات
    const cutouts = list.filter(isCutout);
    const art = Array.from({ length: total }, (_, i) =>
      cutouts.length >= 5 ? heapArt(list[(i * 5 + Math.floor(i / list.length)) % list.length])
        : i % 2 === 0 && list[i / 2] ? heapArt(list[i / 2]) : Garments.filler(i));
    pieces = art.map(svg => {
      const el = document.createElement("div");
      el.className = "piece";
      el.innerHTML = svg;
      return { el, x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0 };
    });
    layoutHeap();
    heap.append(...[...pieces].sort((a, b) => a.hy - b.hy).map(p => p.el));
  }

  function layoutHeap() {
    const W = heap.clientWidth, H = heap.clientHeight;
    if (!W || !pieces.length) return;
    const rand = seeded(11);
    pieceSize = Math.max(112, Math.min(W * 0.21, 190));
    heap.style.setProperty("--size", `${pieceSize}px`);
    const peak = Math.max(0, H - pieceSize * 0.95);
    pieces.forEach((p, i) => {
      // توزيع متساوٍ على العرض مع ارتفاع أكبر في الوسط ليتشكل التل
      const t = ((i * 0.618034) % 1) * 2 - 1;
      const level = (i + rand() * 0.8) / pieces.length;
      const hill = peak * (1 - Math.abs(t) ** 1.7 * 0.85);
      p.hx = W / 2 + t * (W - pieceSize) / 2 - pieceSize / 2;
      p.hy = H - pieceSize * 0.75 - hill * level;
      p.hr = (rand() - 0.5) * 130;
      p.x = p.hx; p.y = p.hy; p.r = p.hr;
      paint(p);
    });
  }

  const paint = p => { p.el.style.transform = `translate3d(${p.x}px,${p.y}px,0) rotate(${p.r}deg)`; };

  function wake() {
    if (running || calm.matches) return;
    running = true;
    let last = performance.now(), debt = 0;
    const tick = now => {
      debt += Math.min(now - last, 50) / 1000;
      last = now;
      const dt = 1 / 120;
      while (debt >= dt) {
        for (const p of pieces) {
          p.vx += (-95 * (p.x - p.hx) - 8 * p.vx) * dt; p.x += p.vx * dt;
          p.vy += (-95 * (p.y - p.hy) - 8 * p.vy) * dt; p.y += p.vy * dt;
          p.vr += (-80 * (p.r - p.hr) - 7 * p.vr) * dt; p.r += p.vr * dt;
        }
        debt -= dt;
      }
      let energy = 0;
      for (const p of pieces) {
        paint(p);
        energy = Math.max(energy, Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.vr) + Math.abs(p.x - p.hx) + Math.abs(p.y - p.hy));
      }
      if (energy > 1) requestAnimationFrame(tick);
      else running = false;
    };
    requestAnimationFrame(tick);
  }

  function burst(px, py) {
    for (const p of pieces) {
      const dx = p.x + pieceSize / 2 - px, dy = p.y + pieceSize / 2 - py;
      const dist = Math.hypot(dx, dy) || 1;
      const force = 1500 * Math.exp(-dist / (pieceSize * 1.4));
      p.vx += dx / dist * force;
      p.vy += dy / dist * force * 0.6 - force * 0.7;
      p.vr += (Math.random() - 0.5) * force * 1.1;
    }
    wake();
  }

  // تحريك المؤشر فوق الكومة يزيح الملابس
  let lastMove = null;
  heap.addEventListener("pointermove", e => {
    const box = heap.getBoundingClientRect();
    const x = e.clientX - box.left, y = e.clientY - box.top;
    if (lastMove && !calm.matches) {
      const mx = x - lastMove.x, my = y - lastMove.y;
      for (const p of pieces) {
        const dist = Math.hypot(p.x + pieceSize / 2 - x, p.y + pieceSize / 2 - y);
        const pull = 5 * Math.exp(-((dist / (pieceSize * 0.6)) ** 2));
        if (pull > 0.05) { p.vx += mx * pull; p.vy += my * pull; p.vr += mx * pull * 0.5; }
      }
      wake();
    }
    lastMove = { x, y };
  });
  heap.addEventListener("pointerleave", () => { lastMove = null; });

  function renderPile() {
    const left = pileItems();
    const ids = left.map(i => i.id);
    seenIds = new Set([...seenIds].filter(id => ids.includes(id)));
    $("dig").disabled = !left.length;
    if (!left.length) $("dig").textContent = !inventoryReady ? "نجهّز الكومة…" : inSection("pile").length ? "كل الكومة صارت بسلتك" : "الكومة فارغة حالياً";
    else $("dig").textContent = "انكش قطعة عشوائية";
    $("progress").hidden = !left.length;
    $("progressText").textContent = seenIds.size === 0
      ? `بالكومة ${countLabel(left.length)} بانتظارك`
      : seenIds.size === left.length ? "شفت كل الكومة، والنكشة الجاية تبدأ من جديد" : `شفت ${seenIds.size} من ${left.length}`;
    $("progressBar").max = left.length || 1;
    $("progressBar").value = seenIds.size;
  }

  /* لا تتكرر القطعة حتى يشوف الزبون كل الكومة */
  function pickRandom() {
    const all = pileItems();
    if (!all.length) return null;
    let pool = all.filter(i => !seenIds.has(i.id));
    if (!pool.length) {
      const previous = [...seenIds].pop();
      seenIds.clear();
      pool = all.length > 1 ? all.filter(i => i.id !== previous) : all;
    }
    const item = pool[Math.floor(Math.random() * pool.length)];
    seenIds.add(item.id);
    return item;
  }

  async function dig(point) {
    if (digging) return;
    const item = pickRandom();
    if (!item) return;
    digging = true;
    try {
      if (!calm.matches && document.visibilityState === "visible") {
        const box = heap.getBoundingClientRect();
        const from = point || { x: box.left + box.width * (0.3 + Math.random() * 0.4), y: box.top + box.height * 0.62 };
        navigator.vibrate?.(18);
        burst(from.x - box.left, from.y - box.top);
        await pullOut(item, from);
      }
      renderPile();
      openItem(item, true);
    } finally {
      digging = false;
    }
  }

  /* القطعة تنسحب من بين الملابس وتطير لنص الشاشة */
  async function pullOut(item, from) {
    const el = document.createElement("div");
    el.className = "floater";
    el.style.width = `${pieceSize}px`;
    el.innerHTML = heapArt(item);
    document.body.append(el);
    const at = (x, y, r, s) => `translate(${x - pieceSize / 2}px,${y - pieceSize / 2}px) rotate(${r}deg) scale(${s})`;
    const cx = innerWidth / 2, cy = innerHeight * 0.42;
    const side = from.x > cx ? 1 : -1;
    const flight = el.animate([
      { transform: at(from.x, from.y, side * 60, 0.5), opacity: 0, easing: "ease-out" },
      { transform: at(from.x - 14, from.y - 40, side * 40, 0.95), opacity: 1, offset: 0.16 },
      { transform: at(from.x + 16, from.y - 62, side * 58, 1), offset: 0.3 },
      { transform: at(from.x - 10, from.y - 88, side * 34, 1.05), offset: 0.44, easing: "cubic-bezier(.3,0,.2,1)" },
      { transform: at(cx, cy, 0, 1.8), opacity: 1 }
    ], { duration: 950, fill: "forwards" });
    // لا نعلّق الواجهة إذا أوقف المتصفح الحركة
    await Promise.race([flight.finished, new Promise(r => setTimeout(r, 1500))]).catch(() => {});
    el.remove();
  }

  $("dig").addEventListener("click", () => dig());
  heap.addEventListener("click", e => dig({ x: e.clientX, y: e.clientY }));

  let resizeTimer, lastWidth = innerWidth;
  addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      // إعادة البناء فقط عند تغيّر العرض (شريط العنوان بالموبايل يغيّر الارتفاع باستمرار)
      if (innerWidth !== lastWidth) { lastWidth = innerWidth; buildHeap(); }
    }, 150);
  });

  /* ==========================================================
     بطاقة القطعة
     ========================================================== */
  const itemDialog = $("itemDialog");

  function openItem(item, fromPile) {
    if (!item) return;
    const inCart = cart.includes(item.id);
    const spec = (label, value) => value ? `<dt>${label}</dt><dd><bdi>${esc(value)}</bdi></dd>` : "";
    const more = pileItems().some(i => i.id !== item.id);
    $("itemBox").innerHTML = `
      <button class="close" type="button" data-close aria-label="إغلاق">×</button>
      <div class="shot">${media(item)}</div>
      <div class="info">
        ${fromPile ? `<p class="found">طلعت لك من الكومة</p>` : ""}
        <h2 id="itemName">${esc(item.name)}</h2>
        <p class="price">${esc(money(item.price))}</p>
        <dl class="specs">${spec("المقاس", item.size)}${spec("الحالة", item.condition)}${spec("القسم", item.category)}</dl>
        ${item.description ? `<p class="desc">${esc(item.description)}</p>` : ""}
        <div class="actions">
          ${item.price === null ? `<p class="soon">تنزل للبيع أول ما نحدد سعرها.</p>` : `<button class="btn" type="button" data-act="${inCart ? "cart" : "add"}">${inCart ? "موجودة بالسلة، افتح السلة" : fromPile ? "أضف للسلة" : "إضافة للسلة"}</button>`}
          ${fromPile && more ? `<button class="btn ghost" type="button" data-act="again">جرّب قطعة أخرى</button>` : ""}
        </div>
      </div>`;
    itemDialog.dataset.id = item.id;
    if (!itemDialog.open) itemDialog.showModal();
    itemDialog.scrollTop = 0;
    $("itemBox").querySelector("[data-act], [data-close]").focus({ preventScroll: true });
  }

  $("itemBox").addEventListener("click", e => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (!act) return;
    itemDialog.close();
    if (act === "add") addToCart(itemDialog.dataset.id);
    if (act === "cart") openCart();
    if (act === "again") dig();
  });

  // الإغلاق بالزر أو بالضغط خارج النافذة
  document.querySelectorAll("dialog").forEach(d => d.addEventListener("click", e => {
    if (e.target === d || e.target.closest("[data-close]")) d.close();
  }));

  /* ==========================================================
     السلة
     ========================================================== */
  const cartDialog = $("cartDialog");
  let view = "cart"; // cart | form | done
  let sending = false;
  let orderId = "";
  let unconfirmed = false; // انرسل الطلب بدون أن يصل تأكيد

  function saveCart() {
    store.set(CART_KEY, cart);
    orderId = ""; // تغيّرت السلة = طلب جديد
    unconfirmed = false;
    renderAll();
  }

  function addToCart(id) {
    if (!canBuy(id) || cart.includes(id)) return;
    cart.push(id);
    saveCart();
    const badge = $("cartCount");
    badge.classList.remove("bump");
    void badge.offsetWidth;
    badge.classList.add("bump");
    toast("انضافت للسلة");
  }

  function totals() {
    const subtotal = cartItems().reduce((sum, i) => sum + i.price, 0);
    const delivery = Number(CFG.deliveryFee) || 0;
    return { subtotal, delivery, total: subtotal + delivery };
  }

  function showAlert(message) {
    $("cartAlert").textContent = message || "";
    $("cartAlert").hidden = !message;
    if (!message) $("cartWhatsapp").hidden = true;
  }

  function renderCart() {
    const list = cartItems();
    $("cartCount").textContent = list.length;
    $("cartOpen").setAttribute("aria-label", `السلة، ${countLabel(list.length)}`);
    if (view === "form" && !list.length) view = "cart";

    $("viewCart").hidden = view !== "cart";
    $("viewForm").hidden = view !== "form";
    $("viewDone").hidden = view !== "done";
    $("cartBack").hidden = view !== "form";
    $("cartFoot").hidden = view === "done" || !list.length;
    $("cartEmpty").hidden = Boolean(list.length);
    $("cartTitle").textContent = { cart: "السلة", form: "معلومات التوصيل", done: "تم" }[view];

    $("lines").innerHTML = list.map(i => `
      <li>
        <span class="thumb">${media(i)}</span>
        <span><strong>${esc(i.name)}</strong><small>${i.size ? `مقاس <bdi>${esc(i.size)}</bdi>، ` : ""}${esc(money(i.price))}</small></span>
        <button class="remove" type="button" data-remove="${esc(i.id)}" aria-label="حذف ${esc(i.name)}">حذف</button>
      </li>`).join("");

    const t = totals();
    const row = (label, value) => `<div><dt>${label}</dt><dd>${esc(money(value))}</dd></div>`;
    $("totals").innerHTML = (t.delivery ? row(`المجموع (${countLabel(list.length)})`, t.subtotal) + row("التوصيل", t.delivery) : "") + row("المجموع الكلي", t.total);

    $("cartNext").disabled = sending;
    $("cartNext").textContent = sending ? "جاري إرسال الطلب…" : view === "form" ? "أكّد الطلب والدفع عند الاستلام" : "إتمام الطلب";
  }

  function setView(next) {
    view = next;
    showAlert("");
    renderCart();
    $("cartTitle").focus();
  }

  function openCart() {
    if (view === "done") view = "cart";
    showAlert("");
    renderCart();
    if (!cartDialog.open) cartDialog.showModal();
  }

  $("cartOpen").addEventListener("click", openCart);
  $("cartBack").addEventListener("click", () => { if (!sending) setView("cart"); });
  $("lines").addEventListener("click", e => {
    const id = e.target.closest("[data-remove]")?.dataset.remove;
    if (!id) return;
    cart = cart.filter(x => x !== id);
    saveCart();
    $("cartTitle").focus();
  });
  $("cartNext").addEventListener("click", () => {
    if (view === "cart") setView("form");
    else submitOrder();
  });
  $("viewForm").addEventListener("submit", e => { e.preventDefault(); submitOrder(); });

  /* ==========================================================
     إرسال الطلب
     ========================================================== */
  function normalizePhone(value) {
    let digits = latinDigits(value).replace(/\D/g, "").replace(/^00/, "");
    if (digits.startsWith(CFG.countryCode)) digits = "0" + digits.slice(CFG.countryCode.length).replace(/^0/, "");
    return digits;
  }

  function readForm() {
    const form = $("viewForm");
    const value = name => form.elements[name].value.trim();
    const customer = { name: value("name"), phone: normalizePhone(value("phone")), address: value("address"), notes: value("notes") };
    const errors = {
      name: customer.name.length < 3 ? "اكتب اسمك الكامل" : "",
      phone: CFG.phonePattern.test(customer.phone) ? "" : `اكتب رقماً صحيحاً مثل ${CFG.phoneExample}`,
      address: customer.address.length < 5 ? "اكتب المحافظة والمنطقة وأقرب نقطة دالة" : ""
    };
    let first = null;
    for (const [name, message] of Object.entries(errors)) {
      const input = form.elements[name];
      $(`${input.id}Err`).textContent = message;
      input.setAttribute("aria-invalid", Boolean(message));
      if (message) first ??= input;
    }
    first?.focus();
    return first ? null : customer;
  }
  $("viewForm").addEventListener("input", e => {
    if (e.target.getAttribute("aria-invalid") === "true") {
      e.target.setAttribute("aria-invalid", "false");
      $(`${e.target.id}Err`).textContent = "";
    }
  });

  const newOrderId = () => `B${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 5)}`.toUpperCase();

  function orderText(o) {
    return [
      `طلب جديد ${o.order_id}`,
      ...o.items.map(i => `- ${i.name} | مقاس ${i.size || "-"} | ${money(i.price)} | رمز ${i.id}`),
      `التوصيل: ${money(o.delivery_fee)}`, `المجموع الكلي: ${money(o.total)}`,
      `الاسم: ${o.customer.name}`, `الهاتف: ${o.customer.phone}`, `العنوان: ${o.customer.address}`,
      ...(o.customer.notes ? [`ملاحظات: ${o.customer.notes}`] : [])
    ].join("\n");
  }

  async function post(url, body, contentType) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": contentType, Accept: "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(25000)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    try { return JSON.parse(await res.text()); } catch { return {}; }
  }

  /* يرجع: { demo } أو { sold: [...] } أو {}، ويرمي خطأ إذا لم يصل الطلب */
  async function deliver(order) {
    if (CFG.webhookUrl) {
      // Apps Script لا يدعم طلب OPTIONS، لذلك نرسل له text/plain
      const isScript = CFG.webhookUrl.includes("script.google.com");
      const reply = await post(CFG.webhookUrl, order, isScript ? "text/plain;charset=utf-8" : "application/json");
      if (reply.sold?.length) return { sold: reply.sold };
      if (reply.ok === false || (isScript && reply.ok !== true)) throw new Error(reply.error || "رُفض الطلب");
      return {};
    }
    if (CFG.formSubmitEmail) {
      const reply = await post(`https://formsubmit.co/ajax/${encodeURIComponent(CFG.formSubmitEmail)}`, {
        _subject: `طلب جديد ${order.order_id} (${money(order.total)})`,
        _template: "table",
        "رقم الطلب": order.order_id,
        "الاسم": order.customer.name,
        "الهاتف": order.customer.phone,
        "العنوان": order.customer.address,
        "ملاحظات": order.customer.notes || "-",
        "القطع": order.items.map(i => `${i.name} (${i.id}) مقاس ${i.size || "-"}: ${money(i.price)}`).join(" | "),
        "التوصيل": money(order.delivery_fee),
        "المجموع الكلي": money(order.total),
        "طريقة الدفع": "عند الاستلام"
      }, "application/json");
      if (String(reply.success) !== "true") throw new Error(reply.message || "لم يقبل FormSubmit الطلب");
      return {};
    }
    return { demo: true };
  }

  function soldAlert(names) {
    showAlert(`سبقك أحد على: ${names.join("، ")}. شلناها من سلتك${cart.length ? "، راجع المجموع وأكّد الطلب من جديد." : "."}`);
  }

  async function submitOrder() {
    if (sending) return;
    showAlert("");
    const customer = readForm();
    if (!customer) return;
    if ($("viewForm").elements.website.value) return; // روبوت

    sending = true;
    renderCart();
    let order;
    try {
      // نتأكد أن القطع ما انباعت بينما الزبون يتصفح.
      // نتخطى الفحص عند إعادة محاولة غير مؤكدة: ربما وصل الطلب فعلاً واختفت القطع بسببه
      if (live && !unconfirmed) {
        const fresh = await fetchInventory().catch(err => { console.warn(err); return null; });
        if (fresh) {
          const oldTotal = totals().total;
          const gone = applyInventory(fresh);
          if (gone.length) { soldAlert(gone); return; }
          if (totals().total !== oldTotal) { showAlert("تغيّر سعر إحدى القطع. راجع المجموع وأكّد الطلب من جديد."); return; }
        }
      }
      const t = totals();
      orderId ||= newOrderId(); // يبقى نفسه عند إعادة المحاولة حتى لا يتكرر الطلب
      order = {
        order_id: orderId, created_at: new Date().toISOString(), payment: "cash_on_delivery", customer,
        items: cartItems().map(({ id, name, size, price }) => ({ id, name, size, price })),
        subtotal: t.subtotal, delivery_fee: t.delivery, total: t.total
      };
      const result = await deliver(order);
      if (result.sold) {
        const names = result.sold.map(id => byId(id)?.name || id);
        applyInventory(items.filter(i => !result.sold.includes(i.id)));
        soldAlert(names);
        return;
      }
      finishOrder(order, result.demo);
    } catch (err) {
      console.error("[الطلب]", err);
      unconfirmed = Boolean(order);
      showAlert("ما وصلنا تأكيد بأن الطلب انرسل. تأكد من الإنترنت وحاول مرة ثانية، معلوماتك محفوظة بالنموذج.");
      if (CFG.whatsapp && order) {
        $("cartWhatsapp").href = `https://wa.me/${CFG.whatsapp}?text=${encodeURIComponent(orderText(order))}`;
        $("cartWhatsapp").hidden = false;
      }
    } finally {
      sending = false;
      renderCart();
    }
  }

  function finishOrder(order, demo) {
    const ordered = new Set(cart);
    view = "done";
    cart = [];
    // بالوضع الحقيقي نخفي القطع المطلوبة فوراً عن هذا الزبون
    if (!demo) items = items.filter(i => !ordered.has(i.id));
    $("viewForm").reset();
    $("viewDone").innerHTML = `
      <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" stroke-width="4"/><path d="M14 25l7 7 14-15" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>
      <h3>${demo ? "الطلب التجريبي اكتمل" : "وصلنا طلبك"}</h3>
      <span class="num"><bdi>${esc(order.order_id)}</bdi></span>
      <p>${demo
        ? "هذا وضع التجربة: لم يُرسل أي طلب فعلي. اربط FormSubmit أو Webhook في config.js لاستقبال الطلبات."
        : `شكراً ${esc(order.customer.name)}. نتصل بيك على <bdi>${esc(order.customer.phone)}</bdi> لتأكيد موعد التوصيل.`}</p>
      <p>المبلغ عند الاستلام: <strong>${esc(money(order.total))}</strong></p>
      <button class="btn" type="button" data-close>كمّل التصفح</button>`;
    saveCart();
    $("cartTitle").focus();
  }

  /* ==========================================================
     التشغيل
     ========================================================== */
  function renderAll() {
    renderFilters();
    renderRack();
    renderPile();
    renderCart();
  }

  function notice(message) {
    $("notice").textContent = message || "";
    $("notice").hidden = !message;
  }

  async function start() {
    $("rackEmpty").hidden = false;
    $("rackEmpty").innerHTML = "<p>نرتّب القطع على الستاند…</p>";
    $("rail").hidden = true;
    renderPile();

    if (!live) {
      applyInventory(normalize(window.DEMO_ITEMS || []));
      notice("وضع التجربة: القطع المعروضة أمثلة وليست للبيع.");
      buildHeap();
      return;
    }
    try {
      const fresh = await fetchInventory();
      store.set(CACHE_KEY, fresh);
      const gone = applyInventory(fresh);
      notice(gone.length ? "قطعة أو أكثر من سلتك انباعت، فشلناها منها." : "");
    } catch (err) {
      console.error("[المخزون]", err);
      // لا نعرض القطع التجريبية هنا حتى لا يطلب الزبون قطعة غير موجودة
      const cached = store.get(CACHE_KEY, null);
      if (Array.isArray(cached) && cached.length) {
        applyInventory(cached);
        notice("تعذّر تحديث القطع، والمعروض آخر نسخة محفوظة عندك. نتأكد من التوفر عند تأكيد طلبك.");
      } else {
        $("rackEmpty").innerHTML = `<p>تعذّر تحميل القطع. تأكد من الإنترنت وحاول مرة ثانية.</p><button class="btn" type="button" id="retry">إعادة المحاولة</button>`;
        $("dig").textContent = "الكومة غير متاحة حالياً";
        return;
      }
    }
    buildHeap();
  }

  document.querySelectorAll("[data-store-name]").forEach(el => { el.textContent = CFG.storeName; });
  document.title = `${CFG.storeName} | ملابس بالة`;
  if (CFG.whatsapp) {
    $("footWhatsapp").href = `https://wa.me/${CFG.whatsapp}`;
    $("footWhatsapp").hidden = false;
  }
  start();
})();
