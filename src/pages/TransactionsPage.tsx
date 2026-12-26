import { Alert, Box, Button, Checkbox, FormControlLabel, MenuItem, TextField } from "@mui/material";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { errorMessage } from "../api/client";
import { backOfficeApi } from "../api/cms";
import type { LedgerEntryType, LedgerFilters, MoneyKind, MoneyOutcome, TransactionFilters } from "../api/types";
import { useAuth } from "../auth/AuthProvider";
import { FilterPanel, filterSelect } from "../components/FilterPanel";
import { LedgerList, LoadMore, ledgerLabel, TransactionList } from "../components/MoneyLists";
import { PageHeader, QueryState } from "../components/PageState";
import { saveBlob } from "../lib/format";

const KINDS: { value: "" | MoneyKind; label: string }[] = [
  { value: "", label: "Any type" },
  { value: "topup", label: "Top-ups only" },
  { value: "recharge", label: "Recharges only" },
];

const OUTCOMES: { value: "" | MoneyOutcome; label: string }[] = [
  { value: "", label: "Any status" },
  { value: "pending", label: "Pending / in progress" },
  { value: "success", label: "Successful" },
  { value: "failed", label: "Failed" },
  { value: "refunded", label: "Refunded (top-ups)" },
  { value: "expired", label: "Expired (top-ups)" },
];

const LEDGER_TYPES: ("" | LedgerEntryType)[] = ["", "credit", "reserve", "confirm", "release", "adjustment"];

