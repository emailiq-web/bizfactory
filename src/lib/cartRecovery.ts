interface CartItem {
  productId: string;
  productName: string;
  price: number;
  quantity: number;
  addedAt: string;
}

interface CartSession {
  id: string;
  items: CartItem[];
  email: string;
  customerName: string;
  storeId: string;
  total: number;
  createdAt: string;
  lastActivity: string;
  remindersSent: number;
  recovered: boolean;
}

const STORAGE_KEY = "bf_cart_sessions";
const REMINDER_INTERVALS = [
  { delay: 60 * 60 * 1000, label: "1h" },        // 1 hour
  { delay: 24 * 60 * 60 * 1000, label: "24h" },   // 24 hours
  { delay: 72 * 60 * 60 * 1000, label: "72h" },   // 72 hours
];

function getSessions(): CartSession[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch { return []; }
}

function saveSessions(sessions: CartSession[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
}

export const cartRecovery = {
  createSession(storeId: string, customerEmail: string, customerName: string) {
    const session: CartSession = {
      id: `cart_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      items: [],
      email: customerEmail,
      customerName,
      storeId,
      total: 0,
      createdAt: new Date().toISOString(),
      lastActivity: new Date().toISOString(),
      remindersSent: 0,
      recovered: false,
    };
    const sessions = getSessions();
    sessions.push(session);
    saveSessions(sessions);
    return session;
  },

  addItem(sessionId: string, item: Omit<CartItem, "addedAt">) {
    const sessions = getSessions();
    const session = sessions.find((s) => s.id === sessionId);
    if (!session) return;

    const existing = session.items.find((i) => i.productId === item.productId);
    if (existing) {
      existing.quantity += item.quantity;
    } else {
      session.items.push({ ...item, addedAt: new Date().toISOString() });
    }

    session.total = session.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    session.lastActivity = new Date().toISOString();
    saveSessions(sessions);
  },

  abandon(sessionId: string) {
    const sessions = getSessions();
    const session = sessions.find((s) => s.id === sessionId);
    if (!session) return;

    scheduleReminders(session);
  },

  recover(sessionId: string) {
    const sessions = getSessions();
    const session = sessions.find((s) => s.id === sessionId);
    if (!session) return;
    session.recovered = true;
    saveSessions(sessions);
  },

  getActiveSessions(): CartSession[] {
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
    return getSessions().filter(
      (s) => !s.recovered && new Date(s.lastActivity).getTime() > oneDayAgo
    );
  },

  getPendingReminders(): CartSession[] {
    return getSessions().filter((s) => {
      if (s.recovered) return false;
      const elapsed = Date.now() - new Date(s.lastActivity).getTime();
      const interval = REMINDER_INTERVALS[s.remindersSent];
      return interval && elapsed >= interval.delay;
    });
  },

  getStats() {
    const sessions = getSessions();
    const total = sessions.length;
    const recovered = sessions.filter((s) => s.recovered).length;
    const rate = total > 0 ? ((recovered / total) * 100).toFixed(1) : "0";
    const potentialRevenue = sessions.reduce((sum, s) => sum + (s.recovered ? 0 : s.total), 0);
    return { total, recovered, rate: `${rate}%`, potentialRevenue };
  },
};

function scheduleReminders(session: CartSession) {
  // Les rappels restent locaux (compteurs) : aucun e-mail n'est envoyé depuis
  // le navigateur. Un envoi réel doit passer par une Edge Function avec un
  // destinataire issu d'une source serveur vérifiée.
  REMINDER_INTERVALS.forEach((interval, index) => {
    setTimeout(() => {
      const sessions = getSessions();
      const current = sessions.find((s) => s.id === session.id);
      if (!current || current.recovered) return;

      current.remindersSent = index + 1;
      saveSessions(sessions);
    }, interval.delay);
  });
}
