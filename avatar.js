// Los jugadores en 3D: cuerpo, cara y gestos.
(function (g) {
  const T = g.THREE;
  const R = 0.2; // radio de la cabeza

  const ASPECTOS = [
    { piel: '#e8b48c', pelo: '#2b2b2b', camisa: '#2f5d8a', boina: true },
    { piel: '#f1c7a5', pelo: '#6b4423', camisa: '#8a2f3b', gafas: true },
    { piel: '#f3c9ae', pelo: '#b5471d', camisa: '#2e6b4a', melena: true },
    { piel: '#c98e66', pelo: '#d8d4cc', camisa: '#7a5a9c', calvo: true },
  ];

  // Qué hace la cara con cada gesto. Los que no aparecen quedan a cero.
  const GESTOS = {
    dosReyes: { morder: 1 },
    tresReyes: { torcer: 1 },
    dosAses: { lengua: 1 },
    tresAses: { lengua: 1, lado: 1 },
    duples: { cejas: 1 },
    treintaUna: { guinoD: 1, sonrisa: 0.4 },
    treinta: { hombros: 1, fruncir: 0.35 },
    ciego: { guinoD: 1, guinoI: 1 },
    guinoI: { guinoI: 1, sonrisa: 0.4 },
    sonrisa: { sonrisa: 1 },
    enfado: { sonrisa: -1, ceno: 1 },
    mofletes: { inflar: 1, fruncir: 0.7 },
    si: { asentir: 1 },
    no: { negar: 1 },
  };
  const CERO = { guinoI: 0, guinoD: 0, cejas: 0, ceno: 0, morder: 0, torcer: 0, lengua: 0, lado: 0, sonrisa: 0, fruncir: 0, inflar: 0, hombros: 0, asentir: 0, negar: 0 };

  const materiales = {};
  const mat = (color, extra) => {
    const k = color + JSON.stringify(extra || '');
    return (materiales[k] ||= new T.MeshStandardMaterial({ color, roughness: 0.75, ...extra }));
  };

  function pieza(padre, geo, material, x = 0, y = 0, z = 0) {
    const m = geo.isObject3D ? geo : new T.Mesh(geo, material);
    m.position.set(x, y, z);
    padre.add(m);
    return m;
  }
  const bola = (r, a = 24, b = 16) => new T.SphereGeometry(r, a, b);
  const capsula = (r, largo) => new T.CapsuleGeometry(r, largo, 4, 12);

  // Un cilindro redondeado entre dos puntos.
  function hueso(padre, a, b, r, material) {
    const va = new T.Vector3(...a), vb = new T.Vector3(...b);
    const d = vb.clone().sub(va);
    const m = pieza(padre, capsula(r, d.length()), material);
    m.position.copy(va).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    return m;
  }

  // Profundidad de la superficie de la cara en (x, y).
  const cara = (x, y) => R * 0.95 * Math.sqrt(Math.max(0, 1 - (x / R) ** 2 - (y / (R * 1.15)) ** 2));

  function crear(n) {
    const a = ASPECTOS[n % 4];
    const piel = mat(a.piel), pelo = mat(a.pelo, { roughness: 0.95 }), camisa = mat(a.camisa);
    const oscuro = mat('#1c120d'), blanco = mat('#f7f4ee', { roughness: 0.35 }), labio = mat('#a3343c', { roughness: 0.5 });
    const grupo = new T.Group();

    // Cuerpo
    pieza(grupo, new T.CylinderGeometry(0.19, 0.24, 0.55, 20), camisa, 0, 0.73, -0.02).scale.z = 0.72;
    const hombros = new T.Group();
    grupo.add(hombros);
    const torax = pieza(hombros, capsula(0.11, 0.26), camisa, 0, 0.98, -0.02);
    torax.rotation.z = Math.PI / 2;
    torax.scale.z = 0.85;
    pieza(grupo, new T.CylinderGeometry(0.065, 0.075, 0.14, 16), piel, 0, 1.08, 0);
    for (const s of [-1, 1]) {
      hueso(hombros, [s * 0.23, 0.98, -0.02], [s * 0.3, 0.8, 0.08], 0.055, camisa);
      hueso(hombros, [s * 0.3, 0.8, 0.08], [s * 0.1, 0.82, 0.3], 0.045, camisa);
      pieza(hombros, bola(0.05), piel, s * 0.075, 0.83, 0.32).scale.set(1, 0.8, 0.9);
    }
    // Las cartas que sostiene, vistas por detrás.
    const abanico = new T.Group();
    abanico.position.set(0, 0.87, 0.34);
    abanico.rotation.x = -0.25;
    hombros.add(abanico);

    // Cabeza
    const cabeza = new T.Group();
    cabeza.position.set(0, 1.29, 0.02);
    cabeza.rotation.order = 'YXZ';
    grupo.add(cabeza);
    pieza(cabeza, bola(R, 40, 30), piel).scale.set(1, 1.15, 0.95);
    for (const s of [-1, 1]) pieza(cabeza, bola(0.045), piel, s * R * 0.99, 0, -0.01).scale.set(0.5, 1, 0.8);
    const nariz = pieza(cabeza, bola(0.033), mat(a.piel, { roughness: 0.6 }), 0, -0.012, cara(0, -0.012) + 0.004);
    nariz.scale.set(0.9, 1.15, 1);

    // Pelo
    const casquete = (r, hasta) => new T.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, hasta);
    if (a.boina) {
      const b = pieza(cabeza, bola(R * 1.08), mat('#191919', { roughness: 1 }), 0, 0.19, -0.015);
      b.scale.set(1.08, 0.36, 1.05);
      b.rotation.z = -0.12;
      pieza(cabeza, capsula(0.008, 0.03), mat('#191919'), -0.02, 0.275, -0.015);
      pieza(cabeza, casquete(R * 1.03, 1.9), pelo, 0, 0.0, -0.025).rotation.x = -0.95;
    } else if (a.calvo) {
      for (const s of [-1, 1]) pieza(cabeza, bola(0.075), pelo, s * 0.165, 0.03, -0.07).scale.set(0.6, 1.2, 1.1);
      pieza(cabeza, bola(0.14), pelo, 0, -0.02, -0.09).scale.set(1.25, 0.8, 0.8);
      for (const s of [-1, 1]) pieza(cabeza, capsula(0.018, 0.07), pelo, s * 0.178, -0.03, 0.045);
    } else {
      const c = pieza(cabeza, casquete(R * 1.06, 1.3), pelo, 0, 0.012, -0.012);
      c.scale.set(1.02, 1.17, 1);
      c.rotation.x = -0.42;
      if (a.melena) {
        for (const s of [-1, 1]) hueso(cabeza, [s * 0.18, 0.08, -0.05], [s * 0.19, -0.2, -0.04], 0.06, pelo);
        pieza(cabeza, bola(0.18), pelo, 0, -0.05, -0.09).scale.set(1.15, 1.35, 0.7);
        for (const s of [-1, 1]) pieza(cabeza, bola(0.016), mat('#e8b54a', { metalness: 0.6, roughness: 0.3 }), s * 0.203, -0.055, 0);
      } else pieza(cabeza, bola(R * 0.98), pelo, 0, 0.03, -0.035).scale.set(1.04, 1.05, 0.95);
    }

    // Ojos
    const ojos = [-1, 1].map((s) => {
      const x = s * 0.072, y = 0.045;
      const ojo = new T.Group();
      ojo.position.set(x, y, cara(x, y) - 0.008);
      cabeza.add(ojo);
      pieza(ojo, bola(0.038), blanco).scale.z = 0.55;
      pieza(ojo, bola(0.017), mat(n % 2 ? '#2f5c7a' : '#4a2c17', { roughness: 0.2 }), 0, 0, 0.018).scale.z = 0.5;
      pieza(ojo, bola(0.008), oscuro, 0, 0, 0.027).scale.z = 0.5;
      const parpado = new T.Group();
      parpado.scale.z = 0.72;
      ojo.add(parpado);
      const tapa = pieza(parpado, casquete(0.043, Math.PI / 2), piel);
      const raya = pieza(ojo, new T.TorusGeometry(0.036, 0.0065, 6, 24, Math.PI * 0.8), oscuro, 0, 0.018, 0.033);
      raya.rotation.z = Math.PI * 1.1;
      raya.visible = false;
      return { tapa, raya };
    });
    if (a.gafas) {
      const montura = mat('#222', { metalness: 0.5, roughness: 0.3 });
      for (const s of [-1, 1]) {
        pieza(cabeza, new T.TorusGeometry(0.052, 0.005, 8, 32), montura, s * 0.074, 0.045, 0.215);
        hueso(cabeza, [s * 0.125, 0.055, 0.21], [s * 0.2, 0.04, 0.02], 0.005, montura);
      }
      hueso(cabeza, [-0.024, 0.055, 0.215], [0.024, 0.055, 0.215], 0.005, montura);
    }

    // Cejas y arrugas de la frente
    const cejas = [-1, 1].map((s) => {
      const x = s * 0.075, y = 0.108;
      const m = pieza(cabeza, capsula(0.009, 0.055), mat(a.calvo ? '#aaa59c' : a.pelo), x, y, cara(x, y) + 0.008);
      return { m, s, x, y };
    });
    const arrugas = new T.Group();
    cabeza.add(arrugas);
    for (const y of [0.178, 0.198]) {
      const c = new T.CatmullRomCurve3([-0.08, -0.04, 0, 0.04, 0.08].map((x, i) => new T.Vector3(x, y + (i % 2 ? 0.005 : 0), cara(x, y) + 0.004)));
      pieza(arrugas, new T.TubeGeometry(c, 20, 0.0028, 5), mat('#7d4a36'));
    }

    // Boca
    const hueco = pieza(cabeza, bola(1), mat('#3a0d12'));
    const arriba = pieza(cabeza, new T.BufferGeometry(), labio);
    const abajo = pieza(cabeza, new T.BufferGeometry(), labio);
    const dientes = pieza(cabeza, new T.Group(), undefined);
    for (const s of [-1, 1]) pieza(dientes, new T.BoxGeometry(0.031, 0.03, 0.012), blanco, s * 0.0174, 0, 0);
    const lengua = pieza(cabeza, capsula(0.024, 0.04), mat('#e8677a', { roughness: 0.45 }));
    const mofletes = [-1, 1].map((s) => pieza(cabeza, bola(0.062), piel, s * 0.11, -0.06, 0.115));

    function boca(v) {
      const Y = -0.09;
      const ancho = 0.062 * (1 - 0.62 * v.fruncir);
      const abre = 0.008 * v.lengua + 0.006 * v.morder;
      const punto = (u, sup) => {
        const x = u * ancho + v.torcer * 0.038;
        let y = Y + v.sonrisa * 0.034 * (u * u - 0.35) + v.torcer * (u * 0.034 + 0.008);
        const arco = 1 - u * u;
        if (sup) y += 0.008 * arco * (1 + v.fruncir) + abre * arco + v.morder * 0.01 * arco;
        else y -= 0.009 * arco * (1 + v.fruncir) + abre * arco - v.morder * 0.016 * arco;
        const z = cara(x, y) + 0.008 + v.fruncir * 0.02 - (sup ? 0 : v.morder * 0.01);
        return new T.Vector3(x, y, z);
      };
      for (const [m, sup] of [[arriba, true], [abajo, false]]) {
        const curva = new T.CatmullRomCurve3([-1, -0.66, -0.33, 0, 0.33, 0.66, 1].map((u) => punto(u, sup)));
        m.geometry.dispose();
        m.geometry = new T.TubeGeometry(curva, 24, 0.0105 + v.fruncir * 0.008, 8);
      }
      const cx = v.torcer * 0.038, cy = Y + v.sonrisa * -0.012 + v.torcer * 0.008;
      hueco.position.set(cx, cy, cara(cx, cy) - 0.002);
      hueco.scale.set(ancho * 0.85, Math.max(0.001, abre + v.fruncir * 0.008), 0.008);
      dientes.visible = v.morder > 0.05;
      dientes.scale.setScalar(Math.max(0.01, v.morder));
      dientes.position.set(cx, Y + 0.004, cara(0, Y) + 0.016);
      lengua.visible = v.lengua > 0.05;
      const lx = v.lado * 0.052;
      lengua.scale.set(Math.max(0.01, v.lengua), Math.max(0.01, v.lengua), 0.45);
      lengua.position.set(lx, Y - 0.028 * v.lengua, cara(lx, Y - 0.028) + 0.022 * v.lengua);
      lengua.rotation.set(-0.35, 0, v.lado * 0.85);
    }

    let meta = { ...CERO };
    const ahora = { ...CERO };
    let firma = '';
    const mirada = { x: 0, y: 0 };
    const metaMirada = { x: 0, y: 0 };

    function animar(dt, t) {
      const k = 1 - Math.exp(-dt * 16);
      for (const p in ahora) ahora[p] += (meta[p] - ahora[p]) * k;
      mirada.x += (metaMirada.x - mirada.x) * k * 0.5;
      mirada.y += (metaMirada.y - mirada.y) * k * 0.5;
      cabeza.rotation.y = mirada.y + ahora.negar * Math.sin(t * 11) * 0.35;
      cabeza.rotation.x = mirada.x + ahora.asentir * Math.sin(t * 11) * 0.22 + ahora.hombros * 0.06;
      cabeza.rotation.z = ahora.torcer * -0.08 + ahora.hombros * 0.14;
      cabeza.position.y = 1.29 - ahora.hombros * 0.025 + Math.sin(t * 1.6 + n * 2) * 0.003;
      hombros.position.y = ahora.hombros * 0.14;

      const parpadeo = (t + n * 1.37) % 4.3 < 0.11 ? 1 : 0;
      [ahora.guinoI, ahora.guinoD].forEach((c, i) => {
        // ojos[0] está a la izquierda de quien mira: es el ojo derecho del jugador.
        const o = ojos[i === 0 ? 1 : 0];
        const cierre = Math.max(c, parpadeo);
        o.tapa.rotation.x = -1.0 + cierre * 2.6;
        o.raya.visible = c > 0.6;
      });
      for (const c of cejas) {
        const guino = c.s < 0 ? ahora.guinoD : ahora.guinoI;
        c.m.position.y = c.y + ahora.cejas * 0.048 - guino * 0.012;
        c.m.rotation.z = Math.PI / 2 - c.s * (ahora.cejas * 0.18 - ahora.ceno * 0.4);
      }
      arrugas.visible = ahora.cejas > 0.5;
      nariz.position.x = ahora.torcer * 0.012;
      mofletes.forEach((m) => {
        m.visible = ahora.inflar > 0.05;
        m.scale.setScalar(Math.max(0.01, ahora.inflar) * 1.15);
      });
      const nueva = [ahora.morder, ahora.torcer, ahora.lengua, ahora.lado, ahora.sonrisa, ahora.fruncir].map((x) => x.toFixed(2)).join();
      if (nueva !== firma) { firma = nueva; boca(ahora); }
    }
    animar(1, 0);

    return {
      grupo, cabeza, abanico, animar,
      gesto(nombre) { meta = { ...CERO, ...(GESTOS[nombre] || {}) }; },
      // yaw y pitch de la cámara de quien juega.
      mirar(yaw, pitch) {
        metaMirada.y = Math.max(-1.25, Math.min(1.25, yaw));
        metaMirada.x = Math.max(-0.2, Math.min(0.3, -(pitch + 0.16) * 0.6));
      },
    };
  }

  g.AVATAR = { crear, mat, pieza, hueso };
})(window);
