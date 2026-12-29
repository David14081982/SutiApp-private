# H-SUTIFINANZAS-VER-COMO — «Ver Requisiciones como» (ADR-135)

Pedido y plan aprobados por el propietario el 2026-12-29; publicación ordenada el mismo día («al terminar haz
push commit y publícalo»). Datos personales (correos, nombres) fuera del repositorio: sólo en la base.

## Qué hace

- **Bloque** al final del acordeón «Requisiciones» de Inicio, sólo para la cuenta del propietario: «Ver
  Requisiciones como» con «Usuario normal» y dos accesos directos; el elegido queda marcado; debajo, «Modo de
  prueba. Solo tú ves estas opciones.». «Usuario normal» despliega la lista de las personas dadas de alta
  (nombre completo y secretaría) y se elige una; ya elegida, el botón muestra su nombre.
- **Toda la sección** (Inicio, listas, detalles, botones y datos) se arma con lo que contesta la base para la
  persona elegida: se reutilizan las pantallas que ya existen. En las pantallas del módulo, arriba, «Viendo como
  …» con «Salir». Tocar el botón marcado también regresa.
- **Requisiciones reales**: se actúa de verdad en nombre de la persona (sus permisos y su firma guardada; avisos a
  las personas reales; copia al libro). El historial dice «Lo hizo … en nombre de …».
- **«Es de prueba»** (sólo en este modo, apagado de inicio, en el paso 1 mientras es borrador): folio PRUEBA,
  sólo la ve el propietario, sus avisos sólo le llegan a él con «[Prueba]», no va al libro. Historial: «Lo hizo …
  en modo de prueba».
- **Firma la primera vez**: quien no tiene firma guardada ya no ve la casilla; lee «Tu firma se guardará para las
  siguientes.» y la base la guarda aunque una app vieja pida no guardarla. Cambiarla sigue con «Firmar de nuevo».

## Base de datos — migración `20261229000100_sutifinanzas_ver_como.sql`

- Candados: no aplicada antes; etapa 6 presente; las 7 funciones que cambian, con la huella exacta de producción.
- Copias exactas (sólo cambia el nombre) de la entrada (`command_avisos`), `me` (`me_control`), `can_see`
  (`can_see_base`), `state` (`state_seguimiento`), `notify` (`notify_base`), `signature_for`
  (`signature_for_base`) y `enabled` (`enabled_base`); el navegador no puede ejecutarlas.
- Tablas nuevas con RLS forzado y sin permisos del navegador: `view_as_settings` (correo del propietario,
  accesos directos y su texto), `view_as_sessions` (modo activo por sesión), `owner_tests` (requisiciones de
  prueba del propietario), `view_as_actions` (bitácora).
- `me()` devuelve la persona elegida sólo si la sesión activa es del propietario, sin Tomar control y con la
  persona activa; si no, lo de antes. `can_see` y `state` ocultan las de prueba a cualquier otra cuenta;
  `view_as_hide` quita de listas, «Te falta hacer» y números de Finanzas lo que no pasa por esas dos.
  `notify` manda los avisos de una de prueba sólo al propietario. `signature_for` guarda la primera firma.
  `enabled` se lee apagado sólo mientras el propietario envía una de prueba (así toma el folio PRUEBA).
- El Admin no cambia: usa la cuenta real (`admin_member` → `real_member`).
- Vuelta atrás `supabase/recovery/20261229000100_sutifinanzas_ver_como.sql`: regresa las 7 funciones desde sus
  copias y quita las nuevas; las tablas se quedan con sus datos (sin las funciones nadie las lee y las de prueba
  vuelven a ser requisiciones de prueba comunes). **Va antes** de la vuelta atrás de la etapa 6.

## Pruebas

- Base local (PGlite, `scripts/test-sutifinanzas-requisiciones.js`): 60 comprobaciones PASS (54 de antes + 6
  nuevas): candados y copias byte a byte; sólo el correo del propietario (mayúsculas y espacios no importan; el
  nombre no cuenta); otras cuentas rechazadas; sesión propia; Tomar control manda; acción real como quien
  autoriza (firma guardada de esa persona, aviso real, copia al libro, historial); «Es de prueba» (folio,
  avisos, libro, nadie más la ve ni la cuenta, acciones según el tipo, desmarcar en borrador, marca ignorada para
  otros); firma la primera vez; vuelta atrás exacta.
- Banco local con la app (datos sintéticos): bloque, marcado, lista, aviso «Viendo como … Salir», interruptor
  «Es de prueba» (la fila entera es el interruptor; su dibujo 44×26 no se deforma con texto grande), firma de la
  primera vez, folio PRUEBA con 0 avisos a otras personas y 0 filas al libro, historial «en modo de prueba»;
  celular chico y texto grande; accesibilidad sin fallas en todas las vistas.
- Producción: revisión previa, ensayo revertido (35 tablas existentes comparadas, 0 filas cambiadas) y ensayo
  revertido de la vuelta atrás (las 7 huellas vuelven, mismos permisos, nada sobrante).

## Publicación

- Base: `node scripts/release-sutifinanzas-ver-como.js apply --confirm-apply` PASS (0 filas existentes
  cambiadas) y `verify` PASS: 7 copias exactas, 4 tablas con RLS forzado, 0 permisos del navegador, la entrada
  rechaza llamadas sin sesión, una cuenta ajena no ve tarjeta y es rechazada en «Ver como», la cuenta del
  propietario recibe el bloque con 2 accesos directos. Evidencia: `docs/qa/evidence/sutifinanzas-ver-como-20261229/`.
- App: `app/screens-sutifinanzas-requisiciones.jsx`, `app/sutifinanzas-req-pide.jsx`,
  `app/sutifinanzas-requisiciones-repository.js`, paquete y versión 2026122903. Commit `19c9d29` en `main`, Pages
  run `52622099565` PASS; sutiapp.com sirve v2026122903 con el paquete idéntico al del commit; regresión de imágenes
  en vivo PASS (0 cambios en datos).
- Después de publicar (solo lectura): mismos permisos y altas que antes, módulo y copia al libro encendidos,
  0 sesiones de «Ver como» y 0 requisiciones de prueba.

## Vuelta atrás

1. `node scripts/release-sutifinanzas-ver-como.js recovery --confirm-recovery` (antes de cualquier vuelta atrás del
   rediseño).
2. Publicar la versión anterior de la app (revertir el commit de esta entrega y subir la versión).
