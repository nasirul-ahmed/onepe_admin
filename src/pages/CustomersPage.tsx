import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Link,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link as RouterLink, useParams, useSearchParams } from "react-router-dom";
import { errorMessage } from "../api/client";
import { backOfficeApi, type CustomerAction } from "../api/cms";
import type { CustomerDetail, CustomerStatus } from "../api/types";
import { useAuth } from "../auth/AuthProvider";
import { cardLink, Facts, Mono, SectionCard } from "../components/Cards";
import { filterSelect } from "../components/FilterPanel";
import { LedgerList, LoadMore, TransactionList } from "../components/MoneyLists";
import { PageHeader, QueryState } from "../components/PageState";
import { formatDateTime, formatPaise } from "../lib/format";

const STATUS_LABEL: Record<CustomerStatus, string> = {
  active: "Active",
  inactive: "Inactive",
  suspended: "Suspended",
  pending_verification: "Not verified yet",
};

const STATUS_COLOR: Record<CustomerStatus, "success" | "default" | "error" | "warning"> = {
  active: "success",
  inactive: "default",
  suspended: "error",
  pending_verification: "warning",
};

export function CustomerStatusChip({ status }: { status: CustomerStatus }) {
  return <Chip size="small" label={STATUS_LABEL[status] ?? status} color={STATUS_COLOR[status] ?? "default"} />;
}

