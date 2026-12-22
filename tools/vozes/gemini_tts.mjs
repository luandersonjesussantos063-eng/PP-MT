// Gera áudio com a voz do Gemini (TTS) e salva em .ogg (Opus) com ffmpeg.
// Uso: GEMINI_API_KEY=... node tools/vozes/gemini_tts.mjs <arquivo.json> <pasta-saida>
// O JSON é uma lista: [{id, estilo, texto, voz?}]. Itens que já têm arquivo são pulados.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const KEY = process.env.GEMINI_API_KEY;
if (!KEY) { console.error('Falta o segredo GEMINI_API_KEY no GitHub.'); process.exit(2); }
const [, , lista, saida] = process.argv;
const itens = JSON.parse(fs.readFileSync(lista, 'utf8'));
fs.mkdirSync(saida, { recursive: true });
const MODELOS = (process.env.TTS_MODELS || 'gemini-3.8-flash-tts,gemini-2.5-flash-preview-tts,gemini-2.5-flash-tts').split(',');
const LIMITE = Number(process.env.TTS_LIMITE || 1e9);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function tts(texto, estilo, voz) {
  const body = {
    contents: [{ parts: [{ text: `${estilo}\n\n${texto}` }] }],
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voz } } } }
  };
  let ultimo = '';
  for (const m of MODELOS) {
    for (let t = 0; t < 4; t++) {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY }, body: JSON.stringify(body)
      });
      if (r.status === 404 || r.status === 400) { ultimo = `${m}: ${r.status} ${(await r.text()).slice(0, 200)}`; break; }
      if (r.status === 429 || r.status >= 500) {
        ultimo = `${m}: ${r.status} ${(await r.text()).slice(0, 300)}`;
        if (r.status === 429 && /per ?day|PerDay|daily/i.test(ultimo)) return { cota: true, erro: ultimo };
        await sleep(20000 * (t + 1)); continue;
      }
      const j = await r.json();
      const part = j?.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
      if (!part) { ultimo = `${m}: resposta sem áudio`; break; }
      return { pcm: Buffer.from(part.inlineData.data, 'base64'), modelo: m, mime: part.inlineData.mimeType };
    }
  }
  return { erro: ultimo };
}

let feitos = 0, pulados = 0, falhas = 0;
for (const it of itens) {
  const dest = path.join(saida, `${it.id}.ogg`);
  if (fs.existsSync(dest)) { pulados++; continue; }
  if (feitos >= LIMITE) break;
  const r = await tts(it.texto, it.estilo, it.voz || process.env.TTS_VOZ || 'Charon');
  if (r.cota) { console.log('Cota diária do Gemini atingida; continua na próxima rodada.', r.erro); break; }
  if (!r.pcm) { falhas++; console.log('FALHA', it.id, r.erro); if (falhas > 5) break; continue; }
  const raw = dest + '.pcm'; fs.writeFileSync(raw, r.pcm);
  const rate = /rate=(\d+)/.exec(r.mime || '')?.[1] || '24000';
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 's16le', '-ar', rate, '-ac', '1', '-i', raw, '-c:a', 'libopus', '-b:a', '28k', dest]);
  fs.unlinkSync(raw); feitos++;
  console.log('ok', it.id, r.modelo);
  await sleep(Number(process.env.TTS_PAUSA || 1500));
}
console.log(`feitos=${feitos} pulados=${pulados} falhas=${falhas}`);
