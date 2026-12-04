import { createDeck, evaluateHand, parseCards } from '../core/pokerRules.js';
import { rangeEquity, allCombos } from '../core/equityEngine.js';
import { cryptoRandomInt, cryptoShuffle } from '../core/rng.js';
import { fmtPct, fmtChips } from '../utils/format.js';

/**
 * Treinos práticos de Hold'em:
 *  - dealer:     sequência da mão e ordem de ação (quem posta, quem fala, o que o dealer faz)
 *  - callworth:  "vale a pena pagar?" com mão boa, contra o range de cada perfil
 *  - bluff:      identificar blefes (matemática, ranges e leitura de linhas)
 *  - situations: mãos completas, passo a passo, com uma decisão por rua
 */

const pick = arr => arr[cryptoRandomInt(arr.length)];
const cardTxt = c => `${c.rank}${c.suit}`;
const cardsTxt = cs => cs.map(cardTxt).join(' ');
const pct = n => fmtPct(n);

/* =========================== SEQUÊNCIA DA MESA =========================== */
const NAMES = ['Ana', 'Beto', 'Caio', 'Dani', 'Edu', 'Fabi', 'Gil', 'Hana', 'Igor'];

export const DEALER_STEPS = [
  'Embaralhar e cortar o baralho',
  'Small Blind e Big Blind colocam as apostas obrigatórias',
  'Distribuir 1 carta por vez, começando à esquerda do botão, até cada jogador ter 2',
  'Rodada de apostas pré-flop (começa à esquerda do Big Blind)',
  'Queimar 1 carta e abrir o flop (3 cartas)',
  'Rodada de apostas do flop (começa no primeiro ativo à esquerda do botão)',
  'Queimar 1 carta e abrir o turn (4ª carta)',
  'Rodada de apostas do turn',
  'Queimar 1 carta e abrir o river (5ª carta)',
  'Rodada final de apostas',
  'Showdown: mostra primeiro quem fez a última aposta ou aumento',
  'Entregar o pote e mover o botão um lugar no sentido horário'
];

