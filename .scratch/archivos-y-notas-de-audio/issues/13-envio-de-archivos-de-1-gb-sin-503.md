# 13: Envío de Archivos de 1 GB sin 503

**What to build:** un Mensaje con Archivos de hasta 1 GB se envía sin que la petición caduque mientras R2 copia cada Archivo a su clave final. Una petición que se corta a mitad del envío no deja copias huérfanas.

**Delivers:** `docs/historias/mensajes-directos.md` HU-10 (5, 8). Se apoya en HU-02 (7).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

**Contexto:** el middleware `Timeout` de laravel-rust 0.1.4 corta las peticiones a los 30 s con un 503 y descarta el future del handler. En R2, `CopyObject` de 1 GB tarda entre 26 y 35 s (medido contra el bucket de desarrollo). Las copias van en paralelo (`PARALLEL_TRANSFERS`). Si el future se descarta entre la copia y la transacción, la copia en `attachments/…` queda sin fila, y la limpieza no la ve.

- [ ] `messages::store` y `replies::store` tienen un `Timeout` propio que cubre 10 copias de 1 GB, sin cambiar el del resto de rutas
- [ ] Un envío que se corta tras copiar no deja objetos sin fila, por ejemplo porque la clave final se deriva del Archivo pendiente y el reintento reutiliza o sobrescribe la misma
- [ ] Feature test de que un reintento tras un envío cortado no deja copias huérfanas
- [ ] Verificación manual contra R2: enviar un Archivo de 1 GB responde 200 a la primera
- [ ] Comprobaciones locales en verde y la app arranca
- [ ] Los criterios HU citados pasan
