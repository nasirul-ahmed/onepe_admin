import { Box, Button, useMediaQuery, useTheme } from "@mui/material";
import { useId, useState, type ReactNode } from "react";
import { FilterIcon } from "./icons";

/** Props for a filter `<TextField select>`: always shows its choice, "Any…" included, under a fixed label. */
export const filterSelect = { inputLabel: { shrink: true }, select: { displayEmpty: true } } as const;

/**
 * A page's filters: an even grid on wide screens. On phones they fold behind a button that says how many are set, so
 * the results are visible first.
 */
export function FilterPanel(props: { active: number; onClear: () => void; children: ReactNode }) {
  const phone = useMediaQuery(useTheme().breakpoints.down("sm"));
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const clear = props.active > 0 && <Button onClick={props.onClear}>Clear filters</Button>;
  return (
    <Box sx={{ mb: 2 }}>
      {phone && (
        <Box sx={{ display: "flex", gap: 1 }}>
          <Button
            variant="outlined"
            startIcon={<FilterIcon />}
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls={panelId}
          >
            {props.active ? `Filters (${props.active})` : "Filters"}
          </Button>
          {clear}
        </Box>
      )}
      <Box
        id={panelId}
        sx={{
          display: phone && !open ? "none" : "grid",
          gridTemplateColumns: {
            xs: "repeat(auto-fill, minmax(150px, 1fr))",
            sm: "repeat(auto-fill, minmax(176px, 1fr))",
          },
          gap: 2,
          alignItems: "center",
          mt: { xs: 2, sm: 0 },
        }}
      >
        {props.children}
        {!phone && clear && <Box>{clear}</Box>}
      </Box>
    </Box>
  );
}