function dealerExercise() {
  const kind = cryptoRandomInt(10);
  if (kind < 3) {
    // Qual é o próximo passo?
    const i = cryptoRandomInt(DEALER_STEPS.length - 1);
    const right = DEALER_STEPS[i + 1];
    const wrong = cryptoShuffle(DEALER_STEPS.filter((_, k) => k !== i + 1 && k !== i)).slice(0, 3);
    return {
      kind: 'dealer',
      prompt: `O dealer acabou de fazer: <strong>“${DEALER_STEPS[i]}”</strong>. Qual é o próximo passo?`,
      options: cryptoShuffle([right, ...wrong]).map(label => ({ label, correct: label === right })),
      explanation: `Sequência completa de uma mão: ${DEALER_STEPS.map((s, k) => `${k + 1}) ${s}`).join(' · ')}.`,
      category: 'dealer'
    };
  }
  if (kind === 3) {
    const n = 2 + cryptoRandomInt(8);
    const total = n * 2 + 5 + 3;
    const opts = cryptoShuffle([...new Set([total, total - 3, n * 2 + 5 + 1, total + 2])]);
    return {
      kind: 'dealer',
      prompt: `Mesa com <strong>${n} jogadores</strong>. A mão vai até o river. Quantas cartas saem do baralho no total (cartas dos jogadores, da mesa e queimadas)?`,
      options: opts.map(v => ({ label: String(v), correct: v === total })),
      explanation: `${n} × 2 = ${n * 2} cartas para os jogadores + 5 na mesa + 3 queimadas (antes do flop, do turn e do river) = ${total}.`,
      category: 'dealer'
    };
  }

  // Perguntas de posição com uma mesa sorteada
  const n = cryptoRandomInt(5) === 0 ? 2 : 3 + cryptoRandomInt(7);
  const names = cryptoShuffle(NAMES).slice(0, n);
  const btn = cryptoRandomInt(n);
  const at = k => names[(btn + k) % n];
  const hu = n === 2;
  const sb = hu ? at(0) : at(1), bb = hu ? at(1) : at(2);
  const qs = [
    { q: 'Quem posta o <strong>Small Blind</strong>?', a: sb, why: hu ? 'No heads-up, o botão é o Small Blind.' : 'O Small Blind fica logo à esquerda do botão.' },
    { q: 'Quem posta o <strong>Big Blind</strong>?', a: bb, why: hu ? 'No heads-up, quem não está no botão é o Big Blind.' : 'O Big Blind fica à esquerda do Small Blind (dois lugares depois do botão).' },
    { q: 'Quem <strong>age primeiro no pré-flop</strong>?', a: hu ? sb : at(3), why: hu ? 'No heads-up, o botão (Small Blind) fala primeiro no pré-flop.' : 'No pré-flop fala primeiro quem está à esquerda do Big Blind; o Big Blind fala por último.' },
    { q: 'Todos pagaram. Quem <strong>age primeiro no flop</strong>?', a: hu ? bb : sb, why: hu ? 'Depois do flop, no heads-up, o Big Blind fala primeiro e o botão por último.' : 'Depois do flop fala primeiro o primeiro jogador ativo à esquerda do botão.' },
    { q: 'Quem <strong>recebe a primeira carta</strong>?', a: hu ? bb : sb, why: hu ? 'A distribuição começa à esquerda do botão; no heads-up, isso é o Big Blind.' : 'A distribuição começa à esquerda do botão (no Small Blind), uma carta por vez.' },
    { q: 'Quem <strong>age por último no turn</strong> (todos ainda na mão)?', a: at(0), why: 'Depois do flop, o botão fala por último em todas as rodadas. É a maior vantagem de posição.' }
  ];
  if (!hu && n >= 4) {
    qs.push({ q: `${sb} desistiu no pré-flop. Quem <strong>age primeiro no flop</strong>?`, a: bb, why: 'Fala primeiro o primeiro jogador AINDA ATIVO à esquerda do botão.' });
    qs.push({ q: 'Acabou a mão. Quem será o <strong>botão na próxima mão</strong>?', a: at(1), why: 'O botão anda um lugar no sentido horário (para a esquerda) a cada mão.' });
  }
  const it = pick(qs);
  const wrong = cryptoShuffle(names.filter(x => x !== it.a)).slice(0, 3);
  const ring = names.map((x, k) => `${x}${k === btn ? ' <b class="gold-txt">(BOTÃO)</b>' : ''}`).join(' → ');
  return {
    kind: 'dealer',
    prompt: `Mesa de ${n} jogadores, blinds 10/20. Lugares no sentido horário: ${ring} → (volta para ${names[0]}).<br>${it.q}`,
    options: cryptoShuffle([it.a, ...wrong]).map(label => ({ label, correct: label === it.a })),
    explanation: `${it.a}. ${it.why}`,
    category: 'dealer'
  };
}

/* ==================== RANGES DOS PERFIS (por força da mão) ==================== */
// value: fração das melhores mãos (na mesa atual) que o perfil usa para apostar; bluff: fração de blefes.
const VILLAINS = {
  nit: { label: 'Conservador (NIT)', value: 0.08, bluff: 0, verb: 'aposta' },
  tag: { label: 'Estratégico (TAG)', value: 0.28, bluff: 0.07, verb: 'aposta' },
  lag: { label: 'Agressivo (LAG)', value: 0.38, bluff: 0.24, verb: 'aposta' },
  rec: { label: 'Recreativo', value: 0.5, bluff: 0.1, verb: 'aposta' }
};

/** Range do vilão: top X% das combinações pela força na mesa + blefes sorteados da metade de baixo. */
export function buildVillainRange(hero, board, prof) {
  const combos = allCombos([...hero, ...board])
    .map(c => ({ c, s: evaluateHand([...c, ...board]).score }))
    .sort((a, b) => b.s - a.s);
  const nValue = Math.max(1, Math.round(combos.length * prof.value));
  const value = combos.slice(0, nValue).map(x => x.c);
  const bottom = cryptoShuffle(combos.slice(Math.floor(combos.length / 2)));
  const bluffs = bottom.slice(0, Math.round(combos.length * prof.bluff)).map(x => x.c);
  return { range: [...value, ...bluffs], value: value.length, bluffs: bluffs.length, all: combos };
}

