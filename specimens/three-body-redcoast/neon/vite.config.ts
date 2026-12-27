import { defineConfig, type Plugin } from 'vite';

/**
 * Zero-dependency offline single-file HTML inliner for dist-wall/index.html.
 * Guarantees 0 external requests when opened via file:// or HTTP.
 */
function inlineSingleFilePlugin(): Plugin {
  return {
    name: 'inline-singlefile',
    enforce: 'post',
    generateBundle(_options, bundle) {
      let htmlKey: string | null = null;
      for (const [key, item] of Object.entries(bundle)) {
        if (key.endsWith('.html') && item.type === 'asset') {
          htmlKey = key;
          break;
        }
      }
      if (!htmlKey) return;
      const htmlAsset = bundle[htmlKey];
      if (htmlAsset.type !== 'asset') return;

      let html = typeof htmlAsset.source === 'string'
        ? htmlAsset.source
        : new TextDecoder().decode(htmlAsset.source);

      const toDelete: string[] = [];

      for (const [key, item] of Object.entries(bundle)) {
        if (item.type === 'asset' && key.endsWith('.css')) {
          const css = typeof item.source === 'string'
            ? item.source
            : new TextDecoder().decode(item.source);
          const safeCss = css.replace(/<\/style/gi, '<\\/style');
          const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const re = new RegExp(`<link[^>]+href=["'][^"']*${escaped}["'][^>]*>`, 'i');
          if (re.test(html)) {
            html = html.replace(re, () => `<style>\n${safeCss}\n</style>`);
          } else {
            html = html.replace('</head>', () => `<style>\n${safeCss}\n</style>\n</head>`);
          }
          toDelete.push(key);
        } else if (item.type === 'chunk' && item.isEntry) {
          const safeJs = item.code.replace(/<\/script/gi, '<\\/script');
          const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const re = new RegExp(`<script[^>]+src=["'][^"']*${escaped}["'][^>]*><\\/script>`, 'i');
          if (re.test(html)) {
            html = html.replace(re, () => `<script type="module">\n${safeJs}\n</script>`);
          } else {
            html = html.replace('</body>', () => `<script type="module">\n${safeJs}\n</script>\n</body>`);
          }
          toDelete.push(key);
        }
      }

      // Remove any modulepreload links referencing inlined chunks
      html = html.replace(/<link[^>]+rel=["']modulepreload["'][^>]*>\s*/gi, '');

      for (const key of toDelete) {
        delete bundle[key];
      }
      htmlAsset.source = html;
    },
  };
}

const isSingleFile = process.env.SINGLEFILE === '1';

export default defineConfig({
  base: './',
  plugins: isSingleFile ? [inlineSingleFilePlugin()] : [],
  build: {
    target: 'es2022',
    minify: 'esbuild',
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
    rollupOptions: {
      output: {
        inlineDynamicImports: isSingleFile,
        manualChunks: undefined,
      },
    },
  },
});
