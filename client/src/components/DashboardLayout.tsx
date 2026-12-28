import { useAuth } from "@/_core/hooks/useAuth";
import { usePreviewMode } from "@/contexts/PreviewContext";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { useIsMobile } from "@/hooks/useMobile";
import { readOfflineSetQueue, removeOfflineSetById } from "@/lib/offlineQueue";
import { trpc } from "@/lib/trpc";
import {
  Activity,
  Bell,
  CalendarDays,
  Compass,
  Dumbbell,
  Flame,
  Home as HomeIcon,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  Settings2,
  TrendingUp,
  UserRound,
  WifiOff,
  Zap,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { CSSProperties, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import { DashboardLayoutSkeleton } from "./DashboardLayoutSkeleton";
import AuthEntry from "./AuthEntry";

const menuSections = [
  {
    label: "Training",
    items: [
      { icon: LayoutDashboard, label: "Dashboard", path: "/" },
      { icon: Activity, label: "Today's workout", path: "/workout" },
      { icon: Compass, label: "Recommendations", path: "/recommendations" },
      { icon: MessageSquareText, label: "Coach", path: "/assistant" },
    ],
  },
  {
    label: "Analytics",
    items: [
      { icon: TrendingUp, label: "Progress", path: "/progress" },
      { icon: CalendarDays, label: "History", path: "/history" },
      { icon: Dumbbell, label: "Exercises", path: "/exercises" },
      { icon: Flame, label: "Consistency", path: "/consistency" },
    ],
  },
  {
    label: "Account",
    items: [
      { icon: Bell, label: "Notifications", path: "/notifications" },
      { icon: UserRound, label: "Profile", path: "/profile" },
      { icon: Settings2, label: "Settings", path: "/settings" },
    ],
  },
];

const allMenuItems = menuSections.flatMap(section => section.items);

const SIDEBAR_WIDTH_KEY = "sidebar-width";
const DEFAULT_WIDTH = 248;
const MIN_WIDTH = 220;
const MAX_WIDTH = 340;

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = localStorage.getItem(SIDEBAR_WIDTH_KEY);
    return saved ? parseInt(saved, 10) : DEFAULT_WIDTH;
  });
  const { loading, user } = useAuth();
  const {
    isPreviewMode,
    enterPreview,
    exitPreview,
    isAuthModalOpen,
    openAuthModal,
    closeAuthModal,
    hasDismissedWelcomeAuth,
    markWelcomeAuthDismissed,
  } = usePreviewMode();
  const [location, setLocation] = useLocation();
  const landedOnHomeRef = useRef(location === "/");

  useEffect(() => {
    localStorage.setItem(SIDEBAR_WIDTH_KEY, sidebarWidth.toString());
  }, [sidebarWidth]);

  useEffect(() => {
    if (loading) return;

    if (user) {
      if (isPreviewMode) exitPreview();
      if (isAuthModalOpen) closeAuthModal();
      return;
    }

    if (!isPreviewMode) {
      enterPreview();
    }

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.has("auth_error") || params.get("auth") === "open") {
        openAuthModal();
        return;
      }
    }

    if (
      landedOnHomeRef.current &&
      location === "/" &&
      !hasDismissedWelcomeAuth
    ) {
      openAuthModal();
      markWelcomeAuthDismissed();
    }
  }, [
    loading,
    user,
    isPreviewMode,
    enterPreview,
    exitPreview,
    isAuthModalOpen,
    openAuthModal,
    closeAuthModal,
    hasDismissedWelcomeAuth,
    markWelcomeAuthDismissed,
    location,
  ]);

  if (loading && !isPreviewMode) {
    return <DashboardLayoutSkeleton />;
  }

  return (
    <SidebarProvider
      defaultOpen={false}
      style={
        {
          "--sidebar-width": `${sidebarWidth}px`,
        } as CSSProperties
      }
    >
      <DashboardLayoutContent
        setSidebarWidth={setSidebarWidth}
        isSandboxBanner={!user}
        onOpenAuth={openAuthModal}
      >
        {children}
      </DashboardLayoutContent>

      <Dialog
        open={isAuthModalOpen}
        onOpenChange={open => (open ? openAuthModal() : closeAuthModal())}
      >
        <DialogContent className="max-h-[92vh] overflow-y-auto rounded-[24px] border-white/10 bg-[#17191e] p-5 text-[#f4f4f5] sm:max-w-[440px] sm:p-6">
          <DialogTitle className="sr-only">
            Sign in or create account
          </DialogTitle>
          <DialogDescription className="sr-only">
            Sign in with Google, Apple, email, or phone verification, or dismiss
            to explore exercises and workouts as a guest.
          </DialogDescription>
          <AuthEntry
            variant="modal"
            onSuccess={() => {
              exitPreview();
              closeAuthModal();
            }}
            onDismiss={closeAuthModal}
            onBrowseExercises={() => {
              closeAuthModal();
              setLocation("/exercises");
            }}
          />
        </DialogContent>
      </Dialog>
    </SidebarProvider>
  );
}

