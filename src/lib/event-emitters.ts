import { eventBus } from "./event-bus";

export function emitOrderEvent(status: string, order: any) {
  eventBus.emit(`order.${status}`, { details: `Commande ${order.id} — ${order.customer_email}`, ...order });
}

export function emitUserEvent(action: string, user: any) {
  eventBus.emit(`user.${action}`, { details: `${action === "registered" ? "Nouvel inscrit" : "Connexion"} : ${user.email}` });
}

export function emitLicenseEvent(action: string, lic: any) {
  eventBus.emit(`license.${action}`, { details: `Licence ${action === "activated" ? "activée" : "révoquée"} : ${lic.key}` });
}
