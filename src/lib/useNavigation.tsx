import { createContext, useContext, useState, useCallback, useEffect } from "react";

type NavContextType = {
  isNavigating: boolean;
  startNavigation: () => void;
  endNavigation: () => void;
};

const NavContext = createContext<NavContextType>({
  isNavigating: false,
  startNavigation: () => {},
  endNavigation: () => {},
});

export function NavigationProvider({ children }: { children: React.ReactNode }) {
  const [isNavigating, setIsNavigating] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  const startNavigation = useCallback(() => {
    setPendingCount((c) => c + 1);
  }, []);

  const endNavigation = useCallback(() => {
    setPendingCount((c) => Math.max(0, c - 1));
  }, []);

  useEffect(() => {
    if (pendingCount > 0) {
      setIsNavigating(true);
    } else {
      const t = setTimeout(() => setIsNavigating(false), 100);
      return () => clearTimeout(t);
    }
  }, [pendingCount]);

  return (
    <NavContext.Provider value={{ isNavigating, startNavigation, endNavigation }}>
      {children}
    </NavContext.Provider>
  );
}

export function useNavigation() {
  return useContext(NavContext);
}
