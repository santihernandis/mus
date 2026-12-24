# 🃏 Mus con señas

Mus online en primera persona para 4 (dos parejas), cada cual con su móvil u ordenador. Tus cartas
en la mano, los otros tres sentados a tu mesa en 3D y un panel para hacer señas con la cara. Sin registro:
se entra con un código de cinco letras.

**Jugar:** https://santihernandis.github.io/mus/

## Cómo se juega
1. Una persona pulsa **Jugar con amigos**.
2. Las demás abren el enlace, escanean el QR o escriben el código.
3. Cada cual elige sitio (pareja A o B). Si sois menos de cuatro, el anfitrión puede llenar los huecos con
   bots (todos a la vez o uno a uno) y después pulsa **Empezar**.

**Para jugar a solas:** pulsa **Jugar contra bots** (tu pareja también es un bot). Si alguien entra con el
código, ocupa el sitio de un bot.

Nunca caben los dos rivales en pantalla: en una ancha (ordenador o móvil tumbado) se ven tu pareja y uno de
ellos; con el móvil en vertical, una sola cara. Por ahí se cuelan las señas. Los bots juegan igual: esperan a que no les miren y solo ven las señas que tienen delante.

**Charla:** en la sala y en la mesa hay **chat de texto** (💬) y **chat de voz** (🎙️; un toque entra, otro
apaga o enciende el micro; para colgar, menú ☰). La voz va directa entre los móviles, así que quienes hablan
ven la dirección IP del otro. No hay servidor de relevo (TURN): en algunas redes móviles puede no conectar.

**Pantalla completa:** botón **⛶** (Firefox, Chrome y la mayoría). En iPhone no existe: usa
**Compartir → Añadir a pantalla de inicio** y abre el juego desde el icono.

En la mesa: arrastra para girar la cabeza, toca a alguien para mirarle de cerca, toca tus cartas para
descartarte y usa los botones de abajo para hacer señas. Las ve cualquiera que te esté mirando.

| Seña | Significa |
|---|---|
| Morderse el labio de abajo por el centro | 2 reyes |
| Morderse el labio por un lado | 3 reyes |
| Sacar la lengua por el centro | 2 chicas |
| Sacar la lengua por un lado | 3 chicas |
| Levantar las cejas | Duples |
| Guiñar un ojo | 31 |
| Cerrar los dos ojos | Nada |
| Lanzar un beso | Solomillo (31 con tres reyes y una chica) |

Reglas: 8 o 4 reyes, juegos a 40 o 30 piedras, a 1, 2 o 3 juegos. Sin «mus corrido».

## Cómo funciona
- Web estática. El móvil del anfitrión guarda la partida y aplica las reglas.
- Los móviles se comunican por un servidor MQTT público y gratuito (EMQX; si no responde, HiveMQ).
  No tiene garantías de servicio.
- El anfitrión debe tener el juego abierto en pantalla. Si bloquea el móvil o recarga, la partida sigue al volver.
- Los mensajes de la partida y el chat de texto no van cifrados de extremo a extremo. Es un juego entre amigos: quien sepa programar y tenga el código
  de la mesa podría ver cartas ajenas.

## Desarrollo
`node --test` prueba las reglas (`juego.js`). Para probar sin el servidor público, levanta un broker MQTT
por WebSocket en local y abre la web con `?servidor=ws://localhost:1234`.

## Publicar con GitHub Pages
La web se publica desde la rama `gh-pages`: `git push origin main main:gh-pages`.

## Créditos
[three.js](https://threejs.org) (MIT, ver `LICENSE-three.md`), [MQTT.js](https://github.com/mqttjs/MQTT.js)
(MIT, ver `LICENSE-mqtt.md`) y [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) de Kazuhiko Arase (MIT).
