import { esc } from '../utils/format.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Cria um elemento a partir de HTML (primeiro nó). */
export function html(str) {
  const t = document.createElement('template');
  t.innerHTML = str.trim();
  return t.content.firstElementChild;
}

/** true quando o usuário ativou "Reduzir animações" no Perfil (o padrão inicial segue o sistema). */
export function motionOff() {
  return document.documentElement.classList.contains('reduce-motion');
}

/**
 * extra: 'deal' (carta chegando) ou 'flip' (carta sendo revelada).
 * delay: atraso da animação em segundos (para distribuir em sequência).
 */
export function cardHTML(c, { hidden = false, size = '', extra = '', delay = 0 } = {}) {
  const st = delay ? ` style="--d:${delay.toFixed(2)}s"` : '';
  if (hidden || !c) return `<div class="card back ${size} ${extra}"${st}><span class="card-back-mark">♠</span></div>`;
  return `<div class="card ${c.isRed ? 'red' : ''} ${size} ${extra}"${st} aria-label="${esc(c.rank + c.suit)}">
    <span class="c-corner"><b>${esc(c.rank)}</b><i>${c.suit}</i></span>
    <span class="c-pip">${c.suit}</span>
    <span class="c-corner br"><b>${esc(c.rank)}</b><i>${c.suit}</i></span>
  </div>`;
}

export function chipHTML(amount, cls = '') {
  return `<span class="chip-stack ${cls}"><span class="chip-ico"></span>${esc(Math.round(amount).toLocaleString('pt-BR'))}</span>`;
}

export function avatarHTML(profile, size = '') {
  if (profile?.photo) return `<span class="avatar ${size}"><img src="${esc(profile.photo)}" alt=""/></span>`;
  return `<span class="avatar ${size}">${esc(profile?.avatar || '♠')}</span>`;
}

/* ---------- Toasts ---------- */
export function toast(message, type = 'info', ms = 3400) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = html(`<div class="toast ${type}" role="status">${message}</div>`);
  root.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 400); }, ms);
}

/* ---------- Modal ---------- */
let modalCloseHandler = null;
export function openModal({ title = '', body = '', wide = false, closable = true, onClose = null, className = '' }) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal ${wide ? 'wide' : ''} ${className}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="modal-head">
          <h3>${title}</h3>
          ${closable ? '<button class="icon-btn" data-close aria-label="Fechar">✕</button>' : ''}
        </div>
        <div class="modal-body"></div>
      </div>
    </div>`;
  const bodyEl = root.querySelector('.modal-body');
  if (typeof body === 'string') bodyEl.innerHTML = body; else bodyEl.appendChild(body);
  modalCloseHandler = onClose;
  if (closable) {
    root.querySelector('[data-close]').addEventListener('click', closeModal);
    root.querySelector('.modal-backdrop').addEventListener('click', e => { if (e.target.classList.contains('modal-backdrop')) closeModal(); });
  }
  return bodyEl;
}

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (!root.innerHTML) return;
  root.innerHTML = '';
  const fn = modalCloseHandler; modalCloseHandler = null;
  if (fn) fn();
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && document.querySelector('#modal-root [data-close]')) closeModal();
});

export function confirmDialog(title, message, okLabel = 'Confirmar') {
  return new Promise(resolve => {
    let answered = false;
    const body = openModal({
      title, body: `<p>${message}</p><div class="modal-actions"><button class="btn ghost" data-no>Cancelar</button><button class="btn gold" data-yes>${okLabel}</button></div>`,
      onClose: () => { if (!answered) resolve(false); }
    });
    body.querySelector('[data-yes]').addEventListener('click', () => { answered = true; closeModal(); resolve(true); });
    body.querySelector('[data-no]').addEventListener('click', () => { answered = true; closeModal(); resolve(false); });
  });
}
