document.addEventListener("DOMContentLoaded", () => {
  const $ = id => document.getElementById(id);
  const E = {
    liveDot: $("liveDot"), liveStatus: $("liveStatus"), liveBadge: $("liveBadge"),
    connAv: $("connAv"), connName: $("connName"), connSub: $("connSub"), connTag: $("connTag"),
    statItems: $("statItems"), statOrders: $("statOrders"),
    statBookmarks: $("statBookmarks"), statBrands: $("statBrands"),
    syncBtn: $("syncBtn"), panelBtn: $("panelBtn"), vintedBtn: $("vintedBtn"), tabClose: $("tabClose"),
    lastSync: $("lastSync"), statusMsg: $("statusMsg"),
    progressBar: $("progressBar"), progressFill: $("progressFill"),
    settingsToggle: $("settingsToggle"), settingsBody: $("settingsBody"),
    settingAutoSync: $("settingAutoSync"), settingInterval: $("settingInterval"),
    settingToken: $("settingToken"), settingBfToken: $("settingBfToken"),
    retrieveBfToken: $("retrieveBfToken"), settingApiUrl: $("settingApiUrl"),
    itemsList: $("itemsList"), ordersList: $("ordersList"), bookmarksList: $("bookmarksList"), brandsList: $("brandsList"),
    itemsTotal: $("itemsTotal"), ordersTotal: $("ordersTotal"), bookmarksTotal: $("bookmarksTotal"), brandsTotal: $("brandsTotal"),
    panels: {
      dash: $("panelDash"), items: $("panelItems"),
      orders: $("panelOrders"), bookmarks: $("panelBookmarks"), brands: $("panelBrands"),
    },
  };

  let csAlive = false;
  let currentTab = "dash";
  let _allItems = [], _allBookmarks = [];
  let _filteredBrand = null;

  function timeAgo(d) {
    if (!d) return "Jamais";
    const diff = Date.now() - new Date(d).getTime();
    if (diff < 6e4) return "À l'instant";
    if (diff < 36e5) return `Il y a ${Math.floor(diff / 6e4)} min`;
    if (diff < 864e5) return `Il y a ${Math.floor(diff / 36e5)} h`;
    return new Date(d).toLocaleDateString("fr-FR");
  }

  function animNum(el, target) {
    if (!el) return;
    const cur = parseInt(el.textContent) || 0;
    if (cur === target) return;
    const steps = Math.min(Math.abs(target - cur), 20);
    const step = (target - cur) / steps;
    let i = 0;
    const iv = setInterval(() => {
      i++;
      if (i >= steps) { el.textContent = target; clearInterval(iv); }
      else el.textContent = Math.round(cur + step * i);
    }, 25);
  }

  function updateBars(items, orders, bookmarks) {
    const max = Math.max(items, orders, bookmarks, 1);
    const vals = [items, orders, bookmarks, Math.min(bookmarks, Math.max(items, 1))];
    document.querySelectorAll(".c .bar").forEach((b, i) => {
      b.style.width = `${Math.round((vals[i] / max) * 100)}%`;
    });
  }

  // Tabs
  document.querySelectorAll(".t").forEach(tab => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".t").forEach(t => t.classList.remove("s"));
      tab.classList.add("s");
      currentTab = tab.dataset.tab;
      Object.entries(E.panels).forEach(([key, el]) => {
        el.style.display = key === currentTab ? "block" : "none";
      });
    });
  });

  // If tabs not found via .t class, use manual tab system
  function showTab(tab) {
    currentTab = tab;
    Object.entries(E.panels).forEach(([key, el]) => {
      el.style.display = key === tab ? "block" : "none";
    });
  }

  // ── Build tab bar dynamically since HTML uses divs not tabs ──
  function buildTabs() {
    const tabs = [
      { id: "dash", label: "📊" },
      { id: "items", label: "👕", count: "tabItemsCount" },
      { id: "orders", label: "📦", count: "tabOrdersCount" },
      { id: "bookmarks", label: "⭐", count: "tabBmCount" },
      { id: "brands", label: "🏷️", count: "tabBrandsCount" },
    ];
    const tb = document.createElement("div");
    tb.className = "tb";
    tb.style.cssText = "display:flex;position:sticky;top:78px;z-index:20;background:#1c1e2e;border-bottom:1px solid rgba(255,255,255,.06);padding:0 4px;";
    tabs.forEach((t, i) => {
      const btn = document.createElement("button");
      btn.className = "t" + (i === 0 ? " s" : "");
      btn.dataset.tab = t.id;
      btn.style.cssText = "flex:1;padding:10px 6px 9px;border:none;background:transparent;font-size:13px;cursor:pointer;text-align:center;color:" + (i === 0 ? "#34d399" : "rgba(255,255,255,.3)") + ";border-bottom:2px solid " + (i === 0 ? "#34d399" : "transparent") + ";transition:all .2s;";
      btn.textContent = t.label;
      if (t.count) {
        const span = document.createElement("span");
        span.style.cssText = "font-size:10px;opacity:.5;margin-left:3px;";
        span.id = t.count;
        btn.appendChild(span);
      }
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tb .t").forEach(b => {
          b.style.color = "rgba(255,255,255,.3)";
          b.style.borderBottomColor = "transparent";
        });
        btn.style.color = "#34d399";
        btn.style.borderBottomColor = "#34d399";
        showTab(t.id);
      });
      tb.appendChild(btn);
    });
    document.querySelector(".h").insertAdjacentElement("afterend", tb);
  }
  buildTabs();

  E.tabClose.addEventListener("click", () => window.close());

  function prog(sh) {
    E.progressBar.classList.toggle("sh", sh);
    if (sh) E.progressFill.style.width = "0%";
  }

  function animProg() {
    let p = 0;
    prog(true);
    E.progressFill.style.width = "0%";
    const iv = setInterval(() => {
      p += Math.random() * 10;
      if (p > 75) { p = 75; clearInterval(iv); }
      E.progressFill.style.width = p + "%";
    }, 350);
    return () => { clearInterval(iv); E.progressFill.style.width = "100%"; setTimeout(() => prog(false), 350); };
  }

  function fmtPrice(p, c) {
    const n = typeof p === "number" ? p : parseFloat(p);
    if (isNaN(n)) return p || "";
    return n.toFixed(2).replace(".", ",") + "\u00a0€";
  }

  function thumb(src) {
    const div = document.createElement("div");
    div.className = "thumb";
    if (!src) return div;
    const img = document.createElement("img");
    img.loading = "lazy";
    img.src = src;
    img.onerror = function () { this.parentElement.textContent = ""; };
    div.appendChild(img);
    return div;
  }

  function renderList(container, items, type) {
    if (!items || items.length === 0) {
      container.textContent = "";
      const no = document.createElement("div");
      no.className = "no";
      no.textContent = "Aucune donnée";
      const hint = document.createElement("span");
      hint.style.cssText = "font-size:9px;color:rgba(255,255,255,.02);";
      hint.textContent = "Lance Sync depuis Vinted";
      no.appendChild(hint);
      container.appendChild(no);
      return;
    }
    container.textContent = "";
    items.slice().reverse().forEach((item, idx) => {
      const isOrder = type === "orders";
      let meta = "";
      if (isOrder) {
        const buyer = item.buyer ? `→ ${item.buyer}` : "";
        const sc = item.status === "paid" || item.status === "completed" ? "#10b981" : item.status === "cancelled" ? "#ef4444" : "#fbbf24";
        const st = item.status ? `<span style="color:${sc}">● ${item.status}</span>` : "";
        meta = [buyer, st].filter(Boolean).join(" ");
      } else {
        meta = [item.brand, item.size].filter(Boolean).join(" · ");
      }
      const views = !isOrder && item.views_count ? `👁️ ${item.views_count}` : "";
      const favs = !isOrder && item.favourites_count ? `❤️ ${item.favourites_count}` : "";

      const el = document.createElement("div");
      el.className = "ir";
      el.dataset.url = item.url || "";
      el.style.animationDelay = `${idx * 20}ms`;

      el.appendChild(thumb(item.photo));

      const ii = document.createElement("div");
      ii.className = "ii";
      const it = document.createElement("div");
      it.className = "it";
      it.textContent = item.title || "Sans titre";
      const im = document.createElement("div");
      im.className = "im";
      im.textContent = meta;
      ii.appendChild(it);
      ii.appendChild(im);

      const rh = document.createElement("div");
      rh.className = "rh";
      const ip = document.createElement("div");
      ip.className = "ip";
      ip.textContent = fmtPrice(item.price, item.currency);
      const iv = document.createElement("div");
      iv.className = "iv";
      iv.textContent = `${views}${favs}`;
      rh.appendChild(ip);
      rh.appendChild(iv);

      el.appendChild(ii);
      el.appendChild(rh);
      container.appendChild(el);

      el.addEventListener("click", () => {
        const u = el.dataset.url;
        if (u) chrome.tabs.create({ url: u, active: false });
      });
    });
  }

  function showItemsByBrand(brand) {
    _filteredBrand = brand;
    const items = _allItems.filter(i => i.brand === brand);
    const favs = _allBookmarks.filter(b => b.brand === brand);
    const all = [...items, ...favs];
    if (all.length === 0) { setStatus(`Aucun article pour ${brand}`, ""); return; }

    E.brandsList.textContent = "";
    const header = document.createElement("div");
    header.style.cssText = "margin-bottom:8px;";
    const backBtn = document.createElement("span");
    backBtn.className = "bb";
    backBtn.dataset.back = "true";
    backBtn.style.cssText = "cursor:pointer;font-size:11px;color:#10b981;margin-right:8px;";
    backBtn.textContent = "← Toutes les marques";
    const countSpan = document.createElement("span");
    countSpan.style.cssText = "font-size:11px;color:rgba(255,255,255,.3);";
    countSpan.textContent = `Articles ${brand} · ${all.length}`;
    header.appendChild(backBtn);
    header.appendChild(countSpan);
    E.brandsList.appendChild(header);

    all.forEach((item, idx) => {
      const meta = [item.brand, item.size].filter(Boolean).join(" · ");
      const el = document.createElement("div");
      el.className = "ir";
      el.dataset.url = item.url || "";
      el.style.animationDelay = `${idx * 20}ms`;
      el.appendChild(thumb(item.photo));

      const ii = document.createElement("div");
      ii.className = "ii";
      const it = document.createElement("div");
      it.className = "it";
      it.textContent = item.title || "Sans titre";
      const im = document.createElement("div");
      im.className = "im";
      im.textContent = meta;
      ii.appendChild(it);
      ii.appendChild(im);

      const rh = document.createElement("div");
      rh.className = "rh";
      const ip = document.createElement("div");
      ip.className = "ip";
      ip.textContent = fmtPrice(item.price, item.currency);
      rh.appendChild(ip);

      el.appendChild(ii);
      el.appendChild(rh);
      E.brandsList.appendChild(el);

      el.addEventListener("click", () => {
        const u = el.dataset.url;
        if (u) chrome.tabs.create({ url: u, active: false });
      });
    });
    E.brandsList.querySelector("[data-back]")?.addEventListener("click", () => {
      _filteredBrand = null;
      renderBrands(_savedBrands);
    });
  }

  let _savedBrands = [];

  function renderBrands(brands) {
    _savedBrands = brands;
    if (!brands || brands.length === 0) {
      E.brandsList.textContent = "";
      const no = document.createElement("div");
      no.className = "no";
      no.textContent = "Clique sur une marque pour voir les articles";
      const hint = document.createElement("span");
      hint.style.cssText = "font-size:9px;color:rgba(255,255,255,.02);";
      hint.textContent = "Lance Sync d'abord";
      no.appendChild(hint);
      E.brandsList.appendChild(no);
      E.brandsTotal.textContent = "";
      return;
    }
    E.brandsTotal.textContent = `· ${brands.length}`;
    E.brandsList.textContent = "";
    brands.forEach(b => {
      const span = document.createElement("span");
      span.className = "bch";
      span.dataset.brand = b.name || b;
      span.textContent = b.name || b;
      if (b.count) {
        const n = document.createElement("span");
        n.className = "n";
        n.textContent = b.count;
        span.appendChild(n);
      }
      E.brandsList.appendChild(span);
    });
    E.brandsList.querySelectorAll(".bch[data-brand]").forEach(el => {
      el.addEventListener("click", () => showItemsByBrand(el.dataset.brand));
    });
  }

  function setConnected(ok, name, photoUrl) {
    E.liveDot.className = "dot " + (ok ? "grn" : "gry");
    E.liveStatus.textContent = ok ? "Connecté" : "Déconnecté";
    E.connAv.className = "ca" + (ok ? " online" : " off");
    if (ok && photoUrl) {
      E.connAv.textContent = "";
      const img = document.createElement("img");
      img.alt = "";
      img.src = photoUrl;
      E.connAv.appendChild(img);
    } else {
      E.connAv.textContent = "";
      E.connAv.textContent = ok ? (name ? name[0].toUpperCase() : "V") : "?";
    }
    E.connName.textContent = ok ? (name || "Vinted") : "Non connecté";
    E.connSub.textContent = ok ? "Session active · les données arrivent en direct" : "Connecte-toi à Vinted";
    E.connTag.className = "ct " + (ok ? "ok" : "nok");
    E.connTag.textContent = ok ? "● En ligne" : "● Hors ligne";
    if (ok) E.liveBadge.textContent = "LIVE";
    E.liveBadge.className = "hb" + (ok ? " ok" : " nok");
  }

  function setStatus(msg, type) {
    E.statusMsg.textContent = msg;
    E.statusMsg.className = "st" + (type ? " " + type : "");
  }

  async function loadFromStorage() {
    const s = await chrome.storage.local.get([
      "vinted_user", "vinted_user_avatar", "last_sync", "items_count", "orders_count",
      "bookmarks_count", "brands_count", "auto_sync", "sync_interval",
      "auth_token", "bizfactory_access_token", "edge_function_url", "items_data", "orders_data",
      "bookmarks_data", "brands_data",
    ]);

    if (s.vinted_user) setConnected(true, s.vinted_user, s.vinted_user_avatar);
    else if (s.vinted_user_avatar) setConnected(false, null, s.vinted_user_avatar);
    E.lastSync.textContent = timeAgo(s.last_sync);

    const ic = parseInt(s.items_count) || 0;
    const oc = parseInt(s.orders_count) || 0;
    const bc = parseInt(s.bookmarks_count) || 0;
    const brc = parseInt(s.brands_count) || 0;

    animNum(E.statItems, ic);
    animNum(E.statOrders, oc);
    animNum(E.statBookmarks, bc);
    animNum(E.statBrands, brc);
    updateBars(ic, oc, bc);

    if (s.items_data) {
      _allItems = s.items_data;
      renderList(E.itemsList, s.items_data, "items");
      E.itemsTotal.textContent = `· ${s.items_data.length}`;
    }
    if (s.orders_data) {
      renderList(E.ordersList, s.orders_data, "orders");
      E.ordersTotal.textContent = `· ${s.orders_data.length}`;
    }
    if (s.bookmarks_data) {
      _allBookmarks = s.bookmarks_data;
      renderList(E.bookmarksList, s.bookmarks_data, "bookmarks");
      E.bookmarksTotal.textContent = `· ${s.bookmarks_data.length}`;
    }
    if (!_filteredBrand) renderBrands(s.brands_data);

    E.settingAutoSync.checked = s.auto_sync !== false;
    if (s.sync_interval) E.settingInterval.value = s.sync_interval;
    if (s.auth_token) { E.settingToken.value = s.auth_token; E.settingToken.placeholder = "✓ Token Vinted"; }
    if (s.bizfactory_access_token) { E.settingBfToken.value = s.bizfactory_access_token; E.settingBfToken.placeholder = "✓ Token"; }
    if (s.edge_function_url) { E.settingApiUrl.value = s.edge_function_url; E.settingApiUrl.placeholder = "✓ URL"; }

    // Update tab counts
    document.querySelectorAll(".t").forEach(t => {
      const key = t.dataset.tab;
      if (key === "items") t.querySelector("span").textContent = s.items_data?.length || "";
      if (key === "orders") t.querySelector("span").textContent = s.orders_data?.length || "";
      if (key === "bookmarks") t.querySelector("span").textContent = s.bookmarks_data?.length || "";
      if (key === "brands") t.querySelector("span").textContent = s.brands_data?.length || "";
    });
  }

  async function refreshLive() {
    const tabs = await chrome.tabs.query({ url: ["*://www.vinted.com/*", "*://www.vinted.fr/*"] });
    if (!tabs[0]) { csAlive = false; return; }
    const ping = await chrome.tabs.sendMessage(tabs[0].id, { type: "PING" }).catch(() => null);
    if (!ping) { csAlive = false; return; }
    csAlive = true;
    const state = await chrome.tabs.sendMessage(tabs[0].id, { type: "GET_PANEL_STATE" }).catch(() => null);
    if (!state) return;
    setConnected(state.connected, state.userName, state.userAvatar);
    if (state.stats) {
      animNum(E.statItems, state.stats.items || 0);
      animNum(E.statOrders, state.stats.orders || 0);
      animNum(E.statBookmarks, state.stats.bookmarks || 0);
      animNum(E.statBrands, state.stats.brands || 0);
      updateBars(state.stats.items || 0, state.stats.orders || 0, state.stats.bookmarks || 0);
    }
    if (state.items) { _allItems = state.items; renderList(E.itemsList, state.items, "items"); E.itemsTotal.textContent = `· ${state.items.length}`; }
    if (state.orders) { renderList(E.ordersList, state.orders, "orders"); E.ordersTotal.textContent = `· ${state.orders.length}`; }
    if (state.bookmarks) { _allBookmarks = state.bookmarks; renderList(E.bookmarksList, state.bookmarks, "bookmarks"); E.bookmarksTotal.textContent = `· ${state.bookmarks.length}`; }
    if (state.brands) { if (!_filteredBrand) renderBrands(state.brands); }
    // Update tab counts
    document.querySelectorAll(".t").forEach(t => {
      const key = t.dataset.tab;
      const span = t.querySelector("span");
      if (!span) return;
      if (key === "items") span.textContent = state.stats?.items || "";
      if (key === "orders") span.textContent = state.stats?.orders || "";
      if (key === "bookmarks") span.textContent = state.stats?.bookmarks || "";
      if (key === "brands") span.textContent = state.stats?.brands || "";
    });
    if (!state.isSyncing) setStatus("Données en direct ✓", "ok");
  }

  // Sync
  E.syncBtn.addEventListener("click", async () => {
    const tabs = await chrome.tabs.query({ url: ["*://www.vinted.com/*", "*://www.vinted.fr/*"] });
    if (!tabs[0]) { setStatus("Ouvre Vinted d'abord", "err"); return; }
    E.syncBtn.disabled = true;
    E.syncBtn.textContent = "⏳ Synchronisation...";
    setStatus("Connexion à Vinted...", "");
    const done = animProg();
    try {
      const ping = await chrome.tabs.sendMessage(tabs[0].id, { type: "PING" }).catch(() => null);
      if (!ping) { setStatus("Recharge la page Vinted", "err"); done(); E.syncBtn.disabled = false; E.syncBtn.textContent = "⚡ Synchroniser"; return; }

      await chrome.tabs.sendMessage(tabs[0].id, { type: "TRIGGER_SYNC", opts: {} }).catch(() => null);

      // Wait for sync to complete, showing progress
      let finished = false;
      for (let i = 0; i < 60; i++) {
        await new Promise(r => setTimeout(r, 1500));
        const st = await chrome.tabs.sendMessage(tabs[0].id, { type: "GET_PANEL_STATE" }).catch(() => null);
        if (st?.syncProgress?.message) setStatus(st.syncProgress.message, "");
        if (st && !st.isSyncing) {
          finished = true;
          done();
          const total = (st.stats?.items || 0) + (st.stats?.orders || 0) + (st.stats?.bookmarks || 0);
          setStatus(`✅ ${total} éléments synchronisés`, "ok");
          E.lastSync.textContent = "À l'instant";
          await loadFromStorage();
          await refreshLive();
          chrome.runtime.sendMessage({ type: "DO_FULL_SYNC" }).catch(() => {});
          break;
        }
      }
      if (!finished) {
        done();
        setStatus("⏱ Temporisation - recharge les données", "");
        E.lastSync.textContent = "À l'instant";
        await loadFromStorage();
        await refreshLive();
        chrome.runtime.sendMessage({ type: "DO_FULL_SYNC" }).catch(() => {});
      }
    } catch (err) { done(); setStatus(`❌ ${err.message}`, "err"); }
    E.syncBtn.disabled = false;
    E.syncBtn.textContent = "⚡ Synchroniser";
  });

  // Open panel on Vinted
  E.panelBtn.addEventListener("click", async () => {
    const tabs = await chrome.tabs.query({ url: ["*://www.vinted.com/*", "*://www.vinted.fr/*"] });
    if (tabs[0]) {
      await chrome.tabs.sendMessage(tabs[0].id, { type: "SHOW_PANEL" }).catch(() => {});
      chrome.tabs.update(tabs[0].id, { active: true });
    } else {
      chrome.tabs.create({ url: "https://www.vinted.fr" });
    }
    window.close();
  });

  E.vintedBtn.addEventListener("click", async () => {
    const tabs = await chrome.tabs.query({ url: ["*://www.vinted.com/*", "*://www.vinted.fr/*"] });
    if (tabs[0]) chrome.tabs.update(tabs[0].id, { active: true });
    else chrome.tabs.create({ url: "https://www.vinted.fr" });
    window.close();
  });

  E.settingsToggle.addEventListener("click", () => {
    const open = E.settingsBody.style.display !== "block";
    E.settingsBody.style.display = open ? "block" : "none";
    E.settingsToggle.textContent = open ? "⚙️ Masquer" : "⚙️ Réglages";
  });

  E.settingAutoSync.addEventListener("change", () => {
    chrome.storage.local.set({ auto_sync: E.settingAutoSync.checked });
  });

  let svTimer;
  function svDel(key, val) {
    clearTimeout(svTimer);
    svTimer = setTimeout(() => chrome.storage.local.set({ [key]: val }), 400);
  }

  E.settingInterval.addEventListener("input", () => {
    const v = parseInt(E.settingInterval.value, 10);
    if (!isNaN(v) && v >= 1) svDel("sync_interval", v);
  });
  E.settingInterval.addEventListener("blur", () => {
    if (isNaN(parseInt(E.settingInterval.value, 10)) || parseInt(E.settingInterval.value, 10) < 1) {
      E.settingInterval.value = "30"; svDel("sync_interval", 30);
    }
  });
  E.settingToken.addEventListener("input", () => {
    const t = E.settingToken.value.trim();
    if (t.length >= 4) { svDel("auth_token", t); E.settingToken.placeholder = "✓ Token Vinted"; }
  });

  // Token de session BizFactory (JWT Supabase) — utilisé par l'Edge Function
  // pour identifier l'utilisateur. Clé de stockage identique dans background.js.
  E.settingBfToken.addEventListener("input", () => {
    const t = E.settingBfToken.value.trim();
    if (t.length >= 4) { svDel("bizfactory_access_token", t); E.settingBfToken.placeholder = "✓ Token"; }
  });

  async function retrieveBizfactoryToken() {
    const btn = E.retrieveBfToken;
    const original = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Recherche…";
    try {
      const tabs = await chrome.tabs.query({ url: "https://app.bizfactory.fr/*" });
      if (!tabs || tabs.length === 0) {
        setStatus("Aucun onglet BizFactory ouvert. Ouvrez https://app.bizfactory.fr puis réessayez.", "err");
        return;
      }
      const results = await Promise.all(tabs.map(tab =>
        chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: () => {
            try {
              const raw = localStorage.getItem("sb-cxjjvedlfalkrtmghiqr-auth-token");
              if (!raw) return null;
              try {
                const parsed = JSON.parse(raw);
                if (typeof parsed === "string") return parsed;
                return parsed?.access_token || null;
              } catch {
                return raw.startsWith("ey") ? raw : null;
              }
            } catch (e) { return null; }
          },
        }).catch(() => [])
      ));
      let token = null;
      for (const res of results) {
        for (const inj of res || []) {
          if (inj?.result) { token = inj.result; break; }
        }
        if (token) break;
      }
      if (!token) {
        setStatus("Aucun token trouvé dans l'onglet BizFactory. Connectez-vous puis réessayez.", "err");
        return;
      }
      await chrome.storage.local.set({ bizfactory_access_token: token });
      E.settingBfToken.value = token;
      E.settingBfToken.placeholder = "✓ Token";
      setStatus("Token BizFactory récupéré et enregistré.", "ok");
    } catch (err) {
      setStatus("Récupération impossible : " + (err?.message || String(err)), "err");
    } finally {
      btn.disabled = false;
      btn.textContent = original;
    }
  }
  if (E.retrieveBfToken) E.retrieveBfToken.addEventListener("click", retrieveBizfactoryToken);

  E.settingApiUrl.addEventListener("input", () => {
    const u = E.settingApiUrl.value.trim();
    if (u.startsWith("http")) { svDel("edge_function_url", u); E.settingApiUrl.placeholder = "✓ URL"; }
  });

  // Poll live every 5s
  setInterval(async () => { if (!document.hidden) await refreshLive(); }, 5000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshLive(); });

  // Init
  loadFromStorage();
  refreshLive();
  chrome.storage.onChanged.addListener(loadFromStorage);
});
