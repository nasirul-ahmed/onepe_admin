import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { usersApi } from "../api/cms";
import { errorMessage } from "../api/client";
import type { CmsRole, CmsStatus, CmsUser } from "../api/types";
import { useAuth } from "../auth/AuthProvider";
import { RowCard } from "../components/Cards";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { PageHeader, QueryState } from "../components/PageState";
import { formatDateTime } from "../lib/format";
import { useCompactScreen } from "../lib/useCompactScreen";

const KEY = ["cms", "users"];
const PASSWORD_MIN = 12; // the backend's CMS_PASSWORD_MIN_LENGTH

const ROLES: { value: CmsRole; label: string; help: string }[] = [
  { value: "super_admin", label: "Super admin", help: "Everything, including CMS users and the audit log" },
  { value: "admin", label: "Admin", help: "Edits app content" },
  { value: "editor", label: "Editor", help: "Edits app content" },
  { value: "viewer", label: "Viewer", help: "Read-only" },
];
const roleLabel = (r: CmsRole) => ROLES.find((x) => x.value === r)?.label ?? r;

interface FormState {
  email: string;
  firstName: string;
  lastName: string;
  role: CmsRole;
  status: CmsStatus;
  password: string;
}

export function UsersPage() {
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const compactScreen = useCompactScreen();
  const list = useQuery({ queryKey: KEY, queryFn: usersApi.list });

  const [editing, setEditing] = useState<{ user: CmsUser | null; form: FormState } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [resetting, setResetting] = useState<CmsUser | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = () => qc.invalidateQueries({ queryKey: KEY });

  const save = useMutation({
    mutationFn: ({ user, form }: { user: CmsUser | null; form: FormState }) => {
      if (!user) {
        return usersApi.create({
          email: form.email.trim(),
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          password: form.password,
          role: form.role,
        });
      }
      const self = user.id === me?.id;
      return usersApi.update(user.id, {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        ...(self ? {} : { role: form.role, status: form.status }),
        ...(form.password ? { password: form.password } : {}),
      });
    },
    onSuccess: (_, { user }) => {
      setEditing(null);
      setNotice(
        user
          ? "Saved. If the role, status or password changed, that person has been signed out."
          : "User created. They set up two-factor authentication at their first sign-in.",
      );
      void refresh();
    },
    onError: (err) => setFormError(errorMessage(err)),
  });
  const reset = useMutation({
    mutationFn: (id: string) => usersApi.resetTotp(id),
    onSuccess: () => {
      setResetting(null);
      setNotice("Two-factor reset. They set it up again at their next sign-in.");
      void refresh();
    },
  });

  const set = (patch: Partial<FormState>) => editing && setEditing({ ...editing, form: { ...editing.form, ...patch } });
  const submit = () => {
    if (!editing) return;
    const f = editing.form;
    if (!editing.user && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()))
      return setFormError("Enter a valid email.");
    if (!f.firstName.trim() || !f.lastName.trim()) return setFormError("First and last name are required.");
    if ((!editing.user || f.password) && f.password.length < PASSWORD_MIN) {
      return setFormError(`Password must be at least ${PASSWORD_MIN} characters.`);
    }
    setFormError(null);
    save.mutate({ user: editing.user, form: f });
  };

  const users = list.data ?? [];
  const isSelf = !!editing?.user && editing.user.id === me?.id;

  return (
    <>
      <PageHeader
        title="CMS users"
        description="People who can sign in to this admin. Changing someone's role, status or password signs them out."
        actions={
          <Button
            variant="contained"
            onClick={() => (
              setFormError(null),
              setEditing({
                user: null,
                form: { email: "", firstName: "", lastName: "", role: "editor", status: "active", password: "" },
              })
            )}
          >
            New user
          </Button>
        }
      />
      {notice && (
        <Alert severity="success" onClose={() => setNotice(null)} sx={{ mb: 2 }}>
          {notice}
        </Alert>
      )}
      <QueryState
        isLoading={list.isLoading}
        error={list.error}
        isEmpty={users.length === 0}
        emptyText="No users."
        onRetry={() => void list.refetch()}
      >
        <Stack spacing={1}>
          {users.map((u) => {
            const locked = u.lockedUntil && new Date(u.lockedUntil) > new Date();
            return (
              <RowCard
                key={u.id}
                main={
                  <>
                    <Typography sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
                      {u.firstName} {u.lastName} {u.id === me?.id && "(you)"}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                      {u.email}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Last sign-in: {u.lastLogin ? formatDateTime(u.lastLogin) : "never"}
                    </Typography>
                  </>
                }
                tags={
                  <>
                    <Chip size="small" label={roleLabel(u.role)} />
                    <Chip size="small" color={u.status === "active" ? "success" : "default"} label={u.status} />
                    <Chip
                      size="small"
                      variant="outlined"
                      color={u.totpEnabled ? "success" : "warning"}
                      label={u.totpEnabled ? "2FA on" : "2FA not set up"}
                    />
                    {locked && <Chip size="small" color="error" label="Locked (too many attempts)" />}
                  </>
                }
                actions={
                  <>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => (
                        setFormError(null),
                        setEditing({
                          user: u,
                          form: {
                            email: u.email,
                            firstName: u.firstName,
                            lastName: u.lastName,
                            role: u.role,
                            status: u.status,
                            password: "",
                          },
                        })
                      )}
                    >
                      Edit
                    </Button>
                    {u.id !== me?.id && u.totpEnabled && (
                      <Button
                        size="small"
                        variant="outlined"
                        color="warning"
                        onClick={() => (reset.reset(), setResetting(u))}
                      >
                        Reset 2FA
                      </Button>
                    )}
                  </>
                }
              />
            );
          })}
        </Stack>
      </QueryState>

      <Dialog
        open={!!editing}
        onClose={save.isPending ? undefined : () => setEditing(null)}
        fullWidth
        maxWidth="sm"
        fullScreen={compactScreen}
      >
        <DialogTitle>{editing?.user ? "Edit user" : "New CMS user"}</DialogTitle>
        {editing && (
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <TextField
                label="Email"
                type="email"
                required
                value={editing.form.email}
                disabled={!!editing.user}
                onChange={(e) => set({ email: e.target.value })}
              />
              <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                <TextField
                  label="First name"
                  required
                  value={editing.form.firstName}
                  onChange={(e) => set({ firstName: e.target.value })}
                />
                <TextField
                  label="Last name"
                  required
                  value={editing.form.lastName}
                  onChange={(e) => set({ lastName: e.target.value })}
                />
              </Stack>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                <TextField
                  select
                  label="Role"
                  value={editing.form.role}
                  disabled={isSelf}
                  onChange={(e) => set({ role: e.target.value as CmsRole })}
                  helperText={
                    isSelf ? "You can't change your own role" : ROLES.find((r) => r.value === editing.form.role)?.help
                  }
                >
                  {ROLES.map((r) => (
                    <MenuItem key={r.value} value={r.value}>
                      {r.label}
                    </MenuItem>
                  ))}
                </TextField>
                {editing.user && (
                  <TextField
                    select
                    label="Status"
                    value={editing.form.status}
                    disabled={isSelf}
                    onChange={(e) => set({ status: e.target.value as CmsStatus })}
                  >
                    <MenuItem value="active">Active</MenuItem>
                    <MenuItem value="inactive">Inactive</MenuItem>
                    <MenuItem value="suspended">Suspended</MenuItem>
                  </TextField>
                )}
              </Stack>
              <TextField
                label={editing.user ? "New password (optional)" : "Password"}
                type="password"
                autoComplete="new-password"
                required={!editing.user}
                value={editing.form.password}
                onChange={(e) => set({ password: e.target.value })}
                helperText={`At least ${PASSWORD_MIN} characters. Share it with them privately.`}
              />
              {formError && <Alert severity="error">{formError}</Alert>}
            </Stack>
          </DialogContent>
        )}
        <DialogActions>
          <Button onClick={() => setEditing(null)} disabled={save.isPending}>
            Cancel
          </Button>
          <Button variant="contained" onClick={submit} disabled={save.isPending} aria-busy={save.isPending}>
            {save.isPending ? "Saving…" : "Save"}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={!!resetting}
        title="Reset two-factor?"
        body={`${resetting?.email ?? ""} is signed out and must set up their authenticator app again at the next sign-in. Use this when they lose their phone.`}
        confirmLabel="Reset 2FA"
        danger
        busy={reset.isPending}
        error={reset.error ? errorMessage(reset.error) : null}
        onConfirm={() => resetting && reset.mutate(resetting.id)}
        onClose={() => setResetting(null)}
      />
    </>
  );
}
