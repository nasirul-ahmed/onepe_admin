import { Alert, Box, Button, CircularProgress } from "@mui/material";
import { lazy, Suspense, type ComponentType, type ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth/AuthProvider";
import { Layout } from "./components/Layout";
import { PageErrorBoundary } from "./components/PageErrorBoundary";
import { usePrintInLight } from "./lib/usePrintInLight";
import { LoginPage } from "./pages/LoginPage";

/**
 * Every signed-in page loads on demand (BO1.10), so signing in downloads only the shell. Each page module
 * exports named components; `page` picks one out for React.lazy. The dashboard's chart library is the
 * largest of these.
 */
function page<M>(load: () => Promise<M>, name: keyof M) {
  return lazy(() => load().then((m) => ({ default: m[name] as ComponentType })));
}

const AlertsPage = page(() => import("./pages/AlertsPage"), "AlertsPage");
const AppServicesPage = page(() => import("./pages/AppServicesPage"), "AppServicesPage");
const ApprovalsPage = page(() => import("./pages/ApprovalsPage"), "ApprovalsPage");
const AuditLogPage = page(() => import("./pages/AuditLogPage"), "AuditLogPage");
const BankCheckPage = page(() => import("./pages/BankCheckPage"), "BankCheckPage");
const BillersPage = page(() => import("./pages/BillersPage"), "BillersPage");
const BannersPage = page(() => import("./pages/BannersPage"), "BannersPage");
const CustomersPage = page(() => import("./pages/CustomersPage"), "CustomersPage");
const CustomerDetailPage = page(() => import("./pages/CustomersPage"), "CustomerDetailPage");
const DailyReportPage = page(() => import("./pages/DailyReportPage"), "DailyReportPage");
const DashboardPage = page(() => import("./pages/DashboardPage"), "DashboardPage");
const FlaggedTopupsPage = page(() => import("./pages/FlaggedTopupsPage"), "FlaggedTopupsPage");
const PaymentsPage = page(() => import("./pages/PaymentsPage"), "PaymentsPage");
const PendingRechargesPage = page(() => import("./pages/PendingRechargesPage"), "PendingRechargesPage");
const PlanPriceAlertsPage = page(() => import("./pages/PlanPriceAlertsPage"), "PlanPriceAlertsPage");
const RewardAccountPage = page(() => import("./pages/RewardAccountPage"), "RewardAccountPage");
const RewardsPage = page(() => import("./pages/RewardsPage"), "RewardsPage");
const RewardsReportPage = page(() => import("./pages/RewardsReportPage"), "RewardsReportPage");
const SearchItemsPage = page(() => import("./pages/SearchItemsPage"), "SearchItemsPage");
const FindPage = page(() => import("./pages/TransactionDetailPage"), "FindPage");
const TransactionDetailPage = page(() => import("./pages/TransactionDetailPage"), "TransactionDetailPage");
const LedgerPage = page(() => import("./pages/TransactionsPage"), "LedgerPage");
const TransactionsPage = page(() => import("./pages/TransactionsPage"), "TransactionsPage");
const UsersPage = page(() => import("./pages/UsersPage"), "UsersPage");

const pageLoading = (
  <Box sx={{ display: "grid", placeItems: "center", py: 6 }} role="status" aria-label="Loading">
    <CircularProgress />
  </Box>
);

/** Keeps the sidebar and header on screen while a page downloads, and if it fails to. */
function loaded(page: ReactNode) {
  return (
    <PageErrorBoundary>
      <Suspense fallback={pageLoading}>{page}</Suspense>
    </PageErrorBoundary>
  );
}

export function App() {
  const { status, hasRole, retryRestore } = useAuth();
  usePrintInLight();

  if (status === "restoring") {
    return (
      <Box sx={{ display: "grid", placeItems: "center", minHeight: "100dvh" }} role="status" aria-label="Loading">
        <CircularProgress />
      </Box>
    );
  }

  if (status === "unreachable") {
    return (
      <Box sx={{ display: "grid", placeItems: "center", minHeight: "100dvh", p: 2 }}>
        <Alert
          severity="warning"
          action={
            <Button color="inherit" size="small" onClick={retryRestore}>
              Retry
            </Button>
          }
        >
          Can't reach the server to check your session. Check your connection and try again.
        </Alert>
      </Box>
    );
  }

  if (status === "signedOut") {
    return (
      <Routes>
        <Route path="*" element={<LoginPage />} />
      </Routes>
    );
  }

  const isSuper = hasRole("super_admin");
  const isAdmin = hasRole("super_admin", "admin");
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={loaded(<DashboardPage />)} />
        <Route path="reports/daily" element={loaded(<DailyReportPage />)} />
        <Route path="reports/rewards" element={loaded(<RewardsReportPage />)} />
        <Route path="approvals" element={loaded(<ApprovalsPage />)} />
        <Route path="recharges/pending" element={loaded(<PendingRechargesPage />)} />
        <Route path="topups/flagged" element={loaded(<FlaggedTopupsPage />)} />
        <Route path="plans/price-alerts" element={loaded(<PlanPriceAlertsPage />)} />
        {isSuper && <Route path="alerts" element={loaded(<AlertsPage />)} />}
        {isAdmin && <Route path="bank-check" element={loaded(<BankCheckPage />)} />}
        <Route path="customers" element={loaded(<CustomersPage />)} />
        <Route path="customers/:id" element={loaded(<CustomerDetailPage />)} />
        <Route path="transactions" element={loaded(<TransactionsPage />)} />
        <Route path="transactions/:kind/:id" element={loaded(<TransactionDetailPage />)} />
        <Route path="ledger" element={loaded(<LedgerPage />)} />
        <Route path="find" element={loaded(<FindPage />)} />
        <Route path="banners" element={loaded(<BannersPage />)} />
        <Route path="services" element={loaded(<AppServicesPage />)} />
        <Route path="billers" element={loaded(<BillersPage />)} />
        <Route path="reward-account" element={loaded(<RewardAccountPage />)} />
        <Route path="rewards" element={loaded(<RewardsPage />)} />
        <Route path="search" element={loaded(<SearchItemsPage />)} />
        <Route path="payments" element={loaded(<PaymentsPage />)} />
        {/* Old "Provider health" address; the payments page now shows provider success rates. */}
        <Route path="providers" element={<Navigate to="/payments" replace />} />
        {isSuper && <Route path="users" element={loaded(<UsersPage />)} />}
        {isSuper && <Route path="audit" element={loaded(<AuditLogPage />)} />}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}
