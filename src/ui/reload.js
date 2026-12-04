import { app } from '../state.js';
import { openModal, closeModal, toast } from './dom.js';
import { fmtChips } from '../utils/format.js';

/** Fichas virtuais: sem valor monetário. Limites só para manter os números legíveis. */
export const RELOAD_PRESETS = [1000, 2000, 5000, 10000, 25000, 50000];
export const RELOAD_MAX = 100000;      // por recarga
export const BANKROLL_CAP = 1000000;   // banca máxima

/** Quanto ainda cabe na banca. */
export const reloadRoom = () => Math.max(0, BANKROLL_CAP - app.state.chips);

/**
 * Janela para escolher quanto recarregar. Chama onDone(valor) depois de somar à banca.
 * Valores inválidos são recusados com uma mensagem, sem fechar a janela.
 */
export function openReloadModal(onDone, onCancel) {
  const s = app.state;
  const room = reloadRoom();
  let done = false;
  const body = openModal({
    title: 'Recarregar fichas virtuais',
    onClose: () => { if (!done) onCancel?.(); },
    body: `
      <p class="muted small">Fichas virtuais, sem valor monetário: não podem ser compradas, sacadas nem trocadas por prêmios.</p>
      <p>Banca atual: <b>${fmtChips(s.chips)}</b></p>
      ${room <= 0 ? `<p class="neg">Sua banca já está no limite de ${fmtChips(BANKROLL_CAP)} fichas.</p>` : `
      <div class="reload-presets">
        ${RELOAD_PRESETS.map(v => `<button type="button" class="pill" data-amt="${v}" ${v > room ? 'disabled' : ''}>+${fmtChips(v)}</button>`).join('')}
      </div>
      <form class="form reload-form" id="reload-form">
        <label>Outro valor (100 a ${fmtChips(Math.min(RELOAD_MAX, room))})
          <input name="amount" type="number" inputmode="numeric" min="100" max="${Math.min(RELOAD_MAX, room)}" step="100" placeholder="Ex.: 3000" required/>
        </label>
        <div class="modal-actions"><button class="btn ghost" type="button" data-cancel>Cancelar</button><button class="btn gold" type="submit">Recarregar</button></div>
      </form>`}
      ${room <= 0 ? '<div class="modal-actions"><button class="btn gold" type="button" data-cancel>Fechar</button></div>' : ''}`
  });

  const apply = amount => {
    const max = Math.min(RELOAD_MAX, reloadRoom());
    const v = Math.round(Number(amount) / 100) * 100;
    if (!Number.isFinite(v) || v < 100 || v > max) { toast(`Escolha um valor entre 100 e ${fmtChips(max)}.`, 'error'); return; }
    s.chips += v;
    s.reloads = (s.reloads || 0) + 1;
    app.save();
    done = true;
    closeModal();
    toast(`+${fmtChips(v)} fichas virtuais. Banca: <b>${fmtChips(s.chips)}</b>.`, 'gold');
    onDone?.(v);
  };

  body.querySelectorAll('[data-amt]').forEach(b => b.addEventListener('click', () => apply(b.dataset.amt)));
  body.querySelector('#reload-form')?.addEventListener('submit', e => { e.preventDefault(); apply(new FormData(e.target).get('amount')); });
  body.querySelectorAll('[data-cancel]').forEach(b => b.addEventListener('click', closeModal));
}
