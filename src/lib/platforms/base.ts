import type { PlatformListing, PlatformOrder, PlatformUserConnection, PlatformAnalytics } from "./types";

export interface IPlatformService {
  readonly platformId: string;

  connect(config: Record<string, string>): Promise<{ success: boolean; data?: Partial<PlatformUserConnection>; error?: string }>;
  disconnect(connection: PlatformUserConnection): Promise<boolean>;
  refreshToken(connection: PlatformUserConnection): Promise<PlatformUserConnection>;

  syncListings(connection: PlatformUserConnection): Promise<PlatformListing[]>;
  syncOrders(connection: PlatformUserConnection, since?: string): Promise<PlatformOrder[]>;

  getAnalytics(connection: PlatformUserConnection): Promise<PlatformAnalytics>;
  validateCredentials(config: Record<string, string>): Promise<boolean>;
}

export abstract class BasePlatformService implements IPlatformService {
  abstract readonly platformId: string;

  abstract connect(config: Record<string, string>): Promise<{ success: boolean; data?: Partial<PlatformUserConnection>; error?: string }>;
  abstract disconnect(connection: PlatformUserConnection): Promise<boolean>;
  abstract refreshToken(connection: PlatformUserConnection): Promise<PlatformUserConnection>;
  abstract syncListings(connection: PlatformUserConnection): Promise<PlatformListing[]>;
  abstract syncOrders(connection: PlatformUserConnection, since?: string): Promise<PlatformOrder[]>;
  abstract getAnalytics(connection: PlatformUserConnection): Promise<PlatformAnalytics>;
  abstract validateCredentials(config: Record<string, string>): Promise<boolean>;
}
