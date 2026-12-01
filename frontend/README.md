# Chihuahueños web

La aplicación Next.js ofrece el catálogo público, la cuenta de clientes y el área de trabajo para empleados y administradores. Los datos de negocio vienen de la API Nest v1. Los textos de la interfaz están en `lib/es-MX.ts`.

## Inicio local

Desde la raíz del repositorio, sigue la [configuración del proyecto](../README.md) y ejecuta `docker compose up --build -d`. Abre [el catálogo](http://127.0.0.1:3000) o [el acceso](http://127.0.0.1:3000/ingresar). Para desarrollo con el API escuchando en el host, usa `pnpm --filter chihuahuenos-web dev`.

- `API_INTERNAL_URL` es la base del API accesible desde el servidor Next. Compose usa `http://api:4000`. El valor por defecto en el host es `http://127.0.0.1:4000`.
- Si cambias el origen público del frontend, configura `WEB_ORIGINS` en el proceso Next y el mismo origen en `CORS_ORIGINS` en el API. Ambos reciben orígenes separados por comas.
- La sesión usa una cookie HttpOnly. Los permisos se consultan en `/v1/me` y el token CSRF se conserva en memoria. Si se recarga la página de cambio de contraseña temporal, se puede recuperar el acceso iniciando sesión de nuevo.
- Para registrar o corregir identificaciones, revisar archivos y guardar fotos, el API necesita un bucket S3 privado con versionado y los cuatro bloqueos de acceso público habilitados. El frontend muestra el error del API si el almacenamiento está indisponible.

## Comprobaciones

```sh
pnpm --filter chihuahuenos-web lint
pnpm --filter chihuahuenos-web typecheck
pnpm --filter chihuahuenos-web build
```

La versión standalone se comprobó en Compose con el catálogo real y el logotipo empaquetado. En una base desechable, Chrome comprobó el acceso por rol, la activación de personal, una salida nocturna con zonas distintas, la elección de desfase con el respaldo de Temporal, la publicación y el cierre de ventas, los conflictos de revisión y de apartados, la recuperación y repetición de checkout, la emisión y cancelación de boletos los cambios del perfil, el vencimiento de sesión y la eliminación de cuenta. También se comprobó el enlace para saltar al contenido con teclado, el diseño móvil y el zoom al 200 %.

Con almacenamiento deshabilitado se comprobó el error de registro, de foto y de descarga de evidencia. La vista previa se ejercitó con una imagen sintética interceptada por la prueba. La operación de guardar o recuperar esos archivos desde S3 queda pendiente de un bucket compatible.

## Código de terceros

- El generador QR de Nayuki 1.8.0 incluye su licencia MIT en `lib/vendor/qrcodegen.ts`.
- El respaldo de Temporal usa `temporal-polyfill` 1.0.3. Su licencia MIT está en `lib/vendor/temporal.LICENSE`.