/** Newest customers first; search by phone, filter by status (BO1). */
export function CustomersPage() {
  const [params, setParams] = useSearchParams();
  const status = (params.get("status") ?? "") as CustomerStatus | "";
  const phone = params.get("phone") ?? "";
  const [phoneInput, setPhoneInput] = useState(phone);

  const list = useInfiniteQuery({
    queryKey: ["cms", "customers", status, phone],
    queryFn: ({ pageParam }) =>
      backOfficeApi.customers({ status: status || undefined, phone: phone || undefined, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const rows = list.data?.pages.flatMap((p) => p.items) ?? [];

  const update = (key: string, value: string) => {
    // From the address bar, not the last render: two quick changes in a row must both survive.
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Customers"
        description="App users, newest first. Open one to see their wallet, ledger and history."
      />
      <Box
        component="form"
        onSubmit={(e) => {
          e.preventDefault();
          update("phone", phoneInput.trim());
        }}
        sx={{ display: "flex", flexWrap: "wrap", gap: 2, mb: 2, alignItems: "flex-start" }}
      >
        <TextField
          label="Phone number"
          placeholder="9876543210"
          value={phoneInput}
          onChange={(e) => setPhoneInput(e.target.value)}
          slotProps={{ htmlInput: { inputMode: "tel" } }}
          sx={{ flex: "1 1 200px" }}
        />
        <Button type="submit" variant="contained">
          Find
        </Button>
        <TextField
          select
          label="Status"
          value={status}
          onChange={(e) => update("status", e.target.value)}
          slotProps={filterSelect}
          sx={{ flex: "1 1 200px" }}
        >
          <MenuItem value="">Any status</MenuItem>
          {(Object.keys(STATUS_LABEL) as CustomerStatus[]).map((s) => (
            <MenuItem key={s} value={s}>
              {STATUS_LABEL[s]}
            </MenuItem>
          ))}
        </TextField>
        {(phone || status) && (
          <Button onClick={() => (setPhoneInput(""), setParams({}, { replace: true }))}>Clear</Button>
        )}
      </Box>
      <QueryState
        isLoading={list.isLoading}
        error={list.error}
        isEmpty={rows.length === 0}
        emptyText={phone ? "No customer has this phone number." : "No customers yet."}
        onRetry={() => void list.refetch()}
      >
        <Stack spacing={1} aria-busy={list.isFetching}>
          {rows.map((c) => (
            <Paper
              key={c.id}
              variant="outlined"
              sx={{
                position: "relative",
                px: 2,
                py: 1.5,
                display: "grid",
                alignItems: "center",
                columnGap: 2,
                rowGap: 0.5,
                // One line with aligned columns on wide screens, a small card elsewhere.
                gridTemplateColumns: {
                  xs: "minmax(0, 1fr) auto",
                  lg: "minmax(0, 4fr) minmax(0, 4fr) minmax(0, 3fr) 130px",
                },
                gridTemplateAreas: {
                  xs: '"who status" "money money" "joined joined"',
                  lg: '"who money joined status"',
                },
              }}
            >
              <Box sx={{ gridArea: "who", minWidth: 0 }}>
                <Link component={RouterLink} to={`/customers/${c.id}`} sx={cardLink}>
                  {c.phone ?? "No phone"}
                </Link>
                {c.name && (
                  <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                    {c.name}
                  </Typography>
                )}
              </Box>
              <Typography variant="body2" sx={{ gridArea: "money", fontVariantNumeric: "tabular-nums" }}>
                Balance {formatPaise(c.balancePaise)}
                {c.heldPaise > 0 ? ` (held ${formatPaise(c.heldPaise)})` : ""}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ gridArea: "joined" }}>
                Joined {formatDateTime(c.createdAt)}
              </Typography>
              <Box sx={{ gridArea: "status", justifySelf: "end", alignSelf: { xs: "start", lg: "center" } }}>
                <CustomerStatusChip status={c.status} />
              </Box>
            </Paper>
          ))}
        </Stack>
        <LoadMore
          hasMore={!!list.hasNextPage}
          loading={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        />
      </QueryState>
    </>
  );
}

const ACTION_TEXT: Record<CustomerAction, { title: string; body: string; button: string; done: string }> = {
  suspend: {
    title: "Suspend this customer?",
    body: "They are signed out on every device at once and can't sign in until unsuspended. Their wallet balance stays as it is. You'll be asked for a reason; it's saved in the audit log.",
    button: "Suspend",
    done: "Customer suspended and signed out.",
  },
  unsuspend: {
    title: "Unsuspend this customer?",
    body: "They can sign in again. The reason is saved in the audit log.",
    button: "Unsuspend",
    done: "Customer unsuspended.",
  },
  "revoke-sessions": {
    title: "Sign this customer out everywhere?",
    body: "Every device is signed out at once; they can sign in again with an OTP. Use it for a lost phone or a suspected account takeover.",
    button: "Sign out everywhere",
    done: "Signed out on every device.",
  },
};

function ActionDialog(props: { customerId: string; action: CustomerAction | null; onClose: (done?: string) => void }) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState("");
  const mutation = useMutation({
    mutationFn: () => backOfficeApi.customerAction(props.customerId, props.action!, reason.trim()),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["cms", "customer", props.customerId] });
      await queryClient.invalidateQueries({ queryKey: ["cms", "customers"] });
      setReason("");
      props.onClose(ACTION_TEXT[props.action!].done);
    },
  });
  const text = props.action ? ACTION_TEXT[props.action] : null;
  const tooShort = reason.trim().length < 5;
  const close = () => {
    if (mutation.isPending) return;
    mutation.reset();
    setReason("");
    props.onClose();
  };
  return (
    <Dialog open={!!props.action} onClose={close} maxWidth="xs" fullWidth>
      <Box
        component="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!tooShort) mutation.mutate();
        }}
      >
        <DialogTitle>{text?.title}</DialogTitle>
        <DialogContent>
          <DialogContentText>{text?.body}</DialogContentText>
          <TextField
            label="Reason"
            placeholder="e.g. Lost phone, ticket 123"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
            fullWidth
            multiline
            minRows={2}
            margin="normal"
            helperText="At least 5 characters. Visible in the audit log."
            slotProps={{ htmlInput: { maxLength: 500 } }}
            autoFocus
          />
          {mutation.error && <Alert severity="error">{errorMessage(mutation.error)}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={close} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            color={props.action === "unsuspend" ? "primary" : "error"}
            disabled={tooShort || mutation.isPending}
            aria-busy={mutation.isPending}
          >
            {mutation.isPending ? "Working…" : text?.button}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

function Overview({ c }: { c: CustomerDetail }) {
  return (
    <Box
      sx={{
        display: "grid",
        gap: 2,
        alignItems: "start",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 2fr) minmax(0, 3fr)" },
      }}
    >
      <SectionCard title="Wallet">
        {c.wallet ? (
          <Facts
            figures
            items={[
              { label: "Balance", value: formatPaise(c.wallet.balancePaise) },
              { label: "Held for recharges", value: formatPaise(c.wallet.heldPaise) },
              { label: "Available", value: formatPaise(c.wallet.availablePaise) },
              { label: "Wallet status", value: c.wallet.status },
            ]}
          />
        ) : (
          <Typography color="text.secondary">No wallet yet.</Typography>
        )}
      </SectionCard>
      <SectionCard title="Profile">
        <Facts
          items={[
            { label: "Phone", value: c.phone },
            { label: "Name", value: c.name },
            { label: "Email", value: c.email },
            { label: "Joined", value: formatDateTime(c.createdAt) },
            { label: "Last sign-in", value: formatDateTime(c.lastLogin) },
            { label: "Customer id", value: <Mono>{c.id}</Mono> },
          ]}
        />
      </SectionCard>
    </Box>
  );
}

