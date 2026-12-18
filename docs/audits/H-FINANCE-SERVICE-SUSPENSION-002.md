# H-FINANCE-SERVICE-SUSPENSION-002 — Copos de nieve en el aviso de Finanzas (activar / desactivar)

Continúa [H-FINANCE-SERVICE-SUSPENSION-001](H-FINANCE-SERVICE-SUSPENSION-001.md) (ADR-131).

## Alcance acordado con el propietario

- 2026-12-17: «¿puede agregarle copos de nieve cayendo dentro del pop up algo elegante y bonito?».
  Se mostró una vista previa local antes de publicar.
- 2026-12-17: «sí, publícalo y haz una opción en el panel que diga activar o desactivar copos de
  nieve, porque este pop up puede tener otros avisos para otras ocasiones».

## Qué cambia

- Aviso: dentro de la tarjeta caen 18 copos (SVG de seis brazos y puntos), en tono azul suave y unos
  pocos guinda, detrás del texto (`pointer-events: none`). Movimiento sólo con `transform`/`opacity`.
  Con «reducir movimiento» del sistema, o con la app oculta, los copos quedan quietos. Es decoración
  generada en código, no un recurso editable: `assets-registry.EXEMPT['finance-suspension.snow']`.
- Panel (Admin › Finanzas · Solicitudes › «Suspensión temporal de servicios» › «Texto del aviso»):
  interruptor «Copos de nieve en el aviso», que se guarda al tocarlo. Encendido por omisión. Cambiarlo
  no borra el texto del aviso que se esté editando sin guardar.
- Base de datos (`20261217000300_finance_suspension_snow`, aditiva):
  - columna `settings.snow` (`boolean not null default true`);
  - `notice()` y `admin_state()` añaden `snow`;
  - RPC nueva `set_admin_finance_suspension_snow(versión, valor)` con el mismo permiso de escritura y
    control de versión, que deja un evento `EDIT_NOTICE` en la bitácora.
  Las firmas existentes no cambian: el frontend v2026121701 sigue funcionando con la migración puesta.

## H-FINANCE-SERVICE-SUSPENSION-002 RESULT

```text
Status: PASS — listo para publicar por orden del propietario
Files changed: app/finance-suspension.js, app/assets-registry.jsx, app/bundle.js, SutiApp.html,
  sw.js (v2026121702), supabase/migrations/20261217000300_finance_suspension_snow.sql,
  supabase/recovery/20261217000300_finance_suspension_snow.sql,
  scripts/test-finance-service-suspension-browser.js, docs.
Source-of-truth verdict: PASS — el interruptor vive en la misma autoridad (finance_suspension_private).
Invariant verdict: PASS — sin cambios de datos históricos; la suspensión, el texto y las excepciones
  no se tocan.
Build: PASS — build-bundle y build-pages-site PASS.
Tests: PASS — ensayo de la migración en producción dentro de transacción revertida: columna y
  permisos (sólo authenticated ejecuta; anon y service_role no), lectura del panel con snow, versión
  vieja rechazada, valor nulo rechazado, mismo valor sin cambio de versión, apagar y encender, el aviso
  del afiliado sigue el interruptor, afiliado y persona sin permiso rechazados, bitácora con antes y
  después; sin residuos. Chrome real (build local, cuenta H005, RPC simuladas): 38 verificaciones,
  incluidas copos visibles y sin captura de toques, aviso sin copos al apagarlos, el interruptor del
  panel guarda en ambos sentidos y conserva el texto sin guardar; 0 envíos; 0 errores.
  test-pages-deployment, test-finance-summary-actions-separation y
  test-program-request-finance-block-contract PASS.
Security: PASS — RPC SECURITY DEFINER con search_path vacío; escritura con program_requests.write en
  el módulo finanzas.
Legacy impact: NONE.
Unexpected files changed: none.
Known limitations: un aviso ya abierto conserva lo que tenía al abrirse; el cambio se ve en el
  siguiente aviso (a más tardar 60 s después en una app abierta). Orden: migración primero, luego
  frontend; para retirar, frontend primero y luego la recuperación.
Evidence: este documento; scripts/test-finance-service-suspension-browser.js.
```
