# Nexo

Nexo es una red privada construida con React, Clerk y Neon. Cada persona puede iniciar sesión, completar su perfil, indicar su promoción, registrar quién la enroló y explorar las conexiones de los demás miembros.

## Incluye

- Autenticación con Clerk mediante modal de inicio de sesión.
- Buscador global con sugerencias por nombre, promoción, ciudad y profesión. En cualquier vista puedes usar las flechas y Enter para abrir un perfil o ver las coincidencias en el directorio.
- Perfiles con foto por URL, biografía, profesión, ciudad, país y fecha de nacimiento.
- Relaciones de enrolamiento, familia, pareja, amistad, promoción, trabajo, mentoría y vínculos personalizados.
- Hobbies seleccionables y personalizados, con una vista que agrupa a la comunidad por intereses compartidos.
- Una sola conexión visual por pareja de personas. Si también existe enrolamiento, se conserva una única flecha.
- Directorio con los perfiles guardados en Neon. Los perfiles de ejemplo con prefijo `demo_` quedan ocultos.
- Chats por promoción e interés con notificaciones y lecturas privadas. La aplicación consulta los mensajes cada 2,5 segundos mientras la pestaña está visible y la ventana tiene el foco. Al volver, consulta de inmediato.
- Desde **Navidad** en la barra superior puedes guardar el código público del árbol de [Abeto](https://abeto.app/) o su enlace, y opcionalmente el código de acceso privado. «Omitir» cierra el aviso hasta la próxima recarga. Solo al marcar «No volver a mostrar» se guarda la preferencia privada en Neon.

## Códigos de Abeto

El regalo en un avatar indica que esa persona compartió un enlace de Navidad. Abre su perfil y pulsa el árbol junto al nombre para ir directamente al enlace en una pestaña nueva.

El código del árbol genera el enlace que aparece en tu perfil. También puedes pegarlo en el campo público del editor. El código de acceso va únicamente en **Navidad → Código de acceso**. Para abrir tu árbol, consulta o copia el código privado y usa **Entrar a mi árbol**. Abeto te pedirá ambos códigos. Conserva una copia privada, ya que Nexo solo valida el formato.

La [migración 002](neon/migrations/002_abeto_access.sql) guarda el acceso cifrado con pgcrypto en un esquema privado. La clave se genera en esa misma base de datos. Los administradores con privilegios de propietario de la base pueden descifrarlo. Los miembros de Nexo solo pueden consultar sus propios códigos. El cliente pide el secreto únicamente al pulsar mostrar o copiar. Nunca se incluye en el enlace, el perfil ni el almacenamiento local.

Si cambias el enlace, cada código queda asociado a su árbol original. Para quitar un acceso guardado, selecciona ese árbol, pulsa **Quitar de Nexo** y guarda los cambios. Eliminar el perfil elimina también sus códigos. Para probar los permisos en una rama de Neon ejecuta [tests/abeto-access.sql](tests/abeto-access.sql), que revierte sus datos de prueba.

## Desarrollo local

Usa Node.js 22.13 o posterior. Copia `.env.example` como `.env.local`, completa los valores de Clerk y Neon y ejecuta `npm ci` y `npm run dev`.

| Variable pública | Valor |
| --- | --- |
| `VITE_CLERK_PUBLISHABLE_KEY` | Clave publicable de la instancia de Clerk que gestiona las cuentas. |
| `VITE_NEON_DATA_API_URL` | URL HTTPS completa de Neon Data API, incluida la ruta `/neondb/rest/v1` si la base se llama `neondb`. |
| `VITE_CHRISTMAS_ENABLED` | Opcional. Navidad está activa por defecto. Usa `false` para desactivarla. |

Las variables `VITE_` llegan al navegador. Nunca pongas en ellas una contraseña, una clave secreta ni una cadena de conexión de Postgres.

## Activar o desactivar Navidad

Al desactivar Navidad se ocultan la decoración, el botón de la barra superior, los árboles de los perfiles, el aviso y los campos navideños. Los enlaces, los códigos privados y las preferencias se conservan en Neon.

En **GitHub Pages**, el cambio se aplica al publicar una nueva versión.

1. En el repositorio abre **Settings → Secrets and variables → Actions → Variables**.
2. Crea o edita la variable de repositorio `VITE_CHRISTMAS_ENABLED` con valor `false`. Para volver a activar Navidad usa `true`.
3. En **Actions → Publicar Nexo en GitHub Pages → Run workflow**, selecciona la rama `master` y ejecuta el flujo. Cuando termine, recarga la página.

En **desarrollo local**, cambia `VITE_CHRISTMAS_ENABLED` en `.env.local` y reinicia `npm run dev`. Si usas la versión estática, vuelve a ejecutar `npm run build:pages`.

## Inicializar una base vacía

1. En Clerk, conserva el identificador `sub` del token de sesión e incluye el campo fijo `"role": "authenticated"`. Si migras datos existentes, mantén la misma instancia de Clerk para conservar los identificadores de los miembros.
2. Habilita [Neon Data API](https://neon.com/docs/data-api/get-started) para la rama y base deseadas. Elige autenticación externa con la URL de claves públicas de Clerk (`https://<dominio-de-clerk>/.well-known/jwks.json`). Expón únicamente `public` y desactiva los permisos automáticos.
3. Ejecuta [neon/schema.sql](neon/schema.sql) una sola vez y luego los archivos de [neon/migrations](neon/migrations) en orden numérico. En una base ya inicializada, aplica solo las migraciones pendientes. El esquema incluye las tablas, índices, funciones y [políticas de acceso](https://neon.com/docs/data-api/access-control).
4. Después de cada cambio de esquema, [actualiza la caché de Neon Data API](https://neon.com/docs/data-api/get-started#refresh-schema-cache) en la rama y base que usa la web. Hazlo antes de publicar el cliente. Si una función funciona en SQL pero la API devuelve `PGRST202`, comprueba la caché y los nombres de los parámetros.
5. El cliente obtiene un token de Clerk en cada petición. Las políticas RLS permiten leer el directorio a los miembros y editar el perfil propio. Las funciones de enrolamiento, relaciones, mensajes y lecturas identifican al solicitante mediante `auth.user_id()`.

## Comprobación y publicación

- `npm run test:client` comprueba el envío del token, el chat, la búsqueda y el enlace de Navidad.
- `npm test` ejecuta esas pruebas, compila la aplicación y verifica la portada.
- `npm run lint` revisa el código.
- `npm run build:pages` genera la versión estática en `dist-pages`.

Los cambios en `master` activan [GitHub Pages](.github/workflows/deploy-pages.yml). El flujo toma la clave de Clerk de las variables del repositorio y permite sobrescribir el endpoint público de Nexo con `VITE_NEON_DATA_API_URL`.

La copia a Neon fue puntual. La versión anterior de ChatGPT Sites conserva Supabase y sus cambios posteriores no se sincronizan con GitHub Pages. Los archivos de `supabase/migrations` documentan el esquema anterior. Antes de volver a esa base, concilia las escrituras recibidas en cada sitio.
