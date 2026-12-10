# AGRIMARKET

AGRIMARKET es una aplicación web desarrollada para conectar productores agrícolas con clientes interesados en comprar sus productos. El proyecto está construido con React y Vite para la parte visual, Node.js y Express para el backend, y MySQL para almacenar la información.

Actualmente, la aplicación cuenta con diferentes tipos de usuarios: clientes, productores y administradores. Cada uno tiene acceso a las funciones correspondientes a su cuenta.

## Requisitos para instalar el proyecto

Antes de comenzar, es necesario tener instaladas las siguientes herramientas:

- Node.js versión 18 o superior.
- MySQL 8.
- XAMPP, de manera opcional, para iniciar el servicio de MySQL.
- Un editor de código, como Visual Studio Code.

## Instalación del proyecto

Una vez descargado o clonado el repositorio, se debe abrir una terminal en la carpeta principal del proyecto y ejecutar el siguiente comando para instalar las dependencias del frontend y del backend:

```powershell
npm.cmd run install:all
```

## Configuración de la base de datos

Para que la aplicación pueda funcionar correctamente, primero se debe configurar la conexión con MySQL.

1. Crear una base de datos y un usuario con los permisos necesarios.
2. Copiar el archivo `backend/.env.example` y crear uno nuevo con el nombre `.env` dentro de la carpeta `backend`.
3. Abrir el archivo y completar los datos de conexión:

   - `DB_HOST`: dirección del servidor de base de datos.
   - `DB_PORT`: puerto de conexión.
   - `DB_USER`: usuario de MySQL.
   - `DB_PASSWORD`: contraseña del usuario.
   - `DB_NAME`: nombre de la base de datos.
   - `DB_SSL`: habilitar o deshabilitar la conexión segura.
   - `JWT_SECRET`: clave utilizada para la autenticación.
   - `ADMIN_EMAIL`: correo del administrador.
   - `ADMIN_PASSWORD`: contraseña inicial del administrador.

   Si se utiliza TiDB Cloud, se deben tomar los datos directamente desde la opción de conexión de la plataforma. Generalmente, el puerto utilizado es el `4000` y se debe configurar `DB_SSL=true`. En `DB_HOST` se coloca únicamente el hostname, sin incluir el protocolo ni el puerto.

4. Ejecutar el archivo `backend/database/schema.sql` desde MySQL Workbench o desde la consola de MySQL. Este archivo contiene la estructura de las tablas necesarias para el funcionamiento del sistema.
5. Si se desea cargar información inicial, también se puede ejecutar el archivo `backend/database/seed.sql`.
6. Iniciar el backend. Durante el arranque se realiza la migración correspondiente al módulo de noticias y se crea la cuenta de administrador con los datos definidos en el archivo de configuración.
7. Para cargar el catálogo inicial de productores y algunas noticias de ejemplo, ejecutar:

```powershell
npm.cmd run seed:market --prefix backend
```

Este proceso crea o asigna cuatro productores iniciales y genera noticias de muestra. Cuando se crean cuentas nuevas, las contraseñas aleatorias se muestran en la terminal. Es importante guardarlas, ya que solo se muestran durante ese proceso.

## Manejo de imágenes

La aplicación permite cargar imágenes para los productos y las noticias.

Los archivos se guardan en las siguientes ubicaciones:

- Productos: `backend/uploads/products/<id-del-usuario>/`
- Noticias: `backend/uploads/news/<id-del-administrador>/`

En MySQL solamente se almacena la ruta pública de cada imagen, mientras que el archivo permanece guardado en el servidor.

Los formatos permitidos son JPG, PNG y WebP, con un tamaño máximo de 5 MB por imagen.

El catálogo inicial también cuenta con imágenes de respaldo ubicadas en `frontend/public/assets/images/products`. Esto permite que los productos sigan mostrando una imagen cuando no se encuentra una copia dentro de la carpeta `/uploads`.

