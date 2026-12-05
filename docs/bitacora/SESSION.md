---
title: Implementaciones por sesión
description: Qué se implementó en cada sesión de trabajo y en qué estado quedó. Consultar para retomar un trabajo, conocer el estado reciente del código o encontrar la sesión que introdujo un cambio.
formato: "- **<ámbito>** · <qué se implementó> (<HU, ticket o porqué>) · <hecho | pendiente: lo que falta>"
convenciones:
  - Una línea corta por implementación; la escribe su primer commit y los siguientes la actualizan hasta dejarla en hecho.
  - Solo hechos comprobados; nada de supuestos, causas probables ni planes. Lo que falta va en «pendiente».
  - El ámbito es el del commit; la HU se cita como <archivo> HU-NN (criterios) y el ticket por su ruta, sin repetir su texto.
  - Cada sesión va bajo un encabezado «## AAAA-MM-DD · <tema>», la más reciente arriba.
  - Lo reemplazado no se borra; se marca (reemplazado AAAA-MM-DD: <por qué>).
---

## 2026-12-05 · Vista al enviar

- **docs** · Enmienda de dónde queda la vista al enviar y al llegar lo ajeno (mensajes-directos HU-02 (11)) · hecho
- **messaging** · Enviar lleva la Conversación o el Hilo al final, y lo que llega del otro participante solo se sigue desde el final (mensajes-directos HU-02 (11)) · pendiente: verificar en el navegador y volver a verificar HU-02 (1-11)

## 2026-12-04 · Completar las historias de usuario

- **messaging** · Leído lo confirma la página que ya muestra la Conversación o el Hilo, así que salir antes de que responda o abrirlos en una pestaña de fondo no marca nada; HU-05 enmendada y verificada de nuevo completa (mensajes-directos HU-05 (1-15); `.scratch/completar-historias/issues/05-atras-repetido-puede-marcar-leido-sin-verse.md`) · hecho
- **messaging** · Volver con «Atrás» desde otro documento rehace la apertura de la Conversación, y su respuesta prohíbe que el navegador guarde una copia (Chrome la servía de su caché HTTP sin pedirla); HU-04 (9) verificada (mensajes-directos HU-04 (9); `.scratch/completar-historias/issues/04-atras-desde-otro-documento-marca-lo-nuevo.md`) · hecho
- **messaging** · Un envío que se cancela, como al volver con «Atrás», queda No enviado con reintento en vez de seguir en «Enviando…» (mensajes-directos HU-02 (6, 7); `.scratch/completar-historias/issues/04-atras-desde-otro-documento-marca-lo-nuevo.md`) · hecho
- **auth** · La página de error con sesión se muestra dentro del layout de Hedwig, y las direcciones que solo aceptan acciones responden como una que no existe en vez de un 405 sin sesión; HU-04 y HU-05 verificadas de nuevo completas (autenticacion HU-04 (1-5), HU-05 (1-9); `.scratch/completar-historias/issues/01-pagina-de-error-dentro-de-hedwig.md`) · hecho
- **messaging** · «Atrás» a una Conversación dejada la vuelve a pedir en vez de restaurarla y cancela lo que la página dejada aún esperaba; HU-04 (1-8) verificada de nuevo (mensajes-directos HU-04 (9); `.scratch/completar-historias/issues/03-atras-pone-al-dia-la-conversacion.md`) · hecho
- **auth** · Tras iniciar sesión, una página pedida que responde 403 o 404 lleva a Inicio; HU-03 verificada de nuevo completa (autenticacion HU-03 (1-8); `.scratch/completar-historias/issues/02-pagina-pedida-inaccesible-lleva-a-inicio.md`) · hecho

## 2026-12-04 · Verificación de las HU

- **database** · El seeder `messaging` crea un Administrador sin Conversaciones (`admin@hedwig.test`) y 20 Empleados más, para verificar en el navegador el resumen de cuenta, la lista vacía y el tope de la búsqueda (autenticacion HU-02 (6, 7, 10, 11); mensajes-directos HU-01 (7), HU-05 (7)) · hecho
- **docs** · Casillas de implementación en `autenticacion.md` (46/46) y `mensajes-directos.md` (104/107); pendientes HU-09 (5, 6, 7), sin construir (`.scratch/mensajes-directos/issues/18-un-aviso-por-conversacion-y-entre-pestanas.md`) · hecho
- **docs** · Enmienda de los HU gaps de la verificación: autenticacion HU-03 (8) (hecho), HU-04 (3), HU-05 (6) y mensajes-directos HU-04 (9), HU-09 (5, 7) · pendiente: construir los criterios nuevos o modificados y volver a verificar mensajes-directos HU-04, HU-09
## 2026-12-04 · Despliegue con Docker y releases

- **build** · Imagen Docker de producción en tres etapas sobre `debian:trixie-slim` con `curl`, usuario sin privilegios y perfil release con LTO (despliegue en contenedores) · hecho
- **http** · La app confía en las cabeceras `X-Forwarded-*` que llegan desde redes privadas de Docker (detrás de Traefik generaba URLs `http://`) · hecho
- **realtime** · La página dice al navegador dónde está Reverb al cargar, en vez de fijarlo al compilar los assets (una imagen sirve a cualquier entorno) · hecho

## 2026-12-04 · Marca de lo que llega sin estar a la vista

- **messaging** · Lo que llega con la pestaña oculta o la Conversación tapada se marca por el `message_id` del aviso (mensajes-directos HU-04 (8), HU-07 (9); `.scratch/no-leidos-boton-enviar-y-validacion/issues/05-marcar-lo-que-llega-sin-estar-a-la-vista.md`) · pendiente: lo que llega con el socket caído y lo ya leído en otra pestaña

## 2026-12-04 · Tests de páginas Inertia

- **tests** · La página `Error` se aserta en 404 y 403 (solo se comprobaba el status) · hecho
- **tests** · Las aserciones Inertia distinguen una prop nula de una ausente (una prop perdida pasaba por nula) · hecho
