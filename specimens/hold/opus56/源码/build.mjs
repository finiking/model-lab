import fs from 'fs'; const r=f=>fs.readFileSync(new URL('src/'+f,import.meta.url),'utf8');
const js='(()=>{"use strict";\n'+['land.js','engine.js','shapes.js','audio.js','film.js'].map(r).join('\n')+'\n})();';
fs.writeFileSync(new URL('按住.html',import.meta.url),r('page.html').replace('/*__JS__*/',()=>js)); console.log('ok',js.length);
