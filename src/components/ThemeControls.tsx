import { Box, IconButton, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from "@mui/material";
import { useColorScheme } from "@mui/material/styles";
import { useId } from "react";
import { DarkIcon, LightIcon } from "./icons";

/** Header button: switches between light and dark. MUI remembers the choice in this browser. */
export function ThemeButton() {
  const { colorScheme, setMode } = useColorScheme();
  const next = colorScheme === "dark" ? "light" : "dark";
  const label = `Switch to ${next} theme`;
  return (
    <Tooltip title={label}>
      <IconButton
        onClick={() => setMode(next)}
        aria-label={label}
        // Phones have no room beside the search box; there the choice is in the account menu.
        sx={{ display: { xs: "none", sm: "inline-flex" } }}
      >
        {next === "light" ? <LightIcon /> : <DarkIcon />}
      </IconButton>
    </Tooltip>
  );
}

/** Account menu: every choice, including following the device. */
export function ThemeChoice() {
  const { mode, setMode } = useColorScheme();
  const labelId = useId();
  return (
    <Box>
      <Typography id={labelId} variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
        Theme
      </Typography>
      <ToggleButtonGroup
        fullWidth
        exclusive
        size="small"
        value={mode}
        onChange={(_, next) => next && setMode(next)}
        aria-labelledby={labelId}
      >
        <ToggleButton value="light">Light</ToggleButton>
        <ToggleButton value="dark">Dark</ToggleButton>
        <ToggleButton value="system">Device</ToggleButton>
      </ToggleButtonGroup>
    </Box>
  );
}
