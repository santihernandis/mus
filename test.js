const test = require('node:test');
const assert = require('node:assert');
const J = require('./juego.js');
const BOTS = require('./bots.js');

function azarCon(semilla) {
  return () => ((semilla = (semilla * 48271) % 2147483647) / 2147483647);
}
// carta('oros', 12) etc. El palo no importa para las reglas.
const c = (n, p = 0) => p * 10 + J.NUMEROS.indexOf(n);
const mano = (...ns) => ns.map((n, i) => c(n, i));

// Partida con cartas elegidas, mano el asiento 0 y ya cortado el mus.
function preparada(manos, opciones) {
  const E = J.nueva(opciones, azarCon(1));
  E.mano = 0; E.turno = 0; E.manos = manos;
  assert.strictEqual(J.jugar(E, 0, { t: 'cortar' }), null);
  return E;
}
const haz = (E, s, t, n) => assert.strictEqual(J.jugar(E, s, { t, n }), null, `${s} ${t}`);
const todosPasan = (E) => { while (E.fase === 'apuesta') haz(E, E.turno, 'paso'); };

test('pares, juego y orden de cada lance', () => {
  assert.strictEqual(J.pares(mano(3, 12, 5, 6), 8).tipo, 1);
  assert.strictEqual(J.pares(mano(3, 12, 5, 6), 4).tipo, 0);
  assert.strictEqual(J.pares(mano(1, 2, 1, 6), 8).tipo, 2);
  assert.strictEqual(J.pares(mano(12, 12, 12, 12), 8).tipo, 3);
  assert.strictEqual(J.suma(mano(12, 11, 10, 1), 8), 31);
  assert.ok(J.comparar('grande', mano(12, 12, 4, 4), mano(12, 11, 11, 11), 8) > 0);
  assert.ok(J.comparar('chica', mano(1, 4, 5, 12), mano(1, 5, 5, 6), 8) > 0);
  assert.ok(J.comparar('pares', mano(4, 4, 5, 5), mano(12, 12, 12, 1), 8) > 0);
  assert.ok(J.comparar('juego', mano(12, 11, 10, 1), mano(12, 11, 10, 10), 8) > 0); // 31 > 40
  assert.ok(J.comparar('juego', mano(12, 11, 10, 10), mano(12, 11, 7, 6), 8) > 0); // 40 > 33
});

test('todo en paso: cuenta grande, chica, pares y juego', () => {
  const E = preparada([mano(12, 12, 11, 10), mano(4, 5, 6, 7), mano(1, 4, 5, 6), mano(4, 6, 7, 11)]);
  todosPasan(E);
  assert.strictEqual(E.fase, 'recuento');
  // grande 1 (pareja 0), chica 1 (pareja 0), pares 1 (par de reyes), juego 2 (40 no: 40 puntos -> 2)
  assert.deepStrictEqual(E.marcador, [5, 0]);
});

test('envite no querido da lo anterior y querido se suma al final', () => {
  const E = preparada([mano(12, 12, 11, 10), mano(4, 5, 6, 7), mano(1, 4, 5, 6), mano(4, 6, 7, 11)]);
  haz(E, 0, 'envido', 2);
  assert.strictEqual(E.turno, 1);
  haz(E, 1, 'paso');
  assert.strictEqual(E.turno, 3);
  haz(E, 3, 'envido', 5);
  haz(E, 0, 'paso'); // responde primero el de la derecha del que sube
  haz(E, 2, 'paso');
  assert.deepStrictEqual(E.marcador, [0, 2]);
  assert.strictEqual(E.lance, 'chica');
  haz(E, 0, 'envido', 2);
  haz(E, 1, 'quiero');
  todosPasan(E);
  // chica querida 2 + par 1 + juego 2
  assert.deepStrictEqual(E.marcador, [5, 2]);
});

