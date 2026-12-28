import {
  Badge,
  Box,
  Chip,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import type { ComponentType } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { hiddenScrollbar } from "../theme";
import { BrandMark } from "./BrandMark";

const OPEN_WIDTH = 248;
/** Icons only. */
const STRIP_WIDTH = 72;

export interface NavItem {
  to: string;
  label: string;
  icon: ComponentType;
  /** Items waiting for this person. */
  count?: number;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

const screenReaderOnly = {
  position: "absolute",
  width: "1px",
  height: "1px",
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
} as const;

const countText = (count: number) => (count > 99 ? "99+" : String(count));

function SidebarLink({ item, collapsed, onOpen }: { item: NavItem; collapsed: boolean; onOpen: () => void }) {
  const { pathname } = useLocation();
  const Icon = item.icon;
  const count = item.count ?? 0;
  return (
    <ListItem disablePadding>
      <Tooltip title={collapsed ? item.label : ""} placement="right">
        <ListItemButton
          component={NavLink}
          to={item.to}
          selected={pathname === item.to || pathname.startsWith(`${item.to}/`)}
          onClick={onOpen}
          // Folded, the link shows no text to name it.
          aria-label={!collapsed ? undefined : count ? `${item.label}, ${count} waiting` : item.label}
          sx={{
            minHeight: 40,
            "@media (pointer: coarse)": { minHeight: 44 },
            mx: 1,
            px: 2,
            borderRadius: 1,
            whiteSpace: "nowrap",
            "&.Mui-selected": { color: "primary.main", "& .MuiListItemIcon-root": { color: "inherit" } },
          }}
        >
          <ListItemIcon sx={{ minWidth: 40 }}>
            <Badge color="error" badgeContent={collapsed && count ? countText(count) : undefined}>
              <Icon />
            </Badge>
          </ListItemIcon>
          {!collapsed && (
            <>
              <ListItemText
                primary={item.label}
                slotProps={{ primary: { variant: "body2", sx: { fontWeight: 500 } } }}
              />
              {!!count && (
                <>
                  <Chip size="small" color="error" label={countText(count)} sx={{ minWidth: 28 }} />
                  <Box component="span" sx={screenReaderOnly}>
                    {" waiting"}
                  </Box>
                </>
              )}
            </>
          )}
        </ListItemButton>
      </Tooltip>
    </ListItem>
  );
}

function SidebarContent(props: { groups: NavGroup[]; collapsed: boolean; onOpen: () => void }) {
  const { groups, collapsed, onOpen } = props;
  return (
    <>
      {/* Outside the scrolling menu, so the logo stays put. The border continues the page header's line. */}
      <Box sx={{ flexShrink: 0, borderBottom: 1, borderColor: "divider" }}>
        <Toolbar sx={{ gap: 1.5, px: { xs: 2, sm: 2 } }}>
          <BrandMark />
          {!collapsed && (
            <Typography variant="h6" component="span" noWrap sx={{ fontWeight: 700 }}>
              OnePe Admin
            </Typography>
          )}
        </Toolbar>
      </Box>
      <Box
        component="nav"
        id="main-menu"
        aria-label="Main"
        sx={{ flex: "1 1 auto", minHeight: 0, overflowX: "hidden", overflowY: "auto", py: 1, ...hiddenScrollbar }}
      >
        {groups.map((group, i) => (
          <List
            key={group.title}
            disablePadding
            aria-label={group.title}
            sx={{ pt: 1, ...(collapsed && i > 0 && { mt: 1, borderTop: 1, borderColor: "divider" }) }}
            subheader={
              collapsed ? undefined : (
                <ListSubheader
                  disableSticky
                  sx={{ px: 3, pt: 0.5, lineHeight: 2, fontSize: "0.75rem", bgcolor: "transparent" }}
                >
                  {group.title}
                </ListSubheader>
              )
            }
          >
            {group.items.map((item) => (
              <SidebarLink key={item.to} item={item} collapsed={collapsed} onOpen={onOpen} />
            ))}
          </List>
        ))}
      </Box>
    </>
  );
}

/** Wide screens: always on the page, either full or as a strip of icons. */
export function DockedSidebar({ groups, collapsed }: { groups: NavGroup[]; collapsed: boolean }) {
  const width = collapsed ? STRIP_WIDTH : OPEN_WIDTH;
  const resize = {
    width,
    transition: "width 180ms ease",
    "@media (prefers-reduced-motion: reduce)": { transition: "none" },
  };
  return (
    <Drawer
      variant="permanent"
      sx={{ flexShrink: 0, ...resize, "& .MuiDrawer-paper": { ...resize, overflowX: "hidden" } }}
    >
      <SidebarContent groups={groups} collapsed={collapsed} onOpen={() => undefined} />
    </Drawer>
  );
}

/** Phones and portrait tablets: slides over the page. */
export function SlideInSidebar({ groups, open, onClose }: { groups: NavGroup[]; open: boolean; onClose: () => void }) {
  return (
    <Drawer
      open={open}
      onClose={onClose}
      ModalProps={{ keepMounted: true }}
      slotProps={{ paper: { "aria-label": "Menu", sx: { width: 288, maxWidth: "85vw" } } }}
    >
      <SidebarContent groups={groups} collapsed={false} onOpen={onClose} />
    </Drawer>
  );
}
