import { Box, Paper, Typography, type SxProps, type Theme } from "@mui/material";
import { useId, type ReactNode } from "react";

/**
 * On touch screens the link's tap area covers its whole card (the card needs `position: relative`). With a mouse it
 * stays a normal link, so staff can still select and copy the numbers in the card.
 */
export const cardLink = {
  fontWeight: 600,
  "@media (pointer: coarse)": { "&::after": { content: '""', position: "absolute", inset: 0 } },
} as const;

/** A text link with a taller tap area on touch screens; the text around it doesn't move. */
export const touchLink = { "@media (pointer: coarse)": { display: "inline-block", py: 1, my: -1 } } as const;

/** A second link inside a card that uses `cardLink`: stays tappable on its own. */
export const linkAboveCard = { ...touchLink, position: "relative", zIndex: 1 } as const;

/** One or two columns of cards, for lists that are cards on phones and tablets. */
export const cardGrid = {
  display: "grid",
  gap: 1.5,
  gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
} as const;

/** A titled card. `level` keeps the heading order right when a page already has an h2 above it. */
export function SectionCard(props: { title: string; level?: "h2" | "h3"; children: ReactNode }) {
  const titleId = useId();
  return (
    <Paper
      variant="outlined"
      component="section"
      aria-labelledby={titleId}
      sx={{ p: { xs: 2, sm: 2.5 }, minWidth: 0, breakInside: "avoid" }}
    >
      <Typography id={titleId} variant="subtitle1" component={props.level ?? "h2"} sx={{ mb: 1 }}>
        {props.title}
      </Typography>
      {props.children}
    </Paper>
  );
}

/**
 * Label/value pairs. The value sits beside its label at every width, so a record stays short on phones. `columns={2}`
 * splits a long list in two on wide screens; `figures` lines numbers up on the right.
 */
export function Facts(props: { items: { label: string; value: ReactNode }[]; columns?: 1 | 2; figures?: boolean }) {
  const { items, columns = 1, figures } = props;
  return (
    <Box component="dl" sx={{ m: 0, columnCount: { lg: columns }, columnGap: 5 }}>
      {items.map((item) => (
        <Box
          key={item.label}
          sx={{
            display: "grid",
            gridTemplateColumns: figures
              ? "minmax(104px, 1fr) fit-content(62%)" // a long value wraps instead of squeezing its label
              : { xs: "minmax(96px, 34%) minmax(0, 1fr)", sm: "140px minmax(0, 1fr)" },
            columnGap: 2,
            py: 0.5,
            breakInside: "avoid",
          }}
        >
          <Typography component="dt" variant="body2" color="text.secondary">
            {item.label}
          </Typography>
          <Typography
            component="dd"
            variant="body2"
            sx={{
              m: 0,
              overflowWrap: "anywhere",
              ...(figures && { textAlign: "right", fontWeight: 500, fontVariantNumeric: "tabular-nums" }),
              "& a": touchLink,
            }}
          >
            {item.value ?? "—"}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

/**
 * One line of a management list: what it is, its tags, and its controls. On wide screens tags and controls have fixed
 * columns, so they line up from row to row; on phones the controls get their own line.
 */
export function RowCard(props: { media?: ReactNode; main: ReactNode; tags: ReactNode; actions?: ReactNode }) {
  const { media, main, tags, actions } = props;
  const columns = (wide: boolean) =>
    [media && "32px", "minmax(0, 1fr)", wide && "minmax(0, 320px)", actions && (wide ? "190px" : "auto")]
      .filter(Boolean)
      .join(" ");
  return (
    <Paper
      variant="outlined"
      sx={{
        p: 2,
        display: "grid",
        alignItems: "center",
        columnGap: 2,
        rowGap: 1.5,
        gridTemplateColumns: {
          xs: media ? "32px minmax(0, 1fr)" : "minmax(0, 1fr)",
          sm: columns(false),
          lg: columns(true),
        },
      }}
    >
      {media}
      <Box sx={{ minWidth: 0 }}>{main}</Box>
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          gap: 1,
          // Under the text until there is room for a column of its own.
          gridColumn: { xs: "1 / -1", sm: media ? 2 : 1, lg: "auto" },
          gridRow: { xs: "auto", sm: 2, lg: "auto" },
        }}
      >
        {tags}
      </Box>
      {actions && (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: { xs: "flex-start", sm: "flex-end" },
            gap: 1,
            gridColumn: { xs: "1 / -1", sm: media ? 3 : 2, lg: "auto" },
            gridRow: { xs: "auto", sm: "1 / span 2", lg: "auto" },
            borderTopStyle: "solid",
            borderTopWidth: { xs: "1px", sm: 0 },
            borderTopColor: "divider",
            pt: { xs: 1.5, sm: 0 },
          }}
        >
          {actions}
        </Box>
      )}
    </Paper>
  );
}

/** The buttons under a card. They share the full width on phones and keep their own width elsewhere. */
export function ActionRow({ children, sx }: { children: ReactNode; sx?: SxProps<Theme> }) {
  return (
    <Box
      sx={[
        {
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 1,
          mt: 2,
          "& > .MuiButton-root": { flex: { xs: "1 1 auto", sm: "0 0 auto" } },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {children}
    </Box>
  );
}

/** Ids and references: fixed-width, and allowed to wrap anywhere. */
export function Mono({ children }: { children: string | null | undefined }) {
  if (!children) return <>—</>;
  return (
    <Box component="span" sx={{ fontFamily: "monospace", overflowWrap: "anywhere" }}>
      {children}
    </Box>
  );
}
