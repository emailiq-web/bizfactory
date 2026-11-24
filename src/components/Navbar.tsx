import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ShoppingBag,
  CreditCard,
  LogOut,
  LayoutDashboard,
  Send,
  Building2,
  BookOpen,
  Sun,
  Moon,
  Menu,
  X,
  Key,
} from "lucide-react";
import { AccessModal } from "./AccessModal";
import { useAuth } from "../context/AuthContext";
import { useTranslation } from "../lib/i18n";
import { LanguageSwitcher } from "./LanguageSwitcher";
import "./Navbar.css";

export function Navbar() {
  const [accessOpen, setAccessOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    const stored = localStorage.getItem("bf_theme");
    return stored === "dark" ? "dark" : "light";
  });
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    localStorage.setItem("bf_theme", next);
  };

  const handleLogout = async () => {
    try {
      await signOut();
    } catch {
      // ignore logout errors, still redirect
    }
    setMenuOpen(false);
    navigate("/");
  };

  const links = [
    { to: "/packs", label: t("nav.packs"), Icon: ShoppingBag },
    { to: "/pricing", label: t("nav.subscriptions"), Icon: CreditCard },
    { to: "/blog", label: "Blog", Icon: BookOpen },
    { to: "/contact", label: t("nav.contact"), Icon: Send },
    { to: "/enterprise", label: t("nav.enterprise"), Icon: Building2 },
  ];

  const themeButton = (
    <button
      type="button"
      onClick={toggleTheme}
      className="bf-iconbtn"
      aria-label={theme === "dark" ? "Activer le thème clair" : "Activer le thème sombre"}
      title={theme === "dark" ? "Thème clair" : "Thème sombre"}
    >
      {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  );

  return (
    <>
      <nav className="bf-nav" aria-label="Navigation principale">
        <Link to="/" className="bf-brand" aria-label="BizFactory — accueil">
          <span className="bf-brandmark" aria-hidden="true" />
          BizFactory
        </Link>

        <div className="bf-navlinks">
          {links.map(({ to, label }) => (
            <Link
              key={to}
              to={to}
              aria-current={location.pathname === to ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </div>

        <div className="bf-navactions">
          {themeButton}
          <LanguageSwitcher />
          {user ? (
            <>
              <button
                type="button"
                onClick={() => navigate("/dashboard")}
                className="bf-login"
              >
                {t("nav.dashboard")}
              </button>
              {!user?.license_active && (
                <Link to="/license-activation" className="bf-license">
                  <Key className="w-3.5 h-3.5" /> Activer
                </Link>
              )}
              <Link to="/profile" className="bf-userchip">
                <span className="bf-avatar">{user.name?.charAt(0) || "U"}</span>
                <span>{user.name}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="bf-iconbtn"
                aria-label="Se déconnecter"
                title="Se déconnecter"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="bf-login">
                {t("nav.login")}
              </Link>
              <button
                type="button"
                onClick={() => setAccessOpen(true)}
                className="bf-navbtn"
              >
                {t("nav.access")}
              </button>
            </>
          )}
        </div>

        <div className="bf-navmobile">
          {themeButton}
          <button
            type="button"
            className="bf-iconbtn"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-controls="bf-mobile-menu"
            aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
          >
            {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

        <div
          id="bf-mobile-menu"
          className={`bf-menu${menuOpen ? " open" : ""}`}
          hidden={!menuOpen}
        >
          {links.map(({ to, label, Icon }) => (
            <Link key={to} to={to}>
              <Icon className="w-4 h-4" /> {label}
            </Link>
          ))}

          <div className="bf-menu-sep" />

          {user ? (
            <>
              <button
                type="button"
                className="bf-menulink"
                onClick={() => navigate("/dashboard")}
              >
                <LayoutDashboard className="w-4 h-4" /> {t("nav.dashboard")}
              </button>
              {!user?.license_active && (
                <Link to="/license-activation">
                  <Key className="w-4 h-4" /> Activer une licence
                </Link>
              )}
              <Link to="/profile">
                <span className="bf-avatar">{user.name?.charAt(0) || "U"}</span>
                {user.name}
              </Link>
              <button type="button" className="bf-menulink" onClick={handleLogout}>
                <LogOut className="w-4 h-4" /> Déconnexion
              </button>
            </>
          ) : (
            <>
              <Link to="/login">
                {t("nav.login")}
              </Link>
              <button
                type="button"
                className="bf-navbtn"
                onClick={() => {
                  setMenuOpen(false);
                  setAccessOpen(true);
                }}
              >
                {t("nav.access")}
              </button>
            </>
          )}

          <div className="bf-menu-sep" />

          <div className="bf-menutools">
            <LanguageSwitcher />
          </div>
        </div>
      </nav>

      <AccessModal open={accessOpen} onOpenChange={setAccessOpen} />
    </>
  );
}
