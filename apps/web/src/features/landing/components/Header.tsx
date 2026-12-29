import { useEffect, useRef, useState } from 'react';
import { LogOut, Menu, Moon, Search, Sun, X } from 'lucide-react';
import { ArvifyLogo } from './ArvifyLogo';

export interface NavItem {
  label: string;
  href: string;
}

const DESKTOP_NAV_ITEMS: NavItem[] = [
  { label: 'How it works', href: '/how-it-works' },
  { label: 'Convert', href: '/convert' },
  { label: 'Builder apps', href: '/builder-apps' },
  { label: 'Marketplace', href: '/marketplace' },
];

const ALL_NAV_ITEMS: NavItem[] = [
  { label: 'Home', href: '/' },
  { label: 'How it works', href: '/how-it-works' },
  { label: 'Convert', href: '/convert' },
  { label: 'Safe sharing', href: '/safe-sharing' },
  { label: 'Builder apps', href: '/builder-apps' },
  { label: 'Marketplace', href: '/marketplace' },
  { label: 'FAQ', href: '/faq' },
];

interface HeaderProps {
  currentPath: string;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  isSignedIn: boolean;
  userName: string;
  credits: number;
  onOpenSignIn: () => void;
  onSignOut: () => void;
  onNavigate: (path: string) => void;
}

