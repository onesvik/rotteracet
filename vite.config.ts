import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { partyMedia } from "./vite.party";

export default defineConfig({
  // GitHub Pages serves the site from /rotteracet/.
  base: "/rotteracet/",
  plugins: [react(), partyMedia(import.meta.dirname)],
  test: {
    include: ["src/**/*.test.ts", "sim/**/*.test.ts"],
  },
});
