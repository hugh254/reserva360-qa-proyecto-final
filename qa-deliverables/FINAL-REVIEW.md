# Informe de Auditoría Independiente de Entregables QA — Reserva360

- **Proyecto auditado:** Reserva360 (`reserva360-proyecto-final` v1.0.0)
- **Ubicación:** `c:\Users\ASUS\Documents\Proyectos\JS\Modulo-7-lab7\Reserva360`
- **Rol:** Auditor Independiente de QA (`qa-deliverables-review`)
- **Fuentes contrastadas:** `docs/enunciado-proyecto-final.md`, código fuente base (`src/*.js`, `public/*`), configuración (`package.json`, `package-lock.json`, `vitest.config.js`, `playwright.config.js`), suites automatizadas (`tests/**`, `pacts/*.json`, `performance/**`, `scripts/validate-build.js`, `.github/workflows/qa.yml`, `README.md`) y entregables `qa-deliverables/00-intake/` a `qa-deliverables/07-resilience/`.
- **Entorno verificado en auditoría:** Windows (`win32`), `Node.js v22.16.0`, `Vitest v5.1.2`, `Pact JS v17.1.4`, `Playwright v1.65.2`, `Grafana k6 v2.4.0`.

---

## 1. Veredicto General (*Overall Status*)

### Estado General: **`READY WITH GAPS`**

| Severidad | Cantidad | Resumen |
| :--- | :---: | :--- |
| **Critical** | `0` | Sin bloqueos críticos, sin fallos de ejecución, sin secretos expuestos y sin métricas inventadas. |
| **High** | `0` | Todos los pisos mínimos de la rúbrica oficial se cumplen o superan con código real ejecutable y `100% PASS` en `npm test`. |
| **Medium** | `2` | **`REV-01`:** Falta ejecutar `git commit` + `git push` (compuerta humana) para capturar evidencia remota `PASS`/`FAIL` en GitHub Actions (`REQ-CICD-04`).<br>**`REV-02`:** Falta generar `qa-deliverables/FINAL-REPORT.md` (ya referenciado en `README.md:80,154`) y actualizar los estados `PENDING` en `traceability-matrix.md:62-63`. |
| **Low** | `3` | **`REV-03`:** Desfase menor en IDs `INT-04..07` y conteos planificados vs. finales en `test-strategy.md`.<br>**`REV-04`:** Cuatro tests de consumidor Pact invocan `fetch` directo al Mock Server y `CON-06` usa matcher por tipo `boolean(false)`.<br>**`REV-05`:** El artefacto CI `k6-performance-results` sube todo `performance/results/` incluyendo JSON históricos versionados. |

> **Criterio de transición a `READY`:** Una vez que el orquestador genere `qa-deliverables/FINAL-REPORT.md` y reconcilie `traceability-matrix.md` (`REV-02` / `REV-03`), el repositorio quedará **100% `READY` a nivel local y técnico**, restando únicamente la compuerta externa de autorización humana (`git push` a GitHub) para adjuntar las capturas/enlaces de ejecución remota en GitHub Actions (`REV-01`).

---

## 2. Verificación de Conteos Mínimos de la Rúbrica Oficial

| Criterio de Rúbrica (Enunciado §5 y §8) | Ponderación | Piso Mínimo Exigido | Conteo Auditado en Código/Docs | Estado de Ejecución / Verificación | Cumple |
| :--- | :---: | :--- | :--- | :--- | :---: |
| **5.1 Test Strategy y análisis de riesgos** | `15%` | $\ge 5$ riesgos priorizados + secciones obligatorias | **7 riesgos priorizados** (`RSK-01..07`) + 5 Quality Gates + arquitectura, herramientas, datos y criterios | Inspección documental completa contra código real | **SÍ** |
| **5.2 Pruebas de integración** | `15%` | $\ge 5$ pruebas con comportamientos distintos | **7 pruebas automatizadas reales** (`INT-01..07`, incluye bonus de concurrencia) | Ejecutado en auditoría: **`7/7 PASS`** (`9.63s`) | **SÍ** |
| **5.3 Pruebas de contrato** | `15%` | $\ge 5$ verificaciones consumidor/proveedor | **6 interacciones Pact** (`CON-01..06`) + verificación contra `Inventory` real (`PROV-01`) + test negativo de ruptura (`PROV-02`) | Ejecutado en auditoría: **`6/6` + `2/2 PASS`** (`8.38s`) | **SÍ** |
| **5.4 Pruebas UI / E2E** | `15%` | $\ge 5$ escenarios E2E estables | **5 escenarios E2E** en Playwright + POM (`E2E-01..05`), `0` XPath, `0` `waitForTimeout` | Ejecutado en auditoría: **`5/5 PASS`** (`14.9s`) | **SÍ** |
| **5.5 Rendimiento con k6** | `20%` | $\ge 4$ escenarios + thresholds + análisis | **4 escenarios** (`smoke`, `load`, `spike`, `stress`), `7` thresholds explícitos y `4` JSON reales (`165,312` reqs) | `k6 inspect` **`4/4 PASS`** + auditoría matemática `100%` exacta de JSONs | **SÍ** |
| **5.6 Pipeline CI/CD y Quality Gates** | `15%` | Workflow PR/main + Quality Gates + artefactos | Workflow `.github/workflows/qa.yml` con **`5` Quality Gates bloqueantes** (`QG-01..05`), `4` artefactos y deploy opcional | Validación local **`PASS`** (`npm test` + `npm ci --dry-run`); remoto **`NOT RUN`** (pendiente `git push`) | **PARCIAL (`REV-01`)** |
| **6 / 8 Documentación, README y Trazabilidad** | `5%` | `README` reproducible + trazabilidad extremo a extremo | `README.md` completo + `assignment-analysis.md` + `traceability-matrix.md` + `5` experimentos extra de resiliencia (`5/5 PASS`) | Pendiente emitir `FINAL-REPORT.md` y actualizar 2 filas `PENDING` (`REV-02`) | **PARCIAL (`REV-02`)** |

