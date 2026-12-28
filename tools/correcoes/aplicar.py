# Aplica correções de estrutura nos enunciados (texto conferido com a imagem original da prova).
import json,re,glob,os
base=os.path.dirname(os.path.abspath(__file__));root=os.path.join(base,'..','..')
fix={}
for f in sorted(glob.glob(os.path.join(base,'fix*.json'))): fix.update(json.load(open(f)))
extra={
 "pcmg2021-50":"Em relação às opções do grupo “Iniciar Apresentação de Slides” da guia “Apresentação de Slides” do Microsoft PowerPoint, versão português do Office 2016, correlacione as colunas a seguir (os ícones aparecem na imagem da prova):\nÍcones:\nI. tela de projeção com um botão de reproduzir\nII. tela de projeção com um gráfico de pizza\nIII. tela de projeção com um globo\nIV. dois slides lado a lado\nOpções:\n( ) Apresentar Online.\n( ) Do Slide Atual.\n( ) Apresentação de Slides Personalizada.\n( ) Do Começo.\nA sequência que expressa a correlação CORRETA, de cima para baixo, é:"}
fix.update(extra)
FINAL=r'(Marque a alternativa|Marque a sequência|Assinale a opção|Assinale a sequência|Assinale a alternativa|A sequência (CORRETA|que expressa|de respostas)|De acordo com a análise|Estão CORRETAS|Está CORRETO|As afirmativas são)'
def tidy(t):
  # separa o comando final quando ficou grudado no último item "( ) ..."
  m=list(re.finditer(r'(?<!\n)\s+'+FINAL,t))
  if m:
    last=m[-1]
    before=t[:last.start()]
    if len(t)-last.start()<260 and re.search(r'\(\s*\)\s*[^\n]*$',before):
      t=before.rstrip()+'\n'+t[last.start():].lstrip()
  t=re.sub(r'identificando-as com\n\(V\)','identificando-as com (V)',t)
  return t
def patch(path,var):
  s=open(path).read();pre,js=s.split(var+'=',1);d=json.loads(js.strip().rstrip(';'))
  n=0;auto=0
  for q in d['questions']:
    if q['id'] in fix: q['text']=fix[q['id']];n+=1
    t2=tidy(q['text'])
    if t2!=q['text']: q['text']=t2;auto+=1
  open(path,'w').write(pre+var+'='+json.dumps(d,ensure_ascii=False)+';\n')
  print(path,'manuais',n,'automáticas',auto)
patch(os.path.join(root,'missao/banco-transcrito.js'),'window.EXAM_BANK')
patch(os.path.join(root,'missao/pcmg-bank.js'),'window.PCMG_BANK')
