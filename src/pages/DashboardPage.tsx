import { Alert, Box, Button, Link, Paper, Stack, Typography } from "@mui/material";
import { BarChart } from "@mui/x-charts/BarChart";
import { LineChart } from "@mui/x-charts/LineChart";
import { useQuery } from "@tanstack/react-query";
import { Link as RouterLink } from "react-router-dom";
import { reportsApi } from "../api/cms";
import type { Dashboard, Split } from "../api/types";
import { useAuth } from "../auth/AuthProvider";
import { ChartCard, shortDay, useChartColors } from "../components/Charts";
import { PageHeader, QueryState } from "../components/PageState";
import { formatDateTime, formatPaise } from "../lib/format";

const compactRupees = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });
/** Axis labels: "₹1.2K". Tooltips and tables use the exact `formatPaise`. */
const axisRupees = (paise: number) => `₹${compactRupees.format(paise / 100)}`;

/**
 * A y-axis fitted to a balance that moves little compared with its size: some room above and below, and enough decimals
 * that neighbouring labels differ ("₹1.02Cr", "₹1.04Cr" rather than "₹1Cr" twice).
 */
function balanceAxis(values: number[]) {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const room = (high - low) * 0.15 || Math.abs(high) * 0.1 || 100_00;
  const min = low >= 0 ? Math.max(0, low - room) : low - room;
  const max = high + room;
  const rupees = max / 100;
  const unit = [1e7, 1e5, 1e3].find((u) => rupees >= u) ?? 1; // Cr, L, K
  const step = (max - min) / 100 / 5;
  const decimals = Math.min(4, Math.max(0, Math.ceil(-Math.log10(step / unit))));
  const label = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: decimals });
  return { min, max, valueFormatter: (paise: number) => `₹${label.format(paise / 100)}` };
}

const pct = (value: number | null) => (value === null ? "—" : `${value}%`);

/** Back office BO2: today's money at a glance, trends over 30 days, and what needs attention now. */
export function DashboardPage() {
  const query = useQuery({
    queryKey: ["dashboard"],
    queryFn: reportsApi.dashboard,
    // The server caches for 60 s; matching that keeps the page current without extra load.
    refetchInterval: 60_000,
  });
  const d = query.data;

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={
          d
            ? `Today (${shortDay(d.today)}, India time) so far. Updated ${formatDateTime(d.asOf)}; refreshes every minute.`
            : "Today in India time, refreshed every minute."
        }
        actions={
          <Button component={RouterLink} to="/reports/daily" variant="outlined">
            Daily report
          </Button>
        }
      />
      <QueryState
        isLoading={query.isLoading}
        error={query.error}
        isEmpty={false}
        emptyText=""
        onRetry={() => void query.refetch()}
      >
        {d && <DashboardBody d={d} />}
      </QueryState>
    </>
  );
}