---

## 3. Matriz Auditada de Cobertura de Requisitos

| ID Requisito | Requisito del Enunciado | Artefacto(s) y Referencia Exacta | Evidencia Verificada por el Auditor | Estado Auditado |
| :--- | :--- | :--- | :--- | :---: |
| `REQ-STR-01` | Descripción del sistema, arquitectura, alcance y fuera de alcance (§5.1) | `qa-deliverables/01-strategy/test-strategy.md:13-75` | Topología (`Gateway :3000`, `Inventory :4001`, `Booking :4002`) y límites *in/out-of-scope* fieles a `src/*.js`. | **`PASS`** |
| `REQ-STR-02` | Análisis de $\ge 5$ riesgos priorizados con prob., impacto y mitigación (§5.1) | `qa-deliverables/01-strategy/test-strategy.md:86-100` | `7` riesgos (`RSK-01..07`) evaluados con matriz Probabilidad $\times$ Impacto y mitigación trazada. | **`PASS`** |
| `REQ-STR-03` | Enfoque por nivel (integración, contrato, UI, rendimiento) justificado (§5.1) | `qa-deliverables/01-strategy/test-strategy.md:103-124` | Tabla de no duplicidad clara entre sintaxis, integración, Pact, Playwright, k6 y resiliencia. | **`PASS`** |
| `REQ-STR-04` | Herramientas seleccionadas y justificación técnica (§5.1) | `qa-deliverables/01-strategy/test-strategy.md:127-136` | Justifica Vitest, Pact JS, Playwright, Grafana k6 y GitHub Actions frente a alternativas. | **`PASS`** |
| `REQ-STR-05` | Ambientes, datos de prueba y estrategia de aislamiento en memoria (§5.1) | `qa-deliverables/01-strategy/test-strategy.md:139-155` | Estrategia de procesos aislados en puertos efímeros implementada realmente en `tests/helpers/service-runner.js`. | **`PASS`** |
| `REQ-STR-06` | Criterios de entrada, salida, suspensión y reanudación (§5.1) | `qa-deliverables/01-strategy/test-strategy.md:174-191` | Criterios verificables definidos para todas las fases del ciclo de prueba. | **`PASS`** |
| `REQ-STR-07` | Quality Gates propuestos y métricas de calidad (§5.1) | `qa-deliverables/01-strategy/test-strategy.md:201-221` | `QG-01..05` y fórmulas de métricas alineadas con `.github/workflows/qa.yml` y `performance/reserva360.k6.js`. | **`PASS`** |
| `REQ-INT-01` | Reserva exitosa `Booking <-> Inventory` (§5.2) | `tests/integration/booking-inventory.integration.test.js:24-70` (`INT-01`) | Verifica `HTTP 201 CONFIRMED` (`B0001`), `trim()` de nombre, cambio a `available: false` en `Inventory` y listado en `Booking`. | **`PASS`** |
| `REQ-INT-02` | Habitación no disponible rechazada con error funcional (§5.2) | `tests/integration/booking-inventory.integration.test.js:72-117` (`INT-02`, `INT-03`) | Verifica `409 ROOM_UNAVAILABLE` tanto en habitación ocupada inicial (`R103`) como en segundo intento sobre `R101`. | **`PASS`** |
| `REQ-INT-03` | Habitación inexistente propagada de forma controlada (§5.2) | `tests/integration/booking-inventory.integration.test.js:119-140` (`INT-04`) | Verifica propagación de `404 ROOM_NOT_FOUND` para `R999` y `0` reservas registradas. | **`PASS`** |
| `REQ-INT-04` | Datos inválidos rechazados sin invocar innecesariamente inventario (§5.2) | `tests/integration/booking-inventory.integration.test.js:142-185` (`INT-05`) | Proxy contador transparente frente a `Inventory` real demuestra `inventoryHitCount === 0` tras `5` solicitudes `400 VALIDATION_ERROR`. | **`PASS`** |
| `REQ-INT-05` | Fallo de `Inventory API` controlado sin crear reserva confirmada (§5.2) | `tests/integration/booking-inventory.integration.test.js:187-210` (`INT-06`) | Detiene proceso real `inventory.stop()`, comprueba `503 INVENTORY_SERVICE_UNAVAILABLE` y `bookings = []`. | **`PASS`** |
| `REQ-INT-06` | *(Bonus)* Concurrencia / doble intento simultáneo sin inconsistencia (§5.2) | `tests/integration/booking-inventory.integration.test.js:212-242` (`INT-07`) | `5` peticiones simultáneas (`Promise.all`) sobre `R102`: exactamente `1x 201` y `4x 409`, `1` reserva en memoria. | **`PASS`** |
| `REQ-CON-01` | Contrato de consulta de disponibilidad exitosa `200` (§5.3) | `tests/contract/booking.consumer.pact.test.js:29-62,214-252` (`CON-01`, `CON-06`) | Matchers Pact V3 para `roomId`, `available` y `checkedAt` ISO-8601 verificados contra `src/inventory.js`. | **`PASS`** |
| `REQ-CON-02` | Contrato de habitación inexistente `404` y estructura de error (§5.3) | `tests/contract/booking.consumer.pact.test.js:64-106` (`CON-02`) | `Booking API` real contra Mock Pact + verificación proveedor `GET /rooms/R999/availability -> 404 ROOM_NOT_FOUND`. | **`PASS`** |
| `REQ-CON-03` | Contrato de habitación no disponible o conflicto al reservar `409` (§5.3) | `tests/contract/booking.consumer.pact.test.js:108-143` (`CON-03`) | Verifica `POST /rooms/R103/reserve -> 409` `{ error: { code: "ROOM_UNAVAILABLE", message } }`. | **`PASS`** |
| `REQ-CON-04` | Contrato de solicitud de reserva de inventario exitosa `200` (§5.3) | `tests/contract/booking.consumer.pact.test.js:145-178` (`CON-04`) | Verifica `POST /rooms/R102/reserve -> 200` `{ roomId: "R102", reserved: true, status: "HELD" }`. | **`PASS`** |
| `REQ-CON-05` | Contrato de error estable del proveedor + ejecución verificadora (§5.3) | `tests/contract/booking.consumer.pact.test.js:180-212` (`CON-05`) y `inventory.provider.pact.test.js:21-80` (`PROV-01`, `PROV-02`) | `PROV-01` valida los 6 contratos contra `Inventory` real; `PROV-02` demuestra fallo del `Verifier` ante *breaking changes*. | **`PASS`** |
| `REQ-UI-01` | Pantalla carga y presenta habitaciones disponibles (§5.4) | `tests/e2e/reserva360.spec.js:4-23` (`E2E-01`) | Valida título, `"Servicios operativos"`, 3 tarjetas (`R101`/`R102` disponibles, `R103` no disponible) y lista vacía. | **`PASS`** |
| `REQ-UI-02` | Habitación no disponible no puede seleccionarse (§5.4) | `tests/e2e/reserva360.spec.js:25-34` (`E2E-02`) | Comprueba que `<select id="roomId">` solo ofrece `["R101", "R102"]` y excluye `"R103"`. | **`PASS`** |
| `REQ-UI-03` | Usuario completa reserva válida y recibe confirmación (§5.4) | `tests/e2e/reserva360.spec.js:36-50` (`E2E-03`) | Reserva en `R101` muestra `"Reserva B0001 confirmada correctamente."` en `role="status"` y resetea inputs. | **`PASS`** |
| `REQ-UI-04` | Solicitud inválida o incompleta muestra validación comprensible (§5.4) | `tests/e2e/reserva360.spec.js:52-77` (`E2E-04`) | Cubre validación nativa HTML5 (campos vacíos) y mensaje backend `400` (nombre solo con espacios), sin crear reservas. | **`PASS`** |
| `REQ-UI-05` | Post-reserva: habitación pasa a no disponible y aparece en listado (§5.4) | `tests/e2e/reserva360.spec.js:79-105` (`E2E-05`) | Confirma `R102 -> "No disponible"`, selector reducido a `["R101"]` y fila `B0001 · Mateo Vargas · R102 · 4 noches · CONFIRMED`. | **`PASS`** |
| `REQ-PERF-01` | Escenario k6 **Smoke** (`1 VU`, `1 min`) (§5.5) | `performance/reserva360.k6.js:20-25` + `results/smoke-summary.json` | `60.2s`, `375` reqs (`6.23 req/s`), `0%` fallos, `749/749` checks, `p95 GET 12.54ms`, `p95 Booking 22.08ms`. | **`PASS`** |
| `REQ-PERF-02` | Escenario k6 **Load** (ramp-up a `20 VUs`, `5-8 min`) (§5.5) | `performance/reserva360.k6.js:26-35` + `results/load-summary.json` | `300.1s` (`5m`), `30,552` reqs (`101.79 req/s`), `0%` fallos, `61,103/61,103` checks, `p95 GET 16.12ms`, `p95 Booking 18.77ms`. | **`PASS`** |
| `REQ-PERF-03` | Escenario k6 **Stress** (incrementos a `40-60 VUs`, `8-10 min`) (§5.5) | `performance/reserva360.k6.js:36-47` + `results/stress-summary.json` | `480.5s` (`8m`), `60 VUs`, `113,057` reqs (`235.28 req/s`), `0%` fallos, `max 240.66ms`, `226,113/226,113` checks. | **`PASS`** |
| `REQ-PERF-04` | Escenario k6 **Spike** (pico a `40 VUs`, `3-5 min`) (§5.5) | `performance/reserva360.k6.js:48-60` + `results/spike-summary.json` | `180.1s` (`3m`), salto `4 -> 40 VUs`, `21,328` reqs (`118.44 req/s`), `0%` fallos, `42,655/42,655` checks. | **`PASS`** |
| `REQ-PERF-05` | Thresholds explícitos, métricas separadas e informe técnico (§5.5) | `performance/reserva360.k6.js:73-81` + `qa-deliverables/05-performance/performance-report.md` | `100%` de cifras del informe coinciden al centésimo con los 4 JSON; incluye análisis técnico y cuellos de botella. | **`PASS`** |
| `REQ-RES-01` | Degradación controlada y recuperación en caliente de servicios (Mód. 7) | `tests/resilience/fault-tolerance.test.js:19-117` (`RES-01`, `RES-02`) | Verifica ciclo `201 -> 503 -> 201` al caer/restaurar `Inventory` y aislamiento de rutas en `Gateway` al caer `Booking`. | **`PASS`** |
| `REQ-RES-02` | Evaluación experimental de fallos transitorios, timeouts e idempotencia | `tests/resilience/fault-tolerance.test.js:119-279` (`RES-03..05`) + `07-resilience/resilience-report.md` | Experimentos seguros en `127.0.0.1` demuestran recuperación tras `500`, falta de timeout en `fetch()` y conflicto `409` en reintento ciego. | **`PASS`** |
| `REQ-CICD-01` | Workflow GitHub Actions en `PR` y `push` a `main` con Node 20+ (§5.6) | `.github/workflows/qa.yml:3-68` | Triggers `push`/`pull_request` a `main` + `workflow_dispatch`, Node `20`, `npm ci` validado contra `package-lock.json`. | **`PASS`** |
| `REQ-CICD-02` | Ejecución de build, integración, contratos, UI y smoke k6 (§5.6) | `.github/workflows/qa.yml:50-205` + `scripts/validate-build.js` | Todos los comandos invocados (`build`, `ci:integration`, `test:contract`, `test:e2e`, `perf:smoke`) existen y pasan. | **`PASS`** |
| `REQ-CICD-03` | Quality Gates bloqueantes, artefactos y despliegue opcional seguro (§5.6) | `.github/workflows/qa.yml:70-252` | Grafo `needs:` bloqueante en `QG-01..05`, `upload-artifact@v4` con `if: always()` y `deploy-demo` restringido a `demo-staging`. | **`PASS`** |
| `REQ-CICD-04` | Evidencia de ejecuciones exitosas y fallidas del pipeline (§5.6, §6) | `qa-deliverables/06-cicd/cicd-pipeline.md:8,87-97` | Simulador listo (`max_query_p95_ms=1`), pero aún sin corridas remotas en GitHub por compuerta humana de `git push` (**`REV-01`**). | **`NOT RUN` (Remoto)** |
| `REQ-DOC-01` | `README.md` con instrucciones reproducibles de instalación y ejecución (§6) | `README.md:1-154` | Instrucciones claras y exactas; obstante, referencia `FINAL-REPORT.md` aún no creado y figura `PENDING` en matriz (**`REV-02`**). | **`GAP` (`REV-02`)** |
| `REQ-DOC-02` | Auditoría final independiente e informe consolidado (§6, §8) | `qa-deliverables/FINAL-REVIEW.md` (este documento) | `FINAL-REVIEW.md` completado; pendiente generar `qa-deliverables/FINAL-REPORT.md` tras remediar brechas menores (**`REV-02`**). | **`GAP` (`REV-02`)** |

