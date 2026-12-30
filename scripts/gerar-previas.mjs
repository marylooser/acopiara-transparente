// Gera as páginas de casos, notícias e seções, o mapa do site, o mapa de notícias e o feed RSS.
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const file = path => fileURLToPath(new URL(path, root));
const read = path => readFileSync(file(path), 'utf8').replace(/^\uFEFF/, '');
const catalog = path => JSON.parse(read(path));
const lf = text => text.replace(/\r\n/g, '\n');
const origin = 'https://' + read('CNAME').trim();
const template = read('index.html');
const metadata = /<!-- page-metadata:start -->[\s\S]*?<!-- page-metadata:end -->/;
const emptyMain = '<main id="main" tabindex="-1"></main>';
if (!metadata.test(template)) throw new Error('Bloco de metadados ausente em index.html.');
if (!template.includes(emptyMain)) throw new Error('Elemento principal vazio ausente em index.html.');

const illustrationScript = read('assets/illustrations.js');
const images = JSON.parse(illustrationScript.slice(illustrationScript.indexOf('{'), illustrationScript.lastIndexOf('}') + 1));
const crops = existsSync(file('img/busca/manifesto.json')) ? catalog('img/busca/manifesto.json') : {};
const summaries = catalog('data/resumos-busca.json');
const history = catalog('data/historico-publicacoes.json').entries;
const site = catalog('data/site.json');

const siteName = 'Acopiara Transparente';
const byline = 'Redação Acopiara Transparente';
const siteDescription = 'Casos, valores e documentos públicos sobre a gestão de Acopiara (CE), explicados para todo mundo.';
const instagram = 'https://www.instagram.com/siteacopiaratransparente';
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);
const normalize = value => String(value ?? '').replace(/\s+/g, ' ').trim();
const absolute = path => new URL(path, origin).href;
const jsonLd = value => '<script type="application/ld+json">' + JSON.stringify(value).replace(/</g, '\\u003c') + '</script>';
const paragraphs = value => [value].flat().filter(v => typeof v === 'string' && v.trim())
  .flatMap(v => v.split(/\n+/)).map(v => '<p>' + esc(normalize(v)) + '</p>').join('\n');

// Datas sem hora no histórico valem como início do dia em Acopiara.
const stamp = value => /^\d{4}-\d\d-\d\d$/.test(value) ? value + 'T00:00:00-03:00' : value;
const day = value => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza', dateStyle: 'short' })
  .format(new Date(stamp(value))).replace(/\/(\d\d)$/, '/20$1');

// Resumo próprio para busca, linha fina adequada ou primeiras frases completas.
function summaryOf(key, item) {
  if (summaries[key]) return normalize(summaries[key]);
  const options = [item.subtitulo, item.resumo, item.fato].map(normalize).filter(Boolean);
  const fit = options.find(text => text.length >= 90 && text.length <= 200);
  if (fit) return fit;
  const long = options.find(text => text.length > 200);
  if (!long) return options[0] || '';
  let summary = '';
  for (const sentence of long.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý])/)) {
    if (summary && (summary + ' ' + sentence).length > 200) break;
    summary = (summary + ' ' + sentence).trim();
  }
  return summary;
}

// Mesmas categorias de assets/scenes.js. A Câmara usa a ilustração da própria Câmara.
const categories = {
  'Saúde': 'saude', 'Educação': 'educacao', 'Habitação': 'habitacao', 'Cultura e eventos': 'cultura', 'Turismo': 'turismo',
  'Obras e infraestrutura': 'obras', 'Administração': 'administracao', 'Família e nomeações': 'familia',
  'Direitos do cidadão': 'direitos', 'Panorama': 'panorama', 'Jornadas': 'jornadas', 'Dinheiro': 'dinheiro'
};
const chamber = { src: 'img/editorial/camara-apuracao.webp', width: 1774, height: 887, alt: 'Ilustração editorial sobre a Câmara Municipal de Acopiara' };
function artworkOf(group, item) {
  const scene = item.cena || item.area;
  const artwork = images[group]?.[item.id] ||
    (scene === 'Câmara Municipal' ? chamber : images.categories[categories[scene]]) || images.cover;
  const files = crops[artwork.src]?.arquivos;
  return {
    alt: normalize(artwork.alt) || 'Ilustração editorial: ' + scene,
    main: absolute(files?.['16x9'] || artwork.src), path: files?.['16x9'] || artwork.src,
    width: files ? 1200 : artwork.width, height: files ? 675 : artwork.height,
    all: files ? Object.values(files).map(absolute) : [absolute(artwork.src)]
  };
}

