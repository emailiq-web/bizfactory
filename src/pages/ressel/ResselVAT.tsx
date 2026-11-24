import { m } from "framer-motion";
import { Percent } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";

const vatData = [
  { country: "France", code: "FR", rate: 20 },
  { country: "Allemagne", code: "DE", rate: 19 },
  { country: "Belgique", code: "BE", rate: 21 },
  { country: "Espagne", code: "ES", rate: 21 },
  { country: "Italie", code: "IT", rate: 22 },
  { country: "Pays-Bas", code: "NL", rate: 9 },
  { country: "Suisse", code: "CH", rate: 7.7 },
  { country: "Royaume-Uni", code: "GB", rate: 20 },
];

export default function ResselVAT() {
  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-grotesk text-xl font-bold text-foreground">TVA par Pays</h2>
          <p className="text-foreground/60 text-sm mt-1">Configurez les taux de TVA applicables par pays de destination</p>
        </div>
        <Button><Percent /> Configurer</Button>
      </div>

      <div className="grid lg:grid-cols-4 gap-4">
        {vatData.map((v) => (
          <GlassCard key={v.code} className="p-4 text-center">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-foreground">{v.country}</span>
              <span className="text-[10px] font-bold text-emerald-400">{v.code}</span>
            </div>
            <p className="text-2xl font-bold text-foreground mb-1">{v.rate}%</p>
            <p className="text-[10px] text-foreground/50">Taux standard</p>
          </GlassCard>
        ))}
      </div>

      <GlassCard className="p-6">
        <h3 className="font-grotesk font-semibold text-foreground mb-4">Configuration complète</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-foreground/60 border-b border-foreground/5">
                <th className="pb-3 pr-4">Pays</th>
                <th className="pb-3 pr-4">Code</th>
                <th className="pb-3 text-right">Taux TVA</th>
                <th className="pb-3">Statut</th>
                <th className="pb-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {vatData.map((v) => (
                <tr key={v.code} className="border-b border-foreground/5 hover:bg-foreground/5 transition-colors">
                  <td className="py-3 pr-4 font-medium text-foreground">{v.country}</td>
                  <td className="py-3 pr-4 text-foreground/60 text-xs font-mono">{v.code}</td>
                  <td className="py-3 text-right text-foreground">{v.rate}%</td>
                  <td className="py-3"><span className="w-2 h-2 rounded-full bg-emerald-400" /></td>
                  <td className="py-3 text-right">
                    <Button size="sm" variant="ghost" className="text-xs text-emerald-400">Modifier</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </m.div>
  );
}
