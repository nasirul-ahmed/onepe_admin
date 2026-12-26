import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Paper,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { bannersApi } from "../api/cms";
import { errorMessage } from "../api/client";
import type { Banner, BannerComponent, BannerInput, BannerPosition } from "../api/types";
import { EDITOR_ROLES, useAuth } from "../auth/AuthProvider";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { PageHeader, QueryState } from "../components/PageState";
import { useCompactScreen } from "../lib/useCompactScreen";

const KEY = ["cms", "banners"];

/** Props the app's promo banner renders (onepe_fe_v2 PromoBanner schema). */
interface PromoProps {
  title: string;
  subtitle: string;
  imageUrl: string;
  ctaText: string;
  action: string;
}

interface FormState {
  component: BannerComponent;
  position: BannerPosition;
  priority: string;
  isActive: boolean;
  promo: PromoProps;
  rawProps: string; // JSON, for components without a form
}

const emptyForm: FormState = {
  component: "promo_banner",
  position: "top",
  priority: "0",
  isActive: true,
  promo: { title: "", subtitle: "", imageUrl: "", ctaText: "", action: "" },
  rawProps: "{}",
};

function toForm(b: Banner): FormState {
  const p = b.data?.props ?? {};
  const str = (k: string) => (typeof p[k] === "string" ? (p[k] as string) : "");
  return {
    component: b.component,
    position: b.position,
    priority: String(b.priority),
    isActive: b.isActive,
    promo: {
      title: str("title"),
      subtitle: str("subtitle"),
      imageUrl: str("imageUrl"),
      ctaText: str("ctaText"),
      action: str("action"),
    },
    rawProps: JSON.stringify(p, null, 2),
  };
}