Para las imágenes nuevas que carguen los vendedores o administradores es necesario contar con un almacenamiento persistente en el servidor donde se encuentre publicada la API.

## Funcionalidades según el tipo de usuario

AGRIMARKET maneja tres tipos principales de cuentas:

**Productores**

- Pueden publicar productos en el catálogo.
- Pueden modificar y eliminar únicamente sus propios productos.
- Pueden realizar compras como cualquier otro cliente.
- Pueden actualizar la información de su finca desde la sección Mi cuenta.

**Clientes**

- Pueden consultar los productos disponibles.
- Pueden realizar pedidos.
- Pueden actualizar su nombre, correo electrónico y contraseña.
- No tienen permisos para administrar productos.

**Administradores**

- Pueden gestionar los productos registrados.
- Pueden administrar las cuentas de usuarios.
- Pueden consultar y gestionar los pedidos.
- Pueden crear y administrar las noticias publicadas en la plataforma.

Adicionalmente, todos los usuarios pueden modificar su nombre y correo electrónico desde la sección Mi cuenta. Para cambiar la contraseña, el sistema solicita la contraseña actual y una nueva de mínimo seis caracteres.

El administrador también puede modificar los datos y el tipo de cuenta de los compradores y productores. Los cambios en los permisos se aplican en la siguiente solicitud realizada al sistema.

## Publicación de noticias

El módulo de noticias permite programar las publicaciones mediante una fecha de inicio y una fecha de finalización.

También es posible relacionar una noticia con un producto del catálogo. Cuando se activa la opción correspondiente, la noticia deja de mostrarse automáticamente si el inventario de ese producto llega a cero.

## Ejecución en ambiente local

Para trabajar con la aplicación en el equipo local, primero se debe iniciar el backend.

Desde la carpeta principal del proyecto, ejecutar:

**Backend:**

```powershell
npm.cmd run dev:backend
```

Después, abrir otra terminal e iniciar el frontend:

**Frontend:**

```powershell
npm.cmd run dev:frontend
```

Cuando los dos servicios estén funcionando, se puede acceder a la aplicación desde el navegador:

- Frontend: http://localhost:5173
- Backend: http://localhost:3000/api

## Publicación de una versión de prueba en internet

Para realizar las pruebas en internet se utiliza GitHub como repositorio del proyecto, Netlify para publicar el frontend y Render para ejecutar el backend.

Es importante tener presente que Netlify publica los archivos del frontend, pero no ejecuta la API de Node.js. Por esta razón, ambos servicios deben configurarse por separado y conectarse a una misma base de datos MySQL.

### 1. Preparar el repositorio

Antes de subir los cambios a GitHub, se debe verificar que no se estén incluyendo archivos de configuración o información privada.

Entre los archivos y carpetas que no deben subirse están:

- `.env`
- `frontend/.env`
- `backend/.env`
- `node_modules/`
- `dist/`
- `backend/uploads/`

El archivo `.gitignore` ya contiene las exclusiones correspondientes.

Es importante no publicar contraseñas, claves de autenticación, tokens ni imágenes privadas de los usuarios.

### 2. Publicar el frontend en Netlify

Desde Netlify se debe importar el repositorio de GitHub donde se encuentra AGRIMARKET.

El proyecto ya cuenta con el archivo `netlify.toml`, que contiene la configuración necesaria para realizar la compilación del frontend.

La configuración utiliza:

- Directorio del proyecto: `frontend`.
- Directorio de publicación: `dist`.

De esta manera, Netlify se encarga de compilar y publicar la aplicación.

### 3. Configurar la dirección de la API

El frontend necesita conocer la dirección donde se encuentra publicada la API para poder consultar y enviar información.

En el archivo `netlify.toml` se encuentra configurada la siguiente dirección:

`https://agrimarket-ztmh.onrender.com/api`

Si en el panel de Netlify ya existe una variable llamada `VITE_API_URL`, se debe actualizar con esa misma dirección o eliminarla para que se tome el valor definido en el archivo.

