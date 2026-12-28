import { Button, IconButton, Tooltip } from "@mui/material";
import { useFullScreen } from "../lib/useFullScreen";
import { EnterFullScreenIcon, ExitFullScreenIcon } from "./icons";

const label = (active: boolean) => (active ? "Exit full screen" : "Full screen");

/** Header button. Phones have no room for it there and use `FullScreenMenuButton` instead. */
export function FullScreenButton() {
  const { supported, active, toggle } = useFullScreen();
  if (!supported) return null;
  return (
    <Tooltip title={label(active)}>
      <IconButton onClick={toggle} aria-label={label(active)} sx={{ display: { xs: "none", sm: "inline-flex" } }}>
        {active ? <ExitFullScreenIcon /> : <EnterFullScreenIcon />}
      </IconButton>
    </Tooltip>
  );
}

/** The same switch in the account menu, on phones only. */
export function FullScreenMenuButton() {
  const { supported, active, toggle } = useFullScreen();
  if (!supported) return null;
  return (
    <Button
      fullWidth
      variant="outlined"
      onClick={toggle}
      startIcon={active ? <ExitFullScreenIcon /> : <EnterFullScreenIcon />}
      sx={{ display: { sm: "none" }, mt: 2 }}
    >
      {label(active)}
    </Button>
  );
}