/** Builds the API body, or returns an error message for the form. */
function toInput(f: FormState): BannerInput | string {
  let props: Record<string, unknown>;
  if (f.component === "promo_banner") {
    if (!f.promo.title.trim() || !f.promo.ctaText.trim()) return "Title and button text are required.";
    if (f.promo.imageUrl && !/^https?:\/\//.test(f.promo.imageUrl))
      return "Image URL must start with http:// or https://";
    props = { title: f.promo.title.trim(), ctaText: f.promo.ctaText.trim() };
    if (f.promo.subtitle.trim()) props.subtitle = f.promo.subtitle.trim();
    if (f.promo.imageUrl.trim()) props.imageUrl = f.promo.imageUrl.trim();
    if (f.promo.action.trim()) props.action = f.promo.action.trim();
  } else {
    try {
      const parsed = JSON.parse(f.rawProps);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return "Props must be a JSON object.";
      props = parsed;
    } catch {
      return "Props are not valid JSON.";
    }
  }
  const priority = Number(f.priority);
  if (!Number.isInteger(priority) || priority < 0) return "Priority must be a whole number, 0 or more.";
  const title = typeof props.title === "string" ? props.title : f.component;
  return { name: title, component: f.component, position: f.position, priority, isActive: f.isActive, data: { props } };
}

export function BannersPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole(...EDITOR_ROLES);
  const qc = useQueryClient();
  const compactScreen = useCompactScreen();
  const list = useQuery({ queryKey: KEY, queryFn: bannersApi.list });
  const stats = useQuery({ queryKey: [...KEY, "stats"], queryFn: bannersApi.stats });

  const [editing, setEditing] = useState<{ id: string | null; form: FormState } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Banner | null>(null);
  const [toggleError, setToggleError] = useState<string | null>(null);

  const refresh = () => qc.invalidateQueries({ queryKey: KEY });

  const save = useMutation({
    mutationFn: ({ id, input }: { id: string | null; input: BannerInput }) =>
      id ? bannersApi.update(id, input) : bannersApi.create(input),
    onSuccess: () => {
      setEditing(null);
      void refresh();
    },
    onError: (err) => setFormError(errorMessage(err)),
  });
  const toggle = useMutation({
    mutationFn: (b: Banner) => bannersApi.update(b.id, { isActive: !b.isActive }),
    onSuccess: () => void refresh(),
    onError: (err) => setToggleError(errorMessage(err)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => bannersApi.remove(id),
    onSuccess: () => {
      setDeleting(null);
      void refresh();
    },
  });

  const banners = [...(list.data?.items ?? [])].sort((a, b) => b.priority - a.priority);
  const set = (patch: Partial<FormState>) => editing && setEditing({ ...editing, form: { ...editing.form, ...patch } });
  const setPromo = (patch: Partial<PromoProps>) =>
    editing && setEditing({ ...editing, form: { ...editing.form, promo: { ...editing.form.promo, ...patch } } });

  const submit = () => {
    if (!editing) return;
    const input = toInput(editing.form);
    if (typeof input === "string") return setFormError(input);
    setFormError(null);
    save.mutate({ id: editing.id, input });
  };

  return (
    <>
      <PageHeader
        title="Banners"
        description="Home screen banners in the app. Changes are live as soon as you save."
        actions={
          canEdit && (
            <Button variant="contained" onClick={() => (setFormError(null), setEditing({ id: null, form: emptyForm }))}>
              New banner
            </Button>
          )
        }
      />

      {stats.data && stats.data.length > 0 && (
        <Box
          component="section"
          aria-label="Banner totals"
          sx={{
            display: "grid",
            gap: 2,
            mb: 2,
            gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(auto-fit, minmax(240px, 1fr))" },
          }}
        >
          {stats.data.map((s) => (
            <Paper key={s.position} variant="outlined" sx={{ px: 2, py: 1.5 }}>
              <Typography variant="subtitle1" component="p" sx={{ "&::first-letter": { textTransform: "uppercase" } }}>
                {s.position}: {s.banners} banner(s)
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {s.impressions} views · {s.clicks} clicks · {s.ctr}% CTR
              </Typography>
            </Paper>
          ))}
        </Box>
      )}
      {toggleError && (
        <Alert severity="error" onClose={() => setToggleError(null)} sx={{ mb: 2 }}>
          {toggleError}
        </Alert>
      )}

      <QueryState
        isLoading={list.isLoading}
        error={list.error}
        isEmpty={banners.length === 0}
        emptyText={canEdit ? "No banners yet. Create one to show it on the app's home screen." : "No banners yet."}
        onRetry={() => void list.refetch()}
      >
        <Box
          sx={{
            display: "grid",
            gap: 2,
            gridTemplateColumns: {
              xs: "minmax(0, 1fr)",
              sm: "repeat(2, minmax(0, 1fr))",
              lg: "repeat(3, minmax(0, 1fr))",
            },
          }}
        >
          {banners.map((b) => (
            <Card key={b.id} variant="outlined" sx={{ minWidth: 0, display: "flex", flexDirection: "column" }}>
              <CardContent sx={{ flexGrow: 1 }}>
                <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 1 }}>
                  <Chip size="small" color={b.isActive ? "success" : "default"} label={b.isActive ? "Live" : "Off"} />
                  <Chip size="small" variant="outlined" label={b.position} />
                  <Chip size="small" variant="outlined" label={`priority ${b.priority}`} />
                </Box>
                <Typography variant="subtitle1" component="h2" sx={{ overflowWrap: "anywhere" }}>
                  {String(b.data?.props?.title ?? b.component)}
                </Typography>
                {typeof b.data?.props?.subtitle === "string" && (
                  <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                    {b.data.props.subtitle}
                  </Typography>
                )}
                <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
                  {b.component} · {b.stats?.impressions ?? 0} views · {b.stats?.clicks ?? 0} clicks ·{" "}
                  {b.stats?.ctr ?? 0}% CTR
                </Typography>
              </CardContent>
              {canEdit && (
                <CardActions sx={{ flexWrap: "wrap", px: 2, py: 1.5, borderTop: 1, borderColor: "divider" }}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={b.isActive}
                        disabled={toggle.isPending}
                        onChange={() => toggle.mutate(b)}
                        slotProps={{
                          input: { "aria-label": `Show ${String(b.data?.props?.title ?? "banner")} in the app` },
                        }}
                      />
                    }
                    label="Live"
                  />
                  <Box sx={{ flexGrow: 1 }} />
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => (setFormError(null), setEditing({ id: b.id, form: toForm(b) }))}
                  >
                    Edit
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    color="error"
                    onClick={() => (remove.reset(), setDeleting(b))}
                  >
                    Delete
                  </Button>
                </CardActions>
              )}
            </Card>
          ))}
        </Box>
      </QueryState>

      <Dialog
        open={!!editing}
        onClose={save.isPending ? undefined : () => setEditing(null)}
        fullWidth
        maxWidth="sm"
        fullScreen={compactScreen}
      >
        <DialogTitle>{editing?.id ? "Edit banner" : "New banner"}</DialogTitle>
        {editing && (
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                <TextField
                  select
                  label="Type"
                  value={editing.form.component}
                  onChange={(e) => set({ component: e.target.value as BannerComponent })}
                >
                  <MenuItem value="promo_banner">Promo banner</MenuItem>
                  <MenuItem value="info_banner">Info banner (props as JSON)</MenuItem>
                </TextField>
                <TextField
                  select
                  label="Position"
                  value={editing.form.position}
                  onChange={(e) => set({ position: e.target.value as BannerPosition })}
                >
                  <MenuItem value="top">Top of home</MenuItem>
                  <MenuItem value="popup">Popup</MenuItem>
                </TextField>
                <TextField
                  label="Priority"
                  type="number"
                  value={editing.form.priority}
                  onChange={(e) => set({ priority: e.target.value })}
                  helperText="Higher shows first"
                  slotProps={{ htmlInput: { min: 0, step: 1 } }}
                />
              </Stack>

              {editing.form.component === "promo_banner" ? (
                <>
                  <TextField
                    label="Title"
                    required
                    value={editing.form.promo.title}
                    onChange={(e) => setPromo({ title: e.target.value })}
                  />
                  <TextField
                    label="Subtitle"
                    value={editing.form.promo.subtitle}
                    onChange={(e) => setPromo({ subtitle: e.target.value })}
                  />
                  <TextField
                    label="Image URL"
                    value={editing.form.promo.imageUrl}
                    onChange={(e) => setPromo({ imageUrl: e.target.value })}
                    placeholder="https://…"
                  />
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                    <TextField
                      label="Button text"
                      required
                      value={editing.form.promo.ctaText}
                      onChange={(e) => setPromo({ ctaText: e.target.value })}
                    />
                    <TextField
                      label="Button opens"
                      value={editing.form.promo.action}
                      onChange={(e) => setPromo({ action: e.target.value })}
                      placeholder="/services/recharge"
                    />
                  </Stack>
                </>
              ) : (
                <TextField
                  label="Props (JSON)"
                  multiline
                  minRows={6}
                  value={editing.form.rawProps}
                  onChange={(e) => set({ rawProps: e.target.value })}
                  slotProps={{ htmlInput: { style: { fontFamily: "monospace" } } }}
                />
              )}
              <FormControlLabel
                control={
                  <Switch checked={editing.form.isActive} onChange={(e) => set({ isActive: e.target.checked })} />
                }
                label="Live in the app"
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
        open={!!deleting}
        title="Delete banner?"
        body="It disappears from the app straight away. This can't be undone."
        confirmLabel="Delete"
        danger
        busy={remove.isPending}
        error={remove.error ? errorMessage(remove.error) : null}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
