// Monta a lista de falas a gravar com a voz do Gemini.
// Só entra texto autoral: questões inéditas do Lucas e as falas da Coruja.
// As provas transcritas da PMMG/PCMG continuam com a voz do aparelho.
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';

const root = new URL('../../', import.meta.url);
const ctx = { document: { addEventListener() {}, getElementById: () => null, head: { appendChild() {} }, currentScript: null }, localStorage: { getItem: () => null, setItem() {} }, URL };
ctx.window = ctx;
vm.createContext(ctx);
const run = (f) => vm.runInContext(fs.readFileSync(new URL(f, root), 'utf8'), ctx, { filename: f });
run('lucas/banco.js');
run('voz/coach.js');
const C = ctx.NBCoach;
const L4 = ['A', 'B', 'C', 'D'];
const ESTILO = {
  pmmg: 'Fale em português do Brasil como um sargento da Polícia Militar bem-humorado: voz firme, ritmo de quartel, dando bronca de brincadeira quando o aluno erra e elogiando quando acerta.',
  pcmg: 'Fale em português do Brasil como um delegado de polícia experiente e irônico: tom investigativo, pausado, como quem desvenda um caso.',
  adm: 'Fale em português do Brasil como um secretário escolar bravo, mas divertido, que carimba documentos o dia inteiro.',
  leitura: 'Leia em português do Brasil, com voz clara e ritmo tranquilo de quem lê uma questão de prova para o aluno, sem pressa e sem exagero.',
  correcao: 'Fale em português do Brasil como um secretário escolar experiente explicando a correção ao aluno: claro, didático e com calma.'
};
const h = (t) => crypto.createHash('sha1').update(t).digest('hex').slice(0, 8);
const itens = [];
const add = (key, estilo, texto, extra = {}) => {
  const falado = C.falado(texto).replace(/\s+/g, ' ').trim();
  const partes = key.split('/');
  itens.push({ key, f: `${partes.slice(0, -1).join('/')}/${partes.at(-1)}-${h(estilo + falado)}.m4a`, estilo, texto: falado, ...extra });
};
// 1) falas da Coruja (curtas, saem primeiro)
for (const [perfil, p] of Object.entries(C.personagens))
  for (const tipo of ['erro', 'acerto'])
    p[tipo].forEach((t, i) => add(`falas/${perfil}/${tipo}/${i}`, ESTILO[perfil], t, { t }));
// 2) Lucas: leitura e correção de cada questão inédita
for (const q of ctx.LRV_Q) {
  const o = ctx.LRV_ORDEM(q.id);
  const alts = o.map((j, n) => `Alternativa ${L4[n]}: ${q.a[j].replace(/[.;\s]+$/, '')}.`).join(' ');
  add(`lucas/q/${q.id}`, ESTILO.leitura, `${q.q} ${alts}`);
  add(`lucas/c/${q.id}`, ESTILO.correcao, `A resposta certa é a letra ${L4[o.indexOf(0)]}: ${q.a[0].replace(/[.;:!?\s]+$/, '')}. ${q.e}`);
}
fs.writeFileSync(process.argv[2] || 'tools/vozes/lista.json', JSON.stringify(itens));
console.log('itens', itens.length);
