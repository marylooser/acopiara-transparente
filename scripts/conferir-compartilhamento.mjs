import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8').replace(/^\uFEFF/,'');
const app=read('assets/app.js'),cards=read('assets/cards.js'),news=JSON.parse(read('data/noticias.json')),cases=JSON.parse(read('data/casos.json'));
const start=app.indexOf('function efetivosSequence'),end=app.indexOf('async function openShare',start);
assert.ok(start>=0&&end>start,'Funções editoriais não encontradas');
const shareLink=p=>read('CNAME').trim()+'/'+p.replace(/\/$/,'')+'/';
const api=new Function('shareLink','CASOS','NOT',app.slice(start,end)+'\nreturn {efetivosSequence,articleSequence,editorialCaption,slidesDe};')(shareLink,cases,news);
const counts=[];
for(const x of [...news,...cases]){
  const link=shareLink((x.fato?'noticia/':'caso/')+x.id),special=api.efetivosSequence(x),slides=special||api.slidesDe(x,link);
  const count=slides.length+(special?0:1);counts.push(count);
  const validRelated=[...(x.casos||[]),...(x.relacionados||[])].filter(id=>cases.some(c=>c.id===id));
  const links=[...new Set([...slides.map(v=>v.link),...validRelated.map(id=>shareLink('caso/'+id)),...news.filter(n=>(n.casos||[]).includes(x.id)).map(n=>shareLink('noticia/'+n.id))])].filter(l=>l!==link).slice(0,3).map(l=>'https://'+l).join('\n');
  const caption=api.editorialCaption(x,'https://'+link,slides,links,special);
  assert.ok(count>=3&&count<=10,x.id+': quantidade de cards');
  assert.equal(slides.at(-1)?.titulo,'Compartilhe esta postagem',x.id+': encerramento');
  assert.match(slides.at(-1)?.texto||'',/link na bio/i,x.id+': link na bio');
  assert.ok(slides.every((v,i)=>v.titulo&&v.texto&&v.link&&v.n===i+(special?1:2)&&v.total===count),x.id+': campos e numeração');
  assert.ok(caption.length<=2200&&caption.includes('Link na bio'),x.id+': legenda');
  assert.ok(slides.every(v=>v.link===link&&!/\n/.test(v.texto)),x.id+': identidade e texto corrido');
  assert.ok(caption.startsWith(x.titulo+'\n\n'),x.id+': manchete da legenda');
  if(special)assert.equal(slides[0].titulo,x.titulo,x.id+': manchete da capa');
  if(x.id==='messias-pinheiro-retorno-folha')assert.ok(!slides.some(v=>/Ana Paula|Elaine|Loyana/.test(v.texto+' '+v.titulo)),x.id+': não importar reportagem geral');
}
assert.ok(cards.includes('const y = zt + Math.max(0, (avail - plan.h) / 2)'),'Centralização dos slides');
assert.ok(cards.includes('let cy = zoneTop + Math.max(0, (avail - plan.h) / 2)'),'Centralização da capa');
assert.ok(app.includes('navigator.share({ files }).then'),'Chamada nativa');
console.log(counts.length+' publicações conferidas; '+Math.min(...counts)+'–'+Math.max(...counts)+' cards. Teste de dados e regras; não valida renderização ou dispositivo.');

assert.ok(cards.includes('img: 480')&&cards.includes('img: 338')&&!cards.includes('img:formato'), 'Faixa de ilustração fixa por formato');
