type EventCallback = (...args: any[]) => void;

class EventBus {
  private listeners: Record<string, EventCallback[]> = {};
  private history: { event: string; data: any; timestamp: number }[] = [];

  on(event: string, cb: EventCallback) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(cb);
    return () => this.off(event, cb);
  }

  off(event: string, cb: EventCallback) {
    if (!this.listeners[event]) return;
    this.listeners[event] = this.listeners[event].filter(l => l !== cb);
  }

  emit(event: string, data?: any) {
    const entry = { event, data, timestamp: Date.now() };
    this.history.unshift(entry);
    if (this.history.length > 200) this.history.length = 200;
    localStorage.setItem("bf_event_history", JSON.stringify(this.history.slice(0, 50)));
    this.listeners[event]?.forEach(cb => cb(data));
    this.listeners["*"]?.forEach(cb => cb(event, data));
  }

  getHistory(limit = 50) { return this.history.slice(0, limit); }

  loadHistory() {
    try {
      const stored = localStorage.getItem("bf_event_history");
      if (stored) this.history = JSON.parse(stored);
    } catch {
      // Historique local corrompu ou indisponible : on repart avec un historique vide.
    }
  }
}

export const eventBus = new EventBus();
eventBus.loadHistory();
