import { Alert, Box, List, ListItem, Typography } from "@mui/material";
import { useId, useMemo } from "react";
import type { ConfigIssue } from "../api/types";

export type JsonParse = { ok: true; value: unknown } | { ok: false; message: string; line: number | null };

/** JSON.parse with the error's line number, which browsers report as a character position or as "line N". */
export function parseJson(text: string): JsonParse {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid JSON";
    const lineMatch = /line (\d+)/i.exec(message);
    const positionMatch = /position (\d+)/i.exec(message);
    const line = lineMatch
      ? Number(lineMatch[1])
      : positionMatch
        ? text.slice(0, Number(positionMatch[1])).split("\n").length
        : null;
    return { ok: false, message, line };
  }
}

/**
 * The line a validation issue points at, found by walking the path's keys in order through the text. Good enough
 * to mark the gutter for the small, formatted documents this editor holds; null when a key isn't in the text.
 */
function lineForPath(text: string, path: string): number | null {
  if (!path) return null;
  let from = 0;
  let found = -1;
  for (const key of path.split(".")) {
    found = text.indexOf(`"${key}"`, from);
    if (found < 0) return null;
    from = found + key.length + 2;
  }
  return text.slice(0, found).split("\n").length;
}

const LINE_HEIGHT = 1.5; // rem-free unitless line height so the gutter and the text stay aligned at any zoom

/**
 * A small JSON editor: monospace text with line numbers, the JSON syntax error under it, and the server's validation
 * issues listed by path with their lines marked in the gutter. Tab keeps its normal meaning (moving focus), so
 * keyboard users are never trapped; "Format" in the parent fixes indentation instead.
 */
export function JsonEditor(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  issues?: ConfigIssue[];
  disabled?: boolean;
}) {
  const id = useId();
  const parsed = useMemo(() => parseJson(props.value), [props.value]);
  const rows = props.value.split("\n");
  const lines = rows.length;
  // As wide as the longest line, so the box around it scrolls sideways instead of cutting the text off.
  const longestLine = Math.max(...rows.map((row) => row.length));

  const badLines = useMemo(() => {
    const set = new Set<number>();
    if (!parsed.ok && parsed.line) set.add(parsed.line);
    for (const issue of props.issues ?? []) {
      const line = lineForPath(props.value, issue.path);
      if (line) set.add(line);
    }
    return set;
  }, [parsed, props.issues, props.value]);

  const describedBy = `${id}-status`;

  return (
    <Box>
      <Typography component="label" htmlFor={id} variant="body2" sx={{ display: "block", mb: 0.5, fontWeight: 600 }}>
        {props.label}
      </Typography>
      <Box
        sx={{
          display: "flex",
          border: 1,
          borderColor: !parsed.ok || props.issues?.length ? "error.main" : "divider",
          borderRadius: 1,
          overflow: "auto",
          maxHeight: { xs: 320, sm: 420 },
          bgcolor: "background.default",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
          fontSize: 13,
          // iPhones zoom the page into any field with text under 16px.
          "@media (pointer: coarse)": { fontSize: 16 },
          lineHeight: LINE_HEIGHT,
          "&:focus-within": { outline: 2, outlineColor: "primary.main", outlineStyle: "solid", outlineOffset: 1 },
        }}
      >
        <Box
          aria-hidden
          sx={{
            py: 1,
            px: 1,
            textAlign: "right",
            color: "text.secondary",
            userSelect: "none",
            borderRight: 1,
            borderColor: "divider",
            position: "sticky",
            left: 0,
            bgcolor: "background.paper",
            flex: "0 0 auto",
          }}
        >
          {Array.from({ length: lines }, (_, i) => (
            <Box
              key={i}
              sx={
                badLines.has(i + 1)
                  ? { color: "error.contrastText", bgcolor: "error.main", borderRadius: 0.5, px: 0.5 }
                  : { px: 0.5 }
              }
            >
              {i + 1}
            </Box>
          ))}
        </Box>
        <Box
          component="textarea"
          id={id}
          value={props.value}
          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => props.onChange(e.target.value)}
          disabled={props.disabled}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          wrap="off"
          rows={lines}
          aria-invalid={!parsed.ok || !!props.issues?.length}
          aria-describedby={describedBy}
          sx={{
            flex: 1,
            minWidth: `calc(${longestLine + 1}ch + 24px)`,
            boxSizing: "border-box",
            py: 1,
            px: 1.5,
            border: 0,
            outline: 0,
            resize: "none",
            overflow: "hidden",
            whiteSpace: "pre",
            font: "inherit",
            lineHeight: "inherit",
            color: "text.primary",
            bgcolor: "transparent",
          }}
        />
      </Box>

      <Box id={describedBy} aria-live="polite" sx={{ mt: 1 }}>
        {!parsed.ok ? (
          <Alert severity="error">
            Not valid JSON{parsed.line ? ` (line ${parsed.line})` : ""}: {parsed.message}
          </Alert>
        ) : props.issues?.length ? (
          <Alert severity="error">
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {props.issues.length === 1 ? "1 problem" : `${props.issues.length} problems`}
            </Typography>
            <List dense disablePadding>
              {props.issues.map((issue, i) => (
                <ListItem key={i} disableGutters sx={{ display: "block", py: 0 }}>
                  <Box component="code" sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
                    {issue.path || "(whole document)"}
                  </Box>
                  {": "}
                  <Box component="span" sx={{ overflowWrap: "anywhere" }}>
                    {issue.message}
                  </Box>
                </ListItem>
              ))}
            </List>
          </Alert>
        ) : null}
      </Box>
    </Box>
  );
}
