import { Alert, Box, Button, Chip, Paper, Stack, Tab, Tabs, Typography } from "@mui/material";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { errorMessage } from "../api/client";
import { planPriceAlertsApi } from "../api/cms";
import type { PlanPriceAlert } from "../api/types";
import { useAuth } from "../auth/AuthProvider";
import { NoteDialog } from "../components/BackOfficeDialogs";
import { ActionRow, Facts } from "../components/Cards";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { LoadMore } from "../components/MoneyLists";
import { PageHeader, QueryState } from "../components/PageState";
import { formatDateTime, formatPaise } from "../lib/format";

const PLAN_STATE = {
  on_sale: { label: "On sale", color: "success" },
  hidden: { label: "Not sold: stopped by staff", color: "warning" },
  withdrawn: { label: "Not sold: gone from the provider's list", color: "default" },
} as const;

const planTitle = (alert: PlanPriceAlert) => `${alert.operatorId} · ${alert.circleId}`;

function PriceAlertCard(props: {
  alert: PlanPriceAlert;
  canAct: boolean;
  isRefreshing: boolean;
  isBusy: boolean;
  onHandle: () => void;
  onChangeSale: () => void;
  onRefresh: () => void;
}) {
  const { alert, canAct, isRefreshing, isBusy, onHandle, onChangeSale, onRefresh } = props;
  const planState = PLAN_STATE[alert.planState];
  const times = alert.refusedCount === 1 ? "1 recharge" : `${alert.refusedCount} recharges`;
  return (
    <Paper variant="outlined" sx={{ p: 2, minWidth: 0 }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, alignItems: "center", mb: 1 }}>
        <Typography variant="subtitle1" component="h2" sx={{ mr: 1, overflowWrap: "anywhere" }}>
          {planTitle(alert)}
        </Typography>
        <Chip size="small" label={planState.label} color={planState.color} variant="outlined" />
      </Box>
      <Facts
        columns={2}
        items={[
          { label: "Plan", value: alert.planName ?? alert.planId },
          { label: "Customer saw", value: formatPaise(alert.shownPaise) },
          { label: "Price then", value: formatPaise(alert.chargedPricePaise) },
          { label: "Price now", value: alert.livePricePaise === null ? "No price" : formatPaise(alert.livePricePaise) },
          { label: "Refused", value: times },
          { label: "Last time", value: formatDateTime(alert.lastSeenAt) },
          ...(alert.reviewedAt
            ? [
                { label: "Handled", value: `${formatDateTime(alert.reviewedAt)} by ${alert.reviewedByEmail ?? "—"}` },
                { label: "Note", value: alert.reviewNote },
              ]
            : []),
        ]}
      />
      {canAct && (
        <ActionRow>
          {!alert.reviewedAt && (
            <Button variant="outlined" onClick={onHandle}>
              Mark handled
            </Button>
          )}
          <Button variant="outlined" onClick={onRefresh} disabled={isBusy} aria-busy={isRefreshing}>
            {isRefreshing ? "Refreshing…" : "Refresh plans"}
          </Button>
          {/* Only the provider can bring back a plan it withdrew. */}
          {alert.planState !== "withdrawn" && (
            <Button
              variant="outlined"
              color={alert.planState === "on_sale" ? "error" : "primary"}
              onClick={onChangeSale}
              disabled={isBusy}
            >
              {alert.planState === "on_sale" ? "Stop selling" : "Sell again"}
            </Button>
          )}
        </ActionRow>
      )}
    </Paper>
  );
}

/**
 * M11.9: recharges refused because the plan's price was not the one the customer saw. Nobody was charged; the customer
 * decides again at the new price. Staff check that the new price is right, and can stop selling the plan if it isn't.
 */
