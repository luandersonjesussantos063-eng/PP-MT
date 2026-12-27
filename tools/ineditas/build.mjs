// Gera missao/ineditas.js a partir dos arquivos tools/ineditas/in-*.json.
// Cada questão é escrita com a resposta certa em a[0]; a ordem final é sorteada de forma fixa pelo id,
// para a letra certa ficar bem distribuída e sempre igual entre aparelhos.
import fs from 'node:fs';
const dir=new URL('./',import.meta.url);
const files=fs.readdirSync(dir).filter(f=>/^in-.*\.json$/.test(f)).sort();
const L='ABCDE';
function hash(s){let h=2166136261;for(const c of s){h^=c.codePointAt(0);h=Math.imul(h,16777619)>>>0}return h}
function perm(n,seed){const a=[...Array(n).keys()];let h=seed;for(let i=n-1;i>0;i--){h=Math.imul(h^(h>>>15),2246822519)>>>0;const j=h%(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
const exams={
 'pmmg-ineditas':{name:'PMMG · Questões inéditas NovaByte',short:'PMMG · Inéditas',year:2026,board:'Inéditas NovaByte',contest:'PMMG',type:'questão inédita no estilo CRS/PMMG',original:true,note:'Questões inéditas escritas pela NovaByte no estilo da banca CRS/PMMG, com base no programa do último edital de Soldado. Não são questões de prova; todas trazem comentário.'},
 'pcmg-ineditas':{name:'PCMG · Questões inéditas NovaByte',short:'PCMG · Inéditas',year:2026,board:'Inéditas NovaByte',contest:'PCMG',type:'questão inédita no estilo FGV',original:true,note:'Questões inéditas escritas pela NovaByte no estilo da FGV (5 alternativas), com base no programa do último edital de Investigador da PCMG. Não são questões de prova; todas trazem comentário.'}
};
const questions=[];const count={pmmg:0,pcmg:0};
for(const f of files){
 const pre=f.startsWith('in-pcmg')?'pcmg':'pmmg';
 for(const it of JSON.parse(fs.readFileSync(new URL(f,dir),'utf8'))){
  const n=++count[pre],id=`${pre}-in-${String(n).padStart(3,'0')}`;
  const nOpt=pre==='pcmg'?5:4;
  if(it.a.length!==nOpt)throw new Error(`${f}: ${it.q.slice(0,40)} tem ${it.a.length} alternativas (esperado ${nOpt})`);
  const order=perm(nOpt,hash(id+'mf'+it.q));
  const options={};order.forEach((src,i)=>{options[L[i]]=it.a[src]});
  questions.push({id,exam:pre+'-ineditas',number:n,subject:it.s,topic:it.t,key:L[order.indexOf(0)],annulled:false,text:it.q,options,supportImages:[],originalImages:[],needsVisual:false,original:true,comment:it.e});
 }
}
fs.writeFileSync(new URL('../../missao/ineditas.js',import.meta.url),'/* Questões inéditas da NovaByte (texto autoral). Gerado por tools/ineditas/build.mjs — edite os arquivos in-*.json. */\nwindow.MF_INEDITAS='+JSON.stringify({exams,questions})+';\n');
// relatório de equilíbrio
for(const pre of ['pmmg','pcmg']){const qs=questions.filter(q=>q.exam.startsWith(pre));const pos={};let longest=0;
 for(const q of qs){pos[q.key]=(pos[q.key]||0)+1;const ls=Object.values(q.options).map(x=>x.length);if(q.options[q.key].length===Math.max(...ls))longest++}
 console.log(pre,qs.length,'questões · letra certa',JSON.stringify(pos),'· certa é a mais longa em',longest,`(${Math.round(longest/qs.length*100)}%)`);}
