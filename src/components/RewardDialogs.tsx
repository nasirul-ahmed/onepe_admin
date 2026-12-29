import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, type ReactNode, useState } from "react";
import { errorMessage } from "../api/client";
import {
  type CampaignPatch,
  type PrizeInput,
  type RewardCampaign,
  type RewardPrize,
  rewardsApi,
  type RewardTrigger,
} from "../api/rewards";
import { parseRupeesToPaise } from "../lib/format";
import { useCompactScreen } from "../lib/useCompactScreen";

export const REWARDS_KEY = ["cms", "rewards"];

const toRupees = (paise: number) => String(paise / 100);
const isWholeFrom1 = (text: string) => /^[1-9]\d*$/.test(text.trim());

/** A form in a dialog. `submit` returns what is wrong, or nothing once it has started saving. */
export function FormDialog(props: {
  title: string;
  saveLabel?: string;
  isSaving: boolean;
  error: unknown;
  submit: () => string | undefined;
  onClose: () => void;
  children: ReactNode;
}) {
  const { title, saveLabel = "Save", isSaving, error, submit, onClose, children } = props;
  const [problem, setProblem] = useState<string>();
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setProblem(submit());
  };
  const message = problem ?? (error ? errorMessage(error) : undefined);

  return (
    <Dialog open onClose={isSaving ? undefined : onClose} fullWidth maxWidth="sm" fullScreen={useCompactScreen()}>
      <form
        onSubmit={handleSubmit}
        noValidate
        style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1 }}
      >
        <DialogTitle>{title}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {children}
            {message && <Alert severity="error">{message}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={isSaving} aria-busy={isSaving}>
            {isSaving ? "Saving…" : saveLabel}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

/** Saves, refreshes the page and closes the dialog. */
function useSave<Input, Result>(save: (input: Input) => Promise<Result>, onSaved: (result: Result) => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: save,
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: REWARDS_KEY });
      onSaved(result);
    },
  });
}

export function CampaignDialog({ campaign, onClose }: { campaign: RewardCampaign; onClose: () => void }) {
  const isInvite = campaign.trigger === "INVITE";
  const [isActive, setIsActive] = useState(campaign.isActive);
  const [budget, setBudget] = useState(toRupees(campaign.budgetPaise));
  const [amount, setAmount] = useState(toRupees(campaign.amountPaise));
  const [minAmount, setMinAmount] = useState(toRupees(campaign.minAmountPaise));
  const [limit, setLimit] = useState(String(campaign.monthlyLimitPerUser));
  const save = useSave((patch: CampaignPatch) => rewardsApi.updateCampaign(campaign.trigger, patch), onClose);

  const submit = () => {
    const budgetPaise = parseRupeesToPaise(budget);
    const amountPaise = parseRupeesToPaise(amount);
    const minAmountPaise = parseRupeesToPaise(minAmount);
    if (budgetPaise === null || amountPaise === null || minAmountPaise === null)
      return "Enter the amounts in rupees, for example 5 or 2.50.";
    if (isInvite && !isWholeFrom1(limit)) return "The monthly limit must be a whole number, 1 or more.";
    save.mutate({
      isActive,
      budgetPaise,
      minAmountPaise,
      ...(isInvite && { amountPaise, monthlyLimitPerUser: Number(limit) }),
    });
  };

  return (
    <FormDialog title={campaign.name} isSaving={save.isPending} error={save.error} submit={submit} onClose={onClose}>
      <FormControlLabel
        control={<Switch checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />}
        label="Give this reward"
      />
      <TextField
        label="Smallest payment that counts (₹)"
        value={minAmount}
        onChange={(e) => setMinAmount(e.target.value)}
        helperText={
          isInvite
            ? "The friend's first recharge or bill of this amount pays the inviter. Credit card bills don't count."
            : undefined
        }
        slotProps={{ htmlInput: { inputMode: "decimal" } }}
      />
      {isInvite && (
        <TextField
          label="Inviter gets, per friend (₹)"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          helperText="Friends who already joined keep the amount from that day."
          slotProps={{ htmlInput: { inputMode: "decimal" } }}
        />
      )}
      {isInvite && (
        <TextField
          label="Paid friends per inviter a month"
          value={limit}
          onChange={(e) => setLimit(e.target.value)}
          helperText="More friends can join; the inviter is just not paid for them."
          slotProps={{ htmlInput: { inputMode: "numeric" } }}
        />
      )}
      <TextField
        label="Total budget (₹)"
        value={budget}
        onChange={(e) => setBudget(e.target.value)}
        helperText="Counted from the start, not per month. Nothing is given beyond it."
        slotProps={{ htmlInput: { inputMode: "decimal" } }}
      />
    </FormDialog>
  );
}