---

## 4. Auditoría Técnica Transversal (Lista de Control Independiente)

### 4.1. Consistencia de Endpoints, Payloads y Semántica de Errores
Se contrastó línea por línea `src/inventory.js`, `src/booking.js`, `src/gateway.js` y `public/app.js` contra las suites y documentos:
- **Inventory API (`src/inventory.js:11-29`):** `GET /health` (`200`), `GET /rooms` (`200 { data }`), `GET /rooms/:id` (`200` / `404 ROOM_NOT_FOUND`), `GET /rooms/:id/availability` (`200 { roomId, available, checkedAt }` / `404 ROOM_NOT_FOUND`), `POST /rooms/:id/reserve` (`200 { roomId, reserved: true, status: "HELD" }` / `404 ROOM_NOT_FOUND` / `409 ROOM_UNAVAILABLE`). **100% consistente** en integración, Pact y documentación.
- **Booking API (`src/booking.js:9-45`):** `GET /health` (`200`), `GET /bookings` (`200 { data }`), `POST /bookings` (`201 { data: { id: "B0001", customerName, roomId, nights, status: "CONFIRMED", createdAt } }`, `400 VALIDATION_ERROR`, `404 ROOM_NOT_FOUND`, `409 ROOM_UNAVAILABLE`, `503 INVENTORY_SERVICE_UNAVAILABLE`). **100% consistente**.
- **Gateway y UI (`src/gateway.js:23-31`, `public/app.js:13,29,36,53`):** La interfaz consume `/api/health`, `/api/inventory/rooms` y `/api/bookings/bookings` (`GET` y `POST`), exactamente las mismas rutas ejercitadas por Playwright y por `performance/reserva360.k6.js:97,124,138,167,202`. No existe ninguna ruta inventada.

