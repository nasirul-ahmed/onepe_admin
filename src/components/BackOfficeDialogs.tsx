import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  TextField,
} from "@mui/material";
import { useMutation } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { errorMessage } from "../api/client";
import { moneyActionsApi } from "../api/cms";
import type { MoneyAction, MoneyActionKind, RechargeActionKind } from "../api/types";
import { formatPaise } from "../lib/format";

/**
 * A confirm dialog with one text field (a reason or a note). `minLength` 0 makes the note optional. The submit button
 * stays disabled while the request runs, so a double click sends it once.
 */
export function NoteDialog<T>(props: {
  open: boolean;
  title: string;
  body: ReactNode;
  label: string;
  minLength: number;
  maxLength?: number;
  submitLabel: string;
  danger?: boolean;
  submit: (note: string) => Promise<T>;
  onClose: (result?: T) => void;
}) {
  const [note, setNote] = useState("");
  const mutation = useMutation({ mutationFn: () => props.submit(note.trim()) });
  const tooShort = note.trim().length < props.minLength;
  const close = (result?: T) => {
    if (mutation.isPending) return;
    mutation.reset();
    setNote("");
    props.onClose(result);
  };
  return (
    <Dialog open={props.open} onClose={() => close()} maxWidth="sm" fullWidth>
      <Box
        component="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!tooShort && !mutation.isPending) mutation.mutate(undefined, { onSuccess: (r) => close(r) });
        }}
      >
        <DialogTitle>{props.title}</DialogTitle>
        <DialogContent>
          <DialogContentText component="div">{props.body}</DialogContentText>
          <TextField
            label={props.label}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            required={props.minLength > 0}
            multiline
            minRows={2}
            margin="normal"
            helperText={
              props.minLength > 0 ? `At least ${props.minLength} characters. Kept in the audit log.` : "Optional."
            }
            slotProps={{ htmlInput: { maxLength: props.maxLength ?? 500 } }}
            autoFocus
          />
          {mutation.error && <Alert severity="error">{errorMessage(mutation.error)}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => close()} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            color={props.danger ? "error" : "primary"}
            disabled={tooShort || mutation.isPending}
            aria-busy={mutation.isPending}
          >
            {mutation.isPending ? "Working…" : props.submitLabel}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

const KIND_TEXT: Record<RechargeActionKind, { title: string; warning: string }> = {
  recharge_force_success: {
    title: "Ask to mark this recharge successful",
    warning:
      "Only when the provider confirms the recharge was delivered. On approval the held amount is taken from the customer's wallet.",
  },
  recharge_force_failed: {
    title: "Ask to mark this recharge failed",
    warning:
      "Only when the provider confirms the recharge failed. On approval the held amount goes back to the customer. If the recharge was in fact delivered, the customer gets it free.",
  },
};

export const KIND_LABEL: Record<MoneyActionKind, string> = {
  recharge_force_success: "Mark recharge successful",
  recharge_force_failed: "Mark recharge failed",
  reward_account_fund: "Add to the rewards account",
  reward_account_withdraw: "Take out of the rewards account",
};

/**
 * Asks for a manual settlement (BO3.4). Nothing moves until a second admin approves it on the Approvals page.
 * The request key is made when the dialog opens: a double click or a retry after a network error returns the same
 * request instead of making a second one.
 */
export function MoneyActionDialog(props: {
  target: { id: string; amountPaise: number; label: string } | null;
  kind: RechargeActionKind | null;
  onClose: (created?: MoneyAction) => void;
}) {
  const open = !!props.target && !!props.kind;
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const [reason, setReason] = useState("");
  const [ticketRef, setTicketRef] = useState("");
  const [providerRef, setProviderRef] = useState("");
  const mutation = useMutation({
    mutationFn: () =>
      moneyActionsApi.request({
        kind: props.kind!,
        targetId: props.target!.id,
        reason: reason.trim(),
        ticketRef: ticketRef.trim() || undefined,
        providerReferenceId: props.kind === "recharge_force_success" ? providerRef.trim() || undefined : undefined,
        requestKey,
      }),
  });
  const close = (created?: MoneyAction) => {
    if (mutation.isPending) return;
    mutation.reset();
    setReason("");
    setTicketRef("");
    setProviderRef("");
    setRequestKey(crypto.randomUUID()); // the next request is a new one
    props.onClose(created);
  };
  const text = props.kind ? KIND_TEXT[props.kind] : null;
  const tooShort = reason.trim().length < 10;

  return (
    <Dialog open={open} onClose={() => close()} maxWidth="sm" fullWidth>
      <Box
        component="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!tooShort && !mutation.isPending) mutation.mutate(undefined, { onSuccess: (r) => close(r) });
        }}
      >
        <DialogTitle>{text?.title}</DialogTitle>
        <DialogContent>
          <DialogContentText component="div">
            {props.target?.label} · {props.target && formatPaise(props.target.amountPaise)}
          </DialogContentText>
          <Alert severity="warning" sx={{ my: 1.5 }}>
            {text?.warning} A second admin must approve it before anything changes.
          </Alert>
          <TextField
            label="Reason and evidence"
            placeholder="e.g. Provider portal shows FAILED for ref DEMO-123 (screenshot in ticket 456)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
            multiline
            minRows={2}
            margin="dense"
            helperText="At least 10 characters. The approver and the owner see this."
            slotProps={{ htmlInput: { maxLength: 1000 } }}
            autoFocus
          />
          <TextField
            label="Ticket reference"
            value={ticketRef}
            onChange={(e) => setTicketRef(e.target.value)}
            margin="dense"
            helperText="Optional."
            slotProps={{ htmlInput: { maxLength: 64 } }}
          />
          {props.kind === "recharge_force_success" && (
            <TextField
              label="Provider reference"
              value={providerRef}
              onChange={(e) => setProviderRef(e.target.value)}
              margin="dense"
              helperText="Optional: the provider's transaction id, if the recharge doesn't have one yet."
              slotProps={{ htmlInput: { maxLength: 128 } }}
            />
          )}
          {mutation.error && (
            <Alert severity="error" sx={{ mt: 1 }}>
              {errorMessage(mutation.error)}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => close()} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={tooShort || mutation.isPending}
            aria-busy={mutation.isPending}
          >
            {mutation.isPending ? "Sending…" : "Send for approval"}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
