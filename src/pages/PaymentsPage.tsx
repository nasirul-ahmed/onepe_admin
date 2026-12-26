import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControlLabel,
  LinearProgress,
  Paper,
  Radio,
  RadioGroup,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { paymentGatewaysApi, rechargeProvidersApi } from "../api/cms";
import { errorMessage } from "../api/client";
import type {
  ConfigIssue,
  GatewayConfigSchemaInfo,
  PaymentGatewayName,
  PaymentGatewayView,
  RechargeProviderView,
} from "../api/types";
import { useAuth } from "../auth/AuthProvider";
import { ActionRow } from "../components/Cards";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { JsonEditor, parseJson } from "../components/JsonEditor";
import { PageHeader, QueryState } from "../components/PageState";
import { useCompactScreen } from "../lib/useCompactScreen";

const GATEWAYS_KEY = ["cms", "payment-gateways"];
const PROVIDERS_KEY = ["cms", "recharge-providers"];

const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const pretty = (value: unknown) => JSON.stringify(value, null, 2);

/**
 * The stored config with its keys in the default structure's order. Postgres jsonb keeps keys in its own order
 * (shortest first), which puts "version" in the middle; keys outside the structure keep their place at the end.
 */
function inSchemaOrder(value: unknown, template: unknown): unknown {
  if (!value || typeof value !== "object" || Array.isArray(value) || !template || typeof template !== "object") {
    return value;
  }
  const source = value as Record<string, unknown>;
  const shape = template as Record<string, unknown>;
  const ordered: Record<string, unknown> = {};
  for (const key of Object.keys(shape)) if (key in source) ordered[key] = inSchemaOrder(source[key], shape[key]);
  for (const key of Object.keys(source)) if (!(key in ordered)) ordered[key] = source[key];
  return ordered;
}

/**
 * Phase C: which payment gateway takes new top-ups and which recharge provider takes new recharges, plus each
 * gateway's non-secret config. API keys stay in the server's env and never appear here. Switching something off
 * only affects new payments; ones already started still finish.
 */
export function PaymentsPage() {
  const { hasRole } = useAuth();
  // The backend enforces this; hiding controls only spares viewers and editors a 403.
  const canEdit = hasRole("super_admin", "admin");

  return (
    <>
      <PageHeader
        title="Payments & providers"
        description="Turn payment gateways and recharge providers on or off and choose the default. Switching one off stops new payments only; payments already started still complete. Changes apply at once on this server and within 15 seconds on the others. API keys stay in the server's .env and are never shown here."
      />
      <Stack spacing={4}>
        <GatewaysSection canEdit={canEdit} />
        <ProvidersSection canEdit={canEdit} />
      </Stack>
    </>
  );
}

