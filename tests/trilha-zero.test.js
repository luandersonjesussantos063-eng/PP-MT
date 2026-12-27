import test from 'node:test';import assert from 'node:assert';import fs from 'node:fs';import vm from 'node:vm';
const ctx={window:{}};vm.createContext(ctx);
for(const f of ['missao/teoria.js','missao/ineditas.js','missao/banco-transcrito.js','missao/pcmg-bank.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);
const T=ctx.window.MF_TEORIA,M=new Map(T.modulos.map(m=>[m.id,m]));
const bank=[...ctx.window.EXAM_BANK.questions,...ctx.window.PCMG_BANK.questions,...ctx.window.MF_INEDITAS.questions];
test('trilhas PMMG e PCMG apontam só para módulos existentes, sem repetição',()=>{
 for(const c of ['pmmg','pcmg']){const ids=T.trilhas[c];assert.ok(ids.length>=20,c);assert.equal(new Set(ids).size,ids.length);for(const id of ids)assert.ok(M.has(id),id);}
 assert.equal(T.trilhas.pmmg[0],'pm-port-1');
});
test('cada módulo tem resumo, regra de ouro, pegadinhas e regex válida',()=>{
 for(const m of T.modulos){assert.ok(m.resumo.length>300,m.id);assert.ok(m.lei,m.id);assert.ok(m.pegadinhas.length>=2,m.id);assert.ok(m.match.subjects.length,m.id);new RegExp(m.match.re,'i');assert.ok(!/\u00ad/.test(JSON.stringify(m)),m.id);}
});
test('questões fáceis: 3 por módulo, gabarito válido, comentário e alternativas únicas',()=>{
 const ids=new Set();
 for(const q of T.faceis){
  assert.ok(!ids.has(q.id));ids.add(q.id);assert.ok(M.has(q.module));
  const n=q.exam==='pcmg-ineditas'?5:4,keys=Object.keys(q.options);
  assert.equal(keys.length,n,q.id);assert.ok(keys.includes(q.key));assert.equal(new Set(Object.values(q.options)).size,n,q.id);
  assert.ok(q.comment.length>20);assert.equal(q.original,true);
 }
 for(const m of T.modulos)assert.equal(T.faceis.filter(q=>q.module===m.id).length,3,m.id);
});
test('nenhuma letra concentra mais de 40% dos gabaritos fáceis',()=>{
 const c={};for(const q of T.faceis)c[q.key]=(c[q.key]||0)+1;
 for(const [k,v] of Object.entries(c))assert.ok(v/T.faceis.length<.4,k+' '+v);
});
test('todo módulo encontra questões de prova ou inéditas do seu assunto',()=>{
 for(const c of ['pmmg','pcmg'])for(const id of T.trilhas[c]){
  const m=M.get(id),re=new RegExp(m.match.re,'i');
  const n=bank.filter(q=>q.exam.startsWith(c)&&!q.annulled&&m.match.subjects.includes(q.subject)&&re.test((q.text||'')+' '+(q.topic||''))).length;
  const geral=bank.filter(q=>q.exam.startsWith(c)&&!q.annulled&&!q.module&&m.match.subjects.includes(q.subject)).length;
  assert.ok(n+geral>=10,c+' '+id+' só '+n+'/'+geral);
 }
});
test('app carrega teoria.js e guarda o resultado do módulo',()=>{
 const html=fs.readFileSync('missao/index.html','utf8'),app=fs.readFileSync('missao/app.js','utf8'),sw=fs.readFileSync('sw.js','utf8');
 assert.match(html,/teoria\.js\?v=/);assert.match(html,/id="zero-path"/);assert.match(sw,/missao\/teoria\.js/);
 assert.match(app,/PASS=70/);assert.match(app,/state\.trilha/);
});
test('simulado no formato oficial: PMMG 50 e PCMG 70 com base na última prova',()=>{
 const app=fs.readFileSync('missao/app.js','utf8'),html=fs.readFileSync('missao/index.html','utf8');
 assert.match(app,/pmmg:\{base:'pmmg2024'/);assert.match(app,/pcmg:\{base:'pcmg2025'/);
 assert.match(html,/data-quick="sim-pmmg"/);assert.match(html,/id="submit-early"/);
 const n=c=>ctx.window[c==='pmmg'?'EXAM_BANK':'PCMG_BANK'].questions.filter(q=>q.exam===(c==='pmmg'?'pmmg2024':'pcmg2025')).length;
 assert.equal(n('pmmg'),50);assert.equal(n('pcmg'),70);
});
