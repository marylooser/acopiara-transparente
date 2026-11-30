(() => {
  const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const money = centavos => fmt.format(centavos / 100);
  const date = value => value ? value.slice(0, 10).split('-').reverse().join('/') : '';
  const power = { executivo: 'Prefeitura', legislativo: 'Câmara Municipal' };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
  const norm = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').trim().replace(/\s+/g, ' ').toLowerCase();
  const link = (url, label) => /^https?:\/\//i.test(url || '')
    ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)} ↗</a>` : '';

  function groupByPerson(rows) {
    const people = new Map();
    for (const row of rows) {
      const key = row.poder + '|' + norm(row.nome);
      if (!people.has(key)) {
        people.set(key, { nome: window.PROFILES?.displayName(row.nome) || row.nome, poder: row.poder, anos: {}, total: 0, pagamentos: [] });
      }
      const person = people.get(key);
      const year = row.data_pagamento.slice(0, 4);
      person.anos[year] = (person.anos[year] || 0) + row.valor_centavos;
      person.total += row.valor_centavos;
      person.pagamentos.push(row);
    }
    return [...people.values()].sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR'));
  }

  function payment(row) {
    const period = [date(row.data_inicio), date(row.data_fim)].filter(Boolean).join(' a ');
    const note = [row.empenho && 'Empenho ' + row.empenho, row.nota_pagamento && 'Pagamento ' + row.nota_pagamento]
      .filter(Boolean).join(' · ');
    const links = [
      link(row.fonte_pagamento, 'Fonte do pagamento'),
      link(row.fonte_ato, 'Ato ou registro da concessão'),
      link(row.fonte_verificacao, 'Registro de realização ou participação')
    ].filter(Boolean);
    return `<li class="diaria-pagamento">
      <div class="diaria-pagamento-topo"><strong>${date(row.data_pagamento)}</strong><b>${money(row.valor_centavos)}</b></div>
      <p>${esc(row.motivo || 'Motivo ainda sem identificação no ato localizado.')}</p>
      <dl>
        ${row.orgao ? `<dt>Órgão</dt><dd>${esc(row.orgao)}</dd>` : ''}
        ${row.cargo ? `<dt>Cargo</dt><dd>${esc(row.cargo)}</dd>` : ''}
        ${row.destino ? `<dt>Destino</dt><dd>${esc(row.destino)}</dd>` : ''}
        ${period ? `<dt>Período declarado</dt><dd>${period}</dd>` : ''}
        ${row.quantidade != null ? `<dt>Diárias declaradas</dt><dd>${esc(row.quantidade)}</dd>` : ''}
        ${row.ato ? `<dt>Ato</dt><dd>${esc(row.ato)}</dd>` : ''}
        ${note ? `<dt>Referência</dt><dd>${esc(note)}</dd>` : ''}
        <dt>Realização</dt><dd>${esc(row.verificacao || 'Realização da viagem ou presença individual a confirmar.')}</dd>
      </dl>
      ${links.length ? `<p class="diarias-fontes">${links.join(' · ')}</p>` : ''}
    </li>`;
  }

  function personCard(person, years) {
    return `<details class="diaria-pessoa">
      <summary><span><strong>${esc(person.nome)}</strong><small>${esc(power[person.poder])}</small></span>
        <span class="diaria-anos">${years.map(year => `<span><small>${year}</small><b>${person.anos[year] == null ? '—' : money(person.anos[year])}</b></span>`).join('')}</span>
      </summary>
      <ol class="diaria-pagamentos">${person.pagamentos.sort((a, b) => b.data_pagamento.localeCompare(a.data_pagamento)).map(payment).join('')}</ol>
    </details>`;
  }

  function download(rows) {
    const fields = [
      ['Beneficiário', 'nome'], ['Poder', 'poder'], ['Órgão', 'orgao'], ['Cargo', 'cargo'], ['Data de pagamento', 'data_pagamento'],
      ['Valor pago em reais', 'valor_centavos'], ['Empenho', 'empenho'], ['Nota de pagamento', 'nota_pagamento'], ['Ato', 'ato'],
      ['Início da viagem declarado', 'data_inicio'], ['Fim da viagem declarado', 'data_fim'], ['Destino', 'destino'], ['Quantidade declarada', 'quantidade'],
      ['Motivo declarado', 'motivo'], ['Verificação da realização', 'verificacao'], ['Fonte do pagamento', 'fonte_pagamento'],
      ['Fonte do ato', 'fonte_ato'], ['Fonte da verificação', 'fonte_verificacao']
    ];
    const quote = value => {
      const text = String(value ?? '');
      const safe = /^[=+@-]/.test(text) ? "'" + text : text;
      return '"' + safe.replaceAll('"', '""') + '"';
    };
    const content = [fields.map(([label]) => quote(label)).join(';')];
    for (const row of rows) {
      content.push(fields.map(([, key]) => quote(key === 'valor_centavos'
        ? (row.valor_centavos / 100).toFixed(2).replace('.', ',') : row[key])).join(';'));
    }
    const url = URL.createObjectURL(new Blob(['\uFEFF', content.join('\r\n'), '\r\n'], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'diarias-acopiara-2025-2026.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function render(data) {
    const sources = data?.fontes || [];
    return `<section class="block"><div class="wrap" id="diarias-painel">
      <a class="chip" href="#/pessoas">← Pessoas</a>
      <h1>Diárias pagas em Acopiara</h1>
      <p class="lead">Consulte quanto servidores e vereadores receberam em diárias em 2025 e 2026. Abra o nome para ver os pagamentos, o motivo declarado, o destino e o que foi possível confirmar sobre a viagem.</p>
      ${!data ? '<p>Os dados das diárias estão indisponíveis neste momento.</p>' : `
      <div class="diarias-cobertura">
        ${sources.map(s => `<div><strong>${esc(power[s.poder])}</strong><p>${esc(s.cobertura)}</p>${link(s.url, s.titulo)}</div>`).join('')}
      </div>
      ${data.conferencia_executivo ? `<details class="scope-details"><summary>O que encontramos nas diárias da Prefeitura</summary>
        <p>${esc(data.conferencia_executivo.texto)}</p>
        <p>${link(data.conferencia_executivo.lista, 'Lista oficial de diárias em 2026')}</p>
        <p><a href="/caso/${encodeURIComponent(data.conferencia_executivo.caso)}/">Leia o comparativo da Prefeitura e veja quem mais recebeu →</a></p>
      </details>` : ''}
      ${data.conferencia_legislativo ? `<details class="scope-details"><summary>O que encontramos nas diárias da Câmara</summary><p>${esc(data.conferencia_legislativo.texto)}</p><p>${link(data.conferencia_legislativo.declaracao, 'Declaração de julho')} · ${link(data.conferencia_legislativo.contas, 'Despesas de 2025')}</p>${data.conferencia_legislativo.caso ? `<p><a href="/caso/${encodeURIComponent(data.conferencia_legislativo.caso)}/">Leia o caso e veja quem recebeu →</a></p>` : ''}</details>` : ''}
      <form id="diarias-filtros" class="diarias-filtros">
        <label>Beneficiário<input name="nome" type="search" placeholder="Buscar pelo nome"></label>
        <label>Ano do pagamento<select name="ano"><option value="">Todos</option><option>2025</option><option>2026</option></select></label>
        <label>Poder<select name="poder"><option value="">Ambos</option><option value="executivo">Prefeitura</option><option value="legislativo">Câmara Municipal</option></select></label>
      </form>
      <div class="diarias-totais">
        <p id="diarias-contagem" class="count" role="status" aria-live="polite"></p>
        <button type="button" class="btn ghost" id="diarias-baixar">Baixar pagamentos filtrados (CSV)</button>
      </div>
      <div id="diarias-resultados"></div>
      <p class="note">Os totais seguem o ano de pagamento e os filtros selecionados. A lista exclui estornos identificados. A autorização indica a finalidade declarada. A realização do evento e a presença de cada beneficiário têm verificação própria.</p>`}
      </div></section>`;
  }

  function bind(root, data, query) {
    const form = root.querySelector('#diarias-filtros');
    if (!form || !data) return;
    const fields = form.elements;
    const results = root.querySelector('#diarias-resultados');
    const count = root.querySelector('#diarias-contagem');
    const csv = root.querySelector('#diarias-baixar');
    const params = new URLSearchParams(query || '');
    fields.nome.value = params.get('nome') || '';
    if (power[params.get('poder')]) fields.poder.value = params.get('poder');

    let filtered = [];
    function update() {
      const year = fields.ano.value, organ = fields.poder.value, name = norm(fields.nome.value);
      const years = year ? [year] : ['2025', '2026'];
      filtered = data.registros.filter(row => (!year || row.data_pagamento.startsWith(year)) &&
        (!organ || row.poder === organ) && (!name || norm(row.nome).includes(name)));
      const people = groupByPerson(filtered);
      const total = people.reduce((sum, x) => sum + x.total, 0);
      count.textContent = people.length
        ? `${people.length} ${people.length === 1 ? 'beneficiário' : 'beneficiários'} · ${filtered.length} ${filtered.length === 1 ? 'pagamento' : 'pagamentos'} · ${money(total)}`
        : 'Sem pagamentos localizados para estes filtros.';
      csv.disabled = !filtered.length;
      results.innerHTML = people.map(person => personCard(person, years)).join('');
    }
    form.addEventListener('submit', e => e.preventDefault());
    fields.nome.addEventListener('input', update);
    fields.ano.addEventListener('change', update);
    fields.poder.addEventListener('change', update);
    csv.addEventListener('click', () => download(filtered));
    update();
  }

  window.DIARIAS = { render, bind };
})();
