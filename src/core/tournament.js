// Sit & Go: estrutura de blinds, premiação e ICM (Independent Chip Model, Malmuth-Harville).

export const SNG_BUYIN = 500;
export const SNG_STACK = 1500;
export const HANDS_PER_LEVEL = 6;
export const BLIND_LEVELS = [
  [10, 20], [15, 30], [25, 50], [50, 100], [75, 150], [100, 200], [150, 300],
  [200, 400], [300, 600], [400, 800], [600, 1200], [800, 1600], [1000, 2000], [1500, 3000], [2000, 4000]
];

/** Índice do nível de blinds para o número da mão (começando em 1). */
export const levelIndex = handNo => Math.min(BLIND_LEVELS.length - 1, Math.floor((Math.max(1, handNo) - 1) / HANDS_PER_LEVEL));
/** Mãos que faltam para o próximo nível (contando a mão informada). */
export const handsToNextLevel = handNo => HANDS_PER_LEVEL - ((Math.max(1, handNo) - 1) % HANDS_PER_LEVEL);

/** Divisão da premiação conforme o número de jogadores. */
export function payoutShares(n) {
  if (n >= 6) return [0.5, 0.3, 0.2];
  if (n >= 3) return [0.65, 0.35];
  return [1];
}

/** Prêmios em fichas (o resto do arredondamento vai para o 1º lugar, para a soma bater). */
export function prizePool(n, buyIn = SNG_BUYIN) {
  const total = n * buyIn;
  const out = payoutShares(n).map(s => Math.floor(total * s));
  out[0] += total - out.reduce((a, b) => a + b, 0);
  return out;
}

/**
 * ICM: valor esperado em prêmio de cada stack.
 * Chance de terminar em 1º = stack ÷ total; as posições seguintes são calculadas recursivamente
 * removendo quem já terminou à frente.
 */
export function icmEquity(stacks, payouts) {
  const out = stacks.map(() => 0);
  const alive = stacks.map((s, i) => (s > 0 ? i : -1)).filter(i => i >= 0);
  const rec = (left, place, prob) => {
    if (place >= payouts.length || !left.length) return;
    const total = left.reduce((a, i) => a + stacks[i], 0);
    for (const i of left) {
      const p = (stacks[i] / total) * prob;
      out[i] += p * payouts[place];
      rec(left.filter(j => j !== i), place + 1, p);
    }
  };
  rec(alive, 0, 1);
  return out;
}

/**
 * Coloca os eliminados desta mão. Quem começou a mão com mais fichas fica à frente.
 * players: [{ chips, startChips }]; placed: Map(seat → lugar). Devolve [{ seat, place }].
 */
export function assignPlaces(players, placed) {
  const alive = players.filter(p => p.chips > 0).length;
  const busted = players
    .map((p, seat) => ({ p, seat }))
    .filter(({ p, seat }) => p.chips === 0 && !placed.has(seat))
    .sort((a, b) => (b.p.startChips || 0) - (a.p.startChips || 0));
  return busted.map(({ seat }, k) => {
    const place = alive + 1 + k;
    placed.set(seat, place);
    return { seat, place };
  });
}
