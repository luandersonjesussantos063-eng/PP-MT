import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const html=read('../lucas/index.html');
const loadBank=()=>{const ctx={window:{}};vm.runInNewContext(read('../lucas/banco.js'),ctx);return ctx.window;};
const W=loadBank(),Q=W.LRV_Q,AS=W.LRV_ASSUNTOS,PLANO=W.LRV_PLANO;
const assuntoMap={};for(const [k,v] of Object.entries(AS))for(const t of v.ts){const key=v.m+'|'+t;if(!assuntoMap[key])assuntoMap[key]=k;}

test('módulo Lucas: banco com 4 alternativas distintas, ids únicos e explicação',()=>{
 const ids=new Set();
 assert.ok(Q.length>=300);
 for(const q of Q){
  assert.ok(['P','L','E'].includes(q.m),q.id);
  assert.equal(q.a.length,4,q.id);assert.equal(new Set(q.a).size,4,q.id);
  assert.ok(q.q&&q.e&&q.b&&q.t,q.id);
  assert.ok(!ids.has(q.id),'duplicada '+q.id);ids.add(q.id);
  if(q.x)assert.ok(Array.isArray(W.LRV_TEXTOS[q.x]),'texto ausente '+q.id);
  assert.doesNotMatch(q.e,/(primeira|segunda|terceira|quarta|última) alternativa|alternativa [A-D]\b/i,'explicação cita posição: '+q.id);
 }
});

test('módulo Lucas: tamanho da alternativa correta não denuncia a resposta',()=>{
 const rank=[0,0,0,0];
 for(const q of Q){const order=q.a.map((x,i)=>[x.length,i]).sort((a,b)=>b[0]-a[0]);rank[order.findIndex(o=>o[1]===0)]++;}
 const share=rank.map(n=>n/Q.length);
 assert.ok(share[0]<=0.3,'correta é a mais longa em '+Math.round(share[0]*100)+'%');
 assert.ok(Math.max(...share)<=0.4,'distribuição por tamanho concentrada: '+rank.join('/'));
});

test('módulo Lucas: toda questão tem assunto com resumo e todo dia do plano tem questões',()=>{
 for(const q of Q)assert.ok(assuntoMap[q.m+'|'+q.t],'sem assunto '+q.id+' ('+q.t+')');
 for(const v of Object.values(AS))assert.ok(v.r.length>=2&&v.nome,'resumo vazio');
 assert.equal(PLANO.length,58);assert.equal(PLANO[0].d,'2026-12-19');assert.equal(PLANO.at(-1).d,'2027-02-14');
 for(const d of PLANO){
  for(const k of d.a)assert.ok(k.startsWith('*')||AS[k],'assunto inexistente no plano: '+k);
  const ks=d.a.flatMap(k=>k==='*E'?Object.keys(AS).filter(x=>AS[x].m==='E'):k.startsWith('*')?[]:[k]);
  if(d.f==='teoria')assert.ok(Q.filter(q=>ks.includes(assuntoMap[q.m+'|'+q.t])).length>=8,'poucas questões em '+d.d);
 }
 for(const m of ['P','L','E'])assert.ok(Q.filter(q=>q.m===m).length>=({P:10,L:10,E:20})[m],'simulado precisa de '+m);
});

test('módulo Lucas: script válido, publicado no deploy e acessível pela escolha de perfil',()=>{
 const script=html.split('<script>').at(-1).split('</script>')[0];
 assert.doesNotThrow(()=>new vm.Script(script));
 assert.match(html,/<script src="\.\/banco\.js"><\/script>/);
 assert.match(read('../.github/workflows/deploy.yml'),/cp -R lucas dist\//);
 const picker=read('../missao/index.html');
 assert.match(picker,/href="\.\.\/lucas\/" target="_top"/);
 assert.equal((picker.match(/data-profile="/g)||[]).length,2,'perfis PMMG e PCMG preservados');
});

test('módulo Lucas: provas reais com gabarito completo e assuntos válidos, sem enunciado copiado',()=>{
 const R=W.LRV_REAIS;
 assert.ok(Array.isArray(R)&&R.length>=3);
 const ids=new Set();
 for(const r of R){
  assert.ok(!ids.has(r.id));ids.add(r.id);
  assert.match(r.gab,/^[ABCD]+$/,r.id);
  assert.equal(r.gab.length,r.q.length,'gabarito incompleto '+r.id);
  assert.match(r.pdf,/^https:\/\//);assert.match(r.gabUrl,/^https:\/\//);
  for(const [as,tp] of r.q){
   assert.ok(as===null||AS[as],'assunto inexistente '+as);
   assert.ok(tp.length<=60,'rótulo longo demais (não copiar enunciado): '+tp);
  }
  assert.ok(r.q.filter(x=>x[0]).length>=10,'prova sem questões do edital '+r.id);
 }
 assert.equal(R.find(r=>r.id==='r2022').gab,'DCCADBDBABACBCDCBDACCBCACDADDABDBBADACBC');
 assert.match(html,/id="v-real"/);
});

test('módulo Lucas: blocos das provas reais começam na questão 1 e em ordem',()=>{
 for(const r of W.LRV_REAIS){assert.equal(r.blocos[0][0],1);for(let i=1;i<r.blocos.length;i++)assert.ok(r.blocos[i][0]>r.blocos[i-1][0]&&r.blocos[i][0]<=r.q.length)}
});

test('módulo Lucas: aba Evolução e registro diário',()=>{
 assert.match(html,/data-v="evo"/);assert.match(html,/id="v-evo"/);
 assert.match(html,/S\.log\[TODAY\]/,'grade registra o dia');
 assert.match(html,/Meta de hoje cumprida/);
});
