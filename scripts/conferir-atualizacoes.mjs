import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const { entries } = JSON.parse(read('data/historico-publicacoes.json'));
const casos = JSON.parse(read('data/casos.json'));
const noticias = JSON.parse(read('data/noticias.json'));
const window = {};
vm.runInNewContext(read('assets/updates.js'), { window, URLSearchParams });
const { create, date } = window.UPDATES;
const updates = create(entries, casos, noticias);
const routes = new Set([...casos.map(c => 'caso/' + c.id), ...noticias.map(n => 'noticia/' + n.id)]);
let total = 0;
for (const [key, item] of Object.entries(entries)) {
  for (const [i, event] of (item.events || []).entries()) {
    if (!event.nota || item.canonical) continue;
    assert(routes.has(key) && i > 0 && date(event.at), key);
    assert(['novidade','documento','correcao'].includes(event.nota.tipo) && event.nota.texto.trim(), key);
    total++;
  }
}
const links = query => [...updates.page(query).matchAll(/class="up-entry" href="\/([^?]+)\/\?trecho=([^"]+)"/g)];
assert.equal(links().length, total);
assert.equal(links('tipo=caso').length + links('tipo=noticia').length, total);
assert(links('tipo=caso').every(m => m[1].startsWith('caso/')));
assert(links('tipo=noticia').every(m => m[1].startsWith('noticia/')));
assert.equal(links('tipo=correcao').length, (updates.page().match(/up-type up-correcao/g) || []).length);
for (const [,key,id] of links()) {
  const html = read(key + '/index.html');
  assert(html.includes('assets/updates.js?'), key);
  const note = updates.notes(key, 'trecho=' + id);
  assert(note.includes('id="' + id + '"') && note.includes('/' + key + '/?trecho=' + id + '"'), key);
}
assert.equal(date('2026-12-08', true),'08/12/2026');
assert.equal(date('2026-12-02T01:21:03.507Z'), '01/12/2026');
assert.equal(create({}, [], []).home(), '');
const base = { at:'2026-12-01',description:'Registro' };
const a = {at:'2026-12-03',nota:{tipo:'novidade',texto:'<b>Teste</b>'}};
const b = {at:'2026-12-04',nota:{tipo:'correcao',texto:'Segunda nota'}};
const record = {registeredAt:base.at,events:[base,a,b,{at:'2026-12-06',description:'Só o título'}]};
const mock = create({'caso/a':record,'caso/b':{...record,canonical:'caso/a'},'caso/c':record}, [{id:'a'},{id:'b'}], []);
assert.equal((mock.home().match(/up-entry/g)||[]).length,1);
assert(mock.notes('caso/a').includes('Segunda nota'));
assert(mock.notes('caso/a','trecho=atualizacao-20261203-1').includes('<p>&lt;b&gt;Teste&lt;/b&gt;</p>'));
assert(!mock.notes('caso/b'));
assert(!mock.page().includes('/caso/c/'));
console.log(total + ' notas, ' + links('tipo=noticia').length + ' de notícias, ' + links('tipo=caso').length + ' de casos. Filtros, datas e links conferidos.');
