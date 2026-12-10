# Reserva360 — Estrategia Integral de QA Automation y Testing Moderno

Solución completa de aseguramiento de calidad para la aplicación distribuida **Reserva360** (Proyecto Final — Módulo 07: *QA Automation y Estrategias de Testing Modernas*).

Incluye estrategia basada en riesgos, pruebas automatizadas de **Integración**, **Contrato (Pact)**, **Interfaz UI/E2E (Playwright)**, **Rendimiento (Grafana k6)**, **Resiliencia y Tolerancia a Fallos**, **Pipeline CI/CD en GitHub Actions con Quality Gates bloqueantes** y trazabilidad extremo a extremo.

---

## 1. Arquitectura de la Aplicación Base

Reserva360 está compuesta por tres servicios Node.js/Express independientes con almacenamiento en memoria:

| Servicio | Archivo | Puerto Default | Responsabilidad |
| :--- | :--- | :---: | :--- |
| **Frontend + API Gateway** | `src/gateway.js` · `public/*` | `3000` | Sirve la UI web y enruta `/api/inventory/*` y `/api/bookings/*`. |
| **Inventory API** *(Proveedor)* | `src/inventory.js` | `4001` | Gestiona catálogo de habitaciones (`R101`, `R102` disponibles; `R103` no disponible) y bloqueo (`HELD`). |
| **Booking API** *(Consumidor)* | `src/booking.js` | `4002` | Valida solicitudes (`customerName`, `roomId`, `nights` 1–30), consulta y reserva en `Inventory API`. |

### Endpoints del Sistema

#### Inventory API (`http://localhost:4001`)
| Método | Endpoint | Comportamiento |
| :--- | :--- | :--- |
| `GET` | `/health` | Estado del servicio (`{ service: "inventory-api", status: "UP" }`) |
| `GET` | `/rooms` | Lista las 3 habitaciones con su disponibilidad actual |
| `GET` | `/rooms/:id` | Detalle de habitación (`200`) o `404 ROOM_NOT_FOUND` |
| `GET` | `/rooms/:id/availability` | Disponibilidad puntual (`200`) o `404 ROOM_NOT_FOUND` |
| `POST` | `/rooms/:id/reserve` | Marca habitación como no disponible (`200 HELD`), `404` o `409 ROOM_UNAVAILABLE` |

#### Booking API (`http://localhost:4002`)
| Método | Endpoint | Comportamiento |
| :--- | :--- | :--- |
| `GET` | `/health` | Estado del servicio (`{ service: "booking-api", status: "UP" }`) |
| `GET` | `/bookings` | Lista las reservas confirmadas en memoria |
| `POST` | `/bookings` | Crea reserva (`201 CONFIRMED`) o retorna `400`, `404`, `409`, `503` |

#### Gateway (`http://localhost:3000`)
- `GET /` (Interfaz web) · `GET /api/health`
- Proxy Inventario: `GET /api/inventory/rooms`, `GET /api/inventory/rooms/:id`, `GET /api/inventory/rooms/:id/availability`, `POST /api/inventory/rooms/:id/reserve`
- Proxy Reservas: `GET /api/bookings/bookings`, `POST /api/bookings/bookings`

---

## 2. Estructura del Proyecto y Entregables de QA

```text
Reserva360/
├── .github/
│   ├── skills/                              # 9 Agent Skills especializados de QA
│   └── workflows/
│       └── qa.yml                           # Pipeline CI/CD con 5 Quality Gates bloqueantes
├── docs/
│   └── enunciado-proyecto-final.md          # Enunciado y rúbrica oficial
├── pacts/
│   └── booking-api-inventory-api.json       # Contrato Pact generado (Booking -> Inventory)
├── performance/
│   ├── reserva360.k6.js                     # Suite k6 (smoke, load, spike, stress)
│   ├── run-k6.js                            # Runner con stack aislado automático
│   └── results/                             # Resúmenes JSON reales de los 4 escenarios
├── public/                                  # Frontend estático (index.html, app.js, styles.css)
├── qa-deliverables/
│   ├── 00-intake/
│   │   ├── assignment-analysis.md           # Diagnóstico, inventario compartido y hallazgos
│   │   └── traceability-matrix.md           # Matriz maestra Requisito -> Riesgo -> Evidencia
│   ├── 01-strategy/
│   │   └── test-strategy.md                 # Estrategia de pruebas y matriz de 7 riesgos
│   ├── 02-integration/
│   │   └── integration-test-plan.md         # Plan y evidencia de 7 pruebas de integración
│   ├── 03-contract/
│   │   └── contract-map.md                  # Mapa Pact (6 interacciones + test de ruptura)
│   ├── 04-ui-e2e/
│   │   └── ui-test-matrix.md                # Matriz Playwright POM (5 flujos críticos)
│   ├── 05-performance/
│   │   └── performance-report.md            # Informe técnico k6 (165,312 peticiones reales)
│   ├── 06-cicd/
│   │   └── cicd-pipeline.md                 # Arquitectura CI/CD y Quality Gates QG-01..QG-05
│   ├── 07-resilience/
│   │   └── resilience-report.md             # Matriz de 5 experimentos de resiliencia
│   ├── FINAL-REVIEW.md                      # Auditoría independiente de entregables
│   └── FINAL-REPORT.md                      # Informe ejecutivo final consolidado
├── scripts/
│   └── validate-build.js                    # Validación sintáctica, activos UI y healthchecks
├── src/                                     # Código fuente base (dev.js, gateway.js, inventory.js, booking.js)
├── tests/
│   ├── helpers/
│   │   └── service-runner.js                # Orquestador de procesos reales en puertos efímeros
│   ├── integration/
│   │   └── booking-inventory.integration.test.js
│   ├── contract/
│   │   ├── booking.consumer.pact.test.js
│   │   └── inventory.provider.pact.test.js
│   ├── resilience/
│   │   └── fault-tolerance.test.js
│   └── e2e/
│       ├── fixtures/reserva-fixture.js
│       ├── pages/ReservaPage.js
│       └── reserva360.spec.js
├── package.json
├── playwright.config.js
└── vitest.config.js
```