function GatewaysSection({ canEdit }: { canEdit: boolean }) {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: GATEWAYS_KEY, queryFn: paymentGatewaysApi.list, refetchInterval: 30_000 });
  const [notice, setNotice] = useState<{ severity: "success" | "error"; text: string } | null>(null);
  const [successorFor, setSuccessorFor] = useState<PaymentGatewayView | null>(null);
  const [pauseFor, setPauseFor] = useState<PaymentGatewayView | null>(null);
  const [editing, setEditing] = useState<PaymentGatewayView | null>(null);

  const done = (text: string) => {
    setNotice({ severity: "success", text });
    void qc.invalidateQueries({ queryKey: GATEWAYS_KEY });
  };
  const failed = (err: unknown) => setNotice({ severity: "error", text: errorMessage(err) });

  const update = useMutation({
    mutationFn: (v: { name: PaymentGatewayName; isActive: boolean; newDefault?: PaymentGatewayName }) =>
      paymentGatewaysApi.update(v.name, { isActive: v.isActive, newDefault: v.newDefault }),
    onSuccess: (_, v) => {
      setSuccessorFor(null);
      setPauseFor(null);
      done(
        `${v.name} switched ${v.isActive ? "on" : "off"}${v.newDefault ? `; ${v.newDefault} is now the default` : ""}.`,
      );
    },
    onError: failed,
  });
  const makeDefault = useMutation({
    mutationFn: paymentGatewaysApi.makeDefault,
    onSuccess: (_, name) => done(`${name} is now the default for new top-ups.`),
    onError: failed,
  });

  const gateways = list.data?.items ?? [];
  const busy = update.isPending || makeDefault.isPending;

  const toggle = (g: PaymentGatewayView) => {
    setNotice(null);
    if (!g.isActive) return update.mutate({ name: g.name, isActive: true });
    if (!g.isDefault) return update.mutate({ name: g.name, isActive: false });
    // Switching off the default: another running gateway must take over, or top-ups pause.
    const successors = gateways.filter((o) => o.name !== g.name && o.running);
    if (successors.length) setSuccessorFor(g);
    else setPauseFor(g);
  };

  const anyRunningDefault = gateways.some((g) => g.isDefault && g.running);

  return (
    <Box component="section" aria-labelledby="gateways-heading">
      <Typography id="gateways-heading" variant="h6" component="h2" sx={{ mb: 1 }}>
        Payment gateways
      </Typography>
      {notice && (
        <Alert severity={notice.severity} onClose={() => setNotice(null)} sx={{ mb: 2 }}>
          {notice.text}
        </Alert>
      )}
      <QueryState
        isLoading={list.isLoading}
        error={list.error}
        isEmpty={gateways.length === 0}
        emptyText="No payment gateways yet. They are created when the server starts."
        onRetry={() => void list.refetch()}
      >
        {!anyRunningDefault && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            Top-ups are paused: the default gateway is off or can't run. Customers can't add money until a gateway is
            switched on and made the default.
          </Alert>
        )}
        <Box
          sx={{
            display: "grid",
            gap: 2,
            gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(auto-fill, minmax(300px, 1fr))" },
          }}
        >
          {gateways.map((g) => (
            <Paper key={g.name} variant="outlined" sx={{ p: 2, minWidth: 0, display: "flex", flexDirection: "column" }}>
              <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 1 }}>
                <Box sx={{ flex: "1 1 120px", minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 600 }}>{g.displayName || g.name}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {g.name}
                  </Typography>
                </Box>
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
                  {g.isDefault && <Chip size="small" color="primary" label="Default" />}
                  {g.running ? (
                    <Chip size="small" color="success" label="Taking payments" />
                  ) : g.isActive ? (
                    <Chip size="small" color="warning" label="On, but can't run" />
                  ) : (
                    <Chip size="small" label="Off" />
                  )}
                  {g.configInvalid && <Chip size="small" color="warning" label="Config invalid: defaults in use" />}
                </Box>
              </Box>

              {g.unavailableReason && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  {g.unavailableReason}.
                </Typography>
              )}
              <GatewayConfigSummary gateway={g} />

              {/* Pinned to the bottom, so the controls line up across cards of different heights. */}
              <ActionRow sx={{ mt: "auto", pt: 2 }}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={g.isActive}
                      onChange={() => toggle(g)}
                      disabled={!canEdit || busy || (!g.isActive && !!g.unavailableReason)}
                    />
                  }
                  label={g.isActive ? "On" : "Off"}
                />
                {canEdit && !g.isDefault && (
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={busy || !g.running}
                    onClick={() => (setNotice(null), makeDefault.mutate(g.name))}
                  >
                    Make default
                  </Button>
                )}
                <Button size="small" variant="outlined" onClick={() => setEditing(g)}>
                  {canEdit ? "Edit config" : "View config"}
                </Button>
              </ActionRow>
            </Paper>
          ))}
        </Box>
      </QueryState>

      {successorFor && (
        <SuccessorDialog
          gateway={successorFor}
          options={gateways.filter((o) => o.name !== successorFor.name && o.running)}
          busy={update.isPending}
          error={update.error ? errorMessage(update.error) : null}
          onCancel={() => (update.reset(), setSuccessorFor(null))}
          onConfirm={(newDefault) => update.mutate({ name: successorFor.name, isActive: false, newDefault })}
        />
      )}
      <ConfirmDialog
        open={!!pauseFor}
        title="Pause top-ups?"
        body={`${pauseFor?.displayName || pauseFor?.name} is the default and no other gateway can take over. Switching it off stops customers adding money until a gateway is switched back on. Payments already started still complete.`}
        confirmLabel="Switch off and pause"
        danger
        busy={update.isPending}
        error={update.error ? errorMessage(update.error) : null}
        onConfirm={() => pauseFor && update.mutate({ name: pauseFor.name, isActive: false })}
        onClose={() => (update.reset(), setPauseFor(null))}
      />
      {editing && list.data && (
        <ConfigDialog
          gateway={editing}
          schema={list.data.schema}
          canEdit={canEdit}
          onClose={() => setEditing(null)}
          onSaved={() => (setEditing(null), done(`${editing.name} config saved.`))}
        />
      )}
    </Box>
  );
}

