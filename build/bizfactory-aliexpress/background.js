const DEFAULTS = {
  api_url: "http://localhost:3001/api/aliexpress/import",
};

async function getConfig() {
  const s = await chrome.storage.local.get(Object.keys(DEFAULTS));
  for (const [k, v] of Object.entries(DEFAULTS)) {
    if (s[k] === undefined) s[k] = v;
  }
  return s;
}

async function getAuthToken() {
  const s = await chrome.storage.local.get("auth_token");
  return s.auth_token || "";
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set(DEFAULTS);
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "ALIEXPRESS_IMPORT") {
    handleImport(msg.data).then(sendResponse).catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }
  if (msg.type === "GET_STATUS") {
    chrome.storage.local.get(["last_import", "total_imported", "api_url"]).then((s) => sendResponse(s));
    return true;
  }
  if (msg.type === "UPDATE_CONFIG") {
    chrome.storage.local.set(msg.config).then(() => sendResponse({ ok: true }));
    return true;
  }
});

async function handleImport(data) {
  if (!data) return { ok: false, error: "Aucune donn\u00e9e" };

  const config = await getConfig();
  const token = await getAuthToken();
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  if (!config.api_url) {
    return { ok: false, error: "URL API non configur\u00e9e" };
  }

  let lastError = "";
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(config.api_url, {
        method: "POST",
        headers,
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`HTTP ${res.status}: ${text.slice(0, 200)}`);
      }

      const result = await res.json();

      const prev = await chrome.storage.local.get("total_imported");
      await chrome.storage.local.set({
        last_import: new Date().toISOString(),
        total_imported: (prev.total_imported || 0) + 1,
      });

      return { ok: true, product: result };
    } catch (e) {
      lastError = e.message;
      if (attempt < 3) {
        await new Promise((r) => setTimeout(r, 1000 * attempt));
      }
    }
  }

  throw new Error(lastError || "Import \u00e9chou\u00e9 apr\u00e8s 3 tentatives");
}
