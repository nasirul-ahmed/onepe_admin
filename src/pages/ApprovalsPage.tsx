import { Alert, Box, Button, Chip, Link, Paper, Stack, Tab, Tabs, Typography } from "@mui/material";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import { errorMessage } from "../api/client";
import { moneyActionsApi } from "../api/cms";
import type { MoneyAction, MoneyActionKind, MoneyActionStatus } from "../api/types";
import { useAuth } from "../auth/AuthProvider";
import { KIND_LABEL, NoteDialog } from "../components/BackOfficeDialogs";
import { ActionRow, Facts } from "../components/Cards";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { LoadMore } from "../components/MoneyLists";
import { PageHeader, QueryState } from "../components/PageState";
import { refreshRewardAccount } from "../components/RewardAccountDialogs";
import { formatDateTime, formatPaise } from "../lib/format";

type View = "waiting" | "mine" | "all";

const STATUS_CHIP: Record<
  MoneyActionStatus,
  { label: string; color: "default" | "info" | "success" | "error" | "warning" }
> = {
  pending_approval: { label: "Waiting for approval", color: "info" },
  executed: { label: "Approved and done", color: "success" },
  rejected: { label: "Rejected", color: "default" },
  cancelled: { label: "Withdrawn", color: "default" },
  expired: { label: "Expired", color: "default" },
  failed: { label: "Approved, could not run", color: "error" },
};

const isRewardAccount = (kind: MoneyActionKind) => kind.startsWith("reward_account");

/** What was done, for an approved request. */
function resultText({ kind, result }: MoneyAction): string {
  if (isRewardAccount(kind)) return `Done. ${formatPaise(result?.freeAfterPaise ?? 0)} was free for rewards after it.`;
  return `Was ${result?.orderStatusBefore}; ${result?.holdApplied ? "the held money moved" : "the hold had already ended this way"}.`;
}

/**
 * Back office BO3.2: manual money actions wait here until a second admin decides (owner decision D1: every one needs a
 * second person). The person who asked can't approve their own request; the server enforces this too.
 */
