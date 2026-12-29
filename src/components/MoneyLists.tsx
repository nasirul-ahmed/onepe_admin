import {
  Box,
  Button,
  Chip,
  Link,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import type { LedgerEntryType, LedgerRow, MoneyOutcome, TransactionRow } from "../api/types";
import { formatDateTime, formatPaise } from "../lib/format";
import { cardGrid, cardLink, linkAboveCard } from "./Cards";

const OUTCOME_COLOR: Record<MoneyOutcome, "success" | "error" | "warning" | "default" | "info"> = {
  success: "success",
  failed: "error",
  pending: "warning",
  refunded: "info",
  expired: "default",
};

const TOPUP_OUTCOME: Record<string, MoneyOutcome> = {
  pending: "pending",
  success: "success",
  failed: "failed",
  refunded: "refunded",
  expired: "expired",
};
const RECHARGE_OUTCOME: Record<string, MoneyOutcome> = {
  INITIATED: "pending",
  PROCESSING: "pending",
  PENDING: "pending",
  SUCCESS: "success",
  FAILED: "failed",
};

export const topupOutcome = (status: string) => TOPUP_OUTCOME[status] ?? "pending";
export const rechargeOutcome = (status: string) => RECHARGE_OUTCOME[status] ?? "pending";

/** Raw status as stored, coloured by what it means (pending, success, failed...). */
export function StatusChip({ status, outcome }: { status: string; outcome: MoneyOutcome }) {
  return (
    <Chip
      size="small"
      label={status.toLowerCase()}
      color={OUTCOME_COLOR[outcome]}
      variant="outlined"
      sx={{ flexShrink: 0 }}
    />
  );
}

const LEDGER_LABEL: Record<LedgerEntryType, string> = {
  credit: "Credit",
  reserve: "Hold",
  confirm: "Hold confirmed (debit)",
  release: "Hold released",
  adjustment: "Adjustment",
};

export const ledgerLabel = (type: LedgerEntryType) => LEDGER_LABEL[type] ?? type;

export const transactionHref = (row: { kind: string; id: string }) =>
  `/transactions/${row.kind}/${encodeURIComponent(row.id)}`;

/** "Load more" for keyset pages; announces itself to screen readers while fetching. */
export function LoadMore(props: { hasMore: boolean; loading: boolean; onClick: () => void }) {
  if (!props.hasMore) return null;
  return (
    <Box sx={{ display: "flex", justifyContent: "center", mt: 2 }}>
      <Button variant="outlined" onClick={props.onClick} disabled={props.loading} aria-busy={props.loading}>
        {props.loading ? "Loading…" : "Load more"}
      </Button>
    </Box>
  );
}

const mono = { fontFamily: "monospace", fontSize: 13, overflowWrap: "anywhere" } as const;

export function CustomerLink({ userId, phone }: { userId: string; phone: string | null }) {
  return (
    <Link component={RouterLink} to={`/customers/${userId}`} sx={{ whiteSpace: "nowrap", ...linkAboveCard }}>
      {phone ?? "Customer"}
    </Link>
  );
}

/**
 * Top-ups and recharges: a table on wide screens, stacked cards on phones and portrait tablets (a 9-column table
 * can't fit 320 px without hiding what matters).
 */
export function TransactionList({ rows, showCustomer = true }: { rows: TransactionRow[]; showCustomer?: boolean }) {
  const wide = useMediaQuery(useTheme().breakpoints.up("lg"));
  if (!wide) {
    return (
      <Box sx={cardGrid}>
        {rows.map((r) => (
          <Paper key={`${r.kind}-${r.id}`} variant="outlined" sx={{ p: 2, position: "relative", minWidth: 0 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, alignItems: "center" }}>
              <Link component={RouterLink} to={transactionHref(r)} sx={cardLink}>
                {r.kind === "topup" ? "Top-up" : "Recharge"} {formatPaise(r.amountPaise)}
              </Link>
              <StatusChip status={r.status} outcome={r.outcome} />
            </Box>
            <Typography variant="body2" color="text.secondary">
              {formatDateTime(r.createdAt)} · {r.channel ?? "—"}
              {r.target ? ` · ${r.target}` : ""}
            </Typography>
            {showCustomer && (
              <Typography variant="body2">
                <CustomerLink userId={r.userId} phone={r.phone} />
              </Typography>
            )}
            {(r.reviewReason || r.failureReason) && (
              <Typography variant="body2" color={r.reviewReason ? "warning.main" : "text.secondary"}>
                {r.reviewReason ?? r.failureReason}
              </Typography>
            )}
          </Paper>
        ))}
      </Box>
    );
  }
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small" aria-label="Top-ups and recharges">
        <TableHead>
          <TableRow>
            <TableCell>Time (IST)</TableCell>
            <TableCell>Type</TableCell>
            <TableCell align="right">Amount</TableCell>
            <TableCell>Status</TableCell>
            {showCustomer && <TableCell>Customer</TableCell>}
            <TableCell>Gateway / provider</TableCell>
            <TableCell>Number / reference</TableCell>
            <TableCell>Note</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={`${r.kind}-${r.id}`} hover>
              <TableCell sx={{ whiteSpace: "nowrap" }}>{formatDateTime(r.createdAt)}</TableCell>
              <TableCell>
                <Link component={RouterLink} to={transactionHref(r)}>
                  {r.kind === "topup" ? "Top-up" : "Recharge"}
                </Link>
              </TableCell>
              <TableCell align="right" sx={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                {formatPaise(r.amountPaise)}
              </TableCell>
              <TableCell>
                <StatusChip status={r.status} outcome={r.outcome} />
              </TableCell>
              {showCustomer && (
                <TableCell>
                  <CustomerLink userId={r.userId} phone={r.phone} />
                </TableCell>
              )}
              <TableCell>{r.channel ?? "—"}</TableCell>
              <TableCell sx={mono}>{r.target ?? r.reference ?? "—"}</TableCell>
              <TableCell sx={{ maxWidth: 240 }}>
                <Typography variant="body2" color={r.reviewReason ? "warning.main" : "text.secondary"}>
                  {r.reviewReason ?? r.failureReason ?? ""}
                </Typography>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

/** Wallet ledger entries, same responsive pattern. */
export function LedgerList({ rows, showCustomer = true }: { rows: LedgerRow[]; showCustomer?: boolean }) {
  const wide = useMediaQuery(useTheme().breakpoints.up("lg"));
  if (!wide) {
    return (
      <Box sx={cardGrid}>
        {rows.map((e) => (
          <Paper key={e.id} variant="outlined" sx={{ p: 2, minWidth: 0 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
              <Typography sx={{ fontWeight: 600 }}>{ledgerLabel(e.type)}</Typography>
              <Typography sx={{ fontVariantNumeric: "tabular-nums" }}>{formatPaise(e.amountPaise)}</Typography>
            </Box>
            <Typography variant="body2" color="text.secondary">
              {formatDateTime(e.createdAt)} · balance after {formatPaise(e.balanceAfterPaise)}
            </Typography>
            {showCustomer && (
              <Typography variant="body2">
                <CustomerLink userId={e.userId} phone={e.phone} />
              </Typography>
            )}
            <Typography variant="body2" sx={mono} color="text.secondary">
              {e.referenceId}
            </Typography>
          </Paper>
        ))}
      </Box>
    );
  }
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small" aria-label="Wallet ledger">
        <TableHead>
          <TableRow>
            <TableCell>Time (IST)</TableCell>
            <TableCell>Entry</TableCell>
            <TableCell align="right">Amount</TableCell>
            <TableCell align="right">Balance after</TableCell>
            {showCustomer && <TableCell>Customer</TableCell>}
            <TableCell>Reference</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((e) => (
            <TableRow key={e.id} hover>
              <TableCell sx={{ whiteSpace: "nowrap" }}>{formatDateTime(e.createdAt)}</TableCell>
              <TableCell>{ledgerLabel(e.type)}</TableCell>
              <TableCell align="right" sx={{ fontVariantNumeric: "tabular-nums" }}>
                {formatPaise(e.amountPaise)}
              </TableCell>
              <TableCell align="right" sx={{ fontVariantNumeric: "tabular-nums" }}>
                {formatPaise(e.balanceAfterPaise)}
              </TableCell>
              {showCustomer && (
                <TableCell>
                  <CustomerLink userId={e.userId} phone={e.phone} />
                </TableCell>
              )}
              <TableCell sx={mono}>{e.referenceId}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
