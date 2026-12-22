import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Retorno do checkout reconcilia com servidor sem confiar no redirect',()=>{
 const code=read('planos/assinar.js');
 assert.match(code,/reconcileAfterCheckout/);
 assert.match(code,/await runMonthlyBilling\('status'\)/);
 assert.match(code,/data\?\.premium===true/);
 assert.match(code,/não pague (de novo|novamente)/i);
 assert.doesNotMatch(code,/resultado==='aprovado'\)\s*.*premium\s*=\s*true/i);
});
test('Apresentação anuncia o app gratuito e não vende mais o Premium',()=>{
 const page=read('planos/index.html');
 assert.match(page,/100% GRATUITO/);
 assert.match(page,/sem limite diário/);
 assert.doesNotMatch(page,/R\$ ?19,99|Assinar Premium|20 questões por dia|assinar\.html/);
 const legal=read('planos/termos.html');
 assert.match(legal,/Premium foi encerrado/);
 const privacy=read('planos/privacidade.html');
 assert.match(privacy,/não captura os dados do cartão/);
});

test('Responsável e contatos constam na apresentação e nas políticas',()=>{
 const landing=read('planos/index.html');
 for (const page of [landing,read('planos/termos.html'),read('planos/privacidade.html')]){
  assert.match(page,/Luanderson Jesus dos Santos/);
  assert.match(page,/NovaByte Soluções/);
  assert.match(page,/Lucas do Rio Verde/);
  assert.match(page,/luandersonjesussantos063@gmail\.com/);
 }
 assert.doesNotMatch(landing,/CPF do fornecedor/);
});

test('Páginas de cobrança antigas mostram que o app é gratuito',()=>{
 for(const f of ['premium.html','assinar.html','pix.html','piloto-centavo.html','teste.html','reteste-webhook.html','diagnostico.html'])
  assert.match(read('planos/'+f),/O app agora é gratuito/,f);
});
