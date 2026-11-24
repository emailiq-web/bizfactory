import "@testing-library/jest-dom";

// Force mock mode for tests
process.env.VITE_MOCK_MODE = "true";

// Mock localStorage
const storage = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  value: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
    clear: () => storage.clear(),
    get length() { return storage.size; },
    key: (i: number) => [...storage.keys()][i] ?? null,
  },
  configurable: true,
});
