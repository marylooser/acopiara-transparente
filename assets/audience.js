/* Exibe as duas contagens do portal, com a integração de visitas isolada. */
(() => {
  'use strict';
  const box = document.getElementById('provider-audience');
  const output = document.getElementById('portal-shares');
  const status = document.getElementById('portal-shares-status');
  if (!box || !output || !status) return;
  fetch('data/services.json', { cache: 'no-cache' }).then(r => {
    if (!r.ok) throw new Error('Configuração indisponível');
    return r.json();
  }).then(config => {
    const base = config.portalMetrics?.sharesBeforeLaunch;
    if (Number.isSafeInteger(base) && base >= 0) {
      let latest = 0;
      const show = total => {
        latest = Math.max(latest, total);
        output.textContent = (base + latest).toLocaleString('pt-BR');
        status.textContent = 'Ações registradas no portal';
      };
      document.addEventListener('api:portal-shares', event => show(event.detail));
      API.portalShares().then(total => {
        if (total !== null) show(total);
        else if (!latest) {
          output.textContent = base.toLocaleString('pt-BR');
          status.textContent = 'Último total consolidado';
        }
      });
    } else status.textContent = 'Contador indisponível nesta consulta';

    if (!config.stats4u?.id || !['acopiaratransparente.com.br', 'www.acopiaratransparente.com.br'].includes(location.hostname)) return;
    if (navigator.webdriver || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
    const frame = document.createElement('iframe');
    frame.src = 'contador.html';
    frame.title = 'Total de visitas e estimativa de presença recente';
    frame.width = '220';
    frame.height = '70';
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.referrerPolicy = 'no-referrer';
    frame.onload = () => { box.querySelector('.audience-visits-status').hidden = true; };
    box.querySelector('.counter-frame').appendChild(frame);
  }).catch(() => { status.textContent = 'Contador indisponível nesta consulta'; });
})();
