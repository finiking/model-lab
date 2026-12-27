import { defineConfig, type Plugin } from 'vite';

function inlineSingleFilePlugin(): Plugin {
  return {
    name: 'inline-single-file-wall',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const htmlKey = Object.keys(bundle).find((k) => k.endsWith('.html'));
      if (!htmlKey) return;
      const htmlAsset = bundle[htmlKey];
      if (htmlAsset.type !== 'asset' || typeof htmlAsset.source !== 'string') return;

      let html = htmlAsset.source;
      const toRemove: string[] = [];

      for (const [fileName, item] of Object.entries(bundle)) {
        if (fileName === htmlKey) continue;
        if (item.type === 'asset' && fileName.endsWith('.css')) {
          const cssText = typeof item.source === 'string' ? item.source : new TextDecoder().decode(item.source);
          const escapedName = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const linkRe = new RegExp(`<link[^>]+href=["'][^"']*${escapedName}["'][^>]*>`, 'g');
          if (linkRe.test(html)) {
            html = html.replace(linkRe, `<style>${cssText}</style>`);
          } else {
            html = html.replace('</head>', `<style>${cssText}</style></head>`);
          }
          toRemove.push(fileName);
        } else if (item.type === 'chunk' && fileName.endsWith('.js')) {
          const escapedName = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const scriptRe = new RegExp(`<script[^>]+src=["'][^"']*${escapedName}["'][^>]*></script>`, 'g');
          const safeCode = item.code.replace(/<\/script>/gi, '<\\/script>');
          const replacement = `<script type="module">${safeCode}</script>`;
          if (scriptRe.test(html)) {
            html = html.replace(scriptRe, () => replacement);
          } else {
            html = html.replace('</body>', () => `${replacement}</body>`);
          }
          toRemove.push(fileName);
        }
      }

      htmlAsset.source = html;
      for (const k of toRemove) {
        delete bundle[k];
      }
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
        output: {
          manualChunks: undefined,
          inlineDynamicImports: isWall,
        },
      },
    },
  };
});
