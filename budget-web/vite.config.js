import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Sayfalar/bileşenler .js uzantılı ve JSX içeriyor; bu yüzden .js dosyaları da JSX olarak derlenir.
export default defineConfig({
  plugins: [react({ include: /\.(js|jsx)$/ })],
  esbuild: { loader: "jsx", include: /src\/.*\.jsx?$/, exclude: [] },
  optimizeDeps: { esbuildOptions: { loader: { ".js": "jsx" } } },
  server: { port: 3000 },
});
