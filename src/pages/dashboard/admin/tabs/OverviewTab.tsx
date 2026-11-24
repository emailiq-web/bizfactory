import { useAdmin } from "../AdminContext";
import { m } from "framer-motion";
import { Users, Store, ShoppingCart, Euro, Key, Download, FileText, Table, ArrowUpRight, LifeBuoy, Activity } from "lucide-react";
import { GlassCard } from "../../../../components/GlassCard";
import { Button } from "../../../../components/ui/button";
import { supabase } from "../../../../lib/supabase";
import { exportCSV } from "../shared";
import { exportXLSX, generateInvoicePDF } from "../../../../lib/export";
import LiveFeed from "../../../../components/LiveFeed";
import { sumPaidOrders } from "../../../../lib/paidSales";

type OverviewDestination = "users" | "stores" | "orders" | "licenses" | "tickets" | "health" | "actions" | "customers" | "payments" | "bizia";

export default function OverviewTab({ onNavigate }: { onNavigate?: (tab: OverviewDestination) => void }) {
  const { stats, t, users, allOrders, licenses, tickets, dataState } = useAdmin();
  const unavailable = (source: string) => dataState?.loading || dataState?.failures.includes(source);
  const display = (source: string, value: string | number) => unavailable(source) ? "—" : value;
  const euroRevenue = sumPaidOrders(allOrders.filter((order) => String(order.order_currency || "").toUpperCase() === "EUR"));
  const months = Array.from({ length: 6 }, (_, index) => {
    const now = new Date();
    const month = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
    return { label: new Intl.DateTimeFormat("fr-FR", { month: "short" }).format(month), count: allOrders.filter((order) => { const date = new Date(order.created_at); return date.getFullYear() === month.getFullYear() && date.getMonth() === month.getMonth(); }).length };
  });
  const maxCount = Math.max(1, ...months.map((month) => month.count));
  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="admin-intro"><div><span>VOTRE CENTRE DE COMMANDE</span><h2>Tout BizFactory, au même endroit.</h2><p>Vos données, vos priorités et vos outils réunis dans un seul espace.</p><button type="button" className="admin-intro-action" onClick={() => onNavigate?.("actions")}>Voir les actions à traiter <ArrowUpRight size={15} /></button></div><div className="admin-intro-icon"><Activity size={24} /></div></div>
      {dataState?.failures.length ? <div className="admin-data-warning" role="status">Certaines données n’ont pas pu être chargées. Les indicateurs concernés sont affichés avec un tiret.</div> : null}
      <div className="admin-stat-grid">
        {[
          { icon: Users, label: t("admin.total_users"), value: display("users", stats.totalUsers), hint: "Comptes enregistrés", key: "users" as const },
          { icon: Store, label: t("admin.total_stores"), value: display("stores", stats.totalStores), hint: "Boutiques créées", key: "stores" as const },
          { icon: ShoppingCart, label: t("admin.total_orders"), value: display("orders", stats.totalOrders), hint: "Toutes les commandes", key: "orders" as const },
          { icon: Euro, label: "Ventes en euros", value: display("orders", new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(euroRevenue)), hint: "Commandes payées en EUR, hors test", key: "payments" as const },
          { icon: Key, label: t("admin.total_licenses"), value: display("licenses", stats.totalLicenseKeys), hint: "Clés de licence", key: "licenses" as const },
        ].map(({ icon: Icon, label, value, hint, key }) => <button type="button" onClick={() => onNavigate?.(key)} key={key} className="admin-stat admin-stat-button"><div className="admin-stat-top"><span>{label}</span><span className="admin-stat-icon"><Icon size={19} /></span></div><strong>{value}</strong><small>{hint}</small></button>)}
      </div>

      <div className="admin-overview-grid">
        <section className="admin-insight-panel">
          <div className="admin-insight-heading"><div><span>VOTRE ACTIVITÉ</span><h2>Commandes au fil du temps</h2><p>Nombre de commandes créées sur les six derniers mois.</p></div><button type="button" onClick={() => onNavigate?.("orders")}>Voir les commandes <ArrowUpRight size={15} /></button></div>
          {unavailable("orders") ? <p className="admin-chart-empty">{dataState?.loading ? "Chargement des commandes…" : "Données des commandes indisponibles."}</p> : <div className="admin-chart" aria-label="Nombre de commandes par mois">{months.map((month, index) => <div className="admin-chart-column" key={index} aria-label={`${month.label} : ${month.count} commandes`}><span>{month.count}</span><div className="admin-chart-track"><div className="admin-chart-bar" style={{ height: `${month.count ? Math.max(4, month.count / maxCount * 100) : 0}%` }} /></div><small>{month.label}</small></div>)}</div>}
        </section>
        <section className="admin-insight-panel admin-focus-panel"><div className="admin-insight-heading"><div><span>À SURVEILLER</span><h2>Votre activité en bref</h2><p>Un accès direct aux points clés.</p></div></div>
          <button type="button" onClick={() => onNavigate?.("tickets")}><span><LifeBuoy size={18} /> Demandes ouvertes</span><strong>{display("tickets", tickets.filter((ticket) => ticket.status !== "closed").length)}</strong><ArrowUpRight size={15} /></button>
          <button type="button" onClick={() => onNavigate?.("licenses")}><span><Key size={18} /> Licences actives</span><strong>{display("licenses", licenses.filter((license) => license.status === "active").length)}</strong><ArrowUpRight size={15} /></button>
          <button type="button" onClick={() => onNavigate?.("orders")}><span><ShoppingCart size={18} /> Commandes enregistrées</span><strong>{display("orders", allOrders.length)}</strong><ArrowUpRight size={15} /></button>
        </section>
      </div>

      <section className="admin-shortcuts" aria-label="Accès rapides">
        <div className="admin-section-heading"><div><span>VOTRE ESPACE DE TRAVAIL</span><h2>Accès rapides</h2><p>Retrouvez vos outils de gestion en un clic.</p></div></div>
        <div className="admin-shortcut-grid">
          {[
            { key: "users" as const, icon: Users, title: "Utilisateurs", description: "Consulter les comptes" },
            { key: "orders" as const, icon: ShoppingCart, title: "Commandes", description: "Suivre les commandes" },
            { key: "tickets" as const, icon: LifeBuoy, title: "Support", description: "Ouvrir les demandes" },
            { key: "health" as const, icon: Activity, title: "Santé", description: "Contrôler la base de données" },
            { key: "customers" as const, icon: Users, title: "Clients 360°", description: "Retrouver une fiche client" },
            { key: "payments" as const, icon: Euro, title: "Paiements", description: "Consulter les paiements" },
            { key: "licenses" as const, icon: Key, title: "Licences", description: "Gérer les accès" },
            { key: "bizia" as const, icon: Activity, title: "Bizia", description: "Ouvrir l’assistant" },
          ].map(({ key, icon: Icon, title, description }) => <button key={key} type="button" className="admin-shortcut" onClick={() => onNavigate?.(key)}><span className="admin-shortcut-icon"><Icon size={19} /></span><span className="admin-shortcut-copy"><strong>{title}</strong><small>{description}</small></span><ArrowUpRight className="admin-shortcut-arrow" size={16} /></button>)}
        </div>
      </section>

      <div className="grid lg:grid-cols-2 gap-6">
        <GlassCard className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <Download className="w-5 h-5 text-purple-400" />
            <h2 className="font-grotesk font-semibold">Export</h2>
          </div>
          <div className="space-y-3">
            <div>
              <p className="text-[11px] text-foreground/60 mb-2 font-medium uppercase tracking-wider">CSV</p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => exportCSV("utilisateurs", users, ["id","email","name","role","license_active","subscription?.plan","subscription?.status"])}>
                  Utilisateurs
                </Button>