const STREETS = [
  { name: 'flop', cards: 3, label: 'Flop' },
  { name: 'turn', cards: 4, label: 'Turn' },
  { name: 'river', cards: 5, label: 'River' }
];

/** Sorteia uma mão "boa" do herói: usa as cartas da mão e é melhor que ~75–98% das combinações. */
function dealGoodHand(street) {
  for (let tries = 0; tries < 120; tries++) {
    const deck = createDeck();
    const hero = [deck.pop(), deck.pop()];
    const board = Array.from({ length: street.cards }, () => deck.pop());
    const ev = evaluateHand([...hero, ...board]);
    if (ev.tier < 1) continue;
    if (ev.score <= evaluateHand(board).score) continue; // a força tem de vir da mão, não só da mesa
    const all = allCombos([...hero, ...board]);
    const below = all.filter(c => evaluateHand([...c, ...board]).score < ev.score).length / all.length;
    if (below >= 0.75 && below <= 0.985) return { hero, board, ev, percentile: below * 100 };
  }
  return null;
}

function callWorthExercise(forceRiver = false) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const street = forceRiver ? STREETS[2] : pick(STREETS);
    const deal = dealGoodHand(street);
    if (!deal) continue;
    const vKey = pick(Object.keys(VILLAINS));
    const prof = VILLAINS[vKey];
    const r = buildVillainRange(deal.hero, deal.board, prof);
    const pot = (8 + cryptoRandomInt(33)) * 10;
    const frac = pick([0.33, 0.5, 0.75, 1, 1.5]);
    const bet = Math.max(20, Math.round((pot * frac) / 10) * 10);
    const potOdds = (bet / (pot + 2 * bet)) * 100;
    const eq = rangeEquity({ hero: deal.hero, board: deal.board, range: r.range, iterations: 1400 }).equity;
    if (Math.abs(eq - potOdds) < 3) continue; // evita casos no limite
    const call = eq >= potOdds;
    const allIn = street.name !== 'river';
    return {
      kind: 'callworth', cards: deal.hero, board: deal.board,
      deal, villain: prof, potOdds, eq, call, bet, pot, range: r,
      prompt: `${street.label}. Você tem <strong>${deal.ev.name}</strong> — melhor que ${pct(deal.percentile)} das mãos possíveis nesta mesa. O pote tem <strong>${fmtChips(pot)}</strong> e o vilão <strong>${prof.label}</strong> ${prof.verb} <strong>${fmtChips(bet)}</strong>${allIn ? ' e fica all-in' : ''}. Vale a pena pagar?`,
      options: [
        { label: `Pagar ${fmtChips(bet)}`, correct: call },
        { label: 'Desistir (fold)', correct: !call }
      ],
      explanation: `Pot odds: ${fmtChips(bet)} ÷ (${fmtChips(pot)} + ${fmtChips(bet)} + ${fmtChips(bet)}) = ${pct(potOdds)}. ` +
        `O range do ${prof.label} nessa ação tem ${r.value} combinações de valor${r.bluffs ? ` e ${r.bluffs} blefes` : ' e nenhum blefe'}. ` +
        `Sua equidade contra esse range: <b>${pct(eq)}</b>. ${call ? 'Equidade ≥ pot odds → pagar é lucrativo.' : 'Equidade < pot odds → desistir, mesmo com mão boa.'} ` +
        `Lição: a força da mão só importa em relação ao que o adversário pode ter — a mesma ${deal.ev.name.toLowerCase()} pode ser call contra um perfil e fold contra outro.`,
      category: 'callworth'
    };
  }
  // fallback raro: exercício simples de pot odds
  return {
    kind: 'callworth',
    prompt: 'O pote tem <strong>300</strong> e o vilão aposta <strong>100</strong>. Você estima 30% de equidade. Vale a pena pagar?',
    options: [{ label: 'Pagar 100', correct: true }, { label: 'Desistir (fold)', correct: false }],
    explanation: 'Pot odds = 100 ÷ (300 + 100 + 100) = 20%. Equidade 30% ≥ 20% → pagar é lucrativo.',
    category: 'callworth'
  };
}

