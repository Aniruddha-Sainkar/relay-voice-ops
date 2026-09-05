import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // BASE_PATH is set by the GitHub Pages workflow (/<repo-name>/); local dev stays at /.
  base: process.env.BASE_PATH ?? "/",
  plugins: [react()],
  server: { port: 5300, strictPort: true },
});
