/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite"
import { defineConfig, loadEnv } from "vite"

export default defineConfig(({ mode }) => {
  const localApi = loadEnv(mode, process.cwd()).VITE_SUPABASE_LOCAL_API_URL
  const proxy = localApi ? {
    "^/supabase-local/(auth/v1/(token|signup|logout)([/?]|$)|functions/v1/workflow([/?]|$))": {
      target: localApi,
      changeOrigin: true,
      rewrite: (path: string) => path.replace(/^\/supabase-local/, ""),
    },
  } : undefined

  return {
    plugins: [tailwindcss()],
    resolve: { tsconfigPaths: true },
    server: { proxy },
    test: {
      environment: "node",
      include: ["app/**/*.test.ts"],
    },
  }
})
