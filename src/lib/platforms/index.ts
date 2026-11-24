import type { PlatformUserConnection } from "./types";
import { PLATFORM_CONFIGS } from "./types";
import { VintedService } from "./vinted";
import { EbayService } from "./ebay";
import { AmazonService } from "./amazon";
import { LeboncoinService } from "./leboncoin";
import type { IPlatformService } from "./base";

const services: Record<string, IPlatformService> = {
  vinted: new VintedService(),
  ebay: new EbayService(),
  amazon: new AmazonService(),
  leboncoin: new LeboncoinService(),
};

export function getPlatformService(platformId: string): IPlatformService | undefined {
  return services[platformId];
}

export function getAllServices(): IPlatformService[] {
  return Object.values(services);
}

export async function syncAllPlatforms(connections: PlatformUserConnection[]): Promise<Record<string, { success: boolean; error?: string }>> {
  const results: Record<string, { success: boolean; error?: string }> = {};
  for (const conn of connections) {
    const service = getPlatformService(conn.platformId);
    if (!service) { results[conn.platformId] = { success: false, error: "Service not found" }; continue; }
    try {
      await service.syncListings(conn);
      await service.syncOrders(conn);
      results[conn.platformId] = { success: true };
    } catch (e) {
      results[conn.platformId] = { success: false, error: String(e) };
    }
  }
  return results;
}

export { PLATFORM_CONFIGS };
export type { PlatformUserConnection };
