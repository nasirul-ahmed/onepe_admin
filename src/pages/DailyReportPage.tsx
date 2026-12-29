import {
  Alert,
  Box,
  Button,
  Chip,
  GlobalStyles,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { errorMessage } from "../api/client";
import { reportsApi } from "../api/cms";
import type { DailyReport, Split } from "../api/types";
import { useAuth } from "../auth/AuthProvider";
import { Facts, SectionCard } from "../components/Cards";
import { shortDay } from "../components/Charts";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { PageHeader, QueryState } from "../components/PageState";
import { formatDateTime, formatPaise, istToday, saveBlob } from "../lib/format";

const pct = (value: number | null) => (value === null ? "—" : `${value}%`);

function yesterday(): string {
  const today = istToday();
  return new Date(Date.parse(`${today}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
}

const SOURCE_LABEL: Record<DailyReport["source"], { label: string; color: "success" | "info" | "warning" }> = {
  snapshot: { label: "Frozen", color: "success" },
  live: { label: "Today so far", color: "info" },
  computed: { label: "Not frozen", color: "warning" },
};

/**
 * Back office BO2.5: one India day's figures. Past days come from the frozen snapshot; today is live. Print with the
 * browser (Save as PDF): navigation and buttons are hidden on paper.
 */
export function DailyReportPage() {
  const [params, setParams] = useSearchParams();
  const date = params.get("date") || yesterday();
  const { hasRole } = useAuth();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);

  const query = useQuery({ queryKey: ["daily-report", date], queryFn: () => reportsApi.daily(date) });
  const rebuild = useMutation({
    mutationFn: () => reportsApi.rebuild(date),
    onSuccess: (report) => {
      queryClient.setQueryData(["daily-report", date], report);
      setConfirming(false);
    },
  });
  const report = query.data;
  // BO4: a bank-checked day is locked (the server refuses too).
  const canRebuild = hasRole("super_admin") && date < istToday() && !report?.bankChecked;

  return (
    <>
      <GlobalStyles
        styles={{
          "@media print": {
            "header, nav, .MuiDrawer-root, .no-print": { display: "none !important" },
            main: { padding: "0 !important" },
          },
        }}
      />
      <PageHeader
        title="Daily report"
        description="One India day (midnight to midnight IST). Past days are frozen once the day is over."
        actions={
          <Box className="no-print" sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
            <TextField
              label="Day (IST)"
              type="date"
              value={date}
              onChange={(e) => e.target.value && setParams({ date: e.target.value }, { replace: true })}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: istToday() } }}
              sx={{ width: { xs: "100%", sm: 170 } }}
            />
            <Button variant="outlined" disabled={!report} onClick={() => report && downloadCsv(report)}>
              Download CSV
            </Button>
            <Button variant="outlined" disabled={!report} onClick={() => window.print()}>
              Print
            </Button>
            {canRebuild && (
              <Button variant="outlined" color="warning" onClick={() => setConfirming(true)}>
                Rebuild
              </Button>
            )}
          </Box>
        }
      />
      <QueryState
        isLoading={query.isLoading}
        error={query.error}
        isEmpty={false}
        emptyText=""
        onRetry={() => void query.refetch()}
      >
        {report && <ReportBody report={report} />}
      </QueryState>
      <ConfirmDialog
        open={confirming}
        title={`Rebuild ${shortDay(date)}?`}
        body="Recomputes this day's top-up, recharge and customer figures from the records as they are now, for example after a late payment update. 'Owed to users' keeps the value captured at the time. The change is recorded in the audit log."
        confirmLabel="Rebuild"
        busy={rebuild.isPending}
        error={rebuild.error ? errorMessage(rebuild.error) : null}
        onConfirm={() => rebuild.mutate()}
        onClose={() => {
          setConfirming(false);
          rebuild.reset();
        }}
      />
    </>
  );
}

function ReportBody({ report }: { report: DailyReport }) {
  const { figures: f } = report;
  const source = SOURCE_LABEL[report.source];
  return (
    <Stack spacing={2}>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, alignItems: "center" }}>
        <Typography variant="h6" component="h2">
          {new Date(`${report.date}T00:00:00Z`).toLocaleDateString("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })}
        </Typography>
        <Chip size="small" label={source.label} color={source.color} variant="outlined" />
        {report.bankChecked && <Chip size="small" label="Bank-checked · locked" variant="outlined" />}
      </Box>
      {report.source === "computed" && (
        <Alert severity="warning">
          This day has no frozen report, so these figures are read from the records as they are now. What users were
          owed that day can't be worked out afterwards.
        </Alert>
      )}
      {report.source === "live" && (
        <Alert severity="info">Today isn't over; figures will change until midnight IST.</Alert>
      )}

      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
        }}
      >
        <SectionCard level="h3" title="Owed to users">
          {report.owed ? (
            <Facts
              figures
              items={[
                { label: "Wallet balances", value: formatPaise(report.owed.balancePaise) },
                { label: "Held for recharges", value: formatPaise(report.owed.heldPaise) },
                { label: "Spendable", value: formatPaise(report.owed.balancePaise - report.owed.heldPaise) },
                { label: "As of", value: formatDateTime(report.owed.capturedAt) },
              ]}
            />
          ) : (
            <Typography variant="body2" color="text.secondary">
              Not captured for this day.
            </Typography>
          )}
        </SectionCard>
        <SectionCard level="h3" title="Customers">
          <Facts
            figures
            items={[
              { label: "New sign-ups", value: f.newUsers },
              { label: "Active (any wallet entry)", value: f.activeUsers },
              { label: "Flagged top-ups", value: f.flaggedTopups },
              { label: "Rewards given", value: formatPaise(report.rewardsPaidPaise) },
            ]}
          />
        </SectionCard>
        <SectionCard level="h3" title="Top-ups">
          <Facts
            figures
            items={[
              { label: "Successful amount", value: formatPaise(f.topups.successPaise) },
              { label: "Attempts", value: f.topups.count },
              { label: "Successful", value: f.topups.success },
              { label: "Failed or expired", value: f.topups.failed },
              { label: "Refunded", value: f.topups.refunded },
              { label: "Pending", value: f.topups.pending },
              { label: "Success rate", value: pct(f.topups.successRate) },
            ]}
          />
        </SectionCard>
        <SectionCard level="h3" title="Recharges">
          <Facts
            figures
            items={[
              { label: "Successful amount", value: formatPaise(f.recharges.successPaise) },
              { label: "Attempts", value: f.recharges.count },
              { label: "Successful", value: f.recharges.success },
              { label: "Failed", value: f.recharges.failed },
              { label: "In progress", value: f.recharges.pending },
              { label: "Success rate", value: pct(f.recharges.successRate) },
            ]}
          />
        </SectionCard>
        <SectionCard level="h3" title="Top-ups by gateway">
          <SplitTable splits={report.gateways} keyLabel="Gateway" />
        </SectionCard>
        <SectionCard level="h3" title="Recharges by operator">
          <SplitTable splits={report.operators} keyLabel="Operator" />
        </SectionCard>
      </Box>
      <Typography variant="caption" color="text.secondary">
        {report.capturedAt && `Frozen ${formatDateTime(report.capturedAt)}. `}
        {report.rebuiltAt && `Rebuilt ${formatDateTime(report.rebuiltAt)}. `}
        From the wallet, top-up and recharge records (single-entry ledger). A record counts on the India day it was
        created; its status is as of when the report was frozen.
      </Typography>
    </Stack>
  );
}

function SplitTable({ splits, keyLabel }: { splits: Split[]; keyLabel: string }) {
  if (splits.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        None this day.
      </Typography>
    );
  }
  return (
    <Box sx={{ overflowX: "auto" }}>
      <Table
        size="small"
        sx={{
          "& .MuiTableCell-root": {
            px: { xs: 0.5, sm: 1 },
            fontSize: { xs: 13, sm: 14 },
            fontVariantNumeric: "tabular-nums",
          },
          "& tbody tr:last-child td": { borderBottom: 0 },
        }}
      >
        <TableHead>
          <TableRow>
            <TableCell>{keyLabel}</TableCell>
            <TableCell align="right">Attempts</TableCell>
            <TableCell align="right">Successful</TableCell>
            <TableCell align="right">Amount</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {splits.map((s) => (
            <TableRow key={s.key}>
              <TableCell>{s.key}</TableCell>
              <TableCell align="right">{s.count}</TableCell>
              <TableCell align="right">{s.successCount}</TableCell>
              <TableCell align="right">{formatPaise(s.successPaise)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}

/** Rupees as plain text for spreadsheets: "1234.50", built with integer maths. */
const rupeesText = (paise: number) =>
  `${paise < 0 ? "-" : ""}${Math.floor(Math.abs(paise) / 100)}.${String(Math.abs(paise) % 100).padStart(2, "0")}`;

/** RFC 4180 cell; a text cell starting with = + - @ gets a ' so spreadsheets don't run it as a formula. */
function cell(value: string | number): string {
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function downloadCsv(report: DailyReport) {
  const f = report.figures;
  const rows: (string | number)[][] = [
    ["section", "figure", "value"],
    ["report", "date (IST)", report.date],
    ["report", "source", report.source],
    ["owed", "wallet balances (INR)", report.owed ? rupeesText(report.owed.balancePaise) : ""],
    ["owed", "held for recharges (INR)", report.owed ? rupeesText(report.owed.heldPaise) : ""],
    ["topups", "successful amount (INR)", rupeesText(f.topups.successPaise)],
    ["topups", "attempts", f.topups.count],
    ["topups", "successful", f.topups.success],
    ["topups", "failed or expired", f.topups.failed],
    ["topups", "refunded", f.topups.refunded],
    ["topups", "pending", f.topups.pending],
    ["topups", "success rate (%)", f.topups.successRate ?? ""],
    ["recharges", "successful amount (INR)", rupeesText(f.recharges.successPaise)],
    ["recharges", "attempts", f.recharges.count],
    ["recharges", "successful", f.recharges.success],
    ["recharges", "failed", f.recharges.failed],
    ["recharges", "in progress", f.recharges.pending],
    ["recharges", "success rate (%)", f.recharges.successRate ?? ""],
    ["customers", "new sign-ups", f.newUsers],
    ["customers", "active", f.activeUsers],
    ["customers", "flagged top-ups", f.flaggedTopups],
    ["customers", "rewards given (INR)", rupeesText(report.rewardsPaidPaise)],
    ...report.gateways.map((s) => [`gateway ${s.key}`, "successful amount (INR)", rupeesText(s.successPaise)]),
    ...report.operators.map((s) => [`operator ${s.key}`, "successful amount (INR)", rupeesText(s.successPaise)]),
  ];
  const csv = "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
  saveBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `onepe-daily-report-${report.date}.csv`);
}
