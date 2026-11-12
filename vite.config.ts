import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	// Served from www.alexander-rebello.de/reversi-map-editor/
	base: "/reversi-map-editor/",
	plugins: [react()],
});