type CodeMode = "none" | "shared" | "unique";

const emptyToNull = (text: string) => text.trim() || null;

export function PrizeDialog(props: { trigger: RewardTrigger; prize: RewardPrize | null; onClose: () => void }) {
  const { trigger, prize, onClose } = props;
  const [kind, setKind] = useState(prize?.kind ?? "cash");
  const [codeMode, setCodeMode] = useState<CodeMode>(
    prize?.usesUniqueCodes ? "unique" : prize?.sharedCode ? "shared" : "none",
  );
  const [isActive, setIsActive] = useState(prize?.isActive ?? true);
  const [form, setForm] = useState({
    title: prize?.title ?? "",
    amount: prize?.amountPaise ? toRupees(prize.amountPaise) : "",
    brandName: prize?.brandName ?? "",
    brandLogoUrl: prize?.brandLogoUrl ?? "",
    redeemUrl: prize?.redeemUrl ?? "",
    sharedCode: prize?.sharedCode ?? "",
    terms: prize?.terms ?? "",
    maxCards: prize?.maxCards ? String(prize.maxCards) : "",
    // The India-time day of the last valid moment.
    validUntil: prize?.validUntil
      ? new Date(Date.parse(prize.validUntil) + 330 * 60_000).toISOString().slice(0, 10)
      : "",
  });
  const field = (name: keyof typeof form) => ({
    value: form[name],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [name]: e.target.value }),
  });
  const save = useSave(
    (input: PrizeInput) => (prize ? rewardsApi.updatePrize(prize.id, input) : rewardsApi.addPrize(trigger, input)),
    onClose,
  );
  const isCash = kind === "cash";

  const submit = () => {
    const amountPaise = isCash ? parseRupeesToPaise(form.amount) : 0;
    if (form.title.trim().length < 3) return "The title needs at least 3 characters.";
    if (amountPaise === null || (isCash && amountPaise === 0)) return "Enter the prize money in rupees.";
    if (!isCash && !form.brandName.trim()) return "Enter the brand's name.";
    if (!isCash && codeMode === "shared" && !form.sharedCode.trim()) return "Enter the coupon code.";
    if (form.maxCards.trim() && !isWholeFrom1(form.maxCards)) return "The limit must be a whole number, or empty.";
    save.mutate({
      kind,
      amountPaise,
      title: form.title.trim(),
      brandName: isCash ? null : form.brandName.trim(),
      brandLogoUrl: isCash ? null : emptyToNull(form.brandLogoUrl),
      redeemUrl: isCash ? null : emptyToNull(form.redeemUrl),
      sharedCode: !isCash && codeMode === "shared" ? form.sharedCode.trim() : null,
      usesUniqueCodes: !isCash && codeMode === "unique",
      terms: emptyToNull(form.terms),
      maxCards: form.maxCards.trim() ? Number(form.maxCards) : null,
      validUntil: form.validUntil ? `${form.validUntil}T23:59:59+05:30` : null,
      isActive,
    });
  };

  return (
    <FormDialog
      title={prize ? "Edit prize" : "New prize"}
      isSaving={save.isPending}
      error={save.error}
      submit={submit}
      onClose={onClose}
    >
      {prize && prize.issuedCount > 0 && <Alert severity="info">Cards already given keep the prize as it was.</Alert>}
      <TextField select label="Prize" value={kind} onChange={(e) => setKind(e.target.value as "cash" | "brand")}>
        <MenuItem value="cash">Money to the wallet</MenuItem>
        <MenuItem value="brand">Brand voucher, offer or coupon</MenuItem>
      </TextField>
      <TextField
        label="Title"
        required
        {...field("title")}
        placeholder={isCash ? "₹5 cashback" : "₹100 off your next order"}
      />
      {isCash ? (
        <TextField
          label="Amount (₹)"
          required
          {...field("amount")}
          slotProps={{ htmlInput: { inputMode: "decimal" } }}
        />
      ) : (
        <>
          <TextField label="Brand" required {...field("brandName")} />
          <TextField
            label="Logo address"
            {...field("brandLogoUrl")}
            placeholder="https://…"
            helperText="Square image"
          />
          <TextField label="Where to use it" {...field("redeemUrl")} placeholder="https://…" />
          <TextField
            select
            label="Coupon code"
            value={codeMode}
            onChange={(e) => setCodeMode(e.target.value as CodeMode)}
            helperText={codeMode === "unique" ? "Save the prize, then add the brand's codes to it." : undefined}
          >
            <MenuItem value="none">No code</MenuItem>
            <MenuItem value="shared">One code for everyone</MenuItem>
            <MenuItem value="unique">Every winner gets their own</MenuItem>
          </TextField>
          {codeMode === "shared" && <TextField label="Code" required {...field("sharedCode")} />}
        </>
      )}
      <TextField label="Terms" multiline minRows={2} {...field("terms")} />
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
        <TextField
          label="Most cards to give"
          {...field("maxCards")}
          helperText="Empty: no limit"
          slotProps={{ htmlInput: { inputMode: "numeric" } }}
        />
        <TextField
          label="Last day"
          type="date"
          {...field("validUntil")}
          helperText="Empty: no end"
          slotProps={{ inputLabel: { shrink: true } }}
        />
      </Stack>
      <FormControlLabel
        control={<Switch checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />}
        label="Give this prize"
      />
      {isActive && (
        <Typography variant="body2" color="text.secondary">
          Everyone gets the same prize, so switching this one on switches the others off.
        </Typography>
      )}
    </FormDialog>
  );
}

