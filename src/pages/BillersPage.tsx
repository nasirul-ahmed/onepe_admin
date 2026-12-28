import { Alert, Chip, MenuItem, Stack, Switch, TextField, Typography } from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { errorMessage } from "../api/client";
import { type Biller, billersApi } from "../api/rewards";
import { EDITOR_ROLES, useAuth } from "../auth/AuthProvider";
import { RowCard } from "../components/Cards";
import { PageHeader, QueryState } from "../components/PageState";

/** The companies customers can pay bills to. The provider decides the list; staff can switch each one off. */
export function BillersPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole(...EDITOR_ROLES);
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["cms", "billers"], queryFn: billersApi.list });
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");

  const toggle = useMutation({
    mutationFn: ({ id, isActive }: Biller) => billersApi.setActive(id, !isActive),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["cms", "billers"] }),
  });

  const all = list.data ?? [];
  const categories = [...new Set(all.map((b) => b.category))];
  const text = search.trim().toLowerCase();
  const shown = all.filter(
    (b) => (!category || b.category === category) && `${b.name} ${b.region ?? ""}`.toLowerCase().includes(text),
  );

  return (
    <>
      <PageHeader
        title="Billers"
        description="Companies customers can pay bills to. The list comes from the bill provider every night. Switch a company off to stop new payments to it at once; payments already made are finished."
      />
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mb: 2 }}>
        <TextField
          select
          label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
          sx={{ maxWidth: { sm: 220 } }}
        >
          <MenuItem value="">All categories</MenuItem>
          {categories.map((c) => (
            <MenuItem key={c} value={c}>
              {c}
            </MenuItem>
          ))}
        </TextField>
        <TextField label="Name or state" value={search} onChange={(e) => setSearch(e.target.value)} />
      </Stack>
      {toggle.error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {errorMessage(toggle.error)}
        </Alert>
      )}
      <QueryState
        isLoading={list.isLoading}
        error={list.error}
        isEmpty={shown.length === 0}
        emptyText={all.length ? "No company matches." : "The provider hasn't sent any companies yet."}
        onRetry={() => void list.refetch()}
      >
        <Stack spacing={1}>
          {shown.map((b) => (
            <RowCard
              key={b.id}
              main={
                <>
                  <Typography sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>{b.name}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                    {[b.category, b.region, `Asks for: ${b.fields.map((f) => f.label).join(", ")}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </Typography>
                </>
              }
              tags={
                <>
                  <Chip size="small" color={b.isActive ? "success" : "default"} label={b.isActive ? "Live" : "Off"} />
                  {!b.isOffered && <Chip size="small" color="warning" label="Dropped by provider" />}
                  <Chip size="small" variant="outlined" label={b.providerCode} />
                  <Chip
                    size="small"
                    variant="outlined"
                    label={b.amountMode === "exact" ? "Paid in full" : "Customer chooses amount"}
                  />
                </>
              }
              actions={
                canEdit && (
                  <Switch
                    checked={b.isActive}
                    disabled={toggle.isPending}
                    onChange={() => toggle.mutate(b)}
                    sx={{ ml: { xs: -1.5, sm: 0 } }}
                    slotProps={{ input: { "aria-label": `Allow payments to ${b.name}` } }}
                  />
                )
              }
            />
          ))}
        </Stack>
      </QueryState>
    </>
  );
}
