import test from 'node:test';
import assert from 'node:assert/strict';
import { ROSTER } from '../js/config.js';
import { frases, crearSorteo } from '../js/carrilla.js';

test('Carrilla por gamertag: tres niveles y datos dinámicos sin alterar el resumen', () => {
  const todas = new Set();
  for (const miembro of ROSTER) {
    const p = Object.freeze({ ...miembro, rounds: 99, wins: 23, kills: 130, kda: 2.39 });
    for (const nivel of ['medio','fuerte','nuclear']) {
      const lista = frases(p, nivel);
      const extra = p.gamertag === 'aaronjdmx' ? (nivel === 'nuclear' ? 2 : 1) : 0;
      assert.equal(lista.length, (nivel === 'nuclear' ? 8 : 4) + extra);
      for (const s of lista) {
        assert.doesNotMatch(s, /undefined|NaN|[{}]/);
        todas.add(s);
      }
    }
  }
  assert.equal(todas.size, 116);
  assert.match(frases({gamertag:'AaronJDMX',kda:2.39,rounds:99},'medio').join(' '), /2\.39/);
});

test('Cada ciclo reparte sin repetir y separa los niveles', () => {
  const sortear = crearSorteo();
  const lista = [1,2,3,4,5,6,7];
  let anterior;
  for (let n = 0; n < 30; n++) {
    const tanda = lista.map(() => {
      sortear('medio', ['x','y']);
      return sortear('nuclear', lista);
    });
    assert.notEqual(tanda[0], anterior);
    assert.equal(new Set(tanda).size, lista.length);
    anterior = tanda.at(-1);
  }
});
