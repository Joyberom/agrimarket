# AGRIMARKET

Aplicación Full Stack migrada a React, Vite, Node.js, Express y MySQL.

## Requisitos

- Node.js 18 o superior
- MySQL 8
- XAMPP puede utilizarse para ejecutar MySQL

## Instalar

```powershell
npm.cmd run install:all
```

## Configurar MySQL

1. Cree un usuario y copie `backend/.env.example` como `backend/.env`.
2. Configure `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL`, `JWT_SECRET`, `ADMIN_EMAIL` y `ADMIN_PASSWORD`. Para TiDB Cloud, copie el hostname y usuario de la opción de conexión compatible con MySQL; use el puerto indicado por TiDB (habitualmente `4000`) y `DB_SSL=true`. `DB_HOST` debe contener solo el hostname, sin `mysql://`, ruta ni puerto.
3. Ejecute `backend/database/schema.sql` desde MySQL Workbench o desde la consola de MySQL.
4. Opcionalmente ejecute `backend/database/seed.sql`.
5. Inicie el backend; este aplica la migración de noticias y crea el administrador configurado.
6. Ejecute `npm.cmd run seed:market --prefix backend` para asignar o crear el catálogo inicial de cuatro productores y generar noticias de muestra. Las contraseñas aleatorias de las cuentas recién creadas se muestran una sola vez en la terminal.

Las imágenes nuevas se almacenan en `backend/uploads/products/<id-del-usuario>/` o `backend/uploads/news/<id-del-administrador>/`. La base de datos conserva la ruta pública, no el archivo. Se aceptan JPG, PNG y WebP de hasta 5 MB.

El catálogo inicial tiene imágenes de respaldo en `frontend/public/assets/images/products`; si falta su copia bajo `/uploads` en el servidor, la interfaz usa esa imagen estática. Las imágenes nuevas de vendedores y noticias siguen necesitando almacenamiento persistente configurado en la API.

El vendedor solo puede editar y eliminar sus productos, y puede también comprar como cliente. Los clientes pueden crear pedidos, pero no administrar productos. El administrador gestiona productos, usuarios, pedidos y noticias.

Desde **Mi cuenta**, cualquier usuario puede actualizar su nombre y correo; los productores también pueden actualizar su finca. El cambio de contraseña requiere la contraseña actual y una nueva de al menos seis caracteres. El administrador puede editar los datos y el tipo de cuenta de compradores y productores; sus permisos se actualizan en la siguiente solicitud.

Las noticias se publican según fecha inicial/final; si se vinculan con un producto y se activa la opción correspondiente, dejan de mostrarse cuando su inventario llega a cero.

## Ejecutar

Backend:

```powershell
npm.cmd run dev:backend
```

Frontend:

```powershell
npm.cmd run dev:frontend
```

- Frontend: http://localhost:5173
- Backend: http://localhost:3000/api

## Publicar una versión de prueba

El repositorio contiene el frontend y la API, pero Netlify solo publicará el frontend estático. Para que la aplicación funcione, publique también la API Node.js en un servicio externo y conecte esa API a una base de datos MySQL accesible desde internet.

1. Antes de subir el proyecto, confirme que `.env`, `frontend/.env`, `backend/.env`, `node_modules/`, `dist/` y `backend/uploads/` no estén incluidos. `.gitignore` ya los excluye. Nunca suba contraseñas, tokens ni imágenes de usuarios a GitHub.
2. Importe el repositorio de GitHub en Netlify. La configuración de `netlify.toml` define `frontend` como directorio de compilación y `dist` como salida.
3. `netlify.toml` define `VITE_API_URL` para la API de Render de AGRIMARKET. Si ya existe una variable `VITE_API_URL` en el panel de Netlify, actualícela a `https://agrimarket-ztmh.onrender.com/api` o elimínela para usar el valor del archivo. Después, vuelva a desplegar.
4. Configure en Render la variable `FRONTEND_URL` con ambos orígenes, separados por coma: `http://localhost:5173,https://teamagrimarket.netlify.app` (use el dominio exacto de su sitio Netlify). La API admite listas de orígenes en el commit `906e0ad` o posterior. Configure las credenciales de MySQL administrado y aplique `backend/database/schema.sql`.
5. Configure `UPLOADS_DIR` para que apunte a un volumen persistente montado por el proveedor de la API. Sin almacenamiento persistente, los archivos subidos pueden desaparecer cuando el servicio se reinicie o vuelva a desplegarse.

### Conexión a TiDB Cloud

En TiDB Cloud, use los datos de conexión de la opción **Connect** para una aplicación Node.js/MySQL (hostname, puerto, usuario, contraseña y base de datos), no la cadena de conexión completa como valor de `DB_HOST`. Habilite TLS con `DB_SSL=true`. Si la conexión muestra `ENOTFOUND`, revise el hostname: es un fallo de resolución DNS y ocurre antes de verificar usuario, contraseña o TLS. Si muestra `ETIMEDOUT`, revise que el servicio de backend permita conexiones salientes y que la instancia TiDB esté disponible. No publique ni envíe `DB_PASSWORD`, JWT secrets ni cadenas de conexión completas.

Las imágenes **sí funcionarán** si el navegador puede acceder a la API publicada y sus archivos permanecen en almacenamiento persistente. Netlify no recibe ni guarda las imágenes subidas por esta aplicación. Las fotos que hoy existen en `backend/uploads/` tampoco se incluyen en GitHub; para verlas en el entorno de prueba, cópielas al almacenamiento persistente de la API y mantenga las rutas correspondientes en la base de datos. Las fotos nuevas que se carguen ya en producción se guardarán en el volumen configurado.
