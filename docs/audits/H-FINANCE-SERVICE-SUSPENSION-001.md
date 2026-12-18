# H-FINANCE-SERVICE-SUSPENSION-001 — Suspensión temporal de los servicios de Finanzas

Fecha: 2026-12-17 · Decisión: [ADR-131](../DECISIONS.md)

## Alcance acordado con el propietario

- App: en Finanzas sólo **Ahorrar** e **Invertir** siguen abriendo. Préstamo, Membresías, Recomendado y
  cada programa de la lista muestran el aviso. Buscador y filtro funcionan; el aviso sale al tocar un
  resultado. Un formulario ya abierto no se envía. Inicio, Convenios, Historial y Credencial no cambian.
- Panel (Admin › Finanzas · Solicitudes): acordeón «Suspensión temporal de servicios» con interruptor
  manual, texto editable del aviso y lista de personas con acceso a todos los servicios (nombre o folio).

## Auditoría previa

- Rutas que abren un servicio de Finanzas: `loan`, `product`, `terreno`, `membership` (todas pasan por
  `app.push`). `savings` e `investment` quedan fuera. `catitem` sólo se alcanza desde Finanzas vía
  `product`; desde Convenios sigue abierto.
- Escritores de solicitudes: `create_membership_request`, `create_program_request`,
  `create_validated_financial_program_request*`, `create_validated_program_product_payment_request` y
  `renta_car_submit` insertan en `program_requests`; Suti Farma inserta en `farma_private.requests` vía
  `farma_command('SUBMIT')`. Ahorro e Inversión no usan esas tablas (distribución real: préstamo,
  membresía, tours).
- `public.enforce_finance_request_block()` en producción es idéntica al repositorio (md5
  `8a9d85a56d462622e8ec69a37422ccdb`); la migración lo verifica y no lo modifica.
- Permiso del panel: `MODULE_PERMISSION.finanzas = program_requests.read`. Hoy 6 administradores lo
  tienen y los 6 tienen también `program_requests.write`.

## H-FINANCE-SERVICE-SUSPENSION-001 RESULT

```text
Status: PASS — PUBLISHED 2026-12-17, apagada por orden del propietario
Files changed: app/finance-suspension.js (nuevo), app/app.jsx, app/finance-blocks-repository.js,
  app/farma-repository.js, app/screens-financiera.jsx, app/screens-admin-finanzas.jsx, app/bundle.js,
  scripts/build-bundle.js, SutiApp.html, sw.js (v2026121701),
  supabase/migrations/20261217000200_finance_service_suspension.sql,
  supabase/recovery/20261217000200_finance_service_suspension.sql,
  scripts/test-finance-service-suspension-browser.js, docs.
Source-of-truth verdict: PASS — una sola autoridad (finance_suspension_private vía RPC); sin caché
  persistente; la UI sólo consulta.
Invariant verdict: PASS — sin cambios de datos históricos; triggers sólo BEFORE INSERT; la restricción
  por persona existente intacta.
Build: PASS — bundle reproducible (base idéntica a la publicada salvo EOL); build-pages-site PASS.
Tests: PASS — ensayo de migración en producción dentro de transacción revertida (permisos, lecturas,
  escrituras, conflictos de versión, búsqueda, excepciones, triggers de program_requests y Farma,
  bitácora; sin residuos). Chrome real (build local, cuenta H005, RPC nuevas simuladas): 13 programas,
  membresía, búsqueda y Préstamo muestran aviso; Ahorrar e Invertir abren; envío bloqueado antes de
  red; excepción abre Préstamo; panel activa/edita/da y quita acceso/reanuda; 0 envíos; 0 errores.
  Focales existentes: test-finance-blocks, test-program-request-finance-block-contract,
  test-finance-summary-actions-separation, test-sutifarma, test-pages-deployment PASS.
  test-screen-permission-contract FAIL preexistente en origin/main («inversores»).
Security: PASS — RPC SECURITY DEFINER con search_path vacío; anon sin acceso; esquema privado sin uso
  para API; lectura con program_requests.read y escritura con .write dentro del módulo finanzas.
Legacy impact: NONE — no toca Google Sheets, Apps Script, Edge ni cálculos de Ahorro/Préstamos.
Unexpected files changed: none (evidencias reescritas por pruebas restauradas).
Known limitations: el aviso aparece en una app abierta a más tardar al siguiente toque tras 60 s o al
  volver a la app; el envío siempre se revisa en el servidor. Orden de publicación: migración primero,
  luego frontend; para retirar, frontend primero y luego recuperación.
Evidence: este documento; scripts/test-finance-service-suspension-browser.js.
```

## Publicación (2026-12-17)

- Orden del propietario: «sí, publícalo y déjalo apagado».
- Migración `20261217000200` aplicada en una transacción y registrada en `schema_migrations`;
  después: `active=false`, versión 1, 0 excepciones, 0 eventos, 7 RPC sólo para `authenticated`,
  triggers habilitados en `program_requests` y `farma_private.requests`; `anon` recibe 401.
- Frontend: commit `86cdd44` en `main`, Pages run 50208731380 PASS; sutiapp.com sirve v2026121701 y
  el bundle servido es idéntico al del commit.
- Revisión en vivo (sólo lectura, cuenta H005): Préstamo abre con la suspensión apagada; el acordeón
  aparece sin «ACTIVA», con el aviso precargado; 0 escrituras; 0 errores de página.
- Retiro: revertir el frontend y después `supabase/recovery/20261217000200_finance_service_suspension.sql`.
