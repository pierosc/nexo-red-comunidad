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
- Enlace navideño opcional al crear o editar el perfil. También puedes añadirlo o actualizarlo desde el botón de Navidad de la barra superior. Puedes crear tu árbol en [Abeto](https://abeto.app/) y pegar el enlace para compartir. «Omitir» cierra el aviso hasta la próxima recarga. Solo al marcar «No volver a mostrar» se guarda la preferencia privada en Neon.

## Desarrollo local

Usa Node.js 22.13 o posterior. Copia `.env.example` como `.env.local`, completa los valores de Clerk y Neon y ejecuta `npm ci` y `npm run dev`.

| Variable pública | Valor |
| --- | --- |
| `VITE_CLERK_PUBLISHABLE_KEY` | Clave publicable de la instancia de Clerk que gestiona las cuentas. |
| `VITE_NEON_DATA_API_URL` | URL HTTPS completa de Neon Data API, incluida la ruta `/neondb/rest/v1` si la base se llama `neondb`. |
| `VITE_CHRISTMAS_ENABLED` | Opcional. Navidad está activa por defecto. Usa `false` para desactivarla. |

Las variables `VITE_` llegan al navegador. Nunca pongas en ellas una contraseña, una clave secreta ni una cadena de conexión de Postgres.

## Activar o desactivar Navidad

Al desactivar Navidad se ocultan la decoración, el botón de la barra superior, los árboles de los perfiles, el aviso y los campos navideños. Los enlaces y las preferencias se conservan en Neon.

En **GitHub Pages**, el cambio se aplica al publicar una nueva versión.

1. En el repositorio abre **Settings → Secrets and variables → Actions → Variables**.
2. Crea o edita la variable de repositorio `VITE_CHRISTMAS_ENABLED` con valor `false`. Para volver a activar Navidad usa `true`.
3. En **Actions → Publicar Nexo en GitHub Pages → Run workflow**, selecciona la rama `master` y ejecuta el flujo. Cuando termine, recarga la página.

En **desarrollo local**, cambia `VITE_CHRISTMAS_ENABLED` en `.env.local` y reinicia `npm run dev`. Si usas la versión estática, vuelve a ejecutar `npm run build:pages`.

## Inicializar una base vacía

1. En Clerk, conserva el identificador `sub` del token de sesión e incluye el campo fijo `"role": "authenticated"`. Si migras datos existentes, mantén la misma instancia de Clerk para conservar los identificadores de los miembros.
2. Habilita [Neon Data API](https://neon.com/docs/data-api/get-started) para la rama y base deseadas. Elige autenticación externa con la URL de claves públicas de Clerk (`https://<dominio-de-clerk>/.well-known/jwks.json`). Expón únicamente `public` y desactiva los permisos automáticos.
3. Ejecuta [neon/schema.sql](neon/schema.sql) una sola vez y luego los archivos de [neon/migrations](neon/migrations) en orden numérico. En una base ya inicializada, aplica solo las migraciones pendientes. Actualiza la caché del esquema en Neon Data API. El esquema incluye las tablas, índices, funciones y [políticas de acceso](https://neon.com/docs/data-api/access-control).
4. El cliente obtiene un token de Clerk en cada petición. Las políticas RLS permiten leer el directorio a los miembros y editar el perfil propio. Las funciones de enrolamiento, relaciones, mensajes y lecturas identifican al solicitante mediante `auth.user_id()`.

## Comprobación y publicación

- `npm run test:client` comprueba el envío del token, el chat, la búsqueda y el enlace de Navidad.
- `npm test` ejecuta esas pruebas, compila la aplicación y verifica la portada.
- `npm run lint` revisa el código.
- `npm run build:pages` genera la versión estática en `dist-pages`.

Los cambios en `master` activan [GitHub Pages](.github/workflows/deploy-pages.yml). El flujo toma la clave de Clerk de las variables del repositorio y permite sobrescribir el endpoint público de Nexo con `VITE_NEON_DATA_API_URL`.

La copia a Neon fue puntual. La versión anterior de ChatGPT Sites conserva Supabase y sus cambios posteriores no se sincronizan con GitHub Pages. Los archivos de `supabase/migrations` documentan el esquema anterior. Antes de volver a esa base, concilia las escrituras recibidas en cada sitio.