/* ============================ IDENTIFICAR BLEFES ============================ */
const BLUFF_STORIES = [
  {
    cards: 'Kh Qh', board: 'Ks 7d 2c 4h As',
    prompt: 'Vilão <strong>Conservador (NIT)</strong>: deu check-call no flop e no turn. No river (A♠) ele aposta <strong>2× o pote</strong>. Você tem K♥ Q♥ (par de Reis). Pagar ou desistir?',
    options: [['Pagar', false], ['Desistir', true]],
    explanation: 'Um NIT quase nunca blefa, e uma aposta enorme no river depois de uma linha passiva é polarizada para mãos muito fortes (A-x, trincas). Seu par de Reis só ganha de blefes — e esse perfil quase não tem blefes.'
  },
  {
    cards: 'Ac 9c', board: '9h 8h 3c 2s Kd',
    prompt: 'Vilão <strong>Agressivo (LAG)</strong> apostou no flop e no turn, que tinham projeto de flush de copas. O river (K♦) não completou o flush e ele aposta <strong>3/4 do pote</strong>. Você tem A♣ 9♣ (par de Noves com kicker Ás). Pagar ou desistir?',
    options: [['Pagar', true], ['Desistir', false]],
    explanation: 'Os projetos de copas falharam: um LAG que apostou flop e turn com esses projetos chega ao river sem nada e precisa blefar para ganhar. Para pagar 3/4 do pote você precisa vencer só 30% das vezes (0,75 ÷ 2,5). Contra esse perfil, pagar é o certo.'
  },
  {
    cards: 'As Jd', board: 'Kh 9d 4c 4s 2h',
    prompt: 'Vilão <strong>Agressivo (LAG)</strong> deu check-call no flop e no turn. O river (2♥) não muda nada, e ele aposta <strong>o tamanho do pote</strong>. Você tem A♠ J♦ (o par de 4 é da mesa: na prática, Ás alto). Pagar ou desistir?',
    options: [['Pagar', false], ['Desistir', true]],
    explanation: 'Mesmo contra um LAG, Ás alto não vence nem os pares fracos que ele também aposta por valor (9-x, 4-x, pares médios). Você precisa de 33% de equidade e seu Ás alto só ganha dos blefes puros. Para pagar, a sua mão precisa ganhar de pelo menos parte das apostas de valor ou de todos os blefes.'
  },
  {
    cards: 'Kc 7h', board: 'Ks 9c 4d 2h Ac',
    prompt: 'Vilão <strong>Recreativo</strong> pagou suas apostas no flop e no turn. No river saiu um <strong>Ás</strong> e ele, que só tinha pago até agora, aposta o pote. Você tem K♣ 7♥ (par de Reis). Pagar ou desistir?',
    options: [['Pagar', false], ['Desistir', true]],
    explanation: 'Jogadores recreativos pagam com qualquer Ás e raramente transformam uma mão fraca em blefe grande. Quando a carta que assusta cai e ele, que só pagava, aposta forte, quase sempre acertou. Desistir economiza fichas.'
  },
  {
    cards: 'Ah 5c', board: 'Qh 9h 5h 7c 2s',
    prompt: 'Você chegou ao river sem mão. Mesa: Q♥ 9♥ 5♥ 7♣ 2♠ (três copas: flush possível). Você quer blefar representando o flush. Qual destas mãos é a melhor para blefar?',
    options: [['A♥ 5♣ — tem o Ás de copas', true], ['A♣ 5♦ — sem copas', false]],
    explanation: 'Com o A♥ você BLOQUEIA o flush máximo (o vilão não pode ter A♥-x♥) e torna o seu blefe mais crível. Bloqueadores reduzem as combinações fortes do adversário.'
  },
  {
    cards: 'Ad Kh', board: '7c 6c 5d',
    prompt: 'Mesa muito conectada: 7♣ 6♣ 5♦. Há <strong>3 adversários</strong> no pote e todos deram check. Você tem A♦ K♥ (nada além de cartas altas). Blefar ou passar?',
    options: [['Apostar como blefe', false], ['Check', true]],
    explanation: 'Blefe precisa de que TODOS desistam. Com 3 adversários numa mesa cheia de sequências e projetos, alguém quase sempre tem par, projeto ou sequência. Blefes funcionam melhor no mano a mano e em mesas secas.'
  },
  {
    cards: 'Qs Js', board: 'Ac 8d 3h',
    prompt: 'Você abriu no Button e só o Big Blind pagou. Flop seco: A♣ 8♦ 3♥. O Big Blind dá check. Você tem Q♠ J♠ (nada). Uma c-bet pequena (1/3 do pote) é um bom blefe?',
    options: [['Sim, c-bet de 1/3', true], ['Não, check', false]],
    explanation: 'Mesa seca com Ás favorece quem aumentou no pré-flop. Uma aposta de 1/3 do pote só precisa funcionar 25% das vezes (0,33 ÷ 1,33) e o Big Blind erra esse flop na maioria das vezes.'
  },
  {
    cards: '7d 6d', board: 'Kh Jc 3s 2d 9h',
    prompt: 'Vilão <strong>Recreativo</strong>, que paga quase tudo, deu check no river. Você não acertou nada e tem só 7 alto. Blefar ou desistir da mão (check)?',
    options: [['Blefar grande', false], ['Check', true]],
    explanation: 'Não se blefa contra quem não desiste. O Recreativo paga com qualquer par; seu blefe perderia fichas. Contra esse perfil, aposte por valor quando tiver mão e desista dos blefes.'
  }
];

