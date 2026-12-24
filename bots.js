// Jugadores automáticos para los sitios libres. Solo miran sus cartas y las señas de su pareja.
(function (g) {
  const J = typeof module !== 'undefined' ? require('./juego.js') : g.JUEGO;

  // La seña (o señas) que corresponde a una mano.
  function senas(mano, reyes) {
    const rangos = mano.map((c) => J.rango(c, reyes));
    const cuantos = (r) => rangos.filter((x) => x === r).length;
    const p = J.pares(mano, reyes);
    const lista = [];
    // Solomillo (31 con tres reyes y una chica) tiene su propia seña y lo dice todo.
    if (cuantos(12) === 3 && cuantos(1) === 1) return ['solomillo'];
    if (p.tipo === 3) lista.push('duples');
    else if (cuantos(12) >= 3) lista.push('tresReyes');
    else if (cuantos(12) === 2) lista.push('dosReyes');
    if (p.tipo !== 3) {
      if (cuantos(1) >= 3) lista.push('tresAses');
      else if (cuantos(1) === 2) lista.push('dosAses');
    }
    const s = J.suma(mano, reyes);
    if (s === 31) lista.push('treintaUna');
    if (!lista.length && !p.tipo && s < 30 && !cuantos(12)) lista.push('ciego');
    return lista;
  }

  // Fuerza de 0 a 1 en un lance, con la pista que haya dado la pareja.
  function fuerza(mano, lance, reyes, pistas) {
    const rangos = mano.map((c) => J.rango(c, reyes)).sort((a, b) => b - a);
    const incluye = { tresReyes: 'solomillo', treintaUna: 'solomillo' };
    const tiene = (x) => pistas.includes(x) || pistas.includes(incluye[x]);
    const soloPistas = !mano.length;
    let f = 0;
    if (lance === 'grande') {
      const nr = rangos.filter((r) => r === 12).length;
      f = [0.1, 0.35, 0.65, 0.88, 1][nr];
      if (tiene('tresReyes')) f += 0.45; else if (tiene('dosReyes')) f += 0.25;
    } else if (lance === 'chica') {
      const na = rangos.filter((r) => r === 1).length;
      f = [0.1, 0.35, 0.65, 0.88, 1][na];
      if (!soloPistas && rangos[0] <= 5) f += 0.2;
      if (tiene('tresAses')) f += 0.45; else if (tiene('dosAses')) f += 0.25;
    } else if (lance === 'pares') {
      const p = J.pares(mano, reyes);
      f = [0, 0.25, 0.65, 0.9][p.tipo] + (p.clave[0] >= 10 ? 0.15 : 0);
      if (tiene('duples')) f += 0.5; else if (tiene('tresReyes')) f += 0.35;
    } else if (lance === 'juego') {
      const s = J.suma(mano, reyes);
      f = s === 31 ? 0.95 : s === 32 ? 0.75 : s === 40 ? 0.6 : s >= 31 ? 0.35 : 0;
      if (tiene('treintaUna')) f += 0.5;
    } else {
      const s = J.suma(mano, reyes);
      f = s >= 30 ? 0.9 : s >= 28 ? 0.6 : s >= 26 ? 0.4 : 0.15;
    }
    return soloPistas ? f : Math.min(1, f);
  }

  function descarte(mano, reyes) {
    const rangos = mano.map((c) => J.rango(c, reyes));
    let fuera = rangos.map((r, i) => i).filter((i) => {
      const r = rangos[i];
      if (r === 12) return false;
      return !(r === 1 && rangos.filter((x) => x === 1).length >= 2);
    });
    if (!fuera.length) fuera = [rangos.indexOf(Math.min(...rangos))];
    return fuera;
  }

  // pistas: señas que ha visto de su pareja; vistas: las que ha cazado a los rivales.
  function decidir(E, s, pistas = [], azar = Math.random, vistas = []) {
    const mano = E.manos[s];
    if (E.fase === 'recuento') return { t: 'seguir' };
    if (E.fase === 'descarte') return { t: 'descartar', cartas: descarte(mano, E.reyes) };
    if (E.fase === 'mus') {
      const p = J.pares(mano, E.reyes);
      const buena = J.suma(mano, E.reyes) === 31 || p.tipo === 3 || (p.tipo === 2 && p.clave[0] === 12)
        || (p.tipo >= 1 && p.clave[0] === 12 && J.tieneJuego(mano, E.reyes));
      return { t: buena || E.rondasMus >= 4 ? 'cortar' : 'mus' };
    }
    const miedo = fuerza([], E.lance, E.reyes, vistas) - fuerza([], E.lance, E.reyes, []);
    const f = fuerza(mano, E.lance, E.reyes, pistas) - Math.max(0, miedo) * 0.6 + (azar() - 0.5) * 0.25;
    const a = E.apuesta;
    if (a.de === null) {
      if (f > 0.97 && azar() < 0.1) return { t: 'ordago' };
      if (f > 0.7 || azar() < 0.05) return { t: 'envido', n: 2 };
      return { t: 'paso' };
    }
    if (a.ordago) return { t: f > 0.95 ? 'quiero' : 'paso' };
    if (f > 0.92 && a.total < 8 && azar() < 0.5) return { t: 'envido', n: 2 };
    return { t: f > 0.45 + Math.min(a.total, 10) * 0.035 ? 'quiero' : 'paso' };
  }

  const BOTS = { senas, decidir };
  if (typeof module !== 'undefined') module.exports = BOTS;
  else g.BOTS = BOTS;
})(typeof window !== 'undefined' ? window : globalThis);
