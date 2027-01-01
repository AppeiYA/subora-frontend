import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  // Demo UI is strictly development-only and is compiled out of production builds.
  const demoMode = mode !== "production" && env.VITE_DEMO_MODE === "true";

  return {
    plugins: [react(), tailwindcss()],
    server: { port: 5173 },
    define: {
      __DEMO_MODE__: JSON.stringify(demoMode),
    },
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: ["./tests/setup.ts"],
      include: ["src/**/*.test.ts", "src/**/*.test.tsx", "tests/**/*.test.ts", "tests/**/*.test.tsx"],
    },
  };
});