<Button size="sm" variant="outline" onClick={async () => {
                  const { data: orders } = await supabase.from("orders").select("*");
                  exportCSV("commandes", orders ?? [], ["id","customer_name","customer_email","total","status","payment_status"]);
                }}>
                  Commandes
                </Button>
                <Button size="sm" variant="outline" onClick={async () => {
                  const { data: lic } = await supabase.from("license_keys").select("*");
                  exportCSV("licences", lic ?? [], ["id","key","plan","plan_label","status","activated_by","activated_at"]);
                }}>
                  Licences
                </Button>
              </div>
            </div>
            <div>
              <p className="text-[11px] text-foreground/60 mb-2 font-medium uppercase tracking-wider">XLSX / PDF</p>
              <div className="flex flex-wrap gap-2">
<Button size="sm" variant="outline" onClick={async () => {
                  const { data: orders } = await supabase.from("orders").select("*");
                  exportXLSX("commandes", orders ?? []);
                }}>
                  <Table className="w-3.5 h-3.5 mr-1" /> Commandes XLSX
                </Button>
                <Button size="sm" variant="outline" onClick={async () => {
                  const { data: orders } = await supabase.from("orders").select("*");
                  if (orders?.[0]) generateInvoicePDF(orders[0]);
                }}>
                  <FileText className="w-3.5 h-3.5 mr-1" /> Facture PDF
                </Button>
              </div>
            </div>
          </div>
        </GlassCard>

        <GlassCard className="p-0 overflow-hidden">
          <LiveFeed height="h-72" />
        </GlassCard>
      </div>
    </m.div>
  );
}


