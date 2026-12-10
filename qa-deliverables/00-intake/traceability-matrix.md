# Matriz de Trazabilidad y Plan de Delegación de Especialistas — Reserva360

- **Proyecto:** Reserva360
- **Documento:** Matriz Maestra de Trazabilidad (*Requirement $\rightarrow$ Risk $\rightarrow$ Test Level $\rightarrow$ Artifact $\rightarrow$ Quality Gate*)
- **Skill responsable:** `qa-project-orchestrator`
- **Convención de estados:** `PASS` (ejecutado y verificado) · `IN_PROGRESS` · `PENDING` (aún no implementado) · `NOT RUN` · `FAIL`

---

## 1. Mapa de Riesgos de Referencia Rápida

| ID Riesgo | Riesgo / Impacto en el Negocio | Prioridad |
| :--- | :--- | :---: |
| `RSK-01` | Sobreventa (*overbooking*) o inconsistencia de disponibilidad entre `Booking API` e `Inventory API` ante reservas secuenciales o concurrentes. | **Crítica** |
| `RSK-02` | Incompatibilidad o ruptura silenciosa del contrato HTTP/JSON entre `Booking API` (consumidor) e `Inventory API` (proveedor). | **Alta** |
| `RSK-03` | Caída o lentitud de `Inventory API` provocando reservas huérfanas, errores `500` no controlados o bloqueo indefinido por falta de timeout. | **Alta** |
| `RSK-04` | Defecto en la experiencia de usuario web: permitir elegir habitaciones agotadas (`R103`), no reflejar nuevas reservas o mostrar errores crípticos. | **Alta** |
| `RSK-05` | Procesamiento de solicitudes con datos inválidos (`nights` fuera de `1..30`, nombres vacíos, `roomId` vacío) generando tráfico innecesario o fallos `503` falsos (`FINDING-01`). | **Media-Alta** |
| `RSK-06` | Degradación severa de latencia (`p95`) o errores bajo carga concurrente y picos de tráfico en procesos Node.js single-thread. | **Media-Alta** |
| `RSK-07` | Regresiones no detectadas antes de integrar cambios en `main` por ausencia de pipeline automatizado y *Quality Gates* bloqueantes. | **Alta** |

---

## 2. Matriz Maestra de Trazabilidad

| ID Requisito | Descripción Resumida (Sección Enunciado) | Riesgo(s) Mitigado(s) | Nivel de Prueba / Actividad | Skill Especialista | Artefacto / Archivo Objetivo | Evidencia de Aceptación / Quality Gate | Dependencia | Estado Inicial |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| `REQ-STR-01` | Contexto, arquitectura, alcance e *in/out-of-scope* (5.1) | Todos | Estrategia QA | `qa-test-strategy` | `qa-deliverables/01-strategy/test-strategy.md` | Arquitectura y límites alineados 100% con código real | `00-intake` | `PASS` |
| `REQ-STR-02` | Análisis de $\ge 5$ riesgos priorizados con mitigación (5.1) | `RSK-01..07` | Estrategia QA | `qa-test-strategy` | `qa-deliverables/01-strategy/test-strategy.md` | Matriz Probabilidad $\times$ Impacto con $\ge 5$ riesgos | `00-intake` | `PASS` |
| `REQ-STR-03` | Enfoque justificado por nivel sin duplicidad (5.1) | Todos | Estrategia QA | `qa-test-strategy` | `qa-deliverables/01-strategy/test-strategy.md` | Pirámide/enfoque diferenciando Integración, Contrato, UI y k6 | `00-intake` | `PASS` |
| `REQ-STR-04` | Selección y justificación técnica de herramientas (5.1) | `RSK-07` | Estrategia QA | `qa-test-strategy` | `qa-deliverables/01-strategy/test-strategy.md` | Justificación de Vitest, Pact, Playwright, k6 y GitHub Actions | `00-intake` | `PASS` |
| `REQ-STR-05` | Ambientes, datos sintéticos y aislamiento en memoria (5.1) | `RSK-01` | Estrategia QA | `qa-test-strategy` | `qa-deliverables/01-strategy/test-strategy.md` | Estrategia reproducible de reinicio de procesos/puertos | `00-intake` | `PASS` |
| `REQ-STR-06` | Criterios de entrada, salida, suspensión y reanudación (5.1) | `RSK-07` | Estrategia QA | `qa-test-strategy` | `qa-deliverables/01-strategy/test-strategy.md` | Criterios explícitos y verificables por fase | `00-intake` | `PASS` |
| `REQ-STR-07` | *Quality Gates* y métricas de calidad (5.1) | `RSK-07` | Estrategia QA | `qa-test-strategy` | `qa-deliverables/01-strategy/test-strategy.md` | Umbrales cuantitativos alineados con CI/CD y k6 | `00-intake` | `PASS` |
| `REQ-INT-01` | Reserva exitosa `Booking` $\leftrightarrow$ `Inventory` (5.2) | `RSK-01` | Integración | `qa-integration-testing` | `tests/integration/booking-inventory.integration.test.js` | `HTTP 201 CONFIRMED` + `R101` cambia a `available: false` (`INT-01`) | `01-strategy` | `PASS` |
| `REQ-INT-02` | Rechazo de habitación no disponible `R103` (5.2) | `RSK-01` | Integración | `qa-integration-testing` | `tests/integration/booking-inventory.integration.test.js` | `HTTP 409 ROOM_UNAVAILABLE` + listado reservas sin cambios (`INT-02`, `INT-03`) | `01-strategy` | `PASS` |
| `REQ-INT-03` | Propagación controlada de habitación inexistente (5.2) | `RSK-02` | Integración | `qa-integration-testing` | `tests/integration/booking-inventory.integration.test.js` | `HTTP 404 ROOM_NOT_FOUND` propagado desde `Inventory` (`INT-04`) | `01-strategy` | `PASS` |
| `REQ-INT-04` | Rechazo por datos inválidos sin invocar inventario (5.2) | `RSK-05` | Integración | `qa-integration-testing` | `tests/integration/booking-inventory.integration.test.js` | `HTTP 400 VALIDATION_ERROR` comprobando 0 llamadas a `Inventory` (`INT-05`) + registro de `FINDING-01` | `01-strategy` | `PASS` |
| `REQ-INT-05` | Manejo controlado ante caída de `Inventory API` (5.2) | `RSK-03` | Integración | `qa-integration-testing` | `tests/integration/booking-inventory.integration.test.js` | `HTTP 503 INVENTORY_SERVICE_UNAVAILABLE` + 0 reservas creadas (`INT-06`) | `01-strategy` | `PASS` |
| `REQ-INT-06` | *(Bonus)* Doble reserva concurrente sin inconsistencia (5.2) | `RSK-01` | Integración | `qa-integration-testing` | `tests/integration/booking-inventory.integration.test.js` | `1x HTTP 201` y `4x HTTP 409`; solo 1 reserva registrada (`INT-07`) | `01-strategy` | `PASS` |
| `REQ-CON-01` | Contrato disponibilidad exitosa `200` (5.3) | `RSK-02` | Contrato (Pact) | `qa-contract-testing` | `tests/contract/booking.consumer.pact.test.js` + `inventory.provider.pact.test.js` | Pact JSON generado y verificado contra `Inventory API` real (`CON-01`, `CON-06`) | `01-strategy` | `PASS` |
| `REQ-CON-02` | Contrato disponibilidad inexistente `404` (5.3) | `RSK-02` | Contrato (Pact) | `qa-contract-testing` | `tests/contract/*.pact.test.js` + `pacts/*.json` | Esquema `{ error: { code: "ROOM_NOT_FOUND", message } }` verificado (`CON-02`) | `01-strategy` | `PASS` |
| `REQ-CON-03` | Contrato conflicto al reservar `409` (5.3) | `RSK-01`, `RSK-02` | Contrato (Pact) | `qa-contract-testing` | `tests/contract/*.pact.test.js` + `pacts/*.json` | `POST /rooms/R103/reserve` $\rightarrow$ `409 ROOM_UNAVAILABLE` verificado (`CON-03`) | `01-strategy` | `PASS` |
| `REQ-CON-04` | Contrato reserva de inventario exitosa `200` (5.3) | `RSK-01`, `RSK-02` | Contrato (Pact) | `qa-contract-testing` | `tests/contract/*.pact.test.js` + `pacts/*.json` | `POST /rooms/R102/reserve` $\rightarrow$ `200`, `reserved: true`, `status: "HELD"` (`CON-04`) | `01-strategy` | `PASS` |
| `REQ-CON-05` | Contrato de error estable del proveedor + detección de ruptura (5.3) | `RSK-02` | Contrato (Pact) | `qa-contract-testing` | `tests/contract/*.pact.test.js` + `qa-deliverables/03-contract/contract-map.md` | Verificación proveedor `PASS` (`CON-05`, `PROV-01`) + prueba negativa que detecta ruptura (`PROV-02`) | `01-strategy` | `PASS` |
| `REQ-UI-01` | Carga de pantalla y visualización de habitaciones (5.4) | `RSK-04` | UI / E2E | `qa-ui-e2e-playwright` | `tests/e2e/reserva360.spec.js` + `pages/ReservaPage.js` | `"Servicios operativos"` y 3 habitaciones renderizadas con su estado (`E2E-01`) | `02-int`, `03-con` | `PASS` |
| `REQ-UI-02` | Habitación no disponible no seleccionable (5.4) | `RSK-04` | UI / E2E | `qa-ui-e2e-playwright` | `tests/e2e/reserva360.spec.js` | `<select id="roomId">` excluye `R103` (`E2E-02`) | `02-int`, `03-con` | `PASS` |
| `REQ-UI-03` | Reserva válida completa y confirmación visible (5.4) | `RSK-01`, `RSK-04` | UI / E2E | `qa-ui-e2e-playwright` | `tests/e2e/reserva360.spec.js` | Mensaje `"Reserva B0001 confirmada correctamente."` en `role="status"` (`E2E-03`) | `02-int`, `03-con` | `PASS` |
| `REQ-UI-04` | Solicitud inválida/incompleta muestra validación comprensible (5.4) | `RSK-04`, `RSK-05` | UI / E2E | `qa-ui-e2e-playwright` | `tests/e2e/reserva360.spec.js` | Validación de campo obligatorio y mensaje comprensible en `#message` (`E2E-04`) | `02-int`, `03-con` | `PASS` |
| `REQ-UI-05` | Actualización de disponibilidad y listado post-reserva (5.4) | `RSK-01`, `RSK-04` | UI / E2E | `qa-ui-e2e-playwright` | `tests/e2e/reserva360.spec.js` | Habitación pasa a `"No disponible"` y fila `CONFIRMED` visible en listado (`E2E-05`) | `02-int`, `03-con` | `PASS` |
| `REQ-PERF-01` | Escenario k6 **Smoke** (`1 VU`, `1 min`) (5.5) | `RSK-06` | Performance | `qa-performance-k6` | `performance/reserva360.k6.js` + `results/smoke-summary.json` | `375 reqs`, `100%` checks, `p95 GET 12.54ms`, `p95 Booking 22.08ms` | `01-strategy` | `PASS` |
| `REQ-PERF-02` | Escenario k6 **Load** (ramp-up a `20 VUs`, `5-8 min`) (5.5) | `RSK-06` | Performance | `qa-performance-k6` | `performance/reserva360.k6.js` + `results/load-summary.json` | `30,552 reqs` (`101.79 req/s`), `p95 GET 16.12ms`, `p95 Booking 18.77ms` | `REQ-PERF-01` | `PASS` |
| `REQ-PERF-03` | Escenario k6 **Stress** (hasta `40-60 VUs`, `8-10 min`) (5.5) | `RSK-06` | Performance | `qa-performance-k6` | `performance/reserva360.k6.js` + `results/stress-summary.json` | `113,057 reqs` (`235.28 req/s`), `max 240.66ms` a `60 VUs`, `0%` fallos | `REQ-PERF-01` | `PASS` |
| `REQ-PERF-04` | Escenario k6 **Spike** (pico a `40 VUs`, `3-5 min`) (5.5) | `RSK-06` | Performance | `qa-performance-k6` | `performance/reserva360.k6.js` + `results/spike-summary.json` | `21,328 reqs` (`118.44 req/s`), `p95 GET 13.90ms`, `p95 Booking 16.70ms` | `REQ-PERF-01` | `PASS` |
| `REQ-PERF-05` | Thresholds explícitos, métricas separadas e informe técnico (5.5) | `RSK-06` | Performance | `qa-performance-k6` | `qa-deliverables/05-performance/performance-report.md` | Análisis completo (`GET` vs `Booking`, `201` vs `409`, gráficas y mejoras) | `REQ-PERF-01..04` | `PASS` |
| `REQ-RES-01` | Degradación controlada y recuperación tras caída de `Inventory` | `RSK-03` | Resiliencia | `qa-resilience-testing` | `tests/resilience/fault-tolerance.test.js` | Transición verificada `201` $\rightarrow$ `503` (caída) $\rightarrow$ `201` (recuperación) (`RES-01`, `RES-02`) | `02-int` | `PASS` |
| `REQ-RES-02` | Análisis y prueba acotada de timeouts, *check-then-act* e idempotencia | `RSK-03` | Resiliencia | `qa-resilience-testing` | `qa-deliverables/07-resilience/resilience-report.md` | Evidencia experimental con stub lento, `500` transitorio y no-idempotencia (`RES-03..05`) | `02-int` | `PASS` |
| `REQ-CICD-01` | Workflow GitHub Actions en `PR` y `push` a `main` con Node 20+ (5.6) | `RSK-07` | CI/CD | `qa-cicd-pipeline` | `.github/workflows/qa.yml` | YAML validado con `npm ci` y permisos `contents: read` | Suites listas | `PASS` |
| `REQ-CICD-02` | Ejecución de build, integración, contratos, UI y smoke k6 (5.6) | `RSK-07` | CI/CD | `qa-cicd-pipeline` | `.github/workflows/qa.yml` + `scripts/validate-build.js` | Todos los scripts reales de `package.json` verificados localmente | Suites listas | `PASS` |
| `REQ-CICD-03` | *Quality Gates* bloqueantes y publicación de *artifacts* (5.6) | `RSK-07` | CI/CD | `qa-cicd-pipeline` | `.github/workflows/qa.yml` + `qa-deliverables/06-cicd/cicd-pipeline.md` | `QG-01..05` bloqueantes + 4 artefactos configurados (`if: always()`) | `REQ-CICD-02` | `PASS` |
| `REQ-CICD-04` | Evidencia de ejecución exitosa y fallida bloqueada (5.6, 6) | `RSK-07` | CI/CD | `qa-cicd-pipeline` | `qa-deliverables/06-cicd/cicd-pipeline.md` | Workflow listo con simulador `workflow_dispatch` (`NOT RUN` remoto hasta `git push` autorizado) | Push a GitHub | `READY_FOR_PUSH` |
| `REQ-DOC-01` | `README.md` reproducible con instrucciones completas (6, 8) | `RSK-07` | Documentación | `qa-project-orchestrator` | `README.md` | Guía completa auditada con instalación, comandos y resultados | Todas las fases | `PASS` |
| `REQ-DOC-02` | Auditoría independiente y reporte final consolidado (6, 8) | Todos | Auditoría QA | `qa-deliverables-review` | `qa-deliverables/FINAL-REVIEW.md` + `FINAL-REPORT.md` | Veredicto `READY`, brechas menores remediadas y evidencia real verificada | Todas las fases | `PASS` |

