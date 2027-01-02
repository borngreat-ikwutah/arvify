import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import {
  BuilderAppsSection,
  CommunityWorkflowsSection,
  ConvertSection,
  FaqSection,
  FinalCtaSection,
  Footer,
  FreeCreditsSection,
  HowItWorksSection,
  MarketplaceSection,
  SafeSharingSection,
} from './components/LandingSections';
import { SubpageBreadcrumb, SubpageNextSteps } from './components/HomePillars';
import { WaitlistSection } from './components/WaitlistSection';
import { FeatureSplit } from './components/FeatureSplit';
import workspaceDesk from './assets/workspace-desk-spiske.jpg';
import campusGlass from './assets/campus-glass-vienna.jpg';
import { SearchModal } from './components/Modals';
import { AuthProvider, useAuth } from '@/features/auth/AuthContext';
import { getBalance, setActiveCreditsUser, subscribeCredits } from '@/features/credits/creditsService';
import type { ExampleWorkflow } from './data/workflows';

const PAGE_TITLES: Record<string, string> = {
  '/': 'Arvify by Feghe — Build, Convert & Share AI Workflows Safely',
  '/how-it-works': 'How it works · Arvify by Feghe',
  '/convert': 'Convert workflows · Arvify by Feghe',
  '/safe-sharing': 'Safe sharing & version control · Arvify by Feghe',
  '/builder-apps': 'Builder apps · Arvify by Feghe',
  '/marketplace': 'Marketplace · Arvify by Feghe',
  '/credits': 'Credits & status · Arvify by Feghe',
  '/faq': 'FAQ · Arvify by Feghe',
};

