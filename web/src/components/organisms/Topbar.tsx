'use client';

import {
  type ComponentType,
  type FormEvent,
  type SVGProps,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { Route } from 'next';
import { useTranslations } from 'next-intl';
import {
  ChevronDown,
  Compass,
  Dice5,
  Disc3,
  Drama,
  LogOut,
  Menu,
  Mic2,
  Network,
  Search,
  Sliders,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useGlobalSettings } from '@/contexts/GlobalSettingsContext';
import { useUserPreferences } from '@/hooks/useUserPreferences';
import { useUnreadNotificationsCount } from '@/features/notifications/hooks/useUnreadNotificationsCount';
import { useUnthankedRecommendationsCount } from '@/features/recommendations/hooks/useUnthankedRecommendationsCount';
import { usePendingContentRequestsCount } from '@/features/admin/hooks/usePendingContentRequestsCount';
import {
  BellIcon,
  BookIcon,
  BuildingIcon,
  ClockIcon,
  DiscussionIcon,
  FilmIcon,
  GamepadIcon,
  InboxIcon,
  LeaderboardIcon,
  ListIcon,
  RequestIcon,
  SearchIcon,
  SettingsIcon,
  SparklesIcon,
  TrophyIcon,
  TvIcon,
  UserIcon,
} from '../atoms/icons/SidebarIcons';
import LanguageSwitcher from '../molecules/LanguageSwitcher';

type PolishMode = 'auto' | 'full' | 'lite';
type NavItem = {
  href: Route;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  label: string;
  typeId?: number;
  badge?: number;
};

const POLISH_KEY = 'bb-polish-mode';

function applyPolishMode(mode: PolishMode) {
  if (typeof window === 'undefined') return;
  const html = document.documentElement;
  if (mode === 'lite') {
    html.classList.add('lite');
  } else if (mode === 'full') {
    html.classList.remove('lite');
  } else {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lowCores = typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4;
    if (prefersReduced || lowCores) {
      html.classList.add('lite');
    } else {
      html.classList.remove('lite');
    }
  }
}

export default function Topbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isPrivileged, signOut } = useAuth();
  const t = useTranslations('Sidebar');
  const tMusic = useTranslations('Music');
  const { preferredContentTypes } = useUserPreferences();
  const { count: unreadNotifications } = useUnreadNotificationsCount();
  const { count: unthankedRecommendations } = useUnthankedRecommendationsCount();
  const { count: pendingContentRequests } = usePendingContentRequestsCount();
  const { settings } = useGlobalSettings();

  const [openMenu, setOpenMenu] = useState<'explore' | 'more' | 'profile' | 'polish' | null>(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const [polishMode, setPolishMode] = useState<PolishMode>('auto');

  const searchInputRef = useRef<HTMLInputElement>(null);
  const navRef = useRef<HTMLElement>(null);

  // Restore progressive polish mode
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(POLISH_KEY) as PolishMode | null;
      const mode: PolishMode = saved === 'full' || saved === 'lite' || saved === 'auto' ? saved : 'auto';
      setPolishMode(mode);
      applyPolishMode(mode);
    } catch {
      applyPolishMode('auto');
    }
  }, []);

  const handlePolishChange = (next: PolishMode) => {
    setPolishMode(next);
    applyPolishMode(next);
    try {
      window.localStorage.setItem(POLISH_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  // Global '/' shortcut to focus search pill
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setMobileSheetOpen(false);
        return;
      }
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Close popovers on outside click
  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [openMenu]);

  // Close menus on route change
  useEffect(() => {
    setOpenMenu(null);
    setMobileSheetOpen(false);
  }, [pathname]);

  const isActive = (path: string) => {
    if (path === '/') return pathname === '/';
    return pathname === path || pathname.startsWith(`${path}/`);
  };

  const isDenseRoute = pathname.startsWith('/explore') || pathname.startsWith('/admin');

  const allCategoryItems: NavItem[] = useMemo(
    () => [
      { href: '/explore/movie' as Route, icon: FilmIcon, label: t('movies'), typeId: 1 },
      { href: '/explore/tv' as Route, icon: TvIcon, label: t('tvShows'), typeId: 2 },
      { href: '/explore/game' as Route, icon: GamepadIcon, label: t('games'), typeId: 3 },
      ...(settings?.isBookEnabled !== false
        ? [{ href: '/explore/book' as Route, icon: BookIcon, label: t('books'), typeId: 4 }]
        : []),
      { href: '/explore/music' as Route, icon: Disc3, label: tMusic('category') },
      { href: '/explore/board-game' as Route, icon: Dice5, label: t('boardGames') },
      { href: '/explore/concert' as Route, icon: Mic2, label: t('concerts') },
      { href: '/explore/theater' as Route, icon: Drama, label: t('theaters') },
      { href: '/explore/person' as Route, icon: UserIcon, label: t('people') },
      { href: '/explore/company' as Route, icon: BuildingIcon, label: t('companies') },
    ],
    [settings?.isBookEnabled, t, tMusic]
  );

  const visibleCategoryItems = useMemo(
    () =>
      allCategoryItems.filter(
        (item) => !item.typeId || preferredContentTypes.includes(item.typeId)
      ),
    [allCategoryItems, preferredContentTypes]
  );

  // Top-level inline pills (up to 3 primary categories + Explore + Lists + Discussions)
  const quickCategoryPills = visibleCategoryItems.slice(0, 3);

  const otherNavItems: NavItem[] = useMemo(
    () => [
      { href: '/leaderboard' as Route, icon: LeaderboardIcon, label: t('leaderboard') },
      { href: '/lists/dynamic' as Route, icon: TrendingUp as any, label: t('dynamicLists') },
      { href: '/quiz' as Route, icon: TrophyIcon, label: t('quiz') },
      { href: '/movie-finder' as Route, icon: SearchIcon, label: t('movieFinder') },
      { href: '/citation-network' as Route, icon: Network as any, label: t('citationNetwork') },
    ],
    [t]
  );

  const userNavItems: NavItem[] = useMemo(
    () =>
      user
        ? [
            {
              href: '/recommended' as Route,
              icon: InboxIcon,
              label: t('recommended'),
              badge: unthankedRecommendations,
            },
            {
              href: '/notifications' as Route,
              icon: BellIcon,
              label: t('notifications'),
              badge: unreadNotifications,
            },
            { href: '/tv-tracker' as Route, icon: ClockIcon, label: t('episodeTracker') },
            { href: '/content-request' as Route, icon: RequestIcon, label: t('requestContent') },
            { href: '/settings' as Route, icon: SettingsIcon, label: t('settings') },
          ]
        : [],
    [user, t, unthankedRecommendations, unreadNotifications]
  );

  const adminNavItems: NavItem[] = useMemo(
    () =>
      user && (isPrivileged || user.isAdmin || user.isModerator)
        ? [
            { href: '/admin' as Route, icon: SparklesIcon, label: t('admin') },
            { href: '/add-content' as Route, icon: ListIcon, label: t('addContent') },
            {
              href: '/admin/content-requests' as Route,
              icon: InboxIcon,
              label: t('pendingRequests'),
              badge: pendingContentRequests,
            },
            {
              href: '/admin/activity' as Route,
              icon: ClockIcon,
              label: t('activityLogs') || 'Activity Logs',
            },
          ]
        : [],
    [user, isPrivileged, t, pendingContentRequests]
  );

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = searchValue.trim();
    if (!q) {
      router.push('/explore');
      return;
    }
    const exploreMatch = pathname.match(/^\/explore\/([^/]+)/);
    const targetType = exploreMatch?.[1] || 'movie';
    router.push(`/explore/${targetType}?q=${encodeURIComponent(q)}` as Route);
  };

  const handleLogout = async () => {
    setOpenMenu(null);
    setMobileSheetOpen(false);
    await signOut();
    router.push('/');
  };

  const totalAccountAlerts = unreadNotifications + unthankedRecommendations + pendingContentRequests;

  return (
    <>
      <header
        ref={navRef}
        className={`bb-topbar ${isDenseRoute ? 'bb-topbar--dense' : ''}`}
      >
        <div className="bb-topbar-inner">
          {/* Left Block: Brand + Horizontal Navigation Pills */}
          <div className="flex items-center gap-2 min-w-0">
            <Link
              href="/"
              className="flex items-center gap-2.5 pr-2 shrink-0 group focus-visible:outline-2"
              aria-label="Blackbox Home"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-[var(--r-sm)] bg-[var(--surface-2)] shadow-[var(--hairline)] transition-transform duration-300 group-hover:scale-105">
                <Image src="/icon.svg" alt="Blackbox" width={28} height={28} unoptimized />
              </span>
              <span className="hidden sm:inline text-[17px] font-bold tracking-[-0.025em] text-[var(--fg)]">
                Blackbox
              </span>
            </Link>

            {/* Primary Horizontal Nav (Desktop) */}
            <nav className="hidden lg:flex items-center gap-1" aria-label={t('sections.content')}>
              {quickCategoryPills.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`bb-nav-pill ${isActive(item.href) ? 'is-active' : ''}`}
                  aria-current={isActive(item.href) ? 'page' : undefined}
                >
                  <item.icon className="w-[18px] h-[18px] shrink-0" />
                  <span>{item.label}</span>
                </Link>
              ))}

              {/* Explore Mega Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === 'explore' ? null : 'explore')}
                  className={`bb-nav-pill ${
                    openMenu === 'explore' || pathname === '/explore' ? 'is-active' : ''
                  }`}
                  aria-expanded={openMenu === 'explore'}
                  aria-haspopup="menu"
                >
                  <Compass className="w-[18px] h-[18px] shrink-0" />
                  <span>{t('sections.content')}</span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-200 ${
                      openMenu === 'explore' ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {openMenu === 'explore' && (
                  <div
                    role="menu"
                    className="bb-menu absolute left-0 top-[calc(100%+10px)] w-[360px] p-3 grid grid-cols-2 gap-1.5"
                  >
                    {visibleCategoryItems.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        role="menuitem"
                        className={`flex items-center gap-2.5 px-3 py-2.5 rounded-[var(--r-sm)] text-[14.3px] font-semibold transition-colors ${
                          isActive(item.href)
                            ? 'bg-[var(--on)] text-[var(--on-in)]'
                            : 'text-[var(--fg-2)] hover:bg-white/[0.07] hover:text-[var(--fg)]'
                        }`}
                      >
                        <item.icon className="w-[18px] h-[18px] shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    ))}
                    <Link
                      href="/explore"
                      role="menuitem"
                      className="col-span-2 mt-1 flex items-center justify-between px-3 py-2.5 rounded-[var(--r-sm)] bg-white/[0.05] text-[13.2px] font-semibold text-[var(--on-in)] hover:bg-white/[0.1] transition-colors"
                    >
                      <span>{t('sections.content')} — Hub</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                )}
              </div>

              <Link
                href="/lists"
                className={`bb-nav-pill ${isActive('/lists') ? 'is-active' : ''}`}
                aria-current={isActive('/lists') ? 'page' : undefined}
              >
                <ListIcon className="w-[18px] h-[18px] shrink-0" />
                <span>{t('lists')}</span>
              </Link>

              <Link
                href="/discussions"
                className={`bb-nav-pill ${isActive('/discussions') ? 'is-active' : ''}`}
                aria-current={isActive('/discussions') ? 'page' : undefined}
              >
                <DiscussionIcon className="w-[18px] h-[18px] shrink-0" />
                <span>{t('discussions')}</span>
              </Link>

              {/* More Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === 'more' ? null : 'more')}
                  className={`bb-nav-pill ${
                    openMenu === 'more' ||
                    otherNavItems.some((item) => isActive(item.href))
                      ? 'is-active'
                      : ''
                  }`}
                  aria-expanded={openMenu === 'more'}
                  aria-haspopup="menu"
                >
                  <span>{t('sections.other')}</span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-200 ${
                      openMenu === 'more' ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {openMenu === 'more' && (
                  <div
                    role="menu"
                    className="bb-menu absolute left-0 top-[calc(100%+10px)] w-[240px] p-2 flex flex-col gap-1"
                  >
                    {otherNavItems.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        role="menuitem"
                        className={`flex items-center gap-2.5 px-3 py-2.5 rounded-[var(--r-sm)] text-[14.3px] font-semibold transition-colors ${
                          isActive(item.href)
                            ? 'bg-[var(--on)] text-[var(--on-in)]'
                            : 'text-[var(--fg-2)] hover:bg-white/[0.07] hover:text-[var(--fg)]'
                        }`}
                      >
                        <item.icon className="w-[18px] h-[18px] shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </nav>
          </div>

          {/* Right Block: Search Pill + Polish Mode + Language + Notifications + Profile */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Pill Search Box (352px × 44px on wide screens) */}
            <form
              onSubmit={handleSearchSubmit}
              className="bb-search-pill hidden md:flex w-[220px] xl:w-[320px]"
              role="search"
            >
              <Search
                className="w-[17px] h-[17px] text-[var(--fg-3)] absolute left-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                placeholder={`${t('movieFinder')}...`}
                className="bb-search-input"
                aria-label={t('movieFinder')}
              />
              <span className="bb-kbd-badge absolute right-2.5" aria-hidden="true">
                /
              </span>
            </form>

            {/* Quick Polish / Performance Toggle (Full / Lite / Auto) */}
            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'polish' ? null : 'polish')}
                className={`bb-icon-btn ${openMenu === 'polish' ? 'is-active' : ''}`}
                aria-label="Visual Polish Mode"
                title={`Visual Mode: ${polishMode}`}
              >
                <Sliders className="w-[18px] h-[18px]" />
              </button>

              {openMenu === 'polish' && (
                <div className="bb-menu absolute right-0 top-[calc(100%+10px)] w-[250px] p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[13.2px] font-semibold text-[var(--fg)]">
                      Visual Effects
                    </span>
                    <span className="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--on-in)]">
                      {polishMode}
                    </span>
                  </div>
                  <div className="bb-seg w-full">
                    {(['full', 'auto', 'lite'] as PolishMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => handlePolishChange(mode)}
                        aria-pressed={polishMode === mode}
                        className="bb-seg__opt flex-1 capitalize"
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                  <div className="pt-2 border-t border-[var(--line)]">
                    <LanguageSwitcher />
                  </div>
                </div>
              )}
            </div>

            {/* Notifications Bell */}
            {user && (
              <Link
                href="/notifications"
                className={`bb-icon-btn relative ${isActive('/notifications') ? 'is-active' : ''}`}
                aria-label={t('notifications')}
              >
                <BellIcon className="w-[19px] h-[19px]" />
                {unreadNotifications > 0 && (
                  <span className="tabular absolute -top-0.5 -right-0.5 min-w-[19px] h-[19px] px-1 rounded-full bg-[var(--danger)] text-[var(--on-accent)] text-[11px] font-bold flex items-center justify-center">
                    {unreadNotifications > 99 ? '99+' : unreadNotifications}
                  </span>
                )}
              </Link>
            )}

            {/* Profile Avatar Popover or Sign In CTA */}
            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === 'profile' ? null : 'profile')}
                  className="relative flex h-[44px] w-[44px] items-center justify-center rounded-full bg-[var(--surface-2)] shadow-[var(--hairline)] overflow-hidden transition-transform duration-200 hover:scale-105 focus-visible:outline-2"
                  aria-label={user.username || t('mobile.profile')}
                  aria-expanded={openMenu === 'profile'}
                >
                  {user.picturePath ? (
                    <Image
                      src={user.picturePath}
                      alt=""
                      width={44}
                      height={44}
                      unoptimized
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-[15px] font-bold text-[var(--accent)]">
                      {(user.username || user.email || 'U').charAt(0).toUpperCase()}
                    </span>
                  )}
                  {totalAccountAlerts > 0 && (
                    <span className="absolute bottom-0.5 right-0.5 h-2.5 w-2.5 rounded-full bg-[var(--accent)] ring-2 ring-[var(--bg)]" />
                  )}
                </button>

                {openMenu === 'profile' && (
                  <div
                    role="menu"
                    className="bb-menu absolute right-0 top-[calc(100%+10px)] w-[272px] p-2.5 space-y-1"
                  >
                    <Link
                      href={`/profile/${user.username}` as Route}
                      role="menuitem"
                      className="flex items-center gap-3 p-2.5 rounded-[var(--r-sm)] bg-white/[0.04] hover:bg-white/[0.09] transition-colors"
                    >
                      <div className="h-10 w-10 rounded-full bg-[var(--surface-3)] overflow-hidden flex items-center justify-center shrink-0">
                        {user.picturePath ? (
                          <Image
                            src={user.picturePath}
                            alt=""
                            width={40}
                            height={40}
                            unoptimized
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="font-bold text-[var(--accent)]">
                            {(user.username || 'U').charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[14.3px] font-semibold text-[var(--fg)] truncate">
                          {user.username || user.email?.split('@')[0]}
                        </p>
                        <p className="text-[12.1px] text-[var(--fg-3)] truncate">
                          {t('mobile.profile')}
                        </p>
                      </div>
                    </Link>

                    <div className="my-1.5 h-px bg-[var(--line)]" />

                    {userNavItems.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        role="menuitem"
                        className={`flex items-center justify-between px-3 py-2 rounded-[var(--r-sm)] text-[14.3px] font-medium transition-colors ${
                          isActive(item.href)
                            ? 'bg-[var(--on)] text-[var(--on-in)]'
                            : 'text-[var(--fg-2)] hover:bg-white/[0.07] hover:text-[var(--fg)]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          <item.icon className="w-[18px] h-[18px] shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.badge && item.badge > 0 ? (
                          <span className="tabular px-2 py-0.5 rounded-full bg-[var(--danger-bg)] text-[var(--danger)] text-[11.5px] font-bold">
                            {item.badge}
                          </span>
                        ) : null}
                      </Link>
                    ))}

                    {adminNavItems.length > 0 && (
                      <>
                        <div className="my-1.5 h-px bg-[var(--line)]" />
                        <div className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-3)] flex items-center gap-1.5">
                          <Sparkles className="w-3 h-3 text-[var(--accent)]" />
                          <span>{t('sections.management')}</span>
                        </div>
                        {adminNavItems.map((item) => (
                          <Link
                            key={item.href}
                            href={item.href}
                            role="menuitem"
                            className={`flex items-center justify-between px-3 py-2 rounded-[var(--r-sm)] text-[14.3px] font-medium transition-colors ${
                              isActive(item.href)
                                ? 'bg-[var(--on)] text-[var(--on-in)]'
                                : 'text-[var(--fg-2)] hover:bg-white/[0.07] hover:text-[var(--fg)]'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 truncate">
                              <item.icon className="w-[18px] h-[18px] shrink-0" />
                              <span className="truncate">{item.label}</span>
                            </span>
                            {item.badge && item.badge > 0 ? (
                              <span className="tabular px-2 py-0.5 rounded-full bg-[var(--danger-bg)] text-[var(--danger)] text-[11.5px] font-bold">
                                {item.badge}
                              </span>
                            ) : null}
                          </Link>
                        ))}
                      </>
                    )}

                    <div className="my-1.5 h-px bg-[var(--line)]" />

                    <button
                      type="button"
                      onClick={handleLogout}
                      role="menuitem"
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[var(--r-sm)] text-[14.3px] font-semibold text-[var(--danger)] hover:bg-[var(--danger-bg)] transition-colors"
                    >
                      <LogOut className="w-[18px] h-[18px]" />
                      <span>{t('actions.logout')}</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link href="/auth/login" className="bb-btn bb-btn--sm bb-btn--primary">
                {t('actions.login')}
              </Link>
            )}

            {/* Mobile Menu Trigger */}
            <button
              type="button"
              onClick={() => setMobileSheetOpen(true)}
              className="bb-icon-btn lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Sheet Navigation (Section 7.6) */}
      {mobileSheetOpen && (
        <div className="lg:hidden">
          <div
            className="bb-sheet-backdrop"
            onClick={() => setMobileSheetOpen(false)}
            aria-hidden="true"
          />
          <div className="bb-sheet" role="dialog" aria-modal="true" aria-label={t('mobile.navigation')}>
            <div className="bb-sheet-handle" />

            <div className="flex items-center justify-between mb-4">
              <span className="text-[18px] font-bold tracking-[-0.02em] text-[var(--fg)]">
                Blackbox
              </span>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="bb-icon-btn !w-9 !h-9"
                aria-label="Close menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mobile Search */}
            <form onSubmit={handleSearchSubmit} className="bb-search-pill !max-w-none mb-5">
              <Search
                className="w-[17px] h-[17px] text-[var(--fg-3)] absolute left-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                placeholder={`${t('movieFinder')}...`}
                className="bb-search-input"
              />
            </form>

            {/* Categories Grid */}
            <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--fg-3)] mb-2">
              {t('sections.content')}
            </p>
            <div className="grid grid-cols-2 gap-2 mb-5">
              {visibleCategoryItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 px-3.5 py-3 rounded-[var(--r-sm)] text-[14.3px] font-semibold transition-colors ${
                    isActive(item.href)
                      ? 'bg-[var(--on)] text-[var(--on-in)]'
                      : 'bg-white/[0.05] text-[var(--fg-2)]'
                  }`}
                >
                  <item.icon className="w-[18px] h-[18px] shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              ))}
              <Link
                href="/lists"
                className={`flex items-center gap-2.5 px-3.5 py-3 rounded-[var(--r-sm)] text-[14.3px] font-semibold ${
                  isActive('/lists') ? 'bg-[var(--on)] text-[var(--on-in)]' : 'bg-white/[0.05] text-[var(--fg-2)]'
                }`}
              >
                <ListIcon className="w-[18px] h-[18px] shrink-0" />
                <span>{t('lists')}</span>
              </Link>
              <Link
                href="/discussions"
                className={`flex items-center gap-2.5 px-3.5 py-3 rounded-[var(--r-sm)] text-[14.3px] font-semibold ${
                  isActive('/discussions')
                    ? 'bg-[var(--on)] text-[var(--on-in)]'
                    : 'bg-white/[0.05] text-[var(--fg-2)]'
                }`}
              >
                <DiscussionIcon className="w-[18px] h-[18px] shrink-0" />
                <span>{t('discussions')}</span>
              </Link>
            </div>

            {/* Other Links */}
            <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--fg-3)] mb-2">
              {t('sections.other')}
            </p>
            <div className="grid grid-cols-2 gap-2 mb-5">
              {otherNavItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-[var(--r-sm)] text-[14px] font-medium ${
                    isActive(item.href)
                      ? 'bg-[var(--on)] text-[var(--on-in)]'
                      : 'bg-white/[0.04] text-[var(--fg-2)]'
                  }`}
                >
                  <item.icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              ))}
            </div>

            {/* Polish & Language */}
            <div className="pt-4 border-t border-[var(--line)] flex items-center justify-between gap-3">
              <div className="bb-seg">
                {(['full', 'auto', 'lite'] as PolishMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => handlePolishChange(mode)}
                    aria-pressed={polishMode === mode}
                    className="bb-seg__opt !h-9 !px-3 capitalize"
                  >
                    {mode}
                  </button>
                ))}
              </div>
              <LanguageSwitcher />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
