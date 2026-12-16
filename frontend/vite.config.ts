import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// For GitHub Pages set VITE_BASE=/MediEat/ (your repository name) when building
export default defineConfig({ plugins: [react()], base: process.env.VITE_BASE ?? "/" });