test('con pares en una sola pareja no se apuesta, y sin juego se juega al punto', () => {
  const E = preparada([mano(12, 12, 4, 5), mano(4, 5, 6, 7), mano(1, 1, 5, 6), mano(4, 6, 7, 11)]);
  haz(E, 0, 'paso'); haz(E, 1, 'paso'); haz(E, 2, 'paso'); haz(E, 3, 'paso');
  haz(E, 0, 'paso'); haz(E, 1, 'paso'); haz(E, 2, 'paso'); haz(E, 3, 'paso');
  assert.strictEqual(E.lance, 'punto');
  haz(E, 0, 'envido', 2);
  haz(E, 1, 'quiero');
  assert.strictEqual(E.fase, 'recuento');
  // grande: pareja 0; chica: pareja 0; pares: 1+1; punto: 2+1 para 0 (29 es la mejor suma)
  assert.deepStrictEqual(E.marcador, [7, 0]);
});

test('órdago querido decide el juego', () => {
  const E = preparada([mano(4, 5, 6, 7), mano(12, 12, 12, 12), mano(1, 4, 5, 6), mano(4, 6, 7, 11)]);
  haz(E, 0, 'ordago');
  assert.ok(J.jugar(E, 1, { t: 'envido', n: 2 }));
  haz(E, 1, 'quiero');
  assert.strictEqual(E.fase, 'fin');
  assert.strictEqual(E.recuento.ganaJuego, 1);
});

test('a igualdad gana la mano', () => {
  const E = preparada([mano(12, 5, 6, 7), mano(12, 5, 6, 7), mano(4, 4, 5, 6), mano(4, 4, 5, 6)]);
  assert.strictEqual(J.mejor(E, 'grande', [0, 1, 2, 3]), 0);
  E.mano = 1;
  assert.strictEqual(J.mejor(E, 'grande', [0, 1, 2, 3]), 1);
});

test('cada mano tiene su seña, y el solomillo va solo', () => {
  assert.deepStrictEqual(BOTS.senas(mano(12, 3, 12, 1), 8), ['solomillo']);
  assert.deepStrictEqual(BOTS.senas(mano(12, 12, 4, 5), 8), ['dosReyes']);
  assert.deepStrictEqual(BOTS.senas(mano(1, 2, 1, 6), 8), ['tresAses']);
  assert.deepStrictEqual(BOTS.senas(mano(4, 5, 6, 7), 8), ['ciego']);
});

test('la vista no enseña cartas ajenas', () => {
  const E = J.nueva({}, azarCon(3));
  const v = J.vista(E, 2);
  assert.strictEqual(v.manos, null);
  assert.deepStrictEqual(v.cartas, E.manos[2]);
  assert.ok(!('mazo' in v));
});

test('miles de partidas entre bots terminan sin perder cartas', () => {
  for (let semilla = 1; semilla <= 1500; semilla++) {
    const azar = azarCon(semilla);
    const E = J.nueva({ objetivo: semilla % 2 ? 40 : 30, reyes: semilla % 3 ? 8 : 4, juegos: 1 + (semilla % 3) }, azar);
    let pasos = 0;
    while (E.fase !== 'fin') {
      assert.ok(++pasos < 20000, 'no termina ' + semilla);
      const s = E.fase === 'descarte' ? E.elegidas.findIndex((x) => !x)
        : E.fase === 'recuento' ? E.listos.indexOf(false) : E.turno;
      let accion = BOTS.decidir(E, s, BOTS.senas(E.manos[(s + 2) % 4], E.reyes), azar);
      if (azar() < 0.03 && E.fase === 'apuesta') accion = { t: 'ordago' };
      const error = J.jugar(E, s, accion, azar);
      if (error && accion.t === 'ordago') continue;
      assert.strictEqual(error, null);
      const todas = [...E.mazo, ...E.descartes, ...E.manos.flat()];
      assert.strictEqual(new Set(todas).size, 40);
      assert.strictEqual(todas.length, 40);
    }
  }
});
