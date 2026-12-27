/* PDFs completos, produzidos a partir da versão publicada e das fontes indicadas. */
window.PUBLICATIONS = (() => {
  let manifest;
  const load = () => manifest ||= fetch('data/publicacoes.json', {cache:'no-cache'})
    .then(r => { if (!r.ok) throw new Error('manifest'); return r.json(); })
    .catch(() => { manifest = null; return null; });
  const filePath = s => typeof s === 'string' && /^publicacoes\/(caso|noticia)-[a-z0-9-]+\.pdf$/.test(s);
  const formatSize = n => n >= 1048576 ? (n / 1048576).toLocaleString('pt-BR', {maximumFractionDigits:1}) + ' MB' : Math.ceil(n / 1024) + ' KB';
  function link(label, href, className = '') {
    const result = document.createElement('a');
    result.textContent = label; result.href = href; result.className = className;
    return result;
  }
  function editionLink(item, label, style) {
    const url = new URL(item.pdf, document.baseURI);
    url.searchParams.set('v', String(item.sha256 || '').slice(0, 12));
    const result = link(label, url.href, style);
    result.download = item.pdf.split('/').pop();
    return result;
  }
  async function mount(root, route, { inline = false } = {}) {
    if (!root) return;
    const [kind,id] = String(route || '').split('?')[0].split('/');
    if (!['caso','noticia'].includes(kind) || !id) return;
    const data = await load();
    if (!root.isConnected) return;
    const item = data?.publications?.find(x => x.kind === kind && x.id === id);
    if (!item || !filePath(item.pdf)) return;
    const box = document.createElement('section'); box.className='document-export';
    const title = document.createElement(inline ? 'h3' : 'h4'); title.textContent='PDF e fontes';
    const info = document.createElement('p'); info.className='muted';
    info.textContent=`${item.pages} páginas de matéria · ${formatSize(item.bytes)}`;
    const actions=document.createElement('div'); actions.className='btns';
    const download = editionLink(item, 'Baixar matéria em PDF', 'btn');
    actions.append(download);
    const annex = item.withSources;
    const hasSources = annex && filePath(annex.pdf) && annex.documents?.length;
    if (hasSources) actions.append(editionLink(annex, annex.editionNote ? 'Baixar edição histórica com fontes' : 'Baixar PDF com fontes', 'btn ghost'));
    if (item.editionNote) info.textContent += ' · ' + item.editionNote;
    const message=document.createElement('p');message.className='document-export-status muted';message.setAttribute('role','status');
    if(!inline && navigator.share && navigator.canShare){
      const button=document.createElement('button');button.type='button';button.className='btn ghost';button.textContent='Preparar PDF para enviar';
      let file=null;
      button.onclick=async()=>{
        if(file){
          try{await navigator.share({files:[file],title:item.title});}
          catch(e){if(e.name!=='AbortError')message.textContent='O envio de arquivos não está disponível aqui. Baixe o PDF e anexe na conversa ou publicação.';}
          return;
        }
        button.disabled=true;button.textContent='Preparando PDF…';message.textContent='';
        try{
          const response=await fetch(download.href);if(!response.ok)throw Error('download');
          const blob=await response.blob();
          const signature=new TextDecoder().decode(await blob.slice(0,5).arrayBuffer());
          if(signature!=='%PDF-')throw Error('format');
          const candidate=new File([blob],download.download,{type:'application/pdf'});
          if(!navigator.canShare({files:[candidate]})){button.hidden=true;message.textContent='Baixe o PDF para anexar no aplicativo que preferir.';return;}
          file=candidate;button.textContent='Enviar PDF';message.textContent='PDF pronto. Toque em Enviar PDF para escolher o aplicativo.';
        }catch(_){button.textContent='Tentar preparar novamente';message.textContent='Não foi possível preparar o envio. Você pode usar Baixar matéria em PDF.';}
        finally{button.disabled=false;}
      };
      actions.append(button);
    }
    box.append(title, info, actions, message);
    if (hasSources) {
      const notes = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = `${annex.documents.length} ${annex.documents.length === 1 ? 'fonte anexada' : 'fontes anexadas'} · ${annex.pages} páginas ao todo · ${formatSize(annex.bytes)}`;
      const list = document.createElement('ul');
      for (const doc of annex.documents) {
        const row = document.createElement('li');
        const a = link(doc.title, doc.url); a.target = '_blank'; a.rel = 'noopener';
        row.append(a, ` · ${doc.pages} páginas`); list.append(row);
      }
      notes.append(summary,list); box.append(notes);
    } else {
      const note = document.createElement('p'); note.className = 'muted';
      note.textContent = 'Nesta edição, as referências estão no texto da matéria.'; box.append(note);
    }
    // Edições novas não substituem a prova nem apagam versões históricas.
    const previous = (data.archivedPublications || []).filter(x => x.kind === kind && x.id === id && filePath(x.pdf));
    if (previous.length) {
      const history = document.createElement('details');
      const summary = document.createElement('summary'); summary.textContent = 'Edições anteriores (históricas)';
      const warning = document.createElement('p'); warning.className='muted';
      warning.textContent = 'Versões preservadas para transparência; podem conter informações posteriormente corrigidas. Consulte primeiro a edição atual.';
      const list = document.createElement('ul'), seen = new Set([item.pdf, item.withSources?.pdf]);
      for (const edition of previous) {
        for (const [file, label] of [[edition, 'PDF editorial'], [edition.withSources, 'PDF com fontes']]) {
          if (!file || !filePath(file.pdf) || seen.has(file.pdf)) continue;
          seen.add(file.pdf);
          const row = document.createElement('li');
          row.append(editionLink(file, label + ' — ' + (edition.exported || 'edição anterior'), ''));
          if (edition.editionNote) { const small = document.createElement('small'); small.className='muted'; small.textContent=' — '+edition.editionNote; row.append(small); }
          list.append(row);
        }
      }
      if (list.children.length) { history.append(summary, warning, list); box.append(history); }
    }
    box.append(link('Consultar o acervo documental →', '#/acervo', 'document-catalog-link'));
    root.replaceChildren(box);
  }
  let archive;
  async function mountCatalog(root) {
    if (!root) return;
    archive ||= fetch('data/acervo.json', {cache:'no-cache'}).then(r => {
      if (!r.ok) throw new Error('acervo');
      return r.json();
    }).catch(() => { archive = null; return null; });
    const data = await archive;
    if (!root.isConnected) return;
    if (!data?.files?.length) {
      root.textContent = 'O catálogo está indisponível agora. Tente recarregar a página.';
      return;
    }
    const reference = document.createElement('p'); reference.className = 'muted archive-origin';
    reference.textContent = `Esta edição do catálogo reúne ${data.files.length} arquivos disponíveis para baixar.`;
    if (data.archive) {
      const direct = link('Abrir o item no Internet Archive ↗', data.archive);
      direct.target = '_blank';
      direct.rel = 'noopener';
      reference.append(' ', direct);
    }
    const filters = document.createElement('div'); filters.className = 'archive-filters';
    const searchLabel = document.createElement('label');
    const searchText = document.createElement('span'); searchText.id = 'archive-query-label'; searchText.textContent = 'Buscar por assunto ou documento';
    const search = document.createElement('input'); search.type = 'search'; search.placeholder = 'Ex.: creches, limpeza urbana';
    search.setAttribute('aria-labelledby', searchText.id);
    searchLabel.append(searchText, search);
    const formatLabel = document.createElement('label');
    const formatText = document.createElement('span'); formatText.id = 'archive-format-label'; formatText.textContent = 'Formato';
    const format = document.createElement('select'); format.append(new Option('Todos', ''));
    format.setAttribute('aria-labelledby', formatText.id);
    for (const type of [...new Set(data.files.map(entry => entry.format))].sort()) format.append(new Option(type, type));
    formatLabel.append(formatText, format); filters.append(searchLabel, formatLabel);
    const count = document.createElement('p'); count.className = 'muted archive-count'; count.setAttribute('role','status');
    const results = document.createElement('div'); results.className = 'archive-results';
    const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    function render() {
      const query = normalize(search.value.trim()).split(/\s+/);
      const filtered = data.files.filter(entry => (!format.value || entry.format === format.value) &&
        query.every(word => normalize(`${entry.title} ${entry.group}`).includes(word)));
      count.textContent = filtered.length ? `${filtered.length} ${filtered.length === 1 ? 'arquivo' : 'arquivos'}` : 'Nenhum arquivo encontrado.';
      const groups = new Map();
      for (const entry of filtered) {
        if (!groups.has(entry.group)) {
          const section = document.createElement('section');
          const h = document.createElement('h2'); h.textContent = entry.group;
          const list = document.createElement('ul'); section.append(h,list);
          groups.set(entry.group, {section,list});
        }
        const row = document.createElement('li');
        const name = document.createElement('strong'); name.textContent = entry.title;
        const meta = document.createElement('small'); meta.className = 'muted';
        meta.textContent = `${entry.format} · ${formatSize(entry.bytes)}${entry.pages ? ` · ${entry.pages} páginas` : ''}`;
        const text = document.createElement('div'); text.append(name,meta);
        const url = new URL(entry.url, document.baseURI);
        const local = url.origin === location.origin;
        if (local && entry.sha256) url.searchParams.set('v', entry.sha256.slice(0, 12));
        const a = link(local ? 'Baixar arquivo' : 'Baixar arquivo ↗', url.href, 'btn ghost');
        if (local) a.download = url.pathname.split('/').pop();
        else {
          a.target = '_blank';
          a.rel = 'noopener';
        }
        a.setAttribute('aria-label', `Baixar ${entry.title}`);
        row.append(text,a); groups.get(entry.group).list.append(row);
      }
      results.replaceChildren(...[...groups.values()].map(x => x.section));
    }
    search.addEventListener('input', render);
    format.addEventListener('change', render);
    root.replaceChildren(reference,filters,count,results); render();
  }
  let history;
  function loadHistory(){
    history ||= fetch('data/historico-publicacoes.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).catch(()=>{history=null;return null;});
    return history;
  }
  async function dates(root,route){
    if(!/^(caso|noticia)\//.test(route||''))return;
    const target=root.querySelector('.casebody article>.prose');
    const data=await loadHistory(),item=data?.entries?.[route];
    if(!item||!target?.isConnected)return;
    target.querySelector('.publication-history')?.remove();
    const date=s=>window.UPDATES?.date(s, true) || new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Fortaleza',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(s)).replace(',',' às');
    const box=document.createElement('div');box.className='publication-history';
    const add=(label,value)=>{const line=document.createElement('span');line.append(label+' ');const time=document.createElement('time');time.dateTime=value;time.textContent=date(value);line.append(time);box.append(line);};
    add('Registrado em',item.registeredAt);if(item.updatedAt && item.updatedAt!==item.registeredAt)add('Última revisão em',item.updatedAt);
    const details=document.createElement('details'),summary=document.createElement('summary'),list=document.createElement('ol');summary.textContent='Ver histórico';
    for(const event of item.events){const li=document.createElement('li'),t=document.createElement('time');t.dateTime=event.at;t.textContent=date(event.at);li.append(t,' — '+event.description);list.append(li);}
    const note=document.createElement('p');note.textContent=data.basis+' Horários de Fortaleza (UTC−3).';details.append(summary,list,note);box.append(details);const pager=target.querySelector(':scope>.pager');if(pager)pager.before(box);else target.append(box);
  }
  return {mount,mountCatalog,dates,loadHistory};
})();