const publisher = {
  '@type': 'NewsMediaOrganization', '@id': origin + '/#redacao', name: siteName, url: origin + '/',
  logo: { '@type': 'ImageObject', url: absolute('img/social-avatar-1024.png'), width: 1024, height: 1024 },
  sameAs: [instagram], publishingPrinciples: origin + '/editorial/', correctionsPolicy: origin + '/sobre/',
  areaServed: 'Acopiara, Ceará, Brasil'
};
const author = { '@type': 'Organization', name: byline, url: origin + '/sobre/' };

function head({ type, title, heading, description, url, image, published, modified, data }) {
  return ['<!-- page-metadata:start -->',
    '<title>' + esc(title) + '</title>',
    '<meta name="description" content="' + esc(description) + '">',
    '<link rel="canonical" href="' + esc(url) + '">',
    '<meta property="og:type" content="' + type + '">',
    '<meta property="og:locale" content="pt_BR">',
    '<meta property="og:site_name" content="' + siteName + '">',
    '<meta property="og:title" content="' + esc(heading) + '">',
    '<meta property="og:description" content="' + esc(description) + '">',
    '<meta property="og:url" content="' + esc(url) + '">',
    '<meta property="og:image" content="' + esc(image.main) + '">',
    '<meta property="og:image:width" content="' + image.width + '">',
    '<meta property="og:image:height" content="' + image.height + '">',
    '<meta property="og:image:alt" content="' + esc(image.alt) + '">',
    ...(published ? [
      '<meta property="article:published_time" content="' + esc(published) + '">',
      '<meta property="article:modified_time" content="' + esc(modified) + '">',
      '<meta name="author" content="' + byline + '">'] : []),
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="twitter:title" content="' + esc(heading) + '">',
    '<meta name="twitter:description" content="' + esc(description) + '">',
    '<meta name="twitter:image" content="' + esc(image.main) + '">',
    jsonLd({ '@context': 'https://schema.org', ...data }),
    '<!-- page-metadata:end -->'
  ].join('\n');
}
const page = (meta, body) => template.replace(metadata, () => meta)
  .replace(emptyMain, () => '<main id="main" tabindex="-1">\n' + body + '\n</main>');

const check = process.argv.includes('--check');
const pending = [];
function output(path, content, volatile = false) {
  if (existsSync(file(path)) && lf(read(path)) === lf(content)) return;
  // O mapa de notícias depende do dia em que é gerado, não só do catálogo.
  if (check) { if (!volatile || !existsSync(file(path))) pending.push(path); return; }
  mkdirSync(dirname(file(path)), { recursive: true });
  writeFileSync(file(path), content, 'utf8');
}

