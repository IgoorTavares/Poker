import { app } from '../state.js';
import { $, $$, avatarHTML, toast, confirmDialog, openModal } from '../ui/dom.js';
import { esc, fmtChips } from '../utils/format.js';
import { levelInfo, ACHIEVEMENTS, dailyChallenges, WEEKLY_GOAL_XP } from '../services/gamification.js';
import { TRACKS } from '../academy/curriculum.js';
import { exportState, importState, resetState } from '../services/storageService.js';
import { applySettings } from '../app.js';

const AVATARS = ['♠', '♥', '♦', '♣', '♛', '♜', '★', '✦', '◆', '⚜'];

export function render(root) {
  const s = app.state;
  const lv = levelInfo(s.xp);
  const challenges = dailyChallenges();
  const certs = TRACKS.filter(t => s.certificates[t.id]);

  root.innerHTML = `
    <div class="profile-hero panel">
      <div class="ph-avatar">${avatarHTML(s.profile, 'xl')}</div>
      <div class="ph-info">
        <h1>${esc(s.profile.name || 'Jogador')}</h1>
        <p><span class="pill gold">Nível ${lv.level} · ${esc(lv.title)}</span> <span class="muted">${fmtChips(s.xp)} XP educacional</span></p>
        <div class="xp-line"><span class="bar"><i style="width:${lv.pct}%"></i></span><small>${fmtChips(lv.into)} / ${fmtChips(lv.need)} XP para o nível ${lv.level + 1}</small></div>
        <small class="muted">Fichas virtuais sem valor monetário · 18+ · Progresso salvo neste dispositivo</small>
      </div>
      <div class="ph-bank">
        <span>Banca</span><b>${fmtChips(s.chips)}</b>
        <button class="btn ghost sm" id="pf-reload">Recarregar fichas virtuais</button>
      </div>
    </div>

    <div class="two-col">
      <div class="panel">
        <h3>Desafios de hoje</h3>
        <ul class="challenge-list">${challenges.map(c => {
          const p = Math.min(c.target, s.daily.progress[c.id] || 0);
          const done = s.daily.done.includes(c.id);
          return `<li class="${done ? 'done' : ''}"><span>${done ? '✔' : '◇'} ${esc(c.label)}</span><span class="ch-meta">${p}/${c.target} · +${c.xp} XP</span><span class="bar"><i style="width:${(p / c.target) * 100}%"></i></span></li>`;
        }).join('')}</ul>
        <div class="weekly"><span>Meta semanal</span><span class="bar"><i style="width:${Math.min(100, (s.weekly.xp / WEEKLY_GOAL_XP) * 100)}%"></i></span><small>${fmtChips(s.weekly.xp)} / ${fmtChips(WEEKLY_GOAL_XP)} XP</small></div>
      </div>
      <div class="panel">
        <h3>Certificados</h3>
        ${certs.length ? `<div class="cert-list">${certs.map(t => `<button class="cert-chip" data-cert="${t.id}">🎓 ${esc(t.title)}<small>${new Date(s.certificates[t.id]).toLocaleDateString('pt-BR')}</small></button>`).join('')}</div>`
          : '<p class="muted">Conclua todos os módulos de uma trilha da Academia para receber o certificado.</p>'}
      </div>
    </div>

    <div class="panel">
      <h3>Conquistas <small class="muted">${Object.keys(s.achievements).length}/${ACHIEVEMENTS.length}</small></h3>
      <div class="ach-grid">${ACHIEVEMENTS.map(a => {
        const at = s.achievements[a.id];
        return `<div class="ach ${at ? 'unlocked' : ''}"><span class="ach-ico">${at ? a.icon : '🔒'}</span><div><b>${esc(a.title)}</b><small>${esc(a.desc)}</small>${at ? `<small class="gold-txt">${new Date(at).toLocaleDateString('pt-BR')}</small>` : ''}</div></div>`;
      }).join('')}</div>
    </div>

    <div class="two-col">
      <form class="panel form" id="pf-form">
        <h3>Perfil</h3>
        <label>Nome<input name="name" maxlength="24" value="${esc(s.profile.name)}"/></label>
        <div class="field"><span>Avatar</span><div class="avatar-pick">${AVATARS.map(a => `<label><input type="radio" name="avatar" value="${a}" ${s.profile.avatar === a && !s.profile.photo ? 'checked' : ''}/><span>${a}</span></label>`).join('')}</div></div>
        <label>Foto de perfil (opcional)<input type="file" name="photo" accept="image/png,image/jpeg,image/webp"/></label>
        ${s.profile.photo ? '<button type="button" class="btn ghost sm" id="pf-rmphoto">Remover foto</button>' : ''}
        <label>Experiência
          <select name="experience">
            <option value="beginner" ${s.profile.experience === 'beginner' ? 'selected' : ''}>Iniciante</option>
            <option value="intermediate" ${s.profile.experience === 'intermediate' ? 'selected' : ''}>Intermediário</option>
            <option value="advanced" ${s.profile.experience === 'advanced' ? 'selected' : ''}>Avançado</option>
          </select>
        </label>
        <button class="btn gold" type="submit">Salvar perfil</button>
      </form>
      <form class="panel form" id="pf-settings">
        <h3>Configurações</h3>
        <label class="check"><input type="checkbox" name="sound" ${s.settings.sound ? 'checked' : ''}/> Efeitos sonoros</label>
        <label class="check"><input type="checkbox" name="coach" ${s.settings.coach ? 'checked' : ''}/> Professor IA ativado por padrão</label>
        <h4>Acessibilidade</h4>
        <label class="check"><input type="checkbox" name="reduceMotion" ${s.settings.reduceMotion ? 'checked' : ''}/> Reduzir animações</label>
        <label class="check"><input type="checkbox" name="largeText" ${s.settings.largeText ? 'checked' : ''}/> Texto maior</label>
        <label class="check"><input type="checkbox" name="highContrast" ${s.settings.highContrast ? 'checked' : ''}/> Alto contraste</label>
        <label>Idioma<select name="lang" disabled><option>Português (Brasil)</option></select></label>
        <h4>Uso responsável</h4>
        <label>Lembrete de pausa
          <select name="sessionReminderMin">${[0, 30, 45, 60, 90, 120].map(m => `<option value="${m}" ${Number(s.settings.sessionReminderMin) === m ? 'selected' : ''}>${m ? `a cada ${m} min` : 'desativado'}</option>`).join('')}</select>
        </label>
        <button class="btn gold" type="submit">Salvar configurações</button>
      </form>
    </div>

    <div class="panel">
      <h3>Dados e sincronização</h3>
      <p class="muted small">Esta versão guarda o progresso no navegador deste dispositivo. Para levar seu progresso a outro aparelho, exporte o arquivo e importe lá. Login com senha e sincronização automática dependem do servidor (próxima fase do projeto).</p>
      <div class="btn-row">
        <button class="btn ghost" id="pf-export">Exportar progresso</button>
        <label class="btn ghost file-btn">Importar progresso<input type="file" id="pf-import" accept="application/json,.json"/></label>
        <a class="btn ghost" href="#/admin">⚙ Painel administrativo</a>
        <button class="btn danger" id="pf-reset">Apagar todo o progresso</button>
      </div>
    </div>

    <div class="panel responsible">
      <h3>Uso responsável</h3>
      <p>O Casino Academy é exclusivamente <b>educacional e recreativo</b>: as fichas são virtuais, não podem ser compradas, sacadas, convertidas em dinheiro ou trocadas por prêmios. Jogos de cassino têm vantagem matemática da casa e nenhum sistema garante lucro.</p>
      <p class="muted small">Se o jogo com dinheiro real estiver causando problemas para você ou alguém próximo, procure apoio profissional. No Brasil, o CVV atende 24h pelo telefone 188.</p>
    </div>`;

  $('#pf-reload', root).addEventListener('click', () => {
    if (s.chips >= 5000) { toast('Recarga disponível quando a banca estiver abaixo de 5.000.', 'info'); return; }
    s.chips = 5000; app.save(); toast('Banca virtual recarregada para 5.000 fichas.', 'gold'); render(root);
  });

  $('#pf-form', root).addEventListener('submit', async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    s.profile.name = String(f.get('name') || '').trim().slice(0, 24) || 'Jogador';
    if (f.get('avatar')) { s.profile.avatar = String(f.get('avatar')); }
    s.profile.experience = String(f.get('experience'));
    const file = f.get('photo');
    if (file && file.size) {
      try { s.profile.photo = await resizePhoto(file); } catch { toast('Não foi possível ler a imagem.', 'error'); }
    } else if (f.get('avatar')) {
      s.profile.photo = null;
    }
    app.save(); toast('Perfil salvo.', 'gold'); render(root);
  });
  $('#pf-rmphoto', root)?.addEventListener('click', () => { s.profile.photo = null; app.save(); render(root); });

  $('#pf-settings', root).addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    for (const k of ['sound', 'coach', 'reduceMotion', 'largeText', 'highContrast']) s.settings[k] = !!f.get(k);
    s.settings.sessionReminderMin = Number(f.get('sessionReminderMin'));
    app.save(); applySettings(); toast('Configurações salvas.', 'gold');
  });

  $$('[data-cert]', root).forEach(b => b.addEventListener('click', () => showCertificate(b.dataset.cert)));

  $('#pf-export', root).addEventListener('click', () => {
    const blob = new Blob([exportState(s)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `casino-academy-progresso-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('#pf-import', root).addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const imported = importState(await file.text());
      if (!(await confirmDialog('Importar progresso', 'O progresso atual deste dispositivo será substituído pelo do arquivo.', 'Importar'))) return;
      app.state = imported; app.save(); applySettings(); toast('Progresso importado.', 'gold'); render(root);
    } catch (err) { toast(esc(err.message), 'error'); }
  });
  $('#pf-reset', root).addEventListener('click', async () => {
    if (!(await confirmDialog('Apagar todo o progresso?', 'XP, conquistas, histórico, módulos concluídos e configurações deste dispositivo serão apagados. Não é possível desfazer.', 'Apagar tudo'))) return;
    app.state = resetState(); app.save(); applySettings();
    location.hash = '#/jogar'; location.reload();
  });
}

function resizePhoto(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const size = 160;
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const g = c.getContext('2d');
      const m = Math.min(img.width, img.height);
      g.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('imagem inválida')); };
    img.src = url;
  });
}

function showCertificate(trackId) {
  const s = app.state;
  const t = TRACKS.find(x => x.id === trackId);
  const date = new Date(s.certificates[trackId]).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
  const body = openModal({
    title: 'Certificado de Conclusão', wide: true, className: 'cert-modal',
    body: `
      <div class="certificate" id="certificate">
        <div class="cert-border">
          <div class="cert-brand">♠ CASINO ACADEMY</div>
          <div class="cert-title">CERTIFICADO DE CONCLUSÃO</div>
          <p>Certificamos que</p>
          <div class="cert-name">${esc(s.profile.name || 'Jogador')}</div>
          <p>concluiu todos os módulos e questionários da trilha</p>
          <div class="cert-track">${esc(t.title)}</div>
          <p class="cert-date">${date}</p>
          <small>Certificado educacional emitido pela plataforma Casino Academy. Sem valor acadêmico oficial.</small>
        </div>
      </div>
      <div class="modal-actions"><button class="btn gold" id="cert-print">Imprimir / salvar em PDF</button></div>`
  });
  body.querySelector('#cert-print').addEventListener('click', () => {
    document.body.classList.add('printing-cert');
    window.print();
    setTimeout(() => document.body.classList.remove('printing-cert'), 500);
  });
}

export function destroy() { return true; }
