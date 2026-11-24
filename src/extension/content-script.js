(function () {
  "use strict";

  // ── State ──
  let userId = null;
  let userName = null;
  let userAvatar = null;
  let bearerToken = null;
  let isConnected = false;
  let isSyncing = false;
  let syncProgress = null;

  const stats = { items: 0, orders: 0, bookmarks: 0, brands: 0 };
  let brandsData = [];
  let itemsData = [];
  let ordersData = [];
  let bookmarksData = [];

  const API_HOST = location.origin;

  // ── Log ──
  const log = (m) => console.log("[BF] " + m);
  const err = (m) => console.error("[BF] " + m);

  // ── Extract user info + token from page DOM ──
  function extractFromPage() {
    try {
      // __NEXT_DATA__ script tag
      const el = document.getElementById("__NEXT_DATA__");
      if (el) {
        const nd = JSON.parse(el.textContent);
        const user = nd?.props?.pageProps?.currentUser;
        if (user?.id) {
          userId = user.id;
          userName = user.login || user.username;
          userAvatar = user.photo?.url || user.avatar?.url || null;
          if (user.auth_token) bearerToken = "Bearer " + user.auth_token;
          isConnected = true;
          chrome.storage.local.set({
            vinted_user: userName, vinted_user_id: userId,
            vinted_user_avatar: userAvatar,
          });
          log("User from __NEXT_DATA__: " + userName);
          return true;
        }
      }
    } catch (e) { log("extractFromPage error: " + e.message); }
    return false;
  }

  // Retry extraction as page loads
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => extractFromPage());
  } else {
    extractFromPage();
  }
  setTimeout(extractFromPage, 1500);
  setTimeout(extractFromPage, 4000);

  // ── API call ──
  async function callApi(path) {
    const url = path.startsWith("http") ? path : API_HOST + path;
    const headers = { "Accept": "application/json, text/plain, */*" };
    if (bearerToken) headers["Authorization"] = bearerToken;

    const res = await fetch(url, { credentials: "include", headers });
    if (res.status === 401) throw new Error("401 - Session expirée");
    if (res.status === 403) throw new Error("403 - Accès refusé");
    if (!res.ok) throw new Error("HTTP " + res.status + " " + path.replace(/\?.*/, ""));
    return res.json();
  }

  // ── Paginated fetch ──
  async function fetchAllPages(basePath, dataKey, fallbacks) {
    const all = [];
    let page = 1;
    while (page <= 50) {
      const sep = basePath.includes("?") ? "&" : "?";
      const url = basePath + sep + "page=" + page + "&per_page=100&_t=" + Date.now();
      let json;
      try { json = await callApi(url); } catch (e) {
        if (page === 1) throw e;
        break;
      }
      let items = json[dataKey];
      if ((!items || !Array.isArray(items)) && fallbacks) {
        for (const fk of fallbacks) {
          if (Array.isArray(json[fk])) { items = json[fk]; break; }
        }
      }
      if (!items || !Array.isArray(items)) items = json.results || json.data || null;
      if (!items || !Array.isArray(items) || items.length === 0) break;
      all.push(...items);
      const total = json.meta?.total || json.total || 0;
      if (total > 0 && all.length >= total) break;
      if (items.length < 100) break;
      page++;
    }
    return all;
  }

  // ── Full sync ──
  async function doSync() {
    if (isSyncing) return { ok: false, error: "Sync déjà en cours" };
    isSyncing = true;
    syncProgress = { step: "start", message: "Récupération du profil..." };

    // Ensure we have user info
    if (!userId) {
      syncProgress = { step: "error", message: "❌ Utilisateur non détecté - recharge la page" };
      isSyncing = false;
      return { ok: false, error: "No user" };
    }

    log("Starting sync for user " + userId + " token=" + (bearerToken ? "yes" : "no"));

    try {
      // Items
      syncProgress = { step: "items", message: "Articles en vente..." };
      try {
        const items = await fetchAllPages("/api/v2/users/" + userId + "/items/onsale", "items");
        itemsData = items.map(i => ({
          id: i.id, title: i.title,
          price: i.price?.amount ?? i.price ?? 0,
          currency: i.price?.currency_code || "EUR",
          photo: i.photos?.[0]?.url || i.photo?.url || null,
          url: API_HOST + "/items/" + i.id,
          brand: i.brand?.title || i.brand?.name || null,
          size: i.size_title || null,
          status: i.status || "onsale",
          views_count: i.view_count || i.views_count || 0,
          favourites_count: i.favourite_count || i.favourites_count || 0,
        }));
        stats.items = itemsData.length;
        log("Items: " + itemsData.length);
      } catch (e) { err("Items error: " + e.message); syncProgress = { step: "items", message: "⚠️ Articles: " + e.message }; }

      // Orders
      syncProgress = { step: "orders", message: "Ventes..." };
      try {
        const orders = await fetchAllPages("/api/v2/orders", "orders");
        ordersData = orders.map(o => ({
          id: o.id, title: o.item?.title || o.title,
          price: o.total?.amount ?? o.price?.amount ?? o.total ?? o.price ?? 0,
          currency: o.total?.currency_code || o.price?.currency_code || "EUR",
          photo: o.item?.photos?.[0]?.url || o.photo?.url || null,
          status: o.status || o.state,
          buyer: o.buyer?.login || o.buyer?.username,
          url: o.item ? API_HOST + "/items/" + o.item.id : null,
        }));
        stats.orders = ordersData.length;
        log("Orders: " + ordersData.length);
      } catch (e) { err("Orders error: " + e.message); syncProgress = { step: "orders", message: "⚠️ Ventes: " + e.message }; }

      // Bookmarks
      syncProgress = { step: "bookmarks", message: "Favoris..." };
      try {
        const favPaths = ["/api/v2/favorites/items", "/api/v2/users/" + userId + "/favorites/items", "/api/v2/favorites"];
        let favs = [];
        for (const fp of favPaths) {
          try {
            favs = await fetchAllPages(fp, "items", ["favorites", "bookmarks", "results"]);
            if (favs.length > 0) { log("Favorites from " + fp + ": " + favs.length); break; }
          } catch (e2) { log("Fav path " + fp + " skipped: " + e2.message); }
        }
        bookmarksData = favs.map(f => ({
          id: f.id, item_id: f.item?.id || f.id,
          title: f.title || f.item?.title || "Sans titre",
          price: f.price?.amount ?? f.price ?? 0,
          currency: f.price?.currency_code || "EUR",
          photo: f.photos?.[0]?.url || f.photo?.url || f.item?.photo?.url || null,
          brand: f.brand?.title || f.brand?.name || f.item?.brand?.title || null,
          size: f.size_title || f.item?.size_title || null,
          url: API_HOST + "/items/" + (f.item?.id || f.id),
          views_count: f.view_count || f.views_count || 0,
          favourites_count: f.favourite_count || f.favourites_count || 0,
          is_favourite: true,
        }));
        stats.bookmarks = bookmarksData.length;
        log("Bookmarks: " + bookmarksData.length);
      } catch (e) { err("Bookmarks error: " + e.message); syncProgress = { step: "bookmarks", message: "⚠️ Favoris: " + e.message }; }

      // Brands
      try {
        const bm = {};
        for (const item of [...itemsData, ...bookmarksData]) {
          if (item.brand) {
            if (!bm[item.brand]) bm[item.brand] = { name: item.brand, count: 0 };
            bm[item.brand].count++;
          }
        }
        brandsData = Object.values(bm).sort((a, b) => b.count - a.count);
        stats.brands = brandsData.length;
      } catch (e) {}

      // Save
      saveAll();
      chrome.storage.local.set({ last_sync: new Date().toISOString() });
      log("Sync complete");
      notify("BizFactory · Sync terminé", itemsData.length + " articles · " + ordersData.length + " ventes · " + bookmarksData.length + " favoris");
      syncProgress = null;
      isSyncing = false;
      return { ok: true, items: itemsData.length, orders: ordersData.length, bookmarks: bookmarksData.length };
    } catch (e) {
      err("Sync error: " + e.message);
      syncProgress = { step: "error", message: "❌ " + e.message };
      isSyncing = false;
      return { ok: false, error: e.message };
    }
  }

  function saveAll() {
    chrome.storage.local.set({
      items_data: itemsData, orders_data: ordersData,
      bookmarks_data: bookmarksData, brands_data: brandsData,
      items_count: stats.items, orders_count: stats.orders,
      bookmarks_count: stats.bookmarks, brands_count: stats.brands,
    });
  }

  // ── Messages from popup ──
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === "PING") {
      sendResponse({ alive: true, connected: isConnected, userName });
      return true;
    }
    if (msg.type === "GET_PANEL_STATE") {
      sendResponse({
        isSyncing, connected: isConnected, userName, userAvatar,
        stats: { ...stats },
        brands: brandsData.slice(0, 15),
        items: itemsData.slice(-50),
        orders: ordersData.slice(-50),
        bookmarks: bookmarksData.slice(-50),
        syncProgress,
      });
      return true;
    }
    if (msg.type === "TRIGGER_SYNC") {
      doSync().then(sendResponse);
      return true;
    }
    if (msg.type === "SHOW_PANEL") {
      sendResponse({ ok: true });
      return true;
    }
  });

  // ── Reload saved data on startup ──
  chrome.storage.local.get([
    "vinted_user", "vinted_user_avatar", "items_data", "orders_data",
    "bookmarks_data", "brands_data", "items_count", "orders_count",
    "bookmarks_count", "brands_count",
  ]).then((s) => {
    if (s.vinted_user) { userName = s.vinted_user; isConnected = true; }
    if (s.vinted_user_avatar) userAvatar = s.vinted_user_avatar;
    if (Array.isArray(s.items_data)) itemsData = s.items_data;
    if (Array.isArray(s.orders_data)) ordersData = s.orders_data;
    if (Array.isArray(s.bookmarks_data)) bookmarksData = s.bookmarks_data;
    if (Array.isArray(s.brands_data)) brandsData = s.brands_data;
    stats.items = s.items_count || itemsData.length;
    stats.orders = s.orders_count || ordersData.length;
    stats.bookmarks = s.bookmarks_count || bookmarksData.length;
    stats.brands = s.brands_count || brandsData.length;
  });

  // ── Notification helper ──
  function notify(title, message) {
    try {
      chrome.notifications.create({
        type: "basic",
        iconUrl: chrome.runtime.getURL("icons/icon48.png"),
        title: title,
        message: message,
        priority: 2,
      });
    } catch (e) { /* silent */ }
  }

  // ── Auto-refresh: merge new favorites periodically ──
  async function fetchNewFavorites() {
    if (isSyncing || !userId || !isConnected) return;
    try {
      const favUrl = "/api/v2/favorites/items?page=1&per_page=50&_t=" + Date.now();
      let json;
      try { json = await callApi(favUrl); } catch { return; }
      let list = json.items || json.favorites || json.bookmarks || json.results || null;
      if (!list || !Array.isArray(list) || list.length === 0) return;
      const existingIds = new Set(bookmarksData.map(b => b.item_id || b.id));
      let newCount = 0;
      for (const f of list) {
        const fid = f.item?.id || f.id;
        if (!fid || existingIds.has(fid)) continue;
        existingIds.add(fid);
        bookmarksData.push({
          id: f.id, item_id: fid,
          title: f.title || f.item?.title || "Sans titre",
          price: f.price?.amount ?? f.price ?? 0,
          currency: f.price?.currency_code || "EUR",
          photo: f.photos?.[0]?.url || f.photo?.url || f.item?.photo?.url || null,
          brand: f.brand?.title || f.brand?.name || f.item?.brand?.title || null,
          size: f.size_title || f.item?.size_title || null,
          url: API_HOST + "/items/" + fid,
          views_count: f.view_count || f.views_count || 0,
          favourites_count: f.favourite_count || f.favourites_count || 0,
          is_favourite: true,
        });
        newCount++;
      }
      if (newCount > 0) {
        stats.bookmarks = bookmarksData.length;
        // Update brands
        for (const bm of bookmarksData.slice(-newCount)) {
          if (bm.brand) {
            const existing = brandsData.find(e => e.name === bm.brand);
            if (existing) existing.count++;
            else brandsData.push({ name: bm.brand, count: 1 });
          }
        }
        brandsData.sort((a, b) => b.count - a.count);
        stats.brands = brandsData.length;
        saveAll();
        log("Auto-merge: " + newCount + " new favorites");
        if (newCount > 0) {
          notify("BizFactory · Nouveaux favoris", newCount + " article(s) ajouté(s) à tes favoris");
          chrome.action.setBadgeText({ text: "" + bookmarksData.length });
          chrome.action.setBadgeBackgroundColor({ color: "#10b981" });
        }
      }
    } catch (e) { /* silent */ }
  }

  async function fetchNewItems() {
    if (isSyncing || !userId || !isConnected) return;
    try {
      const url = "/api/v2/users/" + userId + "/items/onsale?page=1&per_page=50&_t=" + Date.now();
      let json;
      try { json = await callApi(url); } catch { return; }
      const list = json.items || json.results || null;
      if (!list || !Array.isArray(list) || list.length === 0) return;
      const existingIds = new Set(itemsData.map(i => i.id));
      let newCount = 0;
      for (const i of list) {
        if (!i.id || existingIds.has(i.id)) continue;
        existingIds.add(i.id);
        itemsData.push({
          id: i.id, title: i.title,
          price: i.price?.amount ?? i.price ?? 0,
          currency: i.price?.currency_code || "EUR",
          photo: i.photos?.[0]?.url || i.photo?.url || null,
          url: API_HOST + "/items/" + i.id,
          brand: i.brand?.title || i.brand?.name || null,
          size: i.size_title || null,
          status: i.status || "onsale",
          views_count: i.view_count || i.views_count || 0,
          favourites_count: i.favourite_count || i.favourites_count || 0,
        });
        newCount++;
      }
      if (newCount > 0) { stats.items = itemsData.length; saveAll(); log("Auto-merge: " + newCount + " new items"); notify("BizFactory · Nouveaux articles", newCount + " nouvel(le)(s) article(s) détecté(s)"); }
    } catch (e) { /* silent */ }
  }

  function startAutoRefresh() {
    if (!isConnected || !userId) { setTimeout(startAutoRefresh, 5000); return; }
    fetchNewFavorites();
    setTimeout(() => fetchNewItems(), 2000);
    setTimeout(startAutoRefresh, 15000);
  }
  setTimeout(startAutoRefresh, 5000);

  log("Content script ready");
})();
