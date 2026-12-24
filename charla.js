// Chat de texto y de voz entre las personas de la mesa.
// El texto va por el canal de mensajes de la sala. La voz va directa de un móvil a otro (WebRTC);
// por el canal de la sala solo se intercambian los datos para encontrarse.
(function (g) {
  const STUN = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
  const hex = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const yoId = hex();

  let mesa = null;   // lo que da la aplicación: enviar, quien, nombreDe, avisar, alMensaje
  let mensajes = [];
  let sinLeer = 0;
  let panel = null;

  // ---------- Texto ----------
  function apuntar(nombre, texto, mio) {
    mensajes.push({ nombre, texto, mio });
    if (mensajes.length > 60) mensajes.shift();
    if (!panel && !mio) sinLeer++;
    pintarLista();
    pintar();
  }

  function pintarLista() {
    const lista = panel?.querySelector('.mensajes');
    if (!lista) return;
    lista.textContent = '';
    if (!mensajes.length) lista.textContent = 'Todavía no ha escrito nadie.';
    for (const m of mensajes) {
      const p = document.createElement('p');
      if (m.mio) p.className = 'mio';
      const quien = document.createElement('b');
      quien.textContent = m.mio ? 'Tú: ' : `${m.nombre}: `;
      p.append(quien, m.texto);
      lista.appendChild(p);
    }
    lista.scrollTop = lista.scrollHeight;
  }

  function escribir(texto) {
    const t = texto.trim().slice(0, 140);
    const yo = mesa?.quien();
    if (!t || !yo) return;
    mesa.enviar({ chat: t, de: yoId, s: yo.s });
    apuntar(yo.nombre, t, true);
  }

  function abrirChat() {
    if (panel) return cerrarChat();
    panel = document.createElement('div');
    panel.className = 'chat';
    panel.innerHTML = `<div class="titulo"><b>Chat de la mesa</b><button type="button" class="suave" aria-label="Cerrar">✕</button></div>
      <div class="mensajes"></div>
      <form><input maxlength="140" placeholder="Escribe aquí" autocomplete="off" enterkeyhint="send"><button>Enviar</button></form>`;
    panel.querySelector('.titulo button').onclick = cerrarChat;
    panel.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      const caja = panel.querySelector('input');
      escribir(caja.value);
      caja.value = '';
      caja.focus();
    };
    document.body.appendChild(panel);
    sinLeer = 0;
    pintarLista();
    pintar();
  }

  function cerrarChat() {
    panel?.remove();
    panel = null;
  }

  // ---------- Voz ----------
  let micro = null;      // MediaStream propio; null si solo escucho
  let enVoz = false;
  let entrando = false;
  let callado = false;
  let reloj = null;
  const pares = new Map(); // id del otro -> {pc, audio, nacido, s}

  const enviarVoz = (tipo, para, extra) => {
    const yo = mesa?.quien();
    if (yo) mesa.enviar({ voz: tipo, de: yoId, para, s: yo.s, ...extra });
  };

  function colgar(id) {
    const par = pares.get(id);
    if (!par) return;
    pares.delete(id);
    par.pc.close();
    par.audio.remove();
    pintar();
  }

  function sano(id) {
    const par = pares.get(id);
    if (!par) return false;
    const e = par.pc.connectionState;
    return e === 'connected' || (e !== 'failed' && e !== 'closed' && Date.now() - par.nacido < 12000);
  }

  function nuevoPar(id, s) {
    colgar(id);
    // Quien recarga vuelve con otro identificador: se suelta la conexión vieja de ese asiento.
    for (const [otro, p] of pares) if (p.s === s) colgar(otro);
    const pc = new RTCPeerConnection({ iceServers: STUN });
    const audio = document.createElement('audio');
    audio.autoplay = true;
    document.body.appendChild(audio);
    pc.ontrack = (e) => {
      audio.srcObject = e.streams[0] || new MediaStream([e.track]);
      audio.play().catch(() => {});
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' && pares.get(id)?.pc === pc) colgar(id); // el aviso periódico lo reintenta
      else pintar();
    };
    pares.set(id, { pc, audio, s, nacido: Date.now() });
    return pc;
  }

  // Se manda todo de una vez, cuando ya se conocen las direcciones posibles.
  function completa(pc) {
    return new Promise((ok) => {
      if (pc.iceGatheringState === 'complete') return ok();
      const fin = () => { if (pc.iceGatheringState === 'complete') ok(); };
      pc.addEventListener('icegatheringstatechange', fin);
      setTimeout(ok, 2500);
    });
  }

  async function ofrecer(id, s) {
    const pc = nuevoPar(id, s);
    if (micro) for (const t of micro.getTracks()) pc.addTrack(t, micro);
    else pc.addTransceiver('audio', { direction: 'recvonly' });
    await pc.setLocalDescription(await pc.createOffer());
    await completa(pc);
    if (pares.get(id)?.pc === pc) enviarVoz('oferta', id, { sdp: pc.localDescription.sdp });
  }

  async function responder(id, s, sdp) {
    const pc = nuevoPar(id, s);
    await pc.setRemoteDescription({ type: 'offer', sdp });
    if (micro) for (const t of micro.getTracks()) pc.addTrack(t, micro);
    await pc.setLocalDescription(await pc.createAnswer());
    await completa(pc);
    if (pares.get(id)?.pc === pc) enviarVoz('respuesta', id, { sdp: pc.localDescription.sdp });
  }

  async function recibirVoz(m) {
    if (!enVoz || (m.para && m.para !== yoId)) return;
    const id = m.de;
    if (m.voz === 'adios') return colgar(id);
    // Para no llamarse a la vez, siempre ofrece quien tiene el identificador mayor.
    if (m.voz === 'hola' || m.voz === 'aqui') {
      if (sano(id)) return;
      if (yoId > id) await ofrecer(id, m.s);
      else if (m.voz === 'hola') enviarVoz('aqui', id);
    } else if (m.voz === 'oferta' && typeof m.sdp === 'string') await responder(id, m.s, m.sdp);
    else if (m.voz === 'respuesta' && typeof m.sdp === 'string') {
      const pc = pares.get(id)?.pc;
      if (pc?.signalingState === 'have-local-offer') await pc.setRemoteDescription({ type: 'answer', sdp: m.sdp });
    }
  }

  async function entrarVoz() {
    if (enVoz || entrando) return;
    if (!g.RTCPeerConnection) return mesa?.avisar('Este navegador no permite el chat de voz');
    entrando = true;
    const para = mesa;
    let pista = null;
    try {
      pista = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch {
      mesa?.avisar('Sin permiso de micrófono: podrás oír, pero no hablar');
    }
    entrando = false;
    if (mesa !== para) return pista?.getTracks().forEach((t) => t.stop()); // se ha ido de la mesa
    micro = pista;
    enVoz = true;
    callado = !micro;
    enviarVoz('hola');
    reloj = setInterval(() => enviarVoz('hola'), 5000);
    pintar();
  }

  function salirVoz() {
    if (!enVoz) return;
    enviarVoz('adios');
    enVoz = false;
    clearInterval(reloj);
    for (const id of [...pares.keys()]) colgar(id);
    micro?.getTracks().forEach((t) => t.stop());
    micro = null;
    pintar();
  }

  function botonVoz() {
    if (!enVoz) return entrarVoz();
    if (!micro) return salirVoz();
    callado = !callado;
    micro.getTracks().forEach((t) => { t.enabled = !callado; });
    pintar();
  }

  // ---------- Botones ----------
  // Cualquier elemento con data-charla="chat|voz|colgar" sirve de botón, se pinte cuando se pinte.
  function pintar() {
    const oyendo = [...pares.values()].filter((p) => p.pc.connectionState === 'connected').length;
    for (const b of document.querySelectorAll('[data-charla]')) {
      const tipo = b.dataset.charla;
      const corto = b.classList.contains('corto');
      let icono, texto;
      if (tipo === 'chat') {
        icono = sinLeer ? `💬 ${sinLeer}` : '💬';
        texto = 'Chat';
        b.classList.toggle('avisa', sinLeer > 0);
      } else if (tipo === 'voz') {
        icono = !enVoz ? '🎙️' : !micro ? '🎧' : callado ? '🔇' : '🎤';
        if (enVoz && oyendo) icono += ` ${oyendo}`;
        texto = !enVoz ? 'Entrar a la voz' : !micro ? 'Solo escuchas' : callado ? 'Micro apagado' : 'Micro abierto';
        b.classList.toggle('abierto', enVoz && !callado);
      } else {
        b.hidden = !enVoz;
        continue;
      }
      b.textContent = corto ? icono : `${icono} ${texto}`;
      b.title = texto;
    }
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-charla]');
    if (!b || !mesa) return;
    if (b.dataset.charla === 'chat') abrirChat();
    else if (b.dataset.charla === 'voz') botonVoz();
    else salirVoz();
  });

  g.addEventListener('pagehide', salirVoz);

  g.CHARLA = {
    iniciar(datos) { mesa = datos; pintar(); },
    pintar,
    recibir(m) {
      if (!mesa || typeof m.de !== 'string' || !/^[0-9a-f]{16}$/.test(m.de) || m.de === yoId) return;
      if (![0, 1, 2, 3].includes(m.s) || !mesa.quien()) return;
      if (typeof m.chat === 'string') {
        const nombre = mesa.nombreDe(m.s);
        const texto = m.chat.trim().slice(0, 140);
        if (!nombre || !texto) return; // solo quien está sentado
        apuntar(nombre, texto, false);
        if (!panel) mesa.alMensaje(m.s, nombre, texto);
      } else if (typeof m.voz === 'string' && mesa.nombreDe(m.s)) recibirVoz(m).catch(() => colgar(m.de));
    },
    cerrar() {
      salirVoz();
      cerrarChat();
      mensajes = [];
      sinLeer = 0;
      mesa = null;
    },
    estado: () => ({ enVoz, micro: !!micro, callado, pares: [...pares.values()].map((p) => p.pc) }),
  };
})(window);
