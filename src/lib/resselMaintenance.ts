import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";

export function useResselMaintenance(userId?: string | null) {
  return useQuery({
    queryKey: ["ressel", userId, "maintenance"],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase.from("ressel_admin_settings")
        .select("maintenance_enabled").eq("id", 1).single();
      if (error) throw error;
      if (typeof data?.maintenance_enabled !== "boolean") throw new Error("Configuration Ressel introuvable");
      return data.maintenance_enabled as boolean;
    },
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
}