const MAX_CODES = 5000;

export function CodesDialog({ prize, onClose }: { prize: RewardPrize; onClose: () => void }) {
  const [text, setText] = useState("");
  const [result, setResult] = useState<{ added: number; skipped: number } | null>(null);
  const save = useSave(
    (codes: string[]) => rewardsApi.addCodes(prize.id, codes),
    (saved) => {
      setResult(saved);
      setText("");
    },
  );

  const submit = () => {
    const codes = text.split(/[\s,;]+/).filter(Boolean);
    if (codes.length === 0) return "Paste at least one code.";
    if (codes.length > MAX_CODES) return `Add at most ${MAX_CODES} codes at a time.`;
    setResult(null);
    save.mutate(codes);
  };

  return (
    <FormDialog
      title={`Codes for ${prize.title}`}
      saveLabel="Add codes"
      isSaving={save.isPending}
      error={save.error}
      submit={submit}
      onClose={onClose}
    >
      <Typography variant="body2" color="text.secondary">
        Each winner gets one of these codes, and no code is given twice.
      </Typography>
      <TextField
        label="Codes, one per line"
        multiline
        minRows={8}
        value={text}
        onChange={(e) => setText(e.target.value)}
        slotProps={{ htmlInput: { style: { fontFamily: "monospace" } } }}
      />
      {result && (
        <Alert severity="success">
          {result.added} added{result.skipped > 0 && `, ${result.skipped} skipped because they were already there`}.
        </Alert>
      )}
    </FormDialog>
  );
}
