'use client';

import { createContext, useContext, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import Topbar from '../organisms/Topbar';
import { useSidebarCollapsed } from '@/hooks/useSidebarCollapsed';

interface LayoutContextType {
  isSidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
}

const LayoutContext = createContext<LayoutContextType>({
  isSidebarCollapsed: false,
  setSidebarCollapsed: () => {},
});

export const useLayout = () => useContext(LayoutContext);

function resolveAccentContext(pathname: string): string {
  const match = pathname.match(/^\/(?:explore|content)\/([^/]+)/);
  if (match?.[1]) {
    return match[1];
  }
  if (pathname.startsWith('/person')) return 'person';
  if (pathname.startsWith('/company')) return 'company';
  return 'movie';
}

export default function LayoutWrapper({ children }: { children: React.ReactNode }) {
  const [isSidebarCollapsed, setSidebarCollapsed] = useSidebarCollapsed();
  const pathname = usePathname();
  const t = useTranslations('Accessibility');

  const noPaddingPaths = ['/content', '/person', '/company', '/explore', '/profile'];
  const isPathOrChildRoute = (path: string) => pathname === path || pathname.startsWith(`${path}/`);
  const hasNoPadding = noPaddingPaths.some(isPathOrChildRoute);
  const isAuthPage = isPathOrChildRoute('/auth');

  // Contextual Dynamic Accent per route (Section 1.2 & 2.2)
  useEffect(() => {
    const accent = resolveAccentContext(pathname);
    document.documentElement.dataset.accent = accent;
  }, [pathname]);

  return (
    <LayoutContext.Provider value={{ isSidebarCollapsed, setSidebarCollapsed }}>
      <a className="skip-link" href="#main-content">
        {t('skipToMain')}
      </a>
      {!isAuthPage && <Topbar />}
      <main
        id="main-content"
        tabIndex={-1}
        className={`bb-main overflow-x-hidden ${isAuthPage ? 'bb-main--fullscreen' : ''}`}
      >
        <div className={hasNoPadding || isAuthPage ? '' : 'page-shell'}>{children}</div>
      </main>
    </LayoutContext.Provider>
  );
}
