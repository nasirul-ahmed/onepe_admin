import {
  Box,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useId, useState, type ReactNode } from "react";

/**
 * Chart colours by role. Top-ups and recharges keep the same two hues on every chart, so colour always means the same
 * thing. Values are the first two slots of the dataviz reference palette (validated for colour-blind separation),
 * stepped separately for light and dark surfaces.
 */
export function useChartColors() {
  const dark = useMediaQuery("(prefers-color-scheme: dark)");
  return dark
    ? { topups: "#338ced", recharges: "#e76624", owed: "#338ced" }
    : { topups: "#257de0", recharges: "#f47230", owed: "#257de0" };
}

/** "2026-12-25" → "25 Dec" for axes. Parsed as UTC so the browser's own time zone can't shift the day. */
export function shortDay(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
}

/**
 * A chart in a card with a written summary (read by screen readers and shown under the title) and a switch to a
 * plain table of the same numbers, so nothing depends on seeing the chart.
 */
export function ChartCard(props: {
  title: string;
  summary: string;
  empty?: boolean;
  emptyText?: string;
  chart: ReactNode;
  table: { columns: string[]; rows: (string | number)[][] };
}) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const titleId = useId();
  return (
    <Paper variant="outlined" component="section" aria-labelledby={titleId} sx={{ p: { xs: 2, sm: 2.5 }, minWidth: 0 }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 1, mb: 1 }}>
        <Box sx={{ flex: "1 1 180px", minWidth: 0 }}>
          <Typography id={titleId} variant="subtitle1" component="h2">
            {props.title}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {props.summary}
          </Typography>
        </Box>
        {!props.empty && (
          <ToggleButtonGroup
            size="small"
            exclusive
            value={view}
            onChange={(_, next) => next && setView(next)}
            aria-label={`${props.title}: show as`}
            sx={{ "& .MuiToggleButton-root": { px: 1.5 } }}
          >
            <ToggleButton value="chart">Chart</ToggleButton>
            <ToggleButton value="table">Table</ToggleButton>
          </ToggleButtonGroup>
        )}
      </Box>
      {props.empty ? (
        <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: "center" }}>
          {props.emptyText ?? "No data yet."}
        </Typography>
      ) : view === "chart" ? (
        // The chart repeats the summary and the table; hide it from screen readers to avoid reading it twice. Charts here
        // must also set `disableKeyboardNavigation`, or the keyboard would stop on something that is hidden.
        <Box aria-hidden="true">{props.chart}</Box>
      ) : (
        <TableContainer sx={{ maxHeight: 320 }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                {props.table.columns.map((c, j) => (
                  <TableCell key={c} align={j ? "right" : "left"}>
                    {c}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {props.table.rows.map((row, i) => (
                <TableRow key={i}>
                  {row.map((cell, j) => (
                    <TableCell key={j} align={j ? "right" : "left"} sx={{ fontVariantNumeric: "tabular-nums" }}>
                      {cell}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Paper>
  );
}