---

## 3. Requisitos Previos e Instalación

- **Node.js `>= 20`** (verificado con Node.js `v20.x` y `v22.16.0`) y **npm**
- **Grafana k6** instalado en el sistema (`winget install GrafanaLabs.k6` en Windows o `grafana/setup-k6-action` en CI)

### Instalación reproducible
```bash
npm install
npx playwright install chromium
```

### Ejecutar la aplicación manualmente (opcional para exploración visual)
```bash
npm start
```
Abrir `http://localhost:3000` en el navegador (`Ctrl+C` para detener).

> **Nota importante sobre aislamiento:** No necesitas dejar `npm start` corriendo para ejecutar las pruebas automatizadas ni los scripts `npm run perf:*`. Todas las suites levantan y destruyen automáticamente instancias limpias de los servicios en puertos efímeros libres para garantizar independencia total del estado en memoria.

---

## 4. Ejecución Reproducible de Todas las Suites de Prueba

| Nivel / Suite | Comando | Qué Verifica | Resultado Esperado |
| :--- | :--- | :--- | :--- |
| **Suite Funcional Completa** | `npm test` | Ejecuta en cadena `build` + `integration` + `contract` + `resilience` + `e2e` | `100% PASS` |
| **Build & Healthcheck (`QG-01`)** | `npm run build` | Versión Node `>= 20`, `node --check` en código fuente, activos UI y `/health` | `PASS` |
| **Integración (`QG-02`)** | `npm run test:integration` | 7 escenarios reales `Booking <-> Inventory` (éxito, `409`, `404`, `400` sin tráfico upstream, caída `503` y concurrencia) | `7/7 PASS` |
| **Contratos Pact (`QG-03`)** | `npm run test:contract` | Generación Pact de consumidor (`6` interacciones) + verificación contra `Inventory` real + detección de *breaking changes* | `6/6 + 2/2 PASS` |
| **Resiliencia (Módulo 7)** | `npm run test:resilience` | 5 experimentos acotados (caída/recuperación en caliente, aislamiento en Gateway, `500` transitorio, lentitud/timeouts y no-idempotencia) | `5/5 PASS` |
| **UI / E2E Playwright (`QG-04`)** | `npm run test:e2e` | 5 recorridos críticos en Chromium headless con Page Object Model (`playwright-report/index.html`) | `5/5 PASS` |
| **Reporte HTML Playwright** | `npm run test:e2e:report` | Abre en navegador el reporte interactivo de la última corrida E2E | Visualizador HTML |
| **k6 Smoke (`QG-05` — 1 min)** | `npm run perf:smoke` | `1 VU` por `1m` validando thresholds (`http_req_failed < 1%`, `p95 GET < 800ms`, `p95 Booking < 1500ms`) | `PASS` |
| **k6 Load (5 min)** | `npm run perf:load` | Ramp-up hasta `20 VUs` sostenidos (`5m`) | `PASS` |
| **k6 Spike (3 min)** | `npm run perf:spike` | Salto súbito de `4` a `40 VUs` y recuperación (`3m`) | `PASS` |
| **k6 Stress (8 min)** | `npm run perf:stress` | Escalones progresivos `20 -> 40 -> 60 VUs` (`8m`) | `PASS` |

---

## 5. Resumen de Cobertura Frente a la Rúbrica Oficial

| Criterio de Evaluación | Peso | Piso Mínimo | Entregado y Verificado | Documento de Evidencia |
| :--- | :---: | :--- | :--- | :--- |
| **Test Strategy y Riesgos** | `15%` | $\ge 5$ riesgos | **7 riesgos priorizados**, estrategia multicapa y 5 Quality Gates | `qa-deliverables/01-strategy/test-strategy.md` |
| **Pruebas de Integración** | `15%` | $\ge 5$ pruebas | **7 pruebas reales** (incluye bonus de concurrencia) | `qa-deliverables/02-integration/integration-test-plan.md` |
| **Pruebas de Contrato** | `15%` | $\ge 5$ contratos | **6 interacciones Pact** + prueba negativa de ruptura | `qa-deliverables/03-contract/contract-map.md` |
| **Pruebas UI / E2E** | `15%` | $\ge 5$ pruebas | **5 escenarios E2E** en Playwright con POM (0 XPath, 0 sleeps fijos) | `qa-deliverables/04-ui-e2e/ui-test-matrix.md` |
| **Rendimiento con k6** | `20%` | $4$ escenarios | **4 escenarios reales** (`165,312` reqs, `330,620` checks al `100%`) | `qa-deliverables/05-performance/performance-report.md` |
| **Pipeline CI/CD y Gates** | `15%` | Workflow + Gates | **GitHub Actions** (`QG-01..QG-05`), artefactos y simulador de fallo | `qa-deliverables/06-cicd/cicd-pipeline.md` |
| **Documentación y Auditoría** | `5%` | README + Trazabilidad | `README.md`, matriz de trazabilidad, auditoría y reporte final | `qa-deliverables/FINAL-REPORT.md` |
