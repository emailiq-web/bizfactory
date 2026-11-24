(function () {
  "use strict";
  if (window.__bfInjected) return;
  window.__bfInjected = true;

  const API_HOST = location.origin;
  const PAGE_SIZE = 100;

  // ── Capture ORIGINAL fetch before any override ──
  const origFetch = window.fetch.bind(window);
  window.__bfOrigFetch = origFetch;

  // ── Auth tokens extracted from Vinted's own requests ──
  let bearerToken = null;
  let csrfToken = null;

  // ── Post message to content script ──
  function post(type, data) {
    window.postMessage({ type: "BF_" + type, data, url: location.href }, "*");
  }

  function isVintedApi(url) {
    if (!url || typeof url !== "string") return false;
    try {
      const u = new URL(url, API_HOST);
      return u.pathname.startsWith("/api/v2/");
    } catch { return false; }
  }

  // ── Override fetch to: intercept responses + steal auth headers ──
  window.fetch = function (input, init) {
    // Steal auth headers from Vinted's own API calls
    if (init && init.headers) {
      const h = init.headers;
      const hObj = h instanceof Headers ? Object.fromEntries(h.entries()) : h;
      const auth = hObj["Authorization"] || hObj["authorization"];
      if (auth && auth.startsWith("Bearer ")) bearerToken = auth;
      const csrf = hObj["X-CSRF-Token"] || hObj["x-csrf-token"];
      if (csrf) csrfToken = csrf;
    }

    const url = typeof input === "string" ? input : input?.url;
    const p = origFetch(input, init);

    if (isVintedApi(url)) {
      p.then(async (r) => {
        try {
          if ((r.headers.get("content-type") || "").includes("json")) {
            const d = await r.clone().json();
            post("API_RESPONSE", { url, data: d });
          }
        } catch (e) {}
      }).catch(() => {});
    }
    return p;
  };

  // ── Override XHR to intercept API responses ──
  (function () {
    const XO = XMLHttpRequest.prototype.open;
    const XS = XMLHttpRequest.prototype.send;
    const XSHR = XMLHttpRequest.prototype.setRequestHeader;
    XMLHttpRequest.prototype.open = function (m, u) {
      this._bf = null;
      this._bfHeaders = {};
      if (isVintedApi(u)) this._bf = { url: u };
      return XO.apply(this, arguments);
    };
    XMLHttpRequest.prototype.setRequestHeader = function (name, value) {
      if (this._bf) this._bfHeaders[name] = value;
      // Steal auth from Vinted XHR calls
      if ((name === "Authorization" || name === "authorization") && value && value.startsWith("Bearer ")) {
        bearerToken = value;
      }
      if ((name === "X-CSRF-Token" || name === "x-csrf-token") && value) {
        csrfToken = value;
      }
      return XSHR.apply(this, arguments);
    };
    XMLHttpRequest.prototype.send = function () {
      if (this._bf) {
        const t = this;
        this.addEventListener("load", function () {
          try {
            if ((t.getResponseHeader("content-type") || "").includes("json")) {
              post("API_RESPONSE", { url: t._bf.url, data: JSON.parse(t.responseText) });
            }
          } catch (e) {}
        });
      }
      return XS.apply(this, arguments);
    };
  })();

  // ── Alerts ──
  const err = (msg) => { post("ERROR", { message: msg }); console.error("[BF]", msg); };
  const log = (msg) => { console.log("[BF]", msg); };

  // ── Active API call (uses origFetch with stolen auth) ──
  async function callApi(path) {
    const url = path.startsWith("http") ? path : API_HOST + path;
    const headers = {
      "Accept": "application/json, text/plain, */*",
    };
    if (bearerToken) headers["Authorization"] = bearerToken;
    if (csrfToken) headers["X-CSRF-Token"] = csrfToken;

    const res = await origFetch(url, {
      credentials: "include",
      headers,
    });

    if (res.status === 401) throw new Error("401 - Session expirée, reconnecte-toi");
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
      const url = basePath + sep + "page=" + page + "&per_page=" + PAGE_SIZE + "&_t=" + Date.now();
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
      if (items.length < PAGE_SIZE) break;
      page++;
    }
    return all;
  }

  // ── Main scrape function ──
  async function scrapeFull() {
    post("SCRAPE_PROGRESS", { step: "start", message: "Récupération du profil..." });
    log("scrapeFull started, bearer=" + (bearerToken ? "yes" : "no") + " csrf=" + (csrfToken ? "yes" : "no"));

    // Get user ID
    let uid = null;
    let userData = null;
    try {
      const self = await callApi("/api/v2/users/self");
      uid = self.user?.id;
      userData = self.user || self;
      if (uid) post("USER", {
        id: uid, login: userData.login || userData.username,
        avatar: userData.photo?.url || userData.avatar?.url || null,
      });
      log("User ID: " + uid);
    } catch (e) {
      err("users/self failed: " + e.message);
      post("SCRAPE_PROGRESS", { step: "error", message: "API user: " + e.message });
      // Try to get user from intercepted data
      if (window.__NEXT_DATA__?.props?.pageProps?.currentUser) {
        uid = window.__NEXT_DATA__.props.pageProps.currentUser.id;
        log("Got user from __NEXT_DATA__: " + uid);
      }
      if (!uid) throw new Error("Impossible de récupérer ton profil - reconnecte-toi à Vinted");
    }

    const results = { items: [], orders: [], bookmarks: [], user: userData, brands: [] };

    // Items on sale
    try {
      post("SCRAPE_PROGRESS", { step: "items", message: "Articles en vente..." });
      const items = await fetchAllPages("/api/v2/users/" + uid + "/items/onsale", "items");
      results.items = items.map(i => ({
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
      log("Items: " + results.items.length);
    } catch (e) { err("items failed: " + e.message); post("SCRAPE_PROGRESS", { step: "items", message: "Erreur articles: " + e.message }); }

    // Orders
    try {
      post("SCRAPE_PROGRESS", { step: "orders", message: "Ventes..." });
      const orders = await fetchAllPages("/api/v2/orders", "orders");
      results.orders = orders.map(o => ({
        id: o.id, title: o.item?.title || o.title,
        price: o.total?.amount ?? o.price?.amount ?? o.total ?? o.price ?? 0,
        currency: o.total?.currency_code || o.price?.currency_code || "EUR",
        photo: o.item?.photos?.[0]?.url || o.photo?.url || null,
        status: o.status || o.state,
        buyer: o.buyer?.login || o.buyer?.username,
        url: o.item ? API_HOST + "/items/" + o.item.id : null,
      }));
      log("Orders: " + results.orders.length);
    } catch (e) { err("orders failed: " + e.message); post("SCRAPE_PROGRESS", { step: "orders", message: "Erreur ventes: " + e.message }); }

    // Bookmarks (favorites) - multiple paths
    try {
      post("SCRAPE_PROGRESS", { step: "bookmarks", message: "Favoris..." });
      const favPaths = ["/api/v2/favorites/items", "/api/v2/users/" + uid + "/favorites/items", "/api/v2/favorites"];
      let favs = [];
      for (const fp of favPaths) {
        try {
          favs = await fetchAllPages(fp, "items", ["favorites", "bookmarks", "results"]);
          if (favs.length > 0) { log("Favorites from " + fp + ": " + favs.length); break; }
        } catch (e2) { log("Fav path " + fp + " failed: " + e2.message); }
      }
      results.bookmarks = favs.map(f => ({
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
      log("Bookmarks: " + results.bookmarks.length);
    } catch (e) { err("bookmarks failed: " + e.message); post("SCRAPE_PROGRESS", { step: "bookmarks", message: "Erreur favoris: " + e.message }); }

    // Brands
    try {
      const bm = {};
      for (const item of [...results.items, ...results.bookmarks]) {
        if (item.brand) {
          if (!bm[item.brand]) bm[item.brand] = { name: item.brand, count: 0 };
          bm[item.brand].count++;
        }
      }
      results.brands = Object.values(bm).sort((a, b) => b.count - a.count);
    } catch (e) {}

    const summary = results.items.length + " articles, " + results.orders.length + " ventes, " + results.bookmarks.length + " favoris";
    post("SCRAPE_PROGRESS", { step: "done", message: "✅ " + summary });
    log("Scrape done: " + summary);
    return results;
  }

  // ── Listen for sync commands ──
  window.addEventListener("message", async function (event) {
    if (event.source !== window || !event.data) return;
    if (event.data.type === "BF_DO_SCRAPE") {
      log("BF_DO_SCRAPE received");
      try {
        const result = await scrapeFull();
        post("SCRAPE_RESULT", { ok: true, data: result });
      } catch (err) {
        err("scrapeFull error: " + err.message);
        post("SCRAPE_RESULT", { ok: false, error: err.message });
      }
    }
  });

  log("page-script.js loaded, interception des appels API Vinted (lecture locale uniquement)");

  // ── Vinted bearer/CSRF lus depuis les globals de la page ──
  // IMPORTANT : ce bearer est propre à Vinted et sert UNIQUEMENT aux appels
  // directs à l'API Vinted depuis cette page. Ce n'est PAS une identité :
  // il n'est jamais envoyé à l'Edge Function. L'identité BizFactory est
  // prouvée par le JWT Supabase (`bizfactory_access_token`) dans background.js.
  function tryExtractAuthFromPage() {
    try {
      const nd = window.__NEXT_DATA__;
      if (nd?.props?.pageProps?.currentUser?.auth_token) {
        bearerToken = "Bearer " + nd.props.pageProps.currentUser.auth_token;
        log("Bearer token from __NEXT_DATA__");
      }
    } catch {}
    try {
      const apollo = window.__APOLLO_STATE__;
      if (apollo) {
        const root = apollo["$ROOT_QUERY"] || apollo.ROOT_QUERY || {};
        const userKey = Object.keys(root).find(k => k.includes("currentUser") || k.includes("user"));
        if (userKey && root[userKey]?.auth_token) {
          bearerToken = "Bearer " + root[userKey].auth_token;
          log("Bearer token from __APOLLO_STATE__");
        }
      }
    } catch {}
  }
  setTimeout(tryExtractAuthFromPage, 2000);
  setTimeout(tryExtractAuthFromPage, 5000);
})();