/** Filters live in the address bar, so a filtered view can be bookmarked or sent to a colleague. */
function useUrlFilters<T extends Record<string, string | undefined>>(keys: (keyof T & string)[]) {
  const [params, setParams] = useSearchParams();
  const values = Object.fromEntries(keys.map((k) => [k, params.get(k) ?? ""])) as Record<keyof T, string>;
  const set = (key: keyof T & string, value: string) => {
    // From the address bar, not the last render: two quick changes in a row must both survive.
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const active = Object.values(values).filter(Boolean).length;
  return { values, set, active, clear: () => setParams({}, { replace: true }) };
}

function DateFilters(props: { from: string; to: string; onChange: (key: "from" | "to", value: string) => void }) {
  return (
    <>
      <TextField
        label="From (IST)"
        type="date"
        value={props.from}
        onChange={(e) => props.onChange("from", e.target.value)}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      <TextField
        label="To (IST)"
        type="date"
        value={props.to}
        onChange={(e) => props.onChange("to", e.target.value)}
        slotProps={{ inputLabel: { shrink: true } }}
      />
    </>
  );
}

function ExportButton(props: { what: "transactions" | "ledger"; filters: TransactionFilters | LedgerFilters }) {
  const { hasRole } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ severity: "error" | "warning"; text: string } | null>(null);
  if (!hasRole("super_admin", "admin")) return null;
  return (
    <>
      <Button
        variant="outlined"
        disabled={busy}
        aria-busy={busy}
        onClick={async () => {
          setBusy(true);
          setMessage(null);
          try {
            const file = await backOfficeApi.exportCsv(props.what, props.filters);
            saveBlob(file.blob, file.name);
            if (file.truncated) {
              setMessage({
                severity: "warning",
                text: "Only the newest 50,000 rows were exported. Narrow the dates for the rest.",
              });
            }
          } catch (error) {
            setMessage({ severity: "error", text: errorMessage(error, "The export failed.") });
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Exporting…" : "Export CSV"}
      </Button>
      {message && (
        <Alert severity={message.severity} sx={{ flexBasis: "100%" }} onClose={() => setMessage(null)}>
          {message.text}
        </Alert>
      )}
    </>
  );
}

/** Every top-up and recharge, newest first, with filters and CSV export (BO1). */
export function TransactionsPage() {
  const f = useUrlFilters<Record<string, string>>([
    "kind",
    "outcome",
    "from",
    "to",
    "gateway",
    "minAmount",
    "maxAmount",
    "flaggedOnly",
    "userId",
  ]);
  const filters: TransactionFilters = {
    kind: (f.values.kind || undefined) as MoneyKind | undefined,
    outcome: (f.values.outcome || undefined) as MoneyOutcome | undefined,
    from: f.values.from || undefined,
    to: f.values.to || undefined,
    gateway: (f.values.gateway || undefined) as TransactionFilters["gateway"],
    minAmount: f.values.minAmount ? Number(f.values.minAmount) : undefined,
    maxAmount: f.values.maxAmount ? Number(f.values.maxAmount) : undefined,
    flaggedOnly: f.values.flaggedOnly === "true" || undefined,
    userId: f.values.userId || undefined,
  };

  const list = useInfiniteQuery({
    queryKey: ["cms", "transactions", filters],
    queryFn: ({ pageParam }) => backOfficeApi.transactions(filters, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const rows = list.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <>
      <PageHeader
        title="Transactions"
        description="Every wallet top-up and recharge, newest first. Times are India time; amounts in rupees."
        actions={<ExportButton what="transactions" filters={filters} />}
      />
      <FilterPanel active={f.active} onClear={f.clear}>
        <TextField
          select
          label="Type"
          value={f.values.kind}
          onChange={(e) => f.set("kind", e.target.value)}
          slotProps={filterSelect}
        >
          {KINDS.map((k) => (
            <MenuItem key={k.value} value={k.value}>
              {k.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Status"
          value={f.values.outcome}
          onChange={(e) => f.set("outcome", e.target.value)}
          slotProps={filterSelect}
        >
          {OUTCOMES.map((o) => (
            <MenuItem key={o.value} value={o.value}>
              {o.label}
            </MenuItem>
          ))}
        </TextField>
        <DateFilters from={f.values.from} to={f.values.to} onChange={f.set} />
        <TextField
          select
          label="Gateway"
          value={f.values.gateway}
          onChange={(e) => f.set("gateway", e.target.value)}
          slotProps={filterSelect}
        >
          <MenuItem value="">Any gateway</MenuItem>
          <MenuItem value="cashfree">Cashfree</MenuItem>
          <MenuItem value="razorpay">Razorpay</MenuItem>
          <MenuItem value="demo">Demo</MenuItem>
        </TextField>
        <TextField
          label="Min ₹"
          type="number"
          value={f.values.minAmount}
          onChange={(e) => f.set("minAmount", e.target.value)}
          slotProps={{ htmlInput: { min: 0, step: "0.01", inputMode: "decimal" } }}
        />
        <TextField
          label="Max ₹"
          type="number"
          value={f.values.maxAmount}
          onChange={(e) => f.set("maxAmount", e.target.value)}
          slotProps={{ htmlInput: { min: 0, step: "0.01", inputMode: "decimal" } }}
        />
        <FormControlLabel
          control={
            <Checkbox
              checked={f.values.flaggedOnly === "true"}
              onChange={(e) => f.set("flaggedOnly", e.target.checked ? "true" : "")}
            />
          }
          label="Flagged for review"
          sx={{ mr: 0 }}
        />
      </FilterPanel>
      {filters.userId && (
        <Alert severity="info" sx={{ mb: 2 }} action={<Button onClick={() => f.set("userId", "")}>Show all</Button>}>
          Showing one customer's transactions.
        </Alert>
      )}
      <QueryState
        isLoading={list.isLoading}
        error={list.error}
        isEmpty={rows.length === 0}
        emptyText="No transactions match these filters."
        onRetry={() => void list.refetch()}
      >
        <Box aria-busy={list.isFetching}>
          <TransactionList rows={rows} />
        </Box>
        <LoadMore
          hasMore={!!list.hasNextPage}
          loading={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        />
      </QueryState>
    </>
  );
}

/** The wallet ledger across all customers (or one), newest first (BO1). */
export function LedgerPage() {
  const f = useUrlFilters<Record<string, string>>(["from", "to", "type", "reference", "userId"]);
  const filters: LedgerFilters = {
    from: f.values.from || undefined,
    to: f.values.to || undefined,
    type: (f.values.type || undefined) as LedgerEntryType | undefined,
    reference: f.values.reference.trim() || undefined,
    userId: f.values.userId || undefined,
  };

  const list = useInfiniteQuery({
    queryKey: ["cms", "ledger", filters],
    queryFn: ({ pageParam }) => backOfficeApi.ledger(filters, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const rows = list.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <>
      <PageHeader
        title="Ledger"
        description="Every change to a wallet balance, newest first. This is the single-entry wallet ledger: one line per change, with the balance after it."
        actions={<ExportButton what="ledger" filters={filters} />}
      />
      <FilterPanel active={f.active} onClear={f.clear}>
        <DateFilters from={f.values.from} to={f.values.to} onChange={f.set} />
        <TextField
          select
          label="Entry"
          value={f.values.type}
          onChange={(e) => f.set("type", e.target.value)}
          slotProps={filterSelect}
        >
          {LEDGER_TYPES.map((t) => (
            <MenuItem key={t} value={t}>
              {t ? ledgerLabel(t) : "Any entry"}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="Exact reference"
          value={f.values.reference}
          onChange={(e) => f.set("reference", e.target.value)}
        />
      </FilterPanel>
      {filters.userId && (
        <Alert severity="info" sx={{ mb: 2 }} action={<Button onClick={() => f.set("userId", "")}>Show all</Button>}>
          Showing one customer's ledger.
        </Alert>
      )}
      <QueryState
        isLoading={list.isLoading}
        error={list.error}
        isEmpty={rows.length === 0}
        emptyText="No ledger entries match these filters."
        onRetry={() => void list.refetch()}
      >
        <Box aria-busy={list.isFetching}>
          <LedgerList rows={rows} />
        </Box>
        <LoadMore
          hasMore={!!list.hasNextPage}
          loading={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        />
      </QueryState>
    </>
  );
}
