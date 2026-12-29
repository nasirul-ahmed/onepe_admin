import { Box, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { type RewardReport, type RewardReportFilters, rewardsApi, type RewardTrigger } from "../api/rewards";
import { Facts, SectionCard } from "../components/Cards";
import { ExportButton } from "../components/ExportButton";
import { FilterPanel, filterSelect } from "../components/FilterPanel";
import { CustomerLink } from "../components/MoneyLists";
import { PageHeader, QueryState } from "../components/PageState";
import { formatPaise, istToday } from "../lib/format";

const REWARD_NAME: Record<RewardTrigger, string> = {
  INVITE: "Invites",
  FIRST_RECHARGE: "First recharge cards",
  FIRST_TOPUP: "First top-up cards",
};

const monthStart = () => `${istToday().slice(0, 8)}01`;
const isTrigger = (value: string | null): value is RewardTrigger => !!value && value in REWARD_NAME;
const amount = ({ count, paise }: { count: number; paise: number }) => `${formatPaise(paise)} (${count})`;

/** How much was given away, to whom, and what it brought. Starts with this month. */
export function RewardsReportPage() {
  const [params, setParams] = useSearchParams();
  const trigger = params.get("trigger");
  const filters: RewardReportFilters = {
    from: params.get("from") || monthStart(),
    to: params.get("to") || istToday(),
    ...(isTrigger(trigger) && { trigger }),
  };
  const report = useQuery({ queryKey: ["cms", "rewards-report", filters], queryFn: () => rewardsApi.report(filters) });
  const setFilter = (name: keyof RewardReportFilters, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Rewards report"
        description="Reward money paid to customers between two India days, and what it brought."
        actions={<ExportButton load={() => rewardsApi.exportPaid(filters)} />}
      />
      <FilterPanel active={["from", "to", "trigger"].filter((f) => params.get(f)).length} onClear={() => setParams({})}>
        <TextField
          label="From (IST)"
          type="date"
          value={filters.from}
          onChange={(e) => setFilter("from", e.target.value)}
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: filters.to } }}
        />
        <TextField
          label="To (IST)"
          type="date"
          value={filters.to}
          onChange={(e) => setFilter("to", e.target.value)}
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: filters.from, max: istToday() } }}
        />
        <TextField
          select
          label="Reward"
          value={filters.trigger ?? ""}
          onChange={(e) => setFilter("trigger", e.target.value)}
          slotProps={filterSelect}
        >
          <MenuItem value="">All rewards</MenuItem>
          {Object.entries(REWARD_NAME).map(([value, name]) => (
            <MenuItem key={value} value={value}>
              {name}
            </MenuItem>
          ))}
        </TextField>
      </FilterPanel>
      <QueryState
        isLoading={report.isLoading}
        error={report.error}
        isEmpty={false}
        emptyText=""
        onRetry={() => void report.refetch()}
      >
        {report.data && <ReportBody report={report.data} />}
      </QueryState>
    </>
  );
}

function ReportBody({ report }: { report: RewardReport }) {
  const none = "—";
  return (
    <Stack spacing={2}>
      <Box
        sx={{
          display: "grid",
          gap: 2,
          alignItems: "start",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" },
        }}
      >
        <SectionCard title="Paid to customers">
          <Typography component="p" variant="h4" sx={{ fontWeight: 700, overflowWrap: "anywhere", mb: 1 }}>
            {formatPaise(report.paid.paise)}
          </Typography>
          <Facts
            figures
            items={[
              { label: "Rewards", value: report.paid.count },
              { label: "Customers", value: report.paid.users },
              ...report.byTrigger.map((row) => ({ label: REWARD_NAME[row.trigger], value: amount(row) })),
              { label: "Cards expired unopened", value: amount(report.expired) },
              { label: "Cards refused by staff", value: amount(report.refused) },
            ]}
          />
        </SectionCard>
        <SectionCard title="Was it worth it?">
          <Facts
            figures
            items={[
              { label: "New customers", value: report.newCustomers },
              {
                label: "Rewards per new customer",
                value: report.costPerNewCustomerPaise === null ? none : formatPaise(report.costPerNewCustomerPaise),
              },
              { label: "Successful recharges and bills", value: formatPaise(report.paymentsPaise) },
              {
                label: "Rewards as a share of them",
                value: report.shareOfPayments === null ? none : `${report.shareOfPayments}%`,
              },
            ]}
          />
          <Typography variant="subtitle2" component="h3" sx={{ mt: 2 }}>
            Still open right now
          </Typography>
          <Facts
            figures
            items={[
              { label: "Unopened cards", value: amount(report.waitingNow.cards) },
              { label: "Invites not paid yet", value: amount(report.waitingNow.invites) },
            ]}
          />
        </SectionCard>
      </Box>
      <SectionCard title="Customers who received most">
        {report.topUsers.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No rewards were paid in these days.
          </Typography>
        ) : (
          <Box component="ol" sx={{ m: 0, pl: 3 }}>
            {report.topUsers.map((user) => (
              <Typography key={user.userId} component="li" variant="body2" sx={{ py: 0.75 }}>
                <Box component="span" sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
                  <CustomerLink userId={user.userId} phone={user.phone} />
                  <Box component="span" sx={{ fontVariantNumeric: "tabular-nums", textAlign: "right" }}>
                    {amount(user)}
                  </Box>
                </Box>
              </Typography>
            ))}
          </Box>
        )}
      </SectionCard>
    </Stack>
  );
}