function DashboardBody({ d }: { d: Dashboard }) {
  const canOpenBankCheck = useAuth().hasRole("super_admin", "admin");
  const { today, yesterday, sevenDayAverage: avg } = d.figures;
  return (
    <Stack spacing={2}>
      {d.warnings.length > 0 && (
        <Stack spacing={1} component="section" aria-label="Needs attention">
          {d.warnings.map((w) => (
            <Alert key={w.code} severity={w.severity}>
              {w.message}
            </Alert>
          ))}
        </Stack>
      )}

      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: {
            xs: "minmax(0, 1fr)",
            sm: "repeat(2, minmax(0, 1fr))",
            lg: "repeat(5, minmax(0, 1fr))",
          },
        }}
      >
        <Tile
          label="Owed to users"
          value={formatPaise(d.owed.balancePaise)}
          lines={[
            `${formatPaise(d.owed.heldPaise)} held for recharges in progress`,
            `${formatPaise(d.owed.availablePaise)} spendable`,
          ]}
        />
        <Tile
          label="Top-ups today"
          value={formatPaise(today.topups.successPaise)}
          lines={[
            `${today.topups.success} successful of ${today.topups.count} · ${pct(today.topups.successRate)} success`,
            change(today.topups.successPaise, yesterday.topups.successPaise, avg.topupSuccessPaise),
          ]}
          href="/transactions?kind=topup"
        />
        <Tile
          label="Recharges today"
          value={formatPaise(today.recharges.successPaise)}
          lines={[
            `${today.recharges.success} successful of ${today.recharges.count} · ${pct(today.recharges.successRate)} success`,
            change(today.recharges.successPaise, yesterday.recharges.successPaise, avg.rechargeSuccessPaise),
          ]}
          href="/transactions?kind=recharge"
        />
        <Tile
          label="Customers today"
          value={`${today.activeUsers} active`}
          lines={[
            `${today.newUsers} new (yesterday ${yesterday.newUsers})`,
            `Yesterday ${yesterday.activeUsers} active · 7-day average ${avg.activeUsers}`,
          ]}
          href="/customers"
        />
        <Tile
          label="Rewards given today"
          value={formatPaise(d.rewards.todayPaise)}
          lines={[
            `Yesterday ${formatPaise(d.rewards.yesterdayPaise)}`,
            `Last 7 days ${formatPaise(d.rewards.sevenDaysPaise)}`,
          ]}
          href="/reports/rewards"
        />
      </Box>

      <Box
        component="section"
        aria-label="Waiting now"
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: {
            xs: "minmax(0, 1fr)",
            sm: "repeat(2, minmax(0, 1fr))",
            lg: "repeat(4, minmax(0, 1fr))",
          },
        }}
      >
        <Tile
          compact
          label="Recharges in progress"
          value={String(d.pending.recharges.under15m + d.pending.recharges.under1h + d.pending.rechargesOverHour)}
          lines={[
            `${d.pending.recharges.under15m} under 15 min · ${d.pending.recharges.under1h} under 1 h`,
            `${d.pending.recharges.under24h} under 24 h · ${d.pending.recharges.older} older`,
          ]}
          href="/transactions?kind=recharge&outcome=pending"
        />
        <Tile
          compact
          label="Top-ups pending"
          value={String(d.pending.topups)}
          lines={[`${d.pending.topupsOverHour} pending over an hour`]}
          href="/transactions?kind=topup&outcome=pending"
        />
        <Tile
          compact
          label="Flagged top-ups"
          value={String(d.pending.flaggedWaiting)}
          lines={["Flagged and not reviewed yet"]}
          href="/topups/flagged"
        />
        <Tile
          compact
          label="Days not bank-checked"
          value={String(d.bankCheck.daysNotChecked)}
          lines={[
            d.bankCheck.last
              ? `Last checked ${shortDay(d.bankCheck.last.date)}: ${d.bankCheck.last.status === "ok" ? "covered" : "short"}`
              : "No day checked yet",
          ]}
          href={canOpenBankCheck ? "/bank-check" : undefined}
        />
      </Box>

      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "repeat(2, minmax(0, 1fr))" },
        }}
      >
        <MoneyTrend d={d} />
        <SuccessRates d={d} />
        <Box sx={{ gridColumn: { lg: "1 / -1" }, minWidth: 0 }}>
          <OwedTrend d={d} />
        </Box>
        <SplitChart
          title={`Top-ups by gateway, last ${d.splits.days} days`}
          splits={d.splits.gateways}
          what="top-ups"
        />
        <SplitChart
          title={`Recharges by operator, last ${d.splits.days} days`}
          splits={d.splits.operators}
          what="recharges"
        />
      </Box>
      <Typography variant="caption" color="text.secondary">
        Figures come from the wallet, top-up and recharge records (single-entry ledger). A record counts on the India
        day it was created. Success rate = successful ÷ finished attempts; a refunded top-up counts as not successful.
      </Typography>
    </Stack>
  );
}

/** "▲ ₹120.00 vs yesterday · 7-day average ₹90.00". Neutral colour: up isn't always good, down isn't always bad. */
function change(todayPaise: number, yesterdayPaise: number, averagePaise: number): string {
  const diff = todayPaise - yesterdayPaise;
  const arrow = diff > 0 ? "▲" : diff < 0 ? "▼" : "=";
  return `${arrow} ${formatPaise(Math.abs(diff))} vs yesterday · 7-day average ${formatPaise(averagePaise)}`;
}

