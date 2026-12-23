import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

test('voz: coach carrega sem voz no ambiente e expõe a API',()=>{
 const src=fs.readFileSync(new URL('../voz/coach.js',import.meta.url),'utf8');
 const store={};
 const ctx={window:{},document:{addEventListener(){},getElementById:()=>null,head:{appendChild(){}}},localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v}};
 ctx.window.document=ctx.document;vm.createContext(ctx);vm.runInContext(src.replace('(function(){','(function(){var window=this.window||globalThis.window;'),ctx);
 const C=ctx.window.NBCoach;
 assert.ok(C&&typeof C.question==='function'&&typeof C.correction==='function');
 assert.equal(C.config().zoeira,true);
});

test('voz: os três apps carregam a coruja e o deploy publica a pasta',()=>{
 const lucas=fs.readFileSync(new URL('../lucas/index.html',import.meta.url),'utf8');
 const missao=fs.readFileSync(new URL('../missao/index.html',import.meta.url),'utf8');
 const app=fs.readFileSync(new URL('../missao/app.js',import.meta.url),'utf8');
 const deploy=fs.readFileSync(new URL('../.github/workflows/deploy.yml',import.meta.url),'utf8');
 assert.match(lucas,/\.\.\/voz\/coach\.js/);assert.match(lucas,/perfil:"adm"/);
 assert.match(missao,/\.\.\/voz\/coach\.js/);
 assert.match(app,/info\.contest==='PCMG'\?'pcmg':'pmmg'/);
 assert.match(deploy,/cp -R voz dist\//);
 const src=fs.readFileSync(new URL('../voz/coach.js',import.meta.url),'utf8');
 for(const n of ['Sargento Coruja','Delegado Coruja','Secretário Coruja'])assert.ok(src.includes(n));
});

test('voz: ordem fixa das alternativas no Lucas é equilibrada e o manifesto cobre todas as questões',async()=>{
 const {execFileSync}=await import('node:child_process');
 execFileSync('node',['tools/vozes/manifest.mjs','/tmp/lista-teste.json']);
 const l=JSON.parse(fs.readFileSync('/tmp/lista-teste.json','utf8'));
 const ctx={};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(fs.readFileSync(new URL('../lucas/banco.js',import.meta.url),'utf8'),ctx);
 const pos=[0,0,0,0];for(const q of ctx.LRV_Q){const o=ctx.LRV_ORDEM(q.id);assert.deepEqual([...o].sort(),[0,1,2,3]);pos[o.indexOf(0)]++}
 for(const n of pos)assert.ok(n/ctx.LRV_Q.length>0.2&&n/ctx.LRV_Q.length<0.3,'letra certa bem distribuída');
 assert.equal(l.filter(x=>x.key.startsWith('lucas/q/')).length,ctx.LRV_Q.length);
 assert.equal(l.filter(x=>x.key.startsWith('lucas/c/')).length,ctx.LRV_Q.length);
 assert.ok(l.every(x=>/\.m4a$/.test(x.f)&&x.texto.length>3));
 assert.ok(!l.some(x=>/^(pmmg|pcmg)\//.test(x.key)),'provas transcritas não são gravadas');
});
