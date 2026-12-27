import { defineConfig, type Plugin } from 'vite';

function inlineSingleFilePlugin(): Plugin {
  return {
    name: 'inline-singlefile',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const htmlKey = Object.keys(bundle).find((k) => k.endsWith('.html'));
      if (!htmlKey) return;
      const htmlAsset = bundle[htmlKey];
      if (htmlAsset.type !== 'asset' || typeof htmlAsset.source !== 'string') return;

      let html = htmlAsset.source;

      for (const [fileName, output] of Object.entries(bundle)) {
        if (fileName === htmlKey) continue;

        if (output.type === 'asset' && fileName.endsWith('.css')) {
          const cssText = typeof output.source === 'string'
            ? output.source
            : Buffer.from(output.source).toString('utf-8');
          const escapedFile = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const linkRe = new RegExp(`<link[^>]*href=["']\\.?/?${escapedFile}["'][^>]*>`, 'g');
          html = html.replace(linkRe, () => `<style>\n${cssText}\n</style>`);
          delete bundle[fileName];
        } else if (output.type === 'chunk' && fileName.endsWith('.js')) {
          const safeCode = output.code.replace(/<\/script>/gi, '<\\/script>');
          const escapedFile = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const scriptRe = new RegExp(`<script[^>]*src=["']\\.?/?${escapedFile}["'][^>]*>\\s*</script>`, 'g');
          html = html.replace(scriptRe, () => `<script type="module">\n${safeCode}\n</script>`);
          delete bundle[fileName];
        }
      }

      // Remove any modulepreload links left over
      html = html.replace(/<link[^>]*rel=["']modulepreload["'][^>]*>/g, '');
      htmlAsset.source = html;
    },
  };
}

export default defineConfig(() => {
  const isWall = process.env.WALL_SINGLEFILE === '1';
  return {
    base: './',
    plugins: isWall ? [inlineSingleFilePlugin()] : [],
    build: {
      target: 'es2022',
      assetsInlineLimit: 100000000,
      cssCodeSplit: false,
      minify: 'esbuild',
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
        },
      },
    },
  };
});
