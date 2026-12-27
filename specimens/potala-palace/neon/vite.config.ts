import { defineConfig, type Plugin } from 'vite';

function inlineSingleFilePlugin(): Plugin {
  return {
    name: 'inline-singlefile',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const htmlKey = Object.keys(bundle).find((k) => k.endsWith('.html'));
      if (!htmlKey) return;
      const htmlAsset = bundle[htmlKey];
      if (htmlAsset.type !== 'asset' || typeof htmlAsset.source !== 'string') return;

      let html = htmlAsset.source;

      for (const [fileName, item] of Object.entries(bundle)) {
        if (item.type === 'asset' && fileName.endsWith('.css')) {
          const cssText = typeof item.source === 'string' ? item.source : new TextDecoder().decode(item.source);
          const escapedFile = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const linkRe = new RegExp(`<link[^>]+href=["'][^"']*${escapedFile}["'][^>]*>`, 'gi');
          html = html.replace(linkRe, () => `<style>\n${cssText}\n</style>`);
          delete bundle[fileName];
        } else if (item.type === 'chunk' && fileName.endsWith('.js')) {
          const escapedFile = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const scriptRe = new RegExp(`<script[^>]+src=["'][^"']*${escapedFile}["'][^>]*>\\s*</script>`, 'gi');
          // Escape closing script tags safely in JS source
          const safeCode = item.code.replace(/<\/script>/gi, '<\\/script>');
          html = html.replace(scriptRe, () => `<script type="module">\n${safeCode}\n</script>`);
          delete bundle[fileName];
        }
      }

      // Remove any leftover modulepreload links for inlined chunks
      html = html.replace(/<link[^>]+rel=["']modulepreload["'][^>]*>\s*/gi, '');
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
    assetsInlineLimit: 100000000,
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        manualChunks: undefined,
      },
    },
  },
});
