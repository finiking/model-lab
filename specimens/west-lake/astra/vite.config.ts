import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: {
    outDir: 'dist-wall',
    modulePreload: false,
    target: 'es2022',
    reportCompressedSize: false,
  },
  esbuild: { legalComments: 'none' },
})
