import { Box, MenuItem, Pagination, Paper, Stack, TextField, Typography } from "@mui/material";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { auditApi } from "../api/cms";
import type { AuditEntry } from "../api/types";
import { PageHeader, QueryState } from "../components/PageState";
import { formatDateTime } from "../lib/format";

const PAGE_SIZE = 25;
const ENTITY_TYPES = [
  { value: "all", label: "Everything" },
  { value: "customer", label: "Customer accounts (suspend, sign out)" },
  { value: "export", label: "CSV exports" },
  { value: "banner", label: "Banners" },
  { value: "app_service", label: "App services" },
  { value: "search_item", label: "Search items" },
  { value: "cms_user", label: "CMS users and sign-in failures" },
  { value: "cms_session", label: "Sign-ins and sign-outs" },
];

function Change({ entry }: { entry: AuditEntry }) {
  if (!entry.before && !entry.after) return null;
  return (
    <Box component="details" sx={{ mt: 0.5, mb: -1 }}>
      <Box
        component="summary"
        sx={{ cursor: "pointer", fontSize: 14, py: 1, width: "fit-content", display: "list-item" }}
      >
        Show change
      </Box>
      <Stack direction={{ xs: "column", md: "row" }} spacing={1} sx={{ mt: 1, mb: 1 }}>
        {(["before", "after"] as const).map((side) =>
          entry[side] ? (
            <Box key={side} sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="caption" color="text.secondary">
                {side === "before" ? "Before" : "After"}
              </Typography>
              <Box
                component="pre"
                sx={{
                  m: 0,
                  p: 1,
                  borderRadius: 1,
                  bgcolor: "action.hover",
                  fontSize: 12,
                  overflowX: "auto",
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                }}
              >
                {JSON.stringify(entry[side], null, 2)}
              </Box>
            </Box>
          ) : null,
        )}
      </Stack>
    </Box>
  );
}

/** Every CMS write and sign-in event, newest first. Read-only (the database rejects edits). */
export function AuditLogPage() {
  const [page, setPage] = useState(1);
  const [entityType, setEntityType] = useState("all");
  const [action, setAction] = useState("");

  const log = useQuery({
    queryKey: ["cms", "audit", page, entityType, action],
    queryFn: () =>
      auditApi.list({
        page,
        limit: PAGE_SIZE,
        entityType: entityType === "all" ? undefined : entityType,
        action: action.trim() || undefined,
      }),
    placeholderData: keepPreviousData,
  });
  const items = log.data?.items ?? [];
  const pages = log.data ? Math.max(1, Math.ceil(log.data.total / PAGE_SIZE)) : 1;

  return (
    <>
      <PageHeader
        title="Audit log"
        description="Who changed what in the CMS, and every sign-in. Passwords and secrets are never recorded."
      />
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mb: 2 }}>
        <TextField
          select
          label="Show"
          value={entityType}
          onChange={(e) => (setEntityType(e.target.value), setPage(1))}
          sx={{ maxWidth: { sm: 280 } }}
        >
          {ENTITY_TYPES.map((t) => (
            <MenuItem key={t.value} value={t.value}>
              {t.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="Exact action"
          placeholder="e.g. banner.update"
          value={action}
          onChange={(e) => (setAction(e.target.value), setPage(1))}
          sx={{ maxWidth: { sm: 280 } }}
        />
      </Stack>
      <QueryState
        isLoading={log.isLoading}
        error={log.error}
        isEmpty={items.length === 0}
        emptyText="Nothing recorded for this filter."
        onRetry={() => void log.refetch()}
      >
        <Stack spacing={1} aria-busy={log.isFetching}>
          {items.map((e) => (
            <Paper key={e.id} variant="outlined" sx={{ p: 2 }}>
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, justifyContent: "space-between" }}>
                <Typography sx={{ fontWeight: 600, fontFamily: "monospace", overflowWrap: "anywhere" }}>
                  {e.action}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {formatDateTime(e.createdAt)}
                </Typography>
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                {e.cmsUserEmail ?? "unknown"} · {e.entityType}
                {e.entityId ? ` ${e.entityId}` : ""} {e.ip ? `· ${e.ip}` : ""}
              </Typography>
              <Change entry={e} />
            </Paper>
          ))}
        </Stack>
        {pages > 1 && (
          <Box sx={{ display: "flex", justifyContent: "center", mt: 2 }}>
            <Pagination count={pages} page={page} onChange={(_, p) => setPage(p)} siblingCount={0} />
          </Box>
        )}
      </QueryState>
    </>
  );
}
