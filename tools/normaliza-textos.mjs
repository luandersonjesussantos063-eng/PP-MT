// Junta as quebras de linha que vieram do PDF no meio das frases.
// Mantém quebras antes de itens (I., II., a), 1., –) e no fim de parágrafo.
import fs from 'node:fs';
const LIST=/^\s*(\(\s*\d?\s*\)|\(?[IVX]{1,5}\s*[\.\)\-–—]|\(?[a-eA-E]\)|\d{1,2}[\.\)]\s|[–—\-•▪]\s|Texto\s+[IVX\d]|TEXTO|Fonte:|Disponível em)/;
function colunas(t){
  // provas de associar colunas: a extração intercala '( 1 ) X' e '( ) Y'; mostra a 1ª coluna e depois a 2ª
  const L=t.split('\n'),n=L.filter(x=>/^\(\s*\d+\s*\)/.test(x)).length,v=L.filter(x=>/^\(\s*\)/.test(x)).length;
  if(n<3||v<3)return t;
  const first=L.findIndex(x=>/^\(\s*\d+\s*\)|^\(\s*\)/.test(x));let last=first;while(last+1<L.length&&/^\(\s*\d*\s*\)/.test(L[last+1]))last++;
  const bloco=L.slice(first,last+1);
  return [...L.slice(0,first),...bloco.filter(x=>/^\(\s*\d+/.test(x)),'',...bloco.filter(x=>/^\(\s*\)/.test(x)),...L.slice(last+1)].join('\n');
}
export function normaliza(t){
  if(typeof t!=='string')return t;if(!t.includes('\n'))t=t+'\n';
  const L=t.split('\n').map(x=>x.replace(/\s+$/,'')).filter((x,i,a)=>x.trim()||(a[i-1]||'').trim());
  const max=Math.max(...L.map(x=>x.trim().length));
  let out='';
  for(let i=0;i<L.length;i++){
    const cur=L[i].trim();if(!cur){out+='\n';continue}
    if(!out||out.endsWith('\n')){out+=cur;continue}
    const prev=L[i-1].trim();
    const quebra=LIST.test(cur)||/:$/.test(prev)||(/[.!?”"]$/.test(prev)&&prev.length<0.72*max&&/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ“"(]/.test(cur));
    if(/^\(?[IVX]{1,5}\s*[\.\)\-–—]?$/.test(prev))out+=' '+cur;
    else if(quebra)out+='\n'+cur;
    else if(/[a-záéíóúâêôãõç]-$/.test(prev)&&/^[a-záéíóúâêôãõç]/.test(cur))out=out.slice(0,-1)+cur;
    else out+=' '+cur;
  }
  out=colunas(out);
  out=out.replace(/(^|[\s(“"])([A-Za-zÀ-ú]+)- ([a-záéíóúâêôãõç]+)/g,(m,a,b,c)=>/^(p[óo]s|pr[ée]|pró|bem|mal|sem|ex|vice|rec[ée]m|al[ée]m|aqu[ée]m|auto|anti|contra|sobre|super|sub|m[ií]nimo|m[áa]ximo)$/i.test(b)?m:a+b+c);
  return out.replace(/[ \t]{2,}/g,' ').replace(/ ([,.;:!?])/g,'$1').trim();
}
function arquivo(f,pre){
  const src=fs.readFileSync(f,'utf8');const i=src.indexOf('{');const j=src.lastIndexOf('}');
  const data=JSON.parse(src.slice(i,j+1));
  for(const q of data.questions){q.text=normaliza(q.text);for(const k in q.options)q.options[k]=normaliza(q.options[k])}
  fs.writeFileSync(f,src.slice(0,i)+JSON.stringify(data)+src.slice(j+1));
}
if(process.argv[1].endsWith('normaliza-textos.mjs')){
  arquivo('missao/banco-transcrito.js');arquivo('missao/pcmg-bank.js');
  console.log('ok');
}
