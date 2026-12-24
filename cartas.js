// Baraja española dibujada con canvas.
(function (g) {
  const W = 220, H = 340;
  const PALOS = ['oros', 'copas', 'espadas', 'bastos'];
  const TINTA = ['#a86a00', '#b3261e', '#1d5f9e', '#2e7031'];
  const cache = {};

  function lienzo() {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    return c;
  }

  function caja(x, y, w, h, r, ctx) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  // Un símbolo del palo centrado en (x, y) con tamaño t.
  function simbolo(ctx, palo, x, y, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(t / 100, t / 100);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#3a2a10';
    const pinta = (color) => { ctx.fillStyle = color; ctx.fill(); ctx.stroke(); };
    if (palo === 0) {
      ctx.beginPath(); ctx.arc(0, 0, 46, 0, 7); pinta('#f2b417');
      ctx.beginPath(); ctx.arc(0, 0, 32, 0, 7); pinta('#ffd95a');
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.ellipse(Math.cos(i * Math.PI / 4) * 15, Math.sin(i * Math.PI / 4) * 15, 9, 5, i * Math.PI / 4, 0, 7);
        pinta('#e08a10');
      }
      ctx.beginPath(); ctx.arc(0, 0, 8, 0, 7); pinta('#c0392b');
    } else if (palo === 1) {
      ctx.beginPath();
      ctx.moveTo(-36, -44); ctx.lineTo(36, -44); ctx.bezierCurveTo(36, -2, 16, 8, 7, 10);
      ctx.lineTo(7, 28); ctx.lineTo(28, 46); ctx.lineTo(-28, 46); ctx.lineTo(-7, 28); ctx.lineTo(-7, 10);
      ctx.bezierCurveTo(-16, 8, -36, -2, -36, -44); ctx.closePath(); pinta('#d63a2f');
      ctx.fillStyle = '#f2b417'; ctx.fillRect(-36, -44, 72, 11); ctx.strokeRect(-36, -44, 72, 11);
      ctx.beginPath(); ctx.arc(0, -16, 9, 0, 7); pinta('#f2b417');
    } else if (palo === 2) {
      ctx.beginPath();
      ctx.moveTo(0, -50); ctx.lineTo(10, -36); ctx.lineTo(8, 18); ctx.lineTo(-8, 18); ctx.lineTo(-10, -36);
      ctx.closePath(); pinta('#9fc7e8');
      ctx.beginPath(); ctx.roundRect(-28, 17, 56, 10, 5); pinta('#f2b417');
      ctx.beginPath(); ctx.roundRect(-6, 27, 12, 17, 3); pinta('#7a2e20');
      ctx.beginPath(); ctx.arc(0, 47, 7, 0, 7); pinta('#f2b417');
    } else {
      ctx.rotate(0.12);
      ctx.beginPath();
      ctx.moveTo(-8, 48); ctx.lineTo(-17, -34); ctx.quadraticCurveTo(0, -56, 17, -34); ctx.lineTo(8, 48);
      ctx.closePath(); pinta('#8a5a28');
      for (const [x2, y2, a] of [[-18, -18, -0.7], [18, -2, 0.7], [-14, 18, -0.7]]) {
        ctx.beginPath(); ctx.ellipse(x2, y2, 12, 6, a, 0, 7); pinta('#4c9a3f');
      }
    }
    ctx.restore();
  }

  const PIPS = {
    1: [[0, 0]], 2: [[0, -1], [0, 1]], 3: [[0, -1], [0, 0], [0, 1]],
    4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
    6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
    7: [[-1, -1], [1, -1], [0, -0.5], [-1, 0], [1, 0], [-1, 1], [1, 1]],
  };

  // Sota, caballo y rey.
  function figura(ctx, n, palo) {
    const color = TINTA[palo];
    const ovalo = (x, y, rx, ry, c) => {
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fillStyle = c; ctx.fill(); ctx.stroke();
    };
    const forma = (puntos, c) => {
      ctx.beginPath();
      puntos.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.stroke();
    };
    ctx.lineWidth = 3; ctx.strokeStyle = '#3a2a10'; ctx.lineJoin = 'round';
    ctx.fillStyle = '#f7ecd0'; ctx.fillRect(42, 62, 136, 216); ctx.strokeRect(42, 62, 136, 216);
    let x = 110, y = 122;
    if (n === 11) {
      y = 108;
      // caballo
      ovalo(108, 212, 46, 28, '#a9713f');
      for (const px of [72, 92, 122, 142]) forma([[px - 6, 225], [px + 6, 225], [px + 4, 272], [px - 6, 272]], '#a9713f');
      forma([[132, 200], [154, 140], [172, 150], [168, 172], [155, 170], [150, 215]], '#a9713f');
      forma([[154, 142], [155, 126], [165, 145]], '#a9713f');
      forma([[136, 196], [152, 146], [146, 142], [126, 190]], '#4a2c14');
      forma([[64, 206], [46, 250], [58, 252], [72, 222]], '#4a2c14');
      ovalo(162, 155, 3, 3, '#201208');
      x = 98;
    }
    const pies = n === 11 ? 200 : 266;
    if (n !== 11) {
      forma([[x - 24, 215], [x - 6, 215], [x - 10, pies], [x - 28, pies]], '#5b3a82');
      forma([[x + 6, 215], [x + 24, 215], [x + 28, pies], [x + 10, pies]], '#5b3a82');
    }
    forma(n === 12
      ? [[x - 28, y + 26], [x + 28, y + 26], [x + 48, 250], [x - 48, 250]]
      : [[x - 26, y + 26], [x + 26, y + 26], [x + 32, n === 11 ? 198 : 222], [x - 32, n === 11 ? 198 : 222]], color);
    forma([[x - 8, y + 28], [x + 8, y + 28], [x + 8, y + 82], [x - 8, y + 82]], '#f2b417');
    ovalo(x, y, 24, 27, '#f0c29a');
    ovalo(x - 9, y - 4, 2.5, 3, '#201208');
    ovalo(x + 9, y - 4, 2.5, 3, '#201208');
    ctx.beginPath(); ctx.arc(x, y + 7, 8, 0.3, Math.PI - 0.3); ctx.stroke();
    if (n === 12) {
      forma([[x - 22, y + 8], [x - 10, y + 17], [x, y + 13], [x + 10, y + 17], [x + 22, y + 8], [x + 12, y + 44], [x, y + 36], [x - 12, y + 44]], '#e8e4da');
      forma([[x - 28, y - 18], [x - 30, y - 50], [x - 14, y - 34], [x, y - 56], [x + 14, y - 34], [x + 30, y - 50], [x + 28, y - 18]], '#f2b417');
      ovalo(x, y - 28, 5, 5, '#c0392b');
    } else {
      forma([[x - 30, y - 16], [x - 20, y - 36], [x + 16, y - 40], [x + 32, y - 16]], color);
      forma([[x + 16, y - 36], [x + 40, y - 52], [x + 30, y - 28]], '#e8e4da');
    }
    simbolo(ctx, palo, n === 11 ? 72 : 152, n === 11 ? 98 : 190, n === 11 ? 46 : 52);
  }

  function frente(carta) {
    if (cache[carta]) return cache[carta];
    const n = g.JUEGO.numero(carta), p = g.JUEGO.palo(carta);
    const c = lienzo(), ctx = c.getContext('2d');
    ctx.fillStyle = '#fffaea'; caja(0, 0, W, H, 18, ctx); ctx.fill();
    ctx.strokeStyle = '#b9a67c'; ctx.lineWidth = 4; caja(3, 3, W - 6, H - 6, 16, ctx); ctx.stroke();
    // Marco con «pintas»: oros ninguna, copas una, espadas dos, bastos tres.
    ctx.strokeStyle = TINTA[p]; ctx.lineWidth = 3;
    for (const y of [14, H - 14]) {
      ctx.beginPath();
      let x = 56;
      const tramo = (W - 112) / (p + 1);
      for (let i = 0; i <= p; i++) { ctx.moveTo(x + (i ? 6 : 0), y); x += tramo; ctx.lineTo(x - (i < p ? 6 : 0), y); }
      ctx.stroke();
    }
    ctx.fillStyle = TINTA[p];
    ctx.font = '900 46px Georgia, serif';
    ctx.textAlign = 'center';
    for (const vuelta of [0, 1]) {
      ctx.save();
      if (vuelta) { ctx.translate(W, H); ctx.rotate(Math.PI); }
      ctx.fillText(n, 33, 52);
      simbolo(ctx, p, 33, 74, 30);
      ctx.restore();
    }
    if (n >= 10) figura(ctx, n, p);
    else {
      const t = n === 1 ? 130 : n <= 3 ? 66 : n <= 5 ? 58 : 48;
      for (const [dx, dy] of PIPS[n]) simbolo(ctx, p, W / 2 + dx * (n === 1 ? 0 : 36), H / 2 + dy * 92, t);
    }
    return (cache[carta] = c);
  }

  function dorso() {
    if (cache.dorso) return cache.dorso;
    const c = lienzo(), ctx = c.getContext('2d');
    ctx.fillStyle = '#fffaea'; caja(0, 0, W, H, 18, ctx); ctx.fill();
    ctx.save(); caja(14, 14, W - 28, H - 28, 10, ctx); ctx.clip();
    ctx.fillStyle = '#8d2027'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#e8b54a'; ctx.lineWidth = 3;
    for (let i = -H; i < W + H; i += 28) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + H, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i - H, H); ctx.stroke();
    }
    ctx.restore();
    simbolo(ctx, 0, W / 2, H / 2, 90);
    return (cache.dorso = c);
  }

  const imagen = (carta) => (cache['url' + carta] ||= frente(carta).toDataURL());
  const nombre = (carta) => `${g.JUEGO.numero(carta)} de ${PALOS[g.JUEGO.palo(carta)]}`;

  g.CARTAS = { frente, dorso, imagen, nombre };
})(window);
