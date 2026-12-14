# STARSHIP UNIVERSE LEAGUE — integración consolidada

Fecha de consolidación: 2026-12-14.

## Repositorio central
Este repositorio reúne STARSHIP UNIVERSE LEAGUE y conserva una copia íntegra de los archivos fuente de GEFFENWEVERSE en `integrations/geffenweverse/`. No se elimina ni modifica el repositorio original `starshiplegacy/geffenweverse`.

La entrada web de GeffenWeverse queda disponible en:
`/integrations/geffenweverse/`

## Supabase compartido
- Proyecto canónico: `uyhcocdknweqvcqgbnez`
- URL: `https://uyhcocdknweqvcqgbnez.supabase.co`
- Estado observado: `ACTIVE_HEALTHY`
- La configuración pública de Universe League apunta ahora a este proyecto.
- La configuración anterior se conserva en `supabase-config.wvy-legacy.js`; no se borró.
- El HTML oficial de GeffenWeverse ya utilizaba este mismo proyecto y la misma clave publishable.

## Estado comprobado
- El historial remoto de Supabase ya contiene las migraciones de GeffenWeverse, autenticación/perfiles, comunidad, mensajes, publicaciones, Shorts, seguridad y Creator Studio.
- El esquema público ya contiene las tablas de GeffenWeverse y Universe League, con RLS habilitado.
- No se volvieron a ejecutar migraciones SQL durante esta consolidación.
- No hay Edge Functions desplegadas en el proyecto al momento de la revisión.
- Las migraciones originales importadas se conservan como archivo de referencia; no deben ejecutarse en bloque ni duplicarse sin reconciliar el historial.

## Render
El servicio estático `starship-universe-league` ya está conectado a este repositorio, rama `main`, raíz `./`, con despliegue automático por commit. La nueva ruta se publica dentro del mismo sitio cuando finalice el deploy.

## Pendientes de verificación antes de anunciar todos los módulos como producción
1. Confirmar Site URL y Redirect URLs de Supabase Auth para `https://starship-universe-league.onrender.com`.
2. Probar registro, confirmación de correo, inicio/cierre de sesión y recuperación de contraseña con cuentas de prueba.
3. Probar las pantallas y operaciones de GeffenWeverse contra RLS con sesión autenticada.
4. Crear y probar Edge Functions solo para operaciones privilegiadas que realmente las necesiten.
5. Mantener pagos, códigos digitales y cambios administrativos exclusivamente del lado servidor.

## Límites de seguridad
- Solo se usa una clave publishable en el navegador.
- No se copia ni expone ninguna clave `service_role`.
- No se modifica el portal privado de distribución ni su proyecto Supabase.
- No se elimina ningún archivo fuente original.
