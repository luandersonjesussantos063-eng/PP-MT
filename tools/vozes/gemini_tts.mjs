// Grava áudios com a voz do Gemini (TTS) e mantém voz/audio/index.json.
// Uso: GEMINI_API_KEY=... node tools/vozes/gemini_tts.mjs <lista.json> <pasta-saida>
// A lista vem de manifest.mjs: [{key, f, estilo, texto, t?}]. Arquivos que já existem são pulados,
// então cada rodada continua de onde a anterior parou (útil no nível gratuito, que tem cota diária).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const KEY = process.env.GEMINI_API_KEY;
if (!KEY) { console.error('Falta o segredo GEMINI_API_KEY no GitHub.'); process.exit(2); }
const [, , listaArq, saida] = process.argv;
const itens = JSON.parse(fs.readFileSync(listaArq, 'utf8'));
const VOZ = process.env.TTS_VOZ || 'Charon';
const MODELOS = (process.env.TTS_MODELS || 'gemini-3.8-flash-tts,gemini-2.5-flash-preview-tts,gemini-2.5-flash-tts').split(',');
const LIMITE = Number(process.env.TTS_LIMITE || 1e9);
const PRAZO = Date.now() + Number(process.env.TTS_MINUTOS || 300) * 60e3;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(saida, { recursive: true });
const idxArq = path.join(saida, 'index.json');

async function tts(texto, estilo) {
  const body = {
    contents: [{ parts: [{ text: `${estilo}\n\n${texto}` }] }],
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOZ } } } }
  };
  let ultimo = '';
  for (const m of MODELOS) {
    for (let t = 0; t < 5; t++) {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY }, body: JSON.stringify(body)
      });
      if (r.status === 404 || r.status === 400) { ultimo = `${m}: ${r.status} ${(await r.text()).slice(0, 200)}`; break; }
      if (r.status === 429 || r.status >= 500) {
        ultimo = `${m}: ${r.status} ${(await r.text()).slice(0, 400)}`;
        if (r.status === 429 && /per ?day|PerDay|daily/i.test(ultimo)) return { cota: true, erro: ultimo };
        await sleep(15000 * (t + 1)); continue;
      }
      const j = await r.json();
      const part = j?.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
      if (!part) { ultimo = `${m}: resposta sem áudio`; break; }
      return { pcm: Buffer.from(part.inlineData.data, 'base64'), modelo: m, mime: part.inlineData.mimeType };
    }
  }
  return { erro: ultimo };
}
const dur = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim()) || 0;

const antigo = fs.existsSync(idxArq) ? JSON.parse(fs.readFileSync(idxArq, 'utf8')) : { files: {} };
const files = {};
let feitos = 0, pulados = 0, falhas = 0, parou = '';
for (const it of itens) {
  const dest = path.join(saida, it.f);
  if (fs.existsSync(dest)) {
    const d = antigo.files?.[it.key]?.f === it.f ? antigo.files[it.key].d : dur(dest);
    files[it.key] = { f: it.f, d: Math.round(d * 10) / 10, ...(it.t ? { t: it.t } : {}) };
    pulados++; continue;
  }
  if (parou) continue;
  if (feitos >= LIMITE) { parou = 'limite da rodada'; continue; }
  if (Date.now() > PRAZO) { parou = 'tempo da rodada'; continue; }
  const r = await tts(it.texto, it.estilo);
  if (r.cota) { parou = 'cota diária do Gemini: ' + r.erro.slice(0, 200); continue; }
  if (!r.pcm) { falhas++; console.log('FALHA', it.key, r.erro); if (falhas > 8) parou = 'muitas falhas seguidas'; continue; }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const raw = dest + '.pcm'; fs.writeFileSync(raw, r.pcm);
  const rate = /rate=(\d+)/.exec(r.mime || '')?.[1] || '24000';
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 's16le', '-ar', rate, '-ac', '1', '-i', raw, '-c:a', 'aac', '-b:a', '40k', '-movflags', '+faststart', dest]);
  fs.unlinkSync(raw);
  files[it.key] = { f: it.f, d: Math.round(dur(dest) * 10) / 10, ...(it.t ? { t: it.t } : {}) };
  feitos++; falhas = 0;
  console.log('ok', it.key, r.modelo, files[it.key].d + 's');
  await sleep(Number(process.env.TTS_PAUSA || 1200));
}
// apaga gravações que não pertencem mais à lista (texto da questão mudou)
const validos = new Set(Object.values(files).map(x => path.join(saida, x.f)));
const varrer = (d) => { for (const n of fs.readdirSync(d)) { const p = path.join(d, n); if (fs.statSync(p).isDirectory()) varrer(p); else if (p.endsWith('.m4a') && !validos.has(p)) fs.unlinkSync(p); } };
varrer(saida);
fs.writeFileSync(idxArq, JSON.stringify({ v: 1, voz: VOZ, atualizado: new Date().toISOString(), total: itens.length, prontos: Object.keys(files).length, files }));
console.log(`feitos=${feitos} pulados=${pulados} prontos=${Object.keys(files).length}/${itens.length}${parou ? ' · parou: ' + parou : ''}`);
