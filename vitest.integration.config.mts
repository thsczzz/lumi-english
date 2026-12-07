import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Testes de integração: exigem Supabase local (`npx supabase start`) e o app rodando
// (`npm run build && npx next start -p 3100`). Ver README > Testes.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["tests/integration/**/*.test.ts"], testTimeout: 120_000, hookTimeout: 60_000, fileParallelism: false },
});
