(function () {
  const $ = (s, el) => (el || document).querySelector(s), $$ = (s, el) => [...(el || document).querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const brl = v => v == null ? '' : 'R$ ' + Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
  const valorLegivel = s => String(s ?? '').replace(/(\d+(?:[.,]\d+)?)\s+mi\b/g, (m, n) => n + (Number(n.replace(',', '.')) === 1 ? ' milhão' : ' milhões'));
  const nb = s => esc(valorLegivel(s)).replace(/R\$ /g, () => 'R$\u00a0').replace(/(\d) (h|km|mil)\b/g, (m, a, u) => a + '\u00a0' + u);
  const summaryValue = s => String(s).replace(/\s+(milhões|milhão)\b/i, '\n$1');
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const ic = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const SITE = 'acopiaratransparente.com.br';
  const articleRoute = /^(?:caso|noticia)\/[a-z0-9-]+$/;
  // Seções que também têm página própria, para os buscadores.
  const pageRoute = /^(?:casos|noticias|sobre|editorial)$/;
  const mq = matchMedia('(max-width: 760px)'); let M = mq.matches;
  let updates;
  let CASOS = [], X = {}, NOT = [], PERF = [], DIN = {}, PROC = [], HISTORICO = {};
  let INDICADORES = [], EXECUCAO = null, DIARIAS_PAGAS = null, ENVOLVIDOS = {};
  const stCls = s => s === 'comprovado' ? 'st-comprovado' : s === 'em juízo' ? 'st-juizo' : 'st-indicio';
  const stChip = s => `<span class="chip ${stCls(s)}">${esc(s || 'indício a apurar')}</span>`;
  const per = p => p ? CARDS.fmtPer(p) : '';
  const fmtData = d => { if (!d) return ''; const [y, m, dd] = d.split('-'); return dd ? `${dd}/${m}/${y}` : m ? `${m}/${y}` : y; };
  const main = $('#main');
  let layerTrigger = null, renderedRoute, loaded = false;
  const cenaKey = a => window.SCENES && SCENES.IMG[a];
  const img = (a, cls) => SCENES.get(a);
  const toast = t => { const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2600); };

  document.body.classList.toggle('m', M);
  const j = u => fetch(u, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
  Promise.all([
    j('data/casos.json'), j('data/site.json'), j('data/noticias.json'), j('data/perfis.json'),
    j('data/dinheiro.json'), j('data/processos.json'), j('data/perfis-complementares.json'),
    PUBLICATIONS.loadHistory(), j('data/execucao-dos-casos.json'), j('data/diarias-pagas.json'), j('data/envolvidos.json')
  ]).then(([c, x, n, p, d, pr, profiles, history, execution, diarias, envolvidos]) => {
    ENVOLVIDOS = envolvidos || {};
    HISTORICO = history?.entries || {};
    window.PROFILES?.set(profiles || []);
    DIN = d || {}; PROC = pr || [];
    CASOS = c || []; X = x || {}; NOT = (n || []).sort((a, b) => b.data.localeCompare(a.data)); PERF = p || [];
    updates = window.UPDATES?.create(HISTORICO, CASOS, NOT, !!history?.entries);
    EXECUCAO = resumirExecucao(execution, c);
    DIARIAS_PAGAS = diarias;
    INDICADORES = indicadoresInicio(c, n, pr, X.dinheiro);
    loaded = true;
    $('#footdoodle').innerHTML = SCENES.footer(); route(); animate($('.foot'));
  });
  $('.skip').addEventListener('click', event => {
    event.preventDefault();
    main.focus();
    main.scrollIntoView();
  });
  // A navegação interna usa um único histórico, sem recarregar o documento
  // ao sair de uma matéria por um link #/ (o HTML tem <base href="/">).
  function navigationTarget(pathname, search, hash, raw) {
    const path = pathname.replace(/^\/|\/(?:index\.html)?$/g, '');
    if (raw.startsWith('#/') || /^#(?:caso|noticia)\//.test(raw)) {
      const route = raw.replace(/^#\/?/, '');
      const [name, ...query] = route.split('?');
      return articleRoute.test(name) ? '/' + name + '/' + (query.length ? '?' + query.join('?') : '') : '/#/' + route;
    }
    if (articleRoute.test(path) || pageRoute.test(path)) return '/' + path + '/' + search + hash;
    return null;
  }
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    if (!loaded || !link || link.target || link.hasAttribute('download') || link.origin !== location.origin) return;
    const raw = link.getAttribute('href') || '';
    // Âncoras de seção e links manipulados pelo próprio componente permanecem nativos.
    const target = navigationTarget(link.pathname, link.search, link.hash, raw);
    if (target === null) return;
    event.preventDefault();
    if (target !== location.pathname + location.search + location.hash) {
      history.pushState(null, '', target);
    }
    route();
  });
  window.addEventListener('hashchange', () => route());
  window.addEventListener('popstate', () => route());
  mq.addEventListener ? mq.addEventListener('change', e => { M = e.matches; document.body.classList.toggle('m', M); route(true); }) : 0;

  /* ---------- roteador ---------- */
  function route(keep) {
    if (!loaded) return;
    const publishedPath = location.pathname.replace(/^\/|\/(?:index\.html)?$/g, '');
    const directArticle = articleRoute.test(publishedPath) || pageRoute.test(publishedPath);
    const fromHash = location.hash.startsWith('#/') ||
      (/^#(?:caso|noticia)\//.test(location.hash)) ||
      (!directArticle && location.hash !== '#main' && Boolean(location.hash));
    const h = fromHash ? location.hash.replace(/^#\/?/, '') : directArticle ? publishedPath + location.search : '';
    const [path, qs] = h.split('?'); const [p, ...rest] = path.split('/');
    let a;
    try { a = decodeURIComponent(rest.join('/') || ''); } catch (_) { a = ''; }
    const canonical = HISTORICO[p + '/' + a]?.canonical;
    if (typeof canonical === 'string' && articleRoute.test(canonical) && canonical !== p + '/' + a) {
      history.replaceState(null, '', '/' + canonical + '/' + (qs ? '?' + qs : ''));
      return route(keep);
    }
    const published = p === 'caso' ? CASOS.find(item => item.id === a) : p === 'noticia' ? NOT.find(item => item.id === a) : null;
    if (published && fromHash) {
      history.replaceState(null, '', '/' + p + '/' + a + '/' + (qs ? '?' + qs : location.search));
    } else if (fromHash && directArticle) {
      history.replaceState(null, '', '/' + location.search + location.hash);
    }
    if (keep !== true && renderedRoute === h) return;
    const current = p === 'caso' ? 'casos' : p === 'noticia' ? 'noticias' : (p === 'pessoa' || p === 'diarias') ? 'pessoas' : p;
    $$('.nav a,.tabbar [data-r]').forEach(n => {
      const on = n.getAttribute('href') === '#/' + current;
      n.classList.toggle('on', on);
      if (on) n.setAttribute('aria-current', 'page'); else n.removeAttribute('aria-current');
    });
    $$('.tabbar [data-r]').forEach(n => n.classList.toggle('on', n.dataset.r === p || (p === 'caso' && n.dataset.r === 'casos') || (p === 'noticia' && n.dataset.r === 'noticias')));
    closeLayer($('#sheet'), false); closeLayer($('#modal'), false); document.body.classList.remove('has-mbar');
    const v = { '': home, casos, caso: () => caso(a, qs), noticias, noticia: () => noticia(a, qs), atualizacoes: () => updates?.page(qs) || '<div class="wrap block"><h1>Atualizações</h1><p>Recarregue a página para consultar as notas.</p></div>', 'linha-do-tempo': tempo, dinheiro, pessoas, diarias: () => DIARIAS.render(DIARIAS_PAGAS), pessoa: () => pessoa(a), fiscalize, direitos, denuncie, sobre, processos, editorial, acervo, busca: () => { setTimeout(() => openSearch(new URLSearchParams(qs || '').get('q') || ''), 0); return home(); } }[p] || home;
    if (p === 'noticias' && main.dataset.page !== 'noticias') newsTagsExpanded = false;
    main.dataset.page = p || 'inicio';
    // Nunca conservar a matéria anterior quando o renderizador falha.
    try {
      main.innerHTML = v();
      renderedRoute = h;
    } catch (error) {
      console.error('Erro ao renderizar rota', h, error);
      renderedRoute = null;
      const back = p === 'caso' ? 'casos' : p === 'noticia' ? 'noticias' : '';
      main.innerHTML = '<section class="block"><div class="wrap"><h1>Não foi possível abrir esta página</h1>' + (published ? '<p>' + esc(published.titulo) + '</p>' : '') + '<p>Tente novamente ou volte à lista.</p><button class="btn ghost" data-retry-route>Recarregar página</button> <a href="#/' + back + '">Voltar à lista</a></div></section>';
      $('[data-retry-route]', main).onclick = () => route(true);
    }
    if (keep !== true) { window.scrollTo({ top: 0, behavior: 'instant' }); main.focus({ preventScroll: true }); }
    if (renderedRoute === h) {
      try { after(p, a, qs); } catch (error) { console.error('Erro em controles da rota', h, error); }
    }
    animate(main);
    $('#footdoodle').innerHTML = SCENES.footer(); animate($('.foot'));
    const heading = $('h1', main)?.textContent || 'Acopiara Transparente';
    document.title = published ? published.titulo + ' | Acopiara Transparente' : heading.slice(0, 70) + (p ? ' · Acopiara Transparente' : '');
  }

  /* Informação e documentos ficam legíveis desde o primeiro quadro. */
  function animate(root) {
    root.classList.add('in');
    $$('svg.cena,.cena-img,svg.draw,.pr,.chart,.tl,.mk', root).forEach(el => el.classList.add('in'));
    $$('[data-n]', root).forEach(b => {
      const value = (b.dataset.pre || '') + Number(b.dataset.n).toLocaleString('pt-BR', {
        minimumFractionDigits: +b.dataset.dec || 0, maximumFractionDigits: +b.dataset.dec || 0
      }) + (b.dataset.suf || '');
      b.textContent = b.classList.contains('summary-value') ? summaryValue(value) : value;
    });
    window.READING_MOTION?.scan(root);
  }

  /* ---------- gráficos (SVG, cores do tema) ---------- */
  const fmtN = v => v >= 1e6 ? 'R$\u00a0' + (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + (v === 1e6 ? ' milhão' : ' milhões') : v >= 1e4 ? 'R$\u00a0' + Math.round(v / 1e3).toLocaleString('pt-BR') + '\u00a0mil' : 'R$\u00a0' + Math.round(v).toLocaleString('pt-BR');
  function chartBars(g) {
    const d = g.dados, mx = Math.max(...d.map(x => x[1])), money = g.moeda !== false && mx > 999;
    return `<figure class="chart"><figcaption>${esc(g.titulo)}</figcaption><div class="hbars">${d.map((x, i) => `<div class="hb"><span class="hlab">${esc(x[0])}</span><div class="bar ${i === 0 && g.destaque ? '' : ''}"><i style="width:${(100 * x[1] / mx).toFixed(1)}%;--d:${(i * .08).toFixed(2)}s"></i></div><b>${money ? fmtN(x[1]) : Number(x[1]).toLocaleString('pt-BR')}</b></div>`).join('')}</div>${g.fonte ? `<p class="cf">${esc(g.fonte)}</p>` : ''}</figure>`;
  }
  function chartLine(g, series) {
    // series: [{nome, cor, pts:[[label,val]]}]
    const W = M ? 420 : 760, H = M ? 240 : 260, pl = 54, pr = 12, pt = 16, pb = 34, labs = series[0].pts.map(p => p[0]), n = labs.length;
    const all = series.flatMap(s => s.pts.map(p => p[1])).filter(v => v != null), mn = g.zero ? 0 : Math.min(...all) * .97, mx = Math.max(...all) * 1.03;
    const x = i => pl + i * (W - pl - pr) / Math.max(1, n - 1), y = v => pt + (1 - (v - mn) / (mx - mn || 1)) * (H - pt - pb);
    const fmtv = v => g.dec ? v.toLocaleString('pt-BR', { minimumFractionDigits: g.dec, maximumFractionDigits: g.dec }) : Math.round(v).toLocaleString('pt-BR');
    const grid = [0, .25, .5, .75, 1].map(f => { const v = mn + (mx - mn) * f; return `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${pl - 6}" y="${y(v) + 4}" text-anchor="end">${fmtv(v)}</text>`; }).join('');
    const step = Math.ceil(n / 9), xl = labs.map((l, i) => i % step === 0 || i === n - 1 ? `<text x="${x(i)}" y="${H - 10}" text-anchor="middle">${esc(l)}</text>` : '').join('');
    const lines = series.map(s => { const pts = s.pts.map((p, i) => p[1] == null ? null : [x(i), y(p[1])]).filter(Boolean); return `<polyline class="ln" style="stroke:${s.cor}" points="${pts.map(p => p.join(',')).join(' ')}"/>${pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3" style="fill:${s.cor}"/>`).join('')}`; }).join('');
    return `<figure class="chart"><figcaption>${esc(g.titulo)}</figcaption><div class="legend">${series.map(s => `<span><i style="background:${s.cor}"></i>${esc(s.nome)}</span>`).join('')}</div><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(g.titulo)}">${grid}${lines}${xl}</svg>${g.fonte ? `<p class="cf">${esc(g.fonte)}</p>` : ''}</figure>`;
  }
  function chart(g) {
    if (!g) return '';
    if (g === 'combustivel') return chartComb();
    if (g.tipo === 'linha') return chartLine(g, [{ nome: g.serie || 'valor', cor: 'var(--verde)', pts: g.dados }]);
    return chartBars(g);
  }
  function chartComb() {
    const s = (DIN.combustivel || []).filter(r => r.prod === 'DIESEL S10'); if (!s.length) return '';
    const MS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'], lb = r => MS[+r.mes.slice(5) - 1] + '/' + r.mes.slice(2, 4);
    return chartLine({ titulo: 'Diesel: preço por litro pago pela Prefeitura × preço médio nos postos de Iguatu (ANP)', dec: 2, fonte: 'Fontes: notas fiscais informadas ao TCE-CE (SIM) e levantamento de preços da ANP. Elaboração própria.' }, [{ nome: 'Prefeitura de Acopiara', cor: 'var(--alerta)', pts: s.map(r => [lb(r), r.pago_medio]) }, { nome: 'Postos de Iguatu (bomba)', cor: 'var(--azul)', pts: s.map(r => [lb(r), r.iguatu]) }]);
  }
  const brlAud = v => 'R$\u00a0' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function financialSummary(v) {
    if (!v) return '';
    return `<dl class="financial-summary">${[['bruto','Empenhado bruto'],['anulado','Anulado'],['liquido','Empenhado líquido'],['pago','Pago, sem estornos']].map(([k,t]) => `<div><dt>${t}</dt><dd>${brlAud(v[k])}</dd></div>`).join('')}</dl>`;
  }
  function financialDetail(v) {
    if (!v) return '';
    return `<details class="financial-detail"><summary><b>${brlAud(v.liquido)}</b><span>Empenhado líquido · ver composição</span></summary><dl><dt>Bruto</dt><dd>${brlAud(v.bruto)}</dd><dt>Anulado</dt><dd>${brlAud(v.anulado)}</dd><dt>Pago, sem estornos</dt><dd>${brlAud(v.pago)}</dd></dl></details>`;
  }
  function reviewNotes(item) {
    return item.conferencia?.length ? `<section class="review-note" aria-label="Conferência documental"><h3>O que foi conferido e o que ainda falta</h3>${item.conferencia.map(t => `<p>${esc(t)}</p>`).join('')}</section>` : '';
  }
  function serieCaso(c) {
    if (!c.serie || !c.serie.meses?.length) return '';
    const MS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    const ms = c.serie.meses, tot = ms.reduce((a, b) => a + b[1], 0), mx = Math.max(...ms.map(m => m[1]));
    return `<h2>O dinheiro mês a mês</h2><p>Empenhos líquidos após as anulações parciais deste recorte, segundo os registros do SIM/TCE-CE. Total: <b>${brl(tot)}</b>.</p>
      <figure class="chart"><figcaption>Empenhos líquidos por mês (R$)</figcaption><div class="vbars">${ms.map((m, i) => `<div class="vb" title="${esc(m[0])}: ${brl(m[1])}"><i style="height:${(100 * m[1] / mx).toFixed(1)}%;--d:${(i * .03).toFixed(2)}s"></i><span>${MS[+m[0].slice(5) - 1]}<br>${m[0].slice(2, 4)}</span></div>`).join('')}</div>
      ${c.serie.por_empresa?.length > 1 ? `<div class="hbars" style="margin-top:16px">${c.serie.por_empresa.map(p => `<div class="hb"><span class="hlab">${esc(p[0])}</span><div class="bar"><i style="width:${(100 * p[1] / c.serie.por_empresa[0][1]).toFixed(1)}%"></i></div><b>${fmtN(p[1])}</b></div>`).join('')}</div>` : ''}
      <p class="cf">Fonte: TCE-CE, Sistema de Informações Municipais (SIM), empenhos de jan./2025 a set./2026, excluídas as notas totalmente anuladas e descontadas as anulações parciais até 30/09/2026.</p></figure>`;
  }

  function papeisBloco(item) {
    const rows = ENVOLVIDOS[item.id];
    if (!rows?.length) return '';
    return tabela([['Papel neste caso ou notícia', 'Pessoa, empresa ou órgão identificado'], ...rows]);
  }
  function agentesBloco(nomes, titulo) {
    const ps = (nomes || []).map(n => PERF.find(p => norm(p.nome) === norm(n)) || { nome: n, cargo: '' });
    if (!ps.length) return '';
    return `<h2>${titulo || 'Agentes públicos envolvidos'}</h2><div class="grid ${M ? '' : 'g2'}">${ps.map(p => `<a class="card agente" href="#/pessoa/${encodeURIComponent(p.nome)}"><div class="body"><div class="perfil">${avatar(p)}<div><h3 style="font-size:17px">${esc(p.nome)}</h3><div class="meta" style="margin-top:6px">${esc(p.cargo || '')}</div></div></div>${p.historico?.length ? `<p style="margin-top:12px;font-size:14px">${esc(p.historico[p.historico.length - 1])}</p>` : ''}${p.gestao ? `<p style="font-size:14px"><b>${fmtN(p.gestao.total)}</b> empenhos líquidos na unidade sob sua gestão</p>` : ''}</div></a>`).join('')}</div>`;
  }
  function ordenadoresBloco(c) {
    const o = c.serie && c.serie.ordenadores; if (!o || !o.length) return '';
    return `<h2>Quem respondia pelas despesas</h2><p>Gestores das secretarias na data de cada empenho deste caso, segundo o cadastro que a Prefeitura envia ao Tribunal de Contas. O quadro identifica o gestor associado a cada nota. As assinaturas de autorização e de ateste constam dos atos correspondentes.</p>${tabela([['Secretaria', 'Gestor(a) na data do empenho', 'Empenhado líquido'], ...o.map(r => [r[0], r[1], brl(r[2])])])}<p class="muted" style="font-size:13px;margin-top:8px">${o.map(r => PERF.find(p => norm(p.nome) === norm(r[1])) ? `<a href="#/pessoa/${encodeURIComponent(PERF.find(p => norm(p.nome) === norm(r[1])).nome)}">Perfil de ${esc(PROFILES.displayName(r[1]))} →</a>` : '').filter(Boolean).join(' · ')}</p>`;
  }

  function recorteFigura(r, k) {
    return `<figure class="evid"><img loading="lazy" src="${esc(r.img)}" alt="Trecho do documento: ${esc(r.legenda)}" data-zoom="${esc(r.img)}"><figcaption><span class="tag">Documento ${k + 1}</span>${esc(r.legenda)}<br><span class="muted">${esc(r.doc || '')}</span>${r.url ? ` · <a href="${esc(r.url)}" target="_blank" rel="noopener">abrir a fonte ↗</a>` : ''}</figcaption></figure>`;
  }

  function recortesBloco(item) {
    const figures = (item.recortes || []).map((r, k) => Number.isInteger(r.apos) ? "" : recorteFigura(r, k)).join("");
    return figures ? '<h2>O que dizem os documentos</h2><p class="muted">Recortes das fontes originais, com os trechos relevantes destacados. Toque na imagem para ampliar.</p>' + figures : '';
  }


  // Trechos da transmissão original, por notícia e posição em "Os fatos".
  // Sem iframe ou comunicação com o YouTube até que o leitor escolha reproduzir.
  const VIDEO_TRECHOS = {
    'sessao-camara-mcmv-01-12-2026': [
      { apos: 1, inicio: 1924, fim: 2153, titulo: 'Tiago do Umari · teto de renda e classificação', tempo: '32:04–35:53' },
      { apos: 2, inicio: 1246, fim: 1437, titulo: 'Jeffinho · iniciativa da Câmara e fiscalização da seleção', tempo: '20:46–23:57' },
      { apos: 3, inicio: 1707, titulo: 'Sheila · orientação para procurar a STDS', tempo: 'a partir de 28:27' },
      { apos: 4, inicio: 2596, titulo: 'Deliberação sobre o projeto do Código de Ética', tempo: 'a partir de 43:16' }
    ],
    'codigo-etica-parlamentar-acopiara-2026': [
      { apos: 3, inicio: 2652, titulo: 'Anúncio da aprovação do projeto do Código de Ética', tempo: 'a partir de 44:12' }
    ],
    'sessao-camara-35a-dezembro-2026': [
      { apos: 1, inicio: 352, titulo: 'Leitura do requerimento sobre as quatro ladeiras', tempo: 'a partir de 05:52' },
      { apos: 4, inicio: 2652, titulo: 'Anúncio da aprovação do projeto do Código de Ética', tempo: 'a partir de 44:12' },
      { apos: 6, inicio: 950, titulo: 'Mundoca · cobrança sobre São Paulinho', tempo: 'a partir de 15:50' },
      { apos: 6, inicio: 1096, titulo: 'Mundoca · cobrança sobre calçamento e esgoto', tempo: 'a partir de 18:16' },
      { apos: 6, inicio: 3021, fim: 3208, titulo: 'Respostas e contrapontos sobre São Paulinho', tempo: '50:21–53:28' },
      { apos: 8, inicio: 1924, fim: 2153, titulo: 'Tiago do Umari · cobrança sobre as 40 casas', tempo: '32:04–35:53' }
    ]
  };
  function videoTrechoFigura(v) {
    const id = /^[a-zA-Z0-9_-]{11}$/.test(v.video || '') ? v.video : 'AQw9uy5Vn1Y';
    const embed = 'https://www.youtube-nocookie.com/embed/' + id + '?start=' + v.inicio + (Number.isInteger(v.fim) ? '&end=' + v.fim : '') + '&hl=pt-BR&playsinline=1&rel=0&autoplay=1';
    const original = 'https://www.youtube.com/watch?v=' + id + '&t=' + v.inicio + 's';
    return `<figure class="box video-trecho" style="margin:16px 0;padding:16px"><figcaption><span class="tag">Vídeo oficial · ${esc(v.data || "01/12/2026")}</span><p style="margin:8px 0 4px"><b>${esc(v.titulo)}</b></p><p class="muted" style="font-size:14px;margin:0 0 12px">Câmara Municipal de Acopiara · ${esc(v.tempo)}</p></figcaption><div data-video-slot><button type="button" class="btn ghost block" data-video-embed="${esc(embed)}" data-video-title="${esc(v.titulo)}">▶ Reproduzir trecho nesta página</button><p class="muted" style="font-size:13px;margin:6px 0 0">Ao reproduzir, o player do YouTube será carregado (serviço externo).</p></div><p style="margin:12px 0 0;font-size:14px"><a href="${esc(original)}" target="_blank" rel="noopener noreferrer">Abrir este minuto no YouTube ↗</a> · <a href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener noreferrer">Sessão completa ↗</a></p></figure>`;
  }
  function videosTrechos(item, i) {
    return [...(VIDEO_TRECHOS[item.id] || []), ...(item.videos || [])].filter(v => v.apos === i).map(videoTrechoFigura).join('');
  }

  function fatosComRecortes(item, trechos) {
    return trechos.map((trecho, i) => {
      const texto = /^[a-z]\) /.test(trecho) ? `<h4 class="sub">${esc(trecho.slice(3))}</h4>` : chunk(trecho).map(p => `<p>${esc(p)}</p>`).join("");
      const figuras = (item.recortes || []).map((r, k) => r.apos === i ? recorteFigura(r, k) : "").join("");
      return texto + figuras + videosTrechos(item, i);
    }).join("");
  }

  function capturasBloco(item) {
    if (!item.capturas?.length) return '';
    const figuras = item.capturas.map(registro => {
      const imagem = registro.img ? `<img loading="lazy" src="${esc(registro.img)}" alt="Captura de ${esc(registro.conta)} em ${esc(registro.data)}" data-zoom="${esc(registro.img)}"${registro.formato === 'paisagem' ? ' class="cap-paisagem"' : ''}>` : '';
      return `<figure class="cap">${imagem}<figcaption><span class="tag">${esc(registro.tema)} · ${esc(registro.data)}</span><b>${esc(registro.conta)}</b><p>${esc(registro.resumo)}</p><a href="${esc(registro.url)}" target="_blank" rel="noopener">Ver a publicação original ↗</a></figcaption></figure>`;
    }).join('');
    const contexto = item.capturas_contexto ? `<p>${esc(item.capturas_contexto)}</p>` : '';
    return `<h2>Registros das redes sociais</h2>${contexto}<div class="caps">${figuras}</div>`;
  }
  function leituraBloco(c) { return c.leitura_dados?.length ? `<h2>O que os dados do Tribunal de Contas mostram</h2>${c.leitura_dados.map(p => `<p>${esc(p)}</p>`).join('')}` : ''; }
  function sociosBloco(c) {
    if (!c.socios?.length) return '';
    return `<h2>Quem são os donos das empresas</h2><p>Quadro de sócios na Receita Federal (consulta pública de 26/11/2026). Ter sócio citado aqui não é irregularidade; serve para conferir vínculos com a Prefeitura.</p><div class="grid ${M ? '' : 'g2'}">${c.socios.map(s => `<div class="box"><h4>${esc(s.empresa)}</h4><div class="nums"><div><span>CNPJ</span><b>${esc(s.cnpj)}</b></div><div><span>Sede</span><b>${esc(s.cidade)}</b></div><div><span>Aberta em</span><b>${fmtData(s.abertura)}</b></div></div><p style="font-size:14px;margin:12px 0 6px"><b>Atividade:</b> ${esc(s.atividade || '')}</p><p style="font-size:14px;margin:0"><b>Sócios:</b> ${esc(s.socios.join('; ') || 'não informado')}</p></div>`).join('')}</div>`;
  }
  function empenhosBloco(c) {
    if (!c.empenhos?.length) return '';
    const rows = c.empenhos;
    return `<h2>Os empenhos, um a um</h2><p>${rows.length} registros vinculados ao recorte deste caso. Reserva orçamentária, anulação e pagamento são etapas diferentes; os valores abaixo as distinguem.</p>${financialSummary(c.financeiro)}
      <label class="muted" for="ef">Filtrar registros</label><input id="ef" type="search" placeholder="Fornecedor, secretaria, objeto…" style="width:100%;margin:12px 0">
      <div id="el">${tabela([['Data','Fornecedor','Secretaria','Gestor(a)','Composição do registro','Forma','Objeto declarado'], ...rows.map(r => [fmtData(r[0]),r[1],r[2],r[3],`Líquido: ${brlAud(r[8] ?? r[4])}; bruto: ${brlAud(r[4])}; anulado: ${brlAud(r[7] || 0)}; pago: ${brlAud(r[9] || 0)}`,r[5],r[6]])],{id:'etb',data:1,lim:10})}</div>
      <p class="note">Fonte: SIM/TCE-CE. Notas do recorte publicado, anulações até 30/09/2026 e pagamentos válidos ligados às mesmas notas. Uma anulação não é prova de prejuízo; pode corresponder a ajuste de fonte ou relançamento.</p>`;
  }
  function relacionadosBloco(c) {
    const r = (c.relacionados || []).map(id => CASOS.find(x => x.id === id)).filter(Boolean); if (!r.length) return '';
    return `<h2>Leia também</h2><p>Casos com as mesmas pessoas, empresas ou área.</p>${list(r, cardCaso, 'g2')}`;
  }
  function conferirBloco(c) {
    const tipos = [...new Set((c.fontes || []).map(f => norm(f.tipo || '')))].join(' ');
    const passos = [];
    if (/diario|dom|oficial/.test(tipos) || true) passos.push(['Diário Oficial dos Municípios', 'Pesquise "Acopiara" e o nome da empresa ou o número do contrato para ver o extrato, o edital e os aditivos.', 'https://www.diariomunicipal.com.br/aprece/']);
    if (c.empenhos?.length) passos.push(['TCE-CE: despesas', 'Abra o portal, escolha Acopiara e o ano, e pesquise pelo nome do recebedor para ver cada empenho e pagamento.', 'https://municipios-transparencia.tce.ce.gov.br/']);
    passos.push(['PNCP', 'Toda contratação deve estar no Portal Nacional. Pesquise "Acopiara" e confira se o contrato está publicado.', 'https://pncp.gov.br/app/editais?q=Acopiara']);
    if (c.socios?.length) passos.push(['Receita Federal (CNPJ)', 'Consulte o cartão CNPJ e o quadro de sócios da empresa.', 'https://solucoes.receita.fazenda.gov.br/servicos/cnpjreva/cnpjreva_solicitacao.asp']);
    if (/saude|cnes/.test(norm(c.area + tipos))) passos.push(['CNES', 'Veja em quais unidades cada profissional está registrado e quantas horas declara.', 'https://cnes.datasus.gov.br/pages/profissionais/consulta.jsp']);
    return `<h2>Como conferir este caso</h2><ol class="q">${passos.map(p => `<li><b>${esc(p[0])}:</b> ${esc(p[1])} <a href="${esc(p[2])}" target="_blank" rel="noopener">Abrir ↗</a></li>`).join('')}</ol>`;
  }



  /* ---------- PROCESSOS ---------- */
  function processos() {
    const s = PROC.filter(p => p.sensivel).length;
    const card = p => `<article class="proc${p.sensivel ? ' sens' : ''}" data-s="${p.sensivel ? 1 : 0}" data-t="${esc(norm(JSON.stringify(p)))}">
      <div class="ph"><span class="chip">${esc(p.classe)}</span>${p.sensivel ? '<span class="chip st-sens">Sensível</span>' : ''}<span class="chip">${esc(p.situacao)}</span></div>
      <h3>${esc(p.tema)}</h3><p class="pn">${esc(p.n)} · ${esc(p.orgao)}</p>
      <dl><dt>Quem propôs</dt><dd>${esc(p.autor)}</dd><dt>Contra quem</dt><dd>${esc(p.reus)}</dd></dl>
      ${p.sensivel ? `<p class="aviso">${esc(p.motivo)}</p>` : ''}
      ${p.marcos?.length ? `<div class="tl">${p.marcos.map(m => `<div class="ev"><time>${/^\d{4}-\d{2}-\d{2}$/.test(m[0]) ? fmtData(m[0]) : esc(m[0])}</time><span>${esc(m[1])}</span></div>`).join('')}</div>` : ''}
      ${p.casos?.length ? `<p class="plinks">${p.casos.map(id => { const c = CASOS.find(x => x.id === id); return c ? `<a href="/caso/${id}/">${esc(c.titulo.split(':')[0])} →</a>` : ''; }).join('')}</p>` : ''}</article>`;
    return `<section class="block"><div class="wrap"><div class="kicker">Processos em andamento</div><h1>O que já está na Justiça, no Ministério Público e no Tribunal de Contas</h1>
      <p class="lead">${PROC.length} procedimentos sobre a gestão municipal, com a situação conhecida em ${fmtData('2026-11-26')}. Os marcados como sensíveis envolvem pessoas que merecem proteção especial ou decisões ainda não definitivas: neles, nenhum cidadão comum é identificado e vale a presunção de inocência.</p>
      <div class="filters"><input id="prq" type="search" placeholder="Filtrar por número, tema, órgão…" aria-label="Filtrar processos"><select id="prs" aria-label="Tipo"><option value="">Todos</option><option value="1">Só sensíveis (${s})</option><option value="0">Só não sensíveis</option></select></div>
      <div class="procs" id="prl">${PROC.map(card).join('')}</div>
      <p class="note">Processos judiciais são públicos, salvo segredo de justiça, e podem ser consultados no PJe do TJCE pelo número. Procedimentos do Ministério Público podem ser acompanhados no portal do MPCE. Se você é parte e quer acrescentar informação, use o <a href="#/denuncie">formulário</a>.</p></div></section>`;
  }
  function editorial() {
    const E = X.editorial || {};
    return `<section class="block"><div class="wrap"><div class="row"><div class="c8"><div class="kicker">Quem somos e como escrevemos</div><h1>${esc(E.titulo || 'Linha editorial')}</h1>
      <div class="prose">${(E.secoes || []).map(s => `<h2>${esc(s.titulo)}</h2>${(s.paragrafos || []).map(p => `<p>${esc(p)}</p>`).join('')}${s.lista ? `<ol class="q">${s.lista.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}`).join('')}</div>
      <div class="btns" style="margin-top:var(--s3)"><a class="btn solid" href="#/casos">Ver os casos</a><a class="btn" href="#/sobre">Sobre e correções</a></div></div></div></div></section>`;
  }

  /* ---------- estrutura editorial ---------- */
  function secao(n, t, html, id = '') { return html && String(html).replace(/<[^>]+>/g, '').trim() ? `<section class="sec"><h2${id ? ` id="${esc(id)}"` : ''}>${n ? `<span class="sn">${n}</span>` : ''}${esc(t)}</h2>${html}</section>` : ''; }
  const paragraphs = value => Array.isArray(value) ? value : value ? [value] : [];
  const DESTINO_RECURSOS_ID = 'destino-dos-recursos';
  function destinoRecursos(materia) {
    const destino = materia.destino_recursos;
    if (!destino) return '';
    const fontes = (destino.fontes || []).map(f =>
      `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.titulo)} ↗</a>`
    ).join(' · ');
    return secao(null, 'Para onde deveria ir o dinheiro?', `
      <p><b>Destino previsto.</b> ${esc(destino.previsto)}</p>
      <p><b>O que pode custear.</b> ${esc(destino.usos)}</p>
      ${fontes ? `<p class="muted">Confira ${fontes}</p>` : ''}
    `, DESTINO_RECURSOS_ID);
  }
  function impactoEditorial(item, key) {
    const m = item.materia || {}, value = m.impactos_editoriais?.[key] || m[key === 'populacao' ? 'efeitos_coletivos' : 'efeitos_bem_publico'] || '';
    const text = paragraphs(value).map(p => `<p>${esc(p)}</p>`).join('');
    return `<div class="impacto-editorial" data-impacto="${key}">${text}</div>`;
  }
  function leituraEditorial(item) {
    const m = item.materia || {}, leitura = m.leitura_editorial;
    if (leitura?.paragrafos?.length) return `<div class="concl"><span class="tag">Nossa leitura</span><h3 class="leitura-title">${esc(leitura.titulo)}</h3><div class="leitura-body">${leitura.paragrafos.map(p => `<p>${esc(p)}</p>`).join('')}</div></div>`;
    const texto = m.conclusao || item.conclusao || item.avaliacao || '';
    return texto ? `<div class="concl"><span class="tag">Nossa leitura</span><div class="leitura-body"><p>${esc(texto)}</p></div></div>` : '';
  }
  function direitosBloco(ds) { return (ds || []).length ? `<div class="dgrid">${ds.map(d => `<div class="dcard"><h4>${esc(d.t)}</h4><p>${esc(d.d)}</p></div>`).join('')}</div>` : ''; }
  function medidasBloco(m) {
    const t = m.tomadas || [], c = [...new Set(m.cabiveis || [])];
    return `<div class="medidas"><div><h3>Já tomadas</h3>${t.length ? `<ul class="q ok">${t.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p class="muted">${esc(m.situacao_das_medidas || 'O acervo consultado não registra medida específica.')}</p>`}</div>
      <div><h3>Cabíveis</h3><ul class="q">${c.map(x => `<li>${esc(x)}</li>`).join('')}</ul><a class="btn ghost" href="#/denuncie">Envie uma informação</a> <a class="btn ghost" href="#/fiscalize">Como pedir documentos</a></div></div>`;
  }
  function sessaoBloco(s) {
    if (!s) return '';
    const yt = t => `${s.video}&t=${t}s`, mmss = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    return `<h2>${esc(s.titulo)}</h2><p>${esc(s.intro)}</p>
      <div class="frames">${s.quadros.map(q => `<figure class="frame"><img loading="lazy" src="${esc(q.img)}" alt="${esc(q.leg)}" data-zoom="${esc(q.img)}"><figcaption><a class="tag" href="${esc(yt(q.t))}" target="_blank" rel="noopener">▶ ${mmss(q.t)}</a> ${esc(q.leg)}</figcaption></figure>`).join('')}</div>
      <h3>O que o Secretário disse</h3><div class="tl">${s.disse.map(d => `<div class="ev"><time><a href="${esc(s.video)}&t=${d[0].split(':').reduce((a, b) => a * 60 + +b, 0)}s" target="_blank" rel="noopener">${esc(d[0])}</a></time><span>${esc(d[1])}</span></div>`).join('')}</div>
      <h3>O que ficou sem resposta</h3><ul class="q">${s.falta.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <div class="concl"><span class="tag">Quem escolhe</span><p>${esc(s.leitura)}</p></div>
      ${s.circulando?.length ? `<h3>O que circula nas redes</h3><div class="frames two">${s.circulando.map(q => `<figure class="frame"><img loading="lazy" src="${esc(q.img)}" alt="${esc(q.leg)}" data-zoom="${esc(q.img)}"><figcaption>${esc(q.leg)}</figcaption></figure>`).join('')}</div><p class="muted" style="font-size:14px">${esc(s.nota_circulando)}</p>` : ''}
      <p><a class="btn" href="${esc(s.video)}" target="_blank" rel="noopener">Assistir à sessão completa ↗</a></p>`;
  }
  function registrosCamara(items) {
    if (!items?.length) return '';
    const figures = items.map(item => `<figure class="frame">
      ${item.img ? `<img loading="lazy" src="${esc(item.img)}" alt="${esc(item.credito)}" data-zoom="${esc(item.img)}">` : ''}
      <figcaption><strong>${esc(item.titulo)}</strong><br><span class="muted">${esc(fmtData(item.data))} · ${esc(item.credito)}</span>
      <p>${esc(item.descricao)}</p><a href="${esc(item.url)}" target="_blank" rel="noopener">${item.url.includes('&t=') ? 'Assistir a partir do trecho ↗' : 'Assistir à gravação ↗'}</a>
      ${item.fonte ? `<br><a href="${esc(item.fonte.url)}" target="_blank" rel="noopener">${esc(item.fonte.titulo)} ↗</a>` : ''}</figcaption>
      </figure>`).join('');
    return `<h2>Registros da Câmara</h2><div class="frames">${figures}</div>`;
  }
  function precedenteBloco(p) {
    if (!p) return '';
    return `<div class="preced"><h2>${esc(p.titulo)}</h2>${p.texto.map(t => `<p>${esc(t)}</p>`).join('')}${tabela(p.quadro)}<p class="muted" style="font-size:13px;margin-top:8px">Fonte: ${esc(p.fonte)}</p></div>`;
  }
  /* ---------- peças comuns ---------- */
  function cardCaso(c) {
    if (M) return `<a class="lrow" href="/caso/${c.id}/"><div class="th">${SCENES.item(c)}</div><div><div class="meta">${esc(c.area)} · ${esc(per(c.periodo))}</div>${updates?.badge('caso/' + c.id) || ''}<h3>${esc(c.titulo)}</h3><div class="sub">${c.valor ? `<span class="val">${brl(c.valor)}</span>` : ''}${stChip(c.status)}</div></div></a>`;
    return `<a class="card" href="/caso/${c.id}/"><div class="media">${SCENES.item(c)}</div><div class="body"><div class="meta">${esc(c.area)} · ${esc(per(c.periodo))}</div>${updates?.badge('caso/' + c.id) || ''}<h3>${esc(c.titulo)}</h3><p>${esc(c.resumo)}</p>
      <div class="cfoot">${c.valor ? `<span class="val">${brl(c.valor)}</span>` : '<span></span>'}${stChip(c.status)}</div></div></a>`;
  }
  function cardNot(n) {
    if (M) return `<a class="lrow" href="/noticia/${n.id}/"><div class="th">${SCENES.item(n)}</div><div><div class="meta">${esc(fmtData(n.data))} · ${esc(n.veiculo)}</div>${updates?.badge('noticia/' + n.id) || ''}<h3>${esc(n.titulo)}</h3><div class="sub">${(n.tags || []).map(t => `<span class="chip">${esc(t)}</span>`).join('')}</div></div></a>`;
    return `<a class="card ncard" href="/noticia/${n.id}/"><div class="media">${SCENES.item(n)}</div><div class="body"><div class="meta">${esc(fmtData(n.data))} · ${esc(n.veiculo)}</div>${updates?.badge('noticia/' + n.id) || ''}<h3>${esc(n.titulo)}</h3><p>${esc(n.fato.length > 220 ? n.fato.slice(0, n.fato.lastIndexOf(' ', 210)) + '…' : n.fato)}</p>
      <div class="cfoot"><span class="chips">${(n.tags || []).map(t => `<span class="chip">${esc(t)}</span>`).join('')}</span><span class="muted" style="font-size:13px">Nossa análise →</span></div></div></a>`;
  }
  const list = (arr, fn, cls) => M ? `<div>${arr.map(fn).join('')}</div>` : `<div class="grid ${cls || 'g3'}">${arr.map(fn).join('')}</div>`;
  function tabela(t, opts) {
    const head = t[0], rows = t.slice(1);
    const identifier = h => /(?:processo|cpf|cnpj|c[óo]digo|protocolo|matr[ií]cula|documento|^n[úu]mero|^n[º°.]|^id$|data|^ano$|^m[eê]s$|per[ií]odo)/i.test(h);
    const numCol = head.map((h, i) => {
      const values = rows.map(r => String(r[i] ?? '').trim()).filter(v => v && !/^[–—-]$/.test(v));
      return !identifier(h) && values.length > 0 && values.every(v => /^(?:R\$\s*)?[+−–-]?\d[\d\s.,]*(?:\s*(?:%|h|horas?|km|mil|milhão|milhões|meses))?$/.test(v));
    });
    const cellClass = i => numCol[i] ? 'num' : identifier(head[i]) ? 'identifier' : 'text';
    if (M) return `<div class="recs" ${opts && opts.id ? `id="${opts.id}"` : ''}>${rows.map(r => `<div class="rec"${opts && opts.data ? ` data-t="${esc(norm(r.join(' ')))}"` : ''}><div class="h">${nb(r[0])}</div><dl>${head.slice(1).map((h, i) => `<dt>${esc(h)}</dt><dd class="${cellClass(i + 1)}">${nb(r[i + 1])}</dd>`).join('')}</dl></div>`).join('')}</div>`;
    const objI = head.findIndex(h => /objeto/i.test(h)), lim = opts && opts.lim, cut = s => { s = String(s || ''); return s.length > 160 ? s.slice(0, s.lastIndexOf(' ', 155)) + '…' : s; };
    const trs = rows.map((r, k) => `<tr class="${lim && k >= lim ? 'mais' : ''}"${opts && opts.data ? ` data-t="${esc(norm(r.join(' ')))}"` : ''}>${r.map((x, i) => i === objI ? `<td data-label="${esc(head[i])}" class="obj" title="${esc(x)}">${nb(x)}</td>` : `<td data-label="${esc(head[i])}" class="${cellClass(i)}">${nb(x)}</td>`).join('')}</tr>`).join('');
    return `<div class="tscroll" tabindex="0" role="region" aria-label="Tabela; deslize para ver todas as colunas"><table class="t${head.length > 5 ? ' wide' : ''}" ${opts && opts.id ? `id="${opts.id}"` : ''}><thead><tr>${head.map((h, i) => `<th scope="col" class="${cellClass(i)}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${trs}</tbody></table></div>${lim && rows.length > lim ? `<button class="btn ghost vermais" onclick="const t=this.previousElementSibling;t.classList.toggle('aberta');this.textContent=t.classList.contains('aberta')?'Mostrar menos':'Mostrar todos os ${rows.length}'">Mostrar todos os ${rows.length}</button>` : ''}`;
  }
  function engage(p) {
    const btns = `<button class="rbtn" data-act="like" aria-label="Curtir">${ic('up')}<span class="n" data-c="like"></span></button><button class="rbtn" data-act="dislike" aria-label="Não curtir">${ic('down')}<span class="n" data-c="dislike"></span></button><button class="rbtn solid-share" data-act="share">${ic('share')}<span>Compartilhar</span></button>`;
    return { box: `<div class="box" data-eng="${esc(p)}"><h4>Participe</h4><div class="engage">${btns}</div><div class="counters" style="margin-top:12px"><span>${ic('olho')}<b data-c="views">–</b> visualizações</span><span>${ic('share')}<b data-c="shares">–</b> compartilhamentos</span></div></div>`,
      bar: `<div class="mbar" data-eng="${esc(p)}">${btns}</div>`, line: `<div class="counters" data-eng="${esc(p)}" style="margin-top:12px"><span>${ic('olho')}<b data-c="views">–</b></span><span>${ic('share')}<b data-c="shares">–</b></span></div>` };
  }
  async function bindEngage(p, item) {
    const boxes = $$(`[data-eng="${CSS.escape(p)}"]`);
    const paint = r => { if (r.off) { boxes.forEach(b => b.classList.add('off')); return; } boxes.forEach(b => { ['views', 'shares', 'like', 'dislike'].forEach(k => $$(`[data-c="${k}"]`, b).forEach(e => { if (r[k] != null) e.textContent = Number(r[k]).toLocaleString('pt-BR'); })); $$('[data-act="like"]', b).forEach(x => x.classList.toggle('on', r.mine === 'like')); $$('[data-act="dislike"]', b).forEach(x => { x.classList.toggle('on', r.mine === 'dislike'); x.classList.add('neg'); }); }); };
    $$('[data-act]', main).forEach(b => b.onclick = async () => {
      if (b.dataset.act === 'share') return openShare(item, p);
      const r = await API.react(p, b.dataset.act); if (!r.off) { paint(Object.assign({}, r)); if (r.mine && r.mine !== b.dataset.act) toast('Seu voto já foi registrado neste aparelho'); }
    });
    $$('.mbar[data-eng]').length && document.body.classList.add('has-mbar');
    paint(await API.hit(p));
  }

  /* ---------- INÍCIO ---------- */
  function publicacoesRecentes() {
    const groups = [['caso', 'Casos', CASOS, '#/casos'], ['noticia', 'Notícias', NOT, '#/noticias']];
    return `<section class="block" id="publicacoes-recentes"><div class="wrap">
      <div class="sec-head"><h2>Publicações recentes</h2></div>
      ${list(groups, ([kind, label, items, href]) => {
        const registered = item => HISTORICO[kind + '/' + item.id]?.registeredAt || '';
        const newest = items.filter(registered).sort((a, b) => registered(b).localeCompare(registered(a))).slice(0, 2);
        const cards = (newest.length ? newest : items.slice(0, 2)).map(item => {
          const date = registered(item).slice(0, 10);
          return `<li><a href="/${kind}/${esc(item.id)}/">${esc(item.titulo)}</a>
            ${date ? `<small class="muted"><time datetime="${esc(date)}">${esc(fmtData(date))}</time></small>` : ''}</li>`;
        }).join('');
        return `<div class="box recent-edition"><h3>${label}</h3>
          <ul class="q">${cards}</ul><a href="${href}">Ver todos ${kind === 'caso' ? 'os casos' : 'as notícias'} ↗</a></div>`;
      }, 'g2')}
    </div></section>`;
  }
  function resumirExecucao(base, casos) {
    if (!base?.notas || !Array.isArray(casos)) return null;
    const publicados = new Set(casos.map(c => c.id));
    const vinculados = new Set();
    let bruto = 0, anulado = 0, pago = 0, registros = 0;

    for (const nota of Object.values(base.notas)) {
      const ativos = nota.casos.filter(id => publicados.has(id));
      if (!ativos.length) continue;
      ativos.forEach(id => vinculados.add(id));
      bruto += nota.bruto;
      anulado += nota.anulado;
      pago += nota.pago;
      registros++;
    }

    return {
      bruto: bruto / 100, anulado: anulado / 100, liquido: (bruto - anulado) / 100,
      pago: pago / 100, registros, casos: vinculados.size,
      periodo: `${fmtData(base.inicio.slice(0, 7))} a ${fmtData(base.corte.slice(0, 7))}`,
      corte: base.corte, fonte: base.fonte
    };
  }
  function somarProgramas(linhas) {
    const totais = linhas.reduce((a, l) => ({
      recebido: a.recebido + Math.round(l.recebido * 100),
      pago: a.pago + Math.round(l.pago * 100)
    }), { recebido: 0, pago: 0 });
    return { r: totais.recebido / 100, p: totais.pago / 100, g: (totais.recebido - totais.pago) / 100 };
  }
  function indicadoresInicio(casos, noticias, processos, dinheiro) {
    const contagem = itens => Array.isArray(itens) ? itens.length.toLocaleString('pt-BR') : '—';
    const comparacao = dinheiro?.linhas?.length ? somarProgramas(dinheiro.linhas) : null;
    return [
      { valor: contagem(casos), rotulo: 'Casos publicados', link: '#/casos' },
      { valor: contagem(noticias), rotulo: 'Notícias e análises publicadas', link: '#/noticias' },
      { valor: contagem(processos), rotulo: 'Processos e procedimentos acompanhados', link: '#/processos' },
      { valor: Number.isFinite(dinheiro?.universo?.total) ? fmtN(dinheiro.universo.total) : '—',
        rotulo: 'Transferências federais identificadas', periodo: dinheiro?.universo?.periodo, link: '#/dinheiro?trecho=d-contexto' },
      { valor: comparacao ? fmtN(comparacao.g) : '—', rotulo: 'Diferença entre repasses e pagamentos nos programas comparados',
        periodo: dinheiro?.recorte, link: '#/dinheiro?trecho=d-uniao' },
      { valor: EXECUCAO ? fmtN(EXECUCAO.pago) : '—', rotulo: 'Pagamentos nas notas dos casos',
        periodo: EXECUCAO?.periodo, link: '#/dinheiro?trecho=d-empenhos-casos' }
    ];
  }
  function home() {
    const destaques = (X.destaques || []).map(id => CASOS.find(c => c.id === id)).filter(Boolean);
    const intro = String(X.intro || ''), split = intro.indexOf('. ');
    const opening = split < 0 ? intro : intro.slice(0, split + 1), context = split < 0 ? '' : intro.slice(split + 2);
    return `<section class="hero"><div class="wrap"><div class="hero-location"><span>Dossiê da Reconstrução</span><span>Acopiara, Ceará · 2025–2026</span></div><div class="row hero-grid"><div class="c7">
      <h1>O dinheiro é público.<span>A informação também.</span></h1>
      <p class="lead">${esc(opening)}</p>
      ${context ? `<details class="hero-details"><summary>O que você encontra neste dossiê</summary><p>${esc(context)}</p></details>` : ''}
      <div class="btns hero-actions"><a class="btn solid" href="#/casos">Explorar os casos <span aria-hidden="true">↗</span></a><a class="btn ghost" href="#/noticias">Notícias e análises</a><button class="btn ghost portal-share" data-share-page="inicio" data-share-section="">${ic('share')}Compartilhar portal</button></div>
      <a class="source-note" href="#/sobre">${ic('casos')}Documentos públicos. Fontes para conferir.<span aria-hidden="true">→</span></a>
      </div><div class="c5 heroart">${M ? '' : `<figure class="capa">${SCENES.cover()}<figcaption>Arco da Santa · entrada de Acopiara</figcaption></figure>`}</div></div>${M ? `<div class="heroart m"><figure class="capa">${SCENES.cover()}<figcaption>Arco da Santa · entrada de Acopiara</figcaption></figure></div>` : ''}
      <nav class="stats" aria-label="O dossiê em números">${INDICADORES.map(n => `<a class="stat" href="${esc(n.link)}"><b class="summary-value">${nb(summaryValue(n.valor))}</b><span>${esc(n.rotulo)}</span>${n.periodo ? `<small>${esc(n.periodo)}</small>` : ''}</a>`).join('')}</nav>
    </div></section>
    ${publicacoesRecentes()}
    ${updates?.home() || ''}
    <section class="block"><div class="wrap"><div class="sec-head"><div><div class="kicker">Comece por aqui</div><h2>Os casos que mais pesam no bolso de Acopiara</h2></div>${M ? '' : `<a class="btn ghost" href="#/casos">Todos os ${CASOS.length} casos</a>`}</div>
      ${list(destaques.slice(0, M ? 6 : 9), cardCaso)}${M ? `<p style="margin-top:16px"><a class="btn block" href="#/casos">Todos os ${CASOS.length} casos</a></p>` : ''}</div></section>
    ${balanco()}
    <section class="block home-guide"><div class="wrap section-flow">
      <div class="reading-guide"><div class="sec-head"><div><div class="kicker">Como ler este site</div><h2>Comprovado, indício ou em juízo</h2></div></div><div class="reading-notes">${(X.como_ler || []).map((p, i) => `<div class="${i < 3 ? 'reading-note' : 'reading-source'}"><p>${p}</p></div>`).join('')}</div></div>
      <div class="topic-directory"><div class="sec-head"><div><div class="kicker">Por áreas</div><h2>Escolha um assunto</h2></div></div><div class="grid topics-grid">${areas().map(a => `<a class="card topic-card" href="#/casos?area=${encodeURIComponent(a.nome)}">${M ? '' : `<div class="media">${img(a.nome)}</div>`}<div class="body"><h3>${esc(a.nome)}</h3><p>${a.n} caso${a.n > 1 ? 's' : ''}</p></div></a>`).join('')}</div></div>
    </div></section>
    ${chamada()}`;
  }
  function balanco() {
    const b = X.balanco || {};
    return `<section class="balanco"><div class="wrap"><div class="kicker">O balanço</div><h2 style="font-size:clamp(28px,4vw,44px)">${esc(b.titulo)}</h2><p class="lead">${esc(b.intro)}</p>
      ${EXECUCAO ? `<div class="bigs">
        ${[['bruto','Empenhado bruto'],['anulado','Anulações'],['liquido','Empenhado após anulações'],['pago','Pago, com estornos excluídos']].map(([campo, rotulo]) => `<div><b class="summary-value">${nb(summaryValue(fmtN(EXECUCAO[campo])))}</b><span>${rotulo}</span></div>`).join('')}
        </div><p class="balance-method">${EXECUCAO.registros.toLocaleString('pt-BR')} empenhos únicos ligados a ${EXECUCAO.casos} casos publicados, de ${esc(EXECUCAO.periodo)}. <a href="#/dinheiro?trecho=d-empenhos-casos">Confira os valores exatos e a base de cálculo →</a></p>` : ''}
      <h3 style="font-size:24px;margin-top:var(--s5)">O padrão que os documentos mostram</h3>
      <ol class="padrao">${(b.padrao || []).map(p => `<li><b>${esc(p.t)}</b><br>${esc(p.d)}${p.casos ? `<span class="plinks">${p.casos.map(id => { const c = CASOS.find(x => x.id === id); if (!c) return ''; const t = c.titulo.split(':')[0]; return `<a href="/caso/${id}/">${esc(t.length > 60 ? t.slice(0, t.lastIndexOf(' ', 58)) + '…' : t)} →</a>`; }).join('')}</span>` : ''}</li>`).join('')}</ol>
      <p class="quote" style="margin-top:var(--s5)">${esc(b.frase)}</p><p style="color:#C9C7BF;max-width:760px">${esc(b.fecho)}</p></div></section>`;
  }
  function chamada() {
    const d = X.direitos || {};
    return `<section class="acao"><div class="wrap"><div class="kicker">E agora?</div><h2>${esc(d.titulo)}</h2><p class="lead">${esc(d.intro)}</p>
      <div class="grid g3" style="margin-top:var(--s3)">${(d.passos || []).map(p => `<div><h3>${civicIcon(p.t)}<span>${esc(p.t)}</span></h3><p>${esc(p.d)}</p>${p.link ? `<a href="${esc(p.link)}">${esc(p.link_txt || 'Saiba como')} →</a>` : ''}</div>`).join('')}</div>
      <div class="btns" style="margin-top:var(--s3)"><a class="btn solid" href="#/direitos">Questionar não é crime: conheça seus direitos</a><a class="btn" href="#/denuncie">Envie uma denúncia</a></div></div></section>`;
  }
  function direitos() {
    const d = X.direitos || {};
    return `<section class="block"><div class="wrap"><div class="row"><div class="c8"><div class="kicker">Seus direitos</div><h1>Questionar não é crime</h1>${pageShareButton('direitos', '', 'Compartilhar seus direitos')}<div class="heroimg">${SCENES.get('Direitos do cidadão')}</div>
      <div class="prose">${(d.secoes || []).map((s, i) => `<section id="direito-${i}" class="rights-section"><h2>${esc(s.titulo)}</h2>${s.paragrafos.map(p => `<p>${esc(p)}</p>`).join('')}${s.lista ? `<ul class="q">${s.lista.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${pageShareButton('direitos', i, 'Compartilhar este trecho')}</section>`).join('')}</div>
      <div class="btns" style="margin-top:var(--s3)"><a class="btn" href="/caso/desacato/">Ver os números de Acopiara</a><a class="btn solid" href="#/denuncie">Relatar um caso</a></div></div></div></div></section>`;
  }
  function civicIcon(title) {
    const label = norm(title);
    const key = /camara/.test(label) ? 'camara' : /informacao/.test(label) ? 'informacao' : /denuncie/.test(label) ? 'denuncie' : /proteste/.test(label) ? 'proteste' : /registre/.test(label) ? 'registre' : 'protecao';
    const paths = {
      camara: '<path d="m3 8 9-5 9 5M4 9h16M5 20h14M3 22h18M7 10v8m5-8v8m5-8v8"/>',
      informacao: '<path d="M13 3H5v18h9M13 3v5h5l-5-5M8 11h5m-5 4h3"/><circle cx="17" cy="16" r="3.5"/><path d="m19.5 18.5 2 2"/>',
      denuncie: '<path d="M4 4h16v12H9l-5 4V4Z"/><path d="M12 7v4m0 2v.1"/>',
      proteste: '<path d="m4 10 14-5v14L4 14v-4Zm3 5 1 6h3l-1-5m11-8 1-1m-1 9 1 1"/>',
      registre: '<path d="M4 7h4l2-3h4l2 3h4v13H4V7Z"/><circle cx="12" cy="13" r="3.5"/>',
      protecao: '<path d="M12 3 4 6v6c0 5 4 8 8 10 4-2 8-5 8-10V6l-8-3Z"/><path d="m8 12 3 3 5-6"/>'
    };
    return `<svg class="civic-icon" viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false">${paths[key]}</svg>`;
  }
  const areas = () => { const m = {}; CASOS.forEach(c => m[c.area] = (m[c.area] || 0) + 1); return Object.entries(m).map(([nome, n]) => ({ nome, n })).sort((a, b) => b.n - a.n); };

  /* ---------- CASOS ---------- */
  function casos() {
    const opts = arr => [...new Set(arr.filter(Boolean))].sort().map(v => `<option>${esc(v)}</option>`).join('');
    const nomesNosCasos = new Set(CASOS.flatMap(c => (c.pessoas || []).map(p => PROFILES.key(p.nome))));
    const pes = todasPessoas().filter(p => nomesNosCasos.has(PROFILES.key(p.nome))).map(p => p.nome);
    const anos = [...new Set(CASOS.flatMap(c => [c.periodo?.inicio?.slice(0, 4), c.periodo?.fim?.slice(0, 4)]))].filter(Boolean).sort();
    return `<section class="block"><div class="wrap"><div class="kicker">Casos</div><h1>Tudo o que os documentos mostram</h1>
      <p class="lead">Cada caso tem resumo, documentos com o trecho marcado, o que diz a lei, as perguntas que a Prefeitura precisa responder e o que você pode fazer.</p>
      <p><a href="#/atualizacoes?tipo=caso">Ver o que mudou nos casos →</a></p>
      <div class="filters" role="search">
        <input id="fq" type="search" placeholder="Filtrar por palavra, empresa, servidor, valor…" aria-label="Filtrar">
        <select id="fa" aria-label="Área"><option value="">Todas as áreas</option>${opts(CASOS.map(c => c.area))}</select>
        <select id="fs" aria-label="Secretaria"><option value="">Todas as secretarias</option>${opts(CASOS.map(c => c.secretaria))}</select>
        <select id="fp" aria-label="Pessoa"><option value="">Todas as pessoas</option>${opts(pes)}</select>
        <select id="fy" aria-label="Período"><option value="">Todo o período</option>${anos.map(a => `<option>${a}</option>`).join('')}</select>
      </div>
      <div class="chips" id="fst"><button class="chip on" data-s="">Todos</button><button class="chip st-comprovado" data-s="comprovado">Comprovado</button><button class="chip st-indicio" data-s="indício a apurar">Indício a apurar</button><button class="chip st-juizo" data-s="em juízo">Em juízo</button></div>
      <div class="count" id="fc" role="status" aria-live="polite"></div><div id="fl"></div></div></section>`;
  }
  function bindFiltros(qs) {
    const q = new URLSearchParams(qs || '');
    if (q.get('area')) $('#fa').value = q.get('area');
    if (q.get('pessoa')) {
      const chave = PROFILES.key(q.get('pessoa'));
      const opcao = [...$('#fp').options].find(o => PROFILES.key(o.value) === chave);
      if (opcao) $('#fp').value = opcao.value;
    }
    let st = '';
    const run = () => {
      const t = norm($('#fq').value), a = $('#fa').value, s = $('#fs').value, p = PROFILES.key($('#fp').value), y = $('#fy').value;
      const r = CASOS.filter(c => (!a || c.area === a) && (!s || c.secretaria === s) && (!st || c.status === st) && (!p || (c.pessoas || []).some(x => PROFILES.key(x.nome) === p))
        && (!y || (c.periodo && c.periodo.inicio.slice(0, 4) <= y && (c.periodo.fim || c.periodo.inicio).slice(0, 4) >= y)) && (!t || norm(JSON.stringify(c)).includes(t)));
      $('#fl').innerHTML = r.length ? list(r, cardCaso) : '<p>Nenhum caso com esses filtros.</p>'; animate($('#fl'));
      $('#fc').textContent = `${r.length} de ${CASOS.length} casos`;
    };
    ['#fq', '#fa', '#fs', '#fp', '#fy'].forEach(id => $(id).addEventListener('input', run));
    $$('#fst button').forEach(b => { b.setAttribute('aria-pressed', String(b.classList.contains('on'))); b.onclick = () => { st = b.dataset.s; $$('#fst button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); run(); }; });
    run();
  }

  /* ---------- CONTROLE SOCIAL / MPCE ---------- */
  function mpceBloco(kind, item) {
    const url = 'https://' + SITE + '/' + kind + '/' + item.id + '/';
    const draft = item.noticia_de_fato;
    const reviewed = draft?.revisada === true && typeof draft.fatos === 'string' && draft.fatos.trim();
    const asText = v => (Array.isArray(v) ? v : [v]).filter(x => typeof x === 'string' && x.trim()).map(x => x.trim());
    const unique = xs => [...new Set(xs)];
    const subject = 'Pedido de apuração em Acopiara — ' + item.titulo;
    const sources = (kind === 'caso' ? (item.fontes || []).map(f => ({title:f.titulo, url:f.url})) : [{title:item.veiculo,url:item.url}, ...(item.documentos || []).map(d => ({title:d.t,url:d.u}))]).filter(f => typeof f.url === 'string' && /^https?:\/\//i.test(f.url));
    const references = [...new Map(sources.map(f => [f.url,f])).values()];
    const facts = reviewed ? asText(draft.fatos) : unique(kind === 'caso' ? [...asText(item.resumo), ...asText(item.o_que_aconteceu)] : [...asText(item.fato), ...asText(item.materia?.fatos_editoriais || item.contexto)]);
    const questions = unique([...asText(item.o_que_falta_explicar), ...asText(item.perguntas)]);
    const body = [
      'À Secretaria Executiva das Promotorias de Justiça de Acopiara,',
      'Solicito a distribuição à Promotoria competente para verificar os registros públicos descritos a seguir, sem antecipar conclusão sobre eventual irregularidade.',
      'Assunto: ' + item.titulo,
      'Município: Acopiara/CE.' + (item.secretaria ? '\nUnidade indicada na publicação: ' + item.secretaria : ''),
      'Publicação de referência: ' + url,
      'Relato publicado, sujeito a conferência independente:\n' + (facts.join('\n\n') || item.titulo),
      reviewed && draft.limites ? 'Limites da prova:\n' + draft.limites : 'Limites: o relato e as referências não substituem a conferência dos documentos integrais, das explicações dos envolvidos e dos registros atualizados.',
      'Fundamentação: Constituição Federal, arts. 5º, XXXIV, a, 37, caput, e 129, II e III; Lei nº 7.347/1985, art. 6º.' + (reviewed && draft.fundamentos ? '\n' + draft.fundamentos : ''),
      questions.length ? 'Pontos específicos a esclarecer:\n' + questions.map((q,i)=>(i+1)+'. '+q).join('\n') : 'Ponto específico a esclarecer: verificar a exatidão, o contexto e a regularidade dos atos descritos nesta publicação.',
      'Pedidos: registrar e distribuir esta manifestação; conferir as fontes e requisitar, se necessário, os documentos integrais e esclarecimentos do órgão responsável; avaliar a necessidade de procedimento próprio e das providências legalmente cabíveis; informar o protocolo e a destinação da manifestação.',
      'Documentos e fontes para consulta direta:\n' + (references.map((f,i)=>(i+1)+'. '+(f.title || 'Fonte')+'\n'+f.url).join('\n\n') || url),
      'Os documentos são indicados por links, sem alegação de anexação. Solicito que sejam considerados também os esclarecimentos e eventuais elementos contrários ao relato.',
      'Atenciosamente'
    ].filter(Boolean).join('\n\n');
    const seen = new Set();
    const links = sources.filter(f => !seen.has(f.url) && seen.add(f.url)).map(f => '<li><a href="' + esc(f.url) + '" target="_blank" rel="noopener noreferrer">' + esc(f.title || 'Consultar fonte') + ' ↗</a></li>').join('');
    return '<section class="document-export" aria-labelledby="como-cobrar-mpce" data-mpce><h2 id="como-cobrar-mpce" tabindex="-1">Como cobrar</h2>' +
      '<p>Você pode solicitar ao Ministério Público do Ceará que examine os fatos e documentos desta publicação. Pedir apuração não significa afirmar que houve irregularidade.</p>' +
      '<details><summary>Preparar manifestação ao Ministério Público</summary>' +
      '<p class="muted">Destinatário: secexecutiva.acopiara@mpce.mp.br. Manifestação preenchida com os fatos publicados e links das fontes. Confira antes de enviar. Nenhuma mensagem será enviada pelo portal.</p>' +
      '<label class="lb" for="mpce-assunto">Assunto</label><input class="field" id="mpce-assunto" type="text" readonly value="' + esc(subject) + '">' +
      '<label class="lb" for="mpce-texto">Texto pronto para envio</label><textarea class="field" id="mpce-texto" readonly rows="11" style="width:100%;box-sizing:border-box">' + esc(body) + '</textarea>' +
      '<p class="muted">Os links dos documentos já estão no texto. Não é necessário anexar arquivos por este portal. O e-mail identifica o remetente; se preferir anonimato, copie o texto e use o formulário oficial.</p>' +
      '<div class="btns"><button type="button" class="btn solid" data-mpce-mail>Denunciar ao Ministério Público por e-mail</button><button type="button" class="btn ghost" data-mpce-copy>Copiar texto</button></div><p class="muted" role="status" data-mpce-status></p></details>' +
      '<div class="btns"><a class="btn ghost" href="https://consultaprocedimento.mpce.mp.br/mpweb/abrirCadastroManifestacao.do" target="_blank" rel="noopener noreferrer">Denunciar anonimamente ↗</a><a class="btn ghost" href="https://mpce.mp.br/institucional/ouvidoria-geral/contato/" target="_blank" rel="noopener noreferrer">Outros canais da Ouvidoria ↗</a></div>' +
      (links ? '<details><summary>Consultar documentos e fontes</summary><ul class="src">' + links + '</ul></details>' : '') +
      '<p class="note">Os links remetem às fontes cadastradas; sua disponibilidade pode variar. O portal não coleta a identidade do denunciante. Preencha apenas os dados pessoais exigidos pelo canal escolhido.</p></section>';
  }
  function bindMpce(root) {
    const box = $('[data-mpce]', root); if (!box) return;
    const subject = $('#mpce-assunto', box), body = $('#mpce-texto', box), status = $('[data-mpce-status]', box);
    $('[data-mpce-mail]', box).onclick = () => {
      const url = 'mailto:secexecutiva.acopiara@mpce.mp.br?subject=' + encodeURIComponent(subject.value.replace(/[\r\n]+/g, ' ')) + '&body=' + encodeURIComponent(body.value.replace(/\r?\n/g, '\r\n'));
      if (url.length > 1800) {
        status.textContent = 'O texto é longo para alguns aplicativos. Use Copiar texto e cole no e-mail que será aberto com destinatário e assunto preenchidos.';
        location.href = 'mailto:secexecutiva.acopiara@mpce.mp.br?subject=' + encodeURIComponent(subject.value.replace(/[\r\n]+/g, ' '));
        return;
      }
      location.href = url;
    };
    $('[data-mpce-copy]', box).onclick = async () => {
      try { await navigator.clipboard.writeText(body.value); status.textContent = 'Texto copiado.'; }
      catch (_) { body.focus(); body.select(); status.textContent = 'Selecione e copie o texto manualmente.'; }
    };
  }

  /* ---------- CASO ---------- */
  function entendaRegra(item, tematica = false) {
    const r = item.entenda_regra;
    if (!r?.paragrafos?.length) return '';
    const titulo = r.titulo || 'Entenda por que isso pode ser errado';
    const body = r.paragrafos.map(p => '<p>' + esc(p) + '</p>').join('');
    return tematica ? '<section class="guia-capitulo"><h2 id="guia-entenda-regra">' + esc(titulo) + '</h2>' + body + '</section>' : secao(null, titulo, body);
  }
  // Assinatura institucional e datas do histórico, exigidas pelos serviços de notícias.
  function assinatura(key) {
    const h = HISTORICO[key] || {}, dia = v => window.UPDATES?.date(v) || '';
    const quando = (rotulo, v) => dia(v) ? ` ${rotulo} em <time datetime="${esc(v)}">${dia(v)}</time>.` : '';
    return `<p class="muted">Por <a href="/sobre/">Redação Acopiara Transparente</a>.${quando('Publicado', h.registeredAt)}${dia(h.updatedAt) !== dia(h.registeredAt) ? quando('Atualizado', h.updatedAt) : ''}</p>`;
  }
  function caso(id, qs) {
    const c = CASOS.find(x => x.id === id); if (!c) return `<section class="block"><div class="wrap"><h1>Caso não encontrado</h1><a href="#/casos">Voltar aos casos</a></div></section>`;
    const i = CASOS.indexOf(c), prev = CASOS[i - 1], next = CASOS[i + 1], E = engage('caso/' + id);
    const ps = (c.pessoas || []).map(p => {
      const nome = PROFILES.displayName(p.nome);
      return `<a class="chip" href="#/pessoa/${encodeURIComponent(nome)}">${esc(nome)}${p.papel ? ' · ' + esc(p.papel) : ''}</a>`;
    }).join('');
    const ul = a => `<ul class="q">${(a || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
    const nums = `${c.valor ? `<div class="box"><h4>Valor</h4><div class="bigval"><span class="mk">${brl(c.valor)}</span></div><div class="muted" style="font-size:14px;margin-top:8px">${esc(c.valor_rotulo || '')}</div></div>` : ''}
      ${c.numeros?.length ? `<div class="box nums"><h4>Números</h4>${c.numeros.map(n => `<div><span>${esc(n.rotulo)}</span><b>${nb(n.valor)}</b></div>`).join('')}</div>` : ''}`;
    const pratica = c.na_pratica?.length ? `<h2>Na prática</h2><div class="pratica">${c.na_pratica.map(p => { const h = /^([\d.]+)h$/.exec(p.n); const v = h ? +h[1] : 0;
      return `<div class="pr"><b>${esc(p.n.replace('.', ','))}</b><span class="pt">${esc(p.t)}</span>${h ? `<div class="dia" title="O dia tem 24 horas"><i style="width:${Math.min(100, v / 24 * 100)}%"></i>${v > 24 ? `<em style="width:${Math.min(60, (v - 24) / 24 * 100)}%"></em>` : ''}<small>0h</small><small style="right:0">24h</small></div>` : ''}<p>${esc(p.d)}</p></div>`; }).join('')}</div>` : '';
    const m = c.materia || {}, H3 = h => h.replace(/<h2([ >])/g, '<h3$1').replace(/<\/h2>/g, '</h3>');
    const dossieTematico = c.estrutura_editorial ? noticiaTematica({ ...c, url: c.fontes?.find(f => f.tipo === 'Norma' && f.titulo.startsWith('Lei Orgânica vigente'))?.url || c.fontes?.[0]?.url || '', numeros: [], materia: { intro: m.leitura_dos_registros || m.intro, fatos_editoriais: c.o_que_aconteceu || [] } }) : '';
    const fatos = H3(`${pratica}${fatosComRecortes(c, c.o_que_aconteceu || [])}
        ${(c.tabelas || []).map(t => `<div style="margin:var(--s3) 0">${tabela(t)}</div>`).join('')}
        ${sessaoBloco(c.sessao)}${registrosCamara(c.registros_camara)}${precedenteBloco(c.precedente)}
        ${leituraBloco(c)}${serieCaso(c)}${empenhosBloco(c)}
        ${recortesBloco(c)}
        ${capturasBloco(c)}
        ${c.datas?.length ? `<h2>Linha do tempo do caso</h2><div class="tl">${c.datas.map(d => `<div class="ev"><time>${fmtData(d.data)}</time><span>${esc(d.evento)}</span></div>`).join('')}</div>` : ''}`);
    const envolvidos = H3(`<p>Área: <b>${esc(c.area)}</b>. Unidade responsável: <b>${esc(c.secretaria || 'Prefeitura')}</b>.</p>${papeisBloco(c)}${m.responsabilidade ? `<p>${esc(m.responsabilidade)}</p>` : ''}${ps ? `<div class="people">${ps}</div>` : ''}${ordenadoresBloco(c)}${sociosBloco(c)}`);
    const art = `<div class="prose materia">${M ? nums : ''}
        ${secao(1, 'Introdução', `<p class="intro">${esc(m.intro || c.resumo)}</p>`)}
        ${secao(2, 'O problema', `<p>${esc(m.problema || c.resumo)}</p>`)}
        ${entendaRegra(c)}
        ${destinoRecursos(m)}
        ${secao(3, 'Quem está envolvido', envolvidos)}
        ${secao(4, 'Os fatos', dossieTematico ? dossieTematico + (c.datas?.length ? `<h3>Linha do tempo do caso</h3><div class="tl">${c.datas.map(d => `<div class="ev"><time>${fmtData(d.data)}</time><span>${esc(d.evento)}</span></div>`).join('')}</div>` : '') : (m.leitura_dos_registros ? `<p>${esc(m.leitura_dos_registros)}</p>` : '') + reviewNotes(c) + fatos)}
        ${secao(5, 'Os direitos atingidos', direitosBloco(m.direitos))}
        ${secao(6, 'O que isso causa à população', `${impactoEditorial(c, 'populacao')}${paragraphs(c.por_que_importa).flatMap(chunk).map(p => `<p>${esc(p)}</p>`).join('')}`)}
        ${secao(7, 'O que isso causa ao patrimônio público', `${impactoEditorial(c, 'patrimonio')}${c.valor ? `<p>Valor envolvido: <span class="mk">${brl(c.valor)}</span>${c.valor_rotulo ? ' (' + esc(c.valor_rotulo) + ')' : ''}.</p>` : ''}`)}
        ${secao(8, 'Consequências administrativas e jurídicas', `<div class="lei">${String(m.consequencias || '').split('\n').flatMap(chunk).map(p => `<p>${esc(p)}</p>`).join('')}</div>`)}
        ${secao(9, 'Medidas já tomadas e medidas cabíveis', medidasBloco(m))}
    ${secao(10, 'Conclusão crítica', leituraEditorial(c))}
        ${relNot('caso', c.id)}
        ${conferirBloco(c)}
        ${relacionadosBloco(c)}
        ${mpceBloco('caso', c)}
        <div id="article-docs" class="article-docs"></div>
        <h2>Fontes</h2><ul class="src">${(c.fontes || []).map(f => `<li><span class="tag">${esc(f.tipo || '')}</span>${f.url ? `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.titulo)} ↗</a>` : esc(f.titulo)}</li>`).join('')}</ul>
        <p class="note">Indício não é condenação. As pessoas citadas podem apresentar explicações ou documentos; veja <a href="#/sobre">como pedir correção</a> ou <a href="#/denuncie">envie uma informação</a>.</p>
        <div class="pager">${prev ? `<a href="/caso/${prev.id}/"><small>Caso anterior</small>${esc(prev.titulo)}</a>` : '<span></span>'}${next ? `<a href="/caso/${next.id}/"><small>Próximo caso</small>${esc(next.titulo)}</a>` : ''}</div></div>`;
    return `<header class="casehead"><div class="wrap">${M ? `<div class="heroimg">${SCENES.item(c, true)}</div>` : ''}<div class="row"><div class="c8">
      <div class="chips"><a class="chip" href="#/casos">← Casos</a><span class="chip">${esc(c.area)}</span>${M ? '' : `<span class="chip">${esc(c.secretaria || '')}</span>`}<span class="chip">${esc(per(c.periodo))}</span>${stChip(c.status)}</div>
      <h1>${esc(c.titulo)}</h1><p class="lead">${esc(c.resumo)}</p>${assinatura('caso/' + c.id)}${updates?.notes('caso/' + c.id, qs) || ''}${M ? E.line : ''}</div>${M ? '' : `<div class="c4 heroimg" style="margin-top:0">${SCENES.item(c, true)}</div>`}</div></div></header>
      <div class="wrap casebody"><div class="row"><article class="c8">${art}</article>
      ${M ? '' : `<aside class="c4 aside">${nums}${E.box}<div class="box toc"><h4>Nesta página</h4><div id="toc"></div></div>${ps ? `<div class="box"><h4>Pessoas citadas</h4><div class="people">${ps}</div></div>` : ''}<div class="box"><h4>Fiscalize</h4><p style="font-size:15px">Confira os documentos e as fontes você mesmo.</p><a class="btn ghost block" href="#/fiscalize">Como fiscalizar</a></div></aside>`}
      </div></div>${M ? E.bar : ''}`;
  }
  function relNot(tipo, id) { const r = NOT.filter(n => (n.casos || []).includes(id)); return r.length ? `<h2>Na imprensa</h2>${M ? r.map(cardNot).join('') : `<div class="grid g2">${r.map(cardNot).join('')}</div>`}` : ''; }
  function chunk(p) { p = String(p); if (p.length < 520) return [p]; const ss = p.split(/(?<=[.!?:])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ"(])/); const out = []; let cur = ''; ss.forEach(x => { if ((cur + ' ' + x).length > 420 && cur) { out.push(cur.trim()); cur = x; } else cur += ' ' + x; }); if (cur.trim()) out.push(cur.trim()); return out; }

  /* ---------- NOTÍCIAS ---------- */
  const NEWS_TAG_LIMIT = 6; // Todas + cinco temas inicialmente.
  let newsTag = '', newsTagsExpanded = false;
  function noticias() {
    const tags = [...new Set(NOT.flatMap(n => n.tags || []))].sort();
    return `<section class="block"><div class="wrap"><div class="kicker">Notícias e análises</div><h1>O que foi noticiado, e o que os documentos mostram</h1>
      <p class="lead">Reunimos o que a imprensa, os órgãos públicos e a própria Prefeitura publicaram sobre Acopiara e cruzamos cada notícia com o dossiê. Primeiro, o fato, com a fonte; depois, a nossa leitura, como oposição que fiscaliza.</p>
      <p><a href="#/atualizacoes?tipo=noticia">Ver notícias atualizadas →</a></p>
      <div class="news-tag-filters" id="ntag" role="group" aria-label="Filtrar notícias por assunto">
        <div class="chips" id="ntag-primary"><button type="button" class="chip" data-t="" aria-pressed="false">Todas</button>${tags.map(t => `<button type="button" class="chip" data-t="${esc(t)}" aria-pressed="false">${esc(t)}</button>`).join('')}</div>
        <button type="button" class="chip news-tag-toggle" id="ntag-toggle" aria-expanded="false" aria-controls="ntag-extra" hidden>Ver mais</button>
        <div class="chips" id="ntag-extra" hidden></div>
      </div>
      <div id="nl">${list(NOT.filter(n => !newsTag || (n.tags || []).includes(newsTag)), cardNot)}</div></div></section>`;
  }

  function bindNewsTags() {
    const group = $('#ntag'), primary = $('#ntag-primary'), extra = $('#ntag-extra'), toggle = $('#ntag-toggle');
    if (!group || !primary || !extra || !toggle) return;
    const buttons = $$('button[data-t]', group); // Preserve a ordenação original do catálogo.
    if (!buttons.some(button => button.dataset.t === newsTag)) newsTag = '';
    const sync = () => {
      const selected = buttons.find(button => button.dataset.t === newsTag);
      const overflow = M && buttons.length > NEWS_TAG_LIMIT;
      const first = new Set(buttons.slice(0, NEWS_TAG_LIMIT));
      // Ao recolher, o tema selecionado nunca desaparece: ocupa a última vaga.
      if (overflow && !newsTagsExpanded && selected && !first.has(selected)) {
        first.delete(buttons[NEWS_TAG_LIMIT - 1]);
        first.add(selected);
      }
      buttons.forEach(button => {
        const active = button === selected;
        const target = !overflow || first.has(button) ? primary : extra;
        if (button.parentElement !== target) target.appendChild(button);
        button.classList.toggle('on', active);
        button.setAttribute('aria-pressed', String(active));
      });
      toggle.hidden = !overflow;
      toggle.setAttribute('aria-expanded', String(overflow && newsTagsExpanded));
      toggle.textContent = newsTagsExpanded ? 'Ver menos' : `Ver mais (${buttons.length - NEWS_TAG_LIMIT})`;
      extra.hidden = !overflow || !newsTagsExpanded;
      // Reordenar apenas o necessário preserva a ordem alfabética dentro de cada grupo.
      [primary, extra].forEach(container => {
        const ordered = buttons.filter(button => button.parentElement === container);
        ordered.forEach((button, index) => {
          if (container.children[index] !== button) container.insertBefore(button, container.children[index] || null);
        });
      });
    };
    buttons.forEach(button => button.onclick = () => {
      newsTag = button.dataset.t;
      sync();
      $('#nl').innerHTML = list(NOT.filter(n => !newsTag || (n.tags || []).includes(newsTag)), cardNot);
      animate($('#nl'));
      button.focus({ preventScroll: true });
    });
    toggle.onclick = () => { newsTagsExpanded = !newsTagsExpanded; sync(); };
    sync();
  }

  // Estrutura opt-in: reportagem explicativa, serviço ou outro formato temático.
  // Os índices referem-se ao conteúdo original; preservar provas e minutagem.
  function noticiaTematica(n) {
    const e = n.estrutura_editorial || {}, m = n.materia || {}, fatos = m.fatos_editoriais || [n.fato, ...(n.contexto || [])];
    const gs = e.grupos || [];
    const covered = gs.flatMap(g => Array.from({length: Math.max(0, g.ate - g.de + 1)}, (_, k) => g.de + k));
    if (!gs.length || covered.length !== fatos.length || covered.some((v, i) => v !== i)) return '';
    const p = t => chunk(t).map(v => '<p>' + esc(v) + '</p>').join('');
    const renderItem = (t, i, g) => {
      const label = /^[a-z]\) /.test(t) ? t.slice(3) : '';
      const b = e.incisos?.[i];
      const body = label ? (i === g.de && label === g.titulo ? '' : '<h3 class="guia-intertitulo">' + esc(label) + '</h3>')
        : b?.itens?.length ? (b.antes ? p(b.antes) : '') + '<ol class="guia-incisos" type="I" start="' + Number(b.inicio || 1) + '">' + b.itens.map(x => '<li>' + esc(x.texto) + '</li>').join('') + '</ol>' + (b.depois ? p(b.depois) : '')
        : p(t);
      return body + (n.recortes || []).map((r, k) => r.apos === i ? recorteFigura(r, k) : '').join('') + videosTrechos(n, i);
    };
    const nav = '<nav class="guia-sumario" aria-label="Sumário da reportagem"><strong>Nesta reportagem</strong><ol>' + gs.map(g => '<li><button type="button" data-read-jump="guia-' + esc(g.id) + '">' + esc(g.titulo) + '</button></li>').join('') + '</ol></nav>';
    const kpis = n.numeros?.length ? '<div class="kpis guia-kpis">' + n.numeros.map(k => '<div class="kpi"><b>' + nb(k.n) + '</b><span>' + esc(k.t) + '</span></div>').join('') + '</div>' : '';
    const groups = gs.map(g => '<section class="guia-capitulo"><h2 id="guia-' + esc(g.id) + '" tabindex="-1">' + esc(g.titulo) + '</h2>' + fatos.slice(g.de, g.ate + 1).map((t, k) => renderItem(t, g.de + k, g)).join('') + (g.quadros || []).map(i => {const q = n.quadros_dados?.[i]; return q ? '<div class="guia-quadro"><h3>' + esc(q.titulo) + '</h3>' + tabela(q.linhas) + '</div>' : '';}).join('') + '</section>').join('');
    const leitura = n.leitura_editorial || m.leitura_editorial;
    const analise = leitura?.paragrafos?.length ? '<section class="guia-capitulo"><h2 id="guia-leitura">Nossa leitura</h2>' + leitura.paragrafos.map(p).join('') + '</section>' : '';
    return '<div class="prose materia materia-tematica"><div class="kicker">' + esc(e.rotulo || 'Reportagem') + '</div>' + '<div class="guia-lide">' + p(m.intro || n.fato) + '</div><p class="guia-fonte"><a href="' + esc(n.url) + '" target="_blank" rel="noopener">Consultar o documento original ↗</a></p>' + kpis + nav + reviewNotes(n) + entendaRegra(n, true) + groups + recortesBloco(n) + capturasBloco(n) + (m.direitos?.length ? '<section class="guia-capitulo"><h2 id="guia-garantias">Direitos e garantias</h2>' + direitosBloco(m.direitos) + '</section>' : '') + analise + (m.conclusao ? '<p class="guia-limites">' + esc(m.conclusao) + '</p>' : '') + '</div>';
  }

  function noticia(id, qs) {
    const n = NOT.find(x => x.id === id); if (!n) return `<section class="block"><div class="wrap"><h1>Notícia não encontrada</h1><a href="#/noticias">Voltar</a></div></section>`;
    const E = engage('noticia/' + id), rel = (n.casos || []).map(i => CASOS.find(c => c.id === i)).filter(Boolean);
    const m = n.materia || {}, H3 = h => h.replace(/<h2([ >])/g, '<h3$1').replace(/<\/h2>/g, '</h3>');
    const sx = n.sessao ? (CASOS.find(c => c.sessao) || {}).sessao : null;
    const fatos = H3(`${fatosComRecortes(n, m.fatos_editoriais || [n.fato, ...(n.contexto || [])])}<p class="muted" style="font-size:15px">Fonte: <a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.veiculo)}, ${fmtData(n.fonte_data || n.data)} ↗</a></p>
      ${n.grafico ? `<h2>Os números</h2>${chart(n.grafico)}` : ''}
      ${n.quadro_impacto?.length ? `<h2>Quanto o reajuste acrescenta à folha</h2>${tabela(n.quadro_impacto)}<p class="muted">${esc(n.quadro_impacto_nota || "")}</p>` : ''}
      ${(n.quadros_dados || []).map(q => `<h2>${esc(q.titulo)}</h2>${tabela(q.linhas)}`).join('')}
      ${sessaoBloco(sx)}${registrosCamara(n.registros_camara)}
      ${n.cruzamentos?.length ? `<h2>O que os documentos oficiais mostram</h2><div class="xgrid">${n.cruzamentos.map((x, i) => `<div class="xcard"><span class="xn">${i + 1}</span><h4>${esc(x.t)}</h4><p>${esc(x.d)}</p><small>Fonte: ${esc(x.fonte)}</small></div>`).join('')}</div>` : ''}
      ${recortesBloco(n)}
      ${capturasBloco(n)}`);
    const artPadrao = `<div class="prose materia">${n.numeros?.length ? `<div class="kpis">${n.numeros.map(k => `<div class="kpi"><b>${nb(k.n)}</b><span>${esc(k.t)}</span></div>`).join('')}</div>` : ''}
      ${secao(1, 'Introdução', `<p class="intro">${esc(m.intro || n.fato)}</p>`)}
      ${secao(2, 'O problema', `<p>${esc(m.problema || '')}</p>`)}
      ${entendaRegra(n)}
      ${destinoRecursos(m)}
      ${secao(3, 'Quem está envolvido', papeisBloco(n) + H3(agentesBloco(n.agentes, 'Agentes públicos')))}
      ${secao(4, 'Os fatos', reviewNotes(n) + fatos)}
      ${secao(5, 'Os direitos atingidos', direitosBloco(m.direitos))}
      ${secao(6, 'O que isso causa à população', impactoEditorial(n, 'populacao'))}
      ${secao(7, 'O que isso causa ao patrimônio público', impactoEditorial(n, 'patrimonio'))}
      ${secao(8, 'Consequências administrativas e jurídicas', `<div class="lei"><p>${esc(m.consequencias || '')}</p></div>`)}
      ${secao(9, 'Medidas já tomadas e medidas cabíveis', `${n.perguntas?.length ? `<h3>O que ${esc(n.orgao_cobrado || 'a Prefeitura')} precisa responder</h3><ul class="q">${n.perguntas.map(q => `<li>${esc(q)}</li>`).join('')}</ul>` : ''}${medidasBloco(m)}`)}
    ${secao(10, 'Conclusão crítica', `<div class="analise">${(n.analise || []).map(p => `<p>${esc(p)}</p>`).join('')}</div>${leituraEditorial(n)}`)}
</div>`;
    const tematica = n.estrutura_editorial ? noticiaTematica(n) : '';
    const art = (tematica || artPadrao).replace(/<\/div>$/, '') + `      ${rel.length ? `<h2>Casos do dossiê ligados</h2>${list(rel, cardCaso, 'g2')}` : ''}
      ${mpceBloco('noticia', n)}
      <div id="article-docs" class="article-docs"></div>
      ${n.documentos?.length ? `<h2 id="guia-fontes">Documentos e onde conferir</h2><ul class="src">${n.documentos.map(d => `<li><a href="${esc(d.u)}" target="_blank" rel="noopener">${esc(d.t)} ↗</a></li>`).join('')}</ul>` : ''}
      <p class="note">Esta página separa o fato, atribuído à fonte, da nossa opinião. Se você é citado e quer se manifestar, veja <a href="#/sobre">como pedir correção</a>.</p></div>`;
    return `<header class="casehead"><div class="wrap">${M ? `<div class="heroimg">${SCENES.item(n, true)}</div>` : ''}<div class="row"><div class="c8">
      <div class="chips"><a class="chip" href="#/noticias">← Notícias</a><span class="chip">${esc(fmtData(n.data))}</span><span class="chip">${esc(n.veiculo)}</span></div>
      <h1>${esc(n.titulo)}</h1>${n.subtitulo ? `<p class="lead">${esc(n.subtitulo)}</p>` : ''}${assinatura('noticia/' + n.id)}${updates?.notes('noticia/' + n.id, qs) || ''}${M ? E.line : ''}</div>${M ? '' : `<div class="c4 heroimg" style="margin-top:0">${SCENES.item(n, true)}</div>`}</div></div></header>
      <div class="wrap casebody"><div class="row"><article class="c8">${art}</article>${M ? '' : `<aside class="c4 aside">${E.box}<div class="box toc"><h4>Nesta página</h4><div id="toc"></div></div><div class="box"><h4>Fonte original</h4><a class="btn ghost block" href="${esc(n.url)}" target="_blank" rel="noopener">Abrir ${esc(n.veiculo)} ↗</a></div></aside>`}</div></div>${M ? E.bar : ''}`;
  }

  function acervo() {
    return `<section class="block"><div class="wrap"><h1>Acervo documental</h1>
      <p class="lead">Encontre e baixe os documentos do dossiê.</p>
      <div id="archive-catalog" class="archive-catalog"><p role="status">Carregando arquivos…</p></div></div></section>`;
  }

  /* ---------- LINHA DO TEMPO ---------- */
  function tempo() {
    const evs = CASOS.flatMap(c => (c.datas || []).map(d => ({ ...d, c }))).concat((X.marcos || []).map(m => ({ ...m, c: null }))).sort((a, b) => a.data.localeCompare(b.data));
    let yr = '';
    const items = evs.map(e => { const y = e.data.slice(0, 4); const h = y !== yr ? `<div class="yr">${y}</div>` : ''; yr = y;
      return `${h}<div class="ev" data-a="${esc(e.c ? e.c.area : 'Marco')}" data-t="${esc(norm(e.evento + ' ' + (e.c ? e.c.titulo + JSON.stringify(e.c.pessoas) : '')))}"><time>${fmtData(e.data)}</time> ${e.c ? `<span class="chip">${esc(e.c.area)}</span>` : '<span class="chip st-juizo">Marco</span>'}<div style="margin-top:6px">${esc(e.evento)}</div>${e.c ? `<a href="/caso/${e.c.id}/" style="font-size:14px">${esc(e.c.titulo)} →</a>` : ''}</div>`; }).join('');
    return `<section class="block"><div class="wrap"><div class="kicker">Cronologia</div><h1>Linha do tempo</h1>
      <p class="lead">Todos os fatos datados do dossiê, em ordem. Use os filtros para ver uma área ou uma pessoa.</p>
      <h2 style="margin-top:var(--s5)">Como o dinheiro anda</h2><p>O caminho que todo recurso público percorre, e em que ponto de cada etapa os documentos de Acopiara mostram falhas.</p>
      ${M ? fluxoM() : fluxo()}
      <div class="filters" style="grid-template-columns:2fr 1fr"><input id="tq" type="search" placeholder="Filtrar por nome, empresa, palavra…"><select id="ta"><option value="">Todas as áreas</option>${areas().map(a => `<option>${esc(a.nome)}</option>`).join('')}</select></div>
      <div class="tl" id="tl">${items}</div></div></section>`;
  }
  function fluxoM() { return `<div class="recs" style="margin:var(--s3) 0">${(X.fluxo || []).map((e, i) => `<div class="rec"><div class="h">${i + 1}. ${esc(e.etapa)}</div><p style="font-size:15px;margin-bottom:8px">${esc(e.descricao)}</p><p style="font-size:14px;color:var(--alerta);margin:0">⚠ ${esc(e.falha || '')}</p></div>`).join('')}</div>`; }
  function fluxo() {
    const et = X.fluxo || [];
    return `<ol class="fluxo" aria-label="Caminho do dinheiro público">${et.map((e, i) => `<li><div class="fx"><span class="fn">${i + 1}</span><h4>${esc(e.etapa)}</h4><p>${esc(e.descricao)}</p></div><p class="ff">⚠ ${esc(e.falha || '')}</p></li>`).join('')}</ol>`;
  }
  function wrapSvg(t, n) { const ws = String(t).split(' '), out = []; let c = ''; ws.forEach(w => { if ((c + ' ' + w).trim().length > n) { out.push(c.trim()); c = w; } else c += ' ' + w; }); if (c.trim()) out.push(c.trim()); return out; }

  /* ---------- DINHEIRO: o que chega × o que vira serviço ---------- */
  function federalOverview(d) {
    const u = d.universo;
    if (!u) return '';
    const rows = [
      ['Programas comparados nesta página','jan./2025 a set./2026',brlAud(u.programas_comparados)],
      ['FPM, royalties e outras constitucionais','jan./2025 a set./2026, na base',brlAud(u.constitucionais)],
      ['Fundeb','jan./2025 a set./2026, na base',brlAud(u.fundeb)],
      ['Outras ações fora do quadro de programas','jan./2025 a set./2026',brlAud(u.outras_acoes)],
      ['Registros adicionais de outubro e novembro','out./2026 a nov./2026, parcial',brlAud(u.outubro_novembro)],
      ['Total identificado na base','jan./2025 a nov./2026, parcial',brlAud(u.total)]
    ];
    return `<section class="money-scope" aria-labelledby="d-contexto"><div class="kicker">O tamanho da conta</div><h2 id="d-contexto">O total das transferências e o recorte da comparação</h2>
      <p>A base federal analisada identifica ${fmtN(u.total)} destinados a Acopiara, seus fundos e unidades. O quadro de aplicação abaixo compara ${fmtN(u.programas_comparados)} de programas selecionados, até setembro de 2026. FPM, Fundeb, outras ações e os registros de meses posteriores explicam a diferença.</p>
      <dl class="scope-totals"><div><dt>Total na base federal</dt><dd class="scope-number">${brlAud(u.total)}</dd><small>${esc(u.periodo)}</small></div><div><dt>Programas comparados</dt><dd class="scope-number">${brlAud(u.programas_comparados)}</dd><small>jan./2025 a set./2026</small></div></dl>
      <details class="scope-details"><summary>Veja a conta que liga os dois valores</summary>${tabela([['Parcela','Período','Valor'],...rows])}<p>As outras ações incluem dinheiro direto na escola, cultura, defesa civil, agricultura, saneamento, infraestrutura escolar e transferências especiais. Receita recebida, valor de contrato e pagamento são etapas diferentes: somá-los entre si contaria o mesmo dinheiro mais de uma vez.</p></details>
      <p class="note">Fonte: base mensal de transferências do Portal da Transparência/CGU, coletada em 24/11/2026. Novembro é parcial e a cobertura temporal varia por ação. <a href="${esc(u.csv)}" download>Baixar a base resumida por mês e ação (CSV)</a> · <a href="${esc(u.fonte_url)}" target="_blank" rel="noopener">Consultar a fonte oficial ↗</a></p></section>`;
  }
  function dinheiro() {
    const d = X.dinheiro || { linhas: [] }, D = DIN || {};
    const tot = somarProgramas(d.linhas);
    const comb = (D.combustivel || []).filter(r => r.prod === 'DIESEL S10'), acima = comb.filter(r => r.dif > 0), excesso = acima.reduce((a, r) => a + r.dif, 0), abaixo = -comb.filter(r => r.dif < 0).reduce((a,r)=>a+r.dif,0), saldo = excesso - abaixo;
    const gen = Object.entries(D.genericos || {}), genTot = gen.reduce((a, g) => a + g[1].total, 0);
    const est = D.estado || [], estTot = est.reduce((a, e) => a + e.valor, 0);
    const uniao = M ? `<div class="recs">${d.linhas.map(l => `<div class="rec"><div class="h">${esc(l.area)}</div><div class="muted" style="font-size:13px;margin-bottom:8px">${esc(l.recurso)}</div><dl><dt>Recebido</dt><dd>${brl(l.recebido)}</dd><dt>Pago</dt><dd>${brl(l.pago)}</dd><dt>Sem registro</dt><dd><b>${brl(somarProgramas([l]).g)}</b></dd></dl>${l.equivale ? `<p style="font-size:14px;margin:10px 0 0">${esc(l.equivale)}</p>` : ''}</div>`).join('')}</div>`
      : `<div class="tscroll"><table class="t"><thead><tr><th>Área e recurso</th><th class="num">Recebido</th><th class="num">Pago</th><th class="num">Sem registro de gasto</th><th style="min-width:160px">Proporção</th><th>Isso daria para…</th></tr></thead><tbody>
      ${d.linhas.map(l => `<tr><td><b>${esc(l.area)}</b><br><span class="muted">${esc(l.recurso)}</span></td><td class="num">${brl(l.recebido)}</td><td class="num">${brl(l.pago)}</td><td class="num"><b>${brl(somarProgramas([l]).g)}</b></td><td><div class="bar"><i style="width:${(100 * l.pago / l.recebido).toFixed(1)}%"></i></div><div class="muted" style="font-size:12px;margin-top:4px">${Math.round(100 * l.pago / l.recebido)}% aplicado</div></td><td>${esc(l.equivale || '')}</td></tr>`).join('')}</tbody></table></div>`;
    return `<section class="block"><div class="wrap"><div class="overview-intro"><div><div class="kicker">O dinheiro</div><h1>O que chega a Acopiara, e o que chega à população</h1>
      <p class="lead">A União e o Estado destinam recursos para saúde, educação, assistência e obras. Esta página confronta repasses com pagamentos identificados, compara o preço do diesel com uma referência regional e mostra compras sem descrição suficiente dos itens. Na consulta por fornecedor, distingue a reserva bruta, as anulações, o empenhado líquido e os pagamentos.</p></div><div class="overview-art">${SCENES.get('Dinheiro')}</div></div>
      <div class="kpis" style="margin-top:var(--s4)"><div class="kpi"><b>${fmtN(tot.g)}</b><span>da União sem gasto registrado com a fonte correspondente (${esc(d.recorte)})</span></div><div class="kpi"><b>${fmtN(saldo)}</b><span>saldo da comparação do diesel com a referência de Iguatu; ${acima.length} de ${comb.length} meses ficaram acima</span></div><div class="kpi"><b>${fmtN(genTot)}</b><span>em notas fiscais sem item identificado: remédios "de A a Z", peças e materiais "diversos"</span></div></div>
      <nav class="chips" style="margin:var(--s2) 0 var(--s4)"><a class="chip" href="#/dinheiro" data-jump="d-uniao">1. União</a><a class="chip" href="#/dinheiro" data-jump="d-estado">2. Estado</a><a class="chip" href="#/dinheiro" data-jump="d-preco">3. Comparação do diesel</a><a class="chip" href="#/dinheiro" data-jump="d-gen">4. Compras sem item</a><a class="chip" href="#/dinheiro" data-jump="d-forn">5. Fornecedores e pagamentos</a></nav>
      <div class="prose" style="max-width:none">
      ${federalOverview(d)}
      ${EXECUCAO ? `<section class="money-scope" aria-labelledby="d-empenhos-casos">
        <h2 id="d-empenhos-casos">Empenhos e pagamentos documentados nos casos</h2>
        <p>${EXECUCAO.registros.toLocaleString('pt-BR')} notas de ${EXECUCAO.casos} casos publicados, de ${esc(EXECUCAO.periodo)}, com corte em ${fmtData(EXECUCAO.corte)}. Cada empenho entra uma vez, mesmo quando citado em mais de um caso. A soma acompanha a execução das notas e exclui empenhos totalmente anulados e pagamentos estornados.</p>
        ${financialSummary(EXECUCAO)}
        <p>O recorte reúne as notas identificadas nos casos. Os valores de repasse, contrato e projeções aparecem nos seus próprios recortes.</p>
        <p><a href="data/execucao-dos-casos.json" download>Baixar a base de cálculo por empenho</a> · <a href="${esc(EXECUCAO.fonte.url)}" target="_blank" rel="noopener">${esc(EXECUCAO.fonte.titulo)} ↗</a></p>
      </section>` : ''}
      <h2 id="d-uniao">1. O que a União mandou e o que foi aplicado</h2><p>${esc(d.intro)}</p>
      ${chartBars({ titulo: `Recebido da União × pago com o mesmo recurso (R$, ${d.recorte})`, dados: [['Recebido', tot.r], ['Pago com a fonte correspondente', tot.p], ['Sem gasto registrado', tot.g]] })}
      ${uniao}<p class="note">${esc(d.nota)}</p>
      ${(d.textos || []).map(t => `<h3 style="margin-top:var(--s3)">${esc(t.titulo)}</h3>${t.paragrafos.map(p => `<p>${esc(p)}</p>`).join('')}`).join('')}
      <div class="concl"><span class="tag">Nossa leitura</span><p>A diferença de ${fmtN(tot.g)} entre repasses e pagamentos identificados exige conciliação por programa e fonte. Ela não é saldo bancário nem prova de desvio ou disponibilidade livre: pode envolver saldo anterior, prazo de execução, classificação ou relançamento. Extratos, restos a pagar e registros da execução devem mostrar o destino de cada recurso.</p></div>

      <h2 id="d-estado">2. Convênios e repasses registrados do Estado</h2><p>Valores pactuados em convênios e repasses estaduais registrados pelo Município no Tribunal de Contas: ${fmtN(estTot)} em transporte escolar, saúde, educação e obras. O valor pactuado não demonstra, sozinho, liberação integral ou pagamento; é necessário conferir as parcelas efetivamente transferidas.</p>
      </div><div class="estcards">${est.map(e => `<div class="est"><span class="muted" style="font-size:12.5px">${fmtData(e.data)} · ${esc(e.orgao)}</span><div class="v">${brl(e.valor)}</div><div class="o">${esc(e.objeto)}</div><p>${esc(e.nota)}</p>${e.caso ? `<a href="/caso/${e.caso}/" style="font-size:14px;margin-top:auto">Ver o caso relacionado →</a>` : ''}</div>`).join('')}</div>
      <div class="prose" style="max-width:none">
      <div class="concl" style="margin-top:var(--s3)"><span class="tag">Nossa leitura</span><p>O Estado paga transporte, saúde e obras em Acopiara, mas os planos de trabalho e as prestações de contas desses convênios não estão no portal da Prefeitura. Quem paga a conta, a população, tem o direito de ver obra por obra e repasse por repasse.</p></div>

      <h2 id="d-preco">3. Diesel: comparação com a referência de Iguatu</h2>
      <p>Cruzamos as notas fiscais de combustível informadas ao TCE-CE com o preço médio que a ANP coleta nos postos de Iguatu, a cidade pesquisada mais próxima. Em ${acima.length} de ${comb.length} meses de diesel, a média das notas ficou acima da referência: as diferenças positivas somam ${brl(excesso)}. Nos meses abaixo, a diferença no sentido contrário soma ${brl(abaixo)}; o saldo da comparação é ${brl(saldo)}. Essa conta regional não prova, por si, sobrepreço ou dano; requer confrontar produto, amostra e condições do contrato.</p>
      ${chartComb()}
      ${M ? '' : `<div class="tscroll"><table class="t"><thead><tr><th>Mês</th><th class="num">Litros</th><th class="num">Preço pago (R$/l)</th><th class="num">Bomba em Iguatu (R$/l)</th><th class="num">Diferença no mês</th></tr></thead><tbody>${comb.map(r => `<tr><td>${r.mes.slice(5)}/${r.mes.slice(0, 4)}</td><td class="num">${r.litros.toLocaleString('pt-BR')}</td><td class="num">${r.pago_medio.toFixed(2).replace('.', ',')}</td><td class="num">${r.iguatu.toFixed(2).replace('.', ',')}</td><td class="num" style="color:${r.dif > 0 ? 'var(--alerta)' : 'var(--ok)'}"><b>${r.dif > 0 ? '+' : ''}${brl(r.dif)}</b></td></tr>`).join('')}</tbody></table></div>`}
      <p class="note">Referência de varejo: a ANP não pesquisa Acopiara. A comparação utiliza a média de Iguatu e não substitui a análise de logística, condições de fornecimento e representatividade da amostra. As médias e diferenças da série estão arredondadas.</p>
      <div class="concl"><span class="tag">Nossa leitura</span><p>De junho de 2025 a fevereiro de 2026, as médias municipais ficaram próximas de R$ 6,48 em boa parte do período, com R$ 6,59 em novembro e R$ 6,498 em julho. A revisão deve examinar as cláusulas e as condições de execução, as oscilações de mercado e os pedidos de recomposição, sem tratar uma média regional como prova suficiente de prejuízo.</p></div>

      <h2 id="d-gen">4. Compras que ninguém consegue conferir</h2>
      <p>Para saber se um preço é justo, é preciso saber o que foi comprado. Em parte das notas fiscais informadas ao Tribunal de Contas, o item é descrito de forma genérica, sem nome do remédio, da peça ou do material. Assim, não há como comparar com tabelas oficiais, como a de preços máximos de medicamentos (CMED).</p>
      ${chartBars({ titulo: 'Notas fiscais com item genérico (R$, jan./2025 a set./2026)', dados: gen.map(g => [g[0], g[1].total]) })}
      ${gen.map(g => `<p><b>${esc(g[0])}:</b> ${g[1].forn.slice(0, 4).map(f => `${esc(f[0])} (${fmtN(f[1])})`).join('; ')}.</p>`).join('')}
      <div class="concl"><span class="tag">Nossa leitura</span><p>Comprar "medicamentos de A a Z" ou "peças e demais componentes" sem dizer quais é comprar no escuro. A nota fiscal precisa identificar cada item, quantidade e preço. Sem isso, superfaturamento não pode ser descartado, e o ônus de provar que o preço foi justo é da Prefeitura.</p></div>

      <h2 id="d-forn">5. Empenhos e pagamentos por fornecedor</h2>
      <p>Empresas e pessoas com notas no recorte de janeiro de 2025 a setembro de 2026, sem folha, impostos e repasses entre órgãos. O total em destaque é o empenhado líquido; abra a composição para ver o bruto, as anulações parciais e os pagamentos válidos ligados às mesmas notas. Pesquise por nome, área ou contratação.</p></div>
      <div class="filters" style="grid-template-columns:2fr 1fr 1fr"><input id="dq" type="search" placeholder="Empresa, objeto, CNPJ…"><select id="da"><option value="">Todas as áreas</option>${[...new Set((D.fornecedores || []).map(f => f.area))].sort().map(a => `<option>${esc(a)}</option>`).join('')}</select><select id="dm"><option value="">Qualquer forma de contratação</option>${[...new Set((D.fornecedores || []).map(f => f.modo))].sort().map(a => `<option>${esc(a)}</option>`).join('')}</select></div>
      <div class="count" id="dc"></div><div id="dl"></div><div class="btns" style="margin-top:var(--s2)"><button class="btn ghost" id="dmore">Mostrar mais</button></div>
      <p class="note">Fonte: TCE-CE, Sistema de Informações Municipais (SIM), notas de jan./2025 a set./2026. Empenhos totalmente anulados foram excluídos; as anulações parciais até 30/09/2026 foram descontadas. Pagamentos estornados foram excluídos. Reserva líquida e pagamento são valores diferentes; o pagamento pode ocorrer em outra competência.</p>
      </div></section>`;
  }
  function bindDin() {
    $$('[data-jump]').forEach(a => a.onclick = e => { e.preventDefault(); const t = document.getElementById(a.dataset.jump); if (t) window.scrollTo({ top: t.getBoundingClientRect().top + scrollY - 90, behavior: 'smooth' }); });
    const F = DIN.fornecedores || []; let lim = 30;
    const run = () => {
      const q = norm($('#dq').value), a = $('#da').value, m = $('#dm').value;
      const r = F.filter(f => (!a || f.area === a) && (!m || f.modo === m) && (!q || norm(f.nome + ' ' + f.objeto).includes(q)));
      $('#dc').textContent = `${r.length} fornecedores · ${brlAud(r.reduce((s, f) => s + f.total, 0))} em empenhos líquidos`;
      const v = r.slice(0, lim);
      $('#dl').innerHTML = M ? `<div class="recs">${v.map(f => `<div class="rec"><div class="h">${esc(f.nome)}</div><dl><dt>Composição</dt><dd>${financialDetail(f.financeiro)}</dd><dt>2025</dt><dd>${brl(f.a2025)}</dd><dt>2026</dt><dd>${brl(f.a2026)}</dd><dt>Área</dt><dd>${esc(f.area)}</dd><dt>Contratação</dt><dd>${esc(f.modo)}</dd></dl><p class="muted" style="font-size:13px;margin:8px 0 0">${esc(f.objeto)}</p></div>`).join('')}</div>`
        : `<div class="tscroll"><table class="t"><thead><tr><th>Fornecedor</th><th>Reserva e pagamento</th><th class="num">2025 (líquido)</th><th class="num">2026 (líquido)</th><th>Área</th><th>Contratação</th><th>Maior empenho: objeto</th></tr></thead><tbody>${v.map(f => `<tr><td><b>${esc(f.nome)}</b><br><span class="muted" style="font-size:12.5px">${f.n} empenho${f.n > 1 ? 's' : ''}</span></td><td>${financialDetail(f.financeiro)}</td><td class="num">${brl(f.a2025)}</td><td class="num">${brl(f.a2026)}</td><td>${esc(f.area)}</td><td>${esc(f.modo)}</td><td style="font-size:13px">${esc(f.objeto)}</td></tr>`).join('')}</tbody></table></div>`;
      $('#dmore').hidden = r.length <= lim;
    };
    $('#dmore').onclick = () => { lim += 50; run(); };
    ['#dq', '#da', '#dm'].forEach(i => $(i).addEventListener('input', () => { lim = 30; run(); }));
    run();
  }

  /* ---------- PESSOAS ---------- */
  function todasPessoas() {
    const pessoas = new Map();
    const acentos = nome => nome.normalize('NFD').match(/\p{M}/gu)?.length || 0;
    function adicionar(nome, papel, casos = []) {
      const chave = PROFILES.key(nome);
      if (!chave) return;
      const grafia = PROFILES.displayName(nome).normalize('NFC');
      const pessoa = pessoas.get(chave) || { nome: grafia, papeis: new Set(), casos: [] };
      if (acentos(grafia) > acentos(pessoa.nome)) pessoa.nome = grafia;
      if (papel) pessoa.papeis.add(papel);
      for (const caso of casos) if (caso && !pessoa.casos.includes(caso)) pessoa.casos.push(caso);
      pessoas.set(chave, pessoa);
    }
    CASOS.forEach(c => (c.pessoas || []).forEach(p => adicionar(p.nome, p.papel, [c])));
    (X.pessoas_extra || []).forEach(p => adicionar(p.nome, p.papel));
    PERF.forEach(p => adicionar(p.nome, p.cargo, (p.casos || []).map(id => CASOS.find(c => c.id === id))));
    return [...pessoas.values()].sort((a, b) => b.casos.length - a.casos.length || a.nome.localeCompare(b.nome, 'pt-BR'));
  }
  // separa "22 meses; média R$ 14.205, máximo R$ 17.500 (na folha em out./2026)" em colunas
  function salCols(s) {
    const t = String(s); const me = /^(\d+) meses?/.exec(t), md = /média R\$ ([\d.]+)/.exec(t), mx = /máximo R\$ ([\d.]+)/.exec(t), sit = /\(([^)]*)\)\s*$/.exec(t), per2 = /meses? \(([^)]*)\)/.exec(t);
    return { meses: me ? me[1] + (per2 ? ` (${per2[1]})` : '') : '', media: md ? 'R$ ' + md[1] : '', maximo: mx ? 'R$ ' + mx[1] : '', sit: sit ? sit[1] : '', extra: /dois vínculos/.test(t) ? 'dois vínculos simultâneos' : '' };
  }
  function salTabela() {
    const s = X.salarios || { linhas: [] };
    const rows = s.linhas.map(r => { const f = salCols(r[2]); return [r[0], r[1], f.meses + (f.extra ? '; ' + f.extra : ''), f.media, f.maximo, f.sit, r[3], r[4], r[5]]; });
    return tabela([['Profissional', 'Cargo', 'Meses na folha', 'Média mensal', 'Máximo', 'Situação', 'Horas em Acopiara', 'Horas em outras cidades', 'Total semanal'], ...rows], { id: 'stb', data: 1 });
  }
  function avatar(p) { return window.PROFILES?.avatar(p, initials(p.nome)) || `<span class="avatar" aria-hidden="true">${initials(p.nome)}</span>`; }
  function initials(n) { const p = n.split(' ').filter(w => w.length > 2); return (p[0][0] + (p[p.length - 1] || ' ')[0]).toUpperCase(); }
  function pessoas() {
    const P = todasPessoas(); const s = X.salarios || { linhas: [] };
    const linhas = P.map(p => [p.nome, [...p.papeis].filter(Boolean).join('; '), p.casos.length]);
    const tab = M ? `<div class="recs" id="pt">${P.map(p => `<a class="rec" style="text-decoration:none;color:inherit" href="#/pessoa/${encodeURIComponent(p.nome)}" data-t="${esc(norm(p.nome + ' ' + [...p.papeis].join(' ')))}" data-qtd="${p.casos.length}"><div class="h person-list-identity">${avatar(p)}<span>${esc(p.nome)}</span></div><div class="muted" style="font-size:14px">${esc([...p.papeis].filter(Boolean).join('; '))}</div><div style="font-size:13px;margin-top:6px">${p.casos.length} caso${p.casos.length === 1 ? '' : 's'}</div></a>`).join('')}</div>`
      : `<div class="tscroll"><table class="t" id="pt"><thead><tr><th>Nome</th><th>Papel nos documentos</th><th>Casos</th></tr></thead><tbody>${P.map(p => `<tr data-t="${esc(norm(p.nome + ' ' + [...p.papeis].join(' ')))}" data-qtd="${p.casos.length}"><td><div class="person-list-identity">${avatar(p)}<a href="#/pessoa/${encodeURIComponent(p.nome)}"><b>${esc(p.nome)}</b></a></div></td><td>${esc([...p.papeis].filter(Boolean).join('; '))}</td><td>${p.casos.map(c => `<a href="/caso/${c.id}/">${esc(c.titulo)}</a>`).join('<br>')}</td></tr>`).join('')}</tbody></table></div>`;
    return `<section class="block"><div class="wrap"><div class="kicker">Pessoas</div><h1>Quem aparece nos documentos</h1>
      <p class="lead">Agentes públicos, empresas e pessoas citadas nos atos oficiais, com os casos em que aparecem. Aparecer aqui não significa culpa.</p>
      <p><a class="btn ghost" href="#/diarias">Consultar diárias pagas por pessoa e ano ↗</a></p>
      ${PERF.length ? `<h2 style="margin-top:var(--s5)">Quem decide</h2><div class="grid people-directory ${M ? '' : 'g3'}" style="margin-bottom:var(--s5)">${PERF.map(p => `<a class="card" href="#/pessoa/${encodeURIComponent(p.nome)}"><div class="body"><div class="perfil">${avatar(p)}<div><h3 style="font-size:17px">${esc(p.nome)}</h3><div class="meta" style="margin-top:6px">${esc(PROFILES.role(p))}</div></div></div><p class="profile-summary">${esc(PROFILES.summary(p.nome) || (p.bio.length > 160 ? p.bio.slice(0, p.bio.lastIndexOf(' ', 150)) + '…' : p.bio))}</p></div></a>`).join('')}</div>` : ''}
      <h2>Todos os citados</h2>
      <div class="filters" style="grid-template-columns:2fr 1fr"><input id="pq" type="search" placeholder="Buscar por nome ou cargo…"><select id="pc"><option value="">Todos</option><option value="1">Com mais de um caso</option></select></div>
      ${tab}
      <h2 style="margin-top:var(--s5)" id="salarios">${esc(s.titulo)}</h2>${(s.intro || []).map(p => `<p>${esc(p)}</p>`).join('')}
      <input id="sq" class="field" type="search" placeholder="Filtrar por nome, cidade, cargo…" style="margin:var(--s1) 0 var(--s2)">
      ${salTabela()}<p class="note">${esc(s.nota)}</p></div></section>`;
  }
  function pessoa(nome) {
    const chave = PROFILES.key(nome);
    const p = todasPessoas().find(x => PROFILES.key(x.nome) === chave);
    const pf = PERF.find(x => PROFILES.key(x.nome) === chave);
    if (!p) return `<section class="block"><div class="wrap"><h1>Pessoa não encontrada</h1><a href="#/pessoas">Voltar</a></div></section>`;
    const sal = (X.salarios?.linhas || []).filter(r => PROFILES.key(r[0]) === chave);
    const lado = pf ? `<div class="box"><h4>Contatos oficiais</h4>${pf.contatos.map(c => `<a class="btn ghost block" style="margin-bottom:8px" href="${esc(c.u)}" target="_blank" rel="noopener">${esc(c.t)} ↗</a>`).join('')}<p class="muted" style="font-size:13px;margin:8px 0 0">Publicamos só canais institucionais. Telefones e endereços pessoais não são divulgados.</p></div>` : '';
    return `<section class="block"><div class="wrap"><div class="chips"><a class="chip" href="#/pessoas">← Pessoas</a></div>
      <div class="row" style="margin-top:var(--s3)"><div class="c8">
      <div class="perfil profile-heading">${avatar(pf || p)}<div><h1 style="font-size:clamp(28px,3.4vw,40px);margin-bottom:8px">${esc(p.nome)}</h1><p class="lead" style="margin:0">${esc(pf ? PROFILES.role(pf) + (pf.partido ? ' · ' + pf.partido : '') : [...p.papeis].filter(Boolean).join('; '))}</p></div></div>
      <div class="prose" style="margin-top:var(--s4)">
      ${pf ? `<h2>Quem é</h2><p>${esc(PROFILES.summary(nome) || pf.bio)}</p>` : PROFILES.summary(nome) ? `<h2>Quem é</h2><p>${esc(PROFILES.summary(nome))}</p>` : ''}
      ${PROFILES.biography(nome)}
      ${PROFILES.audit(nome)}
      ${PROFILES.dossierContext(nome)}
      ${pf ? `${financialSummary(pf.gestao?.financeiro)}${pf.historico?.length ? `<h2>Cargos e funções</h2><ul class="q">${pf.historico.map(h => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}<h2>O que assinou ou decidiu nos documentos</h2><p>${esc(pf.atos)}</p>
        ${pf.declaracoes?.length ? `<h2>O que disse publicamente</h2>${pf.declaracoes.map(d => `<p><b>${fmtData(d.data)}.</b> ${esc(d.texto)} <a href="${esc(d.url)}" target="_blank" rel="noopener">Fonte ↗</a></p>`).join('')}` : ''}` : ''}
      ${sal.length ? `<h2>Vínculos e jornada (indício a apurar)</h2>${sal.map(r => `<div class="box"><div class="nums">${X.salarios.colunas.map((c, i) => `<div><span>${esc(c)}</span><b>${nb(r[i])}</b></div>`).join('')}</div></div>`).join('')}` : ''}
      <h2>Casos em que aparece</h2>${p.casos.length ? list(p.casos, cardCaso, 'g2') : '<p>Citado em tabela de vínculos ou em ato oficial.</p>'}
      <p class="note">Aparecer em um documento oficial não significa ter cometido irregularidade. Correções e manifestações: veja <a href="#/sobre">Sobre</a>.</p>${PROFILES.provenance(nome)}</div></div>
      <aside class="c4 aside profile-side">${PROFILES.channels(nome)}${lado}</aside></div></div></section>`;
  }

  /* ---------- FISCALIZE ---------- */
  function fiscalize() {
    return `<section class="block"><div class="wrap"><div class="row"><div class="c8"><div class="kicker">Fiscalize você também</div><h1>Como conferir tudo isso sozinho</h1>
      <p class="lead">${esc(X.fiscalize_intro)}</p>${pageShareButton('fiscalize', '', 'Compartilhar este guia')}<div class="guide-tools"><div><h3>Pesquise nos portais</h3><p>A busca do site também procura nos portais oficiais.</p></div><button class="btn solid" data-open-search>${ic('busca')}Pesquisar</button></div>
      <div style="margin-top:var(--s4)">${(X.tutoriais || []).map((t, i) => `<details class="tut" id="tut-${i}"><summary><span class="n">${i + 1}</span>${esc(t.titulo)}</summary><div class="in">
        <p>${esc(t.para_que)}</p>${t.link ? `<p><a class="btn azul" href="${esc(t.link)}" target="_blank" rel="noopener">Abrir ${esc(t.site)} ↗</a></p>` : ''}
        <ol>${t.passos.map(s => `<li>${esc(s)}</li>`).join('')}</ol>${t.dica ? `<p class="lei"><b>Dica:</b> ${esc(t.dica)}</p>` : ''}${pageShareButton('fiscalize', i, 'Compartilhar este passo a passo')}</div></details>`).join('')}</div></div>
</div></div></section>`;
  }

  /* ---------- DENUNCIE ---------- */
  function denuncie() {
    const ar = [...new Set(CASOS.map(c => c.area))].sort();
    return `<section class="block"><div class="wrap"><div class="row"><div class="c8"><div class="kicker">Participe</div><h1>Envie uma denúncia, reclamação ou notícia</h1>
      <p class="lead">Viu algo errado no serviço público de Acopiara? Recebeu um "não tem vaga" que não fez sentido? Tem um documento, uma foto ou uma data? Conte aqui. Você pode enviar sem se identificar.</p>
      <form class="form" id="fden" novalidate style="margin-top:var(--s4)">
        <div class="two"><div><label class="lb" for="d-tipo">O que você quer enviar</label><select class="field" id="d-tipo" name="tipo"><option value="denuncia">Denúncia</option><option value="reclamacao">Reclamação de serviço</option><option value="noticia">Notícia ou informação</option><option value="correcao">Pedido de correção</option><option value="outro">Outro</option></select></div>
        <div><label class="lb" for="d-area">Área</label><select class="field" id="d-area" name="area"><option value="">Escolha</option>${ar.map(a => `<option>${esc(a)}</option>`).join('')}<option>Outra</option></select></div></div>
        <div class="two"><div><label class="lb" for="d-local">Onde aconteceu</label><input class="field" id="d-local" name="local" placeholder="Bairro, distrito, posto, escola…"></div>
        <div><label class="lb" for="d-quando">Quando</label><input class="field" id="d-quando" name="quando" placeholder="Data ou período"></div></div>
        <div><label class="lb" for="d-texto">O que aconteceu</label><textarea class="field" id="d-texto" name="texto" required minlength="30" placeholder="Descreva o fato com o máximo de detalhes: o que, quem (cargo ou setor), quando, onde, como você sabe."></textarea></div>
        <div><label class="lb" for="d-links">Links de documentos, fotos ou publicações (opcional)</label><input class="field" id="d-links" name="links" placeholder="Cole links do Google Drive, Diário Oficial, redes sociais…"></div>
        <label class="check"><input type="checkbox" id="d-anon" name="anonimo" checked> Enviar de forma anônima</label>
        <div id="d-cont" hidden><label class="lb" for="d-contato">Como podemos falar com você (opcional)</label><input class="field" id="d-contato" name="contato" placeholder="E-mail ou telefone"></div>
        <input type="text" name="site" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
        <div class="alert"><b>Antes de enviar:</b> não escreva dados de saúde, documentos ou endereço de terceiros sem necessidade. Tudo o que chega é conferido com documentos públicos antes de qualquer publicação, e quem é citado pode se manifestar. Informação falsa dada de má-fé pode ser crime (Código Penal, art. 339).</div>
        <div class="btns"><button class="btn solid" type="submit">Enviar</button></div><div id="d-res" aria-live="polite"></div>
      </form></div>
      <aside class="c4 aside"><div class="box"><h4>Urgência ou crime em andamento</h4><p style="font-size:15px">Procure diretamente os canais oficiais. Este site não substitui a polícia nem o Ministério Público.</p>
        <a class="btn ghost block" style="margin-bottom:8px" href="https://www.mpce.mp.br/ouvidoria/" target="_blank" rel="noopener">Ouvidoria do MPCE ↗</a><a class="btn ghost block" style="margin-bottom:8px" href="https://www.tce.ce.gov.br/ouvidoria" target="_blank" rel="noopener">Ouvidoria do TCE-CE ↗</a><a class="btn ghost block" href="https://falabr.cgu.gov.br/" target="_blank" rel="noopener">Fala.BR (verba federal) ↗</a></div>
        <div class="box"><h4>Seus direitos</h4><p style="font-size:15px">Denunciar irregularidade é direito de todo cidadão, e a lei protege a identidade de quem informa (Lei 13.608/2018).</p><a class="btn ghost block" href="#/direitos">Questionar não é crime</a></div></aside></div></div></section>`;
  }
  function bindDen() {
    const f = $('#fden'); $('#d-anon').onchange = e => $('#d-cont').hidden = e.target.checked;
    f.onsubmit = async e => {
      e.preventDefault(); const d = Object.fromEntries(new FormData(f)); d.anonimo = $('#d-anon').checked; const out = $('#d-res');
      if ((d.texto || '').trim().length < 30) { out.innerHTML = '<div class="alert err">Descreva o fato com pelo menos 30 caracteres.</div>'; return; }
      $('button[type=submit]', f).disabled = true; out.innerHTML = '<p class="muted">Enviando…</p>';
      const r = await API.denuncia(d);
      out.innerHTML = r.protocolo ? `<div class="alert ok"><b>Recebido.</b> Seu protocolo é <b>${esc(r.protocolo)}</b>. Guarde-o para acompanhar ou complementar.</div>` : `<div class="alert err">${esc(r.erro || 'Não foi possível enviar.')} Se preferir, use a Ouvidoria do Ministério Público.</div>`;
      if (r.protocolo) f.reset(); $('button[type=submit]', f).disabled = false;
    };
  }

  /* ---------- SOBRE ---------- */
  function sobre() {
    return `<section class="block"><div class="wrap"><div class="row"><div class="c8"><div class="kicker">Sobre o projeto</div><h1>${esc(X.sobre?.titulo)}</h1>
      <div class="prose">${(X.sobre?.secoes || []).map(s => `<h2${s.id ? ` id="${esc(s.id)}"` : ''}>${esc(s.titulo)}</h2>${s.paragrafos.map(p => `<p>${esc(p)}</p>`).join('')}`).join('')}
      <h2>Linha editorial</h2><p>Nossos princípios, metas e a estrutura que toda matéria segue estão em <a href="#/editorial">Linha editorial</a>.</p><h2>Correções e direito de resposta</h2><p>Se você é citado, encontrou um erro ou tem um documento que muda a leitura de um caso, envie pelo <a href="#/denuncie">formulário</a>, escolhendo "Pedido de correção". A manifestação é analisada e, quando procedente, o caso é corrigido com registro da data.</p><h2>Contato</h2><p>Fale com a redação pelo <a href="https://www.instagram.com/siteacopiaratransparente" target="_blank" rel="noopener noreferrer">Instagram do portal</a>, inclusive para pedir correção ou direito de resposta.</p></div></div></div></div></section>`;
  }

  /* ---------- BUSCA ---------- */
  let IDX = null;
  function index() {
    if (IDX) return IDX;
    const it = [];
    it.push({
      tipo: 'Consulta', titulo: 'Diárias pagas em Acopiara', sub: 'Beneficiários, valores por ano, destinos e motivos',
      href: '#/diarias', t: 'diarias viagens pagamento servidor vereador beneficiario', tt: 'diarias pagas em acopiara'
    });
    CASOS.forEach(c => it.push({ tipo: 'Caso', titulo: c.titulo, sub: c.resumo, href: '/caso/' + c.id + '/', area: c.area, ano: c.periodo?.inicio?.slice(0, 4), fim: (c.periodo?.fim || c.periodo?.inicio || '').slice(0, 4), status: c.status, t: norm([c.titulo, c.resumo, c.area, c.secretaria, (c.o_que_aconteceu || []).join(' '), JSON.stringify(c.tabelas || []), (c.pessoas || []).map(p => p.nome + ' ' + p.papel).join(' ')].join(' ')), tt: norm(c.titulo) }));
    NOT.forEach(n => it.push({ tipo: 'Notícia', titulo: n.titulo, sub: n.veiculo + ' · ' + fmtData(n.data), href: '/noticia/' + n.id + '/', area: (n.tags || [])[0], ano: n.data.slice(0, 4), fim: n.data.slice(0, 4), t: norm([n.titulo, n.fato, (n.analise || []).join(' '), n.veiculo, (n.tags || []).join(' ')].join(' ')), tt: norm(n.titulo) }));
    todasPessoas().forEach(p => { const profile = PROFILES.get(p.nome); it.push({ tipo: 'Pessoa', titulo: p.nome, sub: PROFILES.summary(p.nome) || [...p.papeis].filter(Boolean).join('; '), href: '#/pessoa/' + encodeURIComponent(p.nome), t: norm([p.nome, ...p.papeis, profile?.resumo || '', ...(profile?.trajetoria || []).map(t => t.titulo + ' ' + t.texto), ...(profile?.conferencia || []).map(t => t.titulo + ' ' + t.texto)].join(' ')), tt: norm(p.nome) }); });
    (X.tutoriais || []).forEach((t, i) => it.push({ tipo: 'Tutorial', titulo: t.titulo, sub: t.para_que, href: '#/fiscalize', t: norm(t.titulo + ' ' + t.para_que + ' ' + t.passos.join(' ')), tt: norm(t.titulo) }));
    CASOS.forEach(c => (c.datas || []).forEach(d => it.push({ tipo: 'Data', titulo: fmtData(d.data) + ' · ' + d.evento, sub: c.titulo, href: '/caso/' + c.id + '/', area: c.area, ano: d.data.slice(0, 4), fim: d.data.slice(0, 4), t: norm(d.evento + ' ' + c.titulo), tt: norm(d.evento) })));
    return IDX = it;
  }
  const EXT = [
    ['Portal da Transparência (União)', q => 'https://portaldatransparencia.gov.br/busca?termo=' + encodeURIComponent(q)],
    ['PNCP: contratações', q => 'https://pncp.gov.br/app/editais?q=' + encodeURIComponent(q + ' Acopiara')],
    ['Diário Oficial dos Municípios', q => 'https://www.google.com/search?q=' + encodeURIComponent('site:diariomunicipal.com.br/aprece Acopiara "' + q + '"')],
    ['Site da Prefeitura', q => 'https://www.google.com/search?q=' + encodeURIComponent('site:acopiara.ce.gov.br "' + q + '"')],
    ['Câmara Municipal', q => 'https://www.google.com/search?q=' + encodeURIComponent('site:camaraacopiara.ce.gov.br "' + q + '"')],
    ['TCE-CE', q => 'https://www.google.com/search?q=' + encodeURIComponent('site:tce.ce.gov.br Acopiara "' + q + '"')],
    ['Ministério Público (MPCE)', q => 'https://www.google.com/search?q=' + encodeURIComponent('site:mpce.mp.br Acopiara "' + q + '"')],
    ['Ceará Transparente', q => 'https://www.google.com/search?q=' + encodeURIComponent('site:cearatransparente.ce.gov.br Acopiara "' + q + '"')],
    ['Querido Diário', q => 'https://queridodiario.ok.org.br/pesquisa?term=' + encodeURIComponent(q)],
  ];
  function openSearch(q0) {
    const m = $('#modal'), ar = areas().map(a => a.nome), anos = ['2025', '2026'];
    m.innerHTML = `<div class="in" role="dialog" aria-label="Pesquisar"><div class="mh"><h3>Pesquisar</h3><button class="ibtn" data-x aria-label="Fechar">${ic('x')}</button></div><div class="mb">
      <div class="search-in"><input class="field" id="sq0" aria-label="Pesquisar no dossiê" type="search" placeholder="Nome, empresa, valor, assunto…" value="${esc(q0 || '')}" autocomplete="off"></div>
      <details style="margin-top:12px"><summary style="cursor:pointer;font-weight:600;font-size:14px">Pesquisa avançada</summary><div class="adv">
        <select class="field" id="sq-tipo" aria-label="Tipo de conteúdo"><option value="">Tudo</option><option>Caso</option><option>Notícia</option><option>Pessoa</option><option>Tutorial</option><option>Data</option></select>
        <select class="field" id="sq-area" aria-label="Área"><option value="">Todas as áreas</option>${ar.map(a => `<option>${esc(a)}</option>`).join('')}</select>
        <select class="field" id="sq-ano" aria-label="Período"><option value="">Todo o período</option>${anos.map(a => `<option>${a}</option>`).join('')}</select>
        <select class="field" id="sq-st" aria-label="Situação"><option value="">Qualquer situação</option><option>comprovado</option><option>indício a apurar</option><option>em juízo</option></select>
      </div><label class="check" style="margin-top:12px"><input type="checkbox" id="sq-exato"> Frase exata</label></details>
      <div id="sq-res" class="res" aria-live="polite"></div><div id="sq-ext"></div></div></div>`;
    openLayer(m); const inp = $('#sq0'); inp.focus({ preventScroll: true });
    const run = () => {
      const raw = inp.value.trim(), q = norm(raw), ex = $('#sq-exato').checked, tipo = $('#sq-tipo').value, area = $('#sq-area').value, ano = $('#sq-ano').value, st = $('#sq-st').value;
      const toks = ex ? [q] : q.split(/\s+/).filter(Boolean);
      let r = index().filter(x => (!tipo || x.tipo === tipo) && (!area || x.area === area) && (!ano || (x.ano && x.ano <= ano && (x.fim || x.ano) >= ano)) && (!st || x.status === st) && toks.every(t => x.t.includes(t)));
      r = r.map(x => ({ x, s: toks.reduce((a, t) => a + (x.tt.includes(t) ? 5 : 0) + (x.t.split(t).length - 1), 0) + (x.tipo === 'Caso' ? 2 : x.tipo === 'Notícia' ? 1 : 0) })).sort((a, b) => b.s - a.s).map(o => o.x);
      $('#sq-res').innerHTML = !toks.length && !tipo && !area && !ano && !st ? '<p class="muted" style="margin-top:16px">Digite para pesquisar em casos, notícias, pessoas, datas e tutoriais.</p>' : r.length ? `<p class="count">${r.length} resultado${r.length > 1 ? 's' : ''} no site</p>` + r.slice(0, 60).map(x => `<a href="${x.href}"><small>${esc(x.tipo)}${x.area ? ' · ' + esc(x.area) : ''}</small><b>${esc(x.titulo)}</b><span>${esc((x.sub || '').slice(0, 170))}</span></a>`).join('') : '<p class="muted" style="margin-top:16px">Nada encontrado no site. Tente os portais oficiais abaixo.</p>';
      $('#sq-ext').innerHTML = raw ? `<h4 style="margin-top:var(--s3)">Pesquisar “${esc(raw)}” nos portais oficiais</h4><div class="ext">${EXT.map(([n, f]) => `<a href="${esc(f(raw))}" target="_blank" rel="noopener">${esc(n)}<span>↗</span></a>`).join('')}</div><p class="muted" style="font-size:13px;margin-top:8px">Abre o portal em outra aba com a pesquisa já feita. Alguns usam a busca do Google restrita ao site oficial.</p>` : '';
      $$('#sq-res a').forEach(a => a.onclick = () => closeLayer(m));
    };
    let tm; inp.oninput = () => { clearTimeout(tm); tm = setTimeout(run, 120); }; $$('#sq-tipo,#sq-area,#sq-ano,#sq-st,#sq-exato').forEach(e => e.onchange = run);
    inp.onkeydown = e => { if (e.key === 'Enter') { const a = $('#sq-res a'); if (a) { e.preventDefault(); a.click(); } } };
    closeable(m); run();
  }
  function layerFocusable(layer) {
    return $$('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex="0"]', layer)
      .filter(el => !el.closest('[hidden]') && el.getClientRects().length);
  }
  function openLayer(layer) {
    if ($('#modal').hidden && $('#sheet').hidden) layerTrigger = document.activeElement;
    [$('#modal'), $('#sheet')].forEach(other => { if (other !== layer) other.hidden = true; });
    layer.hidden = false;
    document.body.classList.add('overlay-open');
    $$('.top,main,.foot,.tabbar').forEach(el => el.inert = true);
    const panel = $('.in', layer);
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.tabIndex = -1;
    if (!panel.hasAttribute('aria-label') && !panel.hasAttribute('aria-labelledby')) panel.setAttribute('aria-label', ($('h2,h3', panel) || {}).textContent || 'Janela');
    $$('#btn-menu,#tab-mais').forEach(b => b.setAttribute('aria-expanded', String(layer.id === 'sheet')));
    (layerFocusable(layer)[0] || panel).focus({ preventScroll: true });
  }
  function closeLayer(layer, restore = true) {
    if (layer.hidden) return;
    layer.hidden = true;
    if (!$('#modal').hidden || !$('#sheet').hidden) return;
    document.body.classList.remove('overlay-open');
    $$('.top,main,.foot,.tabbar').forEach(el => el.inert = false);
    $$('#btn-menu,#tab-mais').forEach(b => b.setAttribute('aria-expanded', 'false'));
    if (restore && layerTrigger && layerTrigger.isConnected) layerTrigger.focus({ preventScroll: true });
    layerTrigger = null;
  }
  function closeable(m) {
    $$('[data-x]', m).forEach(b => b.onclick = () => closeLayer(m));
    m.onclick = e => { if (e.target === m) closeLayer(m); };
  }

  /* ---------- COMPARTILHAR ---------- */
  function pageShareButton(page, section, label) {
    return `<div class="page-share"><button class="btn ghost" data-share-page="${page}" data-share-section="${section}" aria-label="${esc(label)}">${ic('share')}${esc(label)}</button></div>`;
  }
  // Os trechos vêm do próprio conteúdo da página; páginas informativas não usam contadores de casos.
  // Curadoria institucional: não depende de raspar a página inteira nem de repetir o primeiro parágrafo.
  function pageOverview(p, X, title, lead) {
    const B=(titulo,texto)=>({secao:title,titulo,texto});
    const sets={
      editorial: [
        B('O poder público pertence ao povo','O Acopiara Transparente existe para que cada morador compreenda o que acontece com o dinheiro, os cargos, as casas e os serviços públicos. Fazemos oposição responsável, baseada em documentos, distinguindo fatos de hipóteses e garantindo direito de resposta.'),
        B('A regra deve valer para todos','Defendemos legalidade, impessoalidade, moralidade, publicidade e eficiência. Cargos, contratos, vagas e recursos não devem virar privilégios. Cobramos critérios públicos, fiscalização e serviços que atendam às necessidades da população.'),
        B('Transparência não é apenas publicar. É fazer compreender.','Defendemos a didaticidade da transparência pública: explicar quanto entrou, de onde veio, para onde vai, o que foi contratado, pago e entregue. Essa formulação parte de deveres legais existentes, como a Lei de Acesso à Informação, a Lei de Responsabilidade Fiscal e a Política Nacional de Linguagem Simples.'),
        B('Oito critérios para uma transparência efetiva','Didaticidade, acessibilidade e usabilidade, integralidade, tempestividade, contextualização e comparabilidade, rastreabilidade e verificabilidade, responsividade, materialidade e participação cidadã. Informação clara, atualizada, completa e verificável, respeitando privacidade e sigilo legal.'),
        B('Documentos precisam estar ao alcance do cidadão','Cobramos dos órgãos públicos resumos claros, dados abertos, tabelas comparáveis, links às fontes e indicadores de entrega. Nós mesmos assumimos o compromisso de explicar limitações, preservar originais e corrigir erros demonstrados.'),
        B('Notícia e investigação têm funções diferentes','Notícias apresentam fatos ou desdobramentos. Casos são dossiês permanentes com cronologia, provas e perguntas. A redação adapta a estrutura à finalidade: informar, explicar, orientar, investigar ou analisar. Evitamos duplicação e separamos análise e opinião dos fatos.'),
        B('A manchete provoca; os documentos sustentam','Antecipamos o problema com linguagem forte e proporcional à prova. Identificamos responsáveis quando documentados, explicamos termos técnicos e mostramos o que falta esclarecer. Não imputamos crimes nem confundimos suspeita com certeza. Preservamos privacidade, fontes reservadas e direito de resposta.'),
        B('O que queremos mudar em Acopiara','Notas públicas nas seleções, contratos disponíveis antes dos pagamentos, fila da saúde transparente, frequência dos servidores controlada e publicada, liberdade para cobrar serviços e cidadãos capazes de pedir documentos, representar ao Ministério Público e propor ação popular.')
      ],
      sobre: [
        B('Por que o portal existe','O dossiê reúne documentos públicos sobre os recursos de Acopiara em 2025 e 2026, para que qualquer morador compreenda receitas, contratações, pagamentos e serviços.'),
        B('De onde vêm as informações','Diários oficiais, portais de transparência, Tribunal de Contas, Portal Nacional de Contratações Públicas, cadastros de saúde, processos públicos e publicações oficiais. Cada caso indica documentos e meios de conferência.'),
        B('Automação não elimina erros','O portal utiliza tarefas programadas, processamento de documentos e ciclos de revisão com inteligência artificial. Podem ocorrer falhas de extração, interpretação, cálculo, atualização ou apresentação. Confira os originais e comunique divergências.'),
        B('Indício não é condenação','O portal distingue fatos documentados, indícios a apurar e questões em juízo. A presença de uma pessoa em documento não significa culpa.'),
        B('Privacidade, anonimato e direito de resposta','Dados pessoais de cidadãos, famílias beneficiárias e fontes reservadas são protegidos. O anonimato do projeto concentra a atenção nos documentos. Correções fundamentadas podem ser enviadas pelo formulário e serão registradas quando procedentes.'),
        B('Como medimos a audiência','O Stats4U registra acessos e presença estimada, em componente isolado. As contagens não identificam leitores e podem variar. Relatórios detalhados são privados; as preferências Do Not Track e Global Privacy Control impedem o carregamento nesta integração.')
      ],
      casos:[B('Um dossiê para cada investigação','Cada caso reúne resumo, documentos, regras aplicáveis, perguntas à Prefeitura e caminhos para conferir os fatos.'),B('Como interpretar os casos','Comprovado é o fato sustentado diretamente por documento. Indício a apurar exige explicação ou investigação. Em juízo significa que existe discussão em processo; não é sinônimo de condenação.'),B('Como conferir as provas','Abra o caso, consulte os documentos destacados e confira as fontes. Utilize os filtros da página para localizar o tema de interesse.')],
      noticias:[B('O fato vem acompanhado da fonte','A página reúne notícias e atos publicados sobre Acopiara e os confronta com documentos do dossiê.'),B('Da notícia ao caso','A reportagem explica o fato ou desdobramento. Quando houver investigação relacionada, os links da matéria levam às evidências e à cronologia do caso.')],
      atualizacoes:[B('Uma investigação pode mudar com novos documentos','A página reúne notas de atualização das notícias e casos, incluindo novidades, documentos e correções.'),B('Confira o que mudou','Abra a nota para ler a publicação original e a alteração registrada. Use os filtros para localizar atualizações por tipo.')],
      dinheiro:[B('De onde vêm os recursos públicos?','A página confronta repasses da União e do Estado com pagamentos identificados em saúde, educação, assistência e obras. Consulte o recorte e a origem antes de comparar valores.'),B('Reserva de dinheiro não significa pagamento','A consulta por fornecedor diferencia reserva bruta, anulações, empenho líquido e pagamentos. Não some valores de fases diferentes como se fossem novas despesas.'),B('O dinheiro precisa virar serviço','Confira comparações de preços, despesas com descrição insuficiente e os documentos que permitem verificar a entrega. Diferenças entre bases exigem conciliação, não demonstram automaticamente prejuízo.')],
      pessoas:[B('Quem aparece nos atos oficiais','Agentes públicos, empresas e outras pessoas são listados conforme os documentos e os casos em que aparecem.'),B('Aparecer em um documento não significa culpa','Consulte o papel documentado e o contexto de cada vínculo. Não confunda relação registrada com prova de irregularidade.')],
      processos:[B('Como acompanhar a fiscalização institucional','A página reúne procedimentos na Justiça, no Ministério Público e no Tribunal de Contas, com situação e marcos conhecidos.'),B('Processo em andamento não é condenação','Procedimentos sensíveis recebem proteção especial e a presunção de inocência é preservada. Consulte o órgão responsável e a fase do processo.')],
      'linha-do-tempo':[B('A cronologia ajuda a conferir os fatos','Os fatos datados do dossiê são apresentados em ordem. Use os filtros por tema ou pessoa e abra as publicações correspondentes.'),B('Compare datas e documentos','Acompanhe a sequência de atos, decisões e desdobramentos. A data de um registro não substitui a leitura da fonte nem prova, por si só, a situação atual.')],
      acervo:[B('Confira os documentos originais','O acervo permite localizar e baixar documentos do dossiê. Use as referências das publicações para identificar o arquivo e o contexto.'),B('Da informação à prova','Consulte os trechos e as fontes antes de compartilhar uma conclusão. Preserve o documento original e a data da consulta.')],
      denuncie:[B('Envie fatos e documentos','Descreva o que aconteceu, quando e onde, e inclua links ou documentos quando disponíveis. O formulário aceita denúncias, reclamações, notícias e pedidos de correção.'),B('Você pode preservar sua identidade','O formulário permite envio anônimo. Evite dados desnecessários de terceiros. As informações são conferidas antes de qualquer publicação e os citados podem se manifestar.'),B('Urgência exige os canais oficiais','O portal não substitui a polícia, o Ministério Público ou os Tribunais de Contas. Em situações urgentes procure diretamente o órgão competente.')],
      diarias:[B('Como conferir as diárias','A consulta organiza registros de diárias por beneficiário, valores, ano, destino e motivo, conforme os dados disponíveis.'),B('O contexto de cada viagem importa','Consulte a finalidade e os registros de origem. Um pagamento registrado não comprova sozinho a realização da viagem ou a entrega de resultados.')],
      inicio:[B('Casos, notícias e documentos','Explore os dossiês e reportagens, compare os registros oficiais e consulte o acervo de fontes.'),B('Fiscalização ao alcance do cidadão','Conheça os direitos, os guias de consulta e os canais de correção e participação.')]
    };
    return sets[p]||[];
  }
  function pageIntro(p, fallback) {
    return ({
      editorial:'Conheça os princípios do Acopiara Transparente: fiscalização do poder público, linguagem acessível, provas documentais, direito de resposta e compromisso com a correção de erros.',
      sobre:'Saiba como o Acopiara Transparente reúne e verifica informações públicas, como usa automação e quais são seus limites e compromissos.',
      inicio:'Conheça os casos, as notícias, os documentos e os guias de fiscalização do Acopiara Transparente.'
    })[p]||fallback;
  }
  function pageSectionBlocks(titulo, area, textos) {
    return [{secao:area,titulo,textos:[...new Set(textos.map(t=>String(t||'').replace(/\s+/g,' ').trim()).filter(Boolean))]}];
  }
  function pageShareItem(page, section) {
    if (page === 'inicio') return { shareType: 'page', id: 'portal', route: '',
      titulo: 'O dinheiro é público. A informação também.',
      resumo: 'Conheça o Acopiara Transparente: casos documentados, notícias e análises sobre o dinheiro público da cidade. Confira as fontes, acompanhe os casos e saiba como exercer seus direitos.',
      area: 'Conheça o portal', fonte: 'Documentos públicos; fontes em cada publicação', slides: pageOverview('inicio', X, 'Conheça o portal', '') };

    const index = section === '' || section == null ? null : Number(section);
    const rights = page === 'direitos', d = X.direitos || {};
    const all = rights ? (d.secoes || []) : (X.tutoriais || []);
    const selected = index == null ? null : all[index];
    const area = rights ? 'Seus direitos' : 'Fiscalize você também';
    let blocks = (selected ? [selected] : all).map(b => ({secao:area,titulo:b.titulo,textos:rights?[...(b.paragrafos||[]),...(b.lista||[])]:[b.para_que,...(b.passos||[]).map((v,i)=>(i+1)+'. '+v),b.dica?'Dica: '+b.dica:'',b.link?'Endereço oficial: '+b.link:''].filter(Boolean)}));
    if (!rights && !selected) {
      const groups=[['Prefeitura e Tribunal de Contas',[0,1]],['Recursos federais e estaduais',[2,3,4]],['Contratos e atos oficiais',[5,6]],['Saúde e educação',[7,8]],['Câmara e acesso à informação',[9,10]],['Denúncia e ação popular',[11,12]]];
      blocks=groups.map(([titulo,ids])=>({secao:area,titulo,textos:ids.map(i=>all[i]).filter(Boolean).map(b=>b.titulo+': '+b.para_que)}));
    }
    return { shareType: 'page', id: page, route: page + (selected ? '?sec=' + index : ''),
      titulo: selected ? selected.titulo : rights ? d.titulo || 'Questionar não é crime' : 'Como conferir tudo isso sozinho',
      resumo: selected ? rights ? (selected.paragrafos || [])[0] || selected.titulo : selected.para_que : rights ? d.intro : X.fiscalize_intro,
      area: rights ? 'Seus direitos' : 'Fiscalize você também', cena: rights ? 'Direitos do cidadão' : 'Administração',
      fonte: rights ? 'Seus direitos · referências no texto' : 'Guia de consulta aos portais públicos', slides: blocks };
  }
  function contextShare(p, a, qs, section) {
    if (!p && !section) return pageShareItem('inicio', '');
    const original = p === 'caso' ? CASOS.find(x => x.id === a) : p === 'noticia' ? NOT.find(x => x.id === a) : null;
    if (original && !section) return original;
    const labels = { atualizacoes:'Atualizações', casos:'Os casos do dossiê', noticias:'Notícias e análises', dinheiro:'O dinheiro de Acopiara', pessoas:'Pessoas nos documentos', pessoa:'Perfil nos documentos', processos:'Processos acompanhados', diarias:'Diárias pagas', acervo:'Acervo documental', 'linha-do-tempo':'Linha do tempo', editorial:'Linha editorial', sobre:'Sobre o projeto', denuncie:'Como participar' };
    const scenes = { atualizacoes:'Panorama', dinheiro:'Dinheiro', processos:'Administração', diarias:'Administração', acervo:'Administração', pessoas:'Família e nomeações', pessoa:'Família e nomeações', 'linha-do-tempo':'Panorama', casos:'Administração', noticias:'Panorama', editorial:'Direitos do cidadão', sobre:'Panorama', denuncie:'Direitos do cidadão' };
    const pageTitle = $('h1', main)?.textContent.trim() || labels[p] || 'Acopiara Transparente';
    const params = new URLSearchParams(qs || ''); params.delete('trecho');
    const route = p + (a ? '/' + encodeURIComponent(a) : '');
    let title = pageTitle, text = $('.lead', main)?.textContent.trim() || $('p', main)?.textContent.trim() || '';
    let blocks = pageOverview(p,X,pageTitle,text);
    if (!section) text=pageIntro(p,text);
    if (section) {
      const copy = section.cloneNode(true); copy.querySelectorAll('button,.sn').forEach(el => el.remove());
      title = copy.textContent.trim(); params.set('trecho', section.id);
      if (original) title = title + ': ' + pageTitle;
      // Limitar ao trecho selecionado: nunca capturar o próximo h2 ou outra seção.
      const nodes=[];
      for(let next=section.nextElementSibling;next&&!/^H[12]$/.test(next.tagName);next=next.nextElementSibling) {
        if(next.matches('.sec,.reading-section,.money-scope,.page-share')) break;
        nodes.push(next);
      }
      const paragraphs=nodes.flatMap(n=>n.matches('p,li,dd')?[n]:[...n.querySelectorAll('p,li,dd')]).filter(n=>!n.closest('button,.page-share,form,.concl .tag,[hidden],.table-scroll,.tscroll,table'));
      const texts=[...new Set(paragraphs.map(n=>n.textContent.trim()).filter(Boolean))];
      // A fonte institucional é o catálogo, não o DOM com os botões e elementos de interface.
      const source=(p==='editorial'||p==='sobre')?(X[p]?.secoes||[]).find(s=>s.titulo===copy.textContent.trim()):null;
      const content=source?[...(source.paragrafos||[]),...(source.lista||[])]:texts;
      text=content[0]||'Confira este quadro e os documentos na página completa.';
      blocks=pageSectionBlocks(copy.textContent.trim(),labels[p]||'Trecho do dossiê',content.length?content:[text]);

    }
    if(!section&&p==='pessoa') blocks=[{secao:'Perfil nos documentos',titulo:'Vínculos documentados',texto:text},{secao:'Perfil nos documentos',titulo:'Confira o contexto',texto:'A página reúne referências e registros públicos pertinentes ao perfil. Consulte os documentos e as publicações relacionadas; aparecer em um registro não demonstra irregularidade.'}];
    if(!section&&!blocks.length&&text) blocks=[{secao:labels[p]||'Acopiara Transparente',titulo:'Como consultar a página',texto:'Abra a página completa para consultar os dados, filtros e fontes disponíveis.'}];
    const query = params.toString();
    return { shareType:'page', id:'pagina-' + norm(route + (section ? '-' + section.id : '')).replace(/[^a-z0-9]+/g,'-'), route:route + (query ? '?' + query : ''),
      titulo:title, resumo:text, status:original?.status, area:labels[p] || (original ? original.area : 'Acopiara Transparente'),
      cena:scenes[p] || original?.area || 'Panorama', imagem:original ? SCENES.source(original) : null,
      fonte:'Acopiara Transparente · fontes na página', cta:section ? 'Leia o trecho e confira o contexto:' : 'Explore esta página:', slides:blocks };
  }
  function bindContextSharing(p, a, qs) {
    if (p && !['direitos','fiscalize','busca'].includes(p)) {
      const heading = $('h1', main);
      if (heading && !$('.context-page-share',main)) {
        const wrap = document.createElement('div'); wrap.className='page-share context-page-share';
        wrap.innerHTML=`<button class="btn ghost">${ic('share')}Compartilhar página</button>`;
        wrap.firstChild.onclick=()=>openShare(contextShare(p,a,qs),p === 'caso' || p === 'noticia' ? p+'/'+a : p+(a?'/'+a:''));
        heading.after(wrap);
      }
    }
    if (['direitos','fiscalize','busca'].includes(p)) return;
    const headings=$$('.materia .sec > h2,.money-scope > h2,.prose > h2,.reading-section > h2,.balanco h2',main);
    let i = -1;
    headings.forEach(h=>{
      if (h.id !== DESTINO_RECURSOS_ID) i++;
      if (h.querySelector('.section-share')) return;
      h.id ||= 'trecho-'+norm(h.textContent).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,65)+'-'+i;
      const title=h.textContent.replace(/^\d+\s*/,'').trim();
      const label=document.createElement('span');label.className='heading-label';label.append(...h.childNodes);
      const button=document.createElement('button');button.type='button';button.className='section-share';button.setAttribute('aria-label','Compartilhar trecho: '+title);button.title='Compartilhar este trecho';button.innerHTML=ic('share');
      button.onclick=()=>openShare(contextShare(p,a,qs,h));
      h.replaceChildren(label,button);h.classList.add('section-share-heading');
    });
    const id=new URLSearchParams(qs||'').get('trecho');
    const target=id && document.getElementById(id);
    if (target && main.contains(target)) requestAnimationFrame(()=>target.scrollIntoView({block:'start',behavior:'instant'}));
  }

  function shareBase() {
    return location.protocol === 'https:' ? location.host : SITE;
  }
  function shareLink(route) {
    const [path, query] = route.split('?');
    return shareBase() + (articleRoute.test(path) ? '/' + path + '/' + (query ? '?' + query : '') : '/#/' + route);
  }
  const shareStatus = status => ({comprovado:'Comprovado nos documentos',indicio:'Indício a apurar','indício a apurar':'Indício a apurar',juizo:'Em discussão na Justiça','em juízo':'Em discussão na Justiça'}[status] || status || '');
  function feedCaption(x, url) {
    const trim = (value, limit) => {
      const text = String(value || '').trim();
      if (text.length <= limit) return text;
      const part = text.slice(0, limit - 1), end = part.lastIndexOf(' ');
      return part.slice(0, end > 0 ? end : part.length).trimEnd() + '…';
    };
    const parts = [trim(x.titulo, 250)], m = x.materia || {};
    parts.push(trim(x.fato || x.resumo, x.shareType === 'page' ? 1400 : 650));
    if (x.shareType === 'page' && x.status) parts.push('Situação: ' + shareStatus(x.status) + '.');
    if (x.shareType !== 'page') {
      const status = shareStatus(x.status);
      if (x.valor) parts.push((x.valor_rotulo || 'Valor indicado nos documentos') + ': ' + brl(x.valor) + '.');
      if (status) parts.push('Situação: ' + status + '.');
      if (m.impactos_editoriais?.populacao) parts.push('Por que importa: ' + trim(paragraphs(m.impactos_editoriais.populacao).join(' '), 550));
    }
    const ending = (x.id === 'portal' ? 'Conheça o portal e confira as fontes:\n' : 'Leia a publicação e confira as fontes:\n') + url + '\n\nAcopiara Transparente · Dossiê da Reconstrução';
    return trim(parts.filter(Boolean).join('\n\n'), 2150 - ending.length) + '\n\n' + ending;
  }
  function shareItem(x) {
    const theme = x.theme || (globalThis.document?.documentElement?.dataset?.theme==='dark'?'dark':'light');
    if (x.shareType === 'page') return { kicker: x.area, titulo: x.titulo, resumo: x.resumo, status: x.status, imagem: x.imagem || SCENES.source(x), theme,
      link: x.id === 'portal' ? SITE + '/' : shareLink(x.route), fonte: x.fonte, cta: x.id === 'portal' ? 'Explore o portal:' : x.cta || 'Leia o guia completo:', nome: 'acopiara-' + x.id + (x.route.includes('?') ? '-trecho-' + encodeURIComponent(x.route.split('?')[1]).replace(/%/g,'-').slice(0,80) : '') };
    if (x.fato) return { theme, kicker: 'Notícia · ' + x.veiculo + ' · ' + fmtData(x.data), titulo: x.titulo, resumo: x.subtitulo || x.fato || x.materia?.intro, cena: cenaKey(x.cena), imagem: SCENES.source(x), link: shareLink('noticia/' + x.id), fonte: x.veiculo + ' e documentos públicos', cta: 'Leia a análise completa:', nome: 'acopiara-noticia-' + x.id };
    return { theme, kicker: x.area + (x.periodo ? ' · ' + per(x.periodo) : ''), titulo: x.titulo, valor: x.valor, valor_rotulo: x.valor_rotulo, resumo: x.resumo, status: x.status, cena: cenaKey(x.cena || x.area), imagem: SCENES.source(x), link: shareLink('caso/' + x.id), fonte: (x.fontes && x.fontes[0] && x.fontes[0].tipo) || 'documentos públicos', nome: 'acopiara-caso-' + x.id };
  }


  // Curadorias independentes, vinculadas à publicação selecionada.
  function efetivosSequence(x) {
    if (!['servidores-efetivos-folha-acopiara-2025-2026','messias-pinheiro-retorno-folha'].includes(x.id) || x.shareType === 'page') return null;
    if(x.id==='messias-pinheiro-retorno-folha') { const link=shareLink('caso/'+x.id),data=[["Investigação documental","Gestão Vilmar recoloca servidor concursado na folha após 15 competências sem registro, sem novo concurso identificado e sem esclarecer possível abandono de cargo","A matrícula efetiva de auxiliar de farmácia reapareceu em janeiro de 2025, no mês da nomeação em comissão na Cultura. O cadastro informa ingresso por concurso em 2010 e exoneração em 2014, mas os registros intermediários impedem afirmar ausência contínua. Não foram localizados documentos suficientes para explicar os afastamentos e os lançamentos em 2025–2026."],["Messias Pinheiro de Oliveira","Exoneração informada em 2014 põe em dúvida a validade do vínculo","O Município informou ao Tribunal de Contas do Estado (TCE) o ingresso por concurso em 2010 como auxiliar de farmácia e a exoneração em abril de 2014 pela Portaria 138/2014. A íntegra do ato não foi localizada e a data de publicação informada é anterior ao próprio ato. O histórico funcional precisa esclarecer se houve perda efetiva do cargo."],["O vínculo em Iguatu","Outro cargo efetivo exige esclarecer a situação em Acopiara","Messias tomou posse por concurso em Iguatu em maio de 2014 e foi exonerado a pedido em dezembro de 2015. A legislação de Acopiara prevê, em condições específicas, afastamento sem remuneração para assumir outro cargo efetivo inacumulável. É preciso verificar se houve afastamento autorizado, recondução ou outro ato legal. Essas hipóteses não estão confirmadas."],["Registros intermediários","Matrícula reaparece em 2017 e 2023 sem ato de restabelecimento localizado","A mesma matrícula consta em maio, junho e julho de 2017 e agosto de 2023. Esses registros impedem afirmar que Messias ficou afastado continuamente desde 2014. A última ficha anterior a janeiro de 2025 é de agosto de 2023; a lacuna recente corresponde a 15 meses de folha consultados."],["Gestão Vilmar","Prefeito nomeia gerente no mês em que cargo efetivo reaparece","Em 8 de janeiro de 2025, Francisco Vilmar Félix Martins assinou a Portaria 030/2025, nomeando Messias gerente de projetos na Cultura, com efeitos desde 2 de janeiro. Na folha de janeiro, a matrícula efetiva 0644075 reaparece como auxiliar de farmácia na Saúde, com R$ 2.812,00 brutos. Em fevereiro, o cargo efetivo passa a indicar lotação na Cultura."],["Concurso e remuneração","Nomeação em comissão não recria cargo efetivo perdido","Se o vínculo efetivo foi validamente extinto, a aprovação anterior e a nomeação em comissão não autorizam o retorno automático. A Prefeitura precisa demonstrar a base legal da matrícula em 2025, a movimentação da Saúde para a Cultura, a opção remuneratória e a frequência. A falta de registro na folha não prova abandono."],["Dois desligamentos","Gerência encerrada em 2025 e cargo efetivo em 2026","A Portaria 0488/2025 encerrou a gerência com efeitos desde 1º de novembro de 2025, embora publicada em 6 de janeiro de 2026. A Portaria 0031/2026 formalizou, em 13 de janeiro, a exoneração a pedido do cargo efetivo. São desligamentos distintos. É necessário conferir folhas, rubricas e frequência no intervalo."],["Conselho e comissão de Cultura","Da representação do poder público à sociedade civil","A Portaria 0127/2025 designou Messias titular do Conselho de Cultura pelo poder público. Em 8 de julho de 2026, Gleirton Dias Figueredo o designou representante da sociedade civil em comissão do edital Cultura Viva 04/2025, sem identificar entidade representada. A apuração pede atos de substituição, legitimidade da representação e eventuais impedimentos. Ser ex-servidor não impede, por si só, essa participação."],["O que falta esclarecer","Quem autorizou o vínculo e os pagamentos de 2025?","A Prefeitura precisa apresentar a íntegra da Portaria 138/2014, o histórico funcional, os atos de afastamento ou retorno, a opção remuneratória e os registros de frequência. O RH deve identificar quem validou a matrícula e as chefias que atestaram o exercício. O caso não conclui que houve abandono ou pagamento indevido."],["Acopiara Transparente","Compartilhe esta postagem","Ajude mais pessoas a conhecer os fatos e acompanhar a aplicação do dinheiro público. Leia o caso completo e confira os documentos e as fontes no site Acopiara Transparente. Acesse pelo link na bio do Instagram."]]; data[0][1]=x.titulo; data[0][2]=x.resumo; return data.map(([secao,titulo,texto],i)=>({secao,titulo,texto,link,n:i+1,total:data.length,theme:(globalThis.document?.documentElement?.dataset?.theme==='dark'?'dark':'light'),fonte:'Folhas, TCE e portarias oficiais'})); }
    const n=shareLink('noticia/servidores-efetivos-folha-acopiara-2025-2026');
    const data=[["Investigação documental","Servidores efetivos voltam à folha da gestão Vilmar após até 9 anos e 5 meses sem registro, mas faltam documentos para esclarecer a legalidade dos vínculos","Quatro matrículas de servidores efetivos voltam a aparecer na folha de 2025 e 2026. Uma tem exoneração anterior informada ao Tribunal de Contas. A investigação busca esclarecer a validade dos vínculos e o fundamento dos pagamentos.","n"],["O que encontramos","Três matrículas ficaram mais de oito anos sem registro","Ana Paula: 113 meses. Elaine: 102 meses. Loyana: 100 meses. Messias: 15 meses antes de janeiro de 2025, além de uma exoneração registrada em 2014. São meses de folha consultados sem registro da matrícula, não prova de ausência ao trabalho. A Prefeitura precisa explicar os vínculos.","n"],["Ana Paula Henrique Pinho","Professora cedida a Cascavel: falta explicar a matrícula reativada e o ressarcimento","Em 2016, a Prefeitura unificou as cargas da professora e manteve a matrícula 0600652. A outra, 0648451, reaparece em fevereiro de 2026 após 113 meses consultados sem registro. A unificação pode explicar a lacuna. No mesmo mês, foi cedida a Cascavel até dezembro de 2028. Acopiara paga e Cascavel deve ressarcir. Faltam o histórico das matrículas, a frequência e a comprovação do ressarcimento.","n"],["Elaine Teixeira Feitosa Tavares","Professora volta à folha com R$ 7.673,20 mensais após registros funcionais contraditórios","Após folha complementar do FUNDEF em dezembro de 2017, a matrícula não foi encontrada em 102 meses consultados. Em agosto de 2026, Elaine aparece na Escola Elodia Tavares com 200 horas. Até novembro, somou R$ 30.692,80 brutos. Registros judiciais de 2024 a indicavam como não servidora; em 2026, como ativa. A sentença de 2020 devolveu imposto de renda, não determinou retorno ao cargo.","n"],["Loyana Democrática Lima Diniz","Contrato temporário em 2024 levanta dúvida sobre vínculo efetivo","A matrícula efetiva aparece em janeiro de 2017 e novamente em julho de 2025, após 100 meses consultados sem registro. Em março de 2024, Loyana também aparece como temporária; o contrato foi encerrado em abril. A Prefeitura precisa esclarecer se o vínculo efetivo continuava válido durante esse intervalo e qual ato explica o lançamento em 2025.","n"],["Messias Pinheiro de Oliveira","Exoneração informada em 2014 põe em questão o vínculo efetivo posterior","O Município informou ao TCE a exoneração do auxiliar de farmácia em abril de 2014 (Portaria 138/2014). A íntegra do ato não foi localizada e a data de publicação declarada é anterior à do ato. Messias assumiu cargo efetivo em Iguatu em maio de 2014 e saiu em dezembro de 2015. Há registros em Acopiara em 2017 e agosto de 2023, o que impede afirmar ausência contínua desde 2014.","c"],["Messias Pinheiro de Oliveira","Prefeito nomeia gerente enquanto matrícula efetiva reaparece sem base esclarecida","Em janeiro de 2025, após 15 meses consultados sem registro, a matrícula efetiva reaparece na Saúde, com R$ 2.812,00 brutos. No mesmo mês, Vilmar nomeou Messias gerente de projetos na Cultura. Em fevereiro, a folha do cargo efetivo passa a indicar Cultura. Se o cargo anterior foi legalmente perdido, a nomeação como gerente não o restabelece. A Prefeitura precisa apresentar a base do vínculo, a remuneração e a frequência.","c"],["Messias Pinheiro de Oliveira","Duas exonerações e mudanças na representação da Cultura exigem explicação","A Portaria 0488/2025 encerrou a gerência a partir de 1º de novembro de 2025. Em janeiro de 2026, a Portaria 0031/2026 formalizou a exoneração a pedido do cargo efetivo. Em 2025, Messias representava o poder público no Conselho de Cultura. Em julho de 2026, foi designado representante da sociedade civil em comissão do Cultura Viva. Faltam esclarecimentos sobre esses atos.","c"],["Fiscalização e controle","Secretarias não responderam no prazo à cobrança do Ministério Público","Em investigação que inclui Ana Paula e outros servidores, o MP requisitou fichas, locais de trabalho, horários e frequência. Certidão de 24/11/2026 registra que Educação e Infraestrutura não responderam no prazo. Esses documentos são necessários para verificar se houve trabalho ou afastamento autorizado. A lacuna cadastral, isoladamente, não demonstra pagamento indevido.","n"],["Acopiara Transparente","Compartilhe esta postagem","Ajude mais pessoas a conhecer os fatos e acompanhar a aplicação do dinheiro público. Leia a reportagem completa, com os documentos e as fontes, no site Acopiara Transparente. Acesse pelo link na bio do Instagram.","n"]];
    data[0][1]=x.titulo; data[0][2]=x.subtitulo||x.fato;
    return data.map(([secao,titulo,texto],i)=>({secao,titulo,texto,link:n,n:i+1,total:data.length,theme:(globalThis.document?.documentElement?.dataset?.theme==='dark'?'dark':'light'),fonte:'Reportagem e documentos públicos'}));
  }

  function articleSequence(x,link,allCases,allNews) {
  const m=x.materia||{}, candidates=[], seen=new Set(), isNews=!!x.fato;
  const clean=v=>typeof v==='string'?v.replace(/\s+/g,' ').trim():'';
  const flat=v=>Array.isArray(v)?v.flatMap(flat):typeof v==='string'?[clean(v)]:v&&typeof v==='object'?flat(v.paragrafos||v.texto||v.t||[]):[];
  const max=640;
  const units=v=>flat(v).filter(p=>p&&!/^[a-z]\) /.test(p)).flatMap(p=>{
    if(p.length<=max)return [p];
    // Preserve sentence boundaries and the whole paragraph in consecutive candidates.
    const sentences=p.match(/[^.!?]+(?:[.!?](?=\s|$)|$)|[^.!?]+[.!?]/g)||[p];
    // Avoid splitting decimal numbers or initials; fall back to original if reconstruction differs.
    const reconstructed=sentences.join('').replace(/\s+/g,' ').trim();
    if(reconstructed!==p)return [];
    const result=[];let b='';
    for(const sentence of sentences){const t=sentence.trim();if(t.length>max)return [];if(b&&(b+' '+t).length>max){result.push(b);b='';}b+=(b?' ':'')+t;}if(b)result.push(b);
    // Keep caveats attached, not separated into potentially misleading excerpts.
    if(result.length>1&&/\b(não|depende|falta|hipótese|indício|recurso|pendente|por si só|exige)\b/i.test(p))return [];
    return result;
  });
  const score=t=>Math.min(18,(t.match(/R\$\s*[\d.,]+|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|\b\d{4}\b|\b\d+(?:[,.]\d+)?\s*(?:%|milhões|mil|meses|anos|dias|famílias|servidores|competências|horas)\b/gi)||[]).length*3)+(/\b(portaria|contrato|edital|empenho|sentença|certidão|diário oficial|tribunal|ministério público|pagamento|licitação)\b/i.test(t)?5:0)+(/\b(não|falta|pendente|recurso|divergência|ressalva|depende)\b/i.test(t)?2:0);
  const add=(secao,titulo,v,base,url=link,group=secao)=>{
    units(v).forEach(p=>{let k=p.toLowerCase();if(seen.has(k))return;seen.add(k);candidates.push({secao,titulo,texto:p,link:url,theme:(globalThis.document?.documentElement?.dataset?.theme==='dark'?'dark':'light'),group,rank:base+score(p),order:candidates.length});});
  };
  add('O achado principal','O que foi encontrado',x.fato||x.resumo||m.intro||m.problema,35,link,'intro');
  const fatos=flat(m.fatos_editoriais||x.o_que_aconteceu);
  const groups=x.estrutura_editorial?.grupos;
  if(Array.isArray(groups)&&groups.length){
    for(const g of groups){const title=g.titulo||'O que os documentos mostram';const generic=/constituição|regra.concurso|fundamento jurídico|como os dados|metodologia|o que diz a lei/i.test(title);add('Documentos e fatos',title,fatos.slice(g.de,g.ate+1),generic?10:31,link,'fato:'+g.id);}
  }else{
    let heading='O que os documentos mostram',idx=0;for(const p of fatos){if(/^[a-z]\) /.test(p)){heading=p.replace(/^[a-z]\) /,'');idx++;continue;}const generic=/constituição|entenda por que|o que diz a lei/i.test(heading);add('Documentos e fatos',heading,p,generic?10:31,link,'fato:'+idx);}
  }
  add('Impacto público','Consequências para a população',m.impactos_editoriais?.populacao||m.efeitos_coletivos||m.consequencias||x.por_que_importa,23);
  add('Recursos públicos','Destinação dos recursos',m.destino_recursos?.registrado||m.destino_recursos?.previsto||m.destino_recursos||m.efeitos_bem_publico,26);
  add('Providências','Medidas já tomadas',m.tomadas,28);
  // Referências relacionadas ficam na legenda, nunca substituem fatos da publicação.
  add('Questões abertas','O que falta esclarecer',x.perguntas||x.o_que_falta_explicar||m.cabiveis,29,link,'pendente');
  add('Análise e ressalvas',m.leitura_editorial?.titulo||'Conclusão da apuração',m.conclusao||m.leitura_editorial?.paragrafos||x.analise,30,link,'ressalva');
  add('Regra aplicada','Fundamento diretamente relacionado',x.entenda_regra?.paragrafos||x.o_que_diz_a_lei,9,link,'regra');
  const sort=(a,b)=>b.rank-a.rank||a.order-b.order;
  const selected=[], used=new Set();
  const pick=v=>{if(v&&!used.has(v.order)&&selected.length<8){selected.push(v);used.add(v.order);}};
  const best=g=>candidates.filter(v=>v.group===g).sort(sort)[0];
  // Reserve concrete findings and closing caveats, then distribute among substantive sections.
  pick(best('intro'));
  pick(best('pendente'));pick(best('ressalva'));

  const pool=candidates.filter(v=>v.group!=='regra'&&v.rank>=23&&!used.has(v.order)).sort(sort);
  const groupsUsed=new Set(selected.map(v=>v.group));
  for(const v of pool){if(!groupsUsed.has(v.group)){pick(v);groupsUsed.add(v.group);}}
  for(const v of pool)pick(v);
  if(selected.length<3)for(const v of candidates.filter(v=>v.rank<23).sort(sort)){if(selected.length>=3)break;pick(v);}
  const order=(v)=>v.group==='intro'?-2:v.group==='pendente'?10000:v.group==='ressalva'?10001:v.order;
  selected.sort((a,b)=>order(a)-order(b));
  // Merge adjacent complete paragraphs from the same section where space permits.
  const result=[];
  for(const v of selected){const prev=result[result.length-1];if(prev&&prev.group===v.group&&prev.link===v.link&&prev.texto.length+v.texto.length+2<=640){prev.texto+=' '+v.texto;}else result.push({...v});}
  return [...result.map(({group,rank,order,...v},i)=>({...v,titulo:i&&result[i-1].titulo===v.titulo?v.titulo+' (continuação)':v.titulo})), shareClosing(link)];
}

  function editorialCaption(x,url,slides,extraLinks,special) {
  const clean=t=>String(t||'').replace(/\s+/g,' ').trim();
  const title=x.titulo;
  const isEfetivos=x.id==='servidores-efetivos-folha-acopiara-2025-2026'&&!!special;
  const ending='Compartilhe esta postagem. Leia a publicação completa e confira as fontes no site. Link na bio do Instagram.\n'+url+(extraLinks?'\n\nPublicações relacionadas:\n'+extraLinks:'')+'\n\nAcopiara Transparente';
  const limit=2200-ending.length-2;
  const intro=isEfetivos?'A reportagem compara folhas, portarias, registros do Tribunal de Contas (TCE) e documentos judiciais. As matrículas de quatro servidores voltam a aparecer em 2025 e 2026. A falta de registro não comprova abandono do cargo nem pagamento indevido.':clean(x.fato||x.resumo||x.materia?.intro);
  let body=title+'\n\n'+intro;
  if(body.length>limit){const cut=body.lastIndexOf('. ',limit);body=cut>title.length?body.slice(0,cut+1):title;}
  // Use complete sentences/paragraphs; retain source qualifications and prioritize concrete data.
  const items=isEfetivos?[
    "Ana Paula Henrique Pinho: 113 meses de folha consultados sem a matrícula substituída em 2016. A unificação pode explicar o intervalo. Foi cedida a Cascavel até dezembro de 2028; Acopiara paga e deve receber ressarcimento.",
    "Elaine Teixeira Feitosa Tavares: 102 meses sem registro da matrícula nas folhas consultadas; R$ 30.692,80 brutos entre agosto e novembro de 2026. A sentença tributária de 2020 não ordenou retorno ao cargo.",
    "Loyana Democrática Lima Diniz: 100 meses sem registro da matrícula efetiva e contrato temporário em 2024. Messias Pinheiro de Oliveira: exoneração informada em 2014, registros intermediários e matrícula efetiva novamente na folha em janeiro de 2025, com R$ 2.812,00 brutos.",
    "O Ministério Público pediu fichas, lotações, horários e frequência em investigação que inclui Ana Paula. Certidão de 24/11/2026 registra que Educação e Infraestrutura não responderam no prazo. A Prefeitura precisa esclarecer os vínculos, afastamentos, pagamentos e atos de retorno.",
    "Agosto de 2024 foi excluído dos intervalos que atravessam o mês por cobertura insuficiente. Os valores são proventos brutos registrados em folha."
  ]:[
    ...slides.filter(v=>v.secao==='Análise e ressalvas'||v.secao==='Questões abertas').map(v=>v.texto),
    ...slides.filter(v=>v.titulo!=='Compartilhe esta postagem'&&v.secao!=='Análise e ressalvas'&&v.secao!=='Questões abertas').map(v=>v.texto),
    ...(Array.isArray(x.entenda_regra?.paragrafos)?x.entenda_regra.paragrafos:[]).filter(p=>typeof p==='string'&&p.length<=380)
  ];
  for(const p of items){const t=clean(p);if(t&&!body.includes(t)&&body.length+2+t.length<=limit)body+='\n\n'+t;}
  return body+'\n\n'+ending;
}

  function shareClosing(link) {
    return {secao:'Acopiara Transparente',titulo:'Compartilhe esta postagem',texto:'Ajude mais pessoas a conhecer os fatos e acompanhar a aplicação do dinheiro público. Leia a publicação completa e confira os documentos e as fontes no site Acopiara Transparente. Acesse pelo link na bio do Instagram.',link,theme:(globalThis.document?.documentElement?.dataset?.theme==='dark'?'dark':'light')};
  }

  function pageSequence(x,link) {
    const clean=t=>String(t||'').replace(/\s+/g,' ').trim();
    const LIMIT=540, slides=[], seen=new Set();
    const blocks=x.slides||[];
    for(const b of blocks) {
      const parts=[...(b.textos||[]),b.texto,...(b.lista||[])].map(clean).filter(Boolean).filter(t=>{const k=t.toLowerCase();if(seen.has(k))return false;seen.add(k);return true;});
      const chunks=[];let chunk='';
      for(const part of parts) {
        if(chunk&&(chunk+' '+part).length>LIMIT){chunks.push(chunk);chunk='';}
        chunk+=(chunk?' ':'')+part;
      }
      if(chunk)chunks.push(chunk);
      for(let i=0;i<chunks.length;i++) {
        const titulo=chunks.length===1?b.titulo:b.titulo+' ('+(i+1)+'/'+chunks.length+')';
        slides.push({secao:b.secao,titulo,texto:chunks[i]});
      }
    }
    // Página inteira deve ser uma curadoria temática; trecho longo informa explicitamente o recorte.
    let chosen=slides;
    if(slides.length>8)chosen=[...slides.slice(0,7),{secao:x.area,titulo:'Continue a leitura no site',texto:'Esta sequência apresenta os primeiros pontos do conteúdo selecionado. Consulte o trecho integral no endereço indicado, com as demais informações e referências.'}];
    if(!chosen.length)chosen=[{secao:x.area,titulo:'Confira a página completa',texto:clean(x.resumo)||'Consulte o conteúdo e as referências no site Acopiara Transparente.'}];
    const final=[...chosen,shareClosing(link)];
    return final.map((s,i)=>({...s,n:i+2,total:final.length+1,link,theme:(globalThis.document?.documentElement?.dataset?.theme==='dark'?'dark':'light')}));
  }
  function pageCaption(x,url,slides) {
    const ending='Compartilhe esta postagem. Leia o conteúdo integral no site Acopiara Transparente. Link na bio do Instagram.\n'+url;
    const paragraphs=[x.titulo,x.resumo,...slides.filter(s=>s.titulo!=='Compartilhe esta postagem').map(s=>s.titulo+': '+s.texto)];
    let body='',seen=new Set();
    for(const v of paragraphs){const t=String(v||'').replace(/\s+/g,' ').trim();if(!t||seen.has(t))continue;if((body?body+'\n\n'+t:t).length+2+ending.length>2200)continue;seen.add(t);body+=(body?'\n\n':'')+t;}
    return body+'\n\n'+ending;
  }

  function slidesDe(x, link) {
    if (x.shareType === 'page') return pageSequence(x,link);
    const S = articleSequence(x, link, CASOS, NOT);
    return S.map((v,i)=>({...v,n:i+2,total:S.length+1}));
  }
  async function openShare(x, p) {
    const it = shareItem(x), m = $('#modal'); let fmt = 'story';
    const url = 'https://' + it.link;
    const special = efetivosSequence(x);
    const editorialSlides = special ? special.slice(1) : slidesDe(x,it.link);
    const relatedLinks = x.shareType === 'page' ? [] : [...new Set([...(x.casos||[]),...(x.relacionados||[])].filter(id=>CASOS.some(c=>c.id===id)).map(id=>shareLink('caso/'+id)).concat(NOT.filter(n=>(n.casos||[]).includes(x.id)).map(n=>shareLink('noticia/'+n.id))))];
    const extraLinks = relatedLinks.filter(l=>l!==it.link).slice(0,3).map(l=>'https://'+l).join('\n');
    const caption = x.shareType==='page' ? pageCaption(x,url,editorialSlides) : editorialCaption(x,url,special||editorialSlides,extraLinks,special);
    const sharePage = p || (x.shareType === 'page' ? (x.route || 'inicio').split('?')[0] : '');
    const recordShare = mode => sharePage ? API.share(sharePage, mode) : Promise.resolve({ off: true });
    m.innerHTML = `<div class="in" role="dialog" aria-label="Compartilhar"><div class="mh"><h3>Compartilhar</h3><button class="ibtn" data-x aria-label="Fechar">${ic('x')}</button></div><div class="mb"><div class="share">
      <div class="pv"><canvas id="cv" aria-label="Prévia da imagem para compartilhar"></canvas></div>
      <div><div class="seg" role="tablist" id="sh-modo"><button class="on" data-m="uma">Uma imagem</button><button data-m="seq">Sequência</button></div><div class="seg" role="tablist" id="sh-fmt" style="margin-top:8px"><button class="on" data-f="story">Stories · 9:16</button><button data-f="feed">Feed · 4:5</button></div>
        <p class="muted" style="font-size:15px" id="sh-dim">Imagem vertical de 2160 × 3840 px, pronta para Instagram, WhatsApp e Facebook. O texto fica centralizado e a ilustração vai no topo.</p>
        <div class="share-copy"><label id="sh-copy-label" for="sh-copy-text">Link para a figurinha do story</label><textarea id="sh-copy-text" readonly rows="3" spellcheck="false"></textarea><button class="btn ghost" id="sh-copy-text-btn">Copiar link para o story</button><p class="muted" id="sh-copy-help">Ao baixar ou compartilhar a imagem, tentaremos copiar este link para você colar na figurinha de link.</p></div>
        <div class="thumbs" id="sh-th" hidden></div><div id="sh-parts" hidden><label for="sh-part">Lote para compartilhar pelo celular</label><select id="sh-part" aria-label="Lote para compartilhar"></select><p class="muted" id="sh-batch-note"></p></div><div class="acts"><button class="btn solid" id="sh-img">${ic('share')}Compartilhar imagem</button><button class="btn" id="sh-one" hidden>${ic('share')}Compartilhar imagem selecionada</button><button class="btn" id="sh-dl">${ic('baixar')}Baixar imagem</button>
        <a class="btn" id="sh-wa" href="https://wa.me/?text=${encodeURIComponent(caption)}" target="_blank" rel="noopener">Enviar legenda e link pelo WhatsApp</a><button class="btn ghost" id="sh-cp">${ic('link')}Copiar link</button><button class="btn ghost" id="sh-native">${ic('share')}Mais opções para o link</button></div><div id="sh-doc"></div></div></div></div></div>`;
    // Todas as páginas podem ser compartilhadas em sequência ou imagem única.
    if (!navigator.share) $('#sh-native').remove();
    else $('#sh-native').onclick = async () => {
      try { await navigator.share({ title: x.titulo + ' | Acopiara Transparente', text: caption }); await recordShare('native'); }
      catch (e) { if (e.name !== 'AbortError') toast('Use Copiar link ou envie pelo WhatsApp.'); }
    };
    openLayer(m); closeable(m);
    window.PUBLICATIONS?.mount($('#sh-doc'), sharePage);
    let modo = 'seq', seqCv = [], seqThumbs = [], activeSlide = 0, readyFiles = [], slideLinks = [it.link], feedParts = [], nativeLimit = 10;
    function nativeBatches(files,max=10,bytes=45*1024*1024) {
  const parts=[];let part=[],size=0;for(const file of files){if(part.length&&(part.length>=max||size+file.size>bytes)){parts.push(part);part=[];size=0;}part.push(file);size+=file.size;}if(part.length)parts.push(part);return parts;
}
    const syncParts = () => {
      feedParts = modo === 'seq' ? nativeBatches(readyFiles,nativeLimit) : [];
      const el = $('#sh-part'); el.replaceChildren();
      let offset=0;
      feedParts.forEach((part,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent='Lote '+(i+1)+'/'+feedParts.length+' · imagens '+(offset+1)+'–'+(offset+part.length);offset+=part.length;el.appendChild(o);});
      $('#sh-parts').hidden=feedParts.length<=1;
      $('#sh-batch-note').textContent=fmt==='feed'?'A sequência editorial tem até dez imagens. Se o navegador não aceitar todas de uma vez, baixe a sequência inteira e selecione as imagens em ordem no Instagram.':'Compartilhe um lote por toque, na ordem. Nenhuma imagem é descartada.';
      $('#sh-img').innerHTML=ic('share')+(modo==='uma'?'Compartilhar imagem':feedParts.length>1?'Compartilhar lote selecionado':'Compartilhar a sequência');
    };
    const prepareFiles = async (images) => Promise.all(images.map(async (image, i) => { const b = typeof image === 'string' ? await fetch(image).then(r => r.blob()) : await new Promise(resolve => image.toBlob(resolve, 'image/jpeg', .95)); if (!b || !b.size) throw new Error('Imagem vazia'); return new File([b], it.nome + '-' + fmt + (modo === 'seq' ? '-' + String(i+1).padStart(2,'0') : '') + '.jpg', {type:'image/jpeg'}); }));
    if (modo === 'seq') m.querySelectorAll('#sh-modo button').forEach(b => b.classList.toggle('on', b.dataset.m === modo));
    const syncCopy = () => {
      const story = fmt === 'story';
      $('#sh-copy-label').textContent = story ? 'Link para a figurinha do story' : 'Legenda para a publicação no feed';
      $('#sh-copy-text').value = story ? (modo === 'seq' ? 'https://' + (slideLinks[activeSlide] || it.link) : url) : caption;
      $('#sh-copy-text').rows = story ? 3 : 7;
      $('#sh-copy-text-btn').textContent = story ? 'Copiar link para o story' : 'Copiar legenda';
      $('#sh-copy-help').textContent = story ? 'Copie o link antes de compartilhar para colar na figurinha do Instagram. Na sequência, escolha a miniatura para mudar o link.' : 'Copie a legenda antes de compartilhar para colar no Instagram.';
    };
    const copyText = async () => {
      try { await navigator.clipboard.writeText($('#sh-copy-text').value); toast(fmt === 'story' ? 'Link copiado para usar no story' : 'Legenda copiada para o feed'); return true; }
      catch (_) { $('#sh-copy-help').textContent = 'A cópia automática não foi permitida. Use o botão de copiar ou selecione o texto acima.'; return false; }
    };
    $('#sh-copy-text-btn').onclick = async () => { if (!await copyText()) { $('#sh-copy-text').focus(); $('#sh-copy-text').select(); } };
    syncCopy();
    const cv = $('#cv'), draw = async () => {
      const controls = $$('#sh-modo button, #sh-fmt button, #sh-img, #sh-one, #sh-dl', m);
      controls.forEach(b => b.disabled = true); cv.setAttribute('aria-busy', 'true');
      try {
      activeSlide = 0;
      readyFiles = [];
      syncParts();
      $('#sh-one').hidden = modo !== 'seq';
      syncCopy();
      $('#sh-th').hidden = modo !== 'seq';
      $('#sh-img').innerHTML = ic('share') + (modo === 'seq' ? 'Compartilhar a sequência' : 'Compartilhar imagem'); $('#sh-dl').innerHTML = ic('baixar') + (modo === 'seq' ? 'Baixar todas' : 'Baixar imagem');
      const pvx = $('#pvimg'); if (pvx) pvx.remove(); cv.style.display = '';
      if (special && modo === 'seq') { await CARDS.render(cv, { ...it, compact:true, theme:(globalThis.document?.documentElement?.dataset?.theme==='dark'?'dark':'light'), kicker:'Investigação documental · 1/'+special.length, titulo:special[0].titulo, resumo:special[0].texto, imagem:SCENES.source(x), link:special[0].link, fonte:'Folhas, TCE e portarias oficiais', status:null, valor:null }, fmt); }
      else await CARDS.render(cv, modo === 'seq' ? {...it,compact:true,theme:(globalThis.document?.documentElement?.dataset?.theme==='dark'?'dark':'light'),kicker:'1/'+(editorialSlides.length+1)+' · '+(it.kicker||'Acopiara Transparente'),resumo:x.subtitulo||it.resumo} : it, fmt);
      if (modo === 'uma') { readyFiles = await prepareFiles([cv]); $('#sh-dim').textContent = fmt === 'story' ? 'Imagem vertical de 2160 × 3840 px (9:16), pronta para os stories do Instagram, WhatsApp e Facebook.' : 'Imagem vertical de 2160 × 2700 px (4:5), o formato que ocupa mais espaço no feed do Instagram e do Facebook.'; return; }
      const S = editorialSlides; if(S.length>9||S[S.length-1]?.titulo!=='Compartilhe esta postagem')throw new Error('Sequência fora do padrão editorial'); seqCv = []; seqThumbs = []; slideLinks = [special ? special[0].link : it.link, ...S.map(s=>s.link||it.link)]; syncCopy();
      const stash = c => { seqCv.push(c.toDataURL('image/jpeg', .95)); const t = document.createElement('canvas'); t.width = 180; t.height = Math.round(180 * c.height / c.width); t.getContext('2d').drawImage(c, 0, 0, t.width, t.height); seqThumbs.push(t.toDataURL('image/jpeg', .75)); };
      stash(cv);
      for (const s of S) { const c = document.createElement('canvas'); await CARDS.slide(c, s, fmt); stash(c); c.width = 1; c.height = 1; }
      const pv0 = $('#pvimg'); if (pv0) pv0.remove(); cv.style.display = '';
      $('#sh-th').innerHTML = ''; seqCv.forEach((c, i) => { const t = document.createElement('img'); t.src = seqThumbs[i]; t.alt = 'Imagem ' + (i + 1); t.tabIndex = 0; t.setAttribute('role', 'button'); t.setAttribute('aria-label', 'Ver imagem ' + (i + 1) + ' de ' + seqCv.length); t.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); t.click(); } }; t.onclick = () => { activeSlide = i; syncCopy(); let pv = $('#pvimg'); if (!pv) { pv = document.createElement('img'); pv.id = 'pvimg'; pv.style.cssText = 'width:100%;height:auto;display:block'; cv.after(pv); } pv.src = c; cv.style.display = 'none'; $$('#sh-th img').forEach(z => z.classList.toggle('on', z === t)); }; $('#sh-th').appendChild(t); });
      readyFiles = await prepareFiles(seqCv);
      syncParts();
      $('#sh-dim').textContent = `${seqCv.length} imagens em sequência (${fmt === 'story' ? 'stories 9:16' : 'carrossel do feed 4:5'}). Toque em Compartilhar a sequência para abrir o menu de aplicativos do celular. Se o aparelho não aceitar todas de uma vez, compartilhe a imagem selecionada ou baixe todas.` + (feedParts.length>1 ? ' O menu nativo recebe '+feedParts.length+' lotes de até '+nativeLimit+' imagens. O download mantém a sequência inteira.' : '');
      } catch (e) { console.error('Falha ao gerar compartilhamento', e); $('#sh-dim').textContent = 'Não foi possível gerar as imagens. Feche e reabra o compartilhamento para tentar novamente.'; $('#sh-th').innerHTML = ''; seqCv = []; } finally { controls.forEach(b => b.disabled = false); cv.removeAttribute('aria-busy'); if (!readyFiles.length) { $('#sh-img').disabled = true; $('#sh-one').disabled = true; $('#sh-dl').disabled = true; } }
    };
    $$('#sh-modo button', m).forEach(b => b.onclick = async () => { modo = b.dataset.m; $$('#sh-modo button', m).forEach(x => x.classList.toggle('on', x === b)); await draw(); });
    $$('#sh-fmt button', m).forEach(b => b.onclick = async () => { fmt = b.dataset.f; $$('#sh-fmt button', m).forEach(x => x.classList.toggle('on', x === b)); await draw(); });
    let sharingNow=false;
    const shareFailure=(e,files)=>{
      console.warn('Falha no menu nativo',e?.name,e?.message);
      const reason=e?.name||'NotSupportedError';
      if(reason==='AbortError')return;
      if(files.length>1 && modo==='seq' && nativeLimit>1){
        nativeLimit=Math.max(1,Math.min(nativeLimit-1,Math.floor(files.length/2)));
        syncParts();
        $('#sh-copy-help').textContent='O navegador recusou o lote ('+reason+'). Reduzimos para até '+nativeLimit+' imagens. Toque novamente em Compartilhar.';
        toast('Lote reduzido. Toque em Compartilhar novamente.');
      }else{
        $('#sh-copy-help').textContent='Não foi possível abrir o menu nativo ('+reason+'). Abra o portal no Chrome, fora de navegadores internos de aplicativos, ou use Baixar imagem.';
        toast('Falha no compartilhamento: '+reason);
      }
    };
    const copyCaptionNow = () => {
      // Dispara a cópia sem await: não consome a ativação do toque, e o menu nativo abre em seguida.
      try { const p = navigator.clipboard?.writeText(caption); if (p) p.then(() => toast('Legenda copiada. Cole no Instagram.')).catch(() => { $('#sh-copy-help').textContent = 'A cópia automática não foi permitida. Use o botão de copiar.'; }); } catch (_) {}
    };
    const openNativeImages = (files, mode) => {
      if (!files.length || sharingNow) return;
      try {
        if (!navigator.share || (navigator.canShare && !navigator.canShare({files}))) { shareFailure({name:'NotSupportedError'},files); return; }
        sharingNow=true;
        // A chamada ocorre no gesto do usuário; arquivos já estão preparados.
        navigator.share({ files }).then(()=>{
          recordShare(mode).then(r=>r&&!r.off&&$$('[data-eng] [data-c="shares"]').forEach(e=>e.textContent=Number(r.shares).toLocaleString('pt-BR'))).catch(()=>{});
        }).catch(e=>shareFailure(e,files)).finally(()=>{sharingNow=false;});
      } catch(e){sharingNow=false;shareFailure(e,files);}
    };
    $('#sh-img').onclick = () => { copyCaptionNow(); const selected = modo === 'seq' && feedParts.length ? feedParts[Number($('#sh-part').value)||0] : readyFiles; openNativeImages(selected || [], fmt); };
    $('#sh-one').onclick = () => { copyCaptionNow(); openNativeImages(readyFiles.slice(activeSlide, activeSlide+1), fmt+'-single'); };
    $('#sh-dl').onclick = async () => { await copyText(); if (modo === 'seq') await CARDS.saveMany(seqCv, it.nome + '-' + fmt); else await CARDS.save($('#cv'), it.nome + '-' + fmt); recordShare(fmt + '-download'); };
    $('#sh-wa').onclick = () => { recordShare('whatsapp'); };
    $('#sh-cp').onclick = async () => { try { await navigator.clipboard.writeText(url); toast('Link copiado'); } catch (e) { prompt('Copie o link:', url); } recordShare('link'); };
    await draw();
  }

  /* ---------- interações por página ---------- */
  function after(p, a, qs) {
    window.PUBLICATIONS?.dates(main,p+'/'+a);
    window.PUBLICATIONS?.mount($('#article-docs', main), p+'/'+a, { inline: true });
    bindMpce(main);
    const copyNote = $('[data-copy-update]', main);
    if (copyNote) copyNote.onclick = async () => {
      const url = new URL(copyNote.dataset.copyUpdate, location.origin).href;
      const status = $('.up-feedback', main);
      try { await navigator.clipboard.writeText(url); status.textContent = 'Link da nota copiado.'; }
      catch (_) { prompt('Copie o link da nota', url); }
    };
    if (p === 'acervo') window.PUBLICATIONS?.mountCatalog($('#archive-catalog', main));
    $$('[data-share-page]', main).forEach(b => b.onclick = () => openShare(pageShareItem(b.dataset.sharePage, b.dataset.shareSection)));
    if (p === 'direitos' || p === 'fiscalize') {
      const section = new URLSearchParams(qs || '').get('sec');
      if (section !== null && /^\d+$/.test(section)) {
        const target = document.getElementById((p === 'direitos' ? 'direito-' : 'tut-') + section);
        if (target) { if (target.tagName === 'DETAILS') target.open = true; requestAnimationFrame(() => target.scrollIntoView({ block: 'start' })); }
      }
    }
    $$('[data-open-search]', main).forEach(b => b.onclick = () => openSearch(''));
    $$('[data-read-jump]', main).forEach(b => b.onclick = () => {
      const target = document.getElementById(b.dataset.readJump);
      if (!target || !main.contains(target)) return;
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
    });
    if (p === 'casos') bindFiltros(qs);
    if (p === 'linha-do-tempo') { const run = () => { const t = norm($('#tq').value), ar = $('#ta').value; $$('#tl .ev').forEach(e => e.hidden = !((!t || e.dataset.t.includes(t)) && (!ar || e.dataset.a === ar))); }; $('#tq').oninput = run; $('#ta').oninput = run; }
    if (p === 'pessoas') {
      const run = () => { const t = norm($('#pq').value), m = $('#pc').value; $$('#pt [data-t]').forEach(r => r.hidden = !((!t || r.dataset.t.includes(t)) && (!m || +r.dataset.qtd > 1))); }; $('#pq').oninput = run; $('#pc').oninput = run;
      $('#sq').oninput = () => { const t = norm($('#sq').value); $$('#stb tbody tr, #stb .rec').forEach(r => { r.hidden = !!t && !(r.dataset.t || '').includes(t); }); };
    }
    if (p === 'noticias') bindNewsTags();
    if (p === 'denuncie') bindDen();
    if (p === 'processos') { const run = () => { const t = norm($('#prq').value), s = $('#prs').value; $$('#prl .proc').forEach(e => e.hidden = !((!t || e.dataset.t.includes(t)) && (!s || e.dataset.s === s))); }; $('#prq').oninput = run; $('#prs').oninput = run; }
    if (p === 'dinheiro') bindDin();
    if (p === 'diarias') DIARIAS.bind(main, DIARIAS_PAGAS, qs);
    if (p === 'caso' || p === 'noticia') { const t = $('#toc'); if (t) { const hs = $$('.prose h2', main); hs.filter(h => h.id !== DESTINO_RECURSOS_ID).forEach((h, i) => h.id = h.id || 'sec' + i); t.innerHTML = hs.map(h => { const sn = h.querySelector('.sn'); const tx = sn ? sn.textContent + '. ' + h.textContent.slice(sn.textContent.length) : h.textContent; return `<a href="#${location.hash.slice(1)}" data-to="${h.id}">${esc(tx)}</a>`; }).join(''); $$('a', t).forEach(l => l.onclick = e => { e.preventDefault(); const el = document.getElementById(l.dataset.to); window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 90, behavior: 'smooth' }); }); } }
    if (p === 'caso') { const c = CASOS.find(x => x.id === a); if (c) bindEngage('caso/' + a, c); const eq = $('#eq'); if (eq) eq.oninput = () => { const t = norm(eq.value); $$('#etb tbody tr, #etb .rec').forEach(r => r.hidden = !!t && !(r.dataset.t || '').includes(t)); const sc = $('#el .tscroll'); if (sc && t) sc.classList.add('aberta'); }; }
    if (p === 'noticia') { const n = NOT.find(x => x.id === a); if (n) bindEngage('noticia/' + a, n); }
    if (p === '' || p === 'casos' || p === 'noticias' || p === 'fiscalize' || p === 'direitos' || p === 'dinheiro' || p === 'pessoas' || p === 'linha-do-tempo' || p === 'sobre' || p === 'denuncie' || p === 'pessoa' || p === 'diarias') API.hit(p || 'inicio');
    bindContextSharing(p, a, qs);
    $$('[data-video-embed]', main).forEach(button => button.onclick = () => {
      const slot = button.closest('[data-video-slot]');
      if (!slot) return;
      const frame = document.createElement('iframe');
      frame.title = 'Vídeo oficial: ' + button.dataset.videoTitle;
      frame.src = button.dataset.videoEmbed;
      frame.setAttribute('allow', 'autoplay; encrypted-media; fullscreen; picture-in-picture');
      frame.setAttribute('allowfullscreen', '');
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      frame.style.cssText = 'display:block;width:100%;aspect-ratio:16/9;min-height:200px;border:0;border-radius:8px;background:#111';
      slot.replaceChildren(frame);
      frame.focus();
    });
    $$('[data-zoom]', main).forEach(im => im.onclick = () => { const m = $('#modal'); m.innerHTML = `<div class="in"><div class="mh"><h3>Documento</h3><button class="ibtn" data-x aria-label="Fechar">${ic('x')}</button></div><div class="mb"><img class="zoom" src="${im.dataset.zoom}" alt=""></div></div>`; openLayer(m); closeable(m); });
  }

  /* ---------- moldura: busca, tema, app, notificações ---------- */
  function chrome() {
    $('#btn-busca').onclick = () => openSearch(''); $('#tab-busca').onclick = () => openSearch('');
    $('#tab-mais').onclick = () => openLayer($('#sheet')); $('#btn-menu').onclick = () => openLayer($('#sheet'));
    $('#close-menu').onclick = () => closeLayer($('#sheet'));
    $('#sheet').onclick = e => { if (e.target.id === 'sheet') closeLayer($('#sheet')); else if (e.target.closest('a')) closeLayer($('#sheet')); };
    const tema = () => { const d = document.documentElement, t = d.dataset.theme === 'dark' ? 'light' : 'dark'; d.dataset.theme = t; try { localStorage.setItem('tema', t); } catch (e) { } $('meta[name=theme-color]').content = t === 'dark' ? '#0E1411' : '#0E5A3A'; };
    $('#btn-tema').onclick = tema; $('#sh-tema').onclick = tema;
    const showApp = () => { const v = (API.canInstall() || (API.isIOS && !API.standalone)); $('#btn-app').hidden = !v; $('#sh-app').hidden = !v; };
    document.addEventListener('api:install', showApp); showApp();
    const inst = async () => { if (API.canInstall()) { if (await API.install()) toast('Aplicativo instalado'); showApp(); } else alert('No iPhone: toque em Compartilhar e depois em "Adicionar à Tela de Início".'); };
    $('#btn-app').onclick = inst; $('#sh-app').onclick = inst;
    const showN = () => { const v = (API.pushOK() || API.isIOS) && !API.subscribed(); $('#btn-notif').hidden = !v; $('#sh-notif').hidden = !v; };
    showN();
    const nt = async () => { const r = await API.subscribe(); if (r.ok) toast('Pronto! Você vai receber as novas publicações.'); else alert(r.erro); showN(); };
    $('#btn-notif').onclick = nt; $('#sh-notif').onclick = nt;
    document.addEventListener('pointerdown', () => { document.documentElement.dataset.input = 'pointer'; }, { passive: true });
    document.addEventListener('keydown', e => {
      document.documentElement.dataset.input = 'keyboard';
      const layer = !$('#modal').hidden ? $('#modal') : !$('#sheet').hidden ? $('#sheet') : null;
      if (e.key === 'Escape' && layer) { e.preventDefault(); closeLayer(layer); return; }
      if (e.key === 'Tab' && layer) {
        const items = layerFocusable(layer), first = items[0], last = items[items.length - 1];
        if (!first) { e.preventDefault(); $('.in', layer).focus(); }
        else if (e.shiftKey && (document.activeElement === first || !items.includes(document.activeElement))) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && (document.activeElement === last || !items.includes(document.activeElement))) { e.preventDefault(); first.focus(); }
      }
      if (e.key === '/' && !layer && !e.ctrlKey && !e.metaKey && !e.altKey && !/input|textarea|select/i.test(document.activeElement.tagName) && !document.activeElement.isContentEditable) { e.preventDefault(); openSearch(''); }
    }, true);
  }

  // Controles da interface independentes da carga de dados e do roteamento.
  chrome();
})();
