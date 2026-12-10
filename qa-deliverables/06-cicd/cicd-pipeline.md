# Arquitectura del Pipeline CI/CD y Gobernanza de Quality Gates — Reserva360

- **Proyecto:** Reserva360 (`reserva360-proyecto-final` v1.0.0)
- **Skill especialista:** `qa-cicd-pipeline`
- **Workflow implementado:** `.github/workflows/qa.yml`
- **Script de validación de build:** `scripts/validate-build.js` (`npm run build`)
- **Estado de validación local:** **`PASS`** (sintaxis YAML verificada, scripts reales comprobados y etapas ejecutadas)
- **Estado de ejecución remota en GitHub:** **`READY FOR PUSH`** *(siguiendo las reglas de seguridad, no se realizan `git push` ni despliegues remotos sin acción/autorización explícita del propietario del repositorio)*.

---

## 1. Disparadores (*Triggers*), Seguridad y Reproducibilidad

El workflow **`Reserva360 QA Pipeline & Quality Gates`** (`.github/workflows/qa.yml`) está diseñado con las siguientes garantías de ingeniería:

1. **Eventos de activación:**
   - `pull_request` hacia la rama `main`: bloquea fusiones que rompan cualquier *Quality Gate*.
   - `push` sobre la rama `main`: certifica continuamente la rama principal.
   - `workflow_dispatch` (ejecución manual bajo demanda): permite elegir el perfil de carga k6 (`smoke`, `load`, `spike` o `stress`), ajustar umbrales (`max_query_p95_ms`, `max_booking_p95_ms`) y habilitar opcionalmente el empaquetado de despliegue demo (`enable_demo_deploy`).
2. **Instalación reproducible:** Todos los jobs utilizan `actions/setup-node@v4` con **Node.js `20`** (`cache: "npm"`) e instalan dependencias mediante **`npm ci`** apoyándose en el `package-lock.json` versionado (que incluye los binarios multiplataforma de Pact Core para `linux-x64-glibc`).
3. **Principio de mínimo privilegio y cero secretos expuestos:**
   - `permissions: contents: read` a nivel global del workflow.
   - Control de concurrencia (`cancel-in-progress` activo en ramas de trabajo y desactivado en `main` para no interrumpir certificaciones de rama principal).

---

## 2. Diagrama de Etapas y Grafo de Dependencias (DAG)

```mermaid
flowchart LR
    QG1["QG-01: build-and-validate (npm ci + npm run build)"]
    QG2["QG-02: integration-and-resilience (12 tests reales)"]
    QG3["QG-03: contract-pact (Consumer + Provider + Breaking Change)"]
    QG4["QG-04: ui-e2e-playwright (5 flujos Chromium headless)"]
    QG5["QG-05: performance-k6-gate (Smoke 1m + Thresholds)"]
    SUM["Consolidación Step Summary"]
    DEP["deploy-demo (Opcional / Manual + Environment demo-staging)"]

    QG1 --> QG2
    QG1 --> QG3
    QG2 --> QG4
    QG3 --> QG4
    QG4 --> QG5
    QG5 --> SUM
    SUM -. "Solo workflow_dispatch + enable_demo_deploy=true en main" .-> DEP
```

> *Por qué `QG-02` y `QG-03` corren en paralelo de forma segura:* En GitHub Actions cada *job* se ejecuta en una máquina virtual `ubuntu-latest` independiente y, además, cada suite levanta sus propios procesos en puertos efímeros aislados, por lo que no comparten estado mutable. `QG-04` (Playwright) y `QG-05` (k6) sólo se disparan si tanto la integración como los contratos aprobaron previamente, optimizando minutos de CI (*fail-fast*).

---

## 3. Especificación de Quality Gates y Artefactos Publicados

