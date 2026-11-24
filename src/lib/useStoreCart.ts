import { useMemo, useSyncExternalStore } from "react";

function quantities(raw: string): Record<string, number> {
  try {
    const rows = JSON.parse(raw);
    if (!Array.isArray(rows)) return {};
    return Object.fromEntries(rows.filter(row => row && typeof row.productId === "string" && Number.isInteger(row.quantity) && row.quantity > 0)
      .map(row => [row.productId, row.quantity]));
  } catch { return {}; }
}

function subscribe(onChange: () => void) {
  window.addEventListener("bizfactory-cart", onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener("bizfactory-cart", onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useStoreCart(store?: string) {
  const key = "checkout_cart_" + store;
  const snapshot = () => store ? sessionStorage.getItem(key) || "[]" : "[]";
  const raw = useSyncExternalStore(subscribe, snapshot, () => "[]");
  const cart = useMemo(() => quantities(raw), [raw]);
  function update(fn: (previous: Record<string, number>) => Record<string, number>) {
    if (!store) return;
    const next = fn(quantities(snapshot()));
    sessionStorage.setItem(key, JSON.stringify(Object.entries(next).map(([productId, quantity]) => ({ productId, quantity }))));
    window.dispatchEvent(new Event("bizfactory-cart"));
  }
  function remove(id: string) {
    update(old => { const next = { ...old }; delete next[id]; return next; });
  }
  return { cart, update, remove };
}
