/* NovaByte · Coruja (coach por voz) — leitura da questão e correção falada.
   Toca os áudios gravados com a voz do Gemini (voz/audio/index.json) quando existem;
   sem eles, usa a síntese de voz do próprio aparelho (Web Speech API).
   Uso:
     NBCoach.question(el,{perfil,texto,alternativas:[["A","..."],...]})
     NBCoach.correction(el,{perfil,acertou,letra,resposta,explicacao})
   perfil: "pmmg" | "pcmg" | "adm"                                                      */
(function(){
"use strict";
var KEY="nb-coach-v1";
var DEF={auto:false,fala:true,zoeira:true,rate:1};
var cfg=(function(){try{return Object.assign({},DEF,JSON.parse(localStorage.getItem(KEY)||"{}"))}catch(e){return Object.assign({},DEF)}})();
function saveCfg(){try{localStorage.setItem(KEY,JSON.stringify(cfg))}catch(e){}}
var synth=window.speechSynthesis||null;
var hasVoice=!!(synth&&window.SpeechSynthesisUtterance);
var hasAudio=typeof window.Audio==="function";
var BASE=(function(){try{var cs=document.currentScript;return cs&&cs.src?new URL("./audio/",cs.src).href:null}catch(e){return null}})();
var IDX=null;
if(BASE&&typeof fetch==="function"){fetch(BASE+"index.json",{cache:"no-cache"}).then(function(r){return r.ok?r.json():null}).then(function(j){if(j&&j.files)IDX=j}).catch(function(){})}
function clip(key){var f=IDX&&IDX.files[key];return f?{url:BASE+f.f,d:f.d||0,t:f.t}:null}

/* ---------- personagens (uma coruja, três fardas) ---------- */
var P={
 pmmg:{nome:"Sargento Coruja",cor:"#1f5a3a",
  erro:["Alto lá, recruta! Não é essa não.","Recruta, isso aí não passa nem na guarita!","Errou com convicção, hein? Gostei da coragem, não do resultado.","Se isso fosse ocorrência, o boletim ia sair todo errado.","Calma, soldado. Errar aqui é treino; errar na prova é vaga perdida.","Mira torta, recruta! Ajusta e presta atenção na correção.","Essa alternativa te emboscou. Bora entender por quê.","Negativo, recruta. Volta pra fila e escuta."],
  acerto:["Isso, recruta! Na mosca.","Mandou bem. Continua nesse ritmo que a farda vem.","Correto! Até a Coruja ficou orgulhosa.","Acertou. Mas não se acha, próxima!","Positivo e operante, soldado!","Boa! Assim que se faz no quartel."]},
 pcmg:{nome:"Delegado Coruja",cor:"#2b3a67",
  erro:["Investigação furada, hein? A pista estava na sua frente.","Essa alternativa não para em pé nem no inquérito.","Errou! Nenhum delegado assina um relatório desses.","Faltou atenção aos detalhes, investigador.","Caso mal resolvido. Vamos reabrir o inquérito.","O suspeito era outro! Presta atenção na correção."],
  acerto:["Caso solucionado!","Boa, investigador. Faro afiado.","Certo! Pode arquivar esse inquérito.","Acertou. Prova colhida, autoria confirmada.","É isso! Investigação de primeira."]},
 adm:{nome:"Secretário Coruja",cor:"#7a3150",
  erro:["Na minha secretaria isso volta com carimbo de INDEFERIDO!","Errou! E sem rasura, que documento escolar não aceita rasura.","Protocolo recusado. Vamos corrigir isso aí.","Ai, ai... isso não passa no meu balcão.","Processo devolvido para correção, servidor!","Arquivou na pasta errada, hein? Escuta a correção."],
  acerto:["DEFERIDO! Acertou.","Carimbo de aprovado nessa!","Isso! Arquivado na pasta certa.","Muito bem. Documento sem rasura nenhuma.","Acertou! Pode protocolar a próxima."]}
};
function per(p){return P[p]||P.adm}
function pickOne(a){return a[Math.floor(Math.random()*a.length)]}
function PK(p){return P[p]?p:"adm"}

function owl(p){
 var c=per(p).cor,acc="";
 if(p==="pmmg")acc='<path d="M14 15h36l-3-8c-1-3-29-3-30 0z" fill="'+c+'"/><rect x="12" y="14" width="40" height="4" rx="2" fill="#111"/><circle cx="32" cy="10" r="2.6" fill="#e8c35a"/>';
 else if(p==="pcmg")acc='<path d="M32 46l5 3-1.2 5.5L32 57l-3.8-2.5L27 49z" fill="#e8c35a" stroke="#8a6d1d" stroke-width=".8"/>';
 else acc='<circle cx="24" cy="29" r="6.5" fill="none" stroke="#222" stroke-width="1.8"/><circle cx="40" cy="29" r="6.5" fill="none" stroke="#222" stroke-width="1.8"/><path d="M30.5 29h3" stroke="#222" stroke-width="1.8"/>';
 return '<svg viewBox="0 0 64 64" aria-hidden="true" class="nbc-owl"><circle cx="32" cy="32" r="31" fill="'+c+'"/>'+
  '<ellipse cx="32" cy="40" rx="17" ry="18" fill="#a77b4f"/><ellipse cx="32" cy="45" rx="10" ry="11" fill="#e7cfa4"/>'+
  '<path d="M17 20l5 6M47 20l-5 6" stroke="#a77b4f" stroke-width="5" stroke-linecap="round"/>'+
  '<circle cx="24" cy="29" r="6" fill="#fff"/><circle cx="40" cy="29" r="6" fill="#fff"/><circle cx="25" cy="30" r="2.8" fill="#111"/><circle cx="39" cy="30" r="2.8" fill="#111"/>'+
  '<path d="M29.5 34l2.5 4 2.5-4z" fill="#f0a020"/>'+acc+'</svg>';
}

/* ---------- estilos ---------- */
var css='.nbc{display:flex;flex-direction:column;gap:8px;border:1px solid rgba(127,127,127,.28);border-radius:16px;padding:12px;margin:14px 0;background:rgba(127,127,127,.08);color:inherit;font:inherit}'+
'.nbc-top{display:flex;align-items:center;gap:10px}.nbc-owl{width:42px;height:42px;flex:none;border-radius:50%}'+
'.nbc-id{flex:1;min-width:0;line-height:1.2}.nbc-id b{display:block;font-size:14px;letter-spacing:.02em;text-transform:uppercase}.nbc-id small{opacity:.7;font-size:12px}'+
'.nbc-g{background:none;border:0;color:inherit;font-size:18px;min-width:40px;min-height:40px;border-radius:10px;cursor:pointer;opacity:.75}'+
'.nbc-pl{display:flex;align-items:center;gap:10px}'+
'.nbc-bt{width:44px;height:44px;flex:none;border-radius:50%;border:0;cursor:pointer;display:grid;place-items:center;color:#fff;font-size:16px}'+
'.nbc-wave{flex:1;height:26px;display:flex;align-items:center;gap:2px;overflow:hidden}'+
'.nbc-wave i{flex:1;max-width:4px;border-radius:2px;background:currentColor;opacity:.35;height:30%}'+
'.nbc.on .nbc-wave i{animation:nbcw .9s ease-in-out infinite;opacity:.7}'+
'@keyframes nbcw{0%,100%{height:25%}50%{height:95%}}'+
'.nbc-t{font-size:12px;opacity:.7;font-variant-numeric:tabular-nums;min-width:62px;text-align:right}'+
'.nbc-bar{height:4px;border-radius:2px;background:rgba(127,127,127,.25);overflow:hidden}.nbc-bar i{display:block;height:100%;width:0;transition:width .3s}'+
'.nbc-fala{font-weight:600;margin:0;font-size:15px}.nbc-res{margin:0;font-size:14px;padding:8px 10px;border-radius:10px;background:rgba(127,127,127,.12)}'+
'.nbc-cfg{display:grid;gap:6px;font-size:14px;padding:6px 2px}.nbc-cfg label{display:flex;gap:8px;align-items:center;min-height:36px}'+
'.nbc-cfg input{width:20px;height:20px}.nbc-sp{display:flex;gap:6px;flex-wrap:wrap}.nbc-sp button{min-height:36px;padding:0 12px;border-radius:9px;border:1px solid rgba(127,127,127,.4);background:none;color:inherit;cursor:pointer}'+
'.nbc-sp button[aria-pressed=true]{background:rgba(127,127,127,.3)}.nbc-warn{font-size:13px;opacity:.75;margin:0}'+
'@media (prefers-reduced-motion:reduce){.nbc.on .nbc-wave i{animation:none}}';
function injectCss(){if(document.getElementById("nbc-css"))return;var s=document.createElement("style");s.id="nbc-css";s.textContent=css;document.head.appendChild(s)}

/* ---------- voz ---------- */
var voice=null;
function chooseVoice(){
 if(!hasVoice)return;var vs=synth.getVoices().filter(function(v){return /^pt[-_]BR/i.test(v.lang)});
 if(!vs.length)vs=synth.getVoices().filter(function(v){return /^pt/i.test(v.lang)});
 var pref=[/natural|neural|online/i,/google/i,/francisca|thalita|antonio|luciana|daniel/i];
 voice=null;for(var i=0;i<pref.length&&!voice;i++){for(var j=0;j<vs.length;j++)if(pref[i].test(vs[j].name)){voice=vs[j];break}}
 if(!voice)voice=vs[0]||null;
}
if(hasVoice){chooseVoice();if("onvoiceschanged" in synth)synth.addEventListener("voiceschanged",chooseVoice)}

function chunks(t){
 var parts=String(t).replace(/\s+/g," ").trim().split(/(?<=[.!?;:])\s+/),out=[];
 parts.forEach(function(p){while(p.length>200){var k=p.lastIndexOf(", ",200);if(k<60)k=p.lastIndexOf(" ",200);if(k<60)k=200;out.push(p.slice(0,k+1));p=p.slice(k+1).trim()}if(p)out.push(p)});
 return out;
}
function fmt(s){s=Math.max(0,Math.round(s));return Math.floor(s/60)+":"+String(s%60).padStart(2,"0")}
function spoken(t){ /* deixa a leitura mais natural */
 return String(t).replace(/\bart\.\s*/gi,"artigo ").replace(/\binc\.\s*/gi,"inciso ").replace(/§\s*/g,"parágrafo ").replace(/\bnº\s*/gi,"número ").replace(/\bCF\b/g,"Constituição Federal").replace(/\bLC\b/g,"Lei Complementar").replace(/(\d+)%/g,"$1 por cento").replace(/→|—|–/g,", ");
}

var current=null,lastKey=null;
function stop(){if(current){current.stop();current=null}}

/* Player de segmentos: {key,tts} toca o áudio gravado se existir; senão fala o texto com a voz do aparelho. */
function Player(card,build,color){
 var segs=null,i=0,acc=0,on=false,timer=null,self=this,aud=null,list=null,ci=0,start=0;
 var bt=card.querySelector(".nbc-bt"),bar=card.querySelector(".nbc-bar i"),tm=card.querySelector(".nbc-t");
 bt.style.background=color;bar.style.background=color;
 function prep(){if(segs)return;segs=build().map(function(s){var c=s.key&&hasAudio?clip(s.key):null;if(c&&s.match&&c.t!==s.match)c=null;var txt=spoken(s.tts||"");return{c:c,txt:txt,est:c&&c.d?c.d:txt.length/14.5}})}
 function total(){return segs?segs.reduce(function(a,s){return a+s.est},0)/cfg.rate:0}
 function paint(sec){var T=total()||1;bar.style.width=Math.min(100,sec/T*100)+"%";tm.textContent=fmt(sec)+" / "+fmt(T)}
 function ui(){card.classList.toggle("on",on);bt.textContent=on?"❚❚":"▶";bt.setAttribute("aria-label",on?"Pausar áudio":"Ouvir áudio")}
 function end(){on=false;i=0;acc=0;ci=0;aud=null;list=null;ui();paint(total());if(current===self)current=null}
 function next(){if(!on)return;acc+=segs[i].est/cfg.rate;i++;aud=null;list=null;ci=0;run()}
 function run(){
  if(!on)return;if(i>=segs.length){end();return}
  var sg=segs[i];clearInterval(timer);
  if(sg.c&&!sg.bad){
   if(!aud){aud=new Audio(sg.c.url);aud.preload="auto"}
   aud.playbackRate=cfg.rate;
   aud.onended=next;aud.onerror=function(){sg.bad=true;aud=null;run()};
   aud.ontimeupdate=function(){paint(acc+aud.currentTime/cfg.rate)};
   var pr=aud.play();if(pr&&pr.catch)pr.catch(function(){if(on){sg.bad=true;aud=null;run()}});
   return;
  }
  if(!hasVoice||!sg.txt){next();return}
  if(!list)list=chunks(sg.txt);
  if(ci>=list.length){next();return}
  var u=new SpeechSynthesisUtterance(list[ci]);u.lang="pt-BR";try{if(voice)u.voice=voice}catch(e){}u.rate=cfg.rate;u.pitch=1;
  var before=list.slice(0,ci).join(" ").length;start=Date.now();
  u.onend=function(){if(!on)return;ci++;run()};
  u.onerror=function(e){if(e&&(e.error==="interrupted"||e.error==="canceled"))return;ci++;run()};
  synth.speak(u);
  timer=setInterval(function(){if(!on){clearInterval(timer);return}var sec=(before+(Date.now()-start)/1000*14.5*cfg.rate)/14.5/cfg.rate;paint(acc+Math.min(sec,sg.est/cfg.rate))},250);
 }
 this.play=function(){prep();if(current&&current!==self)current.stop();current=self;if(hasVoice)synth.cancel();on=true;ui();run()};
 this.stop=function(){on=false;clearInterval(timer);if(aud)aud.pause();if(hasVoice)synth.cancel();ui()};
 paint(0);ui();
 bt.addEventListener("click",function(){if(on)self.stop();else self.play()});
}

function settingsPanel(card,onChange){
 var box=document.createElement("div");box.className="nbc-cfg";box.hidden=true;
 box.innerHTML='<label><input type="checkbox" data-k="auto"> Ler a questão automaticamente</label>'+
 '<label><input type="checkbox" data-k="fala"> Correção falada ao responder</label>'+
 '<label><input type="checkbox" data-k="zoeira"> Correção com zoeira</label>'+
 '<div class="nbc-sp" role="group" aria-label="Velocidade da voz">'+[0.9,1,1.15,1.3].map(function(r){return '<button type="button" data-r="'+r+'">'+String(r).replace(".",",")+'x</button>'}).join("")+'</div>'+
 (hasVoice&&!voice?'<p class="nbc-warn">Seu aparelho não tem voz em português instalada. No Android: Configurações › Idioma › Saída de texto para voz › instalar Português (Brasil).</p>':'');
 box.querySelectorAll("input").forEach(function(c){c.checked=!!cfg[c.dataset.k];c.addEventListener("change",function(){cfg[c.dataset.k]=c.checked;saveCfg();onChange&&onChange()})});
 var sync=function(){box.querySelectorAll("[data-r]").forEach(function(b){b.setAttribute("aria-pressed",String(Number(b.dataset.r)===cfg.rate))})};
 box.querySelectorAll("[data-r]").forEach(function(b){b.addEventListener("click",function(){cfg.rate=Number(b.dataset.r);saveCfg();sync()})});sync();
 card.querySelector(".nbc-g").addEventListener("click",function(){box.hidden=!box.hidden});
 card.appendChild(box);
}

function card(perfil,sub,extra){
 injectCss();var p=per(perfil),el=document.createElement("section");el.className="nbc";
 el.innerHTML='<div class="nbc-top">'+owl(perfil)+'<div class="nbc-id"><b>'+p.nome+'</b><small>'+sub+'</small></div><button type="button" class="nbc-g" aria-label="Ajustes da voz">⚙</button></div>'+
  (extra||"")+
  ((hasVoice||hasAudio)?'<div class="nbc-pl"><button type="button" class="nbc-bt"></button><div class="nbc-wave">'+Array(28).fill(0).map(function(_,k){return '<i style="animation-delay:'+(k%7)*0.11+'s"></i>'}).join("")+'</div><span class="nbc-t"></span></div><div class="nbc-bar"><i></i></div>'
   :'<p class="nbc-warn">Este navegador não tem leitura em voz alta. Use o Chrome no celular.</p>');
 return el;
}
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}

window.NBCoach={
 config:function(){return Object.assign({},cfg)},
 personagens:P,falado:function(t){return spoken(t)},
 stop:stop,
 question:function(target,o){
  if(!target)return null;stop();
  var el=card(o.perfil,"Leitura da questão");target.replaceChildren(el);
  settingsPanel(el);
  if(!hasVoice&&!hasAudio)return el;
  var txt=(o.texto||"")+" "+(o.alternativas||[]).map(function(a){return "Alternativa "+a[0]+": "+a[1]}).join(" ");
  var pl=new Player(el,function(){return[{key:o.audio,tts:txt}]},per(o.perfil).cor);
  var novo=o.chave==null||o.chave!==lastKey;lastKey=o.chave==null?null:o.chave;
  if(cfg.auto&&novo)pl.play();
  return el;
 },
 correction:function(target,o){
  if(!target)return null;stop();
  var p=per(o.perfil);
  var falas=window.NBCoach._falas||(window.NBCoach._falas={});var fk=o.chave||"";
  var lista=o.acertou?p.acerto:p.erro,tipo=o.acertou?"acerto":"erro";
  var fi=falas[fk]!=null?falas[fk]:(falas[fk]=Math.floor(Math.random()*lista.length));
  var fala=cfg.zoeira?lista[fi]:(o.acertou?"Resposta certa.":"Resposta errada.");
  var res=(o.acertou?"✓ ":"")+"Letra "+o.letra+" — "+o.resposta;
  var el=card(o.perfil,"Correção em áudio",'<p class="nbc-fala">'+esc(fala)+'</p><p class="nbc-res">'+esc(res)+'</p>');
  target.replaceChildren(el);settingsPanel(el);
  if(!hasVoice&&!hasAudio)return el;
  var resto="A resposta certa é a letra "+o.letra+": "+String(o.resposta||"").replace(/[.;:!?\s]+$/,"")+". "+(o.explicacao||"");
  var perfilKey=PK(o.perfil);
  var pl=new Player(el,function(){return[cfg.zoeira?{key:"falas/"+perfilKey+"/"+tipo+"/"+fi,match:fala,tts:fala}:{tts:fala},{key:o.audio,tts:resto}]},p.cor);
  var novo=o.chave==null||o.chave!==lastKey;lastKey=o.chave==null?null:o.chave;
  if(cfg.fala&&novo)pl.play();
  return el;
 }
};
document.addEventListener("visibilitychange",function(){if(document.hidden)stop()});
})();
