# Checklist post-despliegue

> Lo ejecuta un agente con evidencia (salida de comandos, códigos HTTP). Todo punto sin evidencia cuenta como "no verificado" y bloquea el cierre del release.

**Entorno:** [dev / staging / prod] · **Build o commit esperado:** [sha] · **Fecha:** [AAAA-MM-DD]

## Pipeline

- [ ] El workflow de despliegue terminó en verde: imagen, migración, apply y smoke test.
- [ ] La migración quedó en el `head` esperado: [revision].

## Servicio

- [ ] `/health` responde 200.
- [ ] Las rutas nuevas devuelven **401 sin token**, no 404 ni 500.
- [ ] Sin errores nuevos en logs ni alertas en los primeros [N] minutos.

## El dominio público sirve el build nuevo

- [ ] Se comparan **ETag y Last-Modified** (o el hash del bundle / `index.html`) del dominio público contra la URL de la rama de despliegue: coinciden.
- [ ] Se comprueba **a qué rama apunta cada dominio** (dev, staging, prod) en la plataforma de hosting; ninguno apunta a una rama equivocada.
- [ ] Caché/CDN invalidada si hace falta; el navegador sin caché muestra la versión nueva.

## Rutas explícitas (API Gateway, proxy, CDN)

- [ ] Cada ruta nueva se prueba junto a sus **rutas hermanas** (mismo prefijo): ninguna quedó sin enrutar.
- [ ] El preflight **`OPTIONS`** responde con los encabezados CORS esperados en las rutas que lo necesitan (las rutas explícitas requieren `ANY`/`OPTIONS`).
- [ ] El throttle devuelve el código esperado (**429**) al superar el límite, y el preflight no se ve afectado por él.

## Datos y acceso iniciales (primer despliegue de cada entorno)

- [ ] Existe un **camino para operar la base sin acceso directo** (base en VPC, sin consola para el equipo): un job o Lambda con acciones de seed y un workflow que lo invoca. Se prueba **antes** del día de la demo, no el mismo día.
- [ ] Los **usuarios iniciales** están sembrados, y al menos un admin **entra de verdad** por el dominio público con el proveedor de identidad. Un 401 sin token no prueba que alguien pueda entrar.
- [ ] Si el proveedor de identidad exige asignación (por ejemplo, Entra «Asignación requerida»), cada usuario de la demo está **asignado** a la aplicación.
- [ ] Los **maestros y catálogos** de los que dependen las cargas (proveedores, alias, jerarquías) están sembrados antes de la primera carga.
- [ ] La **CSP del front** (`connect-src`) incluye cada host que el navegador llama: API, proveedor de identidad y almacenamiento de las subidas prefirmadas. Se prueba una subida real desde el dominio público.
- [ ] Los workflows de operación (seed, mantenimiento) **se pueden disparar** en ese entorno. `workflow_dispatch` solo existe si el archivo está en la rama por defecto; si no, se dispara con un push y un archivo de pedido.
- [ ] El flujo de datos llega al tablero: después de **validar** una carga hay que **publicarla**. La demo se ensaya hasta ver datos en pantalla.

## Punta a punta

- [ ] Con un usuario de prueba real: login, una pantalla con datos y una exportación o escritura típica.
- [ ] Contrato desplegado = contrato esperado: [x.y.z].

## Cierre

- [ ] Resultado registrado (verde / reversa) y pendientes anotados en `docs/kit/14-registro-de-pendientes.md`.
