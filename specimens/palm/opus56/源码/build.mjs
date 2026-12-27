import fs from 'fs'; const r=f=>fs.readFileSync(new URL('src/'+f,import.meta.url),'utf8');
const A=fs.existsSync(new URL('src/audio.js',import.meta.url))?'audio.js':'audio_stub.js';
const js='(()=>{"use strict";\n'+['geo.js','models.js','shaders.js','engine.js',A,'film.js'].map(r).join('\n')+'\n})();';
fs.writeFileSync(new URL('掌心.html',import.meta.url),r('page.html').replace('/*__JS__*/',()=>js)); console.log('ok',A,js.length);