### 4.2. Separación Real entre Integración y Contratos
- **Integración (`tests/integration/booking-inventory.integration.test.js`):** Levanta procesos reales de sistema operativo (`child_process.spawn` en `tests/helpers/service-runner.js:63`) para `src/inventory.js` y `src/booking.js` en puertos TCP libres por cada prueba (`beforeEach`/`afterEach`). No utiliza mocks para sustituir los servicios bajo prueba.
- **Contratos (`tests/contract/*.pact.test.js`):** Opera de manera completamente independiente de la suite de integración mediante `@pact-foundation/pact` v17.1.4. La fase consumidor genera `pacts/booking-api-inventory-api.json` contra el servidor simulado de Pact (sin levantar `Inventory API`), y la fase proveedor verifica ese contrato JSON contra `src/inventory.js` real (sin levantar `Booking API`), además de comprobar que un proveedor incompatible es rechazado (`PROV-02`).

### 4.3. Revisión de Calidad en Playwright (`tests/e2e/`)
- **Cero XPath y cero esperas fijas:** El escaneo estático sobre `tests/e2e/**/*.js` confirmó **`0` expresiones XPath** y **`0` llamadas a `waitForTimeout`**.
- **Selectores accesibles y mantenibles (`tests/e2e/pages/ReservaPage.js:11-24`):** Utiliza `getByRole("heading")`, `getByLabel("Nombre del huésped")`, `getByLabel("Habitación")`, `getByLabel("Noches")`, `getByRole("button", { name: "Confirmar reserva" })` y `getByRole("status")`, complementados con IDs semánticos (`#system-status`, `#room-list article.room`, `#booking-list`) donde el HTML base carece de rol ARIA distintivo.
- **Aislamiento determinístico (`tests/e2e/fixtures/reserva-fixture.js:6-18`):** Cada test levanta y destruye su propio stack completo (`Inventory + Booking + Gateway`) en puertos efímeros.