| Quality Gate | Job en `qa.yml` | Comando Real (`package.json`) | Condición de Bloqueo (*Fail Condition*) | Artefacto Publicado (`if: always()`) |
| :--- | :--- | :--- | :--- | :--- |
| **`QG-01`** | `build-and-validate` | `npm run build` | Node `< 20`, error de sintaxis (`node --check`), activos UI vacíos o fallo en `/health` inicial. | Logs de validación en consola |
| **`QG-02`** | `integration-and-resilience` | `npm run ci:integration` | Fallo en cualquiera de las `7` pruebas de integración o `5` de resiliencia. | `integration-resilience-report` (`artifacts/integration-resilience-results.json`) |
| **`QG-03`** | `contract-pact` | `npm run test:contract` | Incompatibilidad en cualquiera de las `6` interacciones Pact o fallo en detección de ruptura. | `pact-contracts` (`pacts/booking-api-inventory-api.json`) |
| **`QG-04`** | `ui-e2e-playwright` | `npm run test:e2e` | Fallo en cualquiera de los `5` recorridos críticos de usuario en Chromium headless. | `playwright-e2e-report` (`playwright-report/`, `test-results/`) |
| **`QG-05`** | `performance-k6-gate` | `npm run perf:<scenario>` (default `perf:smoke`) | `http_req_failed >= 1%`, `p95 GET >= 800ms`, `p95 Booking >= 1500ms` o `checks <= 99%` (`k6` devuelve exit code `!= 0`). | `k6-performance-results` (`performance/results/*.json`) |

---

## 4. Variables y Secretos Requeridos en el Repositorio

El pipeline completo de QA (`QG-01` a `QG-05`) **no requiere ningún secreto externo** para ejecutarse en GitHub Actions.

| Nombre | Tipo | Obligatorio | Propósito |
| :--- | :--- | :---: | :--- |
| `NODE_VERSION` | Variable en workflow (`"20"`) | No (incluida) | Fija la versión LTS mayor requerida por `engines.node >= 20`. |
| `PACT_DO_NOT_TRACK` | Variable en workflow (`"true"`) | No (incluida) | Desactiva telemetría anónima del binario nativo Pact Core en CI. |
| `demo-staging` | GitHub Environment (opcional) | Solo si se activa `deploy-demo` | Permite configurar *Required Reviewers* de aprobación humana antes del empaquetado de despliegue demo. |

---

## 5. Validación Local Ejecutada y Guía para Generar Evidencia Pass/Fail en GitHub

### 5.1. Validación Local Observada
- **Consistencia YAML $\leftrightarrow$ `package.json`:** Verificado automáticamente que todos los scripts invocados (`build`, `ci:integration`, `test:contract`, `test:e2e`, `perf:smoke|load|spike|stress`) existen y funcionan.
- **Ejecución local de verificación CI:**
  - `npm run build` $\rightarrow$ **`PASS`** (Node `v22.16.0`, `5` archivos JS verificados con `--check`, activos estáticos verificados y healthchecks `UP`).
  - `npm run ci:integration` $\rightarrow$ **`PASS`** (`12/12` tests aprobados y `artifacts/integration-resilience-results.json` generado).
  - `npm run test:contract` $\rightarrow$ **`PASS`** (`6/6` consumidor + `2/2` proveedor y `pacts/booking-api-inventory-api.json` generado).
  - `npm run test:e2e` $\rightarrow$ **`PASS`** (`5/5` flujos en Chromium headless y `playwright-report/index.html` generado).
  - `npm run perf:smoke` $\rightarrow$ **`PASS`** (`1m`, `100%` checks y `performance/results/smoke-summary.json` generado).

### 5.2. Procedimiento en 2 Pasos para Capturar la Evidencia Oficial en GitHub Actions (`REQ-CICD-04`)

El enunciado exige demostrar en GitHub Actions tanto **una ejecución exitosa** como **una ejecución bloqueada por un Quality Gate** (sin necesidad de ensuciar el código con commits rotos):

1. **Evidencia de Ejecución Exitosa (`PASS`):**
   - Vincular el repositorio remoto en GitHub y hacer `git push -u origin main`.
   - Automáticamente se disparará el workflow y los 6 jobs (`QG-01` $\rightarrow$ `QG-05` + `Consolidación`) quedarán en **verde (`PASS`)**, publicando los 4 paquetes de *artifacts* descargables.
2. **Evidencia de Bloqueo por Quality Gate (`FAIL` controlado en 1 clic):**
   - En la pestaña **Actions** de GitHub, seleccionar **Reserva360 QA Pipeline & Quality Gates** $\rightarrow$ pulsar **Run workflow**.
   - Cambiar el parámetro `max_query_p95_ms` de `800` a **`1`** (exigiendo un umbral imposible de `1 ms` para `p95 GET`) y ejecutar.
   - El pipeline aprobará `QG-01..QG-04`, **fallará legítimamente en `QG-05` (`k6` devuelve exit code `99`)**, bloqueará `Consolidación de Quality Gates` / `deploy-demo`, y aun así publicará el artefacto `k6-performance-results` gracias a `if: always()`.
