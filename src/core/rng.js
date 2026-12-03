// Gerador aleatório criptográfico (CSPRNG) com amostragem por rejeição (sem viés de módulo).
// Funciona no navegador (window.crypto) e no Node 19+ (globalThis.crypto), usado pelos testes.

const cryptoApi = globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function'
  ? globalThis.crypto
  : null;

const buffer = new Uint32Array(1);

/** Inteiro uniforme em [0, maxExclusive). */
export function cryptoRandomInt(maxExclusive) {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
    throw new RangeError('maxExclusive deve ser um inteiro positivo');
  }
  if (!cryptoApi) {
    // Ambiente sem Web Crypto (muito raro). Mantém o app funcionando, mas sem garantia criptográfica.
    return Math.floor(Math.random() * maxExclusive);
  }
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  let r;
  do {
    cryptoApi.getRandomValues(buffer);
    r = buffer[0];
  } while (r >= limit);
  return r % maxExclusive;
}

/** Número em [0, 1) — para decisões dos bots (não usado para distribuir cartas). */
export function randomUnit() {
  return cryptoRandomInt(0x40000000) / 0x40000000;
}

/** Embaralhamento Fisher–Yates imparcial. Retorna uma cópia. */
export function cryptoShuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
