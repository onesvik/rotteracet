import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // GitHub Pages serves the site from /rotteracet/.
  base: "/rotteracet/",
  plugins: [react()],
  test: {
    include: ["src/**/*.test.ts", "sim/**/*.test.ts"],
  },
});