function bluffExercise() {
  const roll = cryptoRandomInt(10);
  if (roll < 3) {
    // Matemática do blefe: quantas vezes precisa funcionar?
    const pot = (5 + cryptoRandomInt(36)) * 10;
    const frac = pick([0.25, 0.33, 0.5, 0.75, 1, 1.5, 2]);
    const bet = Math.max(10, Math.round((pot * frac) / 10) * 10);
    const need = (bet / (pot + bet)) * 100;
    const fmt = v => `${Math.round(v)}%`;
    const cands = [need, (bet / pot) * 100, (bet / (pot + 2 * bet)) * 100, (pot / (pot + bet)) * 100];
    const labels = [...new Set(cands.map(fmt))];
    while (labels.length < 4) labels.push(fmt(need + labels.length * 7));
    const you = cryptoRandomInt(2) === 0;
    return {
      kind: 'bluff',
      prompt: you
        ? `O pote tem <strong>${fmtChips(pot)}</strong>. Você quer blefar apostando <strong>${fmtChips(bet)}</strong>. Para o blefe dar lucro, o adversário precisa desistir em pelo menos quantos % das vezes?`
        : `O pote tem <strong>${fmtChips(pot)}</strong> e o vilão aposta <strong>${fmtChips(bet)}</strong>. Se for blefe, com que frequência mínima você precisa desistir para o blefe dele dar lucro?`,
      options: cryptoShuffle(labels).map(l => ({ label: l, correct: l === fmt(need) })),
      explanation: `Um blefe arrisca ${fmtChips(bet)} para ganhar ${fmtChips(pot)}. Dá lucro se funcionar mais que ${fmtChips(bet)} ÷ (${fmtChips(pot)} + ${fmtChips(bet)}) = ${fmtPct(need)} das vezes. Apostas maiores precisam funcionar mais vezes.`,
      category: 'bluff'
    };
  }
  if (roll < 6) {
    // Range no river: blefe ou valor? (o seu call ganha de todos os blefes)
    const ex = callWorthExercise(true);
    if (ex.range) {
      const share = ex.range.range.length ? (ex.range.bluffs / ex.range.range.length) * 100 : 0;
      return {
        ...ex, kind: 'bluff', category: 'bluff',
        prompt: `${ex.prompt.replace('Vale a pena pagar?', '')}Ele está blefando com frequência suficiente para você pagar?`,
        explanation: `${ex.explanation} Cerca de ${pct(share)} do range dele nessa linha são blefes.`
      };
    }
    return ex;
  }
  const st = pick(BLUFF_STORIES);
  return {
    kind: 'bluff', cards: parseCards(st.cards), board: parseCards(st.board),
    prompt: st.prompt,
    options: st.options.map(([label, correct]) => ({ label, correct })),
    explanation: st.explanation,
    category: 'bluff'
  };
}

