# 10: Mover el Archivo a su clave final al enviar

**What to build:** al enviar un Mensaje o una Respuesta, cada Archivo pasa de su clave pendiente, la que recibió el navegador para subirlo, a una clave final que el navegador nunca recibe. Así nadie puede reemplazar un Archivo enviado con la URL de subida que sigue vigente. Ver *Almacenamiento y configuración* y el paso 2 de `messages::deliver` en la spec.

**Delivers:** `docs/historias/mensajes-directos.md` HU-10 (10), en su parte de que un Archivo enviado no se puede reemplazar. Se apoya en HU-10 (5).

**Blocked by:** 01

**Status:** resolved

- [x] La firma usa la clave `uploads/<conversation_id>/<uuid>`; el envío copia cada objeto a `attachments/<conversation_id>/<uuid>` y comprueba existencia y tamaño en la clave final; el pendiente se borra tras el commit
- [x] Feature tests con `storage::fake("s3")`: tras enviar, el objeto está en la clave final y falta en la pendiente, y la fila guarda la clave final; un reintento con el mismo `client_id` no vuelve a mover nada
- [x] Verificación manual en el navegador contra el bucket R2 de desarrollo: el envío funciona y la descarga sirve el contenido subido
- [x] Comprobaciones locales en verde y la app arranca
- [x] Los criterios HU citados pasan

## Comments

Verificado contra R2: los Archivos enviados quedan en `attachments/…`. Un `HEAD` firmado da 404 en sus claves pendientes y 200 en las finales. El código final copia y verifica fuera de la transacción y borra el pendiente tras el commit (spec enmendada en `80e7bbf`).
