# Informe Ejecutivo Final de Aseguramiento de Calidad (Final QA Report) — Reserva360

- **Proyecto:** Reserva360 (`reserva360-proyecto-final` v1.0.0)
- **Módulo:** 07 — QA Automation y Estrategias de Testing Modernas
- **Coordinación:** `qa-project-orchestrator` + 8 skills especialistas + auditoría independiente (`qa-deliverables-review`)
- **Estado Técnico Local:** **`READY` (`100%` de suites automatizadas y métricas en `PASS`, `0` hallazgos Críticos/Altos)**
- **Estado CI/CD Remoto:** **`READY FOR HUMAN PUSH`** *(pendiente únicamente autorización del propietario para `git push` a GitHub)*

---

## 1. Resumen Ejecutivo

Se diseñó, automatizó, ejecutó y auditó de manera independiente una estrategia integral de calidad sobre la aplicación distribuida **Reserva360** (`Gateway + UI :3000`, `Inventory API :4001` y `Booking API :4002`), preservando intacto el código funcional entregado para evaluar su comportamiento auténtico.

### Cifras Clave Verificadas
- **Suites funcionales, contractuales, de resiliencia y UI (`npm test`):** **`25/25` pruebas automatizadas aprobadas (`100% PASS`)** ejecutadas contra procesos reales aislados en puertos efímeros:
  - **7 pruebas de integración reales** `Booking API <-> Inventory API` (mínimo exigido: `5`), incluyendo caída real del proveedor (`503`), corte temprano `400` con demostración de `0` peticiones a `Inventory` y concurrencia simultánea sin sobreventa (`Promise.all`).
  - **6 interacciones Consumer-Driven Contract con Pact JS** (mínimo exigido: `5`) verificadas contra `Inventory API` real (`PROV-01`) + **1 prueba negativa automatizada** que comprueba que Pact bloquea *breaking changes* del proveedor (`PROV-02`).
  - **5 escenarios UI / E2E con Playwright + Page Object Model** (mínimo exigido: `5`) sobre Chromium headless, con **`0` selectores XPath** y **`0` esperas fijas (`waitForTimeout`)**.
  - **5 experimentos acotados de resiliencia** (caída y recuperación en caliente, aislamiento de fallos en Gateway, error `500` transitorio, evaluación de falta de timeout y riesgo de reintento ciego en operaciones no idempotentes).
- **Rendimiento con Grafana k6 (`4` escenarios oficiales):** **`165,312` peticiones HTTP ejecutadas** y **`330,620` *checks* de negocio aprobados (`100.00%`)** a lo largo de `Smoke` (`1m`), `Load` (`5m`, `20 VUs`), `Spike` (`3m`, pico `40 VUs`) y `Stress` (`8m`, hasta `60 VUs`), cumpliendo el `100%` de los *thresholds* y confirmando **`0` sobreventas** bajo máxima concurrencia.
- **Gobernanza CI/CD:** Workflow `.github/workflows/qa.yml` con **5 Quality Gates bloqueantes (`QG-01` .. `QG-05`)**, publicación automática de artefactos, principio de mínimo privilegio (`contents: read`), simulador limpio en 1 clic para demostrar bloqueo por *Quality Gate* y despliegue demo opcional protegido.

---

## 2. Matriz Consolidada de Cobertura frente al Enunciado y la Rúbrica (`100%`)

