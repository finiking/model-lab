import { defineConfig, type Plugin } from 'vite';

function inlineSingleFilePlugin(): Plugin {
  return {
    name: 'inline-single-file',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const htmlEntry = Object.values(bundle).find(
        (item) => item.type === 'asset' && item.fileName.endsWith('.html')
      );
      if (!htmlEntry || htmlEntry.type !== 'asset') return;

      let html = typeof htmlEntry.source === 'string'
        ? htmlEntry.source
        : new TextDecoder().decode(htmlEntry.source);

      const toDelete: string[] = [];

      for (const [fileName, item] of Object.entries(bundle)) {
        if (item.type === 'asset' && fileName.endsWith('.css')) {
          const css = typeof item.source === 'string'
            ? item.source
            : new TextDecoder().decode(item.source);
          const escaped = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const linkRe = new RegExp(`<link[^>]*href=["']\\.?/?${escaped}["'][^>]*>`, 'i');
          if (linkRe.test(html)) {
            html = html.replace(linkRe, () => `<style>${css}</style>`);
          } else {
            html = html.replace('</head>', () => `<style>${css}</style></head>`);
          }
          toDelete.push(fileName);
        }
      }

      for (const [fileName, item] of Object.entries(bundle)) {
        if (item.type === 'chunk' && item.isEntry) {
          const escaped = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const scriptRe = new RegExp(
            `<script[^>]*type=["']module["'][^>]*src=["']\\.?/?${escaped}["'][^>]*>\\s*</script>`,
            'i'
          );
          const safeCode = item.code.replace(/<\/script>/gi, '<\\/script>');
          if (scriptRe.test(html)) {
            html = html.replace(scriptRe, () => `<script type="module">${safeCode}</script>`);
          } else {
            html = html.replace('</body>', () => `<script type="module">${safeCode}</script></body>`);
          }
          toDelete.push(fileName);
        }
      }

      html = html.replace(/<link[^>]*rel=["']modulepreload["'][^>]*>/gi, '');

      for (const key of toDelete) {
        delete bundle[key];
      }
      htmlEntry.source = html;
    },
  };
}

export default defineConfig(() => {
  const isWall = process.env.BUILD_WALL === '1';
  return {
    base: './',
    plugins: isWall ? [inlineSingleFilePlugin()] : [],
    build: {
      outDir: isWall ? 'dist-wall' : 'dist',
      emptyOutDir: true,
      target: 'es2022',
      assetsInlineLimit: 100000000,
      cssCodeSplit: false,
      rollupOptions: {
        output: isWall
          ? {
              inlineDynamicImports: true,
              manualChunks: undefined,
            }
          : {},
      },
    },
  };
});