---

## 3. Plan Secuencial de Delegación y Propiedad de Archivos

Para evitar colisiones de edición sobre `package.json` y asegurar consistencia con el inventario compartido de `assignment-analysis.md`, el orden de ejecución con revisión humana por fase es:

1. **Fase 2 — `qa-test-strategy`:** Produce `qa-deliverables/01-strategy/test-strategy.md`.
2. **Fase 3 — `qa-integration-testing`:** Configura `vitest` en `package.json`, crea `tests/helpers/service-runner.js`, `tests/integration/booking-inventory.integration.test.js`, ejecuta las pruebas y documenta resultados reales en `qa-deliverables/02-integration/integration-test-plan.md`.
3. **Fase 4 — `qa-contract-testing`:** Configura `@pact-foundation/pact`, implementa consumidor y verificador en `tests/contract/`, genera `pacts/booking-api-inventory-api.json`, ejecuta verificación contra `src/inventory.js` real y documenta en `qa-deliverables/03-contract/contract-map.md`.
4. **Fase 5 — `qa-ui-e2e-playwright`:** Configura `@playwright/test`, crea `playwright.config.js`, `tests/e2e/pages/ReservaPage.js` y `tests/e2e/reserva360.spec.js`, ejecuta los 5 escenarios en Chromium headless y documenta en `qa-deliverables/04-ui-e2e/ui-test-matrix.md`.
5. **Fase 6 — `qa-performance-k6`:** Implementa `performance/reserva360.k6.js` con los 4 escenarios (`smoke`, `load`, `stress`, `spike`), ejecuta contra entorno local, guarda resúmenes JSON en `performance/results/` y redacta el análisis técnico en `qa-deliverables/05-performance/performance-report.md`.
6. **Fase 7 — `qa-resilience-testing`:** Implementa y ejecuta `tests/resilience/fault-tolerance.test.js` y documenta experimentos y brechas en `qa-deliverables/07-resilience/resilience-report.md`.
7. **Fase 8 — `qa-cicd-pipeline`:** Construye `.github/workflows/qa.yml` invocando únicamente los scripts verificados en `package.json` y documenta los *Quality Gates* en `qa-deliverables/06-cicd/cicd-pipeline.md`.
8. **Fase 9 — `qa-deliverables-review` + Cierre:** Audita de forma independiente todos los entregables (`FINAL-REVIEW.md`), actualiza `README.md` y consolida `FINAL-REPORT.md`.
