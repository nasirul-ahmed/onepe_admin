import { Alert, Box, Button, Chip, LinearProgress, Link, Stack, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { type RewardCampaign, type RewardPrize, rewardAccountApi, rewardsApi } from "../api/rewards";
import { useAuth } from "../auth/AuthProvider";
import { ActionRow, Facts, RowCard, SectionCard } from "../components/Cards";
import { PageHeader, QueryState } from "../components/PageState";
import { REWARD_ACCOUNT_KEY } from "../components/RewardAccountDialogs";
import { CampaignDialog, CodesDialog, PrizeDialog, REWARDS_KEY } from "../components/RewardDialogs";
import { formatDateTime, formatPaise } from "../lib/format";

type OpenDialog =
  | { kind: "campaign"; campaign: RewardCampaign }
  | { kind: "prize"; campaign: RewardCampaign; prize: RewardPrize | null }
  | { kind: "codes"; prize: RewardPrize }
  | null;

function facts(c: RewardCampaign) {
  if (c.trigger === "INVITE") {
    return [
      { label: "Inviter gets, per friend", value: formatPaise(c.amountPaise) },
      { label: "Friend's first payment, at least", value: formatPaise(c.minAmountPaise) },
      { label: "Paid friends per inviter a month", value: c.monthlyLimitPerUser },
      { label: "Friends who joined", value: c.given },
      { label: "Invites paid", value: c.opened },
      { label: "Invites not paid yet", value: c.waiting },
      { label: "Paid so far", value: formatPaise(c.paidPaise) },
    ];
  }
  return [
    { label: "Smallest payment that earns a card", value: formatPaise(c.minAmountPaise) },
    { label: "Cards given", value: c.given },
    { label: "Cards scratched", value: c.opened },
    { label: "Cards not opened yet", value: c.waiting },
    { label: "Paid so far", value: formatPaise(c.paidPaise) },
    { label: "Promised in cards not scratched yet", value: formatPaise(c.spentPaise - c.paidPaise) },
  ];
}

function PrizeRow(props: {
  prize: RewardPrize;
  campaign: RewardCampaign;
  canEdit: boolean;
  canAddCodes: boolean;
  onOpen: (dialog: OpenDialog) => void;
}) {
  const { prize, campaign, canEdit, canAddCodes, onOpen } = props;
  const about =
    prize.kind === "cash"
      ? `${formatPaise(prize.amountPaise)} to the wallet`
      : [prize.brandName, prize.sharedCode && `code ${prize.sharedCode}`].filter(Boolean).join(" · ");
  return (
    <RowCard
      main={
        <>
          <Typography sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>{prize.title}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
            {about}
            {prize.validUntil && ` · until ${formatDateTime(prize.validUntil)}`}
          </Typography>
        </>
      }
      tags={
        <>
          <Chip size="small" color={prize.isActive ? "success" : "default"} label={prize.isActive ? "On" : "Off"} />
          <Chip
            size="small"
            variant="outlined"
            label={prize.maxCards ? `${prize.issuedCount} of ${prize.maxCards} given` : `${prize.issuedCount} given`}
          />
          {prize.freeCodes !== null && (
            <Chip size="small" color={prize.freeCodes ? "default" : "error"} label={`${prize.freeCodes} codes left`} />
          )}
        </>
      }
      actions={
        (canEdit || (canAddCodes && prize.usesUniqueCodes)) && (
          <>
            {canAddCodes && prize.usesUniqueCodes && (
              <Button size="small" variant="outlined" onClick={() => onOpen({ kind: "codes", prize })}>
                Add codes
              </Button>
            )}
            {canEdit && (
              <Button size="small" variant="outlined" onClick={() => onOpen({ kind: "prize", campaign, prize })}>
                Edit
              </Button>
            )}
          </>
        )
      }
    />
  );
}

/** What OnePe gives away: money for invites, and scratch cards for a customer's first recharge and first top-up. */
export function RewardsPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole("super_admin");
  const canAddCodes = hasRole("super_admin", "admin");
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const overview = useQuery({ queryKey: REWARDS_KEY, queryFn: rewardsApi.overview });
  const account = useQuery({ queryKey: REWARD_ACCOUNT_KEY, queryFn: rewardAccountApi.overview });
  const close = () => setDialog(null);

  return (
    <>
      <PageHeader
        title="Rewards"
        description="Money and coupons OnePe gives to customers. Nothing is given beyond a budget or the rewards account. Only super admins change these settings, and every change is logged and reported to the owner."
        actions={
          <Button component={RouterLink} to="/reports/rewards" variant="outlined">
            Report
          </Button>
        }
      />
      <QueryState
        isLoading={overview.isLoading}
        error={overview.error}
        isEmpty={!overview.data?.length}
        emptyText="No rewards are set up."
        onRetry={() => void overview.refetch()}
      >
        <Stack spacing={2}>
          {account.data && (
            <Alert severity={account.data.isLow ? "warning" : "info"}>
              {formatPaise(account.data.freePaise)} is free in the{" "}
              <Link component={RouterLink} to="/reward-account">
                rewards account
              </Link>
              , which pays for all rewards. {account.data.isLow && "When it is empty, customers get no new rewards."}
            </Alert>
          )}
          {overview.data?.map((campaign) => {
            const left = campaign.budgetPaise - campaign.spentPaise;
            const isCards = campaign.trigger !== "INVITE";
            return (
              <SectionCard key={campaign.trigger} title={isCards ? `${campaign.name}: scratch card` : campaign.name}>
                <Stack spacing={2}>
                  <Box>
                    <Chip
                      size="small"
                      color={campaign.isActive ? "success" : "default"}
                      label={campaign.isActive ? "On" : "Off"}
                    />
                  </Box>
                  <Box>
                    <Typography variant="body2" sx={{ mb: 0.5 }}>
                      {formatPaise(campaign.spentPaise)} of {formatPaise(campaign.budgetPaise)} budget used
                    </Typography>
                    <LinearProgress
                      variant="determinate"
                      aria-label={`${campaign.name} budget used`}
                      color={left <= campaign.budgetPaise * 0.1 ? "warning" : "primary"}
                      value={
                        campaign.budgetPaise ? Math.min(100, (campaign.spentPaise / campaign.budgetPaise) * 100) : 100
                      }
                    />
                  </Box>
                  {campaign.isActive && left <= campaign.budgetPaise * 0.1 && (
                    <Alert severity="warning">
                      Only {formatPaise(left)} is left. When it runs out, customers get no reward until you raise the
                      budget.
                    </Alert>
                  )}
                  <Facts items={facts(campaign)} figures />
                  {isCards && (
                    <Stack spacing={1}>
                      <Typography variant="subtitle2" component="h3">
                        Prizes
                      </Typography>
                      {campaign.prizes.length === 0 && (
                        <Alert severity="info">Without a prize no cards are given.</Alert>
                      )}
                      {campaign.prizes.map((prize) => (
                        <PrizeRow
                          key={prize.id}
                          prize={prize}
                          campaign={campaign}
                          canEdit={canEdit}
                          canAddCodes={canAddCodes}
                          onOpen={setDialog}
                        />
                      ))}
                    </Stack>
                  )}
                </Stack>
                {canEdit && (
                  <ActionRow>
                    <Button variant="outlined" onClick={() => setDialog({ kind: "campaign", campaign })}>
                      Change settings
                    </Button>
                    {isCards && (
                      <Button variant="contained" onClick={() => setDialog({ kind: "prize", campaign, prize: null })}>
                        Add prize
                      </Button>
                    )}
                  </ActionRow>
                )}
              </SectionCard>
            );
          })}
        </Stack>
      </QueryState>

      {dialog?.kind === "campaign" && <CampaignDialog campaign={dialog.campaign} onClose={close} />}
      {dialog?.kind === "prize" && (
        <PrizeDialog trigger={dialog.campaign.trigger} prize={dialog.prize} onClose={close} />
      )}
      {dialog?.kind === "codes" && <CodesDialog prize={dialog.prize} onClose={close} />}
    </>
  );
}