/** `compact`: on phones the number sits beside its label, for short counts. */
function Tile(props: { label: string; value: string; lines: string[]; href?: string; compact?: boolean }) {
  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 2, sm: 2.5 },
        minWidth: 0,
        position: "relative",
        ...(props.href && { "&:hover": { borderColor: "primary.main" } }),
      }}
    >
      <Box
        sx={
          props.compact
            ? { display: { xs: "flex", sm: "block" }, justifyContent: "space-between", alignItems: "center", gap: 2 }
            : undefined
        }
      >
        <Typography variant="body2" color="text.secondary">
          {props.href ? (
            // The whole tile opens the list behind the number.
            <Link
              component={RouterLink}
              to={props.href}
              underline="hover"
              color="inherit"
              sx={{ "&::after": { content: '""', position: "absolute", inset: 0, borderRadius: 1 } }}
            >
              {props.label}
            </Link>
          ) : (
            props.label
          )}
        </Typography>
        <Typography
          variant="h5"
          component="p"
          sx={{ my: 0.5, overflowWrap: "anywhere", fontVariantNumeric: "tabular-nums" }}
        >
          {props.value}
        </Typography>
      </Box>
      {props.lines.map((line) => (
        <Typography key={line} variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
          {line}
        </Typography>
      ))}
    </Paper>
  );
}

function MoneyTrend({ d }: { d: Dashboard }) {
  const colors = useChartColors();
  const topups = d.series.reduce((t, p) => t + p.topupSuccessPaise, 0);
  const recharges = d.series.reduce((t, p) => t + p.rechargeSuccessPaise, 0);
  return (
    <ChartCard
      title="Top-ups and recharges, last 30 days"
      summary={`Successful top-ups ${formatPaise(topups)}, successful recharges ${formatPaise(recharges)} over 30 days.`}
      empty={topups === 0 && recharges === 0}
      emptyText="No successful top-ups or recharges in the last 30 days."
      chart={
        <LineChart
          margin={{ right: 28 }} // room for the last date
          disableKeyboardNavigation
          height={260}
          xAxis={[{ scaleType: "point", data: d.series.map((p) => p.date), valueFormatter: shortDay }]}
          yAxis={[{ valueFormatter: axisRupees, width: 56 }]}
          series={[
            {
              label: "Top-ups",
              data: d.series.map((p) => p.topupSuccessPaise),
              color: colors.topups,
              showMark: false,
              curve: "linear",
              valueFormatter: (v) => (v === null ? "—" : formatPaise(v)),
            },
            {
              label: "Recharges",
              data: d.series.map((p) => p.rechargeSuccessPaise),
              color: colors.recharges,
              showMark: false,
              curve: "linear",
              valueFormatter: (v) => (v === null ? "—" : formatPaise(v)),
            },
          ]}
          grid={{ horizontal: true }}
        />
      }
      table={{
        columns: ["Day", "Top-ups", "Recharges"],
        rows: d.series.map((p) => [
          shortDay(p.date),
          formatPaise(p.topupSuccessPaise),
          formatPaise(p.rechargeSuccessPaise),
        ]),
      }}
    />
  );
}

function SuccessRates({ d }: { d: Dashboard }) {
  const colors = useChartColors();
  const days = d.series.slice(-14);
  const avg = d.figures.sevenDayAverage;
  return (
    <ChartCard
      title="Success rate by day, last 14 days"
      summary={`7-day success rate: top-ups ${pct(avg.topupSuccessRate)}, recharges ${pct(avg.rechargeSuccessRate)}. Days with nothing finished have no bar.`}
      empty={days.every((p) => p.topupSuccessRate === null && p.rechargeSuccessRate === null)}
      emptyText="No finished top-ups or recharges in the last 14 days."
      chart={
        <BarChart
          disableKeyboardNavigation
          height={260}
          borderRadius={4}
          xAxis={[{ scaleType: "band", data: days.map((p) => p.date), valueFormatter: shortDay }]}
          yAxis={[{ min: 0, max: 100, valueFormatter: (v: number) => `${v}%`, width: 48 }]}
          series={[
            {
              label: "Top-ups",
              data: days.map((p) => p.topupSuccessRate),
              color: colors.topups,
              valueFormatter: (v) => pct(v),
            },
            {
              label: "Recharges",
              data: days.map((p) => p.rechargeSuccessRate),
              color: colors.recharges,
              valueFormatter: (v) => pct(v),
            },
          ]}
          grid={{ horizontal: true }}
        />
      }
      table={{
        columns: ["Day", "Top-ups", "Recharges"],
        rows: days.map((p) => [shortDay(p.date), pct(p.topupSuccessRate), pct(p.rechargeSuccessRate)]),
      }}
    />
  );
}

