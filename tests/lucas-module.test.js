import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html=fs.readFileSync(new URL('../lucas/index.html',import.meta.url),'utf8');
const script=html.split('<script>').at(-1).split('</script>')[0];
const bank=()=>vm.runInNewContext('['+script.match(/const Q=\[([\s\S]*?)\n\];/)[1]+']');

test('módulo Lucas: banco de questões inéditas com 4 alternativas distintas e ids únicos',()=>{
 const Q=bank(),ids=new Set();
 assert.ok(Q.length>=140);
 for(const q of Q){
  assert.ok(['P','L','E'].includes(q.m),q.id);
  assert.equal(q.a.length,4,q.id);assert.equal(new Set(q.a).size,4,q.id);
  assert.ok(q.q&&q.e&&q.b&&q.t,q.id);
  assert.ok(!ids.has(q.id),'duplicada '+q.id);ids.add(q.id);
 }
 for(const m of ['P','L','E'])assert.ok(Q.filter(q=>q.m===m).length>=({P:10,L:10,E:20})[m],'simulado precisa de '+m);
});

test('módulo Lucas: script válido, publicado no deploy e acessível pela escolha de perfil',()=>{
 assert.doesNotThrow(()=>new vm.Script(script));
 assert.match(fs.readFileSync(new URL('../.github/workflows/deploy.yml',import.meta.url),'utf8'),/cp -R [^\n]*\blucas\b[^\n]*dist\//);
 const picker=fs.readFileSync(new URL('../missao/index.html',import.meta.url),'utf8');
 assert.match(picker,/href="\.\.\/lucas\/"/);
 assert.equal((picker.match(/data-profile="/g)||[]).length,2,'perfis PMMG e PCMG preservados');
});
