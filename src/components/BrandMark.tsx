import { Box } from "@mui/material";

/** The square OnePe mark next to the product name. */
export function BrandMark() {
  return (
    <Box
      aria-hidden
      sx={{
        width: 40,
        height: 40,
        flexShrink: 0,
        display: "grid",
        placeItems: "center",
        borderRadius: 1,
        bgcolor: "primary.main",
        color: "primary.contrastText",
        fontWeight: 700,
      }}
    >
      OP
    </Box>
  );
}