export function ApprovalsPage() {
  const { user, hasRole } = useAuth();
  const canAct = hasRole("super_admin", "admin");
  const [params, setParams] = useSearchParams();
  const view = (["mine", "all"].includes(params.get("view") ?? "") ? params.get("view") : "waiting") as View;
  const queryClient = useQueryClient();
  const [deciding, setDeciding] = useState<{ action: MoneyAction; how: "approve" | "reject" | "cancel" } | null>(null);
  const [notice, setNotice] = useState<{ severity: "success" | "error" | "info"; text: string } | null>(null);

  const query = useInfiniteQuery({
    queryKey: ["cms", "money-actions", view],
    queryFn: ({ pageParam }) =>
      moneyActionsApi.list({
        status: view === "waiting" ? "pending_approval" : undefined,
        mine: view === "mine" || undefined,
        cursor: pageParam,
        limit: 30,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    refetchInterval: 60_000,
  });
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const cancel = useMutation({
    mutationFn: (id: string) => moneyActionsApi.cancel(id),
    onSuccess: (r) => {
      setDeciding(null);
      after(r);
    },
  });

  const after = (result: MoneyAction) => {
    const text =
      result.status === "executed"
        ? `Approved. ${isRewardAccount(result.kind) ? "The rewards account is updated" : "The recharge is settled"} and the owner has been told.`
        : result.status === "failed"
          ? `Approved, but it could not run: ${result.result?.error ?? "unknown reason"} No money moved.`
          : result.status === "rejected"
            ? "Rejected. Nothing changed."
            : "Withdrawn.";
    setNotice({ severity: result.status === "failed" ? "error" : "success", text });
    void queryClient.invalidateQueries({ queryKey: ["cms", "money-actions"] });
    void queryClient.invalidateQueries({ queryKey: ["cms", "pending-recharges"] });
    refreshRewardAccount(queryClient);
  };

  return (
    <>
      <PageHeader
        title="Approvals"
        description="Manual money actions need a second person. Check the evidence before you approve: approving makes the change at once."
      />
      <Tabs
        value={view}
        onChange={(_, v) => setParams(v === "waiting" ? {} : { view: v }, { replace: true })}
        sx={{ mb: 2 }}
        variant="scrollable"
        aria-label="Which requests"
      >
        <Tab value="waiting" label="Waiting for approval" />
        <Tab value="mine" label="My requests" />
        <Tab value="all" label="All" />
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
        emptyText={view === "waiting" ? "Nothing is waiting for approval." : "No requests yet."}
        onRetry={() => void query.refetch()}
      >
        <Stack spacing={1.5}>
          {items.map((a) => {
            const mine = a.makerId === user?.id;
            const open = a.status === "pending_approval";
            const chip = STATUS_CHIP[a.status];
            return (
              <Paper key={a.id} variant="outlined" sx={{ p: 2, minWidth: 0 }}>
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, alignItems: "center", mb: 1 }}>
                  <Typography variant="subtitle1" component="h2" sx={{ mr: 1 }}>
                    {KIND_LABEL[a.kind]} · {formatPaise(a.amountPaise)}
                  </Typography>
                  <Chip size="small" label={chip.label} color={chip.color} variant="outlined" />
                  {mine && <Chip size="small" label="You asked" variant="outlined" />}
                </Box>
                <Facts
                  columns={2}
                  items={[
                    isRewardAccount(a.kind)
                      ? {
                          label: "Account",
                          value: (
                            <Link component={RouterLink} to="/reward-account">
                              Rewards account
                            </Link>
                          ),
                        }
                      : {
                          label: "Recharge",
                          value: (
                            <Link
                              component={RouterLink}
                              to={`/transactions/recharge/${encodeURIComponent(a.targetId)}`}
                            >
                              {a.targetId}
                            </Link>
                          ),
                        },
                    ...(a.payload.bankReference ? [{ label: "Bank reference", value: a.payload.bankReference }] : []),
                    { label: "Reason", value: a.reason },
                    ...(a.ticketRef ? [{ label: "Ticket", value: a.ticketRef }] : []),
                    ...(a.payload.providerReferenceId
                      ? [{ label: "Provider reference", value: a.payload.providerReferenceId }]
                      : []),
                    { label: "Asked by", value: `${a.makerEmail}, ${formatDateTime(a.createdAt)}` },
                    open
                      ? { label: "Expires", value: formatDateTime(a.expiresAt) }
                      : {
                          label: "Decided by",
                          value: a.checkerEmail ? `${a.checkerEmail}, ${formatDateTime(a.decidedAt)}` : "—",
                        },
                    ...(a.decisionNote ? [{ label: "Note", value: a.decisionNote }] : []),
                    ...(a.result?.error ? [{ label: "Why it didn't run", value: a.result.error }] : []),
                    ...(a.status === "executed" && a.result
                      ? [
                          {
                            label: "Result",
                            value: resultText(a),
                          },
                        ]
                      : []),
                  ]}
                />
                {open && canAct && mine && (
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    Another admin must approve or reject this.
                  </Typography>
                )}
                {open && canAct && (
                  <ActionRow>
                    {mine ? (
                      <Button variant="outlined" onClick={() => setDeciding({ action: a, how: "cancel" })}>
                        Withdraw
                      </Button>
                    ) : (
                      <>
                        <Button variant="contained" onClick={() => setDeciding({ action: a, how: "approve" })}>
                          Approve
                        </Button>
                        <Button
                          variant="outlined"
                          color="error"
                          onClick={() => setDeciding({ action: a, how: "reject" })}
                        >
                          Reject
                        </Button>
                      </>
                    )}
                  </ActionRow>
                )}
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

      <NoteDialog
        open={deciding?.how === "approve"}
        title="Approve and run it now?"
        body={
          deciding && (
            <>
              {KIND_LABEL[deciding.action.kind]}: {deciding.action.payload.bankReference ?? deciding.action.targetId},{" "}
              {formatPaise(deciding.action.amountPaise)}. Asked by {deciding.action.makerEmail}: “
              {deciding.action.reason}”.{" "}
              {deciding.action.kind === "reward_account_fund"
                ? "Approve only when you can see this transfer in the company bank account."
                : deciding.action.kind === "reward_account_withdraw"
                  ? "The money can't be used for rewards afterwards."
                  : "This settles the recharge and moves the held money at once."}{" "}
              The owner is told.
            </>
          )
        }
        label="Note"
        minLength={0}
        submitLabel="Approve"
        submit={(note) => moneyActionsApi.approve(deciding!.action.id, note || undefined)}
        onClose={(r) => {
          setDeciding(null);
          if (r) after(r);
        }}
      />
      <NoteDialog
        open={deciding?.how === "reject"}
        title="Reject this request?"
        body="Nothing changes. Say why, so the person who asked knows what to check."
        label="Why"
        minLength={5}
        submitLabel="Reject"
        danger
        submit={(note) => moneyActionsApi.reject(deciding!.action.id, note)}
        onClose={(r) => {
          setDeciding(null);
          if (r) after(r);
        }}
      />
      <ConfirmDialog
        open={deciding?.how === "cancel"}
        title="Withdraw your request?"
        body="Nothing changes. You can ask again later."
        confirmLabel="Withdraw"
        busy={cancel.isPending}
        error={cancel.error ? errorMessage(cancel.error) : null}
        onConfirm={() => cancel.mutate(deciding!.action.id)}
        onClose={() => {
          setDeciding(null);
          cancel.reset();
        }}
      />
    </>
  );
}
