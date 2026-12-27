const path=require('node:path'), fs=require('node:fs');
const esbuild=require('esbuild');
(async()=>{for(const id of ['planet']){
 const output=await esbuild.build({entryPoints:[path.join(__dirname,'src',id+'.jsx')],bundle:true,write:false,platform:'browser',format:'iife',minify:true,legalComments:'none',target:'es2022',define:{'process.env.NODE_ENV':'"production"'}});
 const shell=fs.readFileSync(path.join(__dirname,'src',id+'.html'),'utf8');
 const js=output.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
 fs.writeFileSync(path.join(__dirname,id+'.html'),shell.replace('<!--APP-->',()=>'<script>'+js+'</script>'));
}})().catch(e=>{console.error(e);process.exitCode=1});