### 4.4. Veracidad Forense de Métricas k6 (`performance/results/*.json` vs. `performance-report.md`)
Se ejecutó una extracción automatizada de los cuatro archivos JSON crudos generados por Grafana k6 y se cotejó cada valor con las tablas de `qa-deliverables/05-performance/performance-report.md:61-75` y `README.md:152`:
- **Totales exactos comprobados:** `375` (`smoke`) + `30,552` (`load`) + `21,328` (`spike`) + `113,057` (`stress`) = **`165,312` peticiones HTTP**; `749 + 61,103 + 42,655 + 226,113` = **`330,620` `checks` aprobados (`0` fallidos, `100%`)**.
- **Exactitud decimal:** Todos los valores de `avg`, `med`, `p90`, `p95`, `max`, `req/s`, `duración`, `confirmadas (201)` (`2` por escenario) y `conflictos sin stock (409)` (`110`, `9,161`, `6,392` y `33,909`) reportados en `performance-report.md` coinciden **exactamente al centésimo** con los JSON de `performance/results/`.
- **Seguridad y diseño del script (`performance/reserva360.k6.js:88-96`):** `setup()` aborta cualquier ejecución cuya `BASE_URL` no sea `localhost` o `127.0.0.1` salvo bandera explícita, y el uso de `http.expectedStatuses(201, 409)` junto con contadores separados está técnicamente justificado y transparentemente explicado debido al límite de 2 habitaciones disponibles en memoria.

### 4.5. Higiene, Seguridad y Datos Sintéticos
- El escaneo automatizado en todo el repositorio (excluyendo `node_modules`) arrojó **`0` secretos, tokens o claves privadas**, **`0` datos personales reales** (solo nombres ficticios como `Ana Pérez`, `Mateo Vargas`, `Huesped Sintetico VU_IT`) y **`0` marcadores `TODO` / `FIXME` / `HACK` sin resolver**.

---

## 5. Hallazgos Clasificados por Severidad

### 5.1. Hallazgos sobre los Entregables y Suites de QA (Para Remediación / Cierre)

