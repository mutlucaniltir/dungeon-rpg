import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, open: true },
  build: {
    rollupOptions: {
      output: {
        // Split the big vendor libraries into their own cached chunks so the
        // app code stays small and library updates don't bust the whole cache.
        manualChunks: {
          react: ["react", "react-dom"],
          konva: ["konva", "react-konva", "use-image"],
          supabase: ["@supabase/supabase-js"],
        },
      },
    },
  },
});
