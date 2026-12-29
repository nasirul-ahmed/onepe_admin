import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { errorMessage } from "../api/client";
import { bankChecksApi } from "../api/cms";
import type { BankCheck, BankCheckDay, BankCheckDayState } from "../api/types";
import { useAuth } from "../auth/AuthProvider";
import { Facts, SectionCard } from "../components/Cards";
import { shortDay } from "../components/Charts";
import { PageHeader, QueryState } from "../components/PageState";
import { useCompactScreen } from "../lib/useCompactScreen";
import { formatDateTime, formatPaise, istToday, parseRupeesToPaise } from "../lib/format";

const MIN_EXPLANATION = 10;

function yesterday(): string {
  return new Date(Date.parse(`${istToday()}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
}

const STATE_CHIP: Record<BankCheckDayState, { label: string; color: "success" | "error" | "warning" | "default" }> = {
  ok: { label: "Covered", color: "success" },
  mismatch: { label: "Short", color: "error" },
  not_checked: { label: "Not checked", color: "warning" },
  no_figure: { label: "Can't check", color: "default" },
  no_snapshot: { label: "Not frozen", color: "default" },
};

/** How the typed balance compares; the server recomputes and decides, this is only the live preview. */
function preview(bankPaise: number | null, mustHoldPaise: number, unsettledPaise: number, tolerancePaise: number) {
  if (bankPaise === null) return null;
  const gap = bankPaise + unsettledPaise - mustHoldPaise;
  return { gap, short: gap < -tolerancePaise };
}

function GapText({ gap, short }: { gap: number; short: boolean }) {
  return short ? (
    <>Short by {formatPaise(-gap)} against what users are owed and the rewards account.</>
  ) : gap === 0 ? (
    <>Covers exactly what users are owed and the rewards account.</>
  ) : (
    <>
      Covers what users are owed and the rewards account, with {formatPaise(gap)} more (the company&apos;s own money).
    </>
  );
}

/**
 * Back office BO4 (docs/plan-cms-back-office-lean.md, D7): once a day, type the company account's closing balance; the
 * page compares it with what OnePe owed users that day. A shortfall needs an explanation and alerts the owner. Moves no
 * money. Super admins and admins only.
 */
export function BankCheckPage() {
  const [params, setParams] = useSearchParams();
  const date = params.get("date") || yesterday();
  const queryClient = useQueryClient();
  const day = useQuery({ queryKey: ["cms", "bank-check", date], queryFn: () => bankChecksApi.day(date) });
  const history = useQuery({ queryKey: ["cms", "bank-check-history"], queryFn: bankChecksApi.history });

  const saved = (check: BankCheck) => {
    queryClient.setQueryData<BankCheckDay>(["cms", "bank-check", date], (old) =>
      old ? { ...old, check, checkable: false } : old,
    );
    void queryClient.invalidateQueries({ queryKey: ["cms", "bank-check-history"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    void queryClient.invalidateQueries({ queryKey: ["daily-report", date] });
  };

  return (
    <>
      <PageHeader
        title="Bank check"
        description="Each day, type the company account's closing balance. It is compared with what OnePe owed users, plus the rewards account, at the end of that day."
        actions={
          <TextField
            label="Day (IST)"
            type="date"
            value={date}
            onChange={(e) => e.target.value && setParams({ date: e.target.value }, { replace: true })}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: yesterday() } }}
            sx={{ width: { xs: "100%", sm: 170 } }}
          />
        }
      />
      <Box
        sx={{
          display: "grid",
          gap: 2,
          alignItems: "start",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 2fr) minmax(0, 1fr)" },
        }}
      >
        <Stack spacing={2} sx={{ minWidth: 0 }}>
          <QueryState
            isLoading={day.isLoading}
            error={day.error}
            isEmpty={false}
            emptyText=""
            onRetry={() => void day.refetch()}
          >
            {day.data && (
              <>
                <Figures d={day.data} />
                {day.data.check ? (
                  <RecordedCheck d={day.data} check={day.data.check} onSaved={saved} />
                ) : day.data.checkable ? (
                  <RecordForm key={date} d={day.data} onSaved={saved} />
                ) : (
                  <Alert severity="info">
                    {shortDay(date)} can&apos;t be checked: {day.data.reason}
                  </Alert>
                )}
              </>
            )}
          </QueryState>
        </Stack>
        <SectionCard title="Last 30 days">
          <QueryState
            isLoading={history.isLoading}
            error={history.error}
            isEmpty={!history.data?.days.length}
            emptyText="No days yet."
            onRetry={() => void history.refetch()}
          >
            {history.data && history.data.daysNotChecked > 0 && (
              <Alert severity="warning" sx={{ mb: 1 }}>
                {history.data.daysNotChecked} day{history.data.daysNotChecked === 1 ? "" : "s"} not checked yet.
              </Alert>
            )}
            <List dense disablePadding aria-label="Days">
              {history.data?.days.map((d) => {
                const chip = STATE_CHIP[d.state];
                return (
                  <ListItem key={d.date} disablePadding>
                    <ListItemButton
                      selected={d.date === date}
                      onClick={() => setParams({ date: d.date }, { replace: true })}
                      sx={{ minHeight: 44, gap: 1 }}
                    >
                      <ListItemText
                        primary={shortDay(d.date)}
                        secondary={
                          d.gapPaise !== null && d.gapPaise < 0 ? `short by ${formatPaise(-d.gapPaise)}` : null
                        }
                      />
                      <Chip size="small" label={chip.label} color={chip.color} variant="outlined" />
                    </ListItemButton>
                  </ListItem>
                );
              })}
            </List>
          </QueryState>
        </SectionCard>
      </Box>
    </>
  );
}

function Figures({ d }: { d: BankCheckDay }) {
  const owed = d.owed?.balancePaise;
  const rewards = d.rewardAccountPaise ?? 0;
  return (
    <SectionCard title={`What OnePe owed on ${shortDay(d.date)}`}>
      <Facts
        figures
        items={[
          {
            label: "Owed to users",
            value: owed === undefined ? "No figure" : formatPaise(owed),
          },
          ...(d.owed
            ? [
                { label: "of which held for recharges", value: formatPaise(d.owed.heldPaise) },
                { label: "Counted at", value: formatDateTime(d.owed.capturedAt) },
              ]
            : []),
          ...(d.rewardAccountPaise !== null
            ? [{ label: "Rewards account (company money)", value: formatPaise(rewards) }]
            : []),
          {
            label: "Gateway money not in the bank yet (estimate)",
            value: (
              <>
                {formatPaise(d.unsettled.totalPaise)}
                {d.unsettled.byGateway.map((g) => (
                  <Typography key={g.gateway} variant="body2" color="text.secondary" component="span" display="block">
                    {g.gateway}: {formatPaise(g.paise)} from {g.count} top-up{g.count === 1 ? "" : "s"} (pays out after{" "}
                    {g.delayDays} day{g.delayDays === 1 ? "" : "s"})
                  </Typography>
                ))}
              </>
            ),
          },
          ...(owed !== undefined
            ? [
                {
                  label: "So the bank should hold at least",
                  value: formatPaise(owed + rewards - d.unsettled.totalPaise),
                },
              ]
            : []),
          {
            label: "Top-ups received that day",
            value: (
              <>
                {d.topupSuccessPaise === null ? "—" : formatPaise(d.topupSuccessPaise)}
                {d.topupsByGateway.map((g) => (
                  <Typography key={g.key} variant="body2" color="text.secondary" component="span" display="block">
                    {g.key}: {formatPaise(g.successPaise)} ({g.successCount})
                  </Typography>
                ))}
              </>
            ),
          },
          {
            label: "Recharges that day",
            value: d.rechargeSuccessPaise === null ? "—" : formatPaise(d.rechargeSuccessPaise),
          },
          { label: "Rewards paid that day, from the rewards account", value: formatPaise(d.rewardsPaidPaise) },
        ]}
      />
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
        Settlement days per gateway are set on Payments &amp; providers. The estimate counts money credited to wallets
        in that many days up to this one, plus anything credited after midnight before owed was counted. It doesn&apos;t
        know about gateway fees deducted from payouts, or money already paid to the recharge provider: either can make
        the account look short.
      </Typography>
    </SectionCard>
  );
}

/** The balance and explanation fields, with the live comparison. Shared by the first entry and a correction. */
function BalanceFields(props: {
  d: BankCheckDay;
  /** Owed to users plus the rewards account. */
  mustHoldPaise: number;
  unsettledPaise: number;
  balance: string;
  setBalance: (v: string) => void;
  explanation: string;
  setExplanation: (v: string) => void;
}) {
  const paise = parseRupeesToPaise(props.balance);
  const result = preview(paise, props.mustHoldPaise, props.unsettledPaise, props.d.tolerancePaise);
  return (
    <>
      <TextField
        label="Bank closing balance (₹)"
        value={props.balance}
        onChange={(e) => props.setBalance(e.target.value)}
        required
        autoFocus
        error={props.balance !== "" && paise === null}
        helperText={
          props.balance !== "" && paise === null
            ? "Rupees with up to two decimals, e.g. 12,34,567.89"
            : "From the bank statement, end of that day"
        }
        slotProps={{ htmlInput: { inputMode: "decimal", autoComplete: "off" } }}
        fullWidth
      />
      {result && (
        <Alert severity={result.short ? "error" : "success"} role="status">
          <GapText {...result} />
        </Alert>
      )}
      {result?.short && (
        <TextField
          label="Why is it short?"
          value={props.explanation}
          onChange={(e) => props.setExplanation(e.target.value)}
          required
          multiline
          minRows={2}
          helperText={`At least ${MIN_EXPLANATION} characters. The owner is alerted with it.`}
          slotProps={{ htmlInput: { maxLength: 1000 } }}
          fullWidth
        />
      )}
    </>
  );
}

function RecordForm({ d, onSaved }: { d: BankCheckDay; onSaved: (c: BankCheck) => void }) {
  const [balance, setBalance] = useState("");
  const [note, setNote] = useState("");
  const [explanation, setExplanation] = useState("");
  const mustHoldPaise = d.owed!.balancePaise + (d.rewardAccountPaise ?? 0);
  const paise = parseRupeesToPaise(balance);
  const result = preview(paise, mustHoldPaise, d.unsettled.totalPaise, d.tolerancePaise);
  const ready = paise !== null && (!result?.short || explanation.trim().length >= MIN_EXPLANATION);
  const record = useMutation({
    mutationFn: () =>
      bankChecksApi.record({
        date: d.date,
        bankClosingPaise: paise!,
        note: note.trim() || undefined,
        explanation: result?.short ? explanation.trim() : undefined,
      }),
    onSuccess: onSaved,
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (ready && !record.isPending) record.mutate();
  };

  return (
    <SectionCard title="Record the balance">
      <Stack component="form" spacing={2} onSubmit={submit} noValidate>
        <BalanceFields
          d={d}
          mustHoldPaise={mustHoldPaise}
          unsettledPaise={d.unsettled.totalPaise}
          balance={balance}
          setBalance={setBalance}
          explanation={explanation}
          setExplanation={setExplanation}
        />
        <TextField
          label="Note (optional)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          helperText="e.g. which statement you used"
          slotProps={{ htmlInput: { maxLength: 500 } }}
          fullWidth
        />
        {record.error && <Alert severity="error">{errorMessage(record.error)}</Alert>}
        <Box>
          <Button type="submit" variant="contained" disabled={!ready || record.isPending} aria-busy={record.isPending}>
            {record.isPending ? "Saving…" : "Save bank check"}
          </Button>
        </Box>
        <Typography variant="body2" color="text.secondary">
          One entry per day. A super admin can correct it later, with a reason.
        </Typography>
      </Stack>
    </SectionCard>
  );
}

function RecordedCheck({ d, check, onSaved }: { d: BankCheckDay; check: BankCheck; onSaved: (c: BankCheck) => void }) {
  const { hasRole } = useAuth();
  const [correcting, setCorrecting] = useState(false);
  const short = check.status === "mismatch";
  return (
    <SectionCard title="Recorded check">
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, alignItems: "center", mb: 1.5 }}>
        <Chip label={short ? "Short" : "Covered"} color={short ? "error" : "success"} variant="outlined" />
        {check.correctedAt && <Chip label="Corrected" variant="outlined" />}
      </Box>
      <Alert severity={short ? "error" : "success"} sx={{ mb: 1.5 }}>
        <GapText gap={check.gapPaise} short={short} />
      </Alert>
      <Facts
        figures
        items={[
          { label: "Bank closing balance", value: formatPaise(check.bankClosingPaise) },
          { label: "Owed to users", value: formatPaise(check.owedToUsersPaise) },
          { label: "Rewards account", value: formatPaise(check.rewardAccountPaise) },
          { label: "Gateway money not in the bank yet", value: formatPaise(check.unsettledEstimatePaise) },
          { label: "Difference", value: formatPaise(check.gapPaise) },
          ...(check.explanation ? [{ label: "Explanation", value: check.explanation }] : []),
          ...(check.note ? [{ label: "Note", value: check.note }] : []),
          { label: "Entered by", value: `${check.enteredByEmail}, ${formatDateTime(check.checkedAt)}` },
          ...(check.correctedAt
            ? [{ label: "Corrected by", value: `${check.correctedByEmail}, ${formatDateTime(check.correctedAt)}` }]
            : []),
        ]}
      />
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
        The day&apos;s report is now locked: it can&apos;t be rebuilt.
      </Typography>
      {hasRole("super_admin") && (
        <Box sx={{ mt: 1.5 }}>
          <Button variant="outlined" onClick={() => setCorrecting(true)}>
            Correct this entry
          </Button>
        </Box>
      )}
      {correcting && (
        <CorrectDialog
          d={d}
          check={check}
          onClose={(updated) => {
            setCorrecting(false);
            if (updated) onSaved(updated);
          }}
        />
      )}
    </SectionCard>
  );
}

function CorrectDialog(props: { d: BankCheckDay; check: BankCheck; onClose: (updated?: BankCheck) => void }) {
  const { d, check, onClose } = props;
  const [balance, setBalance] = useState("");
  const [explanation, setExplanation] = useState(check.explanation ?? "");
  const [reason, setReason] = useState("");
  const compactScreen = useCompactScreen();
  const paise = parseRupeesToPaise(balance);
  // A correction compares with the figures stored on the check, as the server does.
  const mustHoldPaise = check.owedToUsersPaise + check.rewardAccountPaise;
  const result = preview(paise, mustHoldPaise, check.unsettledEstimatePaise, check.tolerancePaise);
  const ready =
    paise !== null &&
    reason.trim().length >= MIN_EXPLANATION &&
    (!result?.short || explanation.trim().length >= MIN_EXPLANATION);
  const correct = useMutation({
    mutationFn: () =>
      bankChecksApi.correct(check.date, {
        bankClosingPaise: paise!,
        explanation: result?.short ? explanation.trim() : "",
        reason: reason.trim(),
      }),
    onSuccess: (updated) => onClose(updated),
  });

  return (
    <Dialog open onClose={() => !correct.isPending && onClose()} fullWidth maxWidth="sm" fullScreen={compactScreen}>
      <Box
        component="form"
        noValidate
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (ready && !correct.isPending) correct.mutate();
        }}
      >
        <DialogTitle>Correct the bank check for {shortDay(check.date)}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Recorded: {formatPaise(check.bankClosingPaise)} by {check.enteredByEmail}. The correction is audited and
              the owner is told.
            </Typography>
            <BalanceFields
              d={d}
              mustHoldPaise={mustHoldPaise}
              unsettledPaise={check.unsettledEstimatePaise}
              balance={balance}
              setBalance={setBalance}
              explanation={explanation}
              setExplanation={setExplanation}
            />
            <TextField
              label="Reason for the correction"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              helperText={`At least ${MIN_EXPLANATION} characters`}
              slotProps={{ htmlInput: { maxLength: 500 } }}
              fullWidth
            />
            {correct.error && <Alert severity="error">{errorMessage(correct.error)}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => onClose()} disabled={correct.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={!ready || correct.isPending}
            aria-busy={correct.isPending}
          >
            {correct.isPending ? "Saving…" : "Save correction"}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