/** The config in words, so nobody has to read JSON to know the limits in force. */
function GatewayConfigSummary({ gateway }: { gateway: PaymentGatewayView }) {
  const config = gateway.config as {
    limits?: { minAmountPaise?: number; maxAmountPaise?: number };
    checkout?: { paymentMethods?: string[] };
    settlement?: { delayDays?: number };
  };
  const min = config.limits?.minAmountPaise;
  const max = config.limits?.maxAmountPaise;
  const methods = config.checkout?.paymentMethods ?? [];
  const delayDays = config.settlement?.delayDays ?? 1;
  if (gateway.configInvalid || min === undefined || max === undefined) return null;
  return (
    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
      Top-ups {rupees(min)} to {rupees(max)}
      {gateway.supportsPaymentMethods &&
        ` · Methods: ${methods.length ? methods.join(", ") : "all enabled on the account"}`}
      {` · Pays out after ${delayDays} day${delayDays === 1 ? "" : "s"}`}
    </Typography>
  );
}

function SuccessorDialog(props: {
  gateway: PaymentGatewayView;
  options: PaymentGatewayView[];
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: (name: PaymentGatewayName) => void;
}) {
  const [choice, setChoice] = useState<PaymentGatewayName>(props.options[0].name);
  return (
    <Dialog open onClose={props.busy ? undefined : props.onCancel} maxWidth="xs" fullWidth>
      <DialogTitle>Choose the new default</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 1 }}>
          {props.gateway.displayName || props.gateway.name} is the default. Pick which gateway takes new top-ups once it
          is off.
        </DialogContentText>
        <RadioGroup
          value={choice}
          onChange={(e) => setChoice(e.target.value as PaymentGatewayName)}
          aria-label="New default gateway"
        >
          {props.options.map((o) => (
            <FormControlLabel key={o.name} value={o.name} control={<Radio />} label={o.displayName || o.name} />
          ))}
        </RadioGroup>
        {props.error && (
          <Alert severity="error" sx={{ mt: 1 }}>
            {props.error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={props.onCancel} disabled={props.busy}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={() => props.onConfirm(choice)}
          disabled={props.busy}
          aria-busy={props.busy}
        >
          {props.busy ? "Working…" : "Switch off and change default"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/**
 * Edits one gateway's config as JSON. Every change is checked by the server (debounced), so the rules live in one
 * place; Save stays disabled until the document is valid JSON and the server accepts it.
 */
function ConfigDialog(props: {
  gateway: PaymentGatewayView;
  schema: GatewayConfigSchemaInfo;
  canEdit: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { gateway, schema } = props;
  const initial = pretty(
    gateway.configInvalid ? schema.defaultConfig : inSchemaOrder(gateway.config, schema.defaultConfig),
  );
  const [text, setText] = useState(initial);
  const [issues, setIssues] = useState<ConfigIssue[]>([]);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const parsed = parseJson(text);

  // Server-side validation as you type, 400 ms after the last change. Stale answers are ignored.
  useEffect(() => {
    if (!parsed.ok || !props.canEdit) {
      setIssues([]);
      return;
    }
    let current = true;
    setChecking(true);
    const timer = setTimeout(() => {
      paymentGatewaysApi
        .validateConfig(gateway.name, parsed.value)
        .then((r) => current && (setIssues(r.issues), setCheckError(null)))
        .catch((err) => current && setCheckError(errorMessage(err, "Could not check the config.")))
        .finally(() => current && setChecking(false));
    }, 400);
    return () => {
      current = false;
      clearTimeout(timer);
    };
    // `parsed` is derived from `text`, so `text` is the dependency.
  }, [text, gateway.name, props.canEdit]);

  const save = useMutation({
    mutationFn: () => paymentGatewaysApi.saveConfig(gateway.name, parsed.ok ? parsed.value : null),
    onSuccess: props.onSaved,
    onError: (err) => {
      // A 422 carries the same issues the live check shows.
      const data = (err as { response?: { data?: { issues?: ConfigIssue[] } } }).response?.data;
      if (data?.issues) setIssues(data.issues);
    },
  });

  const changed = text !== initial;
  const canSave = props.canEdit && parsed.ok && !checking && !checkError && issues.length === 0 && changed;
  const supportsMethods = schema.gatewaysWithPaymentMethods.includes(gateway.name);
  const compactScreen = useCompactScreen();

  return (
    <Dialog
      open
      onClose={save.isPending ? undefined : props.onClose}
      maxWidth="md"
      fullWidth
      fullScreen={compactScreen}
    >
      <DialogTitle>{gateway.displayName || gateway.name} config</DialogTitle>
      <DialogContent>
        {gateway.configInvalid && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            The stored config was invalid, so the defaults are in force. The editor starts from the defaults.
          </Alert>
        )}
        <JsonEditor
          label="Config (JSON)"
          value={text}
          onChange={setText}
          issues={issues}
          disabled={!props.canEdit || save.isPending}
        />
        <Box sx={{ minHeight: 24, mt: 1 }} aria-live="polite">
          {props.canEdit && parsed.ok && checking && (
            <Typography variant="body2" color="text.secondary" sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <CircularProgress size={14} /> Checking…
            </Typography>
          )}
          {props.canEdit && parsed.ok && !checking && !checkError && issues.length === 0 && (
            <Typography variant="body2" color="success.main">
              Valid.
            </Typography>
          )}
        </Box>
        {checkError && <Alert severity="error">{checkError}</Alert>}
        <Typography variant="body2" color="text.secondary" component="div" sx={{ mt: 2 }}>
          <Box component="span" sx={{ display: "block", fontWeight: 600, mb: 0.5 }}>
            How to fill it
          </Box>
          <Box component="ul" sx={{ pl: 2.5, m: 0 }}>
            <li>
              <code>limits.minAmountPaise</code>, <code>limits.maxAmountPaise</code>: allowed top-up amount in paise
              (100 paise = ₹1), between {rupees(schema.limits.minAmountPaise)} and{" "}
              {rupees(schema.limits.maxAmountPaise)}.
            </li>
            <li>
              <code>checkout.paymentMethods</code>:{" "}
              {supportsMethods
                ? `methods to offer, from ${schema.paymentMethods.join(", ")} (upi, credit card, debit card, net banking, wallets). Empty offers every method enabled on the account.`
                : "must stay empty: this gateway can't restrict methods from the server."}
            </li>
            <li>
              <code>settlement.delayDays</code>: how many days after a successful top-up this gateway pays the money
              into the company account (0 to {schema.settlementDelayMaxDays}), per your agreement with it. The daily
              bank check uses it to estimate money not in the bank yet. Optional; 1 when left out.
            </li>
            <li>No keys or secrets: they stay in the server's .env, and unknown settings are refused.</li>
          </Box>
        </Typography>
        {save.error && !(save.error as { response?: { data?: { issues?: unknown } } }).response?.data?.issues && (
          <Alert severity="error" sx={{ mt: 1 }}>
            {errorMessage(save.error)}
          </Alert>
        )}
      </DialogContent>
      <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>
        {props.canEdit && (
          <>
            <Button onClick={() => setText(pretty(schema.defaultConfig))} disabled={save.isPending}>
              Reset to default
            </Button>
            <Button onClick={() => parsed.ok && setText(pretty(parsed.value))} disabled={!parsed.ok || save.isPending}>
              Format
            </Button>
          </>
        )}
        <Box sx={{ flex: 1 }} />
        <Button onClick={props.onClose} disabled={save.isPending}>
          {props.canEdit ? "Cancel" : "Close"}
        </Button>
        {props.canEdit && (
          <Button
            variant="contained"
            onClick={() => save.mutate()}
            disabled={!canSave || save.isPending}
            aria-busy={save.isPending}
          >
            {save.isPending ? "Saving…" : "Save"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

function ProvidersSection({ canEdit }: { canEdit: boolean }) {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: PROVIDERS_KEY, queryFn: rechargeProvidersApi.list, refetchInterval: 30_000 });
  const [notice, setNotice] = useState<{ severity: "success" | "error"; text: string } | null>(null);
  const [pauseFor, setPauseFor] = useState<RechargeProviderView | null>(null);

  const update = useMutation({
    mutationFn: (v: { code: string; input: Partial<{ isActive: boolean; priority: number }> }) =>
      rechargeProvidersApi.update(v.code, v.input),
    onSuccess: (_, v) => {
      setPauseFor(null);
      setNotice({ severity: "success", text: `${v.code} updated.` });
      void qc.invalidateQueries({ queryKey: PROVIDERS_KEY });
    },
    onError: (err) => setNotice({ severity: "error", text: errorMessage(err) }),
  });

  const providers = list.data?.items ?? [];
  const otherActive = (code: string) => providers.some((p) => p.code !== code && p.isActive && p.installed);

  const toggle = (p: RechargeProviderView) => {
    setNotice(null);
    if (p.isActive && !otherActive(p.code)) return setPauseFor(p);
    update.mutate({ code: p.code, input: { isActive: !p.isActive } });
  };

  return (
    <Box component="section" aria-labelledby="providers-heading">
      <Typography id="providers-heading" variant="h6" component="h2" sx={{ mb: 1 }}>
        Recharge providers
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2, maxWidth: "100ch" }}>
        New recharges go to the switched-on provider with the lowest priority number; between equals, the one with the
        better recent success rate. Rates cover the last 24 hours and refresh every 30 seconds.
      </Typography>
      {notice && (
        <Alert severity={notice.severity} onClose={() => setNotice(null)} sx={{ mb: 2 }}>
          {notice.text}
        </Alert>
      )}
      <QueryState
        isLoading={list.isLoading}
        error={list.error}
        isEmpty={providers.length === 0}
        emptyText="No recharge providers yet. They are created when the server starts."
        onRetry={() => void list.refetch()}
      >
        {!providers.some((p) => p.isActive && p.installed) && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            Recharges are paused: no provider is switched on.
          </Alert>
        )}
        <Box
          sx={{
            display: "grid",
            gap: 2,
            gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(auto-fill, minmax(340px, 1fr))" },
          }}
        >
          {providers.map((p) => (
            <ProviderCard
              key={p.code}
              provider={p}
              canEdit={canEdit}
              busy={update.isPending}
              onToggle={() => toggle(p)}
              onPriority={(priority) => (setNotice(null), update.mutate({ code: p.code, input: { priority } }))}
            />
          ))}
        </Box>
      </QueryState>
      <ConfirmDialog
        open={!!pauseFor}
        title="Pause recharges?"
        body={`${pauseFor?.displayName || pauseFor?.code} is the only provider switched on. Switching it off stops new recharges until a provider is switched back on. Recharges already in progress still finish.`}
        confirmLabel="Switch off and pause"
        danger
        busy={update.isPending}
        error={null}
        onConfirm={() => pauseFor && update.mutate({ code: pauseFor.code, input: { isActive: false } })}
        onClose={() => setPauseFor(null)}
      />
    </Box>
  );
}

function ProviderCard(props: {
  provider: RechargeProviderView;
  canEdit: boolean;
  busy: boolean;
  onToggle: () => void;
  onPriority: (priority: number) => void;
}) {
  const p = props.provider;
  const [priority, setPriority] = useState(String(p.priority));
  useEffect(() => setPriority(String(p.priority)), [p.priority]);
  const parsedPriority = Number(priority);
  const priorityValid = Number.isInteger(parsedPriority) && parsedPriority >= 1 && parsedPriority <= 1000;
  const { successRate, successes, attempts } = p.stats;

  return (
    <Paper variant="outlined" sx={{ p: 2, minWidth: 0 }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 1, mb: 1 }}>
        <Box sx={{ flex: "1 1 200px", minWidth: 0 }}>
          <Typography sx={{ fontWeight: 600 }}>{p.displayName || p.code}</Typography>
          <Typography variant="body2" color="text.secondary">
            {p.code}
          </Typography>
        </Box>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
          {p.takesNewOrders && <Chip size="small" color="primary" label="Takes new recharges" />}
          {!p.installed && <Chip size="small" color="warning" label="Not installed in this server" />}
          {!p.isActive && <Chip size="small" label="Off" />}
        </Box>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
        {successes} of {attempts} succeeded · {successRate}%
      </Typography>
      <LinearProgress
        variant="determinate"
        value={successRate}
        color={successRate >= 90 ? "success" : successRate >= 70 ? "warning" : "error"}
        aria-label={`${p.code} success rate ${successRate}%`}
        sx={{ height: 8, borderRadius: 4, mb: 2.5 }}
      />
      {/* Top-aligned: the note under the priority field must not push the switch and button off its line. */}
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 1.5 }}>
        <FormControlLabel
          control={
            <Switch
              checked={p.isActive}
              onChange={props.onToggle}
              disabled={!props.canEdit || props.busy || (!p.isActive && !p.installed)}
            />
          }
          label={p.isActive ? "On" : "Off"}
        />
        <TextField
          label="Priority"
          size="small"
          type="number"
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          disabled={!props.canEdit || props.busy}
          error={!priorityValid}
          helperText={priorityValid ? "1 runs first" : "Whole number, 1–1000"}
          slotProps={{ htmlInput: { min: 1, max: 1000, inputMode: "numeric" } }}
          sx={{ width: 130 }}
        />
        {props.canEdit && (
          <Button
            size="small"
            variant="outlined"
            disabled={props.busy || !priorityValid || parsedPriority === p.priority}
            onClick={() => props.onPriority(parsedPriority)}
          >
            Save priority
          </Button>
        )}
      </Box>
    </Paper>
  );
}
