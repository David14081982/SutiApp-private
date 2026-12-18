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
Status: PASS — PUBLISHED 2026-12-17 por orden del propietario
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

## Publicación (2026-12-17)

- Estado previo encontrado: la suspensión ya estaba **encendida** desde el panel (17-dic, 19:28 hora
  de Sonora; versión 2; texto original; 0 excepciones; 1 evento `ACTIVATE`). Esta H no la cambia.
- Migración `20261217000300` aplicada en una transacción y registrada en `schema_migrations`;
  después: `snow=true`; ajustes, excepciones y bitácora idénticos a antes; la RPC nueva sólo para
  `authenticated` (`anon` recibe 401). Desde la API, el aviso del afiliado y el panel traen `snow`.
- Frontend: commit `445b4fc` en `main`, Pages run 50211767260 PASS; sutiapp.com sirve v2026121702 y
  el bundle servido es idéntico al del commit.
- Revisión en vivo (sólo lectura, cuenta H005): Préstamo muestra el aviso con copos y el texto del
  propietario; Ahorrar abre; el panel muestra «ACTIVA» y el interruptor de copos encendido; 0
  escrituras; 0 errores de página.
- Retiro: revertir el frontend a v2026121701 y después
  `supabase/recovery/20261217000300_finance_suspension_snow.sql`.
