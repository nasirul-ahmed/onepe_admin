import { Alert, Box, Button, Chip, Link, Paper, Stack, Typography } from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { errorMessage } from "../api/client";
import { queuesApi } from "../api/cms";
import type { CheckStatusResult, RechargeActionKind, PendingRecharge } from "../api/types";
import { useAuth } from "../auth/AuthProvider";
import { MoneyActionDialog } from "../components/BackOfficeDialogs";
import { ActionRow, Facts, touchLink } from "../components/Cards";
import { rechargeOutcome, StatusChip } from "../components/MoneyLists";
import { PageHeader, QueryState } from "../components/PageState";
import { formatDateTime, formatPaise } from "../lib/format";

function ageText(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  return `${Math.floor(minutes / 1440)} d ${Math.floor((minutes % 1440) / 60)} h`;
}

/** Same buckets as the dashboard tile. */
function ageBucket(minutes: number): { label: string; color: "default" | "warning" | "error" } {
  if (minutes < 15) return { label: "Under 15 min", color: "default" };
  if (minutes < 60) return { label: "Under 1 h", color: "default" };
  if (minutes < 24 * 60) return { label: "Over 1 h", color: "warning" };
  return { label: "Over 24 h", color: "error" };
}

const ANSWER_TEXT: Record<CheckStatusResult["answer"], { severity: "success" | "info" | "warning"; title: string }> = {
  success: { severity: "success", title: "Provider says delivered: the recharge is now successful." },
  failed: { severity: "success", title: "Provider says failed: the recharge is failed and the money went back." },
  pending: { severity: "info", title: "Provider still says pending. Nothing changed." },
  unknown: { severity: "warning", title: "The provider couldn't be asked. Nothing changed." },
};

/**
 * Back office BO3.3: recharges still waiting for an outcome, oldest first. "Check status now" asks the provider; a
 * definite answer settles it as the automatic check would. Otherwise staff ask for a manual settlement, which a second
 * admin approves.
 */
export function PendingRechargesPage() {
  const { hasRole } = useAuth();
  const canAct = hasRole("super_admin", "admin");
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["cms", "pending-recharges"],
    queryFn: queuesApi.pendingRecharges,
    refetchInterval: 30_000,
  });
  const [asking, setAsking] = useState<{ order: PendingRecharge; kind: RechargeActionKind } | null>(null);
  const [notice, setNotice] = useState<{ severity: "success" | "info" | "warning" | "error"; text: string } | null>(
    null,
  );
  const check = useMutation({
    mutationFn: (id: string) => queuesApi.checkStatus(id),
    onSuccess: (r) => {
      setNotice({ severity: ANSWER_TEXT[r.answer].severity, text: `${ANSWER_TEXT[r.answer].title} ${r.message}` });
      void queryClient.invalidateQueries({ queryKey: ["cms", "pending-recharges"] });
    },
    onError: (e) => setNotice({ severity: "error", text: errorMessage(e) }),
  });

  const items = query.data?.items ?? [];
  return (
    <>
      <PageHeader
        title="Pending recharges"
        description="Recharges still waiting for an outcome, oldest first. The customer's money stays held until each one is settled."
      />
      {notice && (
        <Alert severity={notice.severity} onClose={() => setNotice(null)} sx={{ mb: 2 }} role="status">
          {notice.text}
        </Alert>
      )}
      {query.data?.truncated && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Showing the oldest 200. Many more are waiting: check the provider's status.
        </Alert>
      )}
      <QueryState
        isLoading={query.isLoading}
        error={query.error}
        isEmpty={items.length === 0}
        emptyText="Nothing waiting. Every recharge has an outcome."
        onRetry={() => void query.refetch()}
      >
        <Stack spacing={1.5}>
          {items.map((o) => {
            const bucket = ageBucket(o.ageMinutes);
            const checking = check.isPending && check.variables === o.id;
            return (
              <Paper key={o.id} variant="outlined" sx={{ p: 2, minWidth: 0 }}>
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, alignItems: "center", mb: 1 }}>
                  <Typography variant="subtitle1" component="h2" sx={{ mr: 1 }}>
                    {formatPaise(o.amountPaise)} · {o.target}
                    {o.operator ? ` · ${o.operator}` : ""}
                  </Typography>
                  <Chip size="small" label={`${ageText(o.ageMinutes)} old`} color={bucket.color} variant="outlined" />
                  <StatusChip status={o.status} outcome={rechargeOutcome(o.status)} />
                  {o.parked && <Chip size="small" color="error" label="Needs a person" />}
                </Box>
                <Facts
                  columns={2}
                  items={[
                    {
                      label: "Recharge",
                      value: (
                        <Link component={RouterLink} to={`/transactions/recharge/${encodeURIComponent(o.id)}`}>
                          {o.id}
                        </Link>
                      ),
                    },
                    {
                      label: "Customer",
                      value: (
                        <Link component={RouterLink} to={`/customers/${o.userId}`}>
                          {o.phone ?? "Customer"}
                        </Link>
                      ),
                    },
                    { label: "Provider", value: `${o.providerId ?? "—"} · ref ${o.providerReferenceId ?? "none"}` },
                    { label: "Last note", value: o.lastReason ?? "—" },
                    { label: "Created", value: formatDateTime(o.createdAt) },
                  ]}
                />
                {o.openRequestId ? (
                  <Alert severity="info" sx={{ mt: 1.5 }}>
                    A manual settlement is waiting for approval.{" "}
                    <Link component={RouterLink} to="/approvals" sx={touchLink}>
                      Open approvals
                    </Link>
                  </Alert>
                ) : (
                  canAct && (
                    <ActionRow>
                      <Button
                        variant="outlined"
                        onClick={() => check.mutate(o.id)}
                        disabled={check.isPending}
                        aria-busy={checking}
                      >
                        {checking ? "Asking the provider…" : "Check status now"}
                      </Button>
                      <Button
                        variant="outlined"
                        onClick={() => setAsking({ order: o, kind: "recharge_force_success" })}
                        disabled={!o.settleable}
                      >
                        Ask to mark successful
                      </Button>
                      <Button
                        variant="outlined"
                        color="error"
                        onClick={() => setAsking({ order: o, kind: "recharge_force_failed" })}
                        disabled={!o.settleable}
                      >
                        Ask to mark failed
                      </Button>
                      {!o.settleable && (
                        <Typography variant="body2" color="text.secondary" sx={{ flexBasis: "100%" }}>
                          The system is still working on it. You can ask to settle it once it needs a person or is 10
                          minutes old.
                        </Typography>
                      )}
                    </ActionRow>
                  )
                )}
              </Paper>
            );
          })}
        </Stack>
      </QueryState>
      <MoneyActionDialog
        target={
          asking && {
            id: asking.order.id,
            amountPaise: asking.order.amountPaise,
            label: `Recharge ${asking.order.target} for ${asking.order.phone ?? "customer"}`,
          }
        }
        kind={asking?.kind ?? null}
        onClose={(created) => {
          setAsking(null);
          if (created) {
            setNotice({ severity: "success", text: "Sent for approval. A second admin must approve it on Approvals." });
            void queryClient.invalidateQueries({ queryKey: ["cms", "pending-recharges"] });
            void queryClient.invalidateQueries({ queryKey: ["cms", "money-actions"] });
          }
        }}
      />
    </>
  );
}
