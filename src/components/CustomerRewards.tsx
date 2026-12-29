import { Alert, Box, Button, Chip, Paper, Stack, TextField, Typography } from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { type CustomerReward, rewardsApi } from "../api/rewards";
import { useAuth } from "../auth/AuthProvider";
import { formatDateTime, formatPaise } from "../lib/format";
import { Facts, SectionCard } from "./Cards";
import { QueryState } from "./PageState";
import { FormDialog } from "./RewardDialogs";

const STATUS: Record<
  CustomerReward["status"],
  { label: string; color: "success" | "info" | "warning" | "default" | "error" }
> = {
  ready: { label: "Not opened yet", color: "info" },
  opened: { label: "Opened", color: "success" },
  waiting: { label: "Waiting for the friend's payment", color: "info" },
  earned: { label: "Earned, not paid yet", color: "warning" },
  paid: { label: "Paid", color: "success" },
  not_paid: { label: "Not paid", color: "default" },
  expired: { label: "Expired", color: "default" },
  refused: { label: "Refused", color: "error" },
};

const NOT_PAID_REASON: Record<NonNullable<CustomerReward["reason"]>, string> = {
  monthly_limit: "The monthly limit of paid friends was reached.",
  yearly_limit: "The yearly limit per customer was reached.",
  phone_used: "The friend's phone already earned an invite reward, or this customer has used it.",
  account_blocked: "This customer or their wallet was blocked when the friend paid.",
  rewards_off: "Invites were switched off when the friend joined.",
  earlier_rules: "Joined before the first-payment rule; nothing was paid then.",
};

const MIN_REASON = 5;
const isOpen = ({ status }: CustomerReward) => status === "ready" || status === "waiting" || status === "earned";
const customerRewardsKey = (customerId: string) => ["cms", "customer-rewards", customerId];

function RefuseDialog(props: { reward: CustomerReward; customerId: string; onClose: () => void }) {
  const { reward, customerId, onClose } = props;
  const [reason, setReason] = useState("");
  const queryClient = useQueryClient();
  const refuse = useMutation({
    mutationFn: () => rewardsApi.refuse(reward.type, reward.id, reason.trim()),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: customerRewardsKey(customerId) });
      onClose();
    },
  });
  const submit = () => {
    if (reason.trim().length < MIN_REASON) return `Write a reason of at least ${MIN_REASON} characters.`;
    refuse.mutate();
  };
  return (
    <FormDialog
      title="Refuse this reward?"
      saveLabel="Refuse"
      isSaving={refuse.isPending}
      error={refuse.error}
      submit={submit}
      onClose={onClose}
    >
      <Alert severity="warning">
        {reward.title}: the customer won't get this reward, and it can't be given back. The owner is told.
      </Alert>
      <TextField
        label="Reason"
        required
        autoFocus
        multiline
        minRows={2}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        helperText="Saved in the audit log. The customer doesn't see it."
        slotProps={{ htmlInput: { maxLength: 500 } }}
      />
    </FormDialog>
  );
}

/** What this customer got from scratch cards and invites, and what is still open. */
export function CustomerRewards({ customerId }: { customerId: string }) {
  const canRefuse = useAuth().hasRole("super_admin", "admin");
  const [refusing, setRefusing] = useState<CustomerReward | null>(null);
  const query = useQuery({
    queryKey: customerRewardsKey(customerId),
    queryFn: () => rewardsApi.ofCustomer(customerId),
  });
  const data = query.data;

  return (
    <QueryState
      isLoading={query.isLoading}
      error={query.error}
      isEmpty={false}
      emptyText=""
      onRetry={() => void query.refetch()}
    >
      {data && (
        <Stack spacing={2}>
          <SectionCard title="Rewards received">
            <Facts
              figures
              items={[
                {
                  label: "This financial year",
                  value: `${formatPaise(data.thisYearPaise)} of ${formatPaise(data.yearlyLimitPaise)}`,
                },
                { label: "On unopened cards", value: formatPaise(data.unopenedPaise) },
                { label: "Ever", value: formatPaise(data.everPaise) },
              ]}
            />
          </SectionCard>
          {data.items.length === 0 && (
            <Paper variant="outlined" sx={{ p: 3, textAlign: "center" }}>
              <Typography color="text.secondary">No scratch cards or invites yet.</Typography>
            </Paper>
          )}
          <Stack component="ul" spacing={1.5} sx={{ m: 0, p: 0, listStyle: "none" }}>
            {data.items.map((reward) => (
              <Paper key={reward.id} component="li" variant="outlined" sx={{ p: 2, minWidth: 0 }}>
                <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", columnGap: 2 }}>
                  <Typography sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
                    {reward.type === "card" ? `Scratch card: ${reward.title}` : reward.title}
                  </Typography>
                  {reward.amountPaise > 0 && (
                    <Typography sx={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                      {formatPaise(reward.amountPaise)}
                    </Typography>
                  )}
                </Box>
                <Typography variant="body2" color="text.secondary">
                  {formatDateTime(reward.createdAt)}
                  {isOpen(reward) && reward.status !== "earned" && ` · until ${formatDateTime(reward.expiresAt)}`}
                  {reward.settledAt && ` · settled ${formatDateTime(reward.settledAt)}`}
                </Typography>
                {(reward.note || reward.reason) && (
                  <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
                    {reward.note ?? NOT_PAID_REASON[reward.reason!]}
                  </Typography>
                )}
                <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, mt: 1 }}>
                  <Chip size="small" color={STATUS[reward.status].color} label={STATUS[reward.status].label} />
                  {canRefuse && isOpen(reward) && (
                    <Button size="small" variant="outlined" color="error" onClick={() => setRefusing(reward)}>
                      Refuse
                    </Button>
                  )}
                </Box>
              </Paper>
            ))}
          </Stack>
        </Stack>
      )}
      {refusing && <RefuseDialog reward={refusing} customerId={customerId} onClose={() => setRefusing(null)} />}
    </QueryState>
  );
}
