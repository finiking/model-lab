import fs from 'fs'; const r=f=>fs.readFileSync(new URL('src/'+f,import.meta.url),'utf8');
const js='(()=>{"use strict";\n'+['text.js','geo.js','gl.js','models.js','shaders.js','world.js','audio.js','game.js'].map(r).join('\n')+'\n})();';
fs.writeFileSync(new URL('画龙.html',import.meta.url),r('page.html').replace('/*__JS__*/',()=>js)); console.log('ok',js.length);
