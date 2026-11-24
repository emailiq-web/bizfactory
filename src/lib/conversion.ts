import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";
import type { ConversionOffer } from "../../supabase/functions/_shared/conversion";
export { priceLine, shippingFee } from "../../supabase/functions/_shared/conversion";
export type { ConversionOffer, OfferKind } from "../../supabase/functions/_shared/conversion";

export function useConversionOffers(storeId?: string, ownerId?: string) {
  return useQuery({
    queryKey: ["conversion-offers", storeId, ownerId || "public"],
    enabled: Boolean(storeId),
    queryFn: async () => {
      let query = supabase.from("conversion_offers").select("*").eq("store_id", storeId!);
      if (!ownerId) query = query.eq("published", true);
      const { data, error } = await query.order("created_at").order("id");
      if (error) throw error;
      return data as ConversionOffer[];
    },
  });
}
