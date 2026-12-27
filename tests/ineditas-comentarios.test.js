import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const load=f=>{const w={};new Function('window',fs.readFileSync(new URL('../missao/'+f,import.meta.url),'utf8'))(w);return w};
const C=(()=>{const w={};new Function('window','self',fs.readFileSync(new URL('../missao/core.js',import.meta.url),'utf8')+';return window')(w,w);return w.MFCore||globalThis.MFCore})();
const real=[...load('banco-transcrito.js').EXAM_BANK.questions,...load('pcmg-bank.js').PCMG_BANK.questions];
const IN=load('ineditas.js').MF_INEDITAS,CM=load('comentarios.js').MF_COMENTARIOS;

test('toda questão real válida da PMMG e da PCMG tem comentário próprio',()=>{
 const valid=real.filter(q=>!q.annulled&&q.key);
 assert.ok(valid.length>=300);
 for(const q of valid){assert.ok(typeof CM[q.id]==='string'&&CM[q.id].length>60,'sem comentário: '+q.id)}
 for(const id of Object.keys(CM))assert.ok(real.some(q=>q.id===id),'comentário órfão: '+id);
});

test('inéditas: estrutura, gabarito válido, comentário e matérias do app',()=>{
 assert.ok(IN.questions.length>=100);
 const ids=new Set();
 for(const q of IN.questions){
  assert.ok(!ids.has(q.id));ids.add(q.id);
  assert.ok(IN.exams[q.exam]?.original,q.id);
  const n=q.exam.startsWith('pcmg')?5:4;assert.equal(Object.keys(q.options).length,n,q.id);
  assert.ok(q.options[q.key],q.id);assert.ok(q.comment.length>60,q.id);
  assert.ok(new Set(Object.values(q.options)).size===n,'alternativas repetidas '+q.id);
  if(C)assert.ok(C.isValid(q),'isValid '+q.id);
 }
});

test('inéditas: letra certa distribuída e sem viés da alternativa mais longa',()=>{
 for(const pre of ['pmmg','pcmg']){
  const qs=IN.questions.filter(q=>q.exam.startsWith(pre)),pos={};let longest=0;
  for(const q of qs){pos[q.key]=(pos[q.key]||0)+1;const ls=Object.values(q.options).map(x=>x.length);if(q.options[q.key].length===Math.max(...ls)&&ls.filter(x=>x===Math.max(...ls)).length===1)longest++}
  assert.ok(longest/qs.length<=0.3,pre+' viés: '+longest);
  for(const v of Object.values(pos))assert.ok(v/qs.length<0.4,pre+' posição concentrada');
 }
});
