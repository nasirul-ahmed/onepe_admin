import { Alert, Box, Button, Link, Paper, Stack, Typography } from "@mui/material";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { moneyActionsApi } from "../api/cms";
import { type RewardAccountEntry, rewardAccountApi } from "../api/rewards";
import { useAuth } from "../auth/AuthProvider";
import { KIND_LABEL } from "../components/BackOfficeDialogs";
import { ActionRow, Facts, SectionCard } from "../components/Cards";
import { CustomerLink } from "../components/MoneyLists";
import { PageHeader, QueryState } from "../components/PageState";
import { NumberedList } from "../components/Paging";
import {
  refreshRewardAccount,
  REWARD_ACCOUNT_KEY,
  REWARD_ENTRIES_KEY,
  RewardAccountSettingsDialog,
  RewardMoneyDialog,
} from "../components/RewardAccountDialogs";
import { formatDateTime, formatPaise } from "../lib/format";
import { useNumberedList } from "../lib/useNumberedList";

const ENTRY_LABEL: Record<RewardAccountEntry["kind"], string> = {
  opening: "Opening amount",
  funding: "Money added",
  withdrawal: "Money taken out",
  scratch_card: "Scratch card reward",
  invite: "Invite reward",
};

function EntryRow({ entry }: { entry: RewardAccountEntry }) {
  const isIn = entry.amountPaise > 0;
  return (
    <Paper component="li" variant="outlined" sx={{ p: 2, minWidth: 0 }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", columnGap: 2 }}>
        <Typography sx={{ fontWeight: 600 }}>
          {ENTRY_LABEL[entry.kind]}
          {entry.userId && (
            <>
              {" to "}
              <CustomerLink userId={entry.userId} phone={entry.phone} />
            </>
          )}
        </Typography>
        <Typography
          sx={{ fontWeight: 600, fontVariantNumeric: "tabular-nums", color: isIn ? "success.main" : "text.primary" }}
        >
          {isIn && "+"}
          {formatPaise(entry.amountPaise)}
        </Typography>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
        {formatDateTime(entry.createdAt)} · balance after {formatPaise(entry.balanceAfterPaise)}
        {entry.bankReference && ` · bank reference ${entry.bankReference}`}
      </Typography>
      {entry.note && (
        <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
          {entry.note}
        </Typography>
      )}
    </Paper>
  );
}

/** The company money that pays for every reward: what is left, and each movement in and out. */
export function RewardAccountPage() {
  const { hasRole } = useAuth();
  const canAsk = hasRole("super_admin", "admin");
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<"reward_account_fund" | "reward_account_withdraw" | "settings" | null>(null);
  const overview = useQuery({ queryKey: REWARD_ACCOUNT_KEY, queryFn: rewardAccountApi.overview });
  const waiting = useQuery({
    queryKey: ["cms", "money-actions", "reward-account"],
    queryFn: () => moneyActionsApi.list({ status: "pending_approval", targetId: "main", limit: 1 }),
  }).data?.items[0];
  const list = useNumberedList(REWARD_ENTRIES_KEY, {}, rewardAccountApi.entries);
  const account = overview.data;

  const close = () => {
    setDialog(null);
    refreshRewardAccount(queryClient);
  };

  return (
    <>
      <PageHeader
        title="Rewards account"
        description="Company money that pays for invites and scratch cards. When it runs out, customers get no new rewards; payments carry on."
      />
      <Stack spacing={2}>
        <QueryState
          isLoading={overview.isLoading}
          error={overview.error}
          isEmpty={false}
          emptyText=""
          onRetry={() => void overview.refetch()}
        >
          {account && (
            <SectionCard title="Free for new rewards">
              <Typography component="p" variant="h4" sx={{ fontWeight: 700, overflowWrap: "anywhere", mb: 1 }}>
                {formatPaise(account.freePaise)}
              </Typography>
              {account.isLow && (
                <Alert severity="warning" sx={{ mb: 2 }}>
                  {account.freePaise > 0
                    ? `This is below ${formatPaise(account.lowBalancePaise)}. Add money before it runs out.`
                    : "The account is empty. Customers get no new rewards until money is added."}
                </Alert>
              )}
              {waiting && (
                <Alert severity="info" sx={{ mb: 2 }} role="status">
                  {KIND_LABEL[waiting.kind]}, {formatPaise(waiting.amountPaise)}: waiting for a second admin on{" "}
                  <Link component={RouterLink} to="/approvals">
                    Approvals
                  </Link>
                  .
                </Alert>
              )}
              <Facts
                figures
                items={[
                  { label: "Balance", value: formatPaise(account.balancePaise) },
                  { label: "Set aside for unopened scratch cards", value: formatPaise(account.reservedPaise) },
                  { label: "Added so far", value: formatPaise(account.addedPaise) },
                  { label: "Paid to customers so far", value: formatPaise(account.paidPaise) },
                  { label: "Taken out so far", value: formatPaise(account.takenOutPaise) },
                  { label: "Low balance warning", value: `below ${formatPaise(account.lowBalancePaise)}` },
                  { label: "Most per customer a year", value: formatPaise(account.yearlyLimitPaise) },
                ]}
              />
              {canAsk && (
                <ActionRow>
                  <Button variant="contained" disabled={!!waiting} onClick={() => setDialog("reward_account_fund")}>
                    Add money
                  </Button>
                  <Button
                    variant="outlined"
                    disabled={!!waiting || account.freePaise <= 0}
                    onClick={() => setDialog("reward_account_withdraw")}
                  >
                    Take money out
                  </Button>
                  {hasRole("super_admin") && (
                    <Button variant="outlined" onClick={() => setDialog("settings")}>
                      Change settings
                    </Button>
                  )}
                </ActionRow>
              )}
            </SectionCard>
          )}
        </QueryState>
        <SectionCard title="Every movement">
          <NumberedList list={list} emptyText="No money has moved yet.">
            {(rows) => (
              <Stack component="ul" spacing={1.5} sx={{ m: 0, p: 0, listStyle: "none" }}>
                {rows.map((entry) => (
                  <EntryRow key={entry.id} entry={entry} />
                ))}
              </Stack>
            )}
          </NumberedList>
        </SectionCard>
      </Stack>
      {account && dialog === "settings" && <RewardAccountSettingsDialog account={account} onClose={close} />}
      {account && dialog && dialog !== "settings" && (
        <RewardMoneyDialog kind={dialog} account={account} onClose={close} />
      )}
    </>
  );
}