Después de realizar el cambio, es necesario volver a desplegar el frontend para que la nueva configuración quede aplicada.

### 4. Configurar el backend en Render

En Render se debe publicar el servicio de Node.js correspondiente al backend.

Dentro de las variables de entorno se debe configurar `FRONTEND_URL` con las direcciones desde las cuales se permitirá acceder a la API:

```env
FRONTEND_URL=http://localhost:5173,https://teamagrimarket.netlify.app
```

El segundo dominio debe coincidir con la dirección real que Netlify haya asignado al proyecto.

La API permite trabajar con varios orígenes cuando se utiliza el commit `906e0ad` o una versión posterior.

También se deben configurar las credenciales de conexión a MySQL y ejecutar el archivo `backend/database/schema.sql` sobre la base de datos que utilizará el entorno de pruebas.

### 5. Configurar el almacenamiento de imágenes

Este punto es especialmente importante para evitar que las imágenes desaparezcan después de reiniciar o desplegar nuevamente el backend.

En Render se debe configurar la variable `UPLOADS_DIR` para indicar la ubicación de un volumen persistente.

Las imágenes que carguen los usuarios se almacenarán allí y podrán seguir consultándose desde la aplicación siempre que la API tenga acceso a esos archivos.

Si no se configura este almacenamiento, los archivos cargados podrían perderse cuando el servicio se reinicie o se vuelva a desplegar.

## Conexión de la base de datos con TiDB Cloud

Para el entorno de pruebas también se puede utilizar TiDB Cloud, que permite trabajar con una base de datos compatible con MySQL.

Para realizar la conexión se deben seguir estos pasos:

1. Ingresar a TiDB Cloud.
2. Seleccionar la instancia de base de datos.
3. Entrar en la opción **Connect**.
4. Consultar los datos de conexión para una aplicación Node.js compatible con MySQL.
5. Copiar el hostname, puerto, usuario, contraseña y nombre de la base de datos.
6. Configurar esos valores en las variables de entorno del backend.

Se debe tener en cuenta que `DB_HOST` recibe únicamente el hostname. No se debe pegar la cadena de conexión completa ni incluir `mysql://` o el puerto en ese campo.

Para habilitar la conexión segura se debe utilizar:

```env
DB_SSL=true
```

### Problemas comunes de conexión

Durante la configuración pueden presentarse algunos errores. Los más comunes son:

**ENOTFOUND:** significa que no se pudo encontrar el hostname. Se debe revisar que la dirección copiada desde TiDB Cloud sea correcta.
**ETIMEDOUT:** indica que la conexión tardó demasiado y no se pudo completar. En este caso se debe revisar la disponibilidad de la instancia y la conectividad de salida del servicio donde se ejecuta el backend.

Las contraseñas, los secretos JWT y las cadenas completas de conexión deben mantenerse privadas y nunca deben compartirse en el repositorio de GitHub.

## Consideraciones sobre las imágenes en producción

Las imágenes funcionan correctamente en la versión publicada siempre que el navegador pueda acceder a la API y que los archivos estén disponibles en el almacenamiento configurado.

Es importante aclarar que Netlify solamente publica el frontend. Las imágenes cargadas por los usuarios no se guardan allí, sino en el servidor donde funciona el backend.

Por esta razón, las imágenes que actualmente se encuentran en `backend/uploads/` no se incluyen al subir el proyecto a GitHub.

Si se necesita conservar esas fotografías en el entorno de pruebas, primero se deben copiar al volumen persistente configurado para la API y mantener las rutas correspondientes registradas en la base de datos.

Las imágenes que se carguen directamente desde la versión publicada se guardarán en el almacenamiento persistente configurado para el backend.

De esta manera, AGRIMARKET puede funcionar tanto en un entorno local como en una versión de prueba disponible en internet, manteniendo separados el frontend, el backend y la base de datos.