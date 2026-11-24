import { api } from "../api/client";
import { sb } from "./helpers";
import { mockReferrals } from "./mock-data";
import type { Referral } from "../types";

export const referral = {
  async list(): Promise<Referral[]> {
    if (sb()) {
      return api.get<Referral[]>("/referrals");
    }
    return mockReferrals;
  },
};
