import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {build} from 'esbuild';
import {JSDOM,VirtualConsole} from 'jsdom';
import {PMMG_EXAMS,PMMG_QUESTIONS,PMMG_SUBJECTS} from '../pmmg-bank.js';
import {migratePMMGState} from '../pmmg-state.js';
import {validateBank} from '../core.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const legacy={attempts:[{id:'mt-old',correct:true}],favorites:['mt-old'],custom:[],sessions:[],program:{profile:{days:[1,3,5],minutes:35,schedule:'weekly'},xp:900,answerSound:false}};
test('migração arquiva integralmente o estado PP-MT, preserva rotina e não mistura estatísticas',()=>{
 const before=JSON.stringify(legacy),state=migratePMMGState(legacy);
 assert.equal(JSON.stringify(legacy),before);
 assert.deepEqual(state.legacyPPMT,legacy);
 assert.deepEqual(state.program.profile,legacy.program.profile);
 assert.equal(state.program.answerSound,false);
 assert.deepEqual(state.attempts,[]);assert.deepEqual(state.favorites,[]);
 assert.equal(state.program.xp,undefined);
 assert.equal(migratePMMGState(state),state);
});
test('banco PMMG preserva acervo principal e acrescenta recortes com imagens e quatro alternativas',()=>{
 validateBank(PMMG_QUESTIONS);
 assert.equal(PMMG_QUESTIONS.length,205);assert.equal(PMMG_EXAMS.length,6);
 assert.equal(PMMG_SUBJECTS.length,11);
 assert.equal(PMMG_EXAMS.reduce((n,e)=>n+e.total,0),260);
 assert.equal(PMMG_EXAMS.reduce((n,e)=>n+e.annulled.length,0),9);
 assert.equal(new Set(PMMG_QUESTIONS.map(q=>q.id)).size,205);
 for(const q of PMMG_QUESTIONS){
  const exam=PMMG_EXAMS.find(e=>e.id===q.source.examId);
  assert.ok(exam&&!exam.annulled.includes(Number(q.source.number)));
  assert.equal(q.options.length,4);
  for(const image of [...q.facsimile,...q.contextImages])assert.ok(existsSync(new URL('../'+image,import.meta.url)),image);
 }
});
test('recortes de 2015 e 2017 incluem só Português e RLM e preservam gabaritos publicados',()=>{
 const manifest=JSON.parse(read('docs/pmmg-complementary-sources.json'));
 const data={};new Function('window',read('missao/banco-transcrito.js'))(data);
 const additions=PMMG_QUESTIONS.filter(q=>q.complementary);
 assert.equal(additions.length,34);assert.equal(PMMG_QUESTIONS.filter(q=>!q.complementary).length,171);
 assert.equal(data.EXAM_BANK.questions.length,214);
 for(const entry of manifest){
  const raw=data.EXAM_BANK.questions.filter(q=>q.exam===entry.id),exam=PMMG_EXAMS.find(e=>e.id===entry.id);
  assert.equal(raw.length,entry.id==='pmmg2015'?20:14);assert.deepEqual(raw.map(q=>q.number),entry.selected);
  assert.equal(exam.complementary,true);assert.equal(exam.total,40);assert.equal(exam.answerStatus,'publicado');
  assert.ok(existsSync(new URL('../'+entry.keyImage,import.meta.url)));
  for(const q of raw){
   assert.ok(['Português','Raciocínio Lógico-Matemático'].includes(q.subject));
   assert.equal(q.key,entry.publishedAnswers[q.number]);assert.equal(q.annulled,false);
   const canonical=PMMG_QUESTIONS.find(row=>row.id===q.id);assert.equal(canonical.answer,'ABCD'.indexOf(q.key));const nz=a=>a.map(x=>String(x).replace(/([a-zà-ú])- ([a-zà-ú])/g,'$1$2').replace(/\s+/g,' ').trim());assert.deepEqual(nz(canonical.options),nz(Object.values(q.options)));
   assert.match(canonical.source.answerStatus,/publicado/);assert.ok(canonical.facsimile.length);
  }
 }
 assert.equal(data.EXAM_BANK.questions.find(q=>q.id==='pmmg2015-4').text.includes('−3x²/4 + 90x − 1500'),true);
 assert.equal(data.EXAM_BANK.questions.find(q=>q.id==='pmmg2015-5').text.includes('(3/2)^(t+k)'),true);
});
const names=[...read('auth.js').matchAll(/export (?:async )?function (\w+)/g)].map(m=>m[1]);
const auth=names.map(n=>`export async function ${n}(...args){${['getCurrentUser','verifiedUser','signIn'].includes(n)?"return {id:'test-account',email:'aluno@example.com'}":n==='loadUserState'?'return window.__seed':n==='saveUserState'?'window.__saved=args[1];return null':n==='loadMembership'?"return {active:true,premium:true}":'return null'}}`).join('\n');
const bundle=await build({stdin:{contents:read('app.js')+'\nwindow.__pmmgTest={bank,beginLearning,navigate,renderData};',resolveDir:process.cwd()},bundle:true,write:false,format:'iife',define:{'import.meta.url':JSON.stringify('https://ppmt.novabytesolucoes.com.br/app.js')},plugins:[{name:'external-services-only',setup(b){
 b.onLoad({filter:/\/auth\.js$/},()=>({contents:auth,loader:'js'}));
 b.onLoad({filter:/\/account-services\.js$/},()=>({contents:`export const loginWithGoogle=async()=>{},takeGoogleReturn=()=>false,takeGoogleAuthError=()=>null,myPremiumOffers=async()=>[],studyQuota=async()=>({allowed:true,premium:true,daily_remaining:999});`,loader:'js'}));
 b.onLoad({filter:/\/notifications\.js$/},()=>({contents:`export function createNotificationCenter(){return {paintBell(){},start(){},stop(){},unregisterOnLogout:async()=>{},renderInbox:async()=>{}}}`,loader:'js'}));
}}]});
async function open(seed=legacy){
 const errors=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e));
 const dom=new JSDOM(read('index.html'),{url:'https://ppmt.novabytesolucoes.com.br/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});
 const w=dom.window;w.__seed=structuredClone(seed);w.localStorage.setItem('ppmt-offline-account',JSON.stringify({id:'test-account',email:'aluno@example.com'}));w.localStorage.setItem('ppmt-v2:test-account',JSON.stringify(seed));w.HTMLMediaElement.prototype.pause=()=>{};w.HTMLMediaElement.prototype.play=()=>{w.__audioPlayed=(w.__audioPlayed||0)+1;return Promise.resolve()};w.matchMedia=()=>({matches:false,addEventListener(){}});w.scrollTo=()=>{};w.confirm=()=>true;
 w.fetch=async()=>({ok:true,json:async()=>({version:'3.6.4'})});w.eval(bundle.outputFiles[0].text);
 await new Promise(r=>setTimeout(r,35));return {dom,w,errors};
}
test('app real inicia com a conta existente, migra estado e abre banco, textos e todas as ferramentas',async()=>{
 const {dom,w,errors}=await open();
 try{
  const saved=JSON.parse(w.localStorage.getItem('ppmt-v2:test-account'));assert.equal(saved.contest,'PMMG');assert.equal(saved.legacyPPMT.program.xp,900);assert.equal(w.__saved,undefined,'O modo público nunca escreve no servidor');assert.equal(w.document.querySelector('#authForm'),null);assert.equal(w.MFAccountBridge.localGuest,true);assert.equal(await w.MFAccountBridge.allow('block',100),true);assert.equal(await w.MFAccountBridge.allow('exam',50),true);
  assert.equal(w.__pmmgTest.bank().length,205);
  for(const hash of ['questoes','materias','provas','conteudos','edital','noticias','rotina','desempenho','simulados','dados','estudar']){
   w.location.hash=hash;w.__pmmgTest.navigate();
   assert.ok(w.document.querySelector('#content').textContent.length>30,hash);
  }
  w.location.hash='questoes';w.__pmmgTest.navigate();
  assert.equal(w.document.querySelectorAll('[data-option]').length,4);
  assert.ok(w.document.querySelector('.question-context img'),'Texto de apoio visível');
  w.__pmmgTest.beginLearning(20,'Língua Portuguesa');w.__pmmgTest.navigate();
  assert.ok(w.document.querySelector('#learnNext'));
  assert.deepEqual(errors.map(e=>e.message),[]);
 }finally{dom.window.close()}
});
test('nomes públicos e metadados apresentam somente a identidade PMMG',async()=>{
 const {readdirSync}=await import('node:fs');
 const files=['index.html',...readdirSync('planos',{recursive:true}).filter(f=>f.endsWith('.html')).map(f=>'planos/'+f)];
 for(const file of files){
  const dom=new JSDOM(read(file));
  try{
   dom.window.document.querySelectorAll('script,style').forEach(el=>el.remove());
   assert.doesNotMatch(dom.window.document.documentElement.textContent,/Polícia Penal|POLÍCIA PENAL|PPMT|PP-MT|SEJUDH/,file);
   for(const meta of dom.window.document.querySelectorAll('meta[name=description],meta[property="og:title"],meta[property="og:description"]'))assert.doesNotMatch(meta.content,/Polícia Penal|Mato Grosso|PPMT|PP-MT/,file);
  }finally{dom.window.close()}
 }
 const app=read('app.js'),notices=read('notifications.js');
 assert.doesNotMatch(app,/SEJUDH\/MT 2016\/2017|Ler comentários MT|Itens de MT com ressalvas/);
 assert.doesNotMatch(notices,/Polícia Penal de Mato Grosso|Libere a permissão do PP-MT/);
});
test('identidade visual herda os tons exatos do app PMMG anterior',()=>{
 const css=read('style.css');
 for(const token of ['--bg:#101337','--panel:#191d5e','--accent:#ffcb05','border-bottom:3px solid #bb2127'])assert.ok(css.includes(token),token);
 for(const file of ['style.css','planos/style.css','planos/premium.css','planos/assinar.css'])assert.doesNotMatch(read(file),/#d5b36a|#dcb975|#edc784/i,file);
});
test('tela inicial tem só um próximo passo, cinco destinos e detalhes recolhidos',async()=>{
 const {dom,w,errors}=await open();
 try{
  const doc=w.document;
  assert.equal(doc.querySelectorAll('#nav a').length,5);
  assert.deepEqual([...doc.querySelectorAll('#nav a')].map(x=>x.hash),['#inicio','#estudar','#erros','#desempenho','#mais']);
  assert.equal(doc.querySelectorAll('.focus-home .primary').length,1);
  assert.equal(doc.querySelectorAll('.command-v218,.command-metrics,.command-quick,.quick-actions').length,0);
  assert.equal(doc.querySelector('.focus-details').open,false);
  const before=JSON.parse(w.localStorage.getItem('ppmt-v2:test-account'));
  doc.querySelector('#beginLearning').click();await new Promise(r=>setTimeout(r,10));
  w.__pmmgTest.navigate();
  const state=JSON.parse(w.localStorage.getItem('ppmt-v2:test-account'));
  assert.ok(state.program.learning.ids.length<=5);
  assert.deepEqual(state.program.profile,before.program.profile);
  assert.equal(doc.querySelectorAll('#learnNext.primary').length,1);
  doc.querySelector('#learnNext').click();
  const option=doc.querySelector('[data-learning-answer]');assert.ok(option);option.click();
  await new Promise(r=>setTimeout(r,10));
  assert.ok(doc.querySelector('.feedback'));
  assert.equal(JSON.parse(w.localStorage.getItem('ppmt-v2:test-account')).attempts.length,1);
  assert.deepEqual(errors.map(e=>e.message),[]);
 }finally{dom.window.close()}
});
test('Mais mantém todas as ferramentas em grupos fechados, sem esconder a atualização',async()=>{
 const {dom,w}=await open();
 try{
  w.location.hash='mais';w.__pmmgTest.navigate();const doc=w.document;
  assert.equal(doc.querySelectorAll('.focus-menu>details').length,4);
  assert.ok([...doc.querySelectorAll('.focus-menu>details')].every(d=>!d.open));
  for(const target of ['#simulados','#provas','#dados','#rotina','#questoes','#videoaulas'])assert.ok(doc.querySelector(`.focus-menu a[href="${target}"]`),target);
  assert.ok(doc.querySelector('#checkAppUpdates'));
  const details=doc.querySelector('#answerSoundToggle').closest('details');details.open=true;
  doc.querySelector('#answerSoundToggle').click();assert.equal(details.open,true);
  w.location.hash='questoes';w.__pmmgTest.navigate();assert.equal(doc.querySelector('.question-filters').open,false);
  assert.equal(doc.querySelector('#nav [aria-current="page"]').hash,'#mais');
 }finally{dom.window.close()}
});
test('primeiro acesso começa sem formulário longo e bloco salvo pode ser retomado',async()=>{
 const {dom,w}=await open({contest:'PMMG',attempts:[],favorites:[],custom:[],sessions:[],program:{}});
 let snapshot;
 try{
  assert.ok(w.document.querySelector('#beginLearning'));
  assert.equal(w.document.querySelector('#routineForm'),null);
  w.document.querySelector('#beginLearning').click();await new Promise(r=>setTimeout(r,10));
  snapshot=JSON.parse(w.localStorage.getItem('ppmt-v2:test-account'));
  assert.ok(snapshot.program.profile);assert.ok(snapshot.program.learning.ids.length<=5);
 }finally{dom.window.close()}
 const resumed=await open(snapshot);
 try{
  assert.match(resumed.w.document.querySelector('#beginLearning').textContent,/Continuar estudo/);
  assert.deepEqual(JSON.parse(resumed.w.localStorage.getItem('ppmt-v2:test-account')).program.learning.ids,snapshot.program.learning.ids);
 }finally{resumed.dom.window.close()}
});
test('configurações antigas, sons e ajuda fácil estão ligados ao motor original',async()=>{
 const profile={schedule:'weekly',days:[1,3,5],minutes:35,time:'18:30'};
 const {dom,w}=await open({contest:'PMMG',attempts:[],favorites:[],custom:[],sessions:[],program:{profile,answerSound:false,xp:90}});
 try{
  const bridge=w.MFAccountBridge;assert.deepEqual(JSON.parse(JSON.stringify(bridge.preferences().profile)),profile);
  bridge.answerFeedback(true);assert.equal(w.__audioPlayed||0,0);
  bridge.setSound(true);bridge.answerFeedback(true);assert.equal(w.__audioPlayed,1);
  bridge.help('pmmg2021-1','base');assert.ok(w.document.querySelector('.tactical-overlay'));
  w.document.querySelector('#similarHelp').click();assert.ok(w.document.querySelector('[data-easy-choice]'));
  assert.equal(JSON.parse(w.localStorage.getItem('ppmt-v2:test-account')).program.xp,90,'Exemplo fácil continua gratuito');
  const snapshot={profiles:{luanderson:{version:3,progress:{},events:[{id:'pmmg2021-1',answer:'D',correct:true,at:Date.now()}],sessions:[],settings:{favorites:['pmmg2021-1']}}},activeProfile:'luanderson'};
  bridge.save(snapshot);bridge.save(snapshot);await new Promise(r=>setTimeout(r,5));
  const state=JSON.parse(w.localStorage.getItem('ppmt-v2:test-account'));
  assert.equal(state.attempts.length,1,'Sincronizar o mesmo evento não duplica histórico ou XP');
  assert.ok(state.program.xp>90);assert.deepEqual(state.favorites,['pmmg2021-1']);assert.deepEqual(state.program.profile,profile);
 }finally{dom.window.close()}
});
