import { defineConfig } from "vite";

// Served on the local network in development so a phone can open it.
export default defineConfig({
  server: {
    host: "0.0.0.0",
    port: Number(process.env.PORT ?? 4791),
    strictPort: true,
  },
});