type DashboardLayoutContentProps = {
  children: React.ReactNode;
  setSidebarWidth: (width: number) => void;
  isSandboxBanner: boolean;
  onOpenAuth: () => void;
};

function BrandMark() {
  return (
    <span className="inline-flex items-center gap-1.5 font-semibold tracking-tight text-foreground">
      <Zap
        className="h-4 w-4 fill-[#b4f135] text-[#b4f135]"
        strokeWidth={1.75}
      />
      <span>KINETIQ</span>
    </span>
  );
}

function DashboardLayoutContent({
  children,
  setSidebarWidth,
  isSandboxBanner,
  onOpenAuth,
}: DashboardLayoutContentProps) {
  const { state, toggleSidebar } = useSidebar();
  const [location, setLocation] = useLocation();
  const isCollapsed = state === "collapsed";
  const [isResizing, setIsResizing] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine
  );
  const [queuedSets, setQueuedSets] = useState(
    () => readOfflineSetQueue().length
  );
  const sidebarRef = useRef<HTMLDivElement>(null);
  const activeMenuItem = allMenuItems.find(item => item.path === location);
  const isMobile = useIsMobile();

  const logSetMutation = trpc.workout.logSet.useMutation();
  const progressSummary = trpc.progress.summary.useQuery(
    { days: 30 },
    { enabled: !isSandboxBanner, retry: false }
  );
  const streakDays = isSandboxBanner
    ? 3
    : (progressSummary.data?.currentStreak ?? 0);
  const completedTotal = isSandboxBanner
    ? 14
    : (progressSummary.data?.completedSessions ?? 0);
  const mainRef = useRef<HTMLElement>(null);
  const initialMountRef = useRef(true);
  const profileQuery = trpc.profile.get.useQuery(undefined, {
    enabled: !isSandboxBanner,
    retry: false,
  });

  useEffect(() => {
    const label = activeMenuItem?.label ?? "KINETIQ";
    document.title =
      location === "/" ? "KINETIQ — Adaptive Fitness" : `${label} — KINETIQ`;
    if (initialMountRef.current) {
      initialMountRef.current = false;
      return;
    }
    mainRef.current?.focus({ preventScroll: true });
  }, [activeMenuItem?.label, location]);

  useEffect(() => {
    if (
      isSandboxBanner ||
      profileQuery.isLoading ||
      !profileQuery.data ||
      profileQuery.data.onboardingCompleted
    ) {
      return;
    }
    if (location === "/onboarding" || location !== "/") return;
    try {
      if (window.sessionStorage.getItem("kinetiq-onboard-prompted") === "1") {
        return;
      }
      window.sessionStorage.setItem("kinetiq-onboard-prompted", "1");
    } catch {
      return;
    }
    setLocation("/onboarding");
  }, [
    isSandboxBanner,
    location,
    profileQuery.data,
    profileQuery.isLoading,
    setLocation,
  ]);

  useEffect(() => {
    const syncQueueCount = () => {
      setQueuedSets(readOfflineSetQueue().length);
    };

    const flushOfflineSets = async () => {
      setIsOnline(true);
      if (isSandboxBanner) return;
      const items = readOfflineSetQueue();
      if (!items.length) return;
      let synced = 0;
      for (const item of items) {
        try {
          await logSetMutation.mutateAsync({
            workoutId: item.workoutId,
            workoutExerciseId: item.workoutExerciseId,
            setNumber: item.setNumber,
            targetReps: item.targetReps,
            actualReps: item.actualReps,
            loadKg: item.loadKg,
            perceivedExertion: item.perceivedExertion,
            clientEventId: item.id,
          });
          removeOfflineSetById(item.id);
          synced += 1;
        } catch {
          break;
        }
      }
      setQueuedSets(readOfflineSetQueue().length);
      if (synced > 0) {
        toast.success(
          `Synced ${synced} offline workout set${synced > 1 ? "s" : ""}.`
        );
      }
    };

    const onOffline = () => setIsOnline(false);

    window.addEventListener("online", flushOfflineSets);
    window.addEventListener("offline", onOffline);
    window.addEventListener("heuristic-offline-queue-change", syncQueueCount);
    if (navigator.onLine) {
      void flushOfflineSets();
    }

    return () => {
      window.removeEventListener("online", flushOfflineSets);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener(
        "heuristic-offline-queue-change",
        syncQueueCount
      );
    };
  }, [isSandboxBanner, logSetMutation]);

  useEffect(() => {
    if (isCollapsed) {
      setIsResizing(false);
    }
  }, [isCollapsed]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;

      const sidebarLeft = sidebarRef.current?.getBoundingClientRect().left ?? 0;
      const newWidth = e.clientX - sidebarLeft;
      if (newWidth >= MIN_WIDTH && newWidth <= MAX_WIDTH) {
        setSidebarWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    if (isResizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [isResizing, setSidebarWidth]);

  return (
    <>
      <div className="relative" ref={sidebarRef}>
        <Sidebar
          collapsible="offcanvas"
          className="border-r border-border bg-sidebar"
          disableTransition={isResizing}
        >
          <SidebarHeader className="h-14 justify-center border-b border-border px-3">
            <div className="flex w-full items-center gap-2.5">
              <button
                onClick={toggleSidebar}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b4f135]/40"
                aria-label="Open Menu"
              >
                <Menu className="h-4 w-4" strokeWidth={1.5} />
              </button>
              {!isCollapsed ? (
                <div className="min-w-0 flex-1 truncate text-base">
                  <BrandMark />
                </div>
              ) : null}
            </div>
          </SidebarHeader>

          <SidebarContent className="gap-0 px-2 py-2">
            {menuSections.map((section, sectionIndex) => (
              <SidebarGroup
                key={section.label}
                className={sectionIndex === 0 ? "p-1" : "mt-4 p-1"}
              >
                {!isCollapsed ? (
                  <SidebarGroupLabel className="mb-1 h-6 px-2 text-xs font-normal text-muted-foreground">
                    {section.label}
                  </SidebarGroupLabel>
                ) : null}
                <SidebarGroupContent>
                  <SidebarMenu className="gap-0.5">
                    {section.items.map(item => {
                      const isActive = location === item.path;
                      return (
                        <SidebarMenuItem key={item.path}>
                          <SidebarMenuButton
                            isActive={isActive}
                            onClick={() => {
                              setLocation(item.path);
                              if (!isCollapsed) toggleSidebar();
                            }}
                            tooltip={item.label}
                            className={`h-9 gap-2.5 rounded-xl px-2.5 text-sm transition-colors duration-150 ${
                              isActive
                                ? "bg-[#17191e] font-medium text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                                : "font-normal text-secondary-foreground hover:bg-[#17191e]/70 hover:text-foreground"
                            }`}
                          >
                            <item.icon
                              className={`h-4 w-4 shrink-0 ${
                                isActive
                                  ? "text-[#b4f135]"
                                  : "text-muted-foreground"
                              }`}
                              strokeWidth={1.5}
                            />
                            <span className="truncate">{item.label}</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      );
                    })}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            ))}
          </SidebarContent>
        </Sidebar>
      </div>

      <SidebarInset className="min-w-0 bg-background">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[#c6ff38] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#0b0c0e]"
        >
          Skip to main content
        </a>
        <div
          className={`top-0 z-30 w-full px-2.5 pt-2.5 pb-1 sm:px-5 sm:pt-3 ${
            location === "/"
              ? "pointer-events-none fixed inset-x-0 bg-transparent"
              : "sticky bg-background/85 backdrop-blur-md"
          }`}
        >
          <header className="pointer-events-auto mx-auto flex h-12 max-w-[1460px] items-center justify-between gap-2 rounded-full bg-[#c6ff38] px-3 text-[#0b0c0e] shadow-[0_12px_32px_rgba(0,0,0,0.48)] sm:h-[52px] sm:px-5">
            <div className="flex min-w-0 items-center gap-1 lg:gap-4">
              <SidebarTrigger
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#0b0c0e] transition-colors hover:bg-[#0b0c0e]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0c0e]"
                aria-label="Open Menu"
              >
                <Menu className="h-4 w-4" strokeWidth={2} />
              </SidebarTrigger>
              <nav
                aria-label="Primary desktop navigation"
                className="hidden items-center gap-0.5 lg:flex"
              >
                {[
                  { label: "Dashboard", href: "/" },
                  { label: "Workout", href: "/workout" },
                  { label: "Exercises", href: "/exercises" },
                  { label: "Progress", href: "/progress" },
                  { label: "History", href: "/history" },
                  { label: "Coach", href: "/assistant" },
                ].map(nav => {
                  const active = location === nav.href;
                  return (
                    <Link
                      key={nav.href}
                      href={nav.href}
                      className={`rounded-full px-3 py-1 text-[13px] font-medium transition-colors ${
                        active
                          ? "bg-[#0b0c0e] text-[#c6ff38]"
                          : "text-[#0b0c0e]/85 hover:bg-[#0b0c0e]/10 hover:text-[#0b0c0e]"
                      }`}
                    >
                      {nav.label}
                    </Link>
                  );
                })}
              </nav>
            </div>

            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-1.5 font-display text-lg font-bold tracking-[0.06em] uppercase text-[#0b0c0e] sm:text-xl"
              aria-label="KINETIQ home"
            >
              <Zap
                className="h-4 w-4 fill-[#0b0c0e] text-[#0b0c0e]"
                strokeWidth={2}
              />
              <span>KINETIQ</span>
            </Link>

            <div className="flex items-center justify-end gap-1.5 sm:gap-2">
              {!isOnline || queuedSets > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#0b0c0e] px-2.5 py-1 font-mono text-[11px] font-medium text-amber-300">
                  <WifiOff className="h-3 w-3" />
                  {!isOnline ? "Offline" : "Syncing"}
                  {queuedSets > 0 ? ` · ${queuedSets} queued` : ""}
                </span>
              ) : null}
              <Link
                href="/notifications"
                aria-label="Notifications"
                className="hidden h-11 w-11 items-center justify-center rounded-full text-[#0b0c0e] transition-colors hover:bg-[#0b0c0e]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0c0e] sm:inline-flex"
              >
                <Bell className="h-4 w-4" strokeWidth={1.9} />
              </Link>
              <Link
                href="/consistency"
                className="inline-flex h-11 items-center gap-1 rounded-full bg-[#0b0c0e]/10 px-3 font-mono text-xs font-semibold text-[#0b0c0e] transition-colors hover:bg-[#0b0c0e]/18 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0c0e]"
                aria-label={
                  isSandboxBanner ? "Demo streak" : "Consistency streak"
                }
              >
                <Zap
                  className="h-3.5 w-3.5 fill-[#0b0c0e] text-[#0b0c0e]"
                  strokeWidth={1.75}
                />
                <span className="tabular-nums">
                  {isSandboxBanner ? "Demo " : ""}
                  {streakDays > 0 ? streakDays : completedTotal}
                </span>
              </Link>
              {isSandboxBanner ? (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="inline-flex h-11 items-center gap-1.5 rounded-full bg-[#0b0c0e] px-3.5 text-xs font-semibold text-[#c6ff38] transition-colors hover:bg-[#17191e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0c0e]"
                >
                  <UserRound className="h-3.5 w-3.5" strokeWidth={2} />
                  <span>Sign in</span>
                </button>
              ) : (
                <Link
                  href="/profile"
                  aria-label="Account"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#0b0c0e] text-[#c6ff38] transition-colors hover:bg-[#17191e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0c0e]"
                >
                  <UserRound className="h-4 w-4" strokeWidth={1.9} />
                </Link>
              )}
            </div>
          </header>
          {isSandboxBanner ? (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-auto mx-auto mt-1.5 flex max-w-[1460px] flex-wrap items-center justify-center gap-2 rounded-full border border-white/12 bg-[#17191e]/92 px-3.5 py-1.5 text-center text-xs text-[#d4d4d8] backdrop-blur-md"
            >
              <span>
                Demo data — sign in to save your real workouts, history, and
                streak
              </span>
              <button
                type="button"
                onClick={onOpenAuth}
                className="font-semibold text-[#c6ff38] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c6ff38]"
              >
                Sign in
              </button>
            </div>
          ) : null}
        </div>

        <main
          id="main-content"
          ref={mainRef}
          tabIndex={-1}
          className={
            location === "/"
              ? "w-full flex-1 pb-24 outline-none md:pb-0"
              : "mx-auto w-full max-w-[1440px] flex-1 px-3.5 pt-4 pb-28 outline-none sm:px-6 sm:pt-6 md:pb-12 lg:px-8"
          }
        >
          {children}
        </main>

        {isMobile && (
          <nav
            aria-label="Primary mobile navigation"
            className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto flex h-16 max-w-md items-center justify-around rounded-full border border-white/[0.1] bg-[#17191e]/95 px-2 shadow-[0_12px_32px_rgba(0,0,0,0.48)] backdrop-blur-md md:hidden"
          >
            <MobileNavLink
              href="/"
              active={location === "/"}
              label="Home"
              icon={HomeIcon}
            />
            <MobileNavLink
              href="/workout"
              active={location === "/workout"}
              label="Workout"
              icon={Dumbbell}
            />
            <Link
              href="/assistant"
              aria-label="Session Coach"
              className="flex h-12 w-12 -translate-y-2 items-center justify-center rounded-full bg-[#b4f135] text-[#0b0c0e] shadow-[0_6px_18px_rgba(180,241,53,0.3)] transition-transform hover:scale-[1.03]"
            >
              <Zap className="h-5 w-5 fill-current" strokeWidth={1.75} />
            </Link>
            <MobileNavLink
              href="/progress"
              active={location === "/progress"}
              label="Progress"
              icon={TrendingUp}
            />
            <MobileNavLink
              href="/profile"
              active={location === "/profile"}
              label="Profile"
              icon={UserRound}
            />
          </nav>
        )}
      </SidebarInset>
    </>
  );
}

function MobileNavLink({
  href,
  active,
  label,
  icon: Icon,
}: {
  href: string;
  active: boolean;
  label: string;
  icon: typeof HomeIcon;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={`flex min-h-11 min-w-12 flex-col items-center justify-center gap-0.5 rounded-full px-2 text-[11px] transition-colors ${
        active
          ? "font-medium text-foreground"
          : "text-muted-foreground hover:text-foreground"
      }`}
    >
      <Icon
        className={`h-5 w-5 ${active ? "text-[#b4f135]" : "text-muted-foreground"}`}
        strokeWidth={1.75}
      />
      <span>{label}</span>
    </Link>
  );
}