#### `[Medium]` `REV-01` — Evidencia remota de ejecuciones exitosa y fallida en GitHub Actions pendiente de `git commit` y `git push`
- **Ubicación:** `.github/workflows/qa.yml:1-252`, `qa-deliverables/06-cicd/cicd-pipeline.md:8,87-97`, `qa-deliverables/00-intake/traceability-matrix.md:61` y estado del repositorio Git local (`Reserva360/.git`).
- **Evidencia:** El enunciado (`docs/enunciado-proyecto-final.md:132`) incluye como entregable final *"Workflow(s) CI/CD y evidencia de ejecuciones exitosas y fallidas"*. Aunque el workflow está correctamente construido, validado localmente en todas sus etapas y provisto de un disparador `workflow_dispatch` (`max_query_p95_ms: "1"` en `qa.yml:22-26,189-195`) para provocar un bloqueo limpio de `QG-05`, el repositorio Git local en `Reserva360` aún no registra commits ni remoto `origin`. En consecuencia, las corridas remotas en GitHub Actions están honestamente declaradas como `READY FOR PUSH` (`NOT RUN` en servidor remoto).
- **Acción requerida (Compuerta Humana):** Confirmar con el propietario del repositorio el `git commit` inicial y `git push -u origin main` hacia GitHub, ejecutar una corrida manual con `max_query_p95_ms=1` y adjuntar los enlaces/capturas de ambas ejecuciones (`PASS` y `FAIL`).

#### `[Medium]` `REV-02` — `FINAL-REPORT.md` referenciado antes de su creación y filas `PENDING` sin actualizar en `traceability-matrix.md`
- **Ubicación:** `README.md:80,154` y `qa-deliverables/00-intake/traceability-matrix.md:62-63`.
- **Evidencia:**
  1. `README.md:80` (árbol del proyecto) y `README.md:154` (tabla de cobertura de la rúbrica) citan `qa-deliverables/FINAL-REPORT.md`, archivo que todavía no existe en `qa-deliverables/` (corresponde al paso final del orquestador posterior a esta revisión).
  2. `qa-deliverables/00-intake/traceability-matrix.md:62` mantiene `REQ-DOC-01` (`README.md`) con estado `PENDING` a pesar de que `README.md` ya fue implementado; la línea `63` (`REQ-DOC-02`) también permanece en `PENDING`.
- **Acción requerida (Orquestador):** Generar `qa-deliverables/FINAL-REPORT.md` integrando el resultado de esta auditoría y actualizar `traceability-matrix.md:62-63` a `PASS`.

#### `[Low]` `REV-03` — Desfase menor de identificadores `INT-*` y conteos planificados frente a los implementados en `test-strategy.md`
- **Ubicación:** `qa-deliverables/01-strategy/test-strategy.md:93,95,97,163-164,167`.
- **Evidencia:** Como `test-strategy.md` se redactó en la Fase 2 antes de que los especialistas agregaran casos adicionales, su tabla de riesgos cita `INT-06` para concurrencia, `INT-05` para caída de `Inventory` e `INT-04` para validación `400` (en `tests/integration/booking-inventory.integration.test.js` esos casos son `INT-07` en línea `212`, `INT-06` en línea `187` e `INT-05` en línea `142`, tras haberse insertado `INT-03` en línea `95`). Asimismo, la tabla de cobertura de `test-strategy.md:163-167` menciona como *Cobertura Planificada* `6` pruebas de integración, `5` interacciones Pact y `2` experimentos de resiliencia, mientras que la entrega final alcanzó **`7`**, **`6`** y **`5`** respectivamente.
- **Acción recomendada:** Sincronizar las referencias de IDs y conteos finales en `test-strategy.md` o dejar nota explícita de superación del plan inicial en `FINAL-REPORT.md`.

#### `[Low]` `REV-04` — Invocación directa al Mock Server en 4 de 6 contratos de consumidor Pact y matcher `boolean(false)` por tipo en `CON-06`
- **Ubicación:** `tests/contract/booking.consumer.pact.test.js:51-61,131-142,167-177,203-211,231`, `pacts/booking-api-inventory-api.json:91-97` y `tests/contract/inventory.provider.pact.test.js:32-39`.
- **Evidencia:**
  1. `CON-02` y `CON-06` levantan el proceso real `Booking API` (`startBooking`) contra el Mock Server de Pact, pero `CON-01`, `CON-03`, `CON-04` y `CON-05` ejecutan `fetch(mockServer.url + ...)` directamente desde el test (debido a que `src/booking.js` encadena `GET /availability` y `POST /reserve` en una sola transacción).
  2. En `CON-06` (`línea 231`), `MatchersV3.boolean(false)` genera un matcher de tipo (`"match": "type"`), a diferencia de `CON-01` que usa igualdad estricta `equal(true)`.
  3. En `PROV-01` (`inventory.provider.pact.test.js:32-39`), los `stateHandlers` son funciones vacías que se apoyan en el estado inicial en memoria de `src/inventory.js:5-9` usando IDs disjuntos (`R101`, `R102`, `R103`, `R999`).
- **Acción recomendada:** No bloquea la entrega (los 6 contratos publicados en `pacts/booking-api-inventory-api.json` son exactos, se verifican contra `src/inventory.js` real y `PROV-02` comprueba detección de rupturas). En mantenimiento futuro, encadenar interacciones en `PactV3` y usar `equal(false)` fortalecería aún más la suite consumidor.

