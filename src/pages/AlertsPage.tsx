import { Alert, Box, Button, Chip, FormControlLabel, Paper, Stack, Switch, Typography } from "@mui/material";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { errorMessage } from "../api/client";
import { alertsApi } from "../api/cms";
import type { OwnerAlert } from "../api/types";
import { ActionRow } from "../components/Cards";
import { LoadMore } from "../components/MoneyLists";
import { PageHeader, QueryState } from "../components/PageState";
import { formatDateTime } from "../lib/format";

/** Where an alert's subject lives in the admin app. */
function entityLink(a: OwnerAlert): { to: string; label: string } | null {
  switch (a.entityType) {
    case "money_action":
      return { to: "/approvals?view=all", label: "Open approvals" };
    case "customer":
      return { to: `/customers/${a.entityId}`, label: "Open customer" };
    case "topup":
      return { to: `/transactions/topup/${a.entityId}`, label: "Open top-up" };
    case "service_order":
      return { to: `/transactions/recharge/${encodeURIComponent(a.entityId)}`, label: "Open recharge" };
    case "plan_price_alert":
      return { to: "/plans/price-alerts", label: "Open price alerts" };
    default:
      return null;
  }
}

const SEVERITY_CHIP = {
  info: { label: "Info", color: "default" },
  warning: { label: "Important", color: "warning" },
  error: { label: "Problem", color: "error" },
} as const;

/**
 * Back office BO3.1 (owner decision D4): every manual money action, approval request, account action and reviewed
 * top-up, for super admins. Email comes later.
 */
export function AlertsPage() {
  const queryClient = useQueryClient();
  const [unseenOnly, setUnseenOnly] = useState(true);
  const query = useInfiniteQuery({
    queryKey: ["cms", "alerts", unseenOnly],
    queryFn: ({ pageParam }) => alertsApi.list(unseenOnly, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    refetchInterval: 60_000,
  });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["cms", "alerts"] });
    void queryClient.invalidateQueries({ queryKey: ["cms", "alerts-count"] });
  };
  const seen = useMutation({ mutationFn: alertsApi.seen, onSuccess: refresh });
  const seenAll = useMutation({ mutationFn: alertsApi.seenAll, onSuccess: refresh });
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const error = seen.error ?? seenAll.error;

  return (
    <>
      <PageHeader
        title="Alerts"
        description="What staff did that you should know about: money actions and their approvals, account actions, reviewed top-ups."
        actions={
          <Button
            variant="outlined"
            onClick={() => seenAll.mutate()}
            disabled={seenAll.isPending}
            aria-busy={seenAll.isPending}
          >
            Mark all seen
          </Button>
        }
      />
      <FormControlLabel
        control={<Switch checked={unseenOnly} onChange={(e) => setUnseenOnly(e.target.checked)} />}
        label="Only unseen"
        sx={{ mb: 1 }}
      />
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {errorMessage(error)}
        </Alert>
      )}
      <QueryState
        isLoading={query.isLoading}
        error={query.error}
        isEmpty={items.length === 0}
        emptyText={unseenOnly ? "You're up to date." : "No alerts yet."}
        onRetry={() => void query.refetch()}
      >
        <Stack spacing={1.5}>
          {items.map((a) => {
            const link = entityLink(a);
            const chip = SEVERITY_CHIP[a.severity];
            return (
              <Paper
                key={a.id}
                variant="outlined"
                sx={{ p: 2, minWidth: 0, bgcolor: a.seenAt ? "transparent" : undefined }}
              >
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, alignItems: "center", mb: 1 }}>
                  <Chip size="small" label={chip.label} color={chip.color} variant="outlined" />
                  <Typography variant="body2" color="text.secondary">
                    {formatDateTime(a.createdAt)}
                    {a.seenAt && ` · seen ${formatDateTime(a.seenAt)}`}
                  </Typography>
                </Box>
                <Typography
                  variant="body2"
                  color={a.seenAt ? "text.secondary" : undefined}
                  sx={{ overflowWrap: "anywhere" }}
                >
                  {a.summary}
                </Typography>
                <ActionRow sx={{ mt: 1.5 }}>
                  {link && (
                    <Button component={RouterLink} to={link.to} variant="outlined" size="small">
                      {link.label}
                    </Button>
                  )}
                  {!a.seenAt && (
                    <Button
                      size="small"
                      onClick={() => seen.mutate(a.id)}
                      disabled={seen.isPending && seen.variables === a.id}
                    >
                      Mark seen
                    </Button>
                  )}
                </ActionRow>
              </Paper>
            );
          })}
        </Stack>
        <LoadMore
          hasMore={!!query.hasNextPage}
          loading={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        />
      </QueryState>
    </>
  );
}
