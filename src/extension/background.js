const DEFAULTS = {
  edge_function_url: "https://cxjjvedlfalkrtmghiqr.supabase.co/functions/v1/ressel-vinted-sync",
  auto_sync: true,
  sync_interval: 30,
};

async function getConfig() {
  const s = await chrome.storage.local.get(Object.keys(DEFAULTS));
  for (const [k, v] of Object.entries(DEFAULTS)) {
    if (s[k] === undefined) s[k] = v;
  }
  return s;
}

async function syncToEdgeFunction(data) {
  const config = await getConfig();
  // The Edge Function validates a Supabase session JWT and derives `user_id`
  // from it. The Vinted `auth_token` is NOT an identity — never use it here.
  const token = await chrome.storage.local.get("bizfactory_access_token").then(s => s.bizfactory_access_token || "");
  if (!token) throw new Error("Token BizFactory manquant. Récupérez-le depuis Profil → Token d'extension (ou collez-le dans les réglages).");
  if (!config.edge_function_url) throw new Error("URL Edge Function non configurée.");
  // Defensive: never forward Vinted/auth fields in the sync payload.
  const payload = { ...data };
  delete payload.auth_token;
  delete payload.access_token;
  delete payload.vinted_token;
  delete payload.bizfactory_access_token;
  const res = await fetch(config.edge_function_url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Sync error ${res.status}: ${await res.text()}`);
  return res.json();
}

async function setupAutoSync() {
  const config = await getConfig();
  await chrome.alarms.clear("vinted-auto-sync");
  if (config.auto_sync !== false) {
    await chrome.alarms.create("vinted-auto-sync", { periodInMinutes: Math.max(1, config.sync_interval || 30) });
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  await chrome.storage.local.set(DEFAULTS);
  await setupAutoSync();
});

chrome.runtime.onStartup.addListener(setupAutoSync);

chrome.storage.onChanged.addListener((changes) => {
  if (changes.auto_sync || changes.sync_interval) setupAutoSync();
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== "vinted-auto-sync") return;
  const config = await getConfig();
  if (config.auto_sync === false) return;
  const tabs = await chrome.tabs.query({ url: ["https://www.vinted.com/*", "https://www.vinted.fr/*"] });
  for (const tab of tabs) {
    try { await chrome.tabs.sendMessage(tab.id, { type: "TRIGGER_SYNC", opts: {} }).catch(() => {}); } catch {}
  }
});

async function doFullSync(sendResponse) {
  try {
    const stored = await chrome.storage.local.get([
      "items_data", "orders_data", "bookmarks_data",
      "items_count", "orders_count", "bookmarks_count",
    ]);
    const items = stored.items_data || [];
    const orders = stored.orders_data || [];
    const bookmarks = stored.bookmarks_data || [];
    if (items.length === 0 && orders.length === 0 && bookmarks.length === 0) {
      sendResponse({
        ok: false, error: "Aucune donnée. Clique Sync depuis une page Vinted.",
        guide: true,
      });
      return;
    }
    const payload = { items, orders, bookmarks };
    const result = await syncToEdgeFunction(payload);
    const total = items.length + orders.length + bookmarks.length;
    await chrome.storage.local.set({
      last_sync: new Date().toISOString(),
      total_synced: total,
      items_count: items.length,
      orders_count: orders.length,
      bookmarks_count: bookmarks.length,
      last_result: result,
    });
    if (result?.deals > 0) {
      chrome.action.setBadgeText({ text: String(result.deals) });
      chrome.action.setBadgeBackgroundColor({ color: "#10b981" });
    } else {
      chrome.action.setBadgeText({ text: "" });
    }
    sendResponse({ ok: true, total, result, details: { items: items.length, orders: orders.length, bookmarks: bookmarks.length } });
  } catch (err) {
    sendResponse({ ok: false, error: err.message });
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "PING") { sendResponse({ ok: true }); return false; }
  if (msg.type === "DO_FULL_SYNC") { doFullSync(sendResponse); return true; }
  if (msg.type === "GET_STATUS") {
    chrome.storage.local.get(["last_sync", "total_synced", "items_count", "orders_count", "bookmarks_count", "brands_count", "vinted_user", "sync_interval", "edge_function_url", "auto_sync"]).then(sendResponse);
    return true;
  }
  if (msg.type === "UPDATE_CONFIG") {
    chrome.storage.local.set(msg.config).then(() => sendResponse({ ok: true }));
    return true;
  }
});
