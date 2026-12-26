import { Alert, Box, Button, CircularProgress } from "@mui/material";
import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth/AuthProvider";
import { Layout } from "./components/Layout";
import { usePrintInLight } from "./lib/usePrintInLight";
import { AlertsPage } from "./pages/AlertsPage";
import { AppServicesPage } from "./pages/AppServicesPage";
import { BankCheckPage } from "./pages/BankCheckPage";
import { ApprovalsPage } from "./pages/ApprovalsPage";
import { AuditLogPage } from "./pages/AuditLogPage";
import { BannersPage } from "./pages/BannersPage";
import { CustomerDetailPage, CustomersPage } from "./pages/CustomersPage";
import { DailyReportPage } from "./pages/DailyReportPage";
import { FlaggedTopupsPage } from "./pages/FlaggedTopupsPage";
import { LoginPage } from "./pages/LoginPage";
import { PaymentsPage } from "./pages/PaymentsPage";
import { PendingRechargesPage } from "./pages/PendingRechargesPage";
import { SearchItemsPage } from "./pages/SearchItemsPage";
import { FindPage, TransactionDetailPage } from "./pages/TransactionDetailPage";
import { LedgerPage, TransactionsPage } from "./pages/TransactionsPage";
import { UsersPage } from "./pages/UsersPage";

// The chart library is the largest dependency; only the dashboard needs it, so it loads with that page.
const DashboardPage = lazy(() => import("./pages/DashboardPage").then((m) => ({ default: m.DashboardPage })));

const pageLoading = (
  <Box sx={{ display: "grid", placeItems: "center", py: 6 }} role="status" aria-label="Loading">
    <CircularProgress />
  </Box>
);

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
        <Route
          path="dashboard"
          element={
            <Suspense fallback={pageLoading}>
              <DashboardPage />
            </Suspense>
          }
        />
        <Route path="reports/daily" element={<DailyReportPage />} />
        <Route path="approvals" element={<ApprovalsPage />} />
        <Route path="recharges/pending" element={<PendingRechargesPage />} />
        <Route path="topups/flagged" element={<FlaggedTopupsPage />} />
        {isSuper && <Route path="alerts" element={<AlertsPage />} />}
        {isAdmin && <Route path="bank-check" element={<BankCheckPage />} />}
        <Route path="customers" element={<CustomersPage />} />
        <Route path="customers/:id" element={<CustomerDetailPage />} />
        <Route path="transactions" element={<TransactionsPage />} />
        <Route path="transactions/:kind/:id" element={<TransactionDetailPage />} />
        <Route path="ledger" element={<LedgerPage />} />
        <Route path="find" element={<FindPage />} />
        <Route path="banners" element={<BannersPage />} />
        <Route path="services" element={<AppServicesPage />} />
        <Route path="search" element={<SearchItemsPage />} />
        <Route path="payments" element={<PaymentsPage />} />
        {/* Old "Provider health" address; the payments page now shows provider success rates. */}
        <Route path="providers" element={<Navigate to="/payments" replace />} />
        {isSuper && <Route path="users" element={<UsersPage />} />}
        {isSuper && <Route path="audit" element={<AuditLogPage />} />}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}
