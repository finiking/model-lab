import { defineConfig, type Plugin } from 'vite';

function inlineSingleFilePlugin(): Plugin {
  return {
    name: 'inline-single-file',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const htmlAsset = Object.values(bundle).find(
        (item): item is { type: 'asset'; fileName: string; source: string | Uint8Array } =>
          item.type === 'asset' && item.fileName.endsWith('.html')
      );
      if (!htmlAsset) return;

      let html =
        typeof htmlAsset.source === 'string'
          ? htmlAsset.source
          : new TextDecoder().decode(htmlAsset.source);

      const toDelete: string[] = [];

      for (const [fileName, output] of Object.entries(bundle)) {
        if (output.type === 'asset' && fileName.endsWith('.css')) {
          const css =
            typeof output.source === 'string'
              ? output.source
              : new TextDecoder().decode(output.source);
          const linkRe = new RegExp(
            `<link[^>]+href=["'][^"']*${fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][^>]*>`,
            'i'
          );
          if (linkRe.test(html)) {
            html = html.replace(linkRe, () => `<style>${css}</style>`);
          } else {
            html = html.replace('</head>', () => `<style>${css}</style></head>`);
          }
          toDelete.push(fileName);
        } else if (output.type === 'chunk' && output.isEntry) {
          const scriptRe = new RegExp(
            `<script[^>]+src=["'][^"']*${fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][^>]*></script>`,
            'i'
          );
          const safeCode = output.code.replace(/<\/script>/gi, '<\\/script>');
          if (scriptRe.test(html)) {
            html = html.replace(
              scriptRe,
              () => `<script type="module">${safeCode}</script>`
            );
          } else {
            html = html.replace(
              '</body>',
              () => `<script type="module">${safeCode}</script></body>`
            );
          }
          toDelete.push(fileName);
        }
      }

      for (const name of toDelete) {
        delete bundle[name];
      }
      htmlAsset.source = html;
    },
  };
}

export default defineConfig(() => {
  const isSingleFile = process.env.SINGLEFILE === '1';
  return {
    base: './',
    plugins: isSingleFile ? [inlineSingleFilePlugin()] : [],
    build: {
      target: 'es2022',
      assetsInlineLimit: 100000000,
      cssCodeSplit: !isSingleFile,
      rollupOptions: isSingleFile
        ? {
            output: {
              inlineDynamicImports: true,
            },
          }
        : undefined,
    },
  };
});
