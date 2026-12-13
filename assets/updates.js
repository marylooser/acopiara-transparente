/* Uma nota pública é uma descrição curta de um evento editorial já registrado. */
window.UPDATES = (() => {
  const kinds = { novidade: 'Atualização', documento: 'Novo documento', correcao: 'Correção' };
  const choices = { todas: 'Todas', noticia: 'Notícias', caso: 'Casos', correcao: 'Correções' };
  const escape = value => String(value ?? '').replace(/[&<>"]/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[s]));
  const zone = 'America/Fortaleza';
  const dayOnly = /^\d{4}-\d\d-\d\d$/;
  const format = new Intl.DateTimeFormat('pt-BR', { timeZone: zone, day: '2-digit', month: '2-digit', year: 'numeric' });
  const full = new Intl.DateTimeFormat('pt-BR', { timeZone: zone, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const epoch = value => Date.parse(dayOnly.test(value) ? value + 'T00:00:00-03:00' : value);
  function date(value, hours = false) {
    const n = epoch(value);
    if (!Number.isFinite(n)) return '';
    return (hours && !dayOnly.test(value) ? full : format).format(n).replace(', ', ' às ');
  }
  const time = (v, hours) => '<time datetime="' + escape(v) + '">' + date(v, hours) + '</time>';
  const href = item => '/' + item.key + '/?trecho=' + item.anchor;
  const category = item => item.kind === 'caso' ? 'Caso' : 'Notícia';
  const latestFirst = (a, b) => b.stamp - a.stamp || a.key.localeCompare(b.key);
  function create(entries, cases, news, available = true) {
    const groups = new Map();
    const timeline = [];
    for (const [kind, catalog] of [['noticia', news], ['caso', cases]]) {
      for (const article of catalog) {
        if (!/^[a-z0-9-]+$/.test(article.id)) continue;
        const key = kind + '/' + article.id;
        const record = entries?.[key];
        if (!Array.isArray(record?.events) || record.canonical || !record.registeredAt) continue;
        const items = [];
        record.events.forEach((event, i) => {
          const note = event?.nota;
          if (!i || !Object.hasOwn(kinds, note?.tipo) || typeof note.texto !== 'string' || !note.texto.trim()) return;
          const stamp = epoch(event.at);
          if (!Number.isFinite(stamp) || typeof event.at !== 'string') return;
          const anchor = 'atualizacao-' + event.at.replace(/[^0-9]/g, '') + '-' + i;
          const item = { key, kind, title: article.titulo, text: note.texto, type: note.tipo,
            at: event.at, registered: record.registeredAt, stamp, anchor };
          items.push(item);
          timeline.push(item);
        });
        if (items.length) groups.set(key, items.sort(latestFirst));
      }
    }
    timeline.sort(latestFirst);
    const latest = timeline.filter(x => groups.get(x.key)[0] === x);
    const meta = (x, withTime = false) => '<div class="up-meta"><strong class="up-type up-' + x.type + '">' + kinds[x.type] + '</strong>' +
      time(x.at, withTime) + '<span>' + category(x) + '</span></div>';
    function card(x, compact) {
      const h = compact ? 'h3' : 'h2';
      return '<a class="up-entry" href="' + href(x) + '">' + meta(x) + '<' + h + '>' + escape(x.title) + '</' + h + '><p>' + escape(x.text) + '</p>' +
        '<span class="up-read">Ler na matéria <span aria-hidden="true">→</span></span></a>';
    }
    function home() {
      if (!latest.length) return '';
      return '<section class="block up-home" aria-labelledby="up-home-title"><div class="wrap">' +
        '<div class="sec-head"><div><div class="kicker">Acompanhe os desdobramentos</div><h2 id="up-home-title">Últimas atualizações</h2></div>' +
        '<a class="btn ghost" href="#/atualizacoes">Ver todas as atualizações <span aria-hidden="true">→</span></a></div>' +
        '<div class="up-grid">' + latest.slice(0, 3).map(item => card(item, true)).join('') + '</div></div></section>';
    }
    function page(query) {
      const choice = new URLSearchParams(query || '').get('tipo');
      const selected = Object.hasOwn(choices, choice) ? choice : 'todas';
      const filtered = timeline.filter(x => selected === 'todas' || x.kind === selected || x.type === selected);
      const filters = Object.entries(choices).map(([k, label]) => '<a class="chip' + (selected === k ? ' on" aria-current="page' : '') +
        '" href="#/atualizacoes' + (k === 'todas' ? '' : '?tipo=' + k) + '">' + label + '</a>').join('');
      return '<section class="block"><div class="wrap up-page"><div class="kicker">Acopiara Transparente</div><h1>Atualizações</h1>' +
        '<p class="lead">Veja o que mudou nas notícias e nos casos que você já leu. A data de cada nota indica quando a matéria foi revista. Toque no título para abrir a mudança no contexto.</p>' +
        '<nav class="chips up-filters" aria-label="Filtrar atualizações">' + filters + '</nav>' +
        (!available ? '<p role="status">Não foi possível carregar o histórico. Recarregue a página para tentar novamente.</p>' :
          filtered.length ? '<div class="up-list">' + filtered.map(x => card(x, false)).join('') + '</div>' :
          '<p>Nenhuma atualização nesta seleção.</p>') +
        '<p class="muted">Esta seleção reúne as revisões com nota da redação. O histórico completo de cada publicação continua no fim da matéria.</p></div></section>';
    }
    function badge(key) {
      const item = groups.get(key)?.[0];
      return item ? '<span class="up-badge">' + kinds[item.type] + ' de ' + time(item.at) + '</span>' : '';
    }
    function notes(key, query) {
      const items = groups.get(key);
      if (!items) return '';
      const current = new URLSearchParams(query || '').get('trecho');
      const item = items.find(x => x.anchor === current) || items[0];
      const other = items.filter(x => x !== item);
      return '<section class="up-note up-' + item.type + '" id="' + item.anchor + '" aria-label="Nota da redação">' +
        '<div class="up-meta"><strong>' + (item.type === 'novidade' ? 'O que mudou' : kinds[item.type]) + '</strong>' + time(item.at, true) + '</div>' +
        '<p>' + escape(item.text) + '</p><small>Primeiro registro no portal em ' + time(item.registered, true) + '</small>' +
        (other.length ? '<details><summary>Outras atualizações desta matéria</summary>' + other.map(x =>
          '<a href="' + href(x) + '">' + time(x.at, true) + ' · ' + escape(x.text) + '</a>').join('') + '</details>' : '') +
        '<div class="up-tools"><a href="#/atualizacoes">Todas as atualizações</a><button type="button" data-copy-update="' + href(item) +
        '">Copiar link da nota</button></div><span class="up-feedback" role="status"></span></section>';
    }
    return { page, home, badge, notes };
  }
  return { create, date };
})();
