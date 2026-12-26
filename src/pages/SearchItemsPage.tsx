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
import { searchItemsApi } from "../api/cms";
import { errorMessage } from "../api/client";
import type { SearchItem } from "../api/types";
import { EDITOR_ROLES, useAuth } from "../auth/AuthProvider";
import { RowCard } from "../components/Cards";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { PageHeader, QueryState } from "../components/PageState";
import { useCompactScreen } from "../lib/useCompactScreen";

const KEY = ["cms", "search-items"];

interface FormState {
  id: string;
  title: string;
  type: SearchItem["type"];
  category: string;
  route: string;
  keywords: string;
  priority: string;
}

const emptyForm: FormState = {
  id: "",
  title: "",
  type: "service",
  category: "",
  route: "",
  keywords: "",
  priority: "0",
};

function toItem(f: FormState): SearchItem | string {
  if (!/^[a-z0-9_-]{1,64}$/.test(f.id)) return "Id: lowercase letters, digits, _ and - only.";
  if (!f.title.trim() || !f.category.trim() || !f.route.trim()) return "Title, category and route are required.";
  const keywords = f.keywords
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  if (keywords.length === 0) return "Add at least one keyword.";
  const priority = Number(f.priority);
  if (!Number.isInteger(priority) || priority < 0) return "Priority must be a whole number, 0 or more.";
  return {
    id: f.id,
    title: f.title.trim(),
    type: f.type,
    category: f.category.trim(),
    route: f.route.trim(),
    keywords,
    priority,
  };
}

export function SearchItemsPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole(...EDITOR_ROLES);
  const qc = useQueryClient();
  const compactScreen = useCompactScreen();
  const list = useQuery({ queryKey: KEY, queryFn: searchItemsApi.list });

  const [editing, setEditing] = useState<{ existing: boolean; form: FormState } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<SearchItem | null>(null);

  const refresh = () => qc.invalidateQueries({ queryKey: KEY });
  const save = useMutation({
    mutationFn: ({ existing, item }: { existing: boolean; item: SearchItem }) => {
      const { id, ...rest } = item;
      return existing ? searchItemsApi.update(id, rest) : searchItemsApi.create(item);
    },
    onSuccess: () => {
      setEditing(null);
      void refresh();
    },
    onError: (err) => setFormError(errorMessage(err)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => searchItemsApi.remove(id),
    onSuccess: () => {
      setDeleting(null);
      void refresh();
    },
  });

  const set = (patch: Partial<FormState>) => editing && setEditing({ ...editing, form: { ...editing.form, ...patch } });
  const items = list.data ?? [];

  return (
    <>
      <PageHeader
        title="Search items"
        description="What the app's search box can find. Saved changes apply to new searches straight away."
        actions={
          canEdit && (
            <Button
              variant="contained"
              onClick={() => (setFormError(null), setEditing({ existing: false, form: emptyForm }))}
            >
              New item
            </Button>
          )
        }
      />
      <QueryState
        isLoading={list.isLoading}
        error={list.error}
        isEmpty={items.length === 0}
        emptyText="No search items yet."
        onRetry={() => void list.refetch()}
      >
        <Stack spacing={1}>
          {items.map((it) => (
            <RowCard
              key={it.id}
              main={
                <>
                  <Typography sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>{it.title}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                    {it.id} · {it.route}
                  </Typography>
                  <Typography
                    variant="caption"
                    component="p"
                    color="text.secondary"
                    sx={{ overflowWrap: "anywhere", mt: 0.5 }}
                  >
                    {it.keywords.join(", ")}
                  </Typography>
                </>
              }
              tags={
                <>
                  <Chip size="small" variant="outlined" label={it.type} />
                  <Chip size="small" variant="outlined" label={it.category} />
                  <Chip size="small" variant="outlined" label={`priority ${it.priority}`} />
                </>
              }
              actions={
                canEdit && (
                  <>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => (
                        setFormError(null),
                        setEditing({
                          existing: true,
                          form: { ...it, keywords: it.keywords.join(", "), priority: String(it.priority) },
                        })
                      )}
                    >
                      Edit
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      color="error"
                      onClick={() => (remove.reset(), setDeleting(it))}
                    >
                      Delete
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
        <DialogTitle>{editing?.existing ? "Edit search item" : "New search item"}</DialogTitle>
        {editing && (
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <TextField
                label="Id"
                required
                value={editing.form.id}
                disabled={editing.existing}
                onChange={(e) => set({ id: e.target.value.toLowerCase() })}
                helperText={editing.existing ? "The id can't change" : "e.g. mobile_recharge"}
              />
              <TextField
                label="Title"
                required
                value={editing.form.title}
                onChange={(e) => set({ title: e.target.value })}
              />
              <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                <TextField
                  select
                  label="Type"
                  value={editing.form.type}
                  onChange={(e) => set({ type: e.target.value as SearchItem["type"] })}
                >
                  <MenuItem value="service">Service</MenuItem>
                  <MenuItem value="bill">Bill</MenuItem>
                  <MenuItem value="offer">Offer</MenuItem>
                </TextField>
                <TextField
                  label="Category"
                  required
                  value={editing.form.category}
                  onChange={(e) => set({ category: e.target.value })}
                />
                <TextField
                  label="Priority"
                  type="number"
                  value={editing.form.priority}
                  onChange={(e) => set({ priority: e.target.value })}
                />
              </Stack>
              <TextField
                label="Opens"
                required
                value={editing.form.route}
                onChange={(e) => set({ route: e.target.value })}
                placeholder="/services/recharge"
              />
              <TextField
                label="Keywords"
                required
                value={editing.form.keywords}
                onChange={(e) => set({ keywords: e.target.value })}
                helperText="Comma-separated words people might type"
              />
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
              const item = toItem(editing.form);
              if (typeof item === "string") return setFormError(item);
              setFormError(null);
              save.mutate({ existing: editing.existing, item });
            }}
          >
            {save.isPending ? "Saving…" : "Save"}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        title="Delete search item?"
        body={`"${deleting?.title ?? ""}" will no longer appear in search.`}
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