export function PlanPriceAlertsPage() {
  const { hasRole } = useAuth();
  const canAct = hasRole("super_admin", "admin");
  const [params, setParams] = useSearchParams();
  const state = params.get("state") === "reviewed" ? "reviewed" : "open";
  const queryClient = useQueryClient();
  const [handling, setHandling] = useState<PlanPriceAlert | null>(null);
  const [changingSale, setChangingSale] = useState<PlanPriceAlert | null>(null);
  const [notice, setNotice] = useState<{ severity: "success" | "error"; text: string } | null>(null);

  const query = useInfiniteQuery({
    queryKey: ["cms", "plan-price-alerts", state],
    queryFn: ({ pageParam }) => planPriceAlertsApi.list(state, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];

  const done = (text: string) => {
    setNotice({ severity: "success", text });
    void queryClient.invalidateQueries({ queryKey: ["cms", "plan-price-alerts"] });
    void queryClient.invalidateQueries({ queryKey: ["cms", "plan-price-alerts-count"] });
  };

  const refresh = useMutation({
    mutationFn: (alert: PlanPriceAlert) => planPriceAlertsApi.refreshPlans(alert.id),
    onSuccess: ({ planCount }, alert) => done(`${planTitle(alert)} is up to date: ${planCount} plans on sale.`),
    onError: (e) => setNotice({ severity: "error", text: errorMessage(e) }),
  });
  const changeSale = useMutation({
    mutationFn: (alert: PlanPriceAlert) => planPriceAlertsApi.setHidden(alert.id, alert.planState === "on_sale"),
    onSuccess: (_, alert) => {
      setChangingSale(null);
      done(alert.planState === "on_sale" ? "The plan is no longer sold." : "The plan is sold again.");
    },
  });
  const isStopping = changingSale?.planState === "on_sale";

  return (
    <>
      <PageHeader
        title="Plan price alerts"
        description="Recharges refused because the plan's price had changed since the customer saw it. Nobody was charged. Check that the new price is right, then mark the alert handled."
      />
      <Tabs
        value={state}
        onChange={(_, v) => setParams(v === "open" ? {} : { state: v }, { replace: true })}
        sx={{ mb: 2 }}
        aria-label="Which price alerts"
      >
        <Tab value="open" label="To check" />
        <Tab value="reviewed" label="Handled" />
      </Tabs>
      {notice && (
        <Alert severity={notice.severity} onClose={() => setNotice(null)} sx={{ mb: 2 }} role="status">
          {notice.text}
        </Alert>
      )}
      <QueryState
        isLoading={query.isLoading}
        error={query.error}
        isEmpty={items.length === 0}
        emptyText={state === "open" ? "No price changes to check." : "No handled alerts yet."}
        onRetry={() => void query.refetch()}
      >
        <Stack spacing={1.5}>
          {items.map((alert) => (
            <PriceAlertCard
              key={alert.id}
              alert={alert}
              canAct={canAct}
              isRefreshing={refresh.isPending && refresh.variables.id === alert.id}
              isBusy={refresh.isPending}
              onHandle={() => setHandling(alert)}
              onChangeSale={() => {
                changeSale.reset();
                setChangingSale(alert);
              }}
              onRefresh={() => refresh.mutate(alert)}
            />
          ))}
        </Stack>
        <LoadMore
          hasMore={!!query.hasNextPage}
          loading={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        />
      </QueryState>
      <NoteDialog
        open={!!handling}
        title="Mark this alert handled"
        body={
          handling && (
            <>
              {planTitle(handling)}: shown at {formatPaise(handling.shownPaise)}, costs{" "}
              {formatPaise(handling.chargedPricePaise)}. This records that you checked it. It changes no price and moves
              no money.
            </>
          )
        }
        label="What you found"
        minLength={5}
        submitLabel="Mark handled"
        submit={(note) => planPriceAlertsApi.review(handling!.id, note)}
        onClose={(result) => {
          setHandling(null);
          if (result) done("Marked handled.");
        }}
      />
      <ConfirmDialog
        open={!!changingSale}
        title={isStopping ? "Stop selling this plan?" : "Sell this plan again?"}
        body={
          isStopping
            ? "Customers can't choose it any more until you sell it again. Recharges already started are not affected."
            : "Customers can choose it again at its current price."
        }
        confirmLabel={isStopping ? "Stop selling" : "Sell again"}
        danger={isStopping}
        busy={changeSale.isPending}
        error={changeSale.error ? errorMessage(changeSale.error) : null}
        onConfirm={() => changingSale && changeSale.mutate(changingSale)}
        onClose={() => setChangingSale(null)}
      />
    </>
  );
}
