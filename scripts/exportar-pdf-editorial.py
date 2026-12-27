#!/usr/bin/env python3
"""PDF editorial integral a partir dos catálogos publicados do Acopiara Transparente.
Preserva as fontes e imagens já públicas, usa paginação fluida, e mede a presença dos
parágrafos/células no PDF. Não substitui a conferência humana nem a prova original.
Uso: python scripts/exportar-pdf-editorial.py --saida /tmp/edicoes [--ids caso/slug noticia/slug]
Dependências: reportlab, pymupdf, pillow. Fontes Inter/Fraunces: AT_FONT_ROOT.
"""
import argparse, collections, hashlib, html, io, json, os, pathlib, re, unicodedata, tempfile, subprocess
from decimal import Decimal
from urllib.parse import urlparse
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Image, Table, TableStyle, KeepTogether
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_JUSTIFY
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from PIL import Image as PIL
import fitz
ROOT=pathlib.Path(__file__).resolve().parent.parent
DOMAIN='https://acopiaratransparente.com.br'
W,H=A4; M=48; WIDTH=W-2*M-12
def read(name): return json.loads((ROOT/'data'/name).read_text())
def C(h):return colors.HexColor(h)
GREEN=C('#0E5A3A'); BLUE=C('#123B6E'); BG=C('#FBFAF6'); INK=C('#17211C'); MUTED=C('#5E6762'); LINE=C('#DAD8CF'); LIGHTGREEN=C('#E3EFE8'); LIGHTBLUE=C('#E2E9F3'); SURFACE=C('#FFFFFF')
base=pathlib.Path(os.environ.get('AT_FONT_ROOT','/usr/share/fonts/truetype/artifacts'))
for n,p in [('I','inter/Inter_400Regular.ttf'),('IB','inter/Inter_700Bold.ttf'),('FI','fraunces/Fraunces_700Bold.ttf')]:pdfmetrics.registerFont(TTFont(n,str(base/p)))
pdfmetrics.registerFontFamily('I',normal='I',bold='IB',italic='I',boldItalic='IB')
STYLE={}
def sty(n,f='I',size=10.8,lead=15.5,c=INK,**kw):
 STYLE[n]=ParagraphStyle(n,fontName=f,fontSize=size,leading=lead,textColor=c,spaceAfter=8,allowWidows=0,allowOrphans=0,splitLongWords=True,**kw)
sty('body',alignment=TA_JUSTIFY);sty('h1','FI',29,34,spaceBefore=7,keepWithNext=True);sty('h2','FI',19,23,GREEN,spaceBefore=12,keepWithNext=True)
sty('h3','IB',12.2,16,BLUE,spaceBefore=9,keepWithNext=True);sty('lead','I',13,19,MUTED);sty('tag','IB',9,12,GREEN);sty('small','I',9.2,13,MUTED);sty('source','I',9.6,13.4,BLUE)
sty('th','IB',9,12,colors.white);sty('td','I',9.7,13,INK);sty('number','FI',23,28,GREEN)
def norm(v):return ''.join(c.lower() for c in unicodedata.normalize('NFKC',str(v)).replace('\u00ad','') if c.isalnum())
def clean(v):return str(v if v is not None else '').replace('\x00','').replace('\x0b',' ').replace('\x0c',' ').replace('\r','').strip()
def brl(v):
 if v is None:return 'Não indicado'
 if not isinstance(v,(int,float)):return str(v)
 return 'R$ '+f'{v:,.2f}'.replace(',','@').replace('.',',').replace('@','.')
def date(v):
 if not v:return ''
 m=re.fullmatch(r'(\d{4})-(\d{2})(?:-(\d{2}))?',str(v));return ('/'.join(reversed([i for i in m.groups() if i]))) if m else str(v)
