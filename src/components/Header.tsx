import {
  AppBar,
  Avatar,
  Badge,
  Box,
  Button,
  Chip,
  Divider,
  IconButton,
  InputAdornment,
  Popover,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import type { CmsUser } from "../api/types";
import { useAuth } from "../auth/AuthProvider";
import { AlertsIcon, CollapseIcon, ExpandIcon, MenuIcon, SearchIcon, UsersIcon } from "./icons";
import { FullScreenButton, FullScreenMenuButton } from "./FullScreenButton";
import { ThemeButton, ThemeChoice } from "./ThemeControls";

/** Phone number, customer id or any top-up / recharge reference; exact matches (BO1). */
function HeaderSearch() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  return (
    <Box
      component="form"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (q.trim()) navigate(`/find?q=${encodeURIComponent(q.trim())}`);
      }}
      sx={{ flex: "1 1 0", minWidth: 0, maxWidth: 440 }}
    >
      <TextField
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search phone or ref"
        slotProps={{
          htmlInput: {
            "aria-label": "Search customers and transactions by phone or reference",
            enterKeyHint: "search",
          },
          input: {
            startAdornment: (
              <InputAdornment position="start" sx={{ display: { xs: "none", sm: "flex" } }}>
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          },
        }}
        sx={{ "& input": { textOverflow: "ellipsis" } }}
      />
    </Box>
  );
}

const ROLE_LABEL = { super_admin: "Super admin", admin: "Admin", editor: "Editor", viewer: "Viewer" } as const;

/** Who is signed in, the theme, and Sign out. */
function AccountMenu({ user }: { user: CmsUser }) {
  const { signOut } = useAuth();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const open = !!anchor;
  return (
    <>
      <Tooltip title="Account">
        <IconButton
          onClick={(e) => setAnchor(e.currentTarget)}
          aria-label={`Account: ${user.email}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          sx={{ p: 0.5 }}
        >
          <Avatar sx={{ width: 34, height: 34, bgcolor: "primary.main", color: "primary.contrastText" }}>
            <UsersIcon fontSize="small" />
          </Avatar>
        </IconButton>
      </Tooltip>
      <Popover
        anchorEl={anchor}
        open={open}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{
          paper: {
            role: "dialog",
            "aria-label": "Account",
            sx: { width: 280, maxWidth: "calc(100vw - 32px)", p: 2 },
          },
        }}
      >
        <Typography variant="subtitle1" component="p">
          {user.firstName} {user.lastName}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere", mb: 1 }}>
          {user.email}
        </Typography>
        <Chip size="small" label={ROLE_LABEL[user.role]} />
        <Divider sx={{ my: 2 }} />
        <ThemeChoice />
        <FullScreenMenuButton />
        <Divider sx={{ my: 2 }} />
        <Button
          fullWidth
          variant="outlined"
          onClick={async () => {
            setSigningOut(true);
            await signOut();
          }}
          disabled={signingOut}
          aria-busy={signingOut}
        >
          {signingOut ? "Signing out…" : "Sign out"}
        </Button>
      </Popover>
    </>
  );
}

/**
 * Sticky, in the content column: the page always starts below the bar, whatever its height. The first button opens
 * the slide-in menu on narrow screens and folds or unfolds the docked sidebar on wide ones.
 */
export function Header(props: {
  user: CmsUser | null;
  docked: boolean;
  menuOpen: boolean;
  onMenu: () => void;
  /** Alerts nobody has seen; null when this person has no alerts page. */
  alertCount: number | null;
  needsAttention: boolean;
}) {
  const { user, docked, menuOpen, onMenu, alertCount, needsAttention } = props;
  const menuLabel = docked ? (menuOpen ? "Collapse menu" : "Expand menu") : "Open menu";
  return (
    <AppBar
      position="sticky"
      color="inherit"
      elevation={0}
      sx={{ borderBottom: 1, borderColor: "divider", bgcolor: "background.paper", backgroundImage: "none" }}
    >
      <Toolbar sx={{ gap: 1, px: { xs: 1, sm: 2 } }}>
        <Tooltip title={menuLabel}>
          <IconButton
            onClick={onMenu}
            aria-label={!docked && needsAttention ? `${menuLabel} (items need attention)` : menuLabel}
            aria-expanded={menuOpen}
            aria-controls="main-menu"
          >
            <Badge color="error" variant="dot" invisible={docked || !needsAttention}>
              {!docked ? <MenuIcon /> : menuOpen ? <CollapseIcon /> : <ExpandIcon />}
            </Badge>
          </IconButton>
        </Tooltip>
        <HeaderSearch />
        <Box sx={{ ml: "auto", display: "flex", alignItems: "center", gap: { xs: 0, sm: 1 }, flexShrink: 0 }}>
          <FullScreenButton />
          <ThemeButton />
          {alertCount !== null && (
            <Tooltip title="Alerts">
              <IconButton
                component={NavLink}
                to="/alerts"
                aria-label={alertCount ? `${alertCount} alert${alertCount === 1 ? "" : "s"}` : "Alerts"}
              >
                <Badge color="error" badgeContent={alertCount} max={99}>
                  <AlertsIcon />
                </Badge>
              </IconButton>
            </Tooltip>
          )}
          {user && <AccountMenu user={user} />}
        </Box>
      </Toolbar>
    </AppBar>
  );
}
