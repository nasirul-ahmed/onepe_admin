import {
  Alert,
  Box,
  Button,
  Chip,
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
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { appServicesApi } from "../api/cms";
import { errorMessage } from "../api/client";
import { billersApi } from "../api/rewards";
import type { AppService, AppServiceInput, AppServiceType, ServiceScreen } from "../api/types";
import { EDITOR_ROLES, useAuth } from "../auth/AuthProvider";
import { RowCard } from "../components/Cards";
import { PageHeader, QueryState } from "../components/PageState";
import { SERVICE_CATEGORIES, SERVICE_ICONS, SERVICE_SCREENS } from "../lib/services";
import { useCompactScreen } from "../lib/useCompactScreen";

const KEY = ["cms", "app-services"];
const TYPES: AppServiceType[] = ["recharge", "bill", "finance", "other"];

interface Option {
  value: string;
  label: string;
}
const toOption = (value: string): Option => ({ value, label: value });
const ICON_OPTIONS = SERVICE_ICONS.map(toOption);
/** Keeps a value that was saved before and isn't in the list, so opening the form doesn't lose it. */
const withCurrent = (options: Option[], current: string) =>
  !current || options.some((o) => o.value === current) ? options : [...options, toOption(current)];

interface FormState {
  name: string;
  slug: string;
  type: AppServiceType;
  category: string;
  icon: string;
  screen: ServiceScreen;
  billerCategory: string;
  keywords: string;
  displayOrder: string;
  discountLabel: string;
  isPopular: boolean;
  isActive: boolean;
}

const emptyForm: FormState = {
  name: "",
  slug: "",
  type: "bill",
  category: "bill",
  icon: "receipt",
  screen: "bill_payment",
  billerCategory: "",
  keywords: "",
  displayOrder: "0",
  discountLabel: "",
  isPopular: false,
  isActive: true,
};

const toForm = (s: AppService): FormState => ({
  name: s.name,
  slug: s.slug,
  type: s.type,
  category: s.category,
  icon: s.icon ?? "",
  screen: s.screen,
  billerCategory: s.billerCategory ?? "",
  keywords: (s.keywords ?? []).join(", "),
  displayOrder: String(s.displayOrder),
  discountLabel: s.discountLabel ?? "",
  isPopular: s.isPopular,
  isActive: s.isActive,
});

function toInput(f: FormState): Partial<AppServiceInput> | string {
  if (f.name.trim().length < 2) return "Name needs at least 2 characters.";
  if (!/^[a-z0-9-]{2,}$/.test(f.slug)) return "Slug: lowercase letters, digits and hyphens only.";
  const paysBills = f.screen === "bill_payment";
  if (paysBills && !f.billerCategory) return "Choose which companies this service pays.";
  if (!/^\d+$/.test(f.displayOrder)) return "Display order must be a whole number, 0 or more.";
  return {
    name: f.name.trim(),
    slug: f.slug,
    type: f.type,
    category: f.category,
    icon: f.icon,
    screen: f.screen,
    billerCategory: paysBills ? f.billerCategory : null,
    keywords: f.keywords
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean),
    displayOrder: Number(f.displayOrder),
    discountLabel: f.discountLabel.trim() || null,
    isPopular: f.isPopular,
    isActive: f.isActive,
  };
}

