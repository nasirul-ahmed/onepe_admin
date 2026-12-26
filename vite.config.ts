import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

// In development the API is reached through this dev-server proxy, so the browser sees one origin: the CMS
// refresh cookie (httpOnly, SameSite=Strict, path /cms/auth) works without any CORS setup.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react()],
    server: {
      port: Number(env.ADMIN_PORT || 3001),
      strictPort: true,
      proxy: { "/cms": { target: env.API_PROXY_TARGET || "http://localhost:4000", changeOrigin: false } },
    },
    preview: { port: Number(env.ADMIN_PORT || 3001) },
  };
});