| Criterio Oficial (Rúbrica §8) | Peso | Requisitos Trazados | Piso Exigido | Entregado y Auditado | Evidencia Principal | Estado |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: |
| **1. Test Strategy y análisis de riesgos** | **15%** | `REQ-STR-01..07` | 1 estrategia ($\ge 5$ riesgos) | **7 riesgos priorizados** (`RSK-01..07`), pirámide sin duplicidad, datos y 5 Quality Gates | `qa-deliverables/01-strategy/test-strategy.md` | **`PASS`** |
| **2. Pruebas de integración** | **15%** | `REQ-INT-01..06` | $\ge 5$ escenarios distintos | **7 pruebas reales** (`INT-01..07`, incluye bonus concurrencia) | `tests/integration/booking-inventory.integration.test.js` · `02-integration/integration-test-plan.md` | **`PASS`** |
| **3. Pruebas de contrato** | **15%** | `REQ-CON-01..05` | $\ge 5$ contratos verificables | **6 contratos Pact** (`CON-01..06`) + `PROV-01` + ruptura `PROV-02` | `tests/contract/*.pact.test.js` · `pacts/booking-api-inventory-api.json` · `03-contract/contract-map.md` | **`PASS`** |
| **4. Pruebas UI / E2E** | **15%** | `REQ-UI-01..05` | $\ge 5$ flujos E2E estables | **5 flujos Playwright** (`E2E-01..05`) con POM y fixtures aislados | `tests/e2e/reserva360.spec.js` · `04-ui-e2e/ui-test-matrix.md` | **`PASS`** |
| **5. Rendimiento con k6** | **20%** | `REQ-PERF-01..05` | $4$ escenarios + thresholds + análisis | **`Smoke`, `Load`, `Spike`, `Stress`** (`165,312` reqs, JSONs + análisis) | `performance/reserva360.k6.js` · `performance/results/*.json` · `05-performance/performance-report.md` | **`PASS`** |
| **6. Pipeline CI/CD y Quality Gates** | **15%** | `REQ-CICD-01..04` | Pipeline + bloqueos + reportes | Workflow GitHub Actions (`QG-01..05`) validado localmente; listo para push | `.github/workflows/qa.yml` · `scripts/validate-build.js` · `06-cicd/cicd-pipeline.md` | **`PASS` (Local) / `READY_FOR_PUSH` (Remoto)** |
| **7. Documentación, Resiliencia y Auditoría** | **5%** | `REQ-RES-01..02`, `REQ-DOC-01..02` | `README` + trazabilidad + dominio técnico | `README.md`, matriz, **5 tests de resiliencia** (`5/5 PASS`), `FINAL-REVIEW.md` y este informe | `README.md` · `07-resilience/resilience-report.md` · `FINAL-REVIEW.md` | **`PASS`** |

---

## 3. Inventario de Artefactos Creados y Modificados

### 3.1. Código de Automatización, Configuración y CI/CD
- `package.json` y `package-lock.json`: Dependencias de desarrollo (`vitest`, `@pact-foundation/pact`, `@playwright/test`) y scripts reproducibles (`build`, `test`, `test:integration`, `ci:integration`, `test:contract`, `test:resilience`, `test:e2e`, `perf:smoke|load|spike|stress|all`).
- `vitest.config.js` y `playwright.config.js`: Configuración determinística de runners y reportería HTML/JSON.
- `scripts/validate-build.js`: Verificación de Node `>= 20`, sintaxis (`node --check`), activos estáticos y salud inicial (`QG-01`).
- `tests/helpers/service-runner.js`: Orquestador de procesos reales en puertos efímeros con *readiness polling* sobre `/health`.
- `tests/integration/booking-inventory.integration.test.js`: 7 pruebas de integración reales.
- `tests/contract/booking.consumer.pact.test.js`, `tests/contract/inventory.provider.pact.test.js` y `pacts/booking-api-inventory-api.json`: Suite Consumer-Driven Contract Testing con Pact.
- `tests/e2e/pages/ReservaPage.js`, `tests/e2e/fixtures/reserva-fixture.js` y `tests/e2e/reserva360.spec.js`: Suite UI/E2E con Playwright.
- `tests/resilience/fault-tolerance.test.js`: 5 experimentos acotados de tolerancia a fallos y recuperación.
- `performance/reserva360.k6.js`, `performance/run-k6.js` y `performance/results/{smoke,load,spike,stress}-summary.json`: Suite y evidencias reales de rendimiento con Grafana k6.
- `.github/workflows/qa.yml`: Pipeline CI/CD en GitHub Actions.
- `README.md`: Documentación técnica principal e instrucciones de reproducción.

### 3.2. Documentación de Ingeniería de Calidad (`qa-deliverables/`)
- `qa-deliverables/00-intake/assignment-analysis.md` y `traceability-matrix.md`
- `qa-deliverables/01-strategy/test-strategy.md`
- `qa-deliverables/02-integration/integration-test-plan.md`
- `qa-deliverables/03-contract/contract-map.md`
- `qa-deliverables/04-ui-e2e/ui-test-matrix.md`
- `qa-deliverables/05-performance/performance-report.md`
- `qa-deliverables/06-cicd/cicd-pipeline.md`
- `qa-deliverables/07-resilience/resilience-report.md`
- `qa-deliverables/FINAL-REVIEW.md` y `qa-deliverables/FINAL-REPORT.md`