export function AppServicesPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole(...EDITOR_ROLES);
  const qc = useQueryClient();
  const compactScreen = useCompactScreen();
  const list = useQuery({ queryKey: KEY, queryFn: appServicesApi.list });
  const billers = useQuery({ queryKey: ["cms", "billers"], queryFn: billersApi.list });
  const billerCategories = [...new Set(billers.data?.map((b) => b.category))].map(toOption);

  const [editing, setEditing] = useState<{ id: string | null; form: FormState } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = () => qc.invalidateQueries({ queryKey: KEY });

  const save = useMutation({
    mutationFn: ({ id, input }: { id: string | null; input: Partial<AppServiceInput> }) =>
      id ? appServicesApi.update(id, input) : appServicesApi.create(input),
    onSuccess: () => {
      setEditing(null);
      void refresh();
    },
    onError: (err) => setFormError(errorMessage(err)),
  });
  const toggle = useMutation({
    mutationFn: (s: AppService) => appServicesApi.update(s.id, { isActive: !s.isActive }),
    onSuccess: () => void refresh(),
    onError: (err) => setNotice(errorMessage(err)),
  });
  const bulk = useMutation({
    mutationFn: appServicesApi.bulk,
    onSuccess: (res) => {
      setBulkOpen(false);
      setBulkText("");
      setNotice(`Imported ${res.count} service(s).`);
      void refresh();
    },
    onError: (err) => setBulkError(errorMessage(err)),
  });

  const set = (patch: Partial<FormState>) => editing && setEditing({ ...editing, form: { ...editing.form, ...patch } });

  const submitBulk = () => {
    let items: unknown;
    try {
      items = JSON.parse(bulkText);
    } catch {
      return setBulkError("That is not valid JSON.");
    }
    if (!Array.isArray(items) || items.length === 0) return setBulkError("Paste a JSON array of services.");
    // Keep only the fields the API accepts; ids and timestamps from an export are dropped.
    const allowed = [
      "name",
      "slug",
      "type",
      "category",
      "icon",
      "isPopular",
      "priority",
      "screen",
      "billerCategory",
      "discountPercentage",
      "discountLabel",
      "keywords",
      "displayOrder",
      "isActive",
    ];
    const cleaned = items.map((item) =>
      Object.fromEntries(
        Object.entries(item as Record<string, unknown>).filter(([k, v]) => allowed.includes(k) && v !== null),
      ),
    );
    setBulkError(null);
    bulk.mutate(cleaned as Partial<AppServiceInput>[]);
  };

  const services = list.data ?? [];
  const lastOrder = Math.max(0, ...services.map((s) => s.displayOrder));

  return (
    <>
      <PageHeader
        title="App services"
        description="The services in the app, in this order. Switch one off and it disappears from the app and takes no new payments; payments already made are finished. A new service works at once with one of the app's screens."
        actions={
          canEdit && (
            <>
              <Button variant="outlined" onClick={() => (setBulkError(null), setBulkOpen(true))}>
                Import JSON
              </Button>
              <Button
                variant="contained"
                onClick={() => (setFormError(null), setEditing({ id: null, form: { ...emptyForm, displayOrder: String(lastOrder + 1) } }))}
              >
                New service
              </Button>
            </>
          )
        }
      />
      {notice && (
        <Alert severity="info" onClose={() => setNotice(null)} sx={{ mb: 2 }}>
          {notice}
        </Alert>
      )}

      <QueryState
        isLoading={list.isLoading}
        error={list.error}
        isEmpty={services.length === 0}
        emptyText="No services yet, so the app has nothing to pay with."
        onRetry={() => void list.refetch()}
      >
        <Stack spacing={1}>
          {services.map((s) => (
            <RowCard
              key={s.id}
              main={
                <>
                  <Typography sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>{s.name}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                    {[s.slug, s.category, s.billerCategory && `companies: ${s.billerCategory}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </Typography>
                </>
              }
              tags={
                <>
                  <Chip size="small" color={s.isActive ? "success" : "default"} label={s.isActive ? "Live" : "Off"} />
                  <Chip size="small" variant="outlined" label={`order ${s.displayOrder}`} />
                  {s.isPopular && <Chip size="small" variant="outlined" label="Popular" />}
                  {s.discountLabel && <Chip size="small" variant="outlined" label={s.discountLabel} />}
                </>
              }
              actions={
                canEdit && (
                  <>
                    <Switch
                      checked={s.isActive}
                      disabled={toggle.isPending}
                      onChange={() => toggle.mutate(s)}
                      sx={{ ml: { xs: -1.5, sm: 0 } }}
                      slotProps={{ input: { "aria-label": `Show ${s.name} in the app` } }}
                    />
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => (setFormError(null), setEditing({ id: s.id, form: toForm(s) }))}
                    >
                      Edit
                    </Button>
                  </>
                )
              }
            />
          ))}
        </Stack>
      </QueryState>

      <Dialog
        open={!!editing}
        onClose={save.isPending ? undefined : () => setEditing(null)}
        fullWidth
        maxWidth="sm"
        fullScreen={compactScreen}
      >
        <DialogTitle>{editing?.id ? "Edit service" : "New service"}</DialogTitle>
        {editing && (
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                <TextField
                  label="Name"
                  required
                  value={editing.form.name}
                  onChange={(e) => set({ name: e.target.value })}
                />
                <TextField
                  label="Slug"
                  required
                  value={editing.form.slug}
                  onChange={(e) => set({ slug: e.target.value.toLowerCase() })}
                  helperText="Used in links, for example electricity"
                  disabled={!!editing.id}
                />
              </Stack>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                <TextField
                  select
                  label="Type"
                  value={editing.form.type}
                  onChange={(e) => set({ type: e.target.value as AppServiceType })}
                >
                  {TYPES.map((t) => (
                    <MenuItem key={t} value={t}>
                      {t}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  select
                  label="Shown under"
                  value={editing.form.category}
                  onChange={(e) => set({ category: e.target.value })}
                >
                  {withCurrent(SERVICE_CATEGORIES, editing.form.category).map((c) => (
                    <MenuItem key={c.value} value={c.value}>
                      {c.label}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  select
                  label="Icon"
                  value={editing.form.icon}
                  onChange={(e) => set({ icon: e.target.value })}
                >
                  {withCurrent(ICON_OPTIONS, editing.form.icon).map((icon) => (
                    <MenuItem key={icon.value} value={icon.value}>
                      {icon.label}
                    </MenuItem>
                  ))}
                </TextField>
              </Stack>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                <TextField
                  select
                  label="Screen"
                  value={editing.form.screen}
                  onChange={(e) => set({ screen: e.target.value as ServiceScreen })}
                >
                  {SERVICE_SCREENS.map((s) => (
                    <MenuItem key={s.value} value={s.value}>
                      {s.label}
                    </MenuItem>
                  ))}
                </TextField>
                {editing.form.screen === "bill_payment" && (
                  <TextField
                    select
                    label="Companies"
                    required
                    value={editing.form.billerCategory}
                    onChange={(e) => set({ billerCategory: e.target.value })}
                    error={billers.isError}
                    helperText={billers.isError ? "Couldn't load the companies." : "From the Billers page"}
                  >
                    {withCurrent(billerCategories, editing.form.billerCategory).map((c) => (
                      <MenuItem key={c.value} value={c.value}>
                        {c.label}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
              </Stack>
              <TextField
                label="Search keywords"
                value={editing.form.keywords}
                onChange={(e) => set({ keywords: e.target.value })}
                helperText="Comma-separated"
              />
              <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                <TextField
                  label="Display order"
                  type="number"
                  value={editing.form.displayOrder}
                  onChange={(e) => set({ displayOrder: e.target.value })}
                />
                <TextField
                  label="Label on the tile"
                  value={editing.form.discountLabel}
                  onChange={(e) => set({ discountLabel: e.target.value })}
                  placeholder="No fee"
                  helperText="Only promise what customers really get"
                />
              </Stack>
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2 }}>
                <FormControlLabel
                  control={
                    <Switch checked={editing.form.isActive} onChange={(e) => set({ isActive: e.target.checked })} />
                  }
                  label="Live in the app"
                />
                <FormControlLabel
                  control={
                    <Switch checked={editing.form.isPopular} onChange={(e) => set({ isPopular: e.target.checked })} />
                  }
                  label="Popular"
                />
              </Box>
              {formError && <Alert severity="error">{formError}</Alert>}
            </Stack>
          </DialogContent>
        )}
        <DialogActions>
          <Button onClick={() => setEditing(null)} disabled={save.isPending}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={save.isPending}
            aria-busy={save.isPending}
            onClick={() => {
              if (!editing) return;
              const input = toInput(editing.form);
              if (typeof input === "string") return setFormError(input);
              setFormError(null);
              save.mutate({ id: editing.id, input });
            }}
          >
            {save.isPending ? "Saving…" : "Save"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={bulkOpen}
        onClose={bulk.isPending ? undefined : () => setBulkOpen(false)}
        fullWidth
        maxWidth="md"
        fullScreen={compactScreen}
      >
        <DialogTitle>Import services</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Paste a JSON array of services. Each needs name, slug, type, category and screen, and for bills
            billerCategory. All are added together, or none if any slug already exists.
          </Typography>
          <TextField
            label="Services (JSON array)"
            multiline
            minRows={10}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            slotProps={{ htmlInput: { style: { fontFamily: "monospace", fontSize: 13 } } }}
          />
          {bulkError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {bulkError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBulkOpen(false)} disabled={bulk.isPending}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={submitBulk}
            disabled={bulk.isPending || !bulkText.trim()}
            aria-busy={bulk.isPending}
          >
            {bulk.isPending ? "Importing…" : "Import"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
