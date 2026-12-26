import { useMediaQuery } from "@mui/material";

/** Phones, and short landscape screens: dialogs with a long form use the whole screen there. */
export const useCompactScreen = () => useMediaQuery("(max-width:599.95px), (max-height:500px)");