export function Header({
  currentPath,
  isDark,
  onToggleTheme,
  onOpenSearch,
  isSignedIn,
  userName,
  credits,
  onOpenSignIn,
  onSignOut,
  onNavigate,
}: HeaderProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!drawerOpen) return;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDrawerOpen(false);
        menuButtonRef.current?.focus();
      }
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [drawerOpen]);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    setDrawerOpen(false);
    onNavigate(href);
  };

  const handleStartBuilding = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setDrawerOpen(false);
    onNavigate('/app');
  };

  const avatarInitial = userName.trim().charAt(0).toUpperCase() || 'A';

  return (
    <>
      <header className="sticky top-0 z-40 w-full px-3 pt-2.5 pb-1.5 sm:px-5 lg:px-6">
        <div className="arvify-landing-header-pill mx-auto flex h-14 sm:h-16 max-w-[1220px] items-center justify-between gap-2 px-3.5 sm:px-5 lg:h-[66px] lg:gap-4 lg:px-6">
          {/* Logo left */}
          <a
            href="/"
            onClick={(e) => handleNavClick(e, '/')}
            className="inline-flex min-h-[44px] items-center rounded-full focus-visible:outline-landing-focus shrink-0"
            aria-label="Arvify home"
          >
            <ArvifyLogo />
          </a>

          {/* Centered nav (laptop / tablet landscape >= 1024px) */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center justify-center gap-3.5 xl:gap-6 min-w-0"
          >
            {DESKTOP_NAV_ITEMS.map((item) => {
              const isActive = currentPath === item.href;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleNavClick(e, item.href)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`whitespace-nowrap shrink-0 text-[13.5px] xl:text-sm underline-offset-4 transition-colors py-2 ${
                    isActive
                      ? 'font-semibold text-landing-heading'
                      : 'font-medium text-landing-muted hover:text-landing-heading hover:underline'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search workflows"
              className="hidden sm:inline-flex h-11 w-11 items-center justify-center rounded-full text-landing-text hover:bg-landing-panel-soft transition-colors shrink-0"
            >
              <Search className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full text-landing-text hover:bg-landing-panel-soft transition-colors shrink-0"
            >
              {isDark ? (
                <Sun className="h-[18px] w-[18px]" aria-hidden="true" />
              ) : (
                <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
              )}
            </button>

            {/* Credits pill & avatar ONLY when signed in */}
            {isSignedIn ? (
              <div className="hidden sm:flex items-center gap-2 shrink-0">
                <span className="inline-flex min-h-[34px] items-center rounded-full bg-landing-panel-soft px-3 text-xs font-semibold text-landing-text whitespace-nowrap tabular-nums">
                  {credits} credits
                </span>
                <button
                  type="button"
                  onClick={onSignOut}
                  aria-label={`Signed in as ${userName}. Click to sign out.`}
                  title={`Sign out (${userName})`}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-landing-panel-deep text-sm font-semibold text-landing-on-deep hover:bg-landing-accent hover:text-landing-accent-text transition-colors shrink-0"
                >
                  {avatarInitial}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenSignIn}
                className="hidden sm:inline-flex min-h-[44px] items-center justify-center rounded-full px-3 text-sm font-semibold text-landing-text hover:bg-landing-panel-soft transition-colors whitespace-nowrap shrink-0"
              >
                Sign in
              </button>
            )}

            <a
              href="/app"
              onClick={handleStartBuilding}
              className="arvify-landing-btn-primary hidden md:inline-flex min-h-[42px] items-center justify-center rounded-full px-4 xl:px-5 text-[13.5px] xl:text-sm font-semibold whitespace-nowrap shrink-0"
            >
              <span className="xl:hidden">Start free</span>
              <span className="hidden xl:inline">Start building free</span>
            </a>

            {/* Mobile & tablet portrait menu drawer button */}
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              aria-controls="mobile-nav-drawer"
              className="inline-flex lg:hidden h-11 w-11 items-center justify-center rounded-full text-landing-text hover:bg-landing-panel-soft transition-colors shrink-0"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Accessible Mobile & Tablet Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Site navigation"
          id="mobile-nav-drawer"
        >
          <div
            className="fixed inset-0 bg-landing-backdrop backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="fixed inset-y-0 right-0 flex w-full max-w-[320px] flex-col overflow-y-auto bg-landing-glass-solid border-l border-landing-border p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-landing-border pb-4 shrink-0">
              <ArvifyLogo />
              <button
                ref={closeButtonRef}
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  menuButtonRef.current?.focus();
                }}
                aria-label="Close navigation menu"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-landing-text hover:bg-landing-panel-soft"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {isSignedIn && (
              <div className="mt-4 flex items-center justify-between rounded-2xl bg-landing-card border border-landing-border p-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-landing-panel-deep text-sm font-semibold text-landing-on-deep shrink-0">
                    {avatarInitial}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-landing-text">{userName}</p>
                    <p className="text-xs font-medium text-landing-muted tabular-nums">
                      {credits} credits · Preview
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onSignOut();
                    setDrawerOpen(false);
                  }}
                  aria-label="Sign out"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-landing-muted hover:bg-landing-panel-soft hover:text-landing-text"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                onOpenSearch();
              }}
              className="mt-4 flex min-h-[44px] w-full items-center gap-2.5 rounded-xl bg-landing-panel-soft px-3.5 text-[14.5px] font-medium text-landing-muted hover:text-landing-heading transition-colors shrink-0"
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
              Search workflows
            </button>

            <nav aria-label="Mobile navigation" className="mt-3 flex flex-col gap-1">
              {ALL_NAV_ITEMS.map((item) => {
                const isActive = currentPath === item.href;
                return (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={(e) => handleNavClick(e, item.href)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex min-h-[44px] items-center rounded-xl px-3 text-[15.5px] transition-colors ${
                      isActive
                        ? 'bg-landing-panel-deep font-semibold text-landing-on-deep'
                        : 'font-medium text-landing-text hover:bg-landing-panel-soft'
                    }`}
                  >
                    {item.label}
                  </a>
                );
              })}
            </nav>

            <div className="mt-auto flex flex-col gap-3 border-t border-landing-border pt-5">
              {!isSignedIn && (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    onOpenSignIn();
                  }}
                  className="arvify-landing-btn-secondary flex min-h-[44px] w-full items-center justify-center rounded-full px-4 text-sm font-semibold"
                >
                  Sign in
                </button>
              )}
              <a
                href="/app"
                onClick={handleStartBuilding}
                className="arvify-landing-btn-primary flex min-h-[44px] w-full items-center justify-center rounded-full px-5 text-sm font-semibold"
              >
                Start building free
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
