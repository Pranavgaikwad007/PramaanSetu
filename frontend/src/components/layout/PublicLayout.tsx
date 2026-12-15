import { useEffect, useState, type ReactNode } from "react";
import { Menu, ShieldCheck, X } from "lucide-react";
import { Link, NavLink, useLocation } from "react-router";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

const PUBLIC_NAV_LINKS = [
  { label: "Home", to: "/" },
  { label: "How It Works", to: "/how-it-works" },
  { label: "For Patients", to: "/for-patients" },
  { label: "For Healthcare Providers", to: "/for-providers" },
  { label: "Verify Report", to: "/verify" },
] as const;

export function PublicLayout({
  children,
  atmosphericBg = false,
}: {
  children: ReactNode;
  atmosphericBg?: boolean;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  return (
    <div
      className={cn(
        "min-h-screen flex flex-col",
        atmosphericBg
          ? "bg-gradient-to-b from-[#D4DCF0] via-[#E5EAF7] to-cloud"
          : "bg-cloud",
      )}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-navy focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-white/70 bg-white/88 backdrop-blur-lg">
        <div className="mx-auto flex h-[var(--ps-header-height)] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <BrandLogo variant="compact" to="/" />

          {/* Desktop horizontal nav */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 lg:flex"
          >
            {PUBLIC_NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  cn(
                    "whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-periwinkle/45 text-navy font-semibold"
                      : "text-charcoal/80 hover:bg-periwinkle/25 hover:text-navy",
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Desktop Auth CTAs */}
          <div className="hidden items-center gap-2.5 lg:flex">
            <Link to="/admin/login">
              <Button variant="outline" size="sm" className="rounded-full px-4">
                Admin Login
              </Button>
            </Link>
            <Link to="/sign-in">
              <Button variant="ghost" size="sm" className="rounded-full px-4">
                Sign In
              </Button>
            </Link>
            <Link to="/get-started">
              <Button variant="primary" size="sm" className="px-5">
                Get Started
              </Button>
            </Link>
          </div>

          {/* Mobile menu button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-navy/15 bg-white text-navy lg:hidden"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-public-menu"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Collapsible mobile menu */}
        {mobileMenuOpen ? (
          <div
            id="mobile-public-menu"
            className="border-t border-navy/10 bg-white/95 px-4 pb-6 pt-4 backdrop-blur-lg lg:hidden"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1.5">
              {PUBLIC_NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/"}
                  className={({ isActive }) =>
                    cn(
                      "rounded-2xl px-4 py-3 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-periwinkle/40 font-semibold text-navy"
                        : "text-charcoal/85 hover:bg-periwinkle/20",
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <div className="mt-4 space-y-2.5 border-t border-navy/10 pt-4">
              <div className="grid grid-cols-2 gap-2.5">
                <Link to="/sign-in" className="w-full">
                  <Button variant="outline" className="w-full">
                    Sign In
                  </Button>
                </Link>
                <Link to="/get-started" className="w-full">
                  <Button variant="primary" className="w-full">
                    Get Started
                  </Button>
                </Link>
              </div>
              <Link to="/admin/login" className="block w-full">
                <Button variant="ghost" className="w-full border border-navy/15">
                  Admin Login
                </Button>
              </Link>
            </div>
          </div>
        ) : null}
      </header>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <footer className="border-t border-navy/10 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-4">
              <BrandLogo variant="full" to="/" className="h-14 sm:h-16" />
              <p className="text-sm leading-relaxed text-charcoal/75">
                Blockchain-backed medical report integrity verification and
                patient-controlled sharing infrastructure.
              </p>
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-teal">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Zero sensitive health records stored on public ledgers
              </p>
            </div>

            <div>
              <h2 className="font-display text-sm font-bold uppercase tracking-wider text-navy">
                Platform
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm text-charcoal/80">
                <li>
                  <Link to="/" className="hover:text-royal">
                    Home
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="hover:text-royal">
                    About PramaanSetu
                  </Link>
                </li>
                <li>
                  <Link to="/how-it-works" className="hover:text-royal">
                    How It Works
                  </Link>
                </li>
                <li>
                  <Link to="/for-patients" className="hover:text-royal">
                    For Patients
                  </Link>
                </li>
                <li>
                  <Link to="/for-providers" className="hover:text-royal">
                    For Healthcare Providers
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="font-display text-sm font-bold uppercase tracking-wider text-navy">
                Verification & Access
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm text-charcoal/80">
                <li>
                  <Link to="/verify" className="hover:text-royal">
                    Verification Portal
                  </Link>
                </li>
                <li>
                  <Link to="/institution/register" className="hover:text-royal">
                    Healthcare Provider Onboarding
                  </Link>
                </li>
                <li>
                  <Link to="/sign-in" className="hover:text-royal">
                    Sign In
                  </Link>
                </li>
                <li>
                  <Link to="/get-started" className="hover:text-royal">
                    Get Started
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="font-display text-sm font-bold uppercase tracking-wider text-navy">
                Governance & Legal
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm text-charcoal/80">
                <li>
                  <Link to="/privacy" className="hover:text-royal">
                    Privacy Information
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className="hover:text-royal">
                    Terms of Use
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:text-royal">
                    Contact & Inquiries
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-navy/10 pt-6 text-xs text-charcoal/65 sm:flex-row sm:items-center">
            <p>
              PramaanSetu — Verify • Share • Trust in Healthcare. Cryptographic
              verification checks document integrity and issuer authenticity, not clinical
              diagnosis accuracy.
            </p>
            <p>Phase 1.1 Frontend Foundation</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
