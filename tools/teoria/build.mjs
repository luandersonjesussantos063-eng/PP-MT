// Gera missao/teoria.js: módulos da trilha do zero (resumo, regra-chave, pegadinhas) e as questões fáceis de cada módulo.
import fs from 'node:fs';
const dir=new URL('./',import.meta.url);
const L='ABCDE';
function hash(s){let h=2166136261;for(const c of s){h^=c.codePointAt(0);h=Math.imul(h,16777619)>>>0}return h}
function perm(n,seed){const a=[...Array(n).keys()];let h=seed;for(let i=n-1;i>0;i--){h=Math.imul(h^(h>>>15),2246822519)>>>0;const j=h%(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
const modulos=[];
for(const f of fs.readdirSync(dir).filter(f=>/\.json$/.test(f)).sort())for(const m of JSON.parse(fs.readFileSync(new URL(f,dir),'utf8')))modulos.push(m);
const ids=new Set();for(const m of modulos){if(ids.has(m.id))throw new Error('id repetido '+m.id);ids.add(m.id);new RegExp(m.match.re,'i')}
// contests: módulos de Português e RLM da PMMG servem também para a PCMG
for(const m of modulos)m.contests=m.contest?[m.contest]:(/^pm-(port|rlm)-/.test(m.id)?['pmmg','pcmg']:['pmmg']);
// ordem da trilha: alterna as matérias (rodízio) para não cansar
function trilha(contest,ordemMaterias){
 const filas=ordemMaterias.map(mat=>modulos.filter(m=>m.contests.includes(contest)&&m.materia===mat).sort((a,b)=>(a.contests.length>1?0:1)-(b.contests.length>1?0:1)));
 const out=[];while(filas.some(f=>f.length))for(const f of filas)if(f.length)out.push(f.shift().id);return out;
}
const trilhas={
 pmmg:trilha('pmmg',['Português','Noções de Direito e Direitos Humanos','Raciocínio Lógico-Matemático','Inglês','Literatura']),
 pcmg:trilha('pcmg',['Português','Direito Constitucional','Raciocínio Lógico-Matemático','Informática','Direito Penal','Direito Processual Penal','Direito Administrativo','Legislação Extravagante','Criminologia','Medicina Legal','Direitos Humanos','Lei Orgânica da PCMG'])
};
const faceis=[];const n={pmmg:0,pcmg:0};
for(const m of modulos){
 const pre=m.contest==='pcmg'?'pcmg':'pmmg',nOpt=pre==='pcmg'?5:4;
 for(const it of m.faceis||[]){
  if(it.a.length!==nOpt)throw new Error(`${m.id}: ${it.q.slice(0,40)} com ${it.a.length} alternativas`);
  const k=++n[pre],id=`${pre}-fa-${String(k).padStart(3,'0')}`,order=perm(nOpt,hash(id+'mf'+it.q));
  const options={};order.forEach((src,i)=>{options[L[i]]=it.a[src]});
  faceis.push({id,exam:pre+'-ineditas',number:500+k,subject:m.materia,topic:m.titulo,module:m.id,level:'fácil',key:L[order.indexOf(0)],annulled:false,text:it.q,options,supportImages:[],originalImages:[],needsVisual:false,original:true,comment:it.e});
 }
}
const saida=modulos.map(({faceis,contest,...m})=>m);
fs.writeFileSync(new URL('../../missao/teoria.js',import.meta.url),'/* Trilha do zero: teoria resumida por assunto e questões fáceis (texto autoral NovaByte). Gerado por tools/teoria/build.mjs. */\nwindow.MF_TEORIA='+JSON.stringify({modulos:saida,trilhas,faceis})+';\n');
const pos={};let longest=0;for(const q of faceis){pos[q.key]=(pos[q.key]||0)+1;const ls=Object.values(q.options).map(x=>x.length);if(q.options[q.key].length===Math.max(...ls)&&ls.filter(x=>x===Math.max(...ls)).length===1)longest++}
console.log('módulos',modulos.length,'· PMMG',trilhas.pmmg.length,'· PCMG',trilhas.pcmg.length,'· fáceis',faceis.length,JSON.stringify(pos),'mais longa',longest);
