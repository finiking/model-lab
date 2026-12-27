import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: { outDir: 'dist-wall', target: 'es2022', modulePreload: false, reportCompressedSize: true }
})
