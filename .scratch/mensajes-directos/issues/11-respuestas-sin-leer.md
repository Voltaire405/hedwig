# 11: Respuestas sin leer

**What to build:** una Respuesta queda sin leer hasta que se abre su Hilo, con «Sin leer» bajo el Mensaje, la línea «Nuevo» y el contador de la Conversación.

**Delivers:** `docs/historias/mensajes-directos.md` HU-05 (3, 4, 10, 11), HU-07 (4, 5), HU-07 (7) en «Sin leer»

**Blocked by:** 10 (Respuestas en tiempo real)

**Status:** resolved

- [x] Registro por participante de hasta dónde leyó cada Hilo; abrir la Conversación no marca sus Respuestas
- [x] El contador de la Lista de Conversaciones suma Mensajes y Respuestas sin leer
- [x] En pantalla estrecha, los Mensajes que llegan con el Hilo tapando la Conversación no se marcan como leídos hasta volver a ella
- [x] Feature tests HTTP: contador antes y después de abrir la Conversación y el Hilo, Respuestas propias, Conversación consigo mismo
- [x] Verificación manual de «Nuevo», de las Respuestas que llegan con el Hilo abierto y del caso de pantalla estrecha
- [x] Comprobaciones locales en verde y la app arranca
- [x] Los criterios HU citados pasan

## Comments

- La verificación manual se hizo a pantalla ancha. No se pudo estrechar la ventana de Chrome porque estaba a pantalla completa. Para el caso estrecho se sustituyó `matchMedia` por uno que no coincide: el Mensaje que llegó con el Hilo «tapando» subió el contador, y al cerrar el Hilo bajó. La disposición visual en un móvil real queda sin comprobar.
- Al cargar directamente una URL con `?thread=` en pantalla estrecha, la Conversación no se marca leída hasta que se cierra el Hilo. «Nuevo» se fija al abrir el Hilo y se mantiene mientras siga abierto, que es la lectura literal de HU-07 (5).
