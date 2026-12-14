import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  UploadCloud,
  Search,
  Maximize2,
  Minimize2,
  Menu,
  ShieldCheck,
  DownloadCloud,
  Sun,
  Moon,
  HelpCircle,
  Palette,
  Bell,
  CheckCircle2,
  AlertTriangle,
  X,
} from 'lucide-react';
import { usePlatform, NavigationTab } from '../../store/usePlatformStore';
import { Tooltip } from '../common/Tooltip';
import { BrandLogo } from '../common/BrandLogo';
import { useFirebaseAuth } from '../../store/useFirebaseAuth';
import {
  FeatureFlags,
  loadFeatureFlags,
  resetFeatureFlags,
  enableDefaultFeatureFlags,
} from '../../config/features';
import { ThemeStudioPanel } from '../common/ThemeStudioPanel';

interface TopbarWorkflowTab {
  id: NavigationTab;
  testId: string;
  label: string;
  matches: NavigationTab[];
}

const TOPBAR_PILL_TABS: TopbarWorkflowTab[] = [
  {
    id: 'upload',
    testId: 'topbar-tab-upload',
    label: 'Upload',
    matches: ['upload', 'live_connector', 'workspaces'],
  },
  {
    id: 'cleaning',
    testId: 'topbar-tab-clean',
    label: 'Clean',
    matches: ['cleaning', 'quality', 'preview', 'modeling', 'data_engineering', 'data_dictionary'],
  },
  {
    id: 'executive_dashboard',
    testId: 'topbar-tab-analyze',
    label: 'Analyze',
    matches: ['executive_dashboard', 'analytics_packs', 'analysis', 'ai_insights'],
  },
  {
    id: 'dashboard_builder',
    testId: 'topbar-tab-present',
    label: 'Present',
    matches: ['dashboard_builder'],
  },
  {
    id: 'reports',
    testId: 'topbar-tab-reports',
    label: 'Reports',
    matches: ['reports', 'export_center', 'excel_automation', 'dax_lab', 'sql_lab', 'python_lab'],
  },
];

interface PopoverCoords {
  top: number;
  right: number;
}

