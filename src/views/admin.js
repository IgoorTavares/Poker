import { app } from '../state.js';
import { $, $$, toast, confirmDialog } from '../ui/dom.js';
import { esc, fmtChips } from '../utils/format.js';
import { TRACKS, CURRICULUM } from '../academy/curriculum.js';

/**
 * Painel administrativo local: cria, edita e remove módulos personalizados em qualquer trilha,
 * sem alterar o código. Gestão de usuários, vídeos e métricas globais exigem o servidor (próxima fase).
 */
let editing = null;

export function render(root) {
  const s = app.state;
  const mods = s.customModules;
  const m = editing ? mods.find(x => x.id === editing) : null;
  const totalBase = TRACKS.reduce((n, t) => n + CURRICULUM[t.id].length, 0);

  root.innerHTML = `
    <div class="page-head"><a class="back" href="#/perfil">← Perfil</a><h1>Painel Administrativo</h1><span class="pill gold">MODO GESTOR · LOCAL</span></div>
    <div class="kpi-grid">
      <div class="kpi"><span>Trilhas</span><b>${TRACKS.length}</b><small>${totalBase} módulos oficiais</small></div>
      <div class="kpi"><span>Módulos personalizados</span><b>${mods.length}</b><small>criados neste painel</small></div>
      <div class="kpi"><span>Mãos registradas</span><b>${fmtChips(s.stats.holdem.hands + s.stats.omaha.hands)}</b><small>neste dispositivo</small></div>
    </div>
    <div class="two-col admin-cols">
      <form class="panel form" id="adm-form">
        <h3>${m ? 'Editar módulo' : 'Novo módulo'}</h3>
        <label>Trilha<select name="track">${TRACKS.map(t => `<option value="${t.id}" ${m?.track === t.id ? 'selected' : ''}>${esc(t.title)}</option>`).join('')}</select></label>
        <label>Título<input name="title" required maxlength="80" value="${esc(m?.title || '')}" placeholder="Ex.: 3-Bet Light em Posição"/></label>
        <label>Nível<select name="level">${['Iniciante', 'Intermediário', 'Avançado'].map(l => `<option ${m?.level === l ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label>Conteúdo teórico <small class="muted">(separe seções com uma linha em branco; a primeira linha de cada seção é o subtítulo)</small>
          <textarea name="theory" rows="7" required>${esc((m?.sections || []).map(([h, p]) => `${h}\n${p}`).join('\n\n'))}</textarea></label>
        <label>Exemplo (opcional)<textarea name="example" rows="2">${esc(m?.example || '')}</textarea></label>
        <fieldset class="adm-questions">
          <legend>Questionário (3 perguntas, 3 alternativas cada)</legend>
          ${[0, 1, 2].map(i => {
            const qq = m?.quiz?.[i] || { q: '', opts: ['', '', ''], ans: 0, explain: '' };
            return `<div class="adm-q">
              <input name="q${i}" placeholder="Pergunta ${i + 1}" value="${esc(qq.q)}" required/>
              ${[0, 1, 2].map(o => `<label class="adm-opt"><input type="radio" name="a${i}" value="${o}" ${qq.ans === o ? 'checked' : ''}/><input name="o${i}_${o}" placeholder="Alternativa ${o + 1}" value="${esc(qq.opts[o] || '')}" required/></label>`).join('')}
              <input name="e${i}" placeholder="Explicação da resposta (opcional)" value="${esc(qq.explain || '')}"/>
            </div>`;
          }).join('')}
          <small class="muted">Marque o círculo da alternativa correta.</small>
        </fieldset>
        <div class="btn-row">
          <button class="btn gold" type="submit">${m ? 'Salvar alterações' : 'Publicar na Academia'}</button>
          ${m ? '<button class="btn ghost" type="button" id="adm-cancel">Cancelar edição</button>' : ''}
        </div>
      </form>
      <div class="panel">
        <h3>Módulos personalizados</h3>
        ${mods.length ? `<ul class="adm-list">${mods.map(x => `<li>
            <div><b>${esc(x.title)}</b><small>${esc(TRACKS.find(t => t.id === x.track)?.title || x.track)} · ${esc(x.level)}</small></div>
            <div class="btn-row"><a class="btn ghost sm" href="#/academia/${x.track}/${x.id}">Ver</a><button class="btn ghost sm" data-edit="${x.id}">Editar</button><button class="btn danger sm" data-del="${x.id}">Excluir</button></div>
          </li>`).join('')}</ul>` : '<p class="muted">Nenhum módulo criado ainda.</p>'}
        <h4>Conteúdo</h4>
        <div class="btn-row">
          <button class="btn ghost sm" id="adm-export">Exportar conteúdo</button>
          <label class="btn ghost sm file-btn">Importar conteúdo<input type="file" id="adm-import" accept=".json,application/json"/></label>
        </div>
        <p class="muted small">Gestão de usuários, upload de vídeos, usuários ativos e publicação para todos os alunos dependem do servidor da plataforma (Fase 3). Este painel já organiza o conteúdo no formato que o servidor vai usar.</p>
      </div>
    </div>`;

  $('#adm-form', root).addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const sections = String(f.get('theory')).split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).map(block => {
      const [h, ...rest] = block.split('\n');
      return rest.length ? [h.trim(), rest.join(' ').trim()] : ['Conteúdo', h.trim()];
    });
    const quiz = [0, 1, 2].map(i => ({
      q: String(f.get(`q${i}`)).trim(),
      opts: [0, 1, 2].map(o => String(f.get(`o${i}_${o}`)).trim()),
      ans: Number(f.get(`a${i}`) ?? 0),
      explain: String(f.get(`e${i}`) || '').trim()
    }));
    const data = {
      track: String(f.get('track')), title: String(f.get('title')).trim(), level: String(f.get('level')),
      sections, example: String(f.get('example') || '').trim(), practice: null, quiz, custom: true
    };
    if (m) Object.assign(m, data);
    else s.customModules.push({ id: `custom-${Date.now().toString(36)}`, ...data });
    app.save();
    toast(m ? 'Módulo atualizado.' : 'Módulo publicado no final da trilha.', 'gold');
    editing = null;
    render(root);
  });
  $('#adm-cancel', root)?.addEventListener('click', () => { editing = null; render(root); });
  $$('[data-edit]', root).forEach(b => b.addEventListener('click', () => { editing = b.dataset.edit; render(root); window.scrollTo(0, 0); }));
  $$('[data-del]', root).forEach(b => b.addEventListener('click', async () => {
    if (!(await confirmDialog('Excluir módulo', 'O módulo será removido da Academia deste dispositivo.', 'Excluir'))) return;
    s.customModules = s.customModules.filter(x => x.id !== b.dataset.del);
    s.completedModules = s.completedModules.filter(id => id !== b.dataset.del);
    app.save(); render(root);
  }));
  $('#adm-export', root).addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ app: 'casino-academy-content', modules: s.customModules }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'casino-academy-conteudo.json'; a.click();
  });
  $('#adm-import', root).addEventListener('change', async e => {
    try {
      const data = JSON.parse(await e.target.files[0].text());
      if (data.app !== 'casino-academy-content' || !Array.isArray(data.modules)) throw new Error('Arquivo de conteúdo inválido.');
      const valid = data.modules.filter(x => x && typeof x.title === 'string' && TRACKS.some(t => t.id === x.track) && Array.isArray(x.quiz) && x.quiz.length && Array.isArray(x.sections));
      for (const x of valid) {
        const clean = {
          id: `custom-${Math.random().toString(36).slice(2, 9)}`, track: x.track, title: String(x.title).slice(0, 80), level: String(x.level || 'Iniciante'),
          sections: x.sections.map(([h, p]) => [String(h), String(p)]), example: String(x.example || ''), practice: null, custom: true,
          quiz: x.quiz.slice(0, 5).map(qq => ({ q: String(qq.q), opts: (qq.opts || []).map(String).slice(0, 4), ans: Number(qq.ans) || 0, explain: String(qq.explain || '') }))
        };
        s.customModules.push(clean);
      }
      app.save(); toast(`${valid.length} módulo(s) importado(s).`, 'gold'); render(root);
    } catch (err) { toast(esc(err.message), 'error'); }
  });
}

export function destroy() { editing = null; return true; }