/* ============================== SITUAÇÕES ============================== */
// Cada situação é uma mão completa; cada passo é uma decisão. As cartas da mesa vão sendo reveladas.
const o = (label, correct = false) => ({ label, correct });
export const SITUATIONS = [
  {
    title: 'Par de Ases no Button',
    cards: 'As Ad',
    intro: 'Mesa 6-max, blinds 10/20, stacks de 2.000. Vilão: <strong>Estratégico (TAG)</strong> no UTG.',
    steps: [
      { board: '', prompt: 'O UTG aumenta para 60. Todos desistem até você, no Button, com A♠ A♦.', options: [o('3-bet para 180', true), o('Só pagar 60'), o('Desistir')], explanation: 'Par de Ases é a melhor mão inicial. O 3-bet constrói o pote e cobra das mãos piores (KK, QQ, AK). Pagar deixa os blinds entrarem baratos com mãos que podem te superar.' },
      { board: 'Kc 8d 3s', prompt: 'O TAG paga o 3-bet. Pote 390. Flop K♣ 8♦ 3♠ (seco). Ele dá check.', options: [o('Apostar 1/3 do pote (130)', true), o('Check'), o('All-in')], explanation: 'Mesa seca e você tem a melhor mão: uma aposta pequena cobra de K-x, pares e Ás-alto. All-in só faz as mãos piores desistirem.' },
      { board: 'Kc 8d 3s 2h', prompt: 'Ele paga. Pote 650. Turn 2♥ (nada muda). Ele dá check de novo.', options: [o('Apostar 2/3 do pote (430)', true), o('Check para enganar')], explanation: 'K-x e pares médios ainda pagam. Cada rua em que você não aposta é valor perdido. Aposte para crescer o pote rumo ao river.' },
      { board: 'Kc 8d 3s 2h Qc', prompt: 'Ele paga. Pote 1.510. River Q♣. Ele dá check. Você tem 1.260 no stack.', options: [o('Apostar por valor (cerca de metade do pote)', true), o('Check e mostrar')], explanation: 'K-Q acabou de fazer dois pares, mas A-K, K-J, K-10 e pares médios ainda pagam uma aposta média com frequência — e todos perdem para seus Ases. Aposta de valor “fina” rende mais do que o check.' }
    ]
  },
  {
    title: 'Projeto de flush: até onde pagar?',
    cards: '9h 8h',
    intro: 'Você está no Big Blind com 9♥ 8♥. Vilão: <strong>Agressivo (LAG)</strong> no Button. Stacks de 2.000.',
    steps: [
      { board: '', prompt: 'O Button aumenta para 50. O Small Blind desiste. Você já tem 20 no pote.', options: [o('Pagar 30', true), o('Desistir'), o('All-in')], explanation: 'Você paga só 30 para um pote de 110 (21%) com uma mão que joga muito bem pós-flop (conectada e do mesmo naipe). Defender o Big Blind contra um Button agressivo é padrão.' },
      { board: 'Kh 5h 2c', prompt: 'Flop K♥ 5♥ 2♣: flush draw (9 outs). Pote 110. Você dá check, o Button aposta 55.', options: [o('Pagar 55', true), o('Desistir')], explanation: 'Pot odds: 55 ÷ 220 = 25%. Com 9 outs e duas cartas por vir, sua chance é ~35% (regra do 4). Call é lucrativo — e um check-raise de semi-blefe também é uma boa opção.' },
      { board: 'Kh 5h 2c 10s', prompt: 'Turn 10♠ (não ajudou). Pote 220. Você dá check, o Button aposta 220 (o pote).', options: [o('Pagar 220'), o('Desistir', true)], explanation: 'Agora só falta uma carta: 9 ÷ 46 = 19,6% de chance, mas você precisa de 33% (220 ÷ 660). Para compensar, teria de ganhar pelo menos mais ~460 fichas no river quando acertar — difícil, porque o flush fica óbvio com o terceiro copas. Desistir.' }
    ]
  },
  {
    title: 'Top pair contra o jogador conservador',
    cards: 'Ac Jc',
    intro: 'Você está no Cutoff com A♣ J♣. No Big Blind: <strong>Conservador (NIT)</strong>. Stacks de 2.000.',
    steps: [
      { board: '', prompt: 'Todos desistem até você.', options: [o('Aumentar para 60', true), o('Pagar 20 (limp)'), o('Desistir')], explanation: 'A-J do mesmo naipe é uma abertura clara no Cutoff. O raise toma a iniciativa e pode ganhar os blinds na hora.' },
      { board: 'Jd 7s 3h', prompt: 'O NIT paga. Pote 130. Flop J♦ 7♠ 3♥: você fez par de Valetes com o melhor kicker. Ele dá check.', options: [o('Apostar 1/3 do pote (45)', true), o('Check')], explanation: 'Top pair com o melhor kicker numa mesa seca: aposte por valor. Mãos piores (J-10, 7-x, pares médios) pagam.' },
      { board: 'Jd 7s 3h 9s', prompt: 'Ele paga. Pote 220. Turn 9♠. Ele dá check.', options: [o('Apostar 2/3 do pote (150)', true), o('Check')], explanation: 'Você continua à frente da maior parte do range dele e o turn trouxe projetos (espadas, sequência). Aposte por valor e para cobrar dos projetos.' },
      { board: 'Jd 7s 3h 9s Qs', prompt: 'Ele paga. Pote 520. River Q♠: completa flush e sequências (K-10, 10-8). O NIT, que só pagava, vai <strong>all-in de 1.745</strong>.', options: [o('Pagar'), o('Desistir', true)], explanation: 'Você precisaria de ~44% de equidade (1.745 ÷ 4.010). O NIT quase nunca blefa all-in no river: o range dele é flush, sequência, dois pares e trincas. E com a Dama na mesa, seu par de Valetes deixou de ser o par mais alto. Mão boa, mas não compensa.' }
    ]
  },
  {
    title: 'Semi-blefe com projeto duplo',
    cards: 'Qs Js',
    intro: 'Você está no Button com Q♠ J♠. Big Blind: <strong>Estratégico (TAG)</strong>. Stacks de 2.000.',
    steps: [
      { board: '', prompt: 'Todos desistem até você.', options: [o('Aumentar para 50', true), o('Desistir')], explanation: 'Q-J do mesmo naipe no Button é abertura obrigatória: boa mão, ótima posição.' },
      { board: '10s 9d 2s', prompt: 'O BB paga. Pote 110. Flop 10♠ 9♦ 2♠: projeto de flush + sequência aberta (15 outs). O BB dá check.', options: [o('Apostar 2/3 do pote (75)', true), o('Check')], explanation: 'Semi-blefe: você ganha se ele desistir AGORA ou se acertar depois. Com 15 outs você tem ~54% de chance de completar até o river (a regra do 4 dá ~60%; com muitos outs ela exagera um pouco).' },
      { board: '10s 9d 2s 3c', prompt: 'Ele paga. Pote 260. Turn 3♣ (nada). Ele dá check.', options: [o('Apostar de novo (cerca de 2/3: 170)', true), o('Check e ver o river de graça')], explanation: 'Ainda são 15 outs (~33% no river) mais a chance de ele desistir. A segunda aposta tira as mãos fracas que pagaram o flop. Check também é aceitável, mas a pressão costuma render mais.' },
      { board: '10s 9d 2s 3c 4d', prompt: 'Ele paga. Pote 600. River 4♦: você errou tudo e tem só Dama alta. Ele dá check.', options: [o('Blefar 3/4 do pote (450)', true), o('Check (desistir da mão)')], explanation: 'Dama alta nunca vence no showdown. O blefe precisa funcionar 43% das vezes (450 ÷ 1.050), e o range de quem pagou duas vezes tem muitos pares fracos (9-x, 2-x, 3-x) que desistem diante da terceira aposta. Sem showdown, só o blefe ganha.' }
    ]
  },
  {
    title: 'Heads-up contra o recreativo',
    cards: 'Kd 7c',
    intro: 'Heads-up. Você é o Big Blind com K♦ 7♣. Vilão: <strong>Recreativo</strong> no Small Blind/Botão. Stacks de 2.000.',
    steps: [
      { board: '', prompt: 'O recreativo só completa o blind (limp para 20).', options: [o('Aumentar para 80', true), o('Check')], explanation: 'O recreativo dá limp com quase tudo. K-7 está à frente desse range: aumente para jogar um pote maior com vantagem e em posição.' },
      { board: 'Ks 9c 4d', prompt: 'Ele paga. Pote 160. Flop K♠ 9♣ 4♦: par de Reis. Você fala primeiro.', options: [o('Apostar 1/2 do pote (80)', true), o('Check para enganar')], explanation: 'Recreativos pagam demais: aposte por valor com o top pair. Slowplay contra quem paga tudo é perder fichas.' },
      { board: 'Ks 9c 4d 2h', prompt: 'Ele paga. Pote 320. Turn 2♥ (nada muda).', options: [o('Apostar de novo (cerca de 2/3: 210)', true), o('Check')], explanation: 'Ele continua pagando com 9-x, 4-x, K com kicker fraco e projetos. Mais uma aposta de valor.' },
      { board: 'Ks 9c 4d 2h Ac', prompt: 'Ele paga. Pote 740. River A♣. Agora o recreativo, que só pagava, <strong>aposta 740</strong> (o pote).', options: [o('Pagar'), o('Desistir', true)], explanation: 'Você precisa de 33% de equidade. Recreativos pagam com qualquer Ás e raramente blefam grande: quando a carta assustadora cai e ele muda de passivo para agressivo, quase sempre tem o Ás ou dois pares. Desistir.' }
    ]
  },
  {
    title: 'Stack curto: empurrar ou desistir',
    cards: 'Ad 8c',
    intro: 'Torneio, blinds 100/200. Você tem <strong>2.000 (10 BB)</strong> no Button. Mesa de adversários equilibrados.',
    steps: [
      { board: '', prompt: 'Todos desistem até você com A♦ 8♣.', options: [o('All-in (2.000)', true), o('Aumentar para 400'), o('Desistir')], explanation: 'Com ~10 BB, o raise pequeno deixa você comprometido sem saber onde está. All-in usa toda a fold equity: os blinds desistem muito e, quando pagam, A-8 ainda tem boa equidade.' },
      { board: '', prompt: 'Outra mão. Você está no Big Blind com 9♠ 9♣ e 10 BB. O Button, com 25 BB, vai all-in.', options: [o('Pagar', true), o('Desistir')], explanation: 'O range de all-in do Button é amplo. Par de Noves é favorito contra quase todas as mãos não-pares e empata (cara ou coroa) com A-K e A-Q. Com o seu stack em 10 BB, pague.' }
    ]
  }
];

function situationExercise() {
  const s = pick(SITUATIONS);
  return {
    kind: 'situations', title: s.title, intro: s.intro,
    cards: parseCards(s.cards),
    steps: s.steps.map(st => ({ ...st, board: parseCards(st.board) })),
    category: 'situations'
  };
}

export function generateAdvanced(kind) {
  switch (kind) {
    case 'dealer': return dealerExercise();
    case 'callworth': return callWorthExercise();
    case 'bluff': return bluffExercise();
    case 'situations': return situationExercise();
    default: return null;
  }
}

export { cardsTxt };