export const Navbar: React.FC = () => {
  const {
    currentTab,
    project,
    qualityReport,
    setCurrentTab,
    isSidebarOpen,
    setIsSidebarOpen,
    isPresentationMode,
    setIsPresentationMode,
    themeMode,
    setThemeMode,
    uiMode,
    setUiMode,
    filters,
    setFilters,
  } = usePlatform();

  const { currentUser, isGuestMode, setIsAuthModalOpen } = useFirebaseAuth();
  const [flags, setFlags] = useState<FeatureFlags>(() => loadFeatureFlags());
  const [isThemeStudioOpen, setIsThemeStudioOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [themeCoords, setThemeCoords] = useState<PopoverCoords>({ top: 64, right: 16 });
  const [notifCoords, setNotifCoords] = useState<PopoverCoords>({ top: 64, right: 16 });

  const themeBtnRef = useRef<HTMLButtonElement | null>(null);
  const themePopoverRef = useRef<HTMLDivElement | null>(null);
  const notifBtnRef = useRef<HTMLButtonElement | null>(null);
  const notifPopoverRef = useRef<HTMLDivElement | null>(null);

  const computeCoords = useCallback((el: HTMLElement | null): PopoverCoords => {
    if (!el || typeof window === 'undefined') return { top: 64, right: 16 };
    const rect = el.getBoundingClientRect();
    const top = Math.max(56, Math.min(window.innerHeight - 120, Math.round(rect.bottom + 8)));
    const right = Math.max(8, Math.round(window.innerWidth - rect.right));
    return { top, right };
  }, []);

  useEffect(() => {
    const syncFlags = (e: Event) => {
      const detail = (e as CustomEvent<FeatureFlags>)?.detail;
      setFlags(detail || loadFeatureFlags());
    };
    window.addEventListener('dataanalytix:features-updated', syncFlags);
    return () => window.removeEventListener('dataanalytix:features-updated', syncFlags);
  }, []);

  useEffect(() => {
    if (!isThemeStudioOpen && !isNotificationsOpen) return;

    const updatePositions = () => {
      if (isThemeStudioOpen) setThemeCoords(computeCoords(themeBtnRef.current));
      if (isNotificationsOpen) setNotifCoords(computeCoords(notifBtnRef.current));
    };
    updatePositions();

    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        isThemeStudioOpen &&
        themePopoverRef.current &&
        !themePopoverRef.current.contains(target) &&
        themeBtnRef.current &&
        !themeBtnRef.current.contains(target)
      ) {
        setIsThemeStudioOpen(false);
      }
      if (
        isNotificationsOpen &&
        notifPopoverRef.current &&
        !notifPopoverRef.current.contains(target) &&
        notifBtnRef.current &&
        !notifBtnRef.current.contains(target)
      ) {
        setIsNotificationsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsThemeStudioOpen(false);
        setIsNotificationsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    window.addEventListener('resize', updatePositions);
    window.addEventListener('scroll', updatePositions, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', updatePositions);
      window.removeEventListener('scroll', updatePositions, true);
    };
  }, [isThemeStudioOpen, isNotificationsOpen, computeCoords]);

  const isLight = themeMode === 'light';
  const isNewLookActive =
    uiMode === 'modern' ||
    flags.depthUI ||
    flags.heroScene3D ||
    flags.chartGuide ||
    flags.unifiedTheme;

  const handleToggleClassicModern = () => {
    if (isNewLookActive) {
      const classic = resetFeatureFlags();
      setFlags(classic);
      setUiMode('classic');
    } else {
      const modernDefaults = enableDefaultFeatureFlags();
      setFlags(modernDefaults);
    }
  };

  const issueCount = qualityReport.issues?.length || 0;
  const userInitials = currentUser?.displayName
    ? currentUser.displayName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : currentUser?.email
    ? currentUser.email.slice(0, 2).toUpperCase()
    : 'GD';

  return (
    <header className="sticky top-0 z-layer-sidebar shrink-0 px-2 sm:px-4 py-2 flex items-center justify-between gap-2 ds-glass-bar transition-colors duration-200 max-w-full">
      {/* Left branding & drawer trigger */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          data-testid="mobile-menu-toggle"
          aria-expanded={isSidebarOpen}
          aria-controls="app-sidebar-drawer"
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="min-w-[44px] min-h-[44px] lg:min-w-0 lg:min-h-0 p-2 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 text-secondary hover:text-primary hover:bg-elevated"
          title="Toggle navigation menu"
          aria-label="Toggle Navigation"
        >
          <Menu className="w-4 h-4" strokeWidth={1.75} />
        </button>

        <button
          type="button"
          onClick={() => setCurrentTab('landing')}
          className="cursor-pointer group select-none flex items-center shrink-0 min-h-[44px] lg:min-h-0 px-0.5 rounded-lg"
          title="Return to home overview"
          aria-label="Return to Home Overview"
        >
          <BrandLogo size="sm" showSubtitle={false} />
        </button>

        <div className="hidden 2xl:flex items-center gap-1.5 pl-2 border-l border-subtle shrink-0">
          <span
            data-testid="navbar-app-version"
            className="text-xs font-mono shrink-0 whitespace-nowrap text-muted"
          >
            {project.version}
          </span>
        </div>
      </div>

      {/* Center: Floating Pill Workflow Navigation (Upload, Clean, Analyze, Present, Reports) */}
      <div className="hidden lg:flex flex-1 items-center justify-center min-w-0 px-2">
        {isNewLookActive && (
          <nav
            data-testid="topbar-pill-nav"
            aria-label="Main workflow navigation"
            className="inline-flex items-center gap-1 p-1 rounded-full bg-card border border-subtle shadow-xs shrink-0"
          >
            {TOPBAR_PILL_TABS.map((tab) => {
              const isActive = tab.matches.includes(currentTab);
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={tab.testId}
                  onClick={() => setCurrentTab(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`px-3.5 py-1.5 rounded-full text-xs transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-accent text-on-accent font-semibold shadow-xs'
                      : 'text-secondary hover:text-primary hover:bg-elevated font-medium'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        )}
      </div>

      {/* Right: Quiet Icon Buttons & Profile */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        {/* Global Search (Ctrl+K) */}
        {flags.premiumUX ? (
          <button
            type="button"
            data-testid="navbar-search-icon-btn"
            onClick={() =>
              window.dispatchEvent(new CustomEvent('dataanalytix:open-command-palette'))
            }
            title="Search pages, templates, and commands (Ctrl+K)"
            aria-label="Search pages and data (Ctrl+K)"
            className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-card hover:bg-elevated border border-subtle cursor-pointer shrink-0 text-xs transition-colors"
          >
            <Search className="w-3.5 h-3.5 text-secondary shrink-0" strokeWidth={1.75} />
            <span className="hidden min-[1440px]:inline text-secondary font-medium">Search</span>
            <kbd className="hidden min-[1440px]:inline px-1.5 py-0.5 rounded-full bg-elevated border border-subtle font-mono text-[10px] text-muted">
              Ctrl+K
            </kbd>
          </button>
        ) : (
          <>
            <button
              type="button"
              data-testid="navbar-search-icon-btn"
              onClick={() =>
                window.dispatchEvent(new CustomEvent('dataanalytix:open-command-palette'))
              }
              title="Search pages & data (Ctrl+K)"
              aria-label="Search pages and data"
              className="hidden md:inline-flex min-[1400px]:hidden items-center justify-center p-2 rounded-full bg-card hover:bg-elevated border border-subtle cursor-pointer shrink-0"
            >
              <Search className="w-4 h-4 text-secondary" strokeWidth={1.75} />
            </button>

            <div
              data-testid="navbar-search-box"
              className="hidden min-[1400px]:flex items-center relative w-44 2xl:w-52 shrink-0"
            >
              <Search className="w-3.5 h-3.5 absolute left-3 pointer-events-none z-10 text-secondary" />
              <input
                type="text"
                placeholder="Search..."
                value={filters.searchQuery}
                onChange={(e) => setFilters((prev) => ({ ...prev, searchQuery: e.target.value }))}
                className="w-full text-xs pl-8 pr-12 py-1.5 rounded-full bg-input border border-subtle text-primary placeholder:text-muted transition-colors focus:outline-none"
              />
              {filters.searchQuery ? (
                <button
                  type="button"
                  onClick={() => setFilters((prev) => ({ ...prev, searchQuery: '' }))}
                  className="absolute right-2.5 text-xs p-0.5 rounded transition-colors z-10 text-muted hover:text-primary"
                  aria-label="Clear search"
                >
                  ×
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    window.dispatchEvent(new CustomEvent('dataanalytix:open-command-palette'))
                  }
                  title="Open Command Palette (Ctrl+K)"
                  aria-label="Open Command Palette"
                  className="absolute right-1.5 px-1.5 py-0.5 rounded-full bg-card border border-subtle font-mono text-[10px] text-muted hover:text-primary cursor-pointer"
                >
                  Ctrl+K
                </button>
              )}
            </div>
          </>
        )}

        {/* Mobile single-button theme switcher (<640px) with >=44px touch target */}
        <button
          type="button"
          onClick={() => setThemeMode(isLight ? 'dark' : 'light')}
          className="sm:hidden min-w-[44px] min-h-[44px] p-2 rounded-full bg-card hover:bg-elevated border border-subtle flex items-center justify-center cursor-pointer shrink-0"
          title={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
          aria-label={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
        >
          {isLight ? (
            <Moon className="w-4 h-4 text-primary shrink-0" strokeWidth={1.75} />
          ) : (
            <Sun className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} />
          )}
        </button>

        {/* Desktop/Tablet Light & Dark Mode segmented switcher (>=640px) */}
        <div
          className="hidden sm:flex items-center p-0.5 rounded-full bg-card border border-subtle shrink-0"
          role="group"
          aria-label="Theme mode switcher"
        >
          <button
            type="button"
            onClick={() => setThemeMode('light')}
            className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isLight
                ? 'bg-accent text-on-accent font-semibold'
                : 'text-secondary hover:text-primary hover:bg-elevated'
            }`}
            title="Switch to light mode"
            aria-label="Switch to Light Mode"
            aria-pressed={isLight}
          >
            <Sun className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
            <span className="hidden 2xl:inline text-xs">Light</span>
          </button>

          <button
            type="button"
            onClick={() => setThemeMode('dark')}
            className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              !isLight
                ? 'bg-accent text-on-accent font-semibold'
                : 'text-muted hover:text-primary hover:bg-elevated'
            }`}
            title="Switch to dark mode"
            aria-label="Switch to Dark Mode"
            aria-pressed={!isLight}
          >
            <Moon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
            <span className="hidden 2xl:inline text-xs">Dark</span>
          </button>
        </div>

        {/* Theme Studio Palette Button (Popover portaled to document.body at z-layer-popover) */}
        {flags.unifiedTheme && (
          <div className="relative shrink-0">
            <button
              ref={themeBtnRef}
              type="button"
              data-testid="navbar-theme-studio-btn"
              onClick={() => {
                const next = !isThemeStudioOpen;
                if (next) setThemeCoords(computeCoords(themeBtnRef.current));
                setIsThemeStudioOpen(next);
                setIsNotificationsOpen(false);
              }}
              aria-expanded={isThemeStudioOpen}
              aria-label="Open Theme Studio"
              title="Theme Studio — Customize accent, radius & density"
              className={`min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors border ${
                isThemeStudioOpen
                  ? 'bg-accent text-on-accent border-transparent font-semibold'
                  : 'bg-card hover:bg-elevated border-subtle text-secondary hover:text-primary'
              }`}
            >
              <Palette className="w-3.5 h-3.5 text-current shrink-0" strokeWidth={1.75} />
              <span className="hidden 2xl:inline">Theme</span>
            </button>
          </div>
        )}

        {/* Notifications Button (Popover portaled to document.body at z-layer-popover) */}
        {isNewLookActive && (
          <div className="relative hidden sm:block shrink-0">
            <button
              ref={notifBtnRef}
              type="button"
              data-testid="navbar-notifications-btn"
              onClick={() => {
                const next = !isNotificationsOpen;
                if (next) setNotifCoords(computeCoords(notifBtnRef.current));
                setIsNotificationsOpen(next);
                setIsThemeStudioOpen(false);
              }}
              aria-expanded={isNotificationsOpen}
              aria-label="Notifications and Dataset Alerts"
              title="Dataset notifications & quality alerts"
              className={`relative p-2 rounded-full border cursor-pointer transition-colors ${
                isNotificationsOpen
                  ? 'bg-accent text-on-accent border-transparent'
                  : 'bg-card hover:bg-elevated border-subtle text-secondary hover:text-primary'
              }`}
            >
              <Bell className="w-3.5 h-3.5" strokeWidth={1.75} />
              {issueCount > 0 && !isNotificationsOpen && (
                <span className="w-2 h-2 rounded-full bg-accent absolute top-1 right-1" />
              )}
            </button>
          </div>
        )}

        {/* Switch to Classic / Modern Toggle */}
        <button
          type="button"
          data-testid="navbar-switch-classic"
          onClick={handleToggleClassicModern}
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-card hover:bg-elevated border border-subtle text-xs font-medium text-secondary hover:text-primary cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          title={
            isNewLookActive
              ? 'Switch to Classic interface and persist in localStorage'
              : 'Switch to Modern default interface'
          }
          aria-label={isNewLookActive ? 'Switch to Classic' : 'Switch to Modern'}
        >
          <span className="w-2 h-2 rounded-full shrink-0 bg-accent" />
          <span className="hidden 2xl:inline">
            {isNewLookActive ? 'Switch to Classic' : 'Switch to Modern'}
          </span>
          <span className="2xl:hidden">{isNewLookActive ? 'Classic' : 'Modern'}</span>
        </button>

        {/* How to Use Platform Guide Button */}
        <div className="hidden md:block shrink-0">
          <Tooltip
            side="bottom"
            title="Platform Guide & Manual"
            tag="Documentation"
            className="w-auto"
            content="Open the complete module directory, downloadable PDF/PPTX guide, and lifecycle steps."
          >
            <button
              type="button"
              onClick={() => setCurrentTab('how_to_use')}
              aria-label="How to Use"
              className={`flex items-center gap-1.5 p-2 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                currentTab === 'how_to_use'
                  ? 'bg-accent text-on-accent border-transparent'
                  : 'bg-card hover:bg-elevated border-subtle text-secondary hover:text-primary'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
            </button>
          </Tooltip>
        </div>

        {/* Quality Score Indicator (2xl+) */}
        <div className="hidden 2xl:block shrink-0">
          <Tooltip
            side="bottom"
            title="Data Quality Audit"
            tag="Governance"
            className="w-auto"
            content="Real-time data health score evaluating completeness, uniqueness, validity, and consistency."
          >
            <button
              type="button"
              onClick={() => setCurrentTab('quality')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-card hover:bg-elevated border border-subtle text-xs cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} />
              <span className="font-semibold tabular-nums text-primary">{qualityReport.overallScore}%</span>
            </button>
          </Tooltip>
        </div>

        {/* Presentation Mode Toggle (2xl+) */}
        <div className="hidden 2xl:block shrink-0">
          <Tooltip
            side="bottom"
            title={isPresentationMode ? 'Exit Presentation View' : 'Full-Screen Presentation'}
            tag="Boardroom"
            className="w-auto"
            content="Expands dashboards to full viewport, hiding sidebars and headers for clean executive presentations."
          >
            <button
              type="button"
              onClick={() => setIsPresentationMode(!isPresentationMode)}
              className={`p-2 rounded-full cursor-pointer shrink-0 border transition-colors ${
                isPresentationMode
                  ? 'bg-accent text-on-accent border-transparent'
                  : 'bg-card hover:bg-elevated border-subtle text-secondary hover:text-primary'
              }`}
              aria-label="Toggle Presentation Mode"
            >
              {isPresentationMode ? (
                <Minimize2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              )}
            </button>
          </Tooltip>
        </div>

        {/* Quick Upload CTA */}
        <Tooltip
          side="bottom"
          title="Data Ingestion"
          tag="Intake"
          className="w-auto"
          content="Upload custom CSV, Excel (XLSX), or JSON files or switch to demo datasets."
        >
          <button
            type="button"
            onClick={() => setCurrentTab('upload')}
            className="bg-accent text-on-accent hover:opacity-95 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full font-semibold text-xs cursor-pointer whitespace-nowrap shrink-0 transition-opacity"
            aria-label="Upload Data"
          >
            <UploadCloud className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
            <span className="hidden xl:inline whitespace-nowrap">Upload</span>
          </button>
        </Tooltip>

        {/* Export Center CTA (2xl+) */}
        <div className="hidden 2xl:block shrink-0">
          <Tooltip
            side="bottom"
            title="Production Export Center"
            tag="Handoff"
            className="w-auto"
            content="Download executive PDF/PPTX reports, Excel workbooks, SQL, Python, and Power BI packages."
          >
            <button
              type="button"
              onClick={() => setCurrentTab('export_center')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-card hover:bg-elevated border border-subtle text-xs text-secondary hover:text-primary cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              aria-label="Export"
            >
              <DownloadCloud className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} />
              <span>Export</span>
            </button>
          </Tooltip>
        </div>

        {/* User Avatar Button */}
        <Tooltip
          side="bottom"
          title={
            currentUser
              ? currentUser.displayName || currentUser.email || 'Cloud Account'
              : isGuestMode
              ? 'Guest Demo Session'
              : 'Cloud Account'
          }
          tag={currentUser ? 'Connected' : isGuestMode ? 'Demo' : 'Sign In'}
          className="w-auto"
          content={
            currentUser
              ? 'Manage cloud profile, view sync status, or sign out.'
              : isGuestMode
              ? 'You are in Guest Demo mode. Click to sign in or create an account.'
              : 'Sign in to sync and persist your dashboards.'
          }
        >
          <button
            type="button"
            data-testid="navbar-user-avatar-btn"
            onClick={() => setIsAuthModalOpen(true)}
            className="bg-card hover:bg-elevated border border-subtle min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium text-primary cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            aria-label={
              currentUser
                ? currentUser.displayName?.split(' ')[0] || 'My Account'
                : isGuestMode
                ? 'Guest Demo'
                : 'Sign In'
            }
          >
            {currentUser?.photoURL ? (
              <img
                src={currentUser.photoURL}
                alt="Profile"
                className="w-5 h-5 rounded-full border border-subtle shrink-0"
              />
            ) : (
              <span className="w-5 h-5 rounded-full bg-accent text-on-accent text-[10px] font-bold inline-flex items-center justify-center shrink-0">
                {userInitials}
              </span>
            )}
            <span className="hidden xl:inline max-w-[76px] truncate whitespace-nowrap">
              {currentUser
                ? currentUser.displayName?.split(' ')[0] || 'My Account'
                : isGuestMode
                ? 'Guest'
                : 'Sign in'}
            </span>
          </button>
        </Tooltip>
      </div>

      {/* Portaled Theme Studio Popover (z-layer-popover: ALWAYS above sticky filter bars) */}
      {isThemeStudioOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={themePopoverRef}
            data-testid="navbar-theme-studio-popover"
            role="dialog"
            aria-label="Theme Studio"
            style={{
              top: `${themeCoords.top}px`,
              right: `${themeCoords.right}px`,
            }}
            className="fixed z-layer-popover w-[calc(100vw-1rem)] max-w-[440px] sm:w-[440px] max-h-[calc(100vh-5rem)] overflow-y-auto rounded-[var(--radius-card)] bg-card border border-strong shadow-[var(--shadow-popover)]"
          >
            <ThemeStudioPanel
              compact
              onClose={() => setIsThemeStudioOpen(false)}
            />
          </div>,
          document.body
        )}

      {/* Portaled Notifications Popover (z-layer-popover: ALWAYS above sticky filter bars) */}
      {isNotificationsOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={notifPopoverRef}
            data-testid="navbar-notifications-popover"
            role="dialog"
            aria-label="Workspace alerts"
            style={{
              top: `${notifCoords.top}px`,
              right: `${notifCoords.right}px`,
            }}
            className="fixed z-layer-popover w-[calc(100vw-1rem)] max-w-[340px] sm:w-80 rounded-[var(--radius-card)] bg-card border border-strong shadow-[var(--shadow-popover)] p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-primary">Workspace alerts</span>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono tabular-nums text-accent">
                  Quality {qualityReport.overallScore}%
                </span>
                <button
                  type="button"
                  data-testid="navbar-notifications-close-btn"
                  onClick={() => setIsNotificationsOpen(false)}
                  aria-label="Close workspace alerts"
                  className="p-1 rounded-full text-secondary hover:text-primary hover:bg-elevated cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
            </div>
            <div className="space-y-1.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setIsNotificationsOpen(false);
                  setCurrentTab('quality');
                }}
                className="w-full text-left p-3 rounded-2xl bg-elevated hover:bg-card-hover border border-subtle flex items-start gap-2.5 cursor-pointer transition-colors"
              >
                {issueCount > 0 ? (
                  <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" strokeWidth={1.75} />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" strokeWidth={1.75} />
                )}
                <div>
                  <div className="font-semibold text-primary">
                    {issueCount > 0
                      ? `${issueCount} data quality finding${issueCount === 1 ? '' : 's'} detected`
                      : 'Dataset passed all quality checks'}
                  </div>
                  <div className="text-xs text-secondary mt-0.5">
                    Open Data Quality Auditor to review
                  </div>
                </div>
              </button>
            </div>
          </div>,
          document.body
        )}
    </header>
  );
};

