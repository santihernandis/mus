// Reglas del mus. Sin interfaz: se prueba con `node --test`.
// Asientos 0..3 en el orden de juego (el siguiente queda a tu derecha). Parejas: 0-2 y 1-3.
(function (g) {
  const NUMEROS = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];
  const LANCES = ['grande', 'chica', 'pares', 'juego'];
  const ORDEN_JUEGO = [31, 32, 40, 37, 36, 35, 34, 33];

  const numero = (c) => NUMEROS[c % 10];
  const palo = (c) => Math.floor(c / 10);
  const equipo = (s) => s % 2;

  // Con 8 reyes los treses valen como reyes y los doses como ases.
  function rango(c, reyes) {
    const n = numero(c);
    if (reyes === 8) {
      if (n === 3) return 12;
      if (n === 2) return 1;
    }
    return n;
  }

  const puntosCarta = (c, reyes) => Math.min(rango(c, reyes), 10);
  const suma = (mano, reyes) => mano.reduce((t, c) => t + puntosCarta(c, reyes), 0);

  // {tipo: 0 nada, 1 par, 2 medias, 3 duples; clave: rangos para desempatar}
  function pares(mano, reyes) {
    const cuenta = {};
    for (const c of mano) cuenta[rango(c, reyes)] = (cuenta[rango(c, reyes)] || 0) + 1;
    const grupos = Object.entries(cuenta).map(([r, n]) => [Number(r), n]).filter(([, n]) => n > 1)
      .sort((a, b) => b[0] - a[0]);
    if (!grupos.length) return { tipo: 0, clave: [] };
    if (grupos.length === 2) return { tipo: 3, clave: [grupos[0][0], grupos[1][0]] };
    const [r, n] = grupos[0];
    if (n === 4) return { tipo: 3, clave: [r, r] };
    return { tipo: n === 3 ? 2 : 1, clave: [r] };
  }

  const tienePares = (mano, reyes) => pares(mano, reyes).tipo > 0;
  const tieneJuego = (mano, reyes) => suma(mano, reyes) >= 31;
  const valorPares = (mano, reyes) => pares(mano, reyes).tipo; // 1, 2 o 3 piedras
  const valorJuego = (mano, reyes) => (tieneJuego(mano, reyes) ? (suma(mano, reyes) === 31 ? 3 : 2) : 0);

  function lexico(a, b) {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
    return 0;
  }

  // Positivo si la mano a gana a la b en ese lance.
  function comparar(lance, a, b, reyes) {
    const orden = (m) => m.map((c) => rango(c, reyes)).sort((x, y) => y - x);
    if (lance === 'grande') return lexico(orden(a), orden(b));
    if (lance === 'chica') return lexico(orden(b).reverse(), orden(a).reverse());
    if (lance === 'pares') {
      const x = pares(a, reyes), y = pares(b, reyes);
      return x.tipo - y.tipo || lexico(x.clave, y.clave);
    }
    if (lance === 'juego') return ORDEN_JUEGO.indexOf(suma(b, reyes)) - ORDEN_JUEGO.indexOf(suma(a, reyes));
    return suma(a, reyes) - suma(b, reyes); // punto
  }

  const desde = (s) => [0, 1, 2, 3].map((i) => (s + i) % 4);

  // A igualdad gana quien esté antes empezando por la mano.
  function mejor(E, lance, asientos) {
    let gana = null;
    for (const s of desde(E.mano)) {
      if (!asientos.includes(s)) continue;
      if (gana === null || comparar(lance, E.manos[s], E.manos[gana], E.reyes) > 0) gana = s;
    }
    return gana;
  }

  function barajar(a, azar) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(azar() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function decir(E, s, texto) {
    E.dichos.push({ n: ++E.nDicho, s, texto });
    if (E.dichos.length > 14) E.dichos.shift();
  }

  function nueva(opciones = {}, azar = Math.random) {
    const E = {
      objetivo: opciones.objetivo === 30 ? 30 : 40,
      reyes: opciones.reyes === 4 ? 4 : 8,
      juegosParaGanar: [1, 2, 3].includes(opciones.juegos) ? opciones.juegos : 1,
      v: 0, k: 0, nMano: 0, nDicho: 0, dichos: [],
      mano: Math.floor(azar() * 4),
      marcador: [0, 0], juegos: [0, 0],
    };
    repartir(E, azar);
    return E;
  }

  function repartir(E, azar) {
    E.nMano++;
    E.mazo = barajar([...Array(40).keys()], azar);
    E.descartes = [];
    E.manos = [[], [], [], []];
    for (let i = 0; i < 4; i++) for (const s of desde(E.mano)) E.manos[s].push(E.mazo.pop());
    E.fase = 'mus';
    E.turno = E.mano;
    E.rondasMus = 0;
    E.lance = null;
    E.apuesta = null;
    E.resultados = [];
    E.recuento = null;
    E.dichos = [];
    E.enElActo = [];
    E.elegidas = [null, null, null, null];
    E.cambiadas = [0, 0, 0, 0];
    E.listos = [false, false, false, false];
    E.k++;
  }

  function robar(E, azar) {
    if (!E.mazo.length) {
      E.mazo = barajar(E.descartes, azar);
      E.descartes = [];
    }
    return E.mazo.pop();
  }

  function cambiarCartas(E, azar) {
    // Primero salen todos los descartes a la pila; si el mazo se acaba, se barajan.
    const huecos = desde(E.mano).map((s) => {
      const fuera = E.elegidas[s].map((i) => E.manos[s][i]);
      E.cambiadas[s] = fuera.length;
      E.manos[s] = E.manos[s].filter((c) => !fuera.includes(c));
      return [s, fuera];
    });
    for (const [s, fuera] of huecos) {
      while (E.manos[s].length < 4) E.manos[s].push(robar(E, azar));
      E.descartes.push(...fuera);
    }
    E.elegidas = [null, null, null, null];
    E.rondasMus++;
    E.fase = 'mus';
    E.turno = E.mano;
    E.k++;
  }

  const puedenHablar = (E, lance) => desde(E.mano).filter((s) => {
    if (lance === 'pares') return tienePares(E.manos[s], E.reyes);
    if (lance === 'juego') return tieneJuego(E.manos[s], E.reyes);
    return true;
  });

  function empezarLance(E, i) {
    E.k++;
    E.apuesta = null;
    if (i >= LANCES.length) return contar(E);
    let lance = LANCES[i];
    E.lance = lance;
    E.fase = 'apuesta';
    let pueden = puedenHablar(E, lance);
    if (lance === 'pares' || lance === 'juego') {
      for (const s of desde(E.mano)) {
        const si = pueden.includes(s);
        decir(E, s, `${lance === 'pares' ? 'Pares' : 'Juego'} ${si ? 'sí' : 'no'}`);
      }
      if (lance === 'juego' && !pueden.length) {
        E.lance = lance = 'punto';
        pueden = desde(E.mano);
      } else {
        const equipos = new Set(pueden.map(equipo));
        if (equipos.size < 2) {
          E.resultados.push({ lance, estado: equipos.size ? 'solo' : 'nadie', pueden });
          return empezarLance(E, i + 1);
        }
      }
    }
    E.apuesta = { i, total: 0, previo: 0, de: null, ordago: false, pueden, pendientes: [...pueden] };
    E.turno = pueden[0];
  }

  function cerrarLance(E, estado) {
    const a = E.apuesta;
    E.resultados.push({
      lance: E.lance, estado, pueden: a.pueden,
      total: estado === 'noquerido' ? a.previo : a.total,
      equipo: a.de === null ? null : equipo(a.de),
    });
    empezarLance(E, a.i + 1);
  }

  // Suma piedras; devuelve true si con eso se acaba el juego.
  function apuntar(E, eq, piedras) {
    E.marcador[eq] = Math.min(E.objetivo, E.marcador[eq] + piedras);
    return E.marcador[eq] >= E.objetivo;
  }

  function ganarJuego(E, eq, lineas) {
    E.juegos[eq]++;
    E.marcador[eq] = E.objetivo;
    const fin = E.juegos[eq] >= E.juegosParaGanar;
    E.recuento = { lineas, ganaJuego: eq };
    E.fase = fin ? 'fin' : 'recuento';
    E.lance = null;
    E.apuesta = null;
    E.listos = [false, false, false, false];
    E.k++;
  }

  const NOMBRE_LANCE = { grande: 'Grande', chica: 'Chica', pares: 'Pares', juego: 'Juego', punto: 'Punto' };

  function contar(E) {
    const lineas = [...(E.enElActo || [])];
    E.enElActo = [];
    for (const r of E.resultados) {
      if (r.estado === 'nadie') continue;
      const esValor = r.lance === 'pares' || r.lance === 'juego';
      if (r.estado === 'noquerido' && !esValor && r.lance !== 'punto') continue;
      const eq = r.estado === 'noquerido' ? r.equipo : equipo(mejor(E, r.lance, r.pueden));
      let piedras = 0;
      if (r.estado === 'querido') piedras = r.total;
      if (r.estado === 'paso' && !esValor && r.lance !== 'punto') piedras = 1;
      if (r.lance === 'punto') piedras += 1;
      if (esValor) {
        const valor = r.lance === 'pares' ? valorPares : valorJuego;
        for (const s of [eq, eq + 2]) piedras += valor(E.manos[s], E.reyes);
      }
      lineas.push({ lance: NOMBRE_LANCE[r.lance], equipo: eq, piedras });
      if (apuntar(E, eq, piedras)) return ganarJuego(E, eq, lineas);
    }
    E.recuento = { lineas, ganaJuego: null };
    E.fase = 'recuento';
    E.lance = null;
    E.listos = [false, false, false, false];
    E.k++;
  }

  function jugarApuesta(E, s, accion) {
    const a = E.apuesta;
    if (s !== E.turno) return 'No es tu turno';
    const rivales = () => desde((s + 1) % 4).filter((x) => equipo(x) !== equipo(s) && a.pueden.includes(x));
    if (accion.t === 'envido' || accion.t === 'ordago') {
      if (a.ordago) return 'Al órdago solo se responde quiero o no quiero';
      const n = accion.t === 'ordago' ? 0 : Number(accion.n);
      if (accion.t === 'envido' && !(Number.isInteger(n) && n >= 2 && n <= E.objetivo)) return 'Envite no válido';
      const subida = a.de !== null;
      a.previo = a.total || 1;
      a.de = s;
      if (accion.t === 'ordago') {
        a.ordago = true;
        a.total = E.objetivo;
        decir(E, s, '¡Órdago!');
      } else {
        a.total += n;
        decir(E, s, subida ? `¡${n} más!` : n === 2 ? '¡Envido!' : `¡Envido ${n}!`);
      }
      a.pendientes = rivales();
      E.turno = a.pendientes[0];
      E.k++;
      return null;
    }
    if (accion.t === 'quiero') {
      if (a.de === null) return 'No hay nada que querer';
      decir(E, s, '¡Quiero!');
      if (a.ordago) {
        const eq = equipo(mejor(E, E.lance, a.pueden));
        const lineas = [...(E.enElActo || []), { lance: `Órdago a ${NOMBRE_LANCE[E.lance].toLowerCase()}`, equipo: eq, piedras: null }];
        E.enElActo = [];
        ganarJuego(E, eq, lineas);
        return null;
      }
      cerrarLance(E, 'querido');
      return null;
    }
    if (accion.t === 'paso') {
      decir(E, s, a.de === null ? 'Paso' : 'No quiero');
      a.pendientes.shift();
      if (a.pendientes.length) {
        E.turno = a.pendientes[0];
        E.k++;
      } else if (a.de === null) {
        cerrarLance(E, 'paso');
      } else {
        const eq = equipo(a.de);
        const linea = { lance: `${NOMBRE_LANCE[E.lance]} (no querido)`, equipo: eq, piedras: a.previo };
        (E.enElActo ||= []).push(linea);
        if (apuntar(E, eq, a.previo)) {
          const lineas = E.enElActo;
          E.enElActo = [];
          ganarJuego(E, eq, lineas);
        } else cerrarLance(E, 'noquerido');
      }
      return null;
    }
    return 'Jugada no válida';
  }

  // Aplica una jugada del asiento s. Devuelve un texto de error o null.
  function jugar(E, s, accion, azar = Math.random) {
    if (!accion || typeof accion !== 'object') return 'Jugada no válida';
    let error = null;
    if (E.fase === 'mus') {
      if (s !== E.turno) return 'No es tu turno';
      if (accion.t === 'mus') {
        decir(E, s, 'Mus');
        const sig = (s + 1) % 4;
        if (sig === E.mano) { E.fase = 'descarte'; E.turno = null; } else E.turno = sig;
        E.k++;
      } else if (accion.t === 'cortar') {
        decir(E, s, '¡No hay mus!');
        empezarLance(E, 0);
      } else error = 'Jugada no válida';
    } else if (E.fase === 'descarte') {
      const c = accion.cartas;
      if (accion.t !== 'descartar' || !Array.isArray(c)) return 'Jugada no válida';
      if (E.elegidas[s]) return 'Ya te has descartado';
      if (c.length < 1 || c.length > 4 || new Set(c).size !== c.length || !c.every((i) => [0, 1, 2, 3].includes(i))) {
        return 'Elige de una a cuatro cartas';
      }
      E.elegidas[s] = [...c];
      decir(E, s, c.length === 1 ? 'Dame una' : `Dame ${['', '', 'dos', 'tres', 'cuatro'][c.length]}`);
      if (E.elegidas.every(Boolean)) cambiarCartas(E, azar);
    } else if (E.fase === 'apuesta') {
      error = jugarApuesta(E, s, accion);
    } else if (E.fase === 'recuento') {
      if (accion.t !== 'seguir') return 'Jugada no válida';
      E.listos[s] = true;
      if (E.listos.every(Boolean)) {
        if (E.recuento.ganaJuego !== null) E.marcador = [0, 0];
        E.mano = (E.mano + 1) % 4;
        repartir(E, azar);
      }
    } else error = 'La partida ha terminado';
    if (!error) E.v++;
    return error;
  }

  // Lo que puede saber quien se sienta en el asiento s.
  function vista(E, s) {
    const abiertas = E.fase === 'recuento' || E.fase === 'fin';
    const a = E.apuesta;
    return {
      v: E.v, k: E.k, nMano: E.nMano, yo: s, fase: E.fase, turno: E.turno, mano: E.mano,
      lance: E.lance, objetivo: E.objetivo, reyes: E.reyes, juegosParaGanar: E.juegosParaGanar,
      marcador: E.marcador, juegos: E.juegos, rondasMus: E.rondasMus,
      cartas: E.manos[s],
      manos: abiertas ? E.manos : null,
      apuesta: a && { total: a.total, previo: a.previo, de: a.de, ordago: a.ordago },
      descartado: E.elegidas.map(Boolean),
      cambiadas: E.cambiadas,
      recuento: E.recuento,
      listos: E.listos,
      dichos: E.dichos,
    };
  }

  const JUEGO = {
    NUMEROS, numero, palo, rango, equipo, suma, pares, tienePares, tieneJuego,
    comparar, mejor, nueva, jugar, vista, repartir,
  };
  if (typeof module !== 'undefined') module.exports = JUEGO;
  else g.JUEGO = JUEGO;
})(typeof window !== 'undefined' ? window : globalThis);
