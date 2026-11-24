import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";

export function generateId(prefix = "tg"): string {
  return `${prefix}_${randomUUID()}`;
}

export async function ensureDir(dir: string): Promise<void> {
  await mkdir(dir, { recursive: true });
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
