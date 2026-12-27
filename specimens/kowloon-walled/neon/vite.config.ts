import { defineConfig, type Plugin } from 'vite';

/**
 * Zero-dependency offline single-file HTML plugin.
 * Inlines every emitted JS module and CSS asset directly into index.html
 * and removes external asset files so dist-wall/index.html is 100% self-contained.
 */
function inlineSingleFilePlugin(): Plugin {
  return {
    name: 'inline-single-file',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const htmlKey = Object.keys(bundle).find((k) => k.endsWith('.html'));
      if (!htmlKey) return;
      const htmlAsset = bundle[htmlKey];
      if (htmlAsset.type !== 'asset' || typeof htmlAsset.source !== 'string') return;

      let html = htmlAsset.source;
      const keysToDelete: string[] = [];

      for (const [fileName, item] of Object.entries(bundle)) {
        if (fileName === htmlKey) continue;
        if (item.type === 'chunk' && fileName.endsWith('.js')) {
          const escaped = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const scriptRegex = new RegExp(
            `<script[^>]*src=["'](?:\\.\\/|\\/)?${escaped}["'][^>]*>\\s*<\\/script>`,
            'i'
          );
          if (scriptRegex.test(html)) {
            // Avoid `$&` replacement hazards by using a function replacer
            const safeCode = item.code.replace(/<\/script>/gi, '<\\/script>');
            html = html.replace(scriptRegex, () => `<script type="module">\n${safeCode}\n</script>`);
            keysToDelete.push(fileName);
          }
        } else if (item.type === 'asset' && fileName.endsWith('.css')) {
          const escaped = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const linkRegex = new RegExp(
            `<link[^>]*href=["'](?:\\.\\/|\\/)?${escaped}["'][^>]*>`,
            'i'
          );
          if (linkRegex.test(html)) {
            const cssText = typeof item.source === 'string' ? item.source : new TextDecoder().decode(item.source);
            html = html.replace(linkRegex, () => `<style>\n${cssText}\n</style>`);
            keysToDelete.push(fileName);
          }
        }
      }

      // Clean up any leftover modulepreload tags referencing deleted chunks
      html = html.replace(/<link[^>]*rel=["']modulepreload["'][^>]*>\s*/gi, '');

      htmlAsset.source = html;
      for (const k of keysToDelete) {
        delete bundle[k];
      }
    },
  };
}

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    outDir: 'dist-wall',
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        manualChunks: undefined,
      },
    },
  },
  plugins: [inlineSingleFilePlugin()],
});
