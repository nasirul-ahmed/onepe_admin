import { createTheme } from "@mui/material/styles";

/** Fingers need bigger targets than a mouse pointer. */
const TOUCH = "@media (pointer: coarse)";

/** Hides only the bar: the area still scrolls by wheel, touch and keyboard. */
export const hiddenScrollbar = { scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } } as const;

/** Set on <html> with the active theme, "light" or "dark". */
export const COLOR_SCHEME_ATTRIBUTE = "data-color-scheme";

/**
 * Light and dark; follows the device until someone picks one (components/ThemeControls.tsx). Primary colours match the consumer app
 * (onepe_fe_v2/src/theme/palette.ts) so the two products read as one brand.
 *
 * The light status colours are darker than MUI's defaults because they are also used for text (outlined chips, notes),
 * where the default orange is too faint on white.
 */
export const theme = createTheme({
  cssVariables: { colorSchemeSelector: COLOR_SCHEME_ATTRIBUTE },
  colorSchemes: {
    light: {
      palette: {
        primary: { main: "#1559d6", dark: "#0f46ab", light: "#4c86ea", contrastText: "#ffffff" },
        success: { main: "#1b7a37" },
        warning: { main: "#a85400", contrastText: "#ffffff" },
        error: { main: "#c62828" },
        info: { main: "#0b69b7" },
        background: { default: "#f5f7fa", paper: "#ffffff" },
      },
    },
    dark: {
      palette: {
        primary: { main: "#8ab6ff", dark: "#6ca2f7", light: "#b3d0ff", contrastText: "#06225a" },
        // Light red with dark text: white on MUI's dark-mode red is too faint.
        error: { main: "#ff8a80", contrastText: "#3b0a07" },
        background: { default: "#0f141b", paper: "#171d26" },
        // Off-white: pure white on near-black glares.
        text: { primary: "#e4e9f0", secondary: "#a8b3c2" },
      },
    },
  },
  shape: { borderRadius: 10 },
  typography: {
    h5: { fontWeight: 700, fontSize: "1.375rem", lineHeight: 1.3 },
    h6: { fontWeight: 600, fontSize: "1.0625rem", lineHeight: 1.4 },
    subtitle1: { fontWeight: 600, lineHeight: 1.5 },
    button: { textTransform: "none" },
  },
  components: {
    // The page itself. Wide tables and the JSON editor keep their bars, which show there is more to see.
    MuiCssBaseline: { styleOverrides: { html: hiddenScrollbar } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { minHeight: 40, [TOUCH]: { minHeight: 44 } } },
    },
    MuiIconButton: { styleOverrides: { root: { [TOUCH]: { minWidth: 44, minHeight: 44 } } } },
    MuiTextField: { defaultProps: { fullWidth: true, size: "small" } },
    // White on the grey page; the theme's own variable, so it follows light and dark.
    MuiOutlinedInput: { styleOverrides: { root: { backgroundColor: "var(--mui-palette-background-paper)" } } },
    // Statuses arrive from the server in lower case.
    MuiChip: { styleOverrides: { label: { "&::first-letter": { textTransform: "uppercase" } } } },
    MuiTab: { styleOverrides: { root: { textTransform: "none", minHeight: 44, fontSize: "0.9375rem" } } },
    MuiTabs: { styleOverrides: { root: { minHeight: 44 } } },
    MuiToggleButton: { styleOverrides: { root: { textTransform: "none", [TOUCH]: { minHeight: 44 } } } },
    MuiPaginationItem: { styleOverrides: { root: { [TOUCH]: { minWidth: 40, height: 40 } } } },
    MuiDialog: {
      styleOverrides: {
        // A dialog whose content is a <form> must still scroll only its content, so the buttons stay in view.
        // No dark-mode elevation tint: it makes the whole dialog grey and the fields look like holes.
        paper: { backgroundImage: "none", "& > form": { display: "flex", flexDirection: "column", minHeight: 0 } },
      },
    },
    MuiDialogTitle: { styleOverrides: { root: { fontSize: "1.125rem", fontWeight: 600 } } },
    MuiDialogActions: { styleOverrides: { root: { padding: "12px 24px 16px", flexWrap: "wrap", rowGap: 8 } } },
  },
});
