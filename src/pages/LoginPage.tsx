import { Alert, Box, Button, Link, Paper, Stack, TextField, Typography } from "@mui/material";
import axios from "axios";
import QRCode from "qrcode";
import { useEffect, useState, type FormEvent } from "react";
import { authApi } from "../api/cms";
import { errorMessage } from "../api/client";
import { useAuth } from "../auth/AuthProvider";
import { BrandMark } from "../components/BrandMark";

type Step =
  | { kind: "password" }
  | { kind: "enrol"; challengeToken: string; secret: string; otpauthUri: string; qr: string }
  | { kind: "verify"; challengeToken: string };

/** Backend code for an expired or mismatched sign-in step (CMS_CHALLENGE_INVALID). */
const CHALLENGE_INVALID = 17004;

/** Groups the base32 secret in fours so it can be typed into an authenticator app by hand. */
const groupSecret = (s: string) => s.match(/.{1,4}/g)?.join(" ") ?? s;

/**
 * Two-step sign-in: email + password, then a 6-digit code from an authenticator app. On the first sign-in the
 * account sets up the app first (QR code, or the key typed in by hand).
 */
export function LoginPage() {
  const { completeSignIn, notice } = useAuth();
  const [step, setStep] = useState<Step>({ kind: "password" });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (notice) setError(null);
  }, [notice]);

  const startOver = (message: string | null) => {
    setStep({ kind: "password" });
    setCode("");
    setPassword("");
    setError(message);
  };

  const submitPassword = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const challenge = await authApi.login(email.trim(), password);
      if (challenge.step === "enrol") {
        const { secret, otpauthUri } = await authApi.enrol(challenge.challengeToken);
        const qr = await QRCode.toDataURL(otpauthUri, { margin: 1, width: 220 });
        setStep({ kind: "enrol", challengeToken: challenge.challengeToken, secret, otpauthUri, qr });
      } else {
        setStep({ kind: "verify", challengeToken: challenge.challengeToken });
      }
      setPassword("");
    } catch (err) {
      setError(errorMessage(err, "Sign-in failed."));
    } finally {
      setBusy(false);
    }
  };

  const submitCode = async (e: FormEvent) => {
    e.preventDefault();
    if (step.kind === "password") return;
    setBusy(true);
    setError(null);
    try {
      const result = await authApi.verify(step.challengeToken, code);
      completeSignIn(result.accessToken, result.user);
    } catch (err) {
      const backendCode = axios.isAxiosError(err) ? (err.response?.data as { code?: number })?.code : undefined;
      if (backendCode === CHALLENGE_INVALID) startOver("That sign-in took too long. Start again.");
      else setError(errorMessage(err, "That code didn't work."));
      setCode("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box component="main" sx={{ minHeight: "100dvh", display: "grid", placeItems: "center", p: 2 }}>
      <Paper variant="outlined" sx={{ width: "100%", maxWidth: 420, p: { xs: 3, sm: 4 } }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 2 }}>
          <BrandMark />
          <Typography variant="h5" component="h1">
            OnePe Admin
          </Typography>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          {step.kind === "password" && "Sign in with your CMS account."}
          {step.kind === "enrol" && "Set up two-factor authentication. This is needed once."}
          {step.kind === "verify" && "Enter the 6-digit code from your authenticator app."}
        </Typography>

        {(error || notice) && (
          <Alert severity={error ? "error" : "info"} sx={{ mb: 2 }} role="alert">
            {error ?? notice}
          </Alert>
        )}

        {step.kind === "password" ? (
          <Stack component="form" spacing={2} onSubmit={submitPassword} noValidate>
            <TextField
              label="Email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
            />
            <TextField
              label="Password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <Button type="submit" variant="contained" disabled={busy || !email || !password} aria-busy={busy}>
              {busy ? "Checking…" : "Continue"}
            </Button>
          </Stack>
        ) : (
          <Stack component="form" spacing={2} onSubmit={submitCode} noValidate>
            {step.kind === "enrol" && (
              <Box>
                <Typography variant="body2" sx={{ mb: 1 }}>
                  1. Scan this QR code with an authenticator app (Google Authenticator, Microsoft Authenticator,
                  1Password…).
                </Typography>
                <Box sx={{ display: "grid", placeItems: "center", my: 1 }}>
                  <Box
                    component="img"
                    src={step.qr}
                    alt="QR code for your authenticator app"
                    sx={{ width: 220, height: 220, bgcolor: "#fff", p: 1, borderRadius: 1 }}
                  />
                </Box>
                <Typography variant="body2" sx={{ mb: 0.5 }}>
                  Can't scan it? Enter this key instead:
                </Typography>
                <Typography
                  component="code"
                  aria-label="Setup key"
                  sx={{
                    display: "block",
                    fontFamily: "monospace",
                    overflowWrap: "anywhere",
                    p: 1,
                    borderRadius: 1,
                    bgcolor: "action.hover",
                  }}
                >
                  {groupSecret(step.secret)}
                </Typography>
                <Typography variant="body2" sx={{ mt: 2 }}>
                  2. Enter the 6-digit code the app shows.
                </Typography>
                <Link href={step.otpauthUri} variant="body2" sx={{ display: { md: "none" } }}>
                  Open in an authenticator app on this device
                </Link>
              </Box>
            )}
            <TextField
              label="6-digit code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              slotProps={{
                htmlInput: { inputMode: "numeric", autoComplete: "one-time-code", pattern: "[0-9]*", maxLength: 6 },
              }}
              autoFocus
              required
            />
            <Button type="submit" variant="contained" disabled={busy || code.length !== 6} aria-busy={busy}>
              {busy ? "Verifying…" : step.kind === "enrol" ? "Finish setup and sign in" : "Sign in"}
            </Button>
            <Button onClick={() => startOver(null)} disabled={busy}>
              Back
            </Button>
          </Stack>
        )}
      </Paper>
    </Box>
  );
}