#### `[Low]` `REV-05` — Artefacto CI `k6-performance-results` empaqueta los JSON base versionados junto con la corrida de CI
- **Ubicación:** `.github/workflows/qa.yml:197-204` y `performance/results/*.json`.
- **Evidencia:** El job `performance-k6-gate` publica la carpeta completa `performance/results/`. Dado que los 4 resúmenes locales (`smoke`, `load`, `spike`, `stress`) están en el árbol del proyecto como evidencia del informe de rendimiento, una corrida estándar de CI (`smoke`) actualizará `smoke-summary.json` y subirá en el mismo ZIP los otros 3 archivos previos.
- **Acción recomendada:** Sin impacto en el bloqueo del *Quality Gate*; opcionalmente restringir `path:` en `qa.yml:202` al archivo `${SCENARIO}-summary.json` ejecutado o documentar este detalle en `FINAL-REPORT.md`.

---

### 5.2. Defectos Latentes Verificados en la Aplicación Base (`src/*.js` — Preservados sin Modificación Silenciosa)

El auditor verificó directamente sobre el código fuente que los defectos reportados por el equipo de QA en `assignment-analysis.md:146-160` y `resilience-report.md:56-64` son **100% reales** y fueron correctamente preservados sin alterar el código funcional entregado:
1. **`src/booking.js:13-14,21-22,42-44` (`FINDING-01`):** Falta `!roomId.trim()`; enviar `roomId: ""` supera la validación `400`, golpea `GET /rooms//availability` en Express (`404` HTML), falla al parsear `.json()` y devuelve erróneamente `503 INVENTORY_SERVICE_UNAVAILABLE`.
2. **`src/booking.js:21,28` y `src/gateway.js:15` (`FINDING-03` / `GAP-RES-01`):** Llamadas `fetch()` sin `AbortSignal.timeout()`, verificado experimentalmente en `RES-04`.
3. **`src/gateway.js:24,28` (`FINDING-04`):** Asignación inefectiva a `req.path` (propiedad *getter* de solo lectura en Express 4) cuando se invoca la raíz `/api/inventory` o `/api/bookings` sin subruta.
4. **`src/gateway.js:31`, `src/booking.js:9`, `src/inventory.js:11` (`FINDING-05` / `GAP-RES-02`):** *Shallow healthchecks* que responden `status: "UP"` aunque las dependencias críticas estén caídas (verificado en `RES-01` y `RES-02`).
5. **`src/inventory.js:5-9,23-29` (`FINDING-02` / `GAP-RES-03`):** Estado exclusivamente en memoria con solo 2 habitaciones disponibles y mutaciones `POST` sin soporte de `Idempotency-Key` (verificado en `RES-05`).

---

## 6. Comandos Ejecutados Durante la Auditoría Independiente

| Comando Ejecutado | Propósito de la Verificación | Resultado Observado | Estado Real |
| :--- | :--- | :--- | :---: |
| `npm test` | Ejecución integral en cadena: `build` + `test:integration` + `test:contract` (`consumer` + `provider`) + `test:resilience` + `test:e2e` | Exit code `0` en `56s`: Build `UP`, Integración `7/7 PASS`, Pact Consumidor `6/6 PASS`, Pact Proveedor `2/2 PASS`, Resiliencia `5/5 PASS`, Playwright Chromium `5/5 PASS` (`25/25` tests aprobados). | **`PASS`** |
| `npm ci --dry-run` | Validar sincronización estricta entre `package.json` y `package-lock.json` e inclusión de binarios Linux para `ubuntu-latest` en CI | Exit code `0` (`3s`): Lockfile íntegro; incluye `@pact-foundation/pact-core-linux-x64-glibc@20.2.0` y bindings multiplataforma. | **`PASS`** |
| `k6 version` | Comprobar disponibilidad del binario Grafana k6 en el entorno | `k6.exe v2.4.0 (commit/dd9395906d, go1.26.11, windows/amd64)` | **`PASS`** |
| `k6 inspect -e SCENARIO=<smoke\|load\|spike\|stress> performance/reserva360.k6.js` | Validar compilación del script k6, perfiles de VUs/etapas y los 7 thresholds configurados en los 4 escenarios | Exit code `0` en los 4 perfiles (`smoke`, `load`, `spike`, `stress`); executors y thresholds validados sin errores. | **`PASS`** |
| Escaneo estático PowerShell (`Select-String` XPath / `waitForTimeout` / `TODO` / Secretos) | Verificar ausencia de selectores XPath, esperas fijas, `TODO`/`FIXME` pendientes, tokens o credenciales en todo el repositorio | `0` XPath, `0` `waitForTimeout`, `0` `TODO`/`FIXME` sin resolver, `0` secretos o llaves expuestas. | **`PASS`** |
| Auditoría automatizada de métricas `performance/results/*.json` | Contrastar matemáticamente los 4 archivos JSON crudos de k6 contra `performance-report.md` y `README.md` | `165,312` `http_reqs` y `330,620` `checks` (`100%` pass rate); coincidencia decimal exacta en todas las tablas del informe. | **`PASS`** |
| `git rev-parse --show-toplevel` / `git symbolic-ref --short HEAD` / `git remote -v` | Verificar raíz del repositorio para `.github/workflows/qa.yml`, nombre de rama y estado de remotos | Raíz correcta en `.../Reserva360`, rama activa `main`, `0` commits y sin remoto `origin` configurado aún. | **`PASS`** |
| `npm run perf:all` (`smoke` + `load` + `spike` + `stress`, ~17 min) | Re-ejecución completa de carga k6 | Omitido intencionalmente en la sesión de revisión para no repetir 17 minutos de carga ya ejecutados; se validó el script con `k6 inspect` y se auditaron los 4 JSON reales existentes. | **`NOT RUN`** *(en revisión; evidencia previa auditada)* |
| Ejecución remota del workflow `.github/workflows/qa.yml` en GitHub Actions | Obtener capturas/logs remotos de corrida exitosa (`PASS`) y bloqueada (`FAIL`) en servidores de GitHub | No ejecutado por política de seguridad: requiere acción/aprobación humana para configurar remoto y ejecutar `git push -u origin main`. | **`NOT RUN`** *(Compuerta Humana)* |

