document.addEventListener("DOMContentLoaded", async () => {
  const scrapeBtn = document.getElementById("scrapeBtn");
  const openBtn = document.getElementById("openBtn");
  const settingsToggle = document.getElementById("settingsToggle");
  const settingsPanel = document.getElementById("settingsPanel");
  const statusText = document.getElementById("statusText");
  const lastImportEl = document.getElementById("lastImport");
  const totalImportedEl = document.getElementById("totalImported");
  const pageDetectedEl = document.getElementById("pageDetected");
  const tokenInput = document.getElementById("tokenInput");
  const saveTokenBtn = document.getElementById("saveTokenBtn");
  const apiUrlInput = document.getElementById("apiUrlInput");
  const saveApiUrlBtn = document.getElementById("saveApiUrlBtn");

  // ── Token ──
  tokenInput.addEventListener("input", () => {
    saveTokenBtn.style.display = tokenInput.value ? "block" : "none";
  });
  saveTokenBtn.addEventListener("click", async () => {
    const token = tokenInput.value.trim();
    if (!token) return;
    await chrome.storage.local.set({ auth_token: token });
    showStatus("Token enregistr\u00e9 !", "success");
    saveTokenBtn.style.display = "none";
  });

  const saved = await chrome.storage.local.get("auth_token");
  if (saved.auth_token) {
    tokenInput.value = saved.auth_token;
    tokenInput.placeholder = "Token enregistr\u00e9 \u2713";
  }

  // ── API URL ──
  apiUrlInput.addEventListener("input", () => {
    saveApiUrlBtn.style.display = apiUrlInput.value ? "block" : "none";
  });
  saveApiUrlBtn.addEventListener("click", async () => {
    const url = apiUrlInput.value.trim();
    if (!url) return;
    await chrome.storage.local.set({ api_url: url });
    await chrome.runtime.sendMessage({ type: "UPDATE_CONFIG", config: { api_url: url } });
    showStatus("URL API enregistr\u00e9e !", "success");
    saveApiUrlBtn.style.display = "none";
  });

  const config = await chrome.storage.local.get("api_url");
  if (config.api_url) {
    apiUrlInput.value = config.api_url;
    apiUrlInput.placeholder = "URL enregistr\u00e9e \u2713";
  }

  // ── Settings toggle ──
  settingsToggle.addEventListener("click", () => {
    const isOpen = settingsPanel.style.display !== "none";
    settingsPanel.style.display = isOpen ? "none" : "block";
    settingsToggle.textContent = isOpen ? "\u2699\uFE0F R\u00e9glages" : "\u2699\uFE0F Masquer";
  });

  // ── Load state ──
  async function loadState() {
    const s = await chrome.storage.local.get(["last_import", "total_imported"]);
    if (s.last_import) lastImportEl.textContent = new Date(s.last_import).toLocaleString("fr-FR");
    if (s.total_imported) totalImportedEl.textContent = s.total_imported;
  }
  await loadState();
  chrome.storage.onChanged.addListener(() => loadState());

  // ── Detect if on product page ──
  async function checkPage() {
    try {
      const tabs = await chrome.tabs.query({
        url: ["https://www.aliexpress.com/*", "https://fr.aliexpress.com/*"],
      });
      if (tabs.length === 0) {
        pageDetectedEl.textContent = "Aucun onglet";
        pageDetectedEl.className = "value error";
        return false;
      }
      const activeTab = tabs.find((t) => t.active) || tabs[0];
      const isProduct = activeTab.url?.includes("/item/") || activeTab.url?.includes("/product/");
      pageDetectedEl.textContent = isProduct ? "Oui - Produit" : "Navigation";
      pageDetectedEl.className = isProduct ? "value success" : "value warning";
      return true;
    } catch {
      pageDetectedEl.textContent = "Inconnu";
      pageDetectedEl.className = "value error";
      return false;
    }
  }
  await checkPage();

  // ── Scrape ──
  scrapeBtn.addEventListener("click", async () => {
    scrapeBtn.disabled = true;
    scrapeBtn.textContent = "\u23F3 Scraping...";
    showStatus("Analyse de la page...", "");

    try {
      const tabs = await chrome.tabs.query({
        url: ["https://www.aliexpress.com/*", "https://fr.aliexpress.com/*"],
      });
      if (tabs.length === 0) {
        showStatus("Ouvre AliExpress d'abord", "error");
        scrapeBtn.disabled = false;
        scrapeBtn.textContent = "\uD83D\uDCE6 Scraper cette page";
        return;
      }

      const results = await Promise.allSettled(
        tabs.map((tab) =>
          chrome.tabs.sendMessage(tab.id, { type: "TRIGGER_SCRAPE" }).catch(() => null)
        )
      );

      const res = results.find((r) => r.status === "fulfilled" && r.value)?.value;
      if (res?.ok) {
        const title = res.product?.title?.slice(0, 50) || "OK";
        showStatus(`Produit import\u00e9 : ${title}`, "success");
      } else {
        showStatus(res?.error || "Aucun produit d\u00e9tect\u00e9", "error");
      }

      await loadState();
      await checkPage();
    } catch (err) {
      showStatus(`Erreur: ${err.message}`, "error");
    }

    scrapeBtn.disabled = false;
    scrapeBtn.textContent = "\uD83D\uDCE6 Scraper cette page";
  });

  openBtn.addEventListener("click", () => {
    chrome.tabs.create({ url: "https://fr.aliexpress.com/" });
  });

  function showStatus(msg, type) {
    statusText.textContent = msg;
    statusText.className = "info-text" + (type ? ` ${type}` : "");
  }
});
