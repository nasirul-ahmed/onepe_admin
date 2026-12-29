import { Alert, TextField } from "@mui/material";
import { type QueryClient, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { moneyActionsApi } from "../api/cms";
import { type RewardAccount, rewardAccountApi } from "../api/rewards";
import type { RewardAccountActionKind } from "../api/types";
import { formatPaise, parseRupeesToPaise } from "../lib/format";
import { FormDialog } from "./RewardDialogs";

export const REWARD_ACCOUNT_KEY = ["cms", "reward-account"];
/** The list's own key: it adds the page to it. */
export const REWARD_ENTRIES_KEY = "reward-account-entries";
const MIN_REASON = 10;

export function refreshRewardAccount(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: REWARD_ACCOUNT_KEY });
  void queryClient.invalidateQueries({ queryKey: ["cms", REWARD_ENTRIES_KEY] });
}

/** Asks to add or take out money. Nothing moves until a second admin approves it on the Approvals page. */
export function RewardMoneyDialog(props: {
  kind: RewardAccountActionKind;
  account: RewardAccount;
  onClose: () => void;
}) {
  const { kind, account, onClose } = props;
  const isAdding = kind === "reward_account_fund";
  // One key per open form, so a double click or a retry makes one request.
  const [requestKey] = useState(() => crypto.randomUUID());
  const [amount, setAmount] = useState("");
  const [bankReference, setBankReference] = useState("");
  const [reason, setReason] = useState("");
  const queryClient = useQueryClient();
  const ask = useMutation({
    mutationFn: moneyActionsApi.request,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["cms", "money-actions"] });
      onClose();
    },
  });

  const submit = () => {
    const amountPaise = parseRupeesToPaise(amount);
    if (!amountPaise) return "Enter the amount in rupees, for example 1000.";
    if (!isAdding && amountPaise > account.freePaise) return `Only ${formatPaise(account.freePaise)} is free.`;
    if (isAdding && !bankReference.trim()) return "Enter the reference of the bank transfer.";
    if (reason.trim().length < MIN_REASON) return `Write a reason of at least ${MIN_REASON} characters.`;
    ask.mutate({
      kind,
      amountPaise,
      bankReference: bankReference.trim() || undefined,
      reason: reason.trim(),
      requestKey,
    });
  };

  return (
    <FormDialog
      title={isAdding ? "Add money" : "Take money out"}
      saveLabel="Send for approval"
      isSaving={ask.isPending}
      error={ask.error}
      submit={submit}
      onClose={onClose}
    >
      <Alert severity="info">
        {isAdding
          ? "First move the money into the company bank account, then record it here. A second admin must approve it."
          : `Up to ${formatPaise(account.freePaise)} can be taken out. Money set aside for scratch cards stays. A second admin must approve it.`}
      </Alert>
      <TextField
        label="Amount (₹)"
        required
        autoFocus
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        slotProps={{ htmlInput: { inputMode: "decimal", autoComplete: "off" } }}
      />
      <TextField
        label="Bank reference"
        required={isAdding}
        value={bankReference}
        onChange={(e) => setBankReference(e.target.value)}
        helperText={isAdding ? "The UTR or reference on the bank statement. It can be used once." : "Optional"}
        slotProps={{ htmlInput: { maxLength: 64, autoComplete: "off" } }}
      />
      <TextField
        label="Reason"
        required
        multiline
        minRows={2}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        helperText="The approver and the owner see this."
        slotProps={{ htmlInput: { maxLength: 1000 } }}
      />
    </FormDialog>
  );
}

export function RewardAccountSettingsDialog({ account, onClose }: { account: RewardAccount; onClose: () => void }) {
  const [low, setLow] = useState(String(account.lowBalancePaise / 100));
  const [limit, setLimit] = useState(String(account.yearlyLimitPaise / 100));
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: rewardAccountApi.update,
    onSuccess: (updated) => {
      queryClient.setQueryData(REWARD_ACCOUNT_KEY, updated);
      onClose();
    },
  });
  const submit = () => {
    const lowBalancePaise = parseRupeesToPaise(low);
    const yearlyLimitPaise = parseRupeesToPaise(limit);
    if (lowBalancePaise === null || yearlyLimitPaise === null) return "Enter the amounts in rupees, for example 500.";
    save.mutate({ lowBalancePaise, yearlyLimitPaise });
  };
  return (
    <FormDialog
      title="Rewards account settings"
      isSaving={save.isPending}
      error={save.error}
      submit={submit}
      onClose={onClose}
    >
      <TextField
        label="Warn below (₹)"
        autoFocus
        value={low}
        onChange={(e) => setLow(e.target.value)}
        helperText="The owner gets one alert a day while less than this is free and a reward is on."
        slotProps={{ htmlInput: { inputMode: "decimal", autoComplete: "off" } }}
      />
      <TextField
        label="Most per customer a year (₹)"
        value={limit}
        onChange={(e) => setLimit(e.target.value)}
        helperText="All rewards together, from 1 April to 31 March. Cards already given can still be opened."
        slotProps={{ htmlInput: { inputMode: "decimal", autoComplete: "off" } }}
      />
    </FormDialog>
  );
}
