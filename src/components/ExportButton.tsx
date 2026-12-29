import { Alert, Button } from "@mui/material";
import { useState } from "react";
import { errorMessage } from "../api/client";
import type { CsvFile } from "../api/cms";
import { useAuth } from "../auth/AuthProvider";
import { saveBlob } from "../lib/format";

/** Downloads a CSV from the server. Only for super admins and admins, as on the server. */
export function ExportButton({ load }: { load: () => Promise<CsvFile> }) {
  const { hasRole } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ severity: "error" | "warning"; text: string } | null>(null);
  if (!hasRole("super_admin", "admin")) return null;

  const download = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const file = await load();
      saveBlob(file.blob, file.name);
      if (file.truncated) {
        setMessage({
          severity: "warning",
          text: "Only the newest 50,000 rows were exported. Narrow the dates for the rest.",
        });
      }
    } catch (error) {
      setMessage({ severity: "error", text: errorMessage(error, "The export failed.") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button variant="outlined" disabled={busy} aria-busy={busy} onClick={() => void download()}>
        {busy ? "Exporting…" : "Export CSV"}
      </Button>
      {message && (
        <Alert severity={message.severity} sx={{ flexBasis: "100%" }} onClose={() => setMessage(null)}>
          {message.text}
        </Alert>
      )}
    </>
  );
}
