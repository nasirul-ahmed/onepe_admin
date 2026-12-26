import { Alert, Box, Button, Link, Paper, Stack, Tab, Tabs, Typography } from "@mui/material";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import { queuesApi } from "../api/cms";
import type { FlaggedTopup } from "../api/types";
import { useAuth } from "../auth/AuthProvider";
import { NoteDialog } from "../components/BackOfficeDialogs";
import { ActionRow, Facts } from "../components/Cards";
import { LoadMore, StatusChip, topupOutcome } from "../components/MoneyLists";
import { PageHeader, QueryState } from "../components/PageState";
import { formatDateTime, formatPaise } from "../lib/format";

/**
 * Back office BO3.5: top-ups the system flagged for a person (amount mismatch, refund after credit, order creation
 * failed). "Mark reviewed" records that someone looked, with a note; it moves no money.
 */
export function FlaggedTopupsPage() {
  const { hasRole } = useAuth();
  const canAct = hasRole("super_admin", "admin");
  const [params, setParams] = useSearchParams();
  const state = params.get("state") === "reviewed" ? "reviewed" : "open";
  const queryClient = useQueryClient();
  const [reviewing, setReviewing] = useState<FlaggedTopup | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const query = useInfiniteQuery({
    queryKey: ["cms", "flagged-topups", state],
    queryFn: ({ pageParam }) => queuesApi.flaggedTopups(state, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <>
      <PageHeader
        title="Flagged top-ups"
        description="Top-ups the system couldn't settle cleanly. Check each one with the gateway, then mark it reviewed with what you found."
      />
      <Tabs
        value={state}
        onChange={(_, v) => setParams(v === "open" ? {} : { state: v }, { replace: true })}
        sx={{ mb: 2 }}
        aria-label="Which flagged top-ups"
      >
        <Tab value="open" label="Waiting for review" />
        <Tab value="reviewed" label="Reviewed" />
      </Tabs>
      {done && (
        <Alert severity="success" onClose={() => setDone(null)} sx={{ mb: 2 }} role="status">
          {done}
        </Alert>
      )}
      <QueryState
        isLoading={query.isLoading}
        error={query.error}
        isEmpty={items.length === 0}
        emptyText={state === "open" ? "Nothing waiting for review." : "No reviewed top-ups yet."}
        onRetry={() => void query.refetch()}
      >
        <Stack spacing={1.5}>
          {items.map((t) => (
            <Paper key={t.id} variant="outlined" sx={{ p: 2, minWidth: 0 }}>
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, alignItems: "center", mb: 1 }}>
                <Typography variant="subtitle1" component="h2" sx={{ mr: 1 }}>
                  {formatPaise(t.amountPaise)} · {t.gateway}
                </Typography>
                <StatusChip status={t.status} outcome={topupOutcome(t.status)} />
              </Box>
              <Alert severity="warning" sx={{ mb: 1.5 }}>
                {t.reviewReason}
              </Alert>
              <Facts
                columns={2}
                items={[
                  {
                    label: "Top-up",
                    value: (
                      <Link component={RouterLink} to={`/transactions/topup/${t.id}`}>
                        {t.referenceId}
                      </Link>
                    ),
                  },
                  {
                    label: "Customer",
                    value: (
                      <Link component={RouterLink} to={`/customers/${t.userId}`}>
                        {t.phone ?? "Customer"}
                      </Link>
                    ),
                  },
                  { label: "Created", value: formatDateTime(t.createdAt) },
                  ...(t.reviewedAt
                    ? [
                        { label: "Reviewed", value: `${formatDateTime(t.reviewedAt)} by ${t.reviewedByEmail ?? "—"}` },
                        { label: "Note", value: t.reviewNote },
                      ]
                    : []),
                ]}
              />
              {canAct && !t.reviewedAt && (
                <ActionRow>
                  <Button variant="outlined" onClick={() => setReviewing(t)}>
                    Mark reviewed
                  </Button>
                </ActionRow>
              )}
            </Paper>
          ))}
        </Stack>
        <LoadMore
          hasMore={!!query.hasNextPage}
          loading={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        />
      </QueryState>
      <NoteDialog
        open={!!reviewing}
        title="Mark this top-up reviewed"
        body={
          reviewing && (
            <>
              {reviewing.referenceId} · {formatPaise(reviewing.amountPaise)}: “{reviewing.reviewReason}”. This records
              that you checked it. It doesn't move money; the owner is told.
            </>
          )
        }
        label="What you found"
        minLength={5}
        submitLabel="Mark reviewed"
        submit={(note) => queuesApi.reviewTopup(reviewing!.id, note)}
        onClose={(result) => {
          setReviewing(null);
          if (result) {
            setDone("Marked reviewed.");
            void queryClient.invalidateQueries({ queryKey: ["cms", "flagged-topups"] });
            void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
          }
        }}
      />
    </>
  );
}