---

## 7. Preguntas Abiertas y Compuertas de Aprobación Humana (*Human Approval Gates*)

1. **Remediación interna inmediata antes del cierre documental (`Orquestador QA`):**
   - Crear `qa-deliverables/FINAL-REPORT.md` consolidando todos los resultados auditados, los defectos latentes detectados en la aplicación base (`FINDING-01..05`) y el estado transparente de CI/CD (`REV-02`).
   - Actualizar `qa-deliverables/00-intake/traceability-matrix.md:62-63` (`REQ-DOC-01` y `REQ-DOC-02`) de `PENDING` a `PASS` (`REV-02`), y opcionalmente alinear los IDs `INT-04..07` y conteos planificados en `qa-deliverables/01-strategy/test-strategy.md:93-97,163-167` (`REV-03`).
2. **Compuerta de Aprobación Humana #1 — Publicación a GitHub (`git push`) y Evidencia Remota CI/CD (`REV-01`):**
   - **Acción bloqueada hasta autorización del usuario:** Crear/vincular el repositorio remoto en GitHub, realizar el commit inicial en la rama `main` y ejecutar `git push -u origin main`.
   - **Captura de evidencia `PASS` y `FAIL`:** Tras el `push` inicial (que generará la corrida `PASS`), disparar manualmente `workflow_dispatch` en la pestaña **Actions** con `max_query_p95_ms = 1` para registrar la corrida `FAIL` bloqueada legítimamente en `QG-05`.
3. **Compuerta de Aprobación Humana #2 — Despliegue Opcional a Entorno Demo (`deploy-demo`):**
   - El job `deploy-demo` (`.github/workflows/qa.yml:230-252`) está protegido por condición explícita (`workflow_dispatch` + `enable_demo_deploy == true` en `refs/heads/main`) y asociado al GitHub Environment `demo-staging`, permitiendo configurar *Required Reviewers* antes de autorizar cualquier promoción de release.
4. **Preguntas abiertas sobre requisitos del negocio:** Ninguna. El enunciado oficial y el comportamiento del código fuente base son claros y no presentan ambigüedades pendientes.


---

## 8. Registro de Remediación Controlada Post-Auditoría (`qa-project-orchestrator`)

Tras recibir este informe independiente, el orquestador aplicó las siguientes correcciones controladas y verificadas:

- **`REV-02` (`[Medium]` $\rightarrow$ RESUELTO):** Generado `qa-deliverables/FINAL-REPORT.md` y actualizados `REQ-DOC-01` y `REQ-DOC-02` a `PASS` en `qa-deliverables/00-intake/traceability-matrix.md`.
- **`REV-03` (`[Low]` $\rightarrow$ RESUELTO):** Sincronizados los identificadores finales (`INT-01..07`, `CON-01..06`, `RES-01..05`) y los conteos entregados (`7` integración, `6` Pact, `5` resiliencia) en `qa-deliverables/01-strategy/test-strategy.md`.
- **`REV-04` (`[Low]` $\rightarrow$ FORTALECIDO):** Actualizado `CON-06` en `tests/contract/booking.consumer.pact.test.js` de `boolean(false)` a igualdad estricta `equal(false)`, regenerado `pacts/booking-api-inventory-api.json` y reverificado `npm run test:contract` (`6/6` + `2/2 PASS`).
- **`REV-05` (`[Low]` $\rightarrow$ RESUELTO):** Ajustado `.github/workflows/qa.yml` para subir específicamente `performance/results/${{ inputs.k6_scenario || 'smoke' }}-summary.json` generado en la corrida de CI.
- **Estado actualizado del proyecto:** **`READY` (100% listo a nivel técnico y documental; pendiente únicamente `REV-01` correspondiente a la compuerta de aprobación humana `git commit` + `git push` a GitHub Actions).**
