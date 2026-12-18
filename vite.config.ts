import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Large third-party libraries get their own chunks so app releases do not
// invalidate them in the browser cache.
function vendorChunk(id:string) {
  if(id.includes('/node_modules/planck/'))return 'planck'
  if(id.includes('/node_modules/@dimforge/'))return 'rapier'
  if(/\/node_modules\/(recharts|d3-[^/]+|victory-vendor|@reduxjs|react-redux|immer|reselect|es-toolkit|decimal\.js-light|eventemitter3)\//.test(id))return 'charts'
  if(id.includes('/node_modules/zod/'))return 'zod'
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Tailwind is handled by its Vite plugin; do not inherit a parent workspace PostCSS config.
  css: {postcss: {plugins: []}},
  // Module workers can share code-split chunks, so the spatial worker only loads Rapier on demand.
  worker: {
    format: 'es',
    rollupOptions: {output: {manualChunks: vendorChunk}},
  },
  build: {
    // Rapier's inlined WebAssembly is intentionally large and loaded only for the 3D workbench.
    chunkSizeWarningLimit: 4500,
    rollupOptions: {
      output: {manualChunks: vendorChunk},
    },
  },
})