*(Nota: Los archivos funcionales originales `src/dev.js`, `src/gateway.js`, `src/inventory.js`, `src/booking.js`, `public/index.html`, `public/app.js` y `public/styles.css` se conservaron 100% íntegros).*

---

## 4. Comandos Ejecutados y Estado Exacto Observado

| Comando | Capa Evaluada | Resultado Real Observado | Estado |
| :--- | :--- | :--- | :---: |
| `npm run build` | Build, sintaxis y healthchecks (`QG-01`) | Node `v22.16.0`, `5` archivos JS verificados, activos UI OK, 3 servicios `UP` | **`PASS`** |
| `npm run test:integration` | Integración `Booking <-> Inventory` (`QG-02`) | `7 passed (7)` (`~9.6s–10.5s`) | **`PASS`** |
| `npm run test:contract` | Contratos Pact Consumidor + Proveedor (`QG-03`) | Consumidor `6 passed (6)` + Proveedor/Ruptura `2 passed (2)` (`~8.3s`) | **`PASS`** |
| `npm run test:resilience` | Resiliencia y recuperación (Módulo 7) | `5 passed (5)` (`~8.6s–10.7s`) | **`PASS`** |
| `npm run test:e2e` | UI / E2E Playwright Chromium (`QG-04`) | `5 passed (5)` (`~14.9s–26.3s`) + `playwright-report/index.html` | **`PASS`** |
| `npm test` | Regresión funcional completa en cadena | `25/25` tests aprobados + build OK (`56s`, exit code `0`) | **`PASS`** |
| `npm run perf:smoke` | k6 Smoke (`1 VU`, `1m` — `QG-05`) | `375 reqs`, `749/749` checks (`100%`), `p95 GET 12.54ms`, `p95 Booking 22.08ms` | **`PASS`** |
| `npm run perf:load` | k6 Load (`20 VUs`, `5m`) | `30,552 reqs` (`101.79 req/s`), `61,103/61,103` checks, `p95 GET 16.12ms`, `p95 Booking 18.77ms` | **`PASS`** |
| `npm run perf:spike` | k6 Spike (`pico 40 VUs`, `3m`) | `21,328 reqs` (`118.44 req/s`), `42,655/42,655` checks, `p95 GET 13.90ms`, `p95 Booking 16.70ms` | **`PASS`** |
| `npm run perf:stress` | k6 Stress (`hasta 60 VUs`, `8m`) | `113,057 reqs` (`235.28 req/s`), `226,113/226,113` checks, `max 240.66ms`, `0` sobreventas | **`PASS`** |
| `npm ci --dry-run` | Integridad de lockfile multiplataforma para CI | Lockfile sincronizado con binarios Linux/Windows (`exit code 0`) | **`PASS`** |
| GitHub Actions (remoto) | Ejecución en nube de `.github/workflows/qa.yml` | Bloqueado por política hasta autorización humana de `git push` | **`NOT RUN`** |

---

## 5. Defectos y Brechas Detectados en la Aplicación Base

La estrategia de QA permitió descubrir y documentar con evidencia reproducible los siguientes defectos y limitaciones reales del sistema entregado:

| ID | Severidad | Ubicación en Código Base | Descripción Técnica e Impacto | Evidencia |
| :--- | :---: | :--- | :--- | :--- |
| **`FINDING-01`** | **Alta (`S2`)** | `src/booking.js:13-14,21-22,42` | **Validación omitida para `roomId: ""`:** `typeof roomId !== "string"` no rechaza cadenas vacías. Enviar `roomId: ""` invoca `GET /rooms//availability` en Express (`404` HTML), falla en `.json()` y devuelve un falso **`503 INVENTORY_SERVICE_UNAVAILABLE`** en lugar de `400 VALIDATION_ERROR`. | Inspección estática (`assignment-analysis.md`) |
| **`FINDING-02`** | **Media (`S3`)** | `src/inventory.js:5-9,23-29` | **Agotamiento inmediato del stock en memoria:** Solo existen 2 habitaciones disponibles (`R101`, `R102`) sin liberación ni persistencia; bajo carga continua el `99%+` de solicitudes `POST /bookings` recibe `409 ROOM_UNAVAILABLE`. | `performance-report.md` (`2` confirmadas vs `33,909` `409` en Stress) |
| **`FINDING-03`** / **`GAP-RES-01`** | **Alta (`S2`)** | `src/booking.js:21,28` · `src/gateway.js:15` | **Ausencia de timeouts en `fetch()`:** Una dependencia lenta pero conectada retiene sockets abiertos sin límite de tiempo en `Booking` y `Gateway`. | Experimento `RES-04` (`fault-tolerance.test.js`) |
| **`GAP-RES-03`** | **Alta (`S2`)** | `src/booking.js:11` · `src/inventory.js:23` | **Operaciones de reserva no idempotentes:** Sin `Idempotency-Key`, un timeout ambiguo tras `POST /reserve` bloquea la habitación y provoca `409` si el cliente reintenta. | Experimento `RES-05` (`fault-tolerance.test.js`) |
| **`FINDING-05`** / **`GAP-RES-02`** | **Media (`S3`)** | `src/gateway.js:31` · `src/booking.js:9` | **Healthchecks superficiales (*Liveness-only*):** `/api/health` y `/health` responden `status: "UP"` aunque `Inventory API` esté completamente caído. | Experimentos `RES-01` y `RES-02` |
| **`FINDING-04`** | **Baja (`S4`)** | `src/gateway.js:24,28` | **Asignación inefectiva a `req.path`:** En Express 4 `req.path` es un *getter* de solo lectura; invocar `/api/inventory` sin `/rooms` no redirige como pretendía la línea 24. | Inspección estática (`assignment-analysis.md`) |

- **Preguntas abiertas (`OPEN QUESTIONS`):** Ninguna.

---

## 6. Cómo Reproducir Cada Capa de Pruebas desde Cero

```bash
# 1. Instalar dependencias y navegador Chromium
npm install
npx playwright install chromium

# 2. Ejecutar validación completa (Build + Integración + Pact + Resiliencia + UI E2E)
npm test

# 3. Ejecutar capas individuales
npm run build
npm run test:integration
npm run test:contract
npm run test:resilience
npm run test:e2e

# 4. Ejecutar escenarios de rendimiento k6 (levantan stack aislado automáticamente)
npm run perf:smoke
npm run perf:load
npm run perf:spike
npm run perf:stress
```

---

## 7. Compuertas de Aprobación Humana y Lista de Verificación Pre-Entrega

### Qué requiere acción/aprobación humana
1. **Publicación a GitHub (`git commit` + `git push`):** Para obtener los enlaces/capturas remotas de GitHub Actions (`REQ-CICD-04`), crear un repositorio en GitHub, vincular `origin` y hacer `push` de la rama `main`:
   - **Corrida `PASS`:** Se ejecuta automáticamente al hacer `push` a `main`.
   - **Corrida `FAIL` (evidencia de bloqueo de Quality Gate):** En GitHub $\rightarrow$ **Actions** $\rightarrow$ **Run workflow** $\rightarrow$ ingresar `max_query_p95_ms = 1`.
2. **Aprobación de umbrales productivos y despliegue:** Los *thresholds* (`800 ms` / `1500 ms`) son metas académicas de laboratorio; cualquier promoción a ambientes reales requiere definir SLOs de negocio y aprobar manualmente el entorno `demo-staging`.

### Checklist Final de Revisión Humana (Entrega `.zip` y Defensa)
- [x] Estrategia de pruebas con 7 riesgos priorizados y 5 Quality Gates revisada (`test-strategy.md`).
- [x] `npm test` verificado localmente en verde (`25/25 PASS`).
- [x] 4 resúmenes reales de k6 e informe técnico con gráficas incluidos (`performance-report.md`).
- [x] Auditoría independiente ejecutada y remediada (`FINAL-REVIEW.md`).
- [ ] Subir repositorio a GitHub y verificar 1 corrida `PASS` + 1 corrida `FAIL` (Quality Gate activo) en la pestaña **Actions**.
- [ ] Para el archivo `.zip` de la plataforma académica: **comprimir `Reserva360` excluyendo/eliminando la carpeta `node_modules/`**.