/** One customer: wallet, profile, recent money, devices, and what staff did to the account (BO1). */
export function CustomerDetailPage() {
  const { id = "" } = useParams();
  const { hasRole } = useAuth();
  const canAct = hasRole("super_admin", "admin");
  const [tab, setTab] = useState(0);
  const [action, setAction] = useState<CustomerAction | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const query = useQuery({ queryKey: ["cms", "customer", id], queryFn: () => backOfficeApi.customer(id) });
  const c = query.data;

  return (
    <>
      <QueryState
        isLoading={query.isLoading}
        error={query.error}
        isEmpty={!c}
        emptyText="Customer not found."
        onRetry={() => void query.refetch()}
      >
        {c && (
          <>
            <PageHeader
              title={c.phone ?? "Customer"}
              description={c.name ?? undefined}
              back={{ to: "/customers", label: "Customers" }}
              actions={
                canAct && (
                  <>
                    {c.status === "suspended" ? (
                      <Button variant="outlined" onClick={() => setAction("unsuspend")}>
                        Unsuspend
                      </Button>
                    ) : (
                      <Button variant="outlined" color="error" onClick={() => setAction("suspend")}>
                        Suspend
                      </Button>
                    )}
                    <Button
                      variant="outlined"
                      onClick={() => setAction("revoke-sessions")}
                      disabled={c.sessions.length === 0}
                    >
                      Sign out everywhere
                    </Button>
                  </>
                )
              }
            />
            <Box sx={{ mb: 2, display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
              <CustomerStatusChip status={c.status} />
              {c.wallet && (
                <Chip size="small" variant="outlined" label={`Balance ${formatPaise(c.wallet.balancePaise)}`} />
              )}
            </Box>
            {done && (
              <Alert severity="success" sx={{ mb: 2 }} onClose={() => setDone(null)}>
                {done}
              </Alert>
            )}
            <Tabs
              value={tab}
              onChange={(_, v) => setTab(v)}
              variant="scrollable"
              aria-label="Customer sections"
              sx={{ mb: 2, borderBottom: 1, borderColor: "divider" }}
            >
              <Tab label="Overview" />
              <Tab label="Transactions" />
              <Tab label="Ledger" />
              <Tab label={`Devices (${c.sessions.length})`} />
              <Tab label="Staff actions" />
            </Tabs>

            {tab === 0 && <Overview c={c} />}
            {tab === 1 && (
              <Stack spacing={1}>
                {c.transactions.length ? (
                  <TransactionList rows={c.transactions} showCustomer={false} />
                ) : (
                  <Empty text="No top-ups or recharges yet." />
                )}
                <Link component={RouterLink} to={`/transactions?userId=${c.id}`}>
                  All of this customer's transactions
                </Link>
              </Stack>
            )}
            {tab === 2 && (
              <Stack spacing={1}>
                {c.ledger.length ? (
                  <LedgerList rows={c.ledger} showCustomer={false} />
                ) : (
                  <Empty text="No ledger entries yet." />
                )}
                <Link component={RouterLink} to={`/ledger?userId=${c.id}`}>
                  Full ledger for this customer
                </Link>
              </Stack>
            )}
            {tab === 3 && (
              <Stack spacing={1}>
                {c.sessions.length === 0 && <Empty text="Not signed in on any device." />}
                {c.sessions.map((s) => (
                  <Paper key={s.id} variant="outlined" sx={{ p: 2 }}>
                    <Typography sx={{ fontWeight: 600 }}>
                      {s.deviceName ?? "Unknown device"} · {s.platform}
                      {s.appVersion ? ` · v${s.appVersion}` : ""}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Signed in {formatDateTime(s.createdAt)} · last used {formatDateTime(s.lastUsedAt)}
                    </Typography>
                  </Paper>
                ))}
              </Stack>
            )}
            {tab === 4 && (
              <Stack spacing={1}>
                {c.cmsActions.length === 0 && <Empty text="No staff actions on this account." />}
                {c.cmsActions.map((a) => (
                  <Paper key={a.id} variant="outlined" sx={{ p: 2 }}>
                    <Typography sx={{ fontWeight: 600, fontFamily: "monospace", overflowWrap: "anywhere" }}>
                      {a.action}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {formatDateTime(a.createdAt)} · {a.byEmail ?? "unknown"}
                    </Typography>
                    {a.reason && <Typography variant="body2">“{a.reason}”</Typography>}
                  </Paper>
                ))}
              </Stack>
            )}
            <ActionDialog
              customerId={c.id}
              action={action}
              onClose={(message) => {
                setAction(null);
                if (message) setDone(message);
              }}
            />
          </>
        )}
      </QueryState>
    </>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <Paper variant="outlined" sx={{ p: 3, textAlign: "center" }}>
      <Typography color="text.secondary">{text}</Typography>
    </Paper>
  );
}
