import { Alert, Box, Button } from "@mui/material";
import { Component, type ErrorInfo, type ReactNode } from "react";

/**
 * Pages load on demand. After a new deploy an open tab can ask for a page file that no longer exists, and
 * a page can also crash while rendering. Either way show a way out instead of a blank screen; the sidebar
 * stays usable because this wraps only the page. Navigating to another page mounts a fresh boundary.
 */
export class PageErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Page failed to load or render", error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Box sx={{ py: 4 }}>
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => window.location.reload()}>
              Reload
            </Button>
          }
        >
          This page couldn't load. The admin app may have been updated; reload to get the latest version.
        </Alert>
      </Box>
    );
  }
}
