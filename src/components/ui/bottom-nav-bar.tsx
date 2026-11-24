"use client";

import * as React from "react";
import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Home,
  LineChart,
  CreditCard,
  MessageCircle,
  Trophy,
  User,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type BottomNavItem = {
  label: string;
  icon: LucideIcon;
  badge?: string;
  /** Libelle court affiche dans la barre mobile (l'aria-label complet est conserve). */
  shortLabel?: string;
};

const defaultNavItems: BottomNavItem[] = [
  { label: "Home", icon: Home },
  { label: "Portfolio", icon: LineChart },
  { label: "Transactions", icon: CreditCard },
  { label: "Messages", icon: MessageCircle },
  { label: "Rewards", icon: Trophy },
  { label: "Profile", icon: User },
];

const MOBILE_LABEL_WIDTH = 72;

type BottomNavBarProps = {
  className?: string;
  defaultIndex?: number;
  /**
   * Étape courante pilotée par le parent (route du parcours vendeur).
   * `-1` signifie « aucune étape active » : l'utilisateur est hors du parcours.
   * Sans valeur, la barre reste autonome (usage historique / démo).
   */
  activeIndex?: number;
  stickyBottom?: boolean;
  items?: BottomNavItem[];
  onNavigate?: (index: number) => void;
};

const BottomNavBarBase = ({
  className,
  defaultIndex = 0,
  activeIndex,
  stickyBottom = false,
  items,
  onNavigate,
}: BottomNavBarProps) => {
  const [internalIndex, setInternalIndex] = useState(defaultIndex);
  const currentIndex = activeIndex ?? internalIndex;
  const prefersReducedMotion = useReducedMotion();
  const navItems = React.useMemo(() => items ?? defaultNavItems, [items]);
  const buttonRefs = React.useRef<Array<HTMLButtonElement | null>>([]);

  const lastIndex = navItems.length - 1;

  const focusIndex = (index: number) => {
    const clamped = Math.min(Math.max(index, 0), lastIndex);
    setInternalIndex(clamped);
    buttonRefs.current[clamped]?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        event.preventDefault();
        focusIndex(currentIndex + 1);
        break;
      case "ArrowLeft":
      case "ArrowUp":
        event.preventDefault();
        focusIndex(currentIndex - 1);
        break;
      case "Home":
        event.preventDefault();
        focusIndex(0);
        break;
      case "End":
        event.preventDefault();
        focusIndex(lastIndex);
        break;
      default:
        return;
    }
  };

  const handleSelect = (index: number) => {
    // En mode piloté, la route mise à jour par le parent fait foi : on ne
    // décide pas ici d'une étape active qui pourrait contredire l'URL.
    setInternalIndex(index);
    onNavigate?.(index);
  };

  const navInitial = prefersReducedMotion ? { scale: 1, opacity: 1 } : { scale: 0.9, opacity: 0 };
  const navAnimate = { scale: 1, opacity: 1 };
  const navTransition = { duration: prefersReducedMotion ? 0.2 : 0.5, ease: "easeOut" as const };
  const labelTransition = prefersReducedMotion
    ? { duration: 0.2 }
    : {
        width: { type: "spring" as const, stiffness: 350, damping: 32 },
        opacity: { duration: 0.19 },
        marginLeft: { duration: 0.19 },
      };

  return (
    <motion.nav
      initial={navInitial}
      animate={navAnimate}
      transition={navTransition}
      onKeyDown={handleKeyDown}
      role="navigation"
      aria-label="Bottom Navigation"
      className={cn(
        "bg-card dark:bg-card border border-border dark:border-sidebar-border rounded-full flex items-center p-2 shadow-xl space-x-0.5 sm:space-x-1 min-w-[320px] max-w-[95vw] h-[52px]",
        stickyBottom && "fixed inset-x-0 bottom-4 mx-auto z-20 w-fit",
        className,
      )}
      style={
        stickyBottom
          ? { bottom: "calc(1rem + env(safe-area-inset-bottom))" }
          : undefined
      }
    >
      {navItems.map((item, idx) => {
        const Icon = item.icon;
        const isActive = currentIndex === idx;

        return (
          <motion.button
            key={item.label}
            ref={(el) => {
              buttonRefs.current[idx] = el;
            }}
            whileTap={{ scale: 0.97 }}
            onClick={() => handleSelect(idx)}
            className={cn(
              "flex items-center gap-0 px-2 sm:px-3 py-2 rounded-full transition-colors duration-200 relative h-10 min-w-[44px] min-h-[44px] max-h-[44px]",
              isActive
                ? "bg-primary/10 dark:bg-primary/15 text-primary dark:text-primary gap-2"
                : "bg-transparent text-muted-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-muted",
              "focus:outline-none focus-visible:ring-0",
            )}
            onFocus={() => setInternalIndex(idx)}
            aria-label={item.label}
            aria-current={isActive ? "page" : undefined}
            type="button"
          >
            <Icon
              size={22}
              strokeWidth={2}
              aria-hidden
              className="transition-colors duration-200"
            />

            {item.badge && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-red-500 text-[9px] font-bold text-white flex items-center justify-center">
                {item.badge}
              </span>
            )}

            <motion.div
              initial={false}
              animate={{
                width: isActive ? `${MOBILE_LABEL_WIDTH}px` : "0px",
                opacity: isActive ? 1 : 0,
                marginLeft: isActive ? "8px" : "0px",
              }}
              transition={labelTransition}
              className={cn("overflow-hidden flex items-center max-w-[48px] sm:max-w-[72px]")}
            >
              <span
                className={cn(
                  "font-medium text-xs whitespace-nowrap select-none transition-opacity duration-200 overflow-hidden text-ellipsis text-[clamp(0.625rem,0.5263rem+0.5263vw,1rem)] leading-[1.9]",
                  isActive ? "text-primary dark:text-primary" : "opacity-0",
                )}
                title={item.label}
              >
                {item.shortLabel ?? item.label}
              </span>
            </motion.div>
          </motion.button>
        );
      })}
    </motion.nav>
  );
};

export const BottomNavBar = React.memo(BottomNavBarBase);

export default BottomNavBar;