def human(k):return k.replace('_',' ').capitalize()
def header(c,doc):
 c.setFillColor(BG);c.rect(0,0,W,H,fill=1,stroke=0)
 for i,col in enumerate([GREEN,colors.white,BLUE]):
  c.setFillColor(col);c.rect(i*W/3,H-5,W/3,5,fill=1,stroke=0)
 x,y=M+10,H-32
 c.saveState();c.translate(x,y)
 c.setStrokeColor(BLUE);c.setLineWidth(2.4);c.circle(0,0,10.1,stroke=1,fill=0);c.setLineWidth(3);c.line(7,-7,15,-15)
 cp=c.beginPath();cp.circle(0,0,8.0);c.clipPath(cp,stroke=0,fill=0)
 c.setFillColor(GREEN);c.rect(-9,-9,6.5,18,fill=1,stroke=0);c.setFillColor(BLUE);c.rect(2.5,-9,6.5,18,fill=1,stroke=0)
 c.restoreState();c.setFillColor(INK);c.setFont('FI',13);c.drawString(M+29,H-35,'Acopiara Transparente');c.setFillColor(MUTED);c.setFont('IB',8);c.drawRightString(W-M,H-34,'DOSSIÊ  /  EDIÇÃO EDITORIAL')
 c.setStrokeColor(LINE);c.line(M,H-48,W-M,H-48);c.line(M,42,W-M,42);c.setFont('I',8);c.setFillColor(MUTED);c.drawString(M,28,'Acopiara Transparente  |  acopiaratransparente.com.br');c.setFont('IB',9);c.drawRightString(W-M,28,f'{doc.page:02d}')