function OwedTrend({ d }: { d: Dashboard }) {
  const colors = useChartColors();
  const captured = d.series.filter((p) => p.owedPaise !== null).length;
  // Skip the empty days before the first capture (keeping at least a week), or a few days end up squeezed in a corner.
  const first = d.series.findIndex((p) => p.owedPaise !== null);
  const shown = first < 0 ? d.series : d.series.slice(Math.max(0, Math.min(first, d.series.length - 7)));
  const isCaptured = (i: number) => (shown[i]?.owedPaise ?? null) !== null;
  return (
    <ChartCard
      title="Owed to users, last 30 days"
      summary={`Now ${formatPaise(d.owed.balancePaise)}. Past days come from each day's frozen report (${captured - 1} of 29 captured); gaps are days not captured.`}
      chart={
        <LineChart
          margin={{ right: 28 }} // room for the last date
          disableKeyboardNavigation
          height={260}
          xAxis={[{ scaleType: "point", data: shown.map((p) => p.date), valueFormatter: shortDay }]}
          yAxis={[{ ...balanceAxis(shown.flatMap((p) => p.owedPaise ?? [])), width: 72 }]}
          series={[
            {
              label: "Owed to users",
              data: shown.map((p) => p.owedPaise),
              color: colors.owed,
              // A day with gaps on both sides has no line, so without a mark it would be invisible.
              showMark: ({ index }) => captured <= 10 || (!isCaptured(index - 1) && !isCaptured(index + 1)),
              curve: "linear",
              valueFormatter: (v) => (v === null ? "Not captured" : formatPaise(v)),
            },
          ]}
          hideLegend
          grid={{ horizontal: true }}
          sx={{ "& .MuiLineChart-line": { strokeWidth: 3 }, "& .MuiLineChart-mark": { fill: colors.owed } }}
        />
      }
      table={{
        columns: ["Day", "Owed to users"],
        rows: d.series.map((p) => [shortDay(p.date), p.owedPaise === null ? "Not captured" : formatPaise(p.owedPaise)]),
      }}
    />
  );
}

function SplitChart({ title, splits, what }: { title: string; splits: Split[]; what: string }) {
  const colors = useChartColors();
  const color = what === "top-ups" ? colors.topups : colors.recharges;
  const total = splits.reduce((t, s) => t + s.successPaise, 0);
  const top = splits[0];
  return (
    <ChartCard
      title={title}
      summary={
        top
          ? `${formatPaise(total)} in successful ${what}; the largest is ${top.key} with ${formatPaise(top.successPaise)}.`
          : `No ${what} in this period.`
      }
      empty={splits.length === 0}
      emptyText={`No ${what} in this period.`}
      chart={
        <BarChart
          disableKeyboardNavigation
          // Room for every bar plus axes, so many operators don't squash into slivers.
          height={Math.max(160, splits.length * 40 + 60)}
          layout="horizontal"
          borderRadius={4}
          yAxis={[{ scaleType: "band", data: splits.map((s) => s.key), width: 80 }]}
          xAxis={[{ valueFormatter: axisRupees }]}
          series={[
            {
              label: "Successful",
              data: splits.map((s) => s.successPaise),
              color,
              valueFormatter: (v) => (v === null ? "—" : formatPaise(v)),
            },
          ]}
          hideLegend
          grid={{ vertical: true }}
        />
      }
      table={{
        columns: [what === "top-ups" ? "Gateway" : "Operator", "Attempts", "Successful", "Amount"],
        rows: splits.map((s) => [s.key, s.count, s.successCount, formatPaise(s.successPaise)]),
      }}
    />
  );
}
