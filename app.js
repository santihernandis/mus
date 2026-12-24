// Interfaz del mus: portada, sala y partida.
(function () {
  const $app = document.getElementById('app');
  const NOMBRES_BOT = ['Patxi', 'Maite', 'Iñaki', 'Begoña'];
  const GESTOS = [
    // clave, icono, rótulo, qué significa
    ['dosReyes', '🫦', 'Labio', 'Dos reyes (morderse el labio)'],
    ['tresReyes', '😏', 'Torcer', 'Tres reyes (torcer la boca)'],
    ['dosAses', '😛', 'Lengua', 'Dos ases (sacar la lengua)'],
    ['tresAses', '😜', 'De lado', 'Tres ases (lengua a un lado)'],
    ['duples', '🤨', 'Cejas', 'Duples (levantar las cejas)'],
    ['treintaUna', '😉', 'Guiño', 'Treinta y una (guiñar el ojo)'],
    ['treinta', '🤷', 'Hombros', 'Treinta al punto (encoger los hombros)'],
    ['ciego', '😌', 'Ciego', 'No llevo nada (cerrar los ojos)'],
    ['guinoI', '😜', 'Guiño izq.', 'Para despistar'],
    ['sonrisa', '😄', 'Sonrisa', 'Sonreír'],
    ['enfado', '😠', 'Enfado', 'Poner mala cara'],
    ['mofletes', '😗', 'Mofletes', 'Hacer una mueca'],
    ['si', '🙂‍↕️', 'Sí', 'Asentir'],
    ['no', '🙂‍↔️', 'No', 'Negar con la cabeza'],
  ];
  const DE_CARA = new Set(GESTOS.map((g) => g[0]));

  const guardado = {
    leer: (k) => { try { return JSON.parse(localStorage.getItem('mus.' + k)); } catch { return null; } },
    poner: (k, v) => { try { localStorage.setItem('mus.' + k, JSON.stringify(v)); } catch {} },
    quitar: (k) => { try { localStorage.removeItem('mus.' + k); } catch {} },
  };
  const hex = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
  let miId = guardado.leer('id');
  if (!miId) guardado.poner('id', miId = hex());

  let con = null;       // conexión
  let sala = null;      // {codigo, anfitrion, asientos, opciones, estado} (completa solo en el anfitrión)
  let info = null;      // último mensaje de estado: {asientos, yo, vista, opciones}
  let mesa = null;      // escena 3D
  let latido = null;
  let sonido = guardado.leer('sonido') !== false;
  let marcadas = new Set();
  let enviando = false;
  let subiendo = false; // eligiendo cuánto envidar
  let seguroOrdago = 0;

  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const $ = (s) => $app.querySelector(s);

  function avisar(texto) {
    const a = document.getElementById('aviso');
    a.textContent = texto;
    a.classList.add('ver');
    clearTimeout(a.t);
    a.t = setTimeout(() => a.classList.remove('ver'), 2800);
  }
  const estadoRed = (si) => document.body.classList.toggle('sin-red', !si);

  // Pantalla completa, para quitar la barra del navegador. En iPhone no existe.
  const raizDoc = document.documentElement;
  const pedirCompleta = raizDoc.requestFullscreen || raizDoc.webkitRequestFullscreen;
  const completaPuesta = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  const yaSinBarra = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches && !completaPuesta();
  async function pantallaCompleta() {
    if (!pedirCompleta) return avisar('Este navegador no deja. En iPhone: Compartir → «Añadir a pantalla de inicio» y abre el juego desde el icono.');
    try {
      if (completaPuesta()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else await pedirCompleta.call(raizDoc, { navigationUI: 'hide' });
    } catch { avisar('El navegador no ha dejado poner pantalla completa'); }
  }

  // ====================== Anfitrión ======================
  const vistos = {};
  let pistas = [new Set(), new Set(), new Set(), new Set()];
  let relojBot = null;
  let firmaSenas = '';
  let relojesSenas = [];
  // Lo que ha visto cada bot: nada entra por arte de magia, tiene que estar mirando.
  let vistas = [new Set(), new Set(), new Set(), new Set()];
  const miradas = [0, 0, 0, 0];   // giro de cabeza de cada asiento (0 = hacia su pareja)
  const abarca = [0.42, 0.42, 0.42, 0.42]; // media anchura de lo que ve cada cual (los bots, una cara)
  let ocupados = [false, false, false, false]; // bots haciendo una seña

  const conectado = (id) => id === miId || Date.now() - (vistos[id] || 0) < 15000;
  const esBot = (a) => !a || a.bot || a.sustituido;

  function asientosPublicos() {
    return sala.asientos.map((a) => a && {
      nombre: a.nombre, bot: !!a.bot, sustituido: !!a.sustituido, aqui: a.bot || conectado(a.id),
    });
  }
  function mensajePara(id) {
    const yo = sala.asientos.findIndex((a) => a && a.id === id);
    return {
      t: 'estado', yo, opciones: sala.opciones, asientos: asientosPublicos(),
      vista: sala.estado && yo >= 0 ? JUEGO.vista(sala.estado, yo) : null,
      enJuego: !!sala.estado,
    };
  }
  const humanos = () => sala.asientos.filter((a) => a && !a.bot).map((a) => a.id);

  function difundir() {
    guardado.poner('sala', sala);
    for (const id of humanos()) if (id !== miId) con.a(id, mensajePara(id));
    recibirEstado(mensajePara(miId));
    moverBots();
  }

  function nombreUnico(n) {
    const base = String(n || '').trim().slice(0, 12) || 'Jugador';
    const usados = sala.asientos.filter(Boolean).map((a) => a.nombre);
    let nombre = base;
    for (let k = 2; usados.includes(nombre); k++) nombre = `${base} ${k}`;
    return nombre;
  }

  // Orden en que se van llenando los sitios: primero parejas enfrentadas.
  const huecoLibre = () => [0, 2, 1, 3].find((i) => !sala.asientos[i]);

  function alAnfitrion(m) {
    if (!sala || typeof m.id !== 'string' || !/^[0-9a-f]{16}$/.test(m.id) || m.id === miId) return;
    const i = sala.asientos.findIndex((a) => a && a.id === m.id);
    const volvia = i >= 0 && !conectado(m.id);
    vistos[m.id] = Date.now();
    if (m.t === 'hola') {
      if (i < 0) {
        // Primero un hueco; si no queda (o ya se está jugando), el sitio de un bot.
        const libre = sala.estado ? undefined : huecoLibre();
        const sitio = libre ?? sala.asientos.findIndex((a) => a?.bot);
        if (sitio < 0) return con.a(m.id, { t: 'no', motivo: 'La mesa está completa' });
        sala.asientos[sitio] = null;
        sala.asientos[sitio] = { id: m.id, nombre: nombreUnico(m.nombre) };
        difundir();
      } else if (sala.asientos[i].sustituido || volvia) {
        sala.asientos[i].sustituido = false;
        difundir();
      } else con.a(m.id, mensajePara(m.id));
    } else if (i < 0) {
      return;
    } else if (m.t === 'latido') {
      if (volvia) difundir();
      else if (sala.estado && m.v !== sala.estado.v) con.a(m.id, mensajePara(m.id));
    } else if (m.t === 'sitio' && !sala.estado) {
      cambiarSitio(i, m.s);
    } else if (m.t === 'jugada' && sala.estado) {
      aplicar(i, m.k, m.accion, m.id);
    } else if (m.t === 'adios') {
      // Si se levanta a mitad de partida, sigue un bot en su sitio.
      if (sala.estado) sala.asientos[i].sustituido = true;
      else sala.asientos[i] = null;
      difundir();
    }
  }

  function cambiarSitio(de, a) {
    // Se puede ir a un hueco o cambiar el sitio con un bot, para elegir pareja.
    if (![0, 1, 2, 3].includes(a) || (sala.asientos[a] && !sala.asientos[a].bot)) return;
    [sala.asientos[a], sala.asientos[de]] = [sala.asientos[de], sala.asientos[a]];
    difundir();
  }

  function ponerBot(i) {
    if (sala.asientos[i]) return;
    const usados = sala.asientos.filter(Boolean).map((a) => a.nombre);
    const nombre = NOMBRES_BOT.find((n) => !usados.includes(n)) || `Bot ${i + 1}`;
    sala.asientos[i] = { bot: true, nombre };
  }

  function aplicar(s, k, accion, id) {
    const E = sala.estado;
    let error = null;
    if (k !== E.k) error = 'La partida ha avanzado, prueba otra vez';
    else error = JUEGO.jugar(E, s, accion);
    if (!error) return difundir();
    if (id === miId) { avisar(error); enviando = false; recibirEstado(mensajePara(miId)); }
    else { con.a(id, { t: 'error', texto: error }); con.a(id, mensajePara(id)); }
  }

  // Los sitios automáticos juegan y hacen señas desde el móvil del anfitrión.
  function moverBots() {
    clearTimeout(relojBot);
    const E = sala?.estado;
    if (!E || E.fase === 'fin') return;
    senasDeBots();
    let s = null;
    if (E.fase === 'mus' || E.fase === 'apuesta') s = E.turno;
    else if (E.fase === 'descarte') s = [0, 1, 2, 3].find((i) => !E.elegidas[i] && esBot(sala.asientos[i])) ?? null;
    else if (E.fase === 'recuento') s = [0, 1, 2, 3].find((i) => !E.listos[i] && esBot(sala.asientos[i])) ?? null;
    if (s === null || !esBot(sala.asientos[s])) return;
    const espera = E.fase === 'recuento' ? 100 : E.fase === 'mus' && s === E.mano ? 3800 : 1200 + Math.random() * 900;
    relojBot = setTimeout(() => {
      if (sala?.estado !== E) return;
      const error = JUEGO.jugar(E, s, BOTS.decidir(E, s, [...pistas[s]], Math.random, [...vistas[s]]));
      if (!error) difundir();
    }, espera);
  }

  // ¿Está el asiento «quien» mirando a la cara de «a»? Los rivales quedan a un radián a cada lado.
  function mira(quien, a) {
    const donde = [0, -1, 0, 1][(a - quien + 4) % 4];
    return Math.abs(miradas[quien] - donde) < abarca[quien] - 0.05;
  }

  function anotarMirada(s, [yaw, , medio]) {
    if (Number.isFinite(yaw)) miradas[s] = yaw;
    if (Number.isFinite(medio)) abarca[s] = Math.max(0.3, Math.min(0.8, medio));
  }

  // Alguien hace una seña: la cazan los bots que en ese momento le estén mirando.
  function cazar(s, x) {
    for (let b = 0; b < 4; b++) {
      if (b === s || !esBot(sala.asientos[b]) || !mira(b, s)) continue;
      (b % 2 === s % 2 ? pistas : vistas)[b].add(x);
    }
  }

  function senasDeBots() {
    const E = sala.estado;
    const firma = `${E.nMano}.${E.rondasMus}`;
    if ((E.fase !== 'mus' && E.fase !== 'apuesta') || firma === firmaSenas) return;
    firmaSenas = firma;
    relojesSenas.forEach(clearTimeout);
    relojesSenas = [];
    pistas.forEach((p) => p.clear());
    vistas.forEach((p) => p.clear());
    ocupados = [false, false, false, false];
    const luego = (ms, f) => relojesSenas.push(setTimeout(f, ms));
    for (let s = 0; s < 4; s++) {
      if (!esBot(sala.asientos[s])) continue;
      const pendientes = BOTS.senas(E.manos[s], E.reyes);
      const pareja = (s + 2) % 4;
      const empieza = Date.now();
      // Espera a que su pareja le mire y los rivales no; si se le acaba la paciencia, se arriesga.
      const intentar = () => {
        if (!pendientes.length) return;
        const tarda = Date.now() - empieza;
        const libre = !mira((s + 1) % 4, s) && !mira((s + 3) % 4, s);
        if (!mira(pareja, s) || (!libre && tarda < 12000)) {
          if (tarda < 40000) luego(350, intentar);
          return;
        }
        const x = pendientes.shift();
        ocupados[s] = true;
        publicarCara({ s, g: [0, -0.15], x });
        luego(1200, () => { ocupados[s] = false; publicarCara({ s, x: null }); });
        luego(2000, intentar);
      };
      luego(900 + Math.random() * 1500, intentar);
    }
  }

  // Los bots también vigilan: casi siempre a su pareja y a ratos a un rival.
  setInterval(() => {
    if (!sala?.anfitrion || !sala.estado || sala.estado.fase === 'fin') return;
    for (let s = 0; s < 4; s++) {
      if (!esBot(sala.asientos[s]) || ocupados[s] || Math.random() > 0.45) continue;
      const az = Math.random();
      const yaw = az < 0.56 ? 0 : az < 0.78 ? 1 : -1;
      if (yaw !== miradas[s]) publicarCara({ s, g: [yaw, -0.15] });
    }
  }, 1400);

  function publicarCara(m) {
    if (m.g) miradas[m.s] = m.g[0];
    con?.cara(m);
    alCara(m);
  }

  async function abrirSala(anterior, nombre) {
    pintarEspera('Conectando…');
    try {
      con = await RED.anfitrion(anterior?.codigo, alAnfitrion, alCara, estadoRed);
    } catch {
      avisar('No se ha podido conectar. Revisa tu internet.');
      return pintarInicio();
    }
    sala = anterior || {
      codigo: con.codigo, anfitrion: true, estado: null,
      asientos: [{ id: miId, nombre: String(nombre || '').trim().slice(0, 12) || 'Jugador' }, null, null, null],
      opciones: guardado.leer('opciones') || { objetivo: 40, reyes: 8, juegos: 1 },
    };
    con.alVolver = difundir;
    iniciarCharla();
    clearInterval(latido);
    let antes = '';
    latido = setInterval(() => {
      const ahora = JSON.stringify(asientosPublicos());
      if (ahora !== antes) { antes = ahora; difundir(); }
    }, 4000);
    difundir();
  }

  function empezar() {
    for (let i = 0; i < 4; i++) ponerBot(i);
    // Los sitios que quedan para bots ven solo una cara.
    sala.asientos.forEach((a, i) => { if (a.bot) abarca[i] = 0.42; });
    sala.estado = JUEGO.nueva(sala.opciones);
    firmaSenas = '';
    difundir();
  }

  // ====================== Invitado ======================
  async function entrar(codigo, nombre) {
    pintarEspera('Buscando la sala ' + codigo + '…');
    try {
      con = await RED.invitado(codigo, miId, alInvitado, alCara, estadoRed);
    } catch {
      avisar('No encuentro esa sala. Revisa el código.');
      return pintarInicio();
    }
    sala = { codigo, anfitrion: false };
    guardado.poner('sala', { codigo, anfitrion: false, nombre });
    const hola = () => con.enviar({ t: 'hola', nombre });
    con.alVolver = hola;
    iniciarCharla();
    hola();
    let intentos = 0;
    clearInterval(latido);
    latido = setInterval(() => {
      if (!info) {
        hola();
        if (++intentos === 2) pintarEspera(`La sala ${codigo} no contesta. Comprueba el código y que el anfitrión tenga el juego abierto en pantalla.`);
      } else con.enviar({ t: 'latido', v: info.vista ? info.vista.v : 0 });
    }, 4000);
  }

  function alInvitado(m) {
    if (m.t === 'estado') recibirEstado(m);
    else if (m.t === 'error') { enviando = false; avisar(m.texto); pintarControles(); }
    else if (m.t === 'no') { avisar(m.motivo); salir(false); }
  }

  function salir(avisando = true) {
    if (avisando && con && sala) {
      if (!sala.anfitrion) con.enviar({ t: 'adios' });
      else for (const id of humanos()) if (id !== miId) con.a(id, { t: 'no', motivo: 'Se ha cerrado la mesa' });
    }
    CHARLA.cerrar(); // antes de soltar la conexión, para despedirse
    clearInterval(latido);
    clearTimeout(relojBot);
    relojesSenas.forEach(clearTimeout);
    guardado.quitar('sala');
    setTimeout((c) => c?.cerrar(), 300, con);
    con = sala = info = null;
    mesa?.destruir();
    mesa = null;
    document.querySelectorAll('.capa').forEach((c) => c.remove());
    history.replaceState(null, '', location.pathname + location.search);
    pintarInicio();
  }

  // ====================== Portada y sala ======================
  const enlace = () => location.origin + location.pathname + location.search + '#' + sala.codigo;

  function pintarInicio() {
    const codigo = location.hash.slice(1).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
    $app.innerHTML = `<div class="portada">
      <div class="loco">🃏</div>
      <h1>Mus con señas</h1>
      <p>En primera persona: tus cartas en la mano y los otros tres sentados a tu mesa. Sin registro.</p>
      <input id="nombre" maxlength="12" placeholder="Tu nombre (opcional)" value="${esc(guardado.leer('nombre') || '')}">
      <button id="crear" ${codigo ? 'class="suave"' : ''}>👥 Jugar con amigos</button>
      <button id="solo" class="suave">🤖 Jugar contra bots</button>
      <input id="codigo" maxlength="5" placeholder="Código de la mesa" value="${esc(codigo)}" autocapitalize="characters" autocomplete="off">
      <button id="unirse" ${codigo ? '' : 'class="suave"'}>Sentarme en esa mesa</button>
      <button id="chuleta" class="suave">Las señas y cómo se juega</button>
      ${yaSinBarra() ? '' : '<button id="completa" class="suave">⛶ Pantalla completa</button>'}
    </div>`;
    $('#completa')?.addEventListener('click', pantallaCompleta);
    const nombre = () => { const n = $('#nombre').value.trim(); guardado.poner('nombre', n); return n; };
    $('#crear').onclick = () => { history.replaceState(null, '', location.pathname + location.search); abrirSala(null, nombre()); };
    $('#solo').onclick = async () => {
      history.replaceState(null, '', location.pathname + location.search);
      await abrirSala(null, nombre());
      if (sala && !sala.estado) empezar();
    };
    $('#unirse').onclick = () => {
      const c = $('#codigo').value.trim().toUpperCase();
      if (c.length !== 5) return avisar('El código tiene 5 letras');
      entrar(c, nombre());
    };
    $('#chuleta').onclick = chuleta;
  }

  function pintarEspera(texto) {
    $app.innerHTML = `<div class="portada"><div class="loco">⏳</div><p>${esc(texto)}</p><button class="suave" id="volver">Volver</button></div>`;
    $('#volver').onclick = () => salir();
  }

  function pintarSala() {
    mesa?.destruir();
    mesa = null;
    const { asientos, yo, opciones } = info;
    const qr = qrcode(0, 'M');
    qr.addData(enlace());
    qr.make();
    const sitio = (i) => {
      const a = asientos[i];
      const clase = !a || a.bot ? 'suave' : i === yo ? 'yo' : 'ocupado';
      const texto = !a ? 'Sentarme aquí' : (a.bot ? '🤖 ' : '') + esc(a.nombre) + (a.aqui ? '' : ' 💤');
      const extra = !sala.anfitrion ? ''
        : !a ? `<button class="extra suave" data-mas="${i}" aria-label="Añadir un bot" title="Añadir un bot">+🤖</button>`
          : a.bot ? `<button class="extra suave" data-menos="${i}" aria-label="Quitar el bot" title="Quitar el bot">✕</button>` : '';
      return `<div class="sitio"><button data-s="${i}" class="${clase}">${texto}</button>${extra}</div>`;
    };
    const libres = asientos.filter((a) => !a).length;
    const opcion = (id, titulo, valores) => `<label>${titulo}<select id="${id}" ${sala.anfitrion ? '' : 'disabled'}>
      ${valores.map(([v, t]) => `<option value="${v}" ${opciones[id] === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
    $app.innerHTML = `<div class="portada">
      <p>Código de la mesa</p><h1 class="codigo">${esc(sala.codigo)}</h1>
      <div class="qr">${qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true })}</div>
      <button id="compartir" class="suave">Compartir enlace</button>
      <div class="sitios">
        <div><h3>Pareja A</h3>${sitio(0)}${sitio(2)}</div>
        <div><h3>Pareja B</h3>${sitio(1)}${sitio(3)}</div>
      </div>
      <div class="opciones">
        ${opcion('objetivo', 'Juego a', [[40, '40 piedras'], [30, '30 piedras']])}
        ${opcion('reyes', 'Reyes', [[8, '8 reyes'], [4, '4 reyes']])}
        ${opcion('juegos', 'Gana quien haga', [[1, '1 juego'], [2, '2 juegos'], [3, '3 juegos']])}
      </div>
      ${sala.anfitrion
        ? `${libres ? '<button id="rellenar" class="suave">🤖 Rellenar los huecos con bots</button>' : ''}
           <button id="empezar" ${libres ? 'disabled' : ''}>${libres ? `${libres === 1 ? 'Falta 1' : `Faltan ${libres}`} para empezar` : 'Empezar'}</button>`
        : '<p>Esperando a que empiece quien ha creado la mesa…</p>'}
      <div class="fila"><button class="suave" data-charla="chat"></button><button class="suave" data-charla="voz"></button></div>
      <div class="fila"><button id="chuleta" class="suave">Las señas</button><button id="salir" class="suave">Salir</button></div>
    </div>`;
    for (const b of $app.querySelectorAll('[data-s]')) {
      b.onclick = () => {
        const s = Number(b.dataset.s);
        if (sala.anfitrion) cambiarSitio(yo, s);
        else con.enviar({ t: 'sitio', s });
      };
    }
    for (const b of $app.querySelectorAll('[data-mas]')) {
      b.onclick = () => { ponerBot(Number(b.dataset.mas)); difundir(); };
    }
    for (const b of $app.querySelectorAll('[data-menos]')) {
      b.onclick = () => { sala.asientos[Number(b.dataset.menos)] = null; difundir(); };
    }
    $('#rellenar')?.addEventListener('click', () => { for (let i = 0; i < 4; i++) ponerBot(i); difundir(); });
    for (const sel of $app.querySelectorAll('select')) {
      sel.onchange = () => {
        sala.opciones[sel.id] = Number(sel.value);
        guardado.poner('opciones', sala.opciones);
        difundir();
      };
    }
    $('#compartir').onclick = async () => {
      try {
        if (navigator.share) await navigator.share({ title: 'Mus con señas', text: `Mesa ${sala.codigo}`, url: enlace() });
        else { await navigator.clipboard.writeText(enlace()); avisar('Enlace copiado'); }
      } catch {}
    };
    if (sala.anfitrion) $('#empezar').onclick = empezar;
    $('#chuleta').onclick = chuleta;
    $('#salir').onclick = () => salir();
    CHARLA.pintar();
  }

  function ventana(html) {
    const capa = document.createElement('div');
    capa.className = 'capa';
    capa.innerHTML = `<div class="ventana">${html}<button class="cerrar">Cerrar</button></div>`;
    capa.onclick = (e) => { if (e.target === capa || e.target.classList.contains('cerrar')) capa.remove(); };
    document.body.appendChild(capa);
    return capa;
  }

  function chuleta() {
    ventana(`<h2>Las señas</h2>
      <table>${GESTOS.slice(0, 8).map((g) => `<tr><td>${g[1]}</td><td>${g[3]}</td></tr>`).join('')}</table>
      <p>Las señas las ve <b>cualquiera que te esté mirando</b>, también los rivales. Hazlas cuando miren a otro lado.
      Toca un botón para un gesto corto o déjalo pulsado para mantenerlo.</p>
      <h2>En la mesa</h2>
      <ul>
        <li>Arrastra el dedo para girar la cabeza.</li>
        <li>Nunca caben los dos rivales: vigila a uno o a otro. En pantalla ancha cabe además tu pareja; con el móvil en vertical, una sola cara.</li>
        <li>Toca a alguien para mirarle de cerca; vuelve a tocar para dejarlo.</li>
        <li>Para descartarte, toca las cartas de tu mano.</li>
        <li>Con 8 reyes, los treses son reyes y los doses, ases.</li>
        <li>Teclado: flechas para mirar y números del 1 al 8 para las señas.</li>
      </ul>`);
  }

  // ====================== Partida ======================
  const rel = (s) => (s - info.yo + 4) % 4;
  let ultimoDicho = 0;
  let cola = [];
  let relojCola = null;
  let manoAnterior = '';
  let ventanaRecuento = null;
  let relojRecuento = null;

  function montarPartida() {
    $app.innerHTML = `<div class="partida">
      <header>
        <div class="tanteo nosotros"></div>
        <div class="lances"></div>
        <div class="tanteo ellos"></div>
        ${yaSinBarra() ? '' : '<button class="suave" id="completa" aria-label="Pantalla completa" title="Pantalla completa">⛶</button>'}
        <button class="suave" id="menu" aria-label="Menú">☰</button>
      </header>
      <div class="escena">
        <div class="mirar">
          <button data-m="3">◀ Izq.</button><button data-m="2">Pareja</button><button data-m="1">Der. ▶</button><button data-m="0">Cartas</button>
        </div>
        <div class="espejo"><span>Tu cara</span></div>
        <div class="habla"><button class="corto" data-charla="chat"></button><button class="corto" data-charla="voz"></button></div>
        ${[1, 2, 3].map((r) => `<div class="rotulo ${r === 2 ? 'pareja' : 'rival'}" data-r="${r}"><div class="voz"></div><span class="nombre"></span></div>`).join('')}
        <div class="rotulo mio" data-r="0"><div class="voz"></div></div>
      </div>
      <footer>
        <div class="guia"></div>
        <div class="acciones"></div>
        <div class="gestos">${GESTOS.map(([k, icono, rotulo, titulo]) => `<button data-g="${k}" title="${titulo}">${icono}<small>${rotulo}</small></button>`).join('')}</div>
      </footer>
    </div>`;
    const rotulos = [...$app.querySelectorAll('.rotulo')];
    mesa = MESA.crear($('.escena'), {
      carta: tocarCarta,
      mirada: (yaw, pitch, medio) => {
        miMirada = [+yaw.toFixed(2), +pitch.toFixed(2), +medio.toFixed(2)];
        enviarMirada();
      },
      fotograma: (enPantalla) => {
        for (const d of rotulos) {
          const r = Number(d.dataset.r);
          if (!r) continue;
          const p = enPantalla(r, 0.31);
          const ancho = d.parentElement.clientWidth, medio = d.offsetWidth / 2 + 4;
          d.style.left = Math.max(medio, Math.min(ancho - medio, p.x)) + 'px';
          d.style.top = Math.max(r === 2 ? 70 : 150, p.y) + 'px';
          d.style.opacity = p.fuera ? 0.75 : 1;
        }
      },
    });
    for (const b of $app.querySelectorAll('[data-m]')) b.onclick = () => mesa.mirarA(Number(b.dataset.m) || null);
    for (const b of $app.querySelectorAll('[data-g]')) {
      const k = b.dataset.g;
      let desde = 0;
      const soltar = () => {
        if (!desde) return;
        const queda = Math.max(0, 1100 - (Date.now() - desde));
        desde = 0;
        clearTimeout(relojGesto);
        relojGesto = setTimeout(() => ponerGesto(null), queda);
      };
      b.onpointerdown = (e) => {
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        desde = Date.now();
        clearTimeout(relojGesto);
        ponerGesto(k);
      };
      b.onpointerup = soltar;
      b.onpointercancel = soltar;
      b.oncontextmenu = (e) => e.preventDefault();
    }
    $('#menu').onclick = menu;
    CHARLA.pintar();
    $('#completa')?.addEventListener('click', pantallaCompleta);
    ultimoDicho = Math.max(0, ...info.vista.dichos.map((d) => d.n));
    navigator.wakeLock?.request('screen').catch(() => {});
  }

  // ---------- Caras ----------
  let miGesto = null;
  let miMirada = [0, -0.2];
  let relojGesto = null;
  let ultimaMiradaEnviada = 0;
  let relojMirada = null;
  const relojesCara = [];

  function ponerGesto(k) {
    miGesto = k;
    for (const b of $app.querySelectorAll('[data-g]')) b.classList.toggle('puesto', b.dataset.g === k);
    if (!info?.vista) return;
    mesa?.gesto(0, k);
    con?.cara({ s: info.yo, x: k, g: miMirada });
    if (sala?.anfitrion && sala.estado) {
      anotarMirada(info.yo, miMirada);
      if (k) cazar(info.yo, k);
    }
  }

  function enviarMirada() {
    clearTimeout(relojMirada);
    const falta = 160 - (Date.now() - ultimaMiradaEnviada);
    if (falta > 0) { relojMirada = setTimeout(enviarMirada, falta); return; }
    ultimaMiradaEnviada = Date.now();
    if (!info?.vista) return;
    if (sala?.anfitrion) anotarMirada(info.yo, miMirada);
    con?.cara({ s: info.yo, x: miGesto, g: miMirada });
  }

  // ---------- Charla ----------
  function iniciarCharla() {
    const sentado = (s) => { const a = info?.asientos?.[s]; return a && !a.bot ? a.nombre : null; };
    CHARLA.iniciar({
      enviar: (m) => con?.cara(m, 1),
      quien: () => (info && info.yo >= 0 ? { s: info.yo, nombre: sentado(info.yo) } : null),
      nombreDe: sentado,
      avisar,
      // Con el chat cerrado, el mensaje sale sobre la cabeza de quien lo escribe.
      alMensaje: (s, nombre, texto) => {
        const r = mesa ? rel(s) : 0;
        const voz = mesa && $(`.rotulo[data-r="${r}"] .voz`);
        if (!voz) return avisar(`${nombre}: ${texto}`);
        voz.innerHTML = `<div class="bocadillo escrito">${esc(texto)}</div>`;
        clearTimeout(relojesVoz[r]);
        relojesVoz[r] = setTimeout(() => { voz.innerHTML = ''; }, 4500);
      },
    });
  }

  function alCara(m) {
    if (m.chat !== undefined || m.voz !== undefined) return CHARLA.recibir(m);
    if (![0, 1, 2, 3].includes(m.s) || !info || info.yo < 0 || m.s === info.yo) return;
    if (m.x != null && !DE_CARA.has(m.x)) return;
    // El anfitrión lleva la cuenta de hacia dónde mira cada cual y de lo que ven los bots.
    if (sala?.anfitrion && sala.estado) {
      if (Array.isArray(m.g)) anotarMirada(m.s, m.g);
      if (m.x && DE_CARA.has(m.x)) cazar(m.s, m.x);
    }
    if (!mesa) return;
    const r = rel(m.s);
    if (Array.isArray(m.g) && m.g.every(Number.isFinite)) mesa.mirada(r, m.g[0], m.g[1]);
    if (m.x !== undefined) {
      mesa.gesto(r, m.x);
      clearTimeout(relojesCara[m.s]);
      if (m.x) relojesCara[m.s] = setTimeout(() => mesa?.gesto(rel(m.s), null), 6000);
    }
  }

  // ---------- Voces ----------
  function hablar(texto, s) {
    if (!sonido || !window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(texto);
    u.lang = 'es-ES';
    u.pitch = [1, 0.75, 1.35, 0.9][s];
    u.rate = 1.15;
    speechSynthesis.speak(u);
  }

  const relojesVoz = [];
  function bocadillo() {
    if (relojCola) return;
    const d = cola.shift();
    if (!d || !info?.vista) return;
    const r = rel(d.s);
    const voz = $(`.rotulo[data-r="${r}"] .voz`);
    if (voz) {
      voz.innerHTML = `<div class="bocadillo">${esc(d.texto)}</div>`;
      clearTimeout(relojesVoz[r]);
      relojesVoz[r] = setTimeout(() => { voz.innerHTML = ''; }, 2600);
      if (r) hablar(d.texto, d.s);
    }
    relojCola = setTimeout(() => { relojCola = null; bocadillo(); }, 600);
  }

  // ---------- Estado ----------
  function recibirEstado(m) {
    info = m;
    enviando = false;
    if (m.yo < 0) return pintarEspera('No tienes sitio en esta mesa.');
    if (!m.vista) return pintarSala();
    if (!mesa) montarPartida();
    const v = m.vista;
    const fase = `${v.nMano}.${v.k}`;
    if (fase !== manoAnterior) {
      manoAnterior = fase;
      marcadas = new Set();
      subiendo = false;
      seguroOrdago = 0;
    }
    // En una partida nueva la numeración vuelve a empezar.
    if (v.dichos.length && v.dichos[v.dichos.length - 1].n < ultimoDicho) ultimoDicho = 0;
    for (const d of v.dichos) {
      if (d.n > ultimoDicho) { ultimoDicho = d.n; cola.push(d); }
    }
    bocadillo();
    pintarMesa();
    pintarControles();
    pintarRecuento();
  }

  function pintarMesa() {
    const v = info.vista;
    const miEquipo = info.yo % 2;
    mesa.poner({
      base: info.yo,
      cartas: v.cartas,
      seleccion: [...marcadas],
      manos: v.manos && [0, 1, 2, 3].map((r) => v.manos[(info.yo + r) % 4]),
      marcador: [v.marcador[miEquipo], v.marcador[1 - miEquipo]],
      mano: rel(v.mano),
      turno: v.turno === null || v.fase === 'recuento' || v.fase === 'fin' ? null : rel(v.turno),
    });
    for (const r of [1, 2, 3]) {
      const s = (info.yo + r) % 4;
      const a = info.asientos[s];
      const extra = (a.bot ? ' 🤖' : a.sustituido ? ' 🤖' : a.aqui ? '' : ' 💤') + (s === v.mano ? ' ✋' : '')
        + (v.fase === 'descarte' && v.descartado[s] ? ' ✔' : '');
      $(`.rotulo[data-r="${r}"] .nombre`).textContent = a.nombre + extra;
    }
    const tanteo = (eq) => `<b>${v.marcador[eq]}</b>${eq === miEquipo ? 'Nosotros' : 'Ellos'}${v.juegosParaGanar > 1 ? ` · ${v.juegos[eq]}j` : ''}`;
    $('.tanteo.nosotros').innerHTML = tanteo(miEquipo);
    $('.tanteo.ellos').innerHTML = tanteo(1 - miEquipo);
    const actual = v.fase === 'mus' || v.fase === 'descarte' ? 'mus' : v.lance;
    $('.lances').innerHTML = ['mus', 'grande', 'chica', 'pares', actual === 'punto' ? 'punto' : 'juego']
      .map((l) => `<span class="${l === actual ? 'activo' : ''}">${l[0].toUpperCase() + l.slice(1)}</span>`).join('');
  }

  function misJugadas() {
    const v = info.vista;
    const p = JUEGO.pares(v.cartas, v.reyes);
    const s = JUEGO.suma(v.cartas, v.reyes);
    const pares = ['sin pares', 'par', 'medias', 'duples'][p.tipo];
    return `Llevas ${pares} · ${s >= 31 ? `juego de ${s}` : `${s} al punto`}`;
  }

  function mandar(accion) {
    if (enviando) return;
    enviando = true;
    const k = info.vista.k;
    if (sala.anfitrion) aplicar(info.yo, k, accion, miId);
    else {
      con.enviar({ t: 'jugada', k, accion });
      pintarControles();
      setTimeout(() => { if (enviando) { enviando = false; pintarControles(); } }, 3000);
    }
  }

  function tocarCarta(i) {
    const v = info?.vista;
    if (!v || v.fase !== 'descarte' || v.descartado[info.yo]) return;
    marcadas.has(i) ? marcadas.delete(i) : marcadas.add(i);
    mesa.poner({ seleccion: [...marcadas] });
    pintarControles();
  }

  function pintarControles() {
    const v = info?.vista;
    if (!v || !mesa) return;
    const miTurno = v.turno === info.yo;
    const nombre = (s) => esc(info.asientos[s].nombre);
    let guia = '', botones = [], mia = false;
    if (v.fase === 'mus') {
      mia = miTurno;
      guia = miTurno ? '¿Quieres mus?' : `Habla ${nombre(v.turno)}…`;
      if (miTurno) botones = [['Mus', { t: 'mus' }], ['No hay mus', { t: 'cortar' }, 'rojo']];
    } else if (v.fase === 'descarte') {
      if (v.descartado[info.yo]) guia = 'Esperando a que se descarten los demás…';
      else {
        mia = true;
        guia = 'Toca las cartas que tiras';
        botones = [[marcadas.size ? `Descartar ${marcadas.size}` : 'Elige al menos una', marcadas.size ? { t: 'descartar', cartas: [...marcadas] } : null]];
      }
    } else if (v.fase === 'apuesta') {
      const a = v.apuesta;
      const lance = v.lance[0].toUpperCase() + v.lance.slice(1);
      const envite = a.de === null ? '' : a.ordago ? ` · ¡Órdago de ${nombre(a.de)}!` : ` · envite de ${a.total} (${nombre(a.de)})`;
      mia = miTurno;
      guia = `${lance}${envite}${miTurno ? '' : ` · habla ${nombre(v.turno)}…`}`;
      if (miTurno && subiendo) {
        botones = [2, 5, 10, 15].map((n) => [a.de === null ? `${n}` : `+${n}`, { t: 'envido', n }]);
        botones.push(['✕', () => { subiendo = false; pintarControles(); }, 'suave']);
      } else if (miTurno) {
        const ordago = [seguroOrdago > Date.now() ? '¿Seguro?' : 'Órdago', () => {
          if (seguroOrdago > Date.now()) return mandar({ t: 'ordago' });
          seguroOrdago = Date.now() + 3000;
          pintarControles();
          setTimeout(pintarControles, 3100);
        }, 'rojo'];
        const subir = [a.de === null ? 'Envidar…' : 'Subir…', () => { subiendo = true; pintarControles(); }, 'suave'];
        if (a.de === null) botones = [['Paso', { t: 'paso' }, 'suave'], ['Envido', { t: 'envido', n: 2 }], subir, ordago];
        else if (a.ordago) botones = [['Quiero', { t: 'quiero' }], ['No quiero', { t: 'paso' }, 'suave']];
        else botones = [['Quiero', { t: 'quiero' }], ['No quiero', { t: 'paso' }, 'suave'], subir, ordago];
      }
    } else {
      guia = v.fase === 'fin' ? 'Partida terminada' : 'Fin de la mano';
      botones = [['Ver el recuento', () => { ventanaRecuento?.remove(); ventanaRecuento = null; pintarRecuento(true); }]];
    }
    const g = $('.guia');
    g.className = 'guia' + (mia ? ' mia' : '');
    g.innerHTML = `${guia}<small>${misJugadas()}</small>`;
    const zona = $('.acciones');
    zona.innerHTML = '';
    for (const [texto, accion, clase] of botones) {
      const b = document.createElement('button');
      b.textContent = texto;
      b.className = clase || '';
      b.disabled = !accion || (enviando && typeof accion !== 'function');
      b.onclick = typeof accion === 'function' ? accion : () => mandar(accion);
      zona.appendChild(b);
    }
  }

  function pintarRecuento(yaMismo) {
    const v = info.vista;
    if (v.fase !== 'recuento' && v.fase !== 'fin') {
      clearTimeout(relojRecuento);
      relojRecuento = null;
      ventanaRecuento?.remove();
      ventanaRecuento = null;
      recuentoVisto = '';
      return;
    }
    const firma = `${v.nMano}.${v.fase}.${v.listos.join()}`;
    if (!yaMismo && ventanaRecuento && !ventanaRecuento.isConnected) return; // la ha cerrado para ver la mesa
    if (!yaMismo) {
      if (firma === recuentoVisto) return;
      // La primera vez se dejan unos segundos para ver las cartas sobre la mesa.
      if (!ventanaRecuento) {
        if (!relojRecuento && !recuentoVisto.startsWith(`${v.nMano}.`)) {
          relojRecuento = setTimeout(() => { relojRecuento = null; if (info?.vista) pintarRecuento(true); }, 2600);
        }
        return;
      }
    }
    recuentoVisto = firma;
    ventanaRecuento?.remove();
    const miEquipo = info.yo % 2;
    const quien = (eq) => (eq === miEquipo ? 'Nosotros' : 'Ellos');
    const r = v.recuento;
    const manos = [0, 2, 1, 3].map((d) => {
      const s = (info.yo + d) % 4;
      return `<div class="mano-vista"><b>${esc(info.asientos[s].nombre)}</b>${v.manos[s].map((c) => `<img src="${CARTAS.imagen(c)}" alt="${CARTAS.nombre(c)}">`).join('')}</div>`;
    }).join('');
    const titulo = v.fase === 'fin'
      ? (r.ganaJuego === miEquipo ? '¡Hemos ganado! 🏆' : 'Han ganado ellos')
      : r.ganaJuego !== null ? `Juego para ${quien(r.ganaJuego).toLowerCase()}` : 'Recuento';
    const lineas = r.lineas.map((l) => `<tr><td>${esc(l.lance)}</td><td>${quien(l.equipo)}</td><td>${l.piedras === null ? '🏆' : '+' + l.piedras}</td></tr>`).join('');
    const listo = v.listos[info.yo];
    ventanaRecuento = ventana(`<h2>${titulo}</h2>${manos}
      <table>${lineas || '<tr><td>Nadie se lleva piedras</td></tr>'}</table>
      ${v.fase === 'fin'
        ? (sala.anfitrion ? '<button id="otra">Otra partida</button>' : '<p>Esperando a quien ha creado la mesa…</p>')
        : `<button id="seguir" ${listo ? 'disabled' : ''}>${listo ? 'Esperando a los demás…' : 'Siguiente mano'}</button>`}`);
    ventanaRecuento.querySelector('#seguir')?.addEventListener('click', () => mandar({ t: 'seguir' }));
    ventanaRecuento.querySelector('#otra')?.addEventListener('click', () => {
      sala.estado = JUEGO.nueva(sala.opciones);
      firmaSenas = '';
      difundir();
    });
    const cerrar = ventanaRecuento.querySelector('.cerrar');
    cerrar.textContent = 'Ver la mesa';
    cerrar.classList.add('suave');
  }
  let recuentoVisto = '';

  function menu() {
    const ausentes = sala.anfitrion
      ? sala.asientos.map((a, i) => [a, i]).filter(([a]) => !a.bot && !a.sustituido && !conectado(a.id)) : [];
    const capa = ventana(`<h2>Mesa ${esc(sala.codigo)}</h2>
      <button id="compartir">Compartir enlace</button>
      ${ausentes.map(([a, i]) => `<button data-bot="${i}">Que un bot juegue por ${esc(a.nombre)}</button>`).join('')}
      <button id="voz" class="suave">Voces: ${sonido ? 'sí' : 'no'}</button>
      <button class="suave" data-charla="colgar">Salir del chat de voz</button>
      <button id="chuleta" class="suave">Las señas y cómo se juega</button>
      <button id="salir" class="rojo">${sala.anfitrion ? 'Terminar la partida' : 'Levantarme de la mesa'}</button>`);
    capa.querySelector('#compartir').onclick = async () => {
      try {
        if (navigator.share) await navigator.share({ title: 'Mus con señas', text: `Mesa ${sala.codigo}`, url: enlace() });
        else { await navigator.clipboard.writeText(enlace()); avisar('Enlace copiado'); }
      } catch {}
    };
    capa.querySelector('#voz').onclick = (e) => {
      sonido = !sonido;
      guardado.poner('sonido', sonido);
      e.target.textContent = `Voces: ${sonido ? 'sí' : 'no'}`;
      if (!sonido) window.speechSynthesis?.cancel();
    };
    capa.querySelector('#chuleta').onclick = () => { capa.remove(); chuleta(); };
    CHARLA.pintar();
    capa.querySelector('#salir').onclick = () => { capa.remove(); salir(); };
    for (const b of capa.querySelectorAll('[data-bot]')) {
      b.onclick = () => { sala.asientos[Number(b.dataset.bot)].sustituido = true; capa.remove(); difundir(); };
    }
  }

  document.addEventListener('keydown', (e) => {
    if (!mesa || e.repeat || e.target.tagName === 'INPUT') return;
    const n = Number(e.key);
    if (n >= 1 && n <= 8) {
      clearTimeout(relojGesto);
      ponerGesto(GESTOS[n - 1][0]);
      relojGesto = setTimeout(() => ponerGesto(null), 1200);
    } else if (e.key === 'ArrowLeft') mesa.girar(0.25, 0);
    else if (e.key === 'ArrowRight') mesa.girar(-0.25, 0);
    else if (e.key === 'ArrowUp') mesa.girar(0, 0.15);
    else if (e.key === 'ArrowDown') mesa.girar(0, -0.15);
  });

  // Quien entra tarde o vuelve ve hacia dónde miran los demás.
  setInterval(() => { if (mesa && info?.vista) enviarMirada(); }, 3000);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !con) return;
    con.reconectar();
    navigator.wakeLock?.request('screen').catch(() => {});
  });

  const previa = guardado.leer('sala');
  const enHash = location.hash.slice(1).toUpperCase();
  if (previa && (!enHash || enHash === previa.codigo)) {
    if (previa.anfitrion) abrirSala(previa);
    else entrar(previa.codigo, previa.nombre);
  } else pintarInicio();
})();
