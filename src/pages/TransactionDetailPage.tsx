import { Alert, Box, Link, Paper, Stack, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { backOfficeApi } from "../api/cms";
import type { RechargeDetail, TopupDetail } from "../api/types";
import { cardLink, Facts, Mono, SectionCard } from "../components/Cards";
import { LedgerList, rechargeOutcome, StatusChip, topupOutcome, transactionHref } from "../components/MoneyLists";
import { PageHeader, QueryState } from "../components/PageState";
import { formatDateTime, formatPaise } from "../lib/format";

function Topup({ t }: { t: TopupDetail }) {
  return (
    <Stack spacing={2}>
      {t.reviewReason && <Alert severity="warning">Flagged for review: {t.reviewReason}</Alert>}
      <SectionCard title="Top-up">
        <Facts
          columns={2}
          items={[
            { label: "Amount", value: formatPaise(t.amountPaise) },
            { label: "Status", value: <StatusChip status={t.status} outcome={topupOutcome(t.status)} /> },
            {
              label: "Customer",
              value: (
                <Link component={RouterLink} to={`/customers/${t.userId}`}>
                  {t.phone ?? t.userId}
                </Link>
              ),
            },
            { label: "Gateway", value: t.gateway },
            { label: "Started", value: formatDateTime(t.createdAt) },
            { label: "Last change", value: formatDateTime(t.updatedAt) },
            { label: "Our reference", value: <Mono>{t.referenceId}</Mono> },
            { label: "Gateway order id", value: <Mono>{t.gatewayOrderId}</Mono> },
            { label: "Gateway payment id", value: <Mono>{t.gatewayPaymentId}</Mono> },
            { label: "Top-up id", value: <Mono>{t.id}</Mono> },
          ]}
        />
      </SectionCard>
      <SectionCard title="Gateway notifications (webhooks)">
        {t.webhookEvents.length === 0 ? (
          <Typography color="text.secondary">None received.</Typography>
        ) : (
          <Stack spacing={1}>
            {t.webhookEvents.map((e) => (
              <Box key={e.id}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {e.status ?? "unknown status"} · {formatDateTime(e.receivedAt)}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Event <Mono>{e.eventId}</Mono> ·{" "}
                  {e.processedAt ? `processed ${formatDateTime(e.processedAt)}` : "not processed"}
                </Typography>
              </Box>
            ))}
          </Stack>
        )}
      </SectionCard>
      <SectionCard title="Wallet entries">
        {t.ledger.length ? (
          <LedgerList rows={t.ledger} showCustomer={false} />
        ) : (
          <Typography color="text.secondary">Not credited to the wallet.</Typography>
        )}
      </SectionCard>
    </Stack>
  );
}

function Recharge({ r }: { r: RechargeDetail }) {
  return (
    <Stack spacing={2}>
      <SectionCard title="Recharge">
        <Facts
          columns={2}
          items={[
            { label: "Amount", value: formatPaise(r.amountPaise) },
            {
              label: "Status",
              value: <StatusChip status={r.status} outcome={rechargeOutcome(r.status)} />,
            },
            {
              label: "Customer",
              value: (
                <Link component={RouterLink} to={`/customers/${r.userId}`}>
                  {r.phone ?? r.userId}
                </Link>
              ),
            },
            { label: "Number recharged", value: <Mono>{r.target}</Mono> },
            { label: "Operator", value: r.operator },
            { label: "Provider", value: r.providerId },
            { label: "Provider reference", value: <Mono>{r.providerReferenceId}</Mono> },
            { label: "Wallet reference", value: <Mono>{r.transactionReference}</Mono> },
            { label: "Started", value: formatDateTime(r.createdAt) },
            { label: "Finished", value: formatDateTime(r.completedAt) },
            { label: "Status checks so far", value: String(r.retryCount) },
            { label: "Next status check", value: formatDateTime(r.nextRetryAt) },
            { label: "Failure reason", value: r.failureReason },
            { label: "Order id", value: <Mono>{r.id}</Mono> },
          ]}
        />
      </SectionCard>
      <SectionCard title="Wallet entries (hold, then confirm or release)">
        {r.ledger.length ? (
          <LedgerList rows={r.ledger} showCustomer={false} />
        ) : (
          <Typography color="text.secondary">No wallet entries.</Typography>
        )}
      </SectionCard>
      <SectionCard title="Provider's answer (raw)">
        <Box
          component="pre"
          sx={{
            m: 0,
            p: 1,
            borderRadius: 1,
            bgcolor: "action.hover",
            fontSize: 12,
            overflowX: "auto",
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
          }}
        >
          {r.providerRaw ? JSON.stringify(r.providerRaw, null, 2) : "Nothing recorded yet."}
        </Box>
      </SectionCard>
    </Stack>
  );
}

/** One top-up or recharge with everything known about it (BO1). */
export function TransactionDetailPage() {
  const { kind = "", id = "" } = useParams();
  const isTopup = kind === "topup";
  const topup = useQuery({
    queryKey: ["cms", "transaction", "topup", id],
    queryFn: () => backOfficeApi.topup(id),
    enabled: isTopup,
  });
  const recharge = useQuery({
    queryKey: ["cms", "transaction", "recharge", id],
    queryFn: () => backOfficeApi.recharge(id),
    enabled: kind === "recharge",
  });
  const query = isTopup ? topup : recharge;
  return (
    <>
      <PageHeader
        title={isTopup ? "Top-up" : "Recharge"}
        description="Times are India time."
        back={{ to: "/transactions", label: "All transactions" }}
      />
      <QueryState
        isLoading={query.isLoading}
        error={query.error}
        isEmpty={!query.data}
        emptyText="Not found."
        onRetry={() => void query.refetch()}
      >
        {isTopup ? topup.data && <Topup t={topup.data} /> : recharge.data && <Recharge r={recharge.data} />}
      </QueryState>
    </>
  );
}

/** Results of the header search. One hit opens it directly. */
export function FindPage() {
  const [params] = useSearchParams();
  const q = (params.get("q") ?? "").trim();
  const navigate = useNavigate();
  const query = useQuery({
    queryKey: ["cms", "find", q],
    queryFn: () => backOfficeApi.search(q),
    enabled: q.length >= 3,
  });
  const hits = query.data?.items ?? [];

  useEffect(() => {
    if (hits.length !== 1) return;
    const hit = hits[0];
    if (hit.kind === "customer") navigate(`/customers/${hit.id}`, { replace: true });
    else if (hit.kind === "topup" || hit.kind === "recharge") navigate(transactionHref(hit), { replace: true });
  }, [hits, navigate]);

  return (
    <>
      <PageHeader title="Search" description={q ? `Results for “${q}”` : undefined} />
      {q.length < 3 ? (
        <Alert severity="info">
          Type at least 3 characters: a phone number, a customer id, or any top-up or recharge reference.
        </Alert>
      ) : (
        <QueryState
          isLoading={query.isLoading}
          error={query.error}
          isEmpty={hits.length === 0}
          emptyText="Nothing matches exactly. Search uses exact phone numbers and references, not parts of them."
          onRetry={() => void query.refetch()}
        >
          <Stack spacing={1}>
            {hits.map((h) => {
              const to =
                h.kind === "customer"
                  ? `/customers/${h.id}`
                  : h.kind === "ledger"
                    ? `/customers/${h.userId}`
                    : transactionHref(h);
              const label = { customer: "Customer", topup: "Top-up", recharge: "Recharge", ledger: "Ledger entry" }[
                h.kind
              ];
              return (
                <Paper key={`${h.kind}-${h.id}`} variant="outlined" sx={{ p: 2, position: "relative" }}>
                  <Link component={RouterLink} to={to} sx={cardLink}>
                    {label}
                  </Link>{" "}
                  <Typography component="span" variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                    · matched {h.matched}
                    {h.phone ? ` · ${h.phone}` : ""}
                  </Typography>
                </Paper>
              );
            })}
          </Stack>
        </QueryState>
      )}
    </>
  );
}
