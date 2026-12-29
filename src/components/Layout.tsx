import { Box, Link, useMediaQuery, useTheme } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Outlet, useLocation, useNavigationType } from "react-router-dom";
import { alertsApi, moneyActionsApi, planPriceAlertsApi } from "../api/cms";
import { useAuth } from "../auth/AuthProvider";
import { useSidebarCollapsed } from "../lib/useSidebarCollapsed";
import { Header } from "./Header";
import {
  AlertsIcon,
  ApprovalsIcon,
  AuditIcon,
  BankIcon,
  BannersIcon,
  BillersIcon,
  CustomersIcon,
  DashboardIcon,
  FlagIcon,
  LedgerIcon,
  PaymentsIcon,
  PendingIcon,
  PriceTagIcon,
  ReportIcon,
  RewardsIcon,
  SearchItemsIcon,
  ServicesIcon,
  TransactionsIcon,
  UsersIcon,
  WalletIcon,
} from "./icons";
import { DockedSidebar, SlideInSidebar, type NavGroup } from "./Sidebar";

/** Lines longer than this are hard to read, and cards look empty on large monitors. */
const CONTENT_MAX_WIDTH = 1440;

/** A page opened from a link starts at its top; Back and Forward keep the browser's own scroll position. */
function useScrollToTopOnOpen() {
  const { pathname } = useLocation();
  const how = useNavigationType();
  useEffect(() => {
    if (how !== "POP") window.scrollTo(0, 0);
  }, [pathname, how]);
}

/** Sidebar on wide screens, a menu drawer on phones and portrait tablets. */
export function Layout() {
  const { user, hasRole } = useAuth();
  const theme = useTheme();
  const wide = useMediaQuery(theme.breakpoints.up("md"));
  const [open, setOpen] = useState(false);
  const [collapsed, toggleCollapsed] = useSidebarCollapsed();
  const mainRef = useRef<HTMLElement>(null);
  const isSuper = hasRole("super_admin");
  const isAdmin = hasRole("super_admin", "admin");
  useScrollToTopOnOpen();

  // BO3: what is waiting on this person. Polled once a minute; the pages refresh these when they change something.
  const alertCount =
    useQuery({
      queryKey: ["cms", "alerts-count"],
      queryFn: alertsApi.count,
      enabled: isSuper,
      refetchInterval: 60_000,
    }).data?.unseen ?? 0;
  const waitingForMe =
    useQuery({
      queryKey: ["cms", "money-actions", "waiting-count"],
      queryFn: () => moneyActionsApi.list({ status: "pending_approval", limit: 100 }),
      enabled: isAdmin,
      refetchInterval: 60_000,
    }).data?.items.filter((a) => a.makerId !== user?.id).length ?? 0;
  const priceAlertCount =
    useQuery({
      queryKey: ["cms", "plan-price-alerts-count"],
      queryFn: planPriceAlertsApi.count,
      enabled: isAdmin,
      refetchInterval: 60_000,
    }).data?.open ?? 0;

  const groups: NavGroup[] = [
    {
      title: "Overview",
      items: [
        { to: "/dashboard", label: "Dashboard", icon: DashboardIcon },
        { to: "/reports/daily", label: "Daily report", icon: ReportIcon },
        { to: "/reports/rewards", label: "Rewards report", icon: RewardsIcon },
      ],
    },
    {
      title: "Needs action",
      items: [
        ...(isSuper ? [{ to: "/alerts", label: "Alerts", icon: AlertsIcon, count: alertCount }] : []),
        { to: "/approvals", label: "Approvals", icon: ApprovalsIcon, count: waitingForMe },
        { to: "/recharges/pending", label: "Pending recharges", icon: PendingIcon },
        { to: "/topups/flagged", label: "Flagged top-ups", icon: FlagIcon },
        { to: "/plans/price-alerts", label: "Plan price alerts", icon: PriceTagIcon, count: priceAlertCount },
      ],
    },
    {
      title: "Customers and money",
      items: [
        { to: "/customers", label: "Customers", icon: CustomersIcon },
        { to: "/transactions", label: "Transactions", icon: TransactionsIcon },
        { to: "/ledger", label: "Ledger", icon: LedgerIcon },
        { to: "/reward-account", label: "Rewards account", icon: WalletIcon },
        // BO4: the company bank balance is for super admins and admins only.
        ...(isAdmin ? [{ to: "/bank-check", label: "Bank check", icon: BankIcon }] : []),
      ],
    },
    {
      title: "App content",
      items: [
        { to: "/banners", label: "Banners", icon: BannersIcon },
        { to: "/services", label: "App services", icon: ServicesIcon },
        { to: "/billers", label: "Billers", icon: BillersIcon },
        { to: "/rewards", label: "Rewards", icon: RewardsIcon },
        { to: "/search", label: "Search items", icon: SearchItemsIcon },
      ],
    },
    {
      title: "Settings",
      items: [
        { to: "/payments", label: "Payments & providers", icon: PaymentsIcon },
        ...(isSuper
          ? [
              { to: "/users", label: "CMS users", icon: UsersIcon },
              { to: "/audit", label: "Audit log", icon: AuditIcon },
            ]
          : []),
      ],
    },
  ];

  return (
    <Box sx={{ display: "flex", minHeight: "100dvh" }}>
      <Link
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          mainRef.current?.focus();
        }}
        sx={{
          position: "fixed",
          top: 8,
          left: 8,
          zIndex: "tooltip",
          px: 2,
          py: 1,
          borderRadius: 1,
          bgcolor: "background.paper",
          boxShadow: 3,
          "&:not(:focus)": { transform: "translateY(-200%)", opacity: 0 },
        }}
      >
        Skip to content
      </Link>
      {wide ? (
        <DockedSidebar groups={groups} collapsed={collapsed} />
      ) : (
        <SlideInSidebar groups={groups} open={open} onClose={() => setOpen(false)} />
      )}

      <Box sx={{ flexGrow: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <Header
          user={user}
          docked={wide}
          menuOpen={wide ? !collapsed : open}
          onMenu={wide ? toggleCollapsed : () => setOpen(true)}
          alertCount={isSuper ? alertCount : null}
          needsAttention={alertCount + waitingForMe > 0}
        />
        <Box
          component="main"
          id="main"
          ref={mainRef}
          tabIndex={-1}
          sx={{
            flexGrow: 1,
            width: "100%",
            maxWidth: CONTENT_MAX_WIDTH,
            mx: "auto",
            minWidth: 0,
            p: { xs: 2, sm: 3 },
            outline: "none",
          }}
        >
          <Outlet />
        </Box>
      </Box>
    </Box>
  );
}
