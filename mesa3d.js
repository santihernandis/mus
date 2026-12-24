// La escena en primera persona. Los asientos aquí son relativos: 0 soy yo, 1 a mi derecha,
// 2 enfrente (mi pareja) y 3 a mi izquierda.
(function (g) {
  const T = g.THREE;
  // Los rivales quedan muy a los lados: en pantalla ancha caben tu pareja y uno de ellos, nunca
  // los dos; en vertical solo cabe una cara. Hay que elegir a quién se vigila.
  const SITIOS = [[0, 1.16], [1.25, 0.12], [0, -1.12], [-1.25, 0.12]];
  const APERTURA = { ancha: 84, alta: 48 }; // grados de visión horizontal
  const OJOS = new T.Vector3(0, 1.44, 0.93);
  const BASE = { yaw: 0, pitch: -0.2 };
  const LIM = { yaw: 1.3, abajo: -0.85, arriba: 0.3 };
  const limitar = (v, a, b) => Math.max(a, Math.min(b, v));

  const texturas = new Map();
  function textura(lienzo) {
    let t = texturas.get(lienzo);
    if (!t) {
      t = new T.CanvasTexture(lienzo);
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 4;
      texturas.set(lienzo, t);
    }
    return t;
  }

  const matCarta = new Map();
  function materialCarta(lienzo) {
    let m = matCarta.get(lienzo);
    if (!m) matCarta.set(lienzo, m = new T.MeshBasicMaterial({ map: textura(lienzo), alphaTest: 0.5 }));
    return m;
  }

  function plano(w, h, lienzo) {
    return new T.Mesh(new T.PlaneGeometry(w, h), materialCarta(lienzo));
  }

  function rotulo(texto, fondo, color, w = 512, h = 160) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.fillStyle = fondo; x.fillRect(0, 0, w, h);
    x.strokeStyle = color; x.lineWidth = 8; x.strokeRect(12, 12, w - 24, h - 24);
    x.fillStyle = color;
    x.font = `700 ${h * 0.5}px Georgia, serif`;
    const sobra = x.measureText(texto).width / (w - 60);
    if (sobra > 1) x.font = `700 ${(h * 0.5) / sobra}px Georgia, serif`;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(texto, w / 2, h / 2 + 4);
    return c;
  }

  function decorar(escena) {
    const { mat, pieza, hueso } = g.AVATAR;
    const madera = mat('#6b3f22', { roughness: 0.55 }), maderaOscura = mat('#452712');
    // Suelo, paredes y zócalo
    pieza(escena, new T.CircleGeometry(4.2, 48), mat('#59381f')).rotation.x = -Math.PI / 2;
    pieza(escena, new T.CylinderGeometry(4, 4, 3.2, 48, 1, true), mat('#d8b987', { side: T.BackSide, roughness: 1 }), 0, 1.6, 0);
    pieza(escena, new T.CylinderGeometry(3.97, 3.97, 1, 48, 1, true), mat('#6e4a2c', { side: T.BackSide }), 0, 0.5, 0);
    // Mesa con tapete
    pieza(escena, new T.CylinderGeometry(0.84, 0.82, 0.055, 56), madera, 0, 0.715, 0);
    pieza(escena, new T.CircleGeometry(0.76, 56), mat('#1f6b45', { roughness: 1 }), 0, 0.7445, 0).rotation.x = -Math.PI / 2;
    pieza(escena, new T.TorusGeometry(0.8, 0.028, 10, 64), madera, 0, 0.743, 0).rotation.x = Math.PI / 2;
    pieza(escena, new T.CylinderGeometry(0.09, 0.12, 0.7, 16), maderaOscura, 0, 0.35, 0);
    pieza(escena, new T.CylinderGeometry(0.4, 0.44, 0.05, 32), maderaOscura, 0, 0.03, 0);
    // Sillas
    for (let i = 1; i < 4; i++) {
      const [x, z] = SITIOS[i];
      const silla = new T.Group();
      silla.position.set(x, 0, z);
      silla.rotation.y = Math.atan2(-x, -z);
      escena.add(silla);
      pieza(silla, new T.BoxGeometry(0.5, 0.05, 0.46), maderaOscura, 0, 0.46, -0.06);
      for (const s of [-1, 1]) {
        hueso(silla, [s * 0.23, 0, -0.27], [s * 0.23, 1.04, -0.29], 0.025, maderaOscura);
        hueso(silla, [s * 0.22, 0, 0.14], [s * 0.22, 0.45, 0.14], 0.025, maderaOscura);
      }
      pieza(silla, new T.BoxGeometry(0.46, 0.12, 0.035), madera, 0, 0.98, -0.29);
      pieza(silla, new T.BoxGeometry(0.46, 0.07, 0.035), madera, 0, 0.74, -0.285);
    }
    // Cartel, ventana, estantería y lámpara
    const cartel = pieza(escena, new T.PlaneGeometry(1.3, 0.4), new T.MeshBasicMaterial({ map: textura(rotulo('BAR EL ÓRDAGO', '#2d1c12', '#e8c372')) }), 0, 2.02, -3.9);
    cartel.name = 'cartel';
    const ventana = (ang) => {
      const gr = new T.Group();
      gr.position.set(Math.sin(ang) * 3.9, 1.6, -Math.cos(ang) * 3.9);
      gr.rotation.y = -ang;
      escena.add(gr);
      pieza(gr, new T.PlaneGeometry(0.9, 0.8), new T.MeshBasicMaterial({ color: '#1d2f55' }));
      for (const [w, h, x, y] of [[1, 0.06, 0, 0.42], [1, 0.08, 0, -0.42], [0.06, 0.9, -0.47, 0], [0.06, 0.9, 0.47, 0], [0.04, 0.8, 0, 0], [0.9, 0.04, 0, 0]]) {
        pieza(gr, new T.BoxGeometry(w, h, 0.05), maderaOscura, x, y, 0.02);
      }
      pieza(gr, new T.CircleGeometry(0.07, 24), new T.MeshBasicMaterial({ color: '#f5efd0' }), 0.22, 0.2, 0.004);
    };
    ventana(0.62);
    ventana(-2.3);
    const estante = new T.Group();
    estante.position.set(Math.sin(-0.66) * 3.8, 0, -Math.cos(-0.66) * 3.8);
    estante.rotation.y = 0.66;
    escena.add(estante);
    for (const y of [1.2, 1.62]) {
      pieza(estante, new T.BoxGeometry(1.2, 0.05, 0.22), maderaOscura, 0, y, 0);
      for (let i = 0; i < 7; i++) {
        const c = ['#2e5d34', '#7a2630', '#b98528', '#345a6e'][(i + (y > 1.4)) % 4];
        pieza(estante, new T.CylinderGeometry(0.045, 0.045, 0.2, 12), mat(c, { roughness: 0.2 }), -0.48 + i * 0.16, y + 0.12, 0);
        pieza(estante, new T.CylinderGeometry(0.015, 0.02, 0.09, 8), mat(c, { roughness: 0.2 }), -0.48 + i * 0.16, y + 0.26, 0);
      }
    }
    hueso(escena, [0, 2.3, -0.2], [0, 3.2, -0.2], 0.008, maderaOscura);
    pieza(escena, new T.ConeGeometry(0.34, 0.22, 32, 1, true), mat('#2f4f3c', { side: T.DoubleSide }), 0, 2.27, -0.2);
    pieza(escena, new T.SphereGeometry(0.07, 16, 12), new T.MeshBasicMaterial({ color: '#fff1c4' }), 0, 2.18, -0.2);

    escena.add(new T.HemisphereLight('#fff2dc', '#4a3020', 1.5));
    const sol = new T.DirectionalLight('#ffffff', 0.9);
    sol.position.set(0.6, 2.4, 1.6);
    escena.add(sol);
    const lampara = new T.PointLight('#ffd9a0', 1.6, 5, 1.6);
    lampara.position.set(0, 2.05, -0.1);
    escena.add(lampara);
  }

  function crear(contenedor, avisos = {}) {
    const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(g.devicePixelRatio || 1, 2));
    renderer.autoClear = false;
    const lienzo = renderer.domElement;
    contenedor.prepend(lienzo);

    const escena = new T.Scene();
    escena.background = new T.Color('#2a1b12');
    decorar(escena);
    const camara = new T.PerspectiveCamera(62, 1, 0.05, 20);
    camara.position.copy(OJOS);
    camara.rotation.order = 'YXZ';
    const espejo = new T.PerspectiveCamera(27, 1, 0.05, 20);

    // Mi mano se dibuja aparte, siempre por delante.
    const escenaMano = new T.Scene();
    const camaraMano = new T.PerspectiveCamera(62, 1, 0.02, 5);
    escenaMano.add(new T.HemisphereLight('#fff2dc', '#6a4a30', 2.1));
    const miMano = new T.Group();
    escenaMano.add(miMano);
    const cartasMias = [];
    montarMano();

    let jugadores = [];
    let aspectos = '';
    const sobre = new T.Group(); // cosas que cambian encima de la mesa
    escena.add(sobre);

    const mirada = { ...BASE };
    const meta = { ...BASE };
    let zoom = null;
    let estado = { cartas: [], seleccion: [] };
    let fov = 50, fovBase = 50, fovMano = 62, apertura = APERTURA.alta;
    let ancho = 0, alto = 0;
    let enviada = { yaw: 9, pitch: 9 };
    let vivo = true;
    let marco = null;

    function sentar(base) {
      // base: asiento real que ocupo yo; así cada persona se ve igual desde todos los móviles.
      if (aspectos === String(base)) return;
      aspectos = String(base);
      for (const j of jugadores) escena.remove(j.grupo);
      jugadores = SITIOS.map(([x, z], rel) => {
        const j = g.AVATAR.crear((base + rel) % 4);
        j.grupo.position.set(x, 0, z);
        j.grupo.rotation.y = Math.atan2(-x, -z);
        for (let i = 0; i < 4; i++) {
          const c = plano(0.075, 0.116, g.CARTAS.dorso());
          c.position.set((i - 1.5) * 0.043, -Math.abs(i - 1.5) * 0.008, i * 0.002);
          c.rotation.z = -(i - 1.5) * 0.17;
          c.material = c.material.clone();
          c.material.side = T.DoubleSide;
          j.abanico.add(c);
        }
        escena.add(j.grupo);
        return j;
      });
    }

    function montarMano() {
      const { mat, pieza, hueso } = g.AVATAR;
      const piel = mat('#e8b48c'), manga = mat('#2f5d8a');
      // Muñeca y manga por detrás, dedos asomando por la derecha y el pulgar por delante.
      hueso(miMano, [0.015, -0.085, -0.035], [0.06, -0.3, -0.02], 0.043, manga);
      hueso(miMano, [0.0, -0.05, -0.035], [0.015, -0.1, -0.035], 0.033, piel);
      pieza(miMano, new T.SphereGeometry(0.052, 24, 16), piel, 0, -0.05, -0.028).scale.set(1.05, 0.9, 0.34);
      for (let i = 0; i < 4; i++) {
        hueso(miMano, [0.01, -0.02 - i * 0.022, -0.026], [0.105 - i * 0.006, -0.0 - i * 0.022, -0.016], 0.0105, piel);
      }
      hueso(miMano, [-0.048, -0.082, -0.012], [-0.03, -0.062, 0.024], 0.0165, piel);
      hueso(miMano, [-0.03, -0.062, 0.024], [0.008, -0.043, 0.026], 0.0135, piel);
      for (let i = 0; i < 4; i++) {
        const c = plano(0.092, 0.142, g.CARTAS ? g.CARTAS.dorso() : document.createElement('canvas'));
        c.userData = { i, sube: 0, entra: 0 };
        miMano.add(c);
        cartasMias.push(c);
      }
    }

    function colocarMano(dt) {
      const d = 0.62;
      const medioAlto = Math.tan(T.MathUtils.degToRad(fovMano / 2)) * d;
      const medioAncho = medioAlto * camaraMano.aspect;
      const s = limitar(Math.min(medioAncho / 0.19, medioAlto / 0.29), 0.6, 1.6);
      const k = 1 - Math.exp(-dt * 12);
      const meneoX = limitar((meta.yaw - mirada.yaw) * 0.08, -0.03, 0.03);
      // Al fijarse en alguien se bajan las cartas para no taparle la cara.
      const y = -medioAlto + (zoom !== null ? 0.005 : 0.105) * s;
      miMano.scale.setScalar(s);
      miMano.position.x += (meneoX - miMano.position.x) * k;
      miMano.position.y += (y - miMano.position.y) * k;
      miMano.position.z = -d;
      cartasMias.forEach((c, i) => {
        const u = c.userData;
        u.sube += ((estado.seleccion.includes(i) ? 0.042 : 0) - u.sube) * k;
        u.entra += (0 - u.entra) * k * 0.6;
        const a = (i - 1.5) * -0.2;
        const radio = 0.19;
        c.position.set(Math.sin(-a) * radio * 1.12 - 0.004, Math.cos(a) * radio - 0.17 + u.sube + u.entra, i * 0.0025);
        c.rotation.z = a;
        c.visible = estado.cartas[i] !== undefined;
      });
    }

    function poner(nuevo) {
      const antes = estado.cartas;
      estado = { ...estado, ...nuevo };
      sentar(estado.base || 0);
      estado.cartas.forEach((carta, i) => {
        cartasMias[i].material = materialCarta(g.CARTAS.frente(carta));
        if (!antes.includes(carta)) cartasMias[i].userData.entra = 0.3;
      });
      pintarMesa();
    }

    function pintarMesa() {
      const { mat, pieza } = g.AVATAR;
      for (const o of [...sobre.children]) { sobre.remove(o); o.geometry?.dispose(); }
      // Mazo
      const mazo = pieza(sobre, new T.BoxGeometry(0.09, 0.035, 0.139), mat('#efe6cf'), 0, 0.764, -0.02);
      const tapa = plano(0.09, 0.139, g.CARTAS.dorso());
      tapa.rotation.x = -Math.PI / 2;
      tapa.position.set(0, 0.783, -0.02);
      sobre.add(tapa);
      mazo.rotation.y = 0;
      // Cartas descubiertas al final de la mano
      if (estado.manos) {
        const centros = [[0, 0.47, 0], [0.47, -0.08, Math.PI / 2], [0, -0.52, 0], [-0.47, -0.08, -Math.PI / 2]];
        estado.manos.forEach((mano, rel) => {
          const [x, z, giro] = centros[rel];
          mano.forEach((carta, i) => {
            const c = plano(0.087, 0.134, g.CARTAS.frente(carta));
            c.rotation.order = 'YXZ';
            c.rotation.set(-Math.PI / 2, giro, 0);
            const paso = (i - 1.5) * 0.094;
            c.position.set(x + Math.cos(giro) * paso, 0.75 + i * 0.0004, z - Math.sin(giro) * paso);
            sobre.add(c);
          });
        });
      }
      jugadores.forEach((j) => { j.abanico.visible = !estado.manos; });
      // Piedras: cada amarraco vale cinco
      const rincon = [[0.27, 0.36], [0.33, -0.33]];
      (estado.marcador || []).forEach((puntos, eq) => {
        const [x, z] = rincon[eq];
        for (let i = 0; i < Math.floor(puntos / 5); i++) {
          pieza(sobre, new T.CylinderGeometry(0.026, 0.026, 0.012, 20), mat(eq ? '#c0392b' : '#e8b54a', { metalness: 0.4, roughness: 0.35 }),
            x + (i % 4) * 0.058, 0.752, z + Math.floor(i / 4) * 0.058);
        }
        for (let i = 0; i < puntos % 5; i++) {
          pieza(sobre, new T.SphereGeometry(0.016, 12, 8), mat('#b9b2a4'), x + i * 0.038, 0.755, z - 0.055).scale.y = 0.6;
        }
      });
      // Ficha de mano y aro del turno
      const delante = (rel, f) => [SITIOS[rel][0] * f, SITIOS[rel][1] * f];
      if (estado.mano != null) {
        const [x, z] = delante(estado.mano, 0.6);
        const ficha = pieza(sobre, new T.CylinderGeometry(0.055, 0.055, 0.014, 28), mat('#f5efd8'), x - (estado.mano % 2 ? 0 : 0.27), 0.753, z + (estado.mano % 2 ? 0.27 : 0));
        const letras = new T.Mesh(new T.PlaneGeometry(0.085, 0.028), new T.MeshBasicMaterial({ map: textura(rotulo('MANO', '#f5efd8', '#5a2d12', 384, 128)) }));
        letras.rotation.x = -Math.PI / 2;
        letras.position.set(ficha.position.x, 0.761, ficha.position.z);
        sobre.add(letras);
      }
      if (estado.turno != null) {
        const [x, z] = delante(estado.turno, estado.turno ? 0.52 : 0.6);
        const aro = new T.Mesh(new T.RingGeometry(0.11, 0.13, 40), new T.MeshBasicMaterial({ color: '#ffd45e' }));
        aro.rotation.x = -Math.PI / 2;
        aro.position.set(x, 0.749, z);
        aro.name = 'turno';
        sobre.add(aro);
      }
    }

    const cabezaDe = (rel) => new T.Vector3(SITIOS[rel][0], 1.29, SITIOS[rel][1]);
    function haciaCabeza(rel) {
      const d = cabezaDe(rel).sub(OJOS);
      return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) - 0.04 };
    }

    // ---------- Girar la cabeza ----------
    let dedo = null;
    lienzo.addEventListener('pointerdown', (e) => {
      dedo = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, movido: false, id: e.pointerId };
      lienzo.setPointerCapture(e.pointerId);
    });
    lienzo.addEventListener('pointermove', (e) => {
      if (!dedo || e.pointerId !== dedo.id) return;
      if (Math.hypot(e.clientX - dedo.x0, e.clientY - dedo.y0) > 9) dedo.movido = true;
      if (dedo.movido) {
        zoom = null;
        meta.yaw = limitar(meta.yaw + (e.clientX - dedo.x) * 0.0055, -LIM.yaw, LIM.yaw);
        meta.pitch = limitar(meta.pitch + (e.clientY - dedo.y) * 0.004, LIM.abajo, LIM.arriba);
      }
      dedo.x = e.clientX; dedo.y = e.clientY;
    });
    lienzo.addEventListener('pointercancel', () => { dedo = null; });
    lienzo.addEventListener('pointerup', (e) => {
      if (!dedo || e.pointerId !== dedo.id) return;
      const toque = !dedo.movido;
      dedo = null;
      if (toque) tocar(e.clientX, e.clientY);
    });

    function tocar(px, py) {
      const r = lienzo.getBoundingClientRect();
      const p = new T.Vector2(((px - r.left) / r.width) * 2 - 1, -((py - r.top) / r.height) * 2 + 1);
      const rayo = new T.Raycaster();
      rayo.setFromCamera(p, camaraMano);
      const carta = rayo.intersectObjects(cartasMias.filter((c) => c.visible))[0];
      if (carta) return avisos.carta?.(carta.object.userData.i);
      rayo.setFromCamera(p, camara);
      for (let rel = 1; rel < 4; rel++) {
        if (rayo.ray.distanceToPoint(cabezaDe(rel)) < 0.3) return fijarse(zoom === rel ? null : rel);
      }
      if (zoom !== null) fijarse(null);
    }

    // Mirar de cerca a alguien; null vuelve a la vista normal.
    function fijarse(rel) {
      zoom = rel;
      Object.assign(meta, rel === null ? BASE : haciaCabeza(rel));
    }

    function mirarA(rel) {
      zoom = null;
      Object.assign(meta, rel === null ? BASE : haciaCabeza(rel));
      if (rel === null) return;
      meta.pitch = BASE.pitch;
      // En pantalla ancha, mirar a un rival deja a la pareja en el otro lado.
      if (rel !== 2 && apertura === APERTURA.ancha) meta.yaw /= 2;
    }

    function girar(dyaw, dpitch) {
      zoom = null;
      meta.yaw = limitar(meta.yaw + dyaw, -LIM.yaw, LIM.yaw);
      meta.pitch = limitar(meta.pitch + dpitch, LIM.abajo, LIM.arriba);
    }

    function medir() {
      const w = contenedor.clientWidth, h = contenedor.clientHeight;
      if (!w || !h || (w === ancho && h === alto)) return;
      ancho = w; alto = h;
      renderer.setSize(w, h);
      const asp = w / h;
      apertura = asp >= 1.1 ? APERTURA.ancha : APERTURA.alta;
      enviada = { yaw: 9, pitch: 9 }; // que los demás sepan cuánto abarco
      fovBase = T.MathUtils.radToDeg(2 * Math.atan(Math.tan(T.MathUtils.degToRad(apertura / 2)) / asp));
      fovBase = Math.min(fovBase, 70);
      // Con poca altura de visión se mira más al frente para no cortar las cabezas.
      const antes = BASE.pitch;
      BASE.pitch = fovBase < 45 ? -0.12 : -0.2;
      if (meta.pitch === antes) meta.pitch = BASE.pitch;
      camara.aspect = camaraMano.aspect = asp;
      fovMano = limitar(T.MathUtils.radToDeg(2 * Math.atan(0.75 / asp)), 58, 82);
      camaraMano.fov = fovMano;
      camaraMano.updateProjectionMatrix();
    }

    // Posición en pantalla de la cabeza de un asiento, para rótulos y bocadillos.
    const v3 = new T.Vector3();
    function enPantalla(rel, altura = 0.3) {
      v3.copy(cabezaDe(rel));
      v3.y += altura;
      v3.applyMatrix4(camara.matrixWorldInverse);
      const detras = v3.z > -0.05;
      const ladoX = v3.x;
      v3.applyMatrix4(camara.projectionMatrix);
      let x = (v3.x + 1) / 2 * ancho, y = (1 - v3.y) / 2 * alto;
      const fuera = detras || x < 0 || x > ancho;
      if (detras) x = ladoX < 0 ? 0 : ancho;
      return { x, y, fuera };
    }

    let ultimo = performance.now();
    function fotograma(t) {
      if (!vivo) return;
      marco = requestAnimationFrame(fotograma);
      const dt = Math.min(0.1, (t - ultimo) / 1000);
      ultimo = t;
      medir();
      if (!ancho) return;
      const k = 1 - Math.exp(-dt * 11);
      mirada.yaw += (meta.yaw - mirada.yaw) * k;
      mirada.pitch += (meta.pitch - mirada.pitch) * k;
      camara.rotation.set(mirada.pitch, mirada.yaw, 0);
      fov += ((zoom === null ? fovBase : fovBase * 0.62) - fov) * k;
      camara.fov = fov;
      camara.updateProjectionMatrix();
      camara.updateMatrixWorld();

      if (Math.abs(meta.yaw - enviada.yaw) > 0.05 || Math.abs(meta.pitch - enviada.pitch) > 0.08) {
        enviada = { ...meta };
        // El tercer dato es la media anchura de lo que veo, en radianes.
        avisos.mirada?.(meta.yaw, meta.pitch, T.MathUtils.degToRad(apertura / 2));
      }
      if (jugadores[0]) jugadores[0].mirar(meta.yaw, meta.pitch);
      for (const j of jugadores) j.animar(dt, t / 1000);
      const aro = sobre.getObjectByName('turno');
      if (aro) aro.scale.setScalar(1 + Math.sin(t / 220) * 0.08);
      colocarMano(dt);

      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, ancho, alto);
      renderer.clear();
      if (jugadores[0]) jugadores[0].grupo.visible = false;
      renderer.render(escena, camara);
      renderer.clearDepth();
      renderer.render(escenaMano, camaraMano);
      pintarEspejo();
      avisos.fotograma?.(enPantalla);
    }

    function pintarEspejo() {
      const hueco = contenedor.querySelector('.espejo');
      const yo = jugadores[0];
      if (!hueco || !yo || !hueco.offsetWidth) return;
      const a = hueco.getBoundingClientRect(), b = lienzo.getBoundingClientRect();
      const x = a.left - b.left, y = b.bottom - a.bottom, w = a.width, h = a.height;
      yo.grupo.visible = true;
      yo.grupo.updateMatrixWorld(true);
      const centro = yo.cabeza.getWorldPosition(new T.Vector3());
      const frente = new T.Vector3(0, 0, 1).applyQuaternion(yo.cabeza.getWorldQuaternion(new T.Quaternion()));
      frente.y = 0;
      frente.normalize();
      espejo.position.copy(centro).addScaledVector(frente, 1.15);
      espejo.lookAt(centro.x, centro.y - 0.012, centro.z);
      espejo.aspect = w / h;
      espejo.updateProjectionMatrix();
      renderer.setViewport(x, y, w, h);
      renderer.setScissor(x, y, w, h);
      renderer.setScissorTest(true);
      renderer.clear();
      renderer.render(escena, espejo);
      renderer.setScissorTest(false);
      yo.grupo.visible = false;
    }

    sentar(0);
    marco = requestAnimationFrame(fotograma);

    return {
      poner,
      gesto: (rel, nombre) => jugadores[rel]?.gesto(nombre),
      mirada: (rel, yaw, pitch) => jugadores[rel]?.mirar(yaw, pitch),
      mirarA, fijarse, girar,
      mirandoA: () => ({ ...meta, zoom }),
      destruir() {
        vivo = false;
        cancelAnimationFrame(marco);
        renderer.dispose();
        lienzo.remove();
      },
    };
  }

  g.MESA = { crear };
})(window);
