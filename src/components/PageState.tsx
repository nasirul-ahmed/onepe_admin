import { Alert, Box, Button, CircularProgress, Paper, Typography } from "@mui/material";
import type { ReactNode } from "react";
import { Link as RouterLink } from "react-router-dom";
import { errorMessage } from "../api/client";
import { BackIcon } from "./icons";

/** Page heading with an optional way back to its list, and an action area that wraps on narrow screens. */
export function PageHeader({
  title,
  description,
  back,
  actions,
}: {
  title: string;
  description?: string;
  back?: { to: string; label: string };
  actions?: ReactNode;
}) {
  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 2, mb: 3 }}>
      <Box sx={{ flex: "1 1 280px", minWidth: 0 }}>
        {back && (
          <Button component={RouterLink} to={back.to} startIcon={<BackIcon />} sx={{ ml: -1, mb: 0.5 }}>
            {back.label}
          </Button>
        )}
        <Typography variant="h5" component="h1" sx={{ overflowWrap: "anywhere" }}>
          {title}
        </Typography>
        {description && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: "100ch" }}>
            {description}
          </Typography>
        )}
      </Box>
      {actions && <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>{actions}</Box>}
    </Box>
  );
}

/** Loading, error (with retry) and empty states for a query; renders children once there is data. */
export function QueryState(props: {
  isLoading: boolean;
  error: unknown;
  isEmpty: boolean;
  emptyText: string;
  onRetry: () => void;
  children: ReactNode;
}) {
  if (props.isLoading) {
    return (
      <Box sx={{ display: "grid", placeItems: "center", py: 6 }} role="status" aria-label="Loading">
        <CircularProgress />
      </Box>
    );
  }
  if (props.error) {
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={props.onRetry}>
            Retry
          </Button>
        }
      >
        {errorMessage(props.error, "Could not load this page.")}
      </Alert>
    );
  }
  if (props.isEmpty) {
    return (
      <Paper variant="outlined" sx={{ p: 4, textAlign: "center" }}>
        <Typography color="text.secondary">{props.emptyText}</Typography>
      </Paper>
    );
  }
  return <>{props.children}</>;
}