function getInitialIsDark(): boolean {
  if (typeof document === 'undefined') return false;
  if (document.documentElement.classList.contains('dark')) return true;
  if (document.documentElement.classList.contains('light')) return false;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

export function LandingPage({ currentPath = '/' }: { currentPath?: string }) {
  return (
    <AuthProvider>
      <LandingPageInner currentPath={currentPath} />
    </AuthProvider>
  );
}

function LandingPageInner({ currentPath = '/' }: { currentPath?: string }) {
  const navigate = useNavigate();
  const { user, userProfile, logout } = useAuth();
  const [isDark, setIsDark] = useState<boolean>(getInitialIsDark);
  const [searchOpen, setSearchOpen] = useState(false);
  const userName =
    userProfile?.name || user?.name || user?.email || null;
  const [credits, setCredits] = useState(0);
  useEffect(() => {
    const uid = user?.id ?? null;
    setActiveCreditsUser(uid);
    setCredits(getBalance(uid));
    return subscribeCredits(() => setCredits(getBalance(uid)));
  }, [user?.id]);

  useEffect(() => {
    document.title = PAGE_TITLES[currentPath] ?? PAGE_TITLES['/'];
  }, [currentPath]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('arvify-theme');
      if (saved === 'dark' || saved === 'light') {
        document.documentElement.classList.toggle('dark', saved === 'dark');
        document.documentElement.classList.toggle('light', saved === 'light');
        setIsDark(saved === 'dark');
      }
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }, []);

  const handleToggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      const root = document.documentElement;
      root.classList.toggle('dark', next);
      root.classList.toggle('light', !next);
      try {
        localStorage.setItem('arvify-theme', next ? 'dark' : 'light');
      } catch {
        // Ignore storage errors in restricted contexts
      }
      return next;
    });
  }, []);

  const handleNavigate = useCallback(
    (path: string) => {
      void navigate({ href: path });
    },
    [navigate],
  );

  const handleSelectSearchResult = useCallback(
    (workflow: ExampleWorkflow) => {
      handleNavigate(`/app?workflow=${workflow.id}`);
    },
    [handleNavigate],
  );

  const renderPage = () => {
    switch (currentPath) {
      case '/how-it-works':
        return (
          <>
            <SubpageBreadcrumb currentLabel="How it works" onNavigate={handleNavigate} />
            <HowItWorksSection standalone />
            <SubpageNextSteps
              nextPath="/convert"
              nextLabel="Convert tools"
              nextSummary="Move exports across Make, n8n, Zapier, and Dify (YAML DSL) in one step."
              onNavigate={handleNavigate}
            />
          </>
        );
      case '/convert':
        return (
          <>
            <SubpageBreadcrumb currentLabel="Convert" onNavigate={handleNavigate} />
            <ConvertSection standalone />
            <SubpageNextSteps
              nextPath="/safe-sharing"
              nextLabel="Safe sharing"
              nextSummary="See how keys stay private and how version control keeps edits safe."
              onNavigate={handleNavigate}
            />
          </>
        );
      case '/safe-sharing':
        return (
          <>
            <SubpageBreadcrumb currentLabel="Safe sharing" onNavigate={handleNavigate} />
            <SafeSharingSection standalone />
            <SubpageNextSteps
              nextPath="/builder-apps"
              nextLabel="Builder apps"
              nextSummary="Explore all 10 connectors and test the interactive Telegram step form."
              onNavigate={handleNavigate}
            />
          </>
        );
      case '/builder-apps':
        return (
          <>
            <SubpageBreadcrumb currentLabel="Builder apps" onNavigate={handleNavigate} />
            <BuilderAppsSection standalone />
            <SubpageNextSteps
              nextPath="/marketplace"
              nextLabel="Marketplace"
              nextSummary="Search starter workflows you can fork straight into your private Autoship."
              onNavigate={handleNavigate}
            />
          </>
        );
      case '/marketplace':
        return (
          <>
            <SubpageBreadcrumb currentLabel="Marketplace" onNavigate={handleNavigate} />
            <MarketplaceSection standalone onNavigate={handleNavigate} />
            <CommunityWorkflowsSection onNavigate={handleNavigate} />
          </>
        );
      case '/credits':
        return (
          <>
            <SubpageBreadcrumb currentLabel="Credits & status" onNavigate={handleNavigate} />
            <FreeCreditsSection standalone onNavigate={handleNavigate} />
            <FinalCtaSection onNavigate={handleNavigate} />
          </>
        );
      case '/faq':
        return (
          <>
            <SubpageBreadcrumb currentLabel="FAQ" onNavigate={handleNavigate} />
            <FaqSection standalone />
            <FinalCtaSection onNavigate={handleNavigate} />
          </>
        );
      default:
        return (
          <>
            <HeroSection />
            <FeatureSplit
              id="how"
              heading="Plain English in. Working workflow out."
              body="Describe the automation you want. Arvify builds the steps, connects your apps, and keeps keys private inside your autoship."
              imageSrc={workspaceDesk}
              imageAlt="A closed laptop and mouse on a wooden desk"
              credit="Photo: Markus Spiske via StockSnap (CC0)"
              linkLabel="See how it works"
              linkHref="/how-it-works"
              onNavigate={handleNavigate}
            />
            <FeatureSplit
              reverse
              heading="Share the workflow. Not the keys."
              body="Forking copies the steps only. Secret scanning runs before you publish, so credentials never travel with the file."
              imageSrc={campusGlass}
              imageAlt="A glass campus building with trees, reflecting the sky"
              credit="Photo: Ian Ehm via Wikimedia Commons (CC BY 4.0)"
              linkLabel="How safe sharing works"
              linkHref="/safe-sharing"
              onNavigate={handleNavigate}
            />
            <WaitlistSection />
          </>
        );
    }
  };

  return (
    <div className="min-h-screen bg-landing-bg">
      <a href="#main-content" className="arvify-landing-skip-link">
        Skip to content
      </a>
      <div className="arvify-landing-canvas w-full min-h-screen overflow-x-clip text-landing-text">
        <Header
          currentPath={currentPath}
          isDark={isDark}
          onToggleTheme={handleToggleTheme}
          onOpenSearch={() => setSearchOpen(true)}
          isSignedIn={Boolean(userName)}
          userName={userName ?? ''}
          credits={credits}
          onSignOut={() => void logout()}
          onNavigate={handleNavigate}
        />
        <main id="main-content" tabIndex={-1}>
          {renderPage()}
        </main>
        <Footer onNavigate={handleNavigate} />
      </div>
      <SearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectWorkflow={handleSelectSearchResult}
      />

    </div>
  );
}
