import { m } from "framer-motion";

export function ScrollableTable({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <m.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className={`overflow-x-auto border border-[#1a1a2e] rounded-xl bg-[#0b0813] ${className}`}
    >
      <div className="min-w-full">{children}</div>
    </m.div>
  );
}
