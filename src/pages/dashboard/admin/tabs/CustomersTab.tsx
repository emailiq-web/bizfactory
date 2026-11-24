import { useEffect, useMemo, useState } from "react";
import { m } from "framer-motion";
import { ArrowUpRight, CircleCheck, Clock3, CreditCard, KeyRound, Search, Store, UsersRound } from "lucide-react";
import { GlassCard } from "../../../../components/GlassCard";
import { cn } from "../../../../lib/utils";
import { isPaidOrder, sumPaidOrders } from "../../../../lib/paidSales";
import { buildCustomerJourney, formatAdminEuro, type JourneyStep } from "../../../../lib/adminInsights";
import { useAdmin } from "../AdminContext";

const STEP_ICONS: Record<string, typeof CircleCheck> = {
  signup: UsersRound,
  license: KeyRound,
  store: Store,
  sale: CreditCard,
};

export default function CustomersTab({ onNavigate }: { onNavigate?: (tab: any) => void }) {
  const { users, allOrders, licenses, tickets, redemptions, stores, focusedCustomerId, setFocusedCustomerId } = useAdmin();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(focusedCustomerId);

  useEffect(() => {
    if (focusedCustomerId) setSelectedId(focusedCustomerId);
  }, [focusedCustomerId]);

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return users.filter((u) => u.role !== "admin" && (!query || `${u.name} ${u.email}`.toLocaleLowerCase().includes(query)));
  }, [users, search]);

  const selected = users.find((u) => u.id === selectedId) ?? filtered[0] ?? null;
  const journey = useMemo(
    () => selected
      ? buildCustomerJourney({ user: selected, orders: allOrders, purchases: redemptions, licenses, tickets, stores })
      : [],
    [selected, allOrders, redemptions, licenses, tickets, stores],
  );

  const ownStores = selected ? stores.filter((s: any) => s.user_id === selected.id) : [];
  const storeIds = new Set(ownStores.map((s: any) => s.id));
  const relatedOrders = selected
    ? allOrders.filter((o: any) => o.customer_email === selected.email || (o.store_id && storeIds.has(o.store_id)))
    : [];
  const paidOrders = relatedOrders.filter(isPaidOrder);
  const relatedTickets = selected ? tickets.filter((t) => t.customer_email === selected.email) : [];
  const relatedLicenses = selected
    ? licenses.filter((l) => l.activated_by === selected.id || l.key === selected.license_key)
    : [];

  const openCustomer = (id: string) => {
    setSelectedId(id);
    setFocusedCustomerId(id);
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="admin-intro">
        <div>
          <span>FICHE CLIENT</span>
          <h2>Vue 360° et parcours</h2>
          <p>Le parcours est déduit des dates, commandes et licences déjà enregistrées, sans instrumentation supplémentaire.</p>
        </div>
        <div className="admin-intro-icon"><UsersRound size={24} /></div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
        <GlassCard className="p-4">
          <label className="flex items-center gap-2 rounded-xl border border-[#e7e0f9] bg-white/70 px-3 py-2">
            <Search className="h-4 w-4 text-foreground/40" />
            <span className="sr-only">Rechercher un client</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nom ou e-mail..." className="w-full bg-transparent text-sm outline-none" />
          </label>
          <div className="mt-3 max-h-[520px] space-y-1 overflow-y-auto">
            {filtered.map((customer) => (
              <button
                key={customer.id}
                type="button"
                onClick={() => openCustomer(customer.id)}
                className={cn("flex w-full items-center justify-between gap-2 rounded-xl p-3 text-left transition-colors hover:bg-white", selected?.id === customer.id && "bg-white shadow-sm")}
              >
                <span className="min-w-0">
                  <strong className="block truncate text-sm text-foreground">{customer.name || customer.email}</strong>
                  <small className="block truncate text-[11px] text-foreground/55">{customer.email}</small>
                </span>
                <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10px]", customer.license_active ? "bg-emerald-500/10 text-emerald-600" : "bg-amber-500/10 text-amber-600")}>
                  {customer.license_active ? "Licence active" : "Sans licence"}
                </span>
              </button>
            ))}
            {filtered.length === 0 && <p className="py-8 text-center text-xs text-foreground/50">Aucun compte trouvé.</p>}
          </div>
        </GlassCard>

        {selected ? (
          <div className="space-y-5">
            <GlassCard className="p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold tracking-[.15em] text-purple-500">CLIENT SÉLECTIONNÉ</p>
                  <h3 className="font-grotesk mt-1 text-xl font-semibold">{selected.name || selected.email}</h3>
                  <p className="text-sm text-foreground/60">{selected.email}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => onNavigate?.("payments")} className="rounded-lg border border-[#e7e0f9] px-3 py-1.5 text-xs hover:bg-white">Voir les paiements</button>
                  <button type="button" onClick={() => onNavigate?.("tickets")} className="rounded-lg border border-[#e7e0f9] px-3 py-1.5 text-xs hover:bg-white">Voir le support</button>
                </div>
              </div>
              <div className="admin-stat-grid mt-5">
                {[
                  { label: "Licence", value: selected.license_active ? "Active" : "Inactive", hint: relatedLicenses.length ? `${relatedLicenses.length} clé(s) liée(s)` : "Aucune clé liée" },
                  { label: "Commandes", value: relatedOrders.length, hint: `${paidOrders.length} payée(s)` },
                  { label: "Encaissé", value: formatAdminEuro(sumPaidOrders(paidOrders)), hint: "Hors simulations et remboursements" },
                  { label: "Boutiques", value: ownStores.length, hint: `${relatedTickets.length} ticket(s) de support` },
                ].map(({ label, value, hint }) => (
                  <div className="admin-stat" key={label}>
                    <div className="admin-stat-top"><span>{label}</span></div>
                    <strong className="text-lg">{value}</strong>
                    <small>{hint}</small>
                  </div>
                ))}
              </div>
            </GlassCard>

            <GlassCard className="p-6">
              <div className="mb-5 flex items-center gap-3">
                <ArrowUpRight className="h-5 w-5 text-purple-500" />
                <h3 className="font-grotesk font-semibold">Parcours du client</h3>
              </div>
              <ol className="relative space-y-4 pl-2">
                {journey.map((step: JourneyStep) => {
                  const Icon = STEP_ICONS[step.key] ?? CircleCheck;
                  return (
                    <li key={step.key} className="flex gap-4">
                      <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl", step.state === "done" ? "bg-emerald-500/10 text-emerald-600" : step.state === "pending" ? "bg-amber-500/10 text-amber-600" : "bg-purple-500/10 text-purple-600")}>
                        {step.state === "pending" ? <Clock3 size={17} /> : <Icon size={17} />}
                      </span>
                      <div className="min-w-0 pb-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="text-sm text-foreground">{step.label}</strong>
                          {step.date && <small className="text-[11px] text-foreground/50">{new Date(step.date).toLocaleDateString("fr-FR")}</small>}
                        </div>
                        <p className="text-xs text-foreground/65">{step.detail}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </GlassCard>
          </div>
        ) : (
          <GlassCard className="p-10 text-center text-sm text-foreground/60">Sélectionnez un client pour afficher sa fiche.</GlassCard>
        )}
      </div>
    </m.div>
  );
}