// O texto da matéria já vai no HTML. O aplicativo o substitui pela versão interativa ao carregar.
function articleBody(kind, item, article) {
  const m = item.materia || {}, thematic = item.estrutura_editorial?.grupos || [];
  const facts = (kind === 'caso' ? item.o_que_aconteceu : m.fatos_editoriais || [item.fato, ...(item.contexto || [])]) || [];
  const text = fact => paragraphs(String(fact).replace(/^[a-z]\) /, ''));
  const covered = thematic.length && thematic.reduce((sum, g) => sum + g.ate - g.de + 1, 0) === facts.length;
  const body = covered
    ? thematic.map(g => '<h2>' + esc(g.titulo) + '</h2>\n' + facts.slice(g.de, g.ate + 1).map(text).join('\n')).join('\n')
    : '<h2>Os fatos</h2>\n' + facts.map(text).join('\n');
  const sources = kind === 'caso' ? (item.fontes || []).map(f => [f.titulo, f.url])
    : [[item.veiculo, item.url], ...(item.documentos || []).map(d => [d.t, d.u])];
  const lead = kind === 'caso' ? item.resumo : item.subtitulo || item.fato;
  return [
    '<header class="casehead"><div class="wrap">',
    '<h1>' + esc(article.title) + '</h1>',
    '<p class="lead">' + esc(lead) + '</p>',
    '<p class="muted">Por <a href="/sobre/">' + byline + '</a>. Publicado em <time datetime="' + article.published + '">' + day(article.published) + '</time>.' +
      (day(article.modified) !== day(article.published) ? ' Atualizado em <time datetime="' + article.modified + '">' + day(article.modified) + '</time>.' : '') + '</p>',
    '</div></header>',
    '<div class="wrap casebody"><article class="prose materia">',
    '<img src="' + esc(article.image.path) + '" alt="' + esc(article.image.alt) + '" width="' + article.image.width + '" height="' + article.image.height + '" style="max-width:100%;height:auto">',
    paragraphs(m.intro),
    !covered && m.problema ? '<h2>O problema</h2>\n' + paragraphs(m.problema) : '',
    body,
    '<h2>Fontes</h2>\n<ul class="src">' + sources.filter(([t]) => t).map(([t, u]) =>
      '<li>' + (/^https?:\/\//i.test(u || '') ? '<a href="' + esc(u) + '" rel="noopener">' + esc(t) + '</a>' : esc(t)) + '</li>').join('') + '</ul>',
    '<p class="note">Indício não é condenação. As pessoas citadas podem se manifestar: veja <a href="/sobre/">como pedir correção</a>.</p>',
    '</article></div>'
  ].filter(Boolean).join('\n');
}

const articles = [];
for (const [kind, group] of [['caso', 'casos'], ['noticia', 'noticias']]) {
  const ids = new Set();
  for (const item of catalog('data/' + group + '.json')) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.id) || ids.has(item.id)) {
      throw new Error('Identificador inválido ou repetido no catálogo: ' + item.id);
    }
    ids.add(item.id);
    const key = kind + '/' + item.id, title = normalize(item.titulo), record = history[key];
    if (!title) throw new Error('Título ausente: ' + item.id);
    if (!record?.registeredAt) throw new Error('Data de registro ausente em historico-publicacoes.json: ' + key);
    const published = stamp(record.registeredAt), updated = stamp(record.updatedAt || record.registeredAt);
    const article = {
      key, kind, title, published, modified: Date.parse(updated) < Date.parse(published) ? published : updated,
      summary: summaryOf(key, item), url: origin + '/' + key + '/', image: artworkOf(group, item),
      section: item.area || item.cena || ''
    };
    articles.push(article);
    const meta = head({
      type: 'article', title: title + ' | ' + siteName, heading: title, description: article.summary, url: article.url,
      image: article.image, published, modified: article.modified,
      data: {
        '@type': 'NewsArticle', mainEntityOfPage: article.url, headline: title, description: article.summary,
        image: article.image.all, datePublished: published, dateModified: article.modified, author, publisher,
        articleSection: article.section || undefined, keywords: item.tags?.length ? item.tags : undefined,
        inLanguage: 'pt-BR', isAccessibleForFree: true
      }
    });
    output(key + '/index.html', page(meta, articleBody(kind, item, article)));
  }
}
const newest = [...articles].sort((a, b) => Date.parse(b.published) - Date.parse(a.published) || a.key.localeCompare(b.key));

// Seções com endereço próprio: os buscadores não seguem endereços com "#".
const cover = artworkOf('', { area: '' });
const listing = kind => '<ul class="src">' + newest.filter(a => a.kind === kind).map(a =>
  '<li><a href="/' + a.key + '/">' + esc(a.title) + '</a><br><span class="muted">' + day(a.published) + '. ' + esc(a.summary) + '</span></li>').join('\n') + '</ul>';
const sections = part => (site[part]?.secoes || []).map(s => '<h2>' + esc(s.titulo) + '</h2>\n' + paragraphs(s.paragrafos) +
  (s.lista ? '<ol>' + s.lista.map(x => '<li>' + esc(x) + '</li>').join('') + '</ol>' : '')).join('\n');
const contact = '<h2>Contato</h2>\n<p>Fale com a redação pelo <a href="' + instagram + '" rel="noopener">Instagram do portal</a>, inclusive para pedir correção ou direito de resposta.</p>';
const pages = [
  ['noticias', 'Notícias de Acopiara', 'Notícias sobre contratos, gastos, Câmara e serviços públicos de Acopiara (CE), com documentos e fontes para conferir.', 'CollectionPage', () => listing('noticia')],
  ['casos', 'Casos investigados em Acopiara', 'Investigações sobre o dinheiro público de Acopiara (CE), com valores, documentos, responsáveis e perguntas em aberto.', 'CollectionPage', () => listing('caso')],
  ['sobre', site.sobre?.titulo || 'Sobre o projeto', 'O que é o Acopiara Transparente, de onde vêm as informações, como os casos são classificados e como pedir correção.', 'AboutPage', () => sections('sobre') + '\n' + contact],
  ['editorial', site.editorial?.titulo || 'Linha editorial', 'Princípios, critérios de apuração e limites que orientam cada publicação do Acopiara Transparente.', 'WebPage', () => sections('editorial')]
];
for (const [path, title, description, type, body] of pages) {
  const url = origin + '/' + path + '/';
  output(path + '/index.html', page(
    head({ type: 'website', title: title + ' | ' + siteName, heading: title, description, url, image: cover,
      data: { '@type': type, name: title, description, url, inLanguage: 'pt-BR', publisher } }),
    '<section class="block"><div class="wrap prose"><h1>' + esc(title) + '</h1>\n<p class="lead">' + esc(description) + '</p>\n' + body() + '\n</div></section>'));
}

const xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
const latest = articles.reduce((max, a) => Date.parse(a.modified) > Date.parse(max) ? a.modified : max, articles[0].modified);
output('sitemap.xml', xml + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' +
  ['', 'noticias/', 'casos/'].map(p => '<url><loc>' + origin + '/' + p + '</loc><lastmod>' + latest + '</lastmod></url>').join('\n') + '\n' +
  ['sobre/', 'editorial/'].map(p => '<url><loc>' + origin + '/' + p + '</loc></url>').join('\n') + '\n' +
  newest.map(a => '<url><loc>' + a.url + '</loc><lastmod>' + a.modified + '</lastmod><image:image><image:loc>' + esc(a.image.main) + '</image:loc></image:image></url>').join('\n') +
  '\n</urlset>\n');

// O Google só aceita a marcação de notícia nos dois primeiros dias. Depois fica apenas o endereço.
const recent = a => { const age = Date.now() - Date.parse(a.published); return age >= 0 && age < 48 * 3600e3; };
const newsItems = newest.filter((a, i) => i < 20 || recent(a)).slice(0, 1000);
output('sitemap-noticias.xml', xml + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n' +
  newsItems.map(a => '<url><loc>' + a.url + '</loc>' + (recent(a) ? '<news:news><news:publication><news:name>' + siteName +
    '</news:name><news:language>pt</news:language></news:publication><news:publication_date>' + a.published +
    '</news:publication_date><news:title>' + esc(a.title) + '</news:title></news:news>' : '') + '</url>').join('\n') + '\n</urlset>\n', true);

const size = path => existsSync(file(path)) ? statSync(file(path)).size : 0;
const mime = path => path.endsWith('.webp') ? 'image/webp' : path.endsWith('.png') ? 'image/png' : 'image/jpeg';
output('feed.xml', xml + '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">\n<channel>\n' +
  '<title>' + siteName + '</title>\n<link>' + origin + '/</link>\n<description>' + esc(siteDescription) + '</description>\n<language>pt-BR</language>\n' +
  '<lastBuildDate>' + new Date(latest).toUTCString() + '</lastBuildDate>\n<atom:link href="' + origin + '/feed.xml" rel="self" type="application/rss+xml"/>\n' +
  '<image><url>' + absolute('img/social-avatar-1024.png') + '</url><title>' + siteName + '</title><link>' + origin + '/</link></image>\n' +
  newest.slice(0, 30).map(a => ['<item>', '<title>' + esc(a.title) + '</title>', '<link>' + a.url + '</link>', '<guid isPermaLink="true">' + a.url + '</guid>',
    '<pubDate>' + new Date(a.published).toUTCString() + '</pubDate>', '<dc:creator>' + byline + '</dc:creator>',
    ...(a.section ? ['<category>' + esc(a.section) + '</category>'] : []), '<description>' + esc(a.summary) + '</description>',
    '<enclosure url="' + esc(a.image.main) + '" length="' + size(a.image.path) + '" type="' + mime(a.image.path) + '"/>',
    '<media:content url="' + esc(a.image.main) + '" medium="image" type="' + mime(a.image.path) + '" width="' + a.image.width + '" height="' + a.image.height + '"><media:description>' + esc(a.image.alt) + '</media:description></media:content>',
    '</item>'].join('\n')).join('\n') + '\n</channel>\n</rss>\n');

output('robots.txt', 'User-agent: *\nAllow: /\n\nSitemap: ' + origin + '/sitemap.xml\nSitemap: ' + origin + '/sitemap-noticias.xml\n');

if (pending.length) {
  console.error('Arquivo ausente ou desatualizado:\n' + pending.join('\n'));
  process.exitCode = 1;
} else {
  console.log(articles.length + ' páginas de publicação ' + (check ? 'conferidas.' : 'geradas.'));
}