class Edition:
 def __init__(self,kind,item,all_items,roles):
  self.kind=kind;self.item=item;self.all=all_items;self.roles=roles;self.story=[];self.expected=[];self.seen=set();self.source_links=[];self.images=[];self.errors=[];self.rendered_recortes=set();self.rendered_videos=set()
 def para(self,v,style='body',dedup=False):
  if v is None or v=='':return None
  text=clean(v); n=norm(text)
  if dedup and n in self.seen:return None
  self.seen.add(n);self.expected.append(text)
  return Paragraph(html.escape(text).replace('\n','<br/>'),STYLE[style])
 def add(self,v,style='body',dedup=True):
  if isinstance(v,list):
   for x in v:self.add(x,style,dedup)
  elif isinstance(v,dict):
   if v.get('titulo') and v.get('url') and not v.get('texto') and not v.get('paragrafos'):
    self.link(v['titulo'],v['url'])
   elif ('t' in v or 'titulo' in v) and ('d' in v or 'texto' in v or 'paragrafos' in v):
    self.add(v.get('t',v.get('titulo')),'h3',dedup);self.add(v.get('d',v.get('texto',v.get('paragrafos'))),style,dedup)
   else:
    for k,x in v.items():
     if k in ('url','u') and isinstance(x,str):self.link(x,x)
     elif k not in ('img','id','tipo','apos','formato','revisada','video'):self.add(x,style,dedup)
  elif v is not None and v!='':
   p=self.para(v,style,dedup)
   if p:self.story.append(p)
 def section(self,title,*parts):
  if any(x is not None and x!=[] and x!='' and x!={} for x in parts):
   at=len(self.story); self.add(title,'h2',False); audit=len(self.expected)
   for x in parts:self.add(x)
   if len(self.story)==at+1: self.story.pop();self.expected.pop()
 def link(self,title,url):
  title=clean(title or url); url=clean(url)
  if not url: self.add(title,'source',False);return
  if url.startswith('/'):url=DOMAIN+url
  if not re.match(r'^https?://',url):self.add(title+' — '+url,'source',False);return
  if (title,url) in self.source_links:return
  self.source_links.append((title,url));self.expected.append(title)
  self.story.append(Paragraph('<link href="'+html.escape(url,quote=True)+'"><u>'+html.escape(title)+'</u></link>',STYLE['source']))
 def table(self,rows,title=None):
  if not rows:return
  if title:self.add(title,'h3',False)
  if not isinstance(rows,list) or not isinstance(rows[0],list):self.add(rows);return
  headers=rows[0];data=rows[1:]
  # Large/genuinely wide tables become clearly labeled records, never clipped.
  if len(headers)>4 or any(len(clean(c))>330 for row in data for c in row):
   self.add('Registros completos — '+str(len(data)),'small',False)
   for i,row in enumerate(data,1):
    self.story.append(Spacer(1,4));self.add('Registro '+str(i),'h3',False)
    for j,val in enumerate(row):
     if val is None:val='—'
     self.add(str(headers[j] if j<len(headers) else 'Campo '+str(j+1))+': '+clean(val),'body',False)
   return
  n=max(len(headers),*(len(row) for row in data)) if data else len(headers)
  if not n:return
  weights=[max(9,min(35,len(clean(h)))) for h in headers]+[15]*max(0,n-len(headers))
  for row in data:
   for i,v in enumerate(row):weights[i]=max(weights[i],min(43,len(clean(v))))
  sw=sum(weights);widths=[WIDTH*w/sw for w in weights]
  table_rows=[]
  for i,row in enumerate(rows):
   cells=[self.para(clean(row[j]) if j<len(row) and row[j] is not None else '—','th' if i==0 else 'td') for j in range(n)]
   table_rows.append(cells)
  t=Table(table_rows,colWidths=widths,repeatRows=1,splitByRow=1,splitInRow=1,hAlign='LEFT')
  t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),GREEN),('ROWBACKGROUNDS',(0,1),(-1,-1),[LIGHTGREEN,SURFACE]),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),7),('RIGHTPADDING',(0,0),(-1,-1),7),('TOPPADDING',(0,0),(-1,-1),5),('BOTTOMPADDING',(0,0),(-1,-1),4),('LINEBELOW',(0,0),(-1,0),1,BLUE)]))
  self.story.extend([t,Spacer(1,8)])
 def figure(self,record):
  start=len(self.story)
  img=record.get('img')
  if img:
   path=ROOT/urlparse(img).path.lstrip('/')
   if not path.exists():self.errors.append('Imagem não localizada: '+img)
   else:
    try:
     if path.suffix.lower()=='.svg':
      with tempfile.TemporaryDirectory() as td:
       png=pathlib.Path(td)/'recorte.png';subprocess.run(['inkscape',str(path),'--export-type=png','--export-filename='+str(png),'--export-width=1800'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); raster=io.BytesIO(png.read_bytes())
     else:raster=path
     with PIL.open(raster) as im:
      im=im.convert('RGB'); w,h=im.size
      # Preserve entire crop; downsampling only above print resolution. 
      if max(w,h)>2100:im.thumbnail((2100,2100),PIL.Resampling.LANCZOS)
      buf=io.BytesIO();im.save(buf,'JPEG',quality=92,optimize=True);buf.seek(0)
      fw=min(WIDTH,470);fh=h*fw/w
      if fh>410:fh=410;fw=fh*w/h
      self.story.extend([Spacer(1,4),Image(buf,width=fw,height=fh)])
      self.images.append(img)
    except Exception as e:self.errors.append(img+': '+str(e))
  for k in ['titulo','tema','legenda','leg','descricao','resumo','doc','data','conta','credito']:
   if record.get(k):self.add(record[k],'small',False)
  if isinstance(record.get('fonte'),dict):self.link(record['fonte'].get('titulo'),record['fonte'].get('url'))
  if record.get('url'):self.link('Consultar fonte original',record['url'])
  new=self.story[start:];self.story[start:]=[KeepTogether(new)] if new else []
 def evidence_after(self,i):
  for j,r in enumerate(self.item.get('recortes',[])):
   if r.get('apos')==i:self.figure(r);self.rendered_recortes.add(j)
  for j,r in enumerate(self.item.get('videos',[])):
   if r.get('apos')==i:self.video(r);self.rendered_videos.add(j)
 def video(self,r):
  self.add(r.get('titulo'),'h3',False);self.add(' | '.join(str(r[k]) for k in ['data','tempo'] if r.get(k)),'small',False)
  if r.get('video'):
   url=r['video'] if r['video'].startswith('http') else 'https://www.youtube.com/watch?v='+r['video']
   if r.get('inicio') is not None:url+= ('&' if '?' in url else '?')+'t='+str(r['inicio'])+'s'
   self.link('Assistir ao trecho na fonte',url)
  for k in ['descricao','legenda','resumo']:self.add(r.get(k))
 def facts(self,facts):
  groups=self.item.get('estrutura_editorial',{}).get('grupos',[])
  indexed={i:g for g in groups for i in range(g.get('de',0),g.get('ate',-1)+1)}
  if not groups:self.add('Os fatos documentados','h2',False)
  for i,t in enumerate(facts):
   g=indexed.get(i)
   if g and i==g.get('de'):self.add(g.get('titulo'),'h2',False)
   self.add(t);self.evidence_after(i)
  # The original text is always emitted; structural metadata never replaces it.
 def build(self):
  x=self.item;m=x.get('materia',{})
  self.add(('DOSSIÊ DOCUMENTAL' if self.kind=='caso' else 'REPORTAGEM')+'  /  '+(x.get('secao') or x.get('cena') or 'Acopiara'),'tag',False)
  self.add(x['titulo'],'h1',False); self.add(x.get('subtitulo'),'lead');self.add(x.get('resumo') if self.kind=='caso' else None,'body')
  if self.kind=='caso':self.add(' | '.join(str(y) for y in [x.get('area'),x.get('secretaria'),x.get('status'),date(x.get('periodo',{}).get('inicio'))+' a '+date(x.get('periodo',{}).get('fim'))] if y),'small',False)
  else:self.add(' | '.join(str(y) for y in [date(x.get('data')),x.get('veiculo'),date(x.get('fonte_data'))] if y),'small',False)
  self.link('Ler a publicação e consultar atualizações no portal',f'{DOMAIN}/{self.kind}/{x["id"]}/')
  nums=x.get('numeros',[]) or []
  if x.get('valor') is not None or x.get('valor_rotulo'):
   self.add(brl(x.get('valor')) if x.get('valor') is not None else 'Valor do recorte','number',False);self.add(x.get('valor_rotulo'),'small',False)
  for n in nums:self.add(n.get('n',n.get('valor')),'number',False);self.add(n.get('t',n.get('rotulo')),'small',False)
  self.section('Introdução',m.get('intro') or (x.get('resumo') if self.kind=='caso' else x.get('fato')));self.section('O problema',m.get('problema') or (x.get('resumo') if self.kind=='caso' else None))
  rule=x.get('entenda_regra')
  if rule:self.section(rule.get('titulo') or 'Entenda a regra',rule.get('paragrafos'))
  d=m.get('destino_recursos')
  if d:self.section('Para onde deveria ir o dinheiro?',d)
  people=x.get('pessoas') or x.get('agentes');roles=self.roles.get(x['id'],[]);socios=x.get('socios') or []
  if people or roles or socios or m.get('responsabilidade'):
   self.add('Quem está envolvido','h2',False);self.add(m.get('responsabilidade'))
   for pe in people or []:
    if isinstance(pe,dict):self.add(str(pe.get('nome',''))+' — '+str(pe.get('papel','')),dedup=False)
    else:self.add(pe)
   if roles:self.table([['Papel documentado','Pessoa / órgão / fornecedor']]+roles)
   for a in socios:
    self.add(a.get('empresa'),'h3',False)
    for k in ['cnpj','cidade','abertura','atividade','socios']:
     if a.get(k):self.add(human(k)+': '+('; '.join(a[k]) if isinstance(a[k],list) else str(a[k])),dedup=False)
  self.add(m.get('leitura_dos_registros'))
  primary=x.get('o_que_aconteceu') if self.kind=='caso' else m.get('fatos_editoriais') or [x.get('fato')]+(x.get('contexto') or [])
  self.facts(primary or [])
  # Do not reintroduce superseded legacy fallback fields when the published text selects a revised field.
  for j,r in enumerate(x.get('recortes',[])):
   if j not in self.rendered_recortes:self.figure(r)
  for j,r in enumerate(x.get('videos',[])):
   if j not in self.rendered_videos:self.video(r)
  if x.get('na_pratica'):
   self.add('Na prática','h2',False)
   for a in x['na_pratica']:
    self.add(str(a.get('n',''))+' — '+str(a.get('t','')),'h3',False); self.add(a.get('d'))
  for i,tab in enumerate(x.get('tabelas',[]),1):self.table(tab,'Quadro '+str(i))
  for q in x.get('quadros_dados',[]):self.table(q.get('linhas'),q.get('titulo'))
  if x.get('quadro_impacto'):self.table(x['quadro_impacto'],'Quadro de impacto');self.add(x.get('quadro_impacto_nota'))
  if isinstance(x.get('grafico'),dict):
   g=x['grafico'];self.table([['Indicador','Valor']]+g.get('dados',[]),g.get('titulo'));self.add(g.get('fonte'),'small')
  elif x.get('grafico')=='combustivel':
   a=[r for r in read('dinheiro.json').get('combustivel',[]) if r.get('prod')=='DIESEL S10'];self.table([['Mês','Preço médio pago','Preço médio Iguatu (ANP)']]+[[date(r['mes']),brl(r['pago_medio']),brl(r['iguatu'])] for r in a],'Diesel: preço por litro pago pela Prefeitura e preço nos postos de Iguatu');self.add('Fonte: notas fiscais informadas ao TCE-CE (SIM) e levantamento de preços da ANP.','small',False)
  if x.get('cruzamentos'):
   self.add('O que os documentos oficiais mostram','h2',False)
   for a in x['cruzamentos']:self.add(a.get('t'),'h3',False);self.add(a.get('d'));self.add(a.get('fonte'),'small')
  if x.get('capturas') or x.get('capturas_contexto'):
   self.add('Registros das redes sociais','h2',False);self.add(x.get('capturas_contexto'))
   for a in x.get('capturas',[]):self.figure(a)
  if x.get('registros_camara'):
   self.add('Registros da Câmara','h2',False)
   for a in x['registros_camara']:self.figure(a)
  session=x.get('sessao')
  if session is True:session=next((a.get('sessao') for a in self.all.values() if isinstance(a.get('sessao'),dict)),None)
  if isinstance(session,dict):
   self.add(session.get('titulo') or 'Sessão legislativa','h2',False);self.add(session.get('intro'));self.link('Vídeo oficial',session.get('video'))
   for a in session.get('quadros',[]):
    self.figure(a)
    if a.get('t') is not None and session.get('video'):self.link('Trecho em '+str(a['t'])+' segundos',session['video']+'&t='+str(a['t'])+'s')
   for a in session.get('circulando',[]):self.figure(a)
   if session.get('disse'):self.table([['Minutagem','Registro']]+session['disse'])
   for k in ['nota_circulando','leitura','falta']:self.add(session.get(k))
  if x.get('precedente'):
   a=x['precedente'];self.add(a.get('titulo'),'h2',False);self.add(a.get('texto'));self.table(a.get('quadro'));self.add(a.get('fonte'),'small')
  self.section('O que os dados mostram',x.get('leitura_dados'),x.get('conferencia'))
  if x.get('financeiro'):
   a=x['financeiro'];self.add('Execução financeira do recorte','h2',False)
   self.table([['Fase','Valor']]+[[human(k),brl(a[k])] for k in ('bruto','anulado','liquido','pago') if k in a])
   self.add(a.get('data_corte'),'small');self.add(a.get('base'))
  a=x.get('serie') or {}
  for k,heads in [('meses',['Competência','Valor']),('por_empresa',['Empresa','Valor']),('ordenadores',['Secretaria','Gestor(a)','Valor'])]:
   if a.get(k):self.table([heads]+[[*(row[:-1]),brl(row[-1])] for row in a[k]],human(k))
  if x.get('empenhos'):
   self.add('Os empenhos, um a um','h2',False);self.add('Registros do recorte: '+str(len(x['empenhos']))+'. Empenho, anulação e pagamento são etapas distintas.','small',False)
   rows=[]
   for r in x['empenhos']:
    rows.append([date(r[0]),r[1],r[2],r[3],f'Bruto: {brl(r[4])}; anulado: {brl(r[7] if len(r)>7 else 0)}; líquido: {brl(r[8] if len(r)>8 else r[4])}; pago: {brl(r[9] if len(r)>9 else 0)}',r[5],r[6]])
   self.table([['Data','Fornecedor','Secretaria','Gestor(a)','Composição do registro','Forma','Objeto declarado']]+rows)
  if x.get('datas'):self.table([['Data','Evento']]+[[date(a['data']),a['evento']] for a in x['datas']],'Linha do tempo')
  self.section('Os direitos atingidos',m.get('direitos'))
  if x.get('o_que_diz_a_lei'):self.section('O que diz a lei',x['o_que_diz_a_lei'])
  imp=m.get('impactos_editoriais',{}) or {}
  self.section('O que isso causa à população',imp.get('populacao') or m.get('efeitos_coletivos'),x.get('por_que_importa'))
  self.section('O que isso causa ao patrimônio público',imp.get('patrimonio') or m.get('efeitos_bem_publico'))
  self.section('Consequências administrativas e jurídicas',m.get('consequencias'))
  self.section('Medidas já tomadas',m.get('tomadas'),m.get('situacao_das_medidas'))
  self.section('O que precisa ser explicado',x.get('o_que_falta_explicar'),x.get('perguntas'))
  self.section('Medidas cabíveis',m.get('cabiveis'))
  self.section('Conclusão crítica',x.get('analise'),m.get('leitura_editorial') or x.get('leitura_editorial') or m.get('conclusao') or x.get('conclusao') or x.get('avaliacao'))
  related=x.get('relacionados') or x.get('casos') or []
  if related:
   self.add('Casos relacionados','h2',False)
   for k in related:
    it=self.all.get('caso/'+k)
    if it:self.link(it['titulo'],DOMAIN+'/caso/'+k+'/')
  if x.get('noticia_de_fato',{}).get('revisada'):
   d=x['noticia_de_fato'];self.add('Registro de notícia de fato — subsídios disponibilizados para conferência','h2',False)
   for k in ['fatos','fundamentos','limites']:self.add(d.get(k))
  self.add('Fontes e documentos','h2',False)
  if x.get('url'):self.link('Fonte original — '+str(x.get('veiculo','documento')),x['url'])
  for source in (x.get('fontes') or [])+(x.get('documentos') or [])+(m.get('fontes') or []):
   if isinstance(source,dict):self.link(source.get('titulo') or source.get('t'),source.get('url') or source.get('u'))
   else:self.add(source,'source')
  self.add('Este PDF é uma edição editorial do conteúdo publicado. Os documentos originais e anexos probatórios permanecem disponíveis separadamente. Indícios não equivalem a condenação. O portal está aberto a esclarecimentos, novas provas e correções.','small',False)
  self.link('Política editorial e correções',DOMAIN+'/#/sobre')
 def generate(self,out):
  self.build()
  # Do not silently omit a source crop.
  if self.errors:raise ValueError('; '.join(self.errors))
  target=out/f'{self.kind}-{self.item["id"]}-modelo-editorial.pdf'
  SimpleDocTemplate(str(target),pagesize=A4,leftMargin=M,rightMargin=M,topMargin=58,bottomMargin=52,title=self.item['titulo'],author='Acopiara Transparente').build(self.story,onFirstPage=header,onLaterPages=header)
  doc=fitz.open(target)
  body=norm(' '.join(p.get_text(clip=fitz.Rect(40,51,W-36,H-46)) for p in doc))
  missing=[]
  for text in self.expected:
   v=norm(text)
   if len(v)>=15 and v not in body:missing.append(text[:180])
  outside=[]
  for i,p in enumerate(doc):
   for w in p.get_text('words'):
    if w[0]<38 or w[2]>W-35 or w[1]<5 or w[3]>H-12:outside.append([i+1,w[4],w[:4]])
  info={'kind':self.kind,'id':self.item['id'],'title':self.item['titulo'],'pdf':str(target),'pages':len(doc),'bytes':target.stat().st_size,'sha256':hashlib.sha256(target.read_bytes()).hexdigest(),'paragraphs':len(self.expected),'images':len(self.images),'links':sum(len(p.get_links()) for p in doc),'unmatched':missing,'outside':outside[:20]}
  doc.close();return info
def main(args):
 out=pathlib.Path(args.saida);out.mkdir(parents=True,exist_ok=True)
 items={f'{kind}/{i["id"]}':i for kind,file in [('caso','casos.json'),('noticia','noticias.json')] for i in read(file)}
 roles=read('envolvidos.json')
 ids=args.ids or list(items)
 if args.faltantes:
  known={f'{a["kind"]}/{a["id"]}' for a in read('publicacoes.json')['publications']};ids=[k for k in ids if k not in known]
 results=[]
 for key in ids:
  try:
   ed=Edition(key.split('/')[0],items[key],items,roles);r=ed.generate(out);results.append(r)
   print(key,r['pages'],r['bytes'],'missing',len(r['unmatched']),'bounds',len(r['outside']),flush=True)
   if r['unmatched']:print('  ',r['unmatched'][:3],flush=True)
  except Exception as e:results.append({'route':key,'error':repr(e)});print(key,'ERROR',repr(e),flush=True)
  (out/'relatorio.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('--saida',required=True);a.add_argument('--ids',nargs='*');a.add_argument('--faltantes',action='store_true');main(a.parse_args())
