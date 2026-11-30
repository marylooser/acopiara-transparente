import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8').replace(/^\uFEFF/, '');
const catalog = path => JSON.parse(read(path));
const origin = 'https://' + read('CNAME').trim();
const template = read('index.html');
const metadata = /<!-- page-metadata:start -->[\s\S]*?<!-- page-metadata:end -->/;
if (!metadata.test(template)) throw new Error('Bloco de metadados ausente em index.html.');

const illustrationScript = read('assets/illustrations.js');
const images = JSON.parse(illustrationScript.slice(illustrationScript.indexOf('{'), illustrationScript.lastIndexOf('}') + 1));
const siteName = 'Acopiara Transparente';
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);
const normalize = value => String(value ?? '').replace(/\s+/g, ' ').trim();
const check = process.argv.includes('--check');
let count = 0;
const pending = [];
for (const [kind, file] of [['caso', 'casos'], ['noticia', 'noticias']]) {
  const ids = new Set();
  for (const item of catalog('data/' + file + '.json')) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.id) || ids.has(item.id)) {
      throw new Error('Identificador inválido ou repetido no catálogo: ' + item.id);
    }
    ids.add(item.id);
    const article = normalize(item.titulo);
    if (!article) throw new Error('Título ausente: ' + item.id);
    const title = article + ' | ' + siteName;
    const description = normalize(item.subtitulo || item.resumo || item.fato);
    const artwork = images[file]?.[item.id] || images.cover;
    const image = new URL(artwork.src, origin).href;
    const homepage = origin + '/';
    const url = homepage + kind + '/' + item.id + '/';
    const head = [
      '<!-- page-metadata:start -->',
      '<title>' + esc(title) + '</title>',
      '<meta name="description" content="' + esc(description) + '">',
      '<link rel="canonical" href="' + esc(url) + '">',
      '<meta property="og:type" content="article">',
      '<meta property="og:locale" content="pt_BR">',
      '<meta property="og:site_name" content="' + siteName + '">',
      '<meta property="og:title" content="' + esc(title) + '">',
      '<meta property="og:description" content="' + esc(description) + '">',
      '<meta property="og:url" content="' + esc(url) + '">',
      '<meta property="og:image" content="' + esc(image) + '">',
      '<meta property="og:image:alt" content="' + esc(artwork.alt) + '">',
      '<meta name="twitter:card" content="summary_large_image">',
      '<meta name="twitter:title" content="' + esc(title) + '">',
      '<meta name="twitter:description" content="' + esc(description) + '">',
      '<meta name="twitter:image" content="' + esc(image) + '">',
      '<!-- page-metadata:end -->'
    ].join('\n');
    const page = template.replace(metadata, () => head);
    const relative = kind + '/' + item.id + '/index.html';
    const target = fileURLToPath(new URL(relative, root));
    if (!existsSync(target) || read(relative).replace(/\r\n/g, '\n') !== page.replace(/\r\n/g, '\n')) {
      if (check) pending.push(relative);
      else {
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, page, 'utf8');
      }
    }
    count++;
  }
}
if (pending.length) {
  console.error('Prévia ausente ou desatualizada:\n' + pending.join('\n'));
  process.exitCode = 1;
} else {
  console.log(count + ' páginas de publicação ' + (check ? 'conferidas.' : 'geradas.'));
}
