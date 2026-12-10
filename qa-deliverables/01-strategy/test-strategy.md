# Estrategia Integral de Aseguramiento de Calidad (Test Strategy) — Reserva360

- **Proyecto:** Reserva360 (`reserva360-proyecto-final` v1.0.0)
- **Módulo:** 07 — QA Automation y Estrategias de Testing Modernas
- **Entregable:** `qa-deliverables/01-strategy/test-strategy.md`
- **Skill especialista:** `qa-test-strategy`
- **Fuentes de verdad:** `docs/enunciado-proyecto-final.md`, `qa-deliverables/00-intake/assignment-analysis.md` e inspección directa del código fuente (`src/*.js`, `public/*`).

---

## 1. Propósito, Contexto del Sistema y Objetivos de Calidad

### 1.1. Propósito y Contexto
**Reserva360** es una aplicación web distribuida orientada a la consulta de disponibilidad hotelera y confirmación de reservas de habitaciones. A nivel arquitectónico, desacopla la experiencia web y el enrutamiento (`Gateway + UI`) de dos servicios REST independientes con responsabilidades diferenciadas: **`Inventory API`** (propietario del catálogo y disponibilidad de habitaciones) y **`Booking API`** (responsable de validar reglas de reserva y coordinar con inventario antes de confirmar).

Dado que el código funcional ya es provisto como base académica con almacenamiento volátil en memoria, el objetivo de esta estrategia **no es añadir funcionalidades de negocio**, sino establecer una red de verificación automatizada, multicapa y basada en riesgos que prevenga regresiones, incompatibilidades entre servicios, defectos de interfaz y degradaciones de rendimiento dentro de un flujo de entrega continua (CI/CD).

### 1.2. Objetivos de Calidad Verificables
1. **Integridad transaccional entre servicios:** Garantizar que ninguna reserva quede confirmada (`CONFIRMED`) si `Inventory API` no dispone de la habitación o no responde, y que toda reserva confirmada actualice inmediatamente la disponibilidad.
2. **Compatibilidad de contratos Consumidor–Proveedor:** Prevenir rupturas de interfaz entre `Booking API` e `Inventory API` validando método, ruta, cabeceras, códigos HTTP y esquemas JSON tanto de éxito como de error.
3. **Confiabilidad de los flujos críticos de usuario:** Asegurar que la interfaz web refleje fielmente la disponibilidad real, impida seleccionar habitaciones ocupadas, comunique errores comprensibles y actualice su estado tras cada reserva.
4. **Desempeño y estabilidad bajo carga:** Caracterizar la latencia (`p90`, `p95`), el throughput y la tasa de fallos bajo perfiles de carga progresiva, estrés y picos con umbrales explícitos.
5. **Gobernanza automatizada en CI/CD:** Bloquear automáticamente cambios que incumplan cualquiera de los *Quality Gates* funcionales, contractuales o de *smoke performance*, generando evidencias auditables.

> *Nota metodológica:* El diseño de dimensiones de calidad (adecuación funcional, fiabilidad, eficiencia de desempeño y mantenibilidad) toma como referencia conceptual atributos conocidos en ingeniería de calidad de software (como la familia ISO/IEC 25010 e ISO/IEC/IEEE 29119), sin reclamar certificación ni conformidad normativa formal.

---

## 2. Alcance de las Pruebas (*In-Scope* vs. *Out-of-Scope*)

### 2.1. Dentro del Alcance (*In-Scope*)
- **Interacción entre servicios REST (`Booking API :4002` $\leftrightarrow$ `Inventory API :4001`):** Flujos exitosos, validaciones de negocio (`nights` 1–30, `customerName` obligatorio), manejo de habitaciones no disponibles (`409`), inexistentes (`404`), indisponibilidad del proveedor (`503`) y solicitudes concurrentes.
- **Contratos de API (`Consumer-Driven Contracts`):** Las operaciones consumidas realmente en código por `Booking API` sobre `Inventory API` (`GET /rooms/:id/availability` y `POST /rooms/:id/reserve`) en estados exitosos y de error, incluyendo detección de rupturas de esquema.
- **Interfaz Web y API Gateway (`http://localhost:3000`):** Renderizado del catálogo, filtrado de habitaciones ocupadas en el formulario, registro E2E de reservas, validaciones de entrada (HTML5 y backend) y actualización reactiva de la vista.
- **Rendimiento HTTP con Grafana k6:** Ejecución y análisis de los 4 escenarios requeridos (`Smoke`, `Load`, `Stress` y `Spike`) sobre consultas de inventario y creación de reservas.
- **Resiliencia acotada:** Comportamiento ante caída y recuperación de `Inventory API`, evaluación experimental de ausencia de *timeouts* en `fetch()` y análisis de idempotencia.
- **Automatización CI/CD:** Pipeline reproducible en GitHub Actions con *Quality Gates* bloqueantes y publicación de artefactos.

### 2.2. Fuera del Alcance (*Out-of-Scope*)
- Desarrollo de nuevas capacidades de negocio (cancelación de reservas, pasarela de pagos, gestión de fechas de calendario o alta/baja de habitaciones).
- Persistencia en bases de datos externas (SQL/NoSQL): el diseño base opera intencionalmente en memoria.
- Pruebas de autenticación, autorización (`OAuth2/JWT`) o control de roles, dado que la aplicación base es pública y no implementa capa de identidad.
- Pruebas de compatibilidad visual exhaustiva multi-dispositivo o *cross-browser* móvil (la automatización UI se estandariza sobre Chromium en modo *headless* reproducible para CI).
- Pruebas de carga destructivas fuera de `localhost` o del contenedor efímero del runner de CI.

---

## 3. Arquitectura Real y Recorridos Críticos de Negocio

### 3.1. Topología y Flujo de Comunicación Verificado en Código

```mermaid
sequenceDiagram
    actor U as Usuario / Navegador
    participant GW as Gateway + UI (:3000)
    participant BK as Booking API (:4002)
    participant INV as Inventory API (:4001)

    U->>GW: 1. Abre / (carga index.html + app.js)
    GW->>GW: GET /api/health -> 200 UP
    U->>GW: 2. GET /api/inventory/rooms
    GW->>INV: Proxy GET /rooms
    INV-->>U: 200 { data: [R101(true), R102(true), R103(false)] }
    U->>GW: 3. POST /api/bookings/bookings { customerName, roomId, nights }
    GW->>BK: Proxy POST /bookings
    alt Datos inválidos (customerName vacío o nights fuera de 1..30)
        BK-->>U: 400 VALIDATION_ERROR (sin llamar a Inventory)
    else Datos válidos
        BK->>INV: GET /rooms/:id/availability
        INV-->>BK: 200 { roomId, available, checkedAt } o 404 ROOM_NOT_FOUND
        BK->>INV: POST /rooms/:id/reserve (si available == true)
        INV-->>BK: 200 { roomId, reserved: true, status: "HELD" } o 409 ROOM_UNAVAILABLE
        BK-->>U: 201 { data: { id: "B0001", status: "CONFIRMED", ... } }
    end
```

### 3.2. Recorridos Críticos de Negocio (*Critical User & Service Journeys*)
1. **`CJ-01` — Consulta de catálogo y disponibilidad:** Visualización confiable de precios (`$120`, `$85`, `$150`), capacidades y estado disponible/no disponible de `R101`, `R102` y `R103`.
2. **`CJ-02` — Confirmación extremo a extremo de una estadía válida:** Validación de entrada $\rightarrow$ verificación de disponibilidad $\rightarrow$ bloqueo de habitación (`HELD`) $\rightarrow$ emisión de código `B0001` (`CONFIRMED`) $\rightarrow$ actualización inmediata de la vista.
3. **`CJ-03` — Protección contra sobreventa (*Overbooking Prevention*):** Bloqueo determinístico (`409 ROOM_UNAVAILABLE`) tanto en UI (ocultando habitaciones ocupadas del `<select>`) como en API (ante peticiones repetidas o concurrentes).
4. **`CJ-04` — Manejo seguro de entradas erróneas e inexistentes:** Rechazo temprano (`400`) y propagación limpia de recursos no encontrados (`404`) con mensajes legibles.
5. **`CJ-05` — Degradación controlada ante fallo de dependencia:** Respuesta `503 INVENTORY_SERVICE_UNAVAILABLE` cuando `Inventory API` no responde, evitando falsas confirmaciones y recuperándose sin reinicio de `Booking API` cuando `Inventory API` vuelve a estar disponible.

---

## 4. Análisis y Registro de Riesgos Priorizados

**Escala de evaluación:** Probabilidad (`Alta = 3`, `Media = 2`, `Baja = 1`) $\times$ Impacto (`Crítico = 4`, `Alto = 3`, `Medio = 2`, `Bajo = 1`).  
Prioridad: **Crítica** (`9–12`), **Alta** (`6–8`), **Media-Alta** (`4–5`), **Baja** (`1–3`).

| ID | Modo de Fallo y Evidencia en Código | Tipo | Prob. | Impacto | Score / Prioridad | Estrategia de Mitigación | Nivel y Artefacto de Verificación |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| **`RSK-01`** | **Sobreventa (*Overbooking*) o desincronización de stock:** `src/booking.js` ejecuta dos llamadas separadas (*Check-Then-Act*: `GET availability` seguido de `POST reserve`). Bajo reservas consecutivas o simultáneas, un fallo de coordinación permitiría confirmar dos veces la misma habitación. | Funcional / Concurrencia | Alta (3) | Crítico (4) | **12 — Crítica** | Verificar que el bloqueo atómico en `POST /rooms/:id/reserve` (`409`) impida duplicados y que `Booking API` aborte la creación si la segunda llamada falla. | Integración (`INT-01`, `INT-02`, `INT-03`, `INT-07`) y UI (`E2E-02`, `E2E-05`). |
| **`RSK-02`** | **Ruptura silenciosa de contrato entre microservicios:** `Booking API` asume campos exactos (`available`, `error.code`, `status: "HELD"`) de `Inventory API` sin tipado compartido ni esquema OpenAPI. Un cambio menor en `Inventory API` rompería las reservas en producción. | Técnico / Arquitectura | Media (2) | Crítico (4) | **8 — Alta** | Implementar *Consumer-Driven Contracts* con **Pact** cubriendo códigos `200`, `404` y `409`, verificados automáticamente contra `Inventory API` en CI. | Contrato (`CON-01` .. `CON-06` + `PROV-01`, `PROV-02`). |
| **`RSK-03`** | **Fallo o bloqueo por dependencia lenta/caída:** `src/booking.js` y `src/gateway.js` usan `fetch()` sin `AbortSignal.timeout()`. Si `Inventory API` cae o queda colgado, `Booking API` puede fallar o retener conexiones indefinidamente (`FINDING-03`). | Resiliencia / Fiabilidad | Media (2) | Crítico (4) | **8 — Alta** | Probar indisponibilidad real (`503` sin crear reservas), ciclo caída-recuperación y simular latencia upstream documentando la necesidad de timeouts e idempotencia. | Integración (`INT-06`) y Resiliencia (`RES-01` .. `RES-05`). |
| **`RSK-04`** | **Inconsistencia visual o bloqueo deficiente en UI:** Que el usuario pueda seleccionar `R103`, no vea reflejado el cambio de estado tras reservar, o enfrente validaciones silenciosas debido a la combinación de restricciones HTML5 y errores JSON del backend. | Funcional / UX | Media (2) | Alto (3) | **6 — Alta** | Automatizar los 5 recorridos de usuario en Playwright usando *Page Object Model* y selectores accesibles sin esperas fijas. | UI / E2E (`E2E-01` .. `E2E-05`). |
| **`RSK-05`** | **Validación incompleta de payloads (`FINDING-01`):** `src/booking.js:13-14` valida `customerName.trim()` y `nights` (`1..30`), pero no valida `!roomId.trim()`. Enviar `roomId: ""` invoca innecesariamente `Inventory API` y provoca un falso `503` al intentar parsear un `404` HTML. | Funcional / Calidad API | Alta (3) | Medio (2) | **6 — Alta** | Validar corte temprano (`400`) sin tráfico a `Inventory` para entradas inválidas previstas y registrar formalmente el defecto `FINDING-01` con evidencia reproducible. | Integración (`INT-05`) e Informe Final (`FINAL-REPORT.md`). |
| **`RSK-06`** | **Saturación bajo carga y agotamiento del inventario en memoria:** Procesos Node.js single-thread encadenando llamadas HTTP (`Gateway -> Booking -> Inventory`) con solo 2 habitaciones disponibles (`R101`, `R102`), provocando cascada de `409` y posible aumento de `p95` en picos. | Rendimiento | Media (2) | Alto (3) | **6 — Alta** | Ejecutar suite k6 (`Smoke`, `Load`, `Stress`, `Spike`) separando latencia de lectura (`GET`) vs escritura (`POST`) y distinguiendo `409` funcional de errores técnicos. | Performance (`PERF-01` .. `PERF-04`). |
| **`RSK-07`** | **Entrega de cambios sin validación reproducible:** Integración manual a `main` sin ejecutar suites completas ni verificar umbrales, introduciendo regresiones o falsos positivos por estado sucio en memoria. | Proceso / CI/CD | Media (2) | Alto (3) | **6 — Alta** | Construir workflow de GitHub Actions con aislamiento limpio de procesos, *Quality Gates* bloqueantes y publicación obligatoria de artefactos. | CI/CD (`.github/workflows/qa.yml`). |

---

## 5. Enfoque por Nivel de Prueba (*Test Pyramid & Non-Duplication Strategy*)

```mermaid
flowchart TB
    UI["UI / E2E (Playwright) — 5 flujos críticos de negocio en navegador"]
    CON["Contract Testing (Pact) — 5+ acuerdos estructurales Booking <-> Inventory"]
    INT["Integration & Resilience (Vitest) — 6+ interacciones reales entre procesos y fallos"]
    BASE["Static & Syntax Checks (node --check) + Smoke/Load/Stress/Spike (Grafana k6)"]
    UI --- CON --- INT --- BASE
```

### 5.1. Criterio de No Duplicidad entre Niveles

| Nivel | Qué se prueba exactamente | Por qué es necesario en Reserva360 | Qué NO se duplica aquí | Herramienta |
| :--- | :--- | :--- | :--- | :--- |
| **Verificación Estática / Unitaria** | Sintaxis de módulos (`node --check src/*.js`) y reglas puras observables. *Nota:* `src/*.js` arranca `app.listen()` al importarse y no exporta funciones aisladas (`32–48` líneas por archivo). | Detecta errores de sintaxis en menos de `1 s` antes de levantar procesos sin alterar el código base entregado. | No se crean *unit tests* artificiales con mocks pesados que solo probarían el propio mock. | Node.js CLI |
| **Pruebas de Integración** | Colaboración real por red entre `Booking API` e `Inventory API` levantados como procesos separados: mutación de estado, propagación de `404`/`409`, corte temprano `400`, caída `503` y concurrencia. | Comprueba que los dos servicios funcionan juntos de verdad y mantienen consistencia de datos en memoria. | No renderiza HTML/CSS ni verifica compatibilidad de esquemas desacoplada del runtime conjunto. | **Vitest** + `fetch` nativo + `child_process` |
| **Pruebas de Contrato** | Acuerdo explícito Consumidor (`Booking API`) $\leftrightarrow$ Proveedor (`Inventory API`): rutas, métodos, códigos `200`/`404`/`409`, tipos de datos, formato `ISO-8601` y estructura `{ error: { code, message } }`. | Garantiza que `Inventory API` no pueda cambiar nombres de campos o códigos de error sin ser detectado antes del despliegue integrado. | No prueba reglas internas de `Booking API` ni flujos completos con `Gateway`/UI. | **Pact JS** (`@pact-foundation/pact`) |
| **Pruebas UI / E2E** | Los 5 recorridos visibles para el huésped desde el navegador pasando por `Gateway :3000`: renderizado, bloqueo de `R103`, reserva exitosa, feedback de validación y actualización reactiva del DOM. | Valida el cableado `DOM + public/app.js + Gateway + APIs` que ningún test de API por sí solo puede garantizar. | No repite matrices exhaustivas de permutaciones de API, concurrencia ni caída de servicios internos. | **Playwright** (`@playwright/test`) + POM |
| **Rendimiento (Performance)** | Latencia (`avg`, `p90`, `p95`), throughput (`http_reqs`), tasa de error y estabilidad bajo 4 perfiles (`Smoke`, `Load`, `Stress`, `Spike`). | Evalúa si la cadena `Gateway -> Booking -> Inventory` soporta concurrencia sostenida y picos dentro de los SLOs de laboratorio. | No sustituye validaciones funcionales detalladas de UI o contrato. | **Grafana k6** |
| **Resiliencia y Seguridad Básica** | Recuperación post-caída (`503` $\rightarrow$ `201`), comportamiento ante dependencia lenta (ausencia de timeout), análisis de idempotencia e higiene de secretos/datos sintéticos. | Comprueba cómo reacciona y se recupera el sistema cuando las condiciones dejan de ser ideales. | No ejecuta caos destructivo ni ataques de denegación de servicio fuera del entorno local aislado. | **Vitest** + Stub HTTP controlado |

---

## 6. Selección de Herramientas y Justificación Técnica

| Categoría | Herramienta Seleccionada | Alternativas Evaluadas | Justificación Técnica para Reserva360 |
| :--- | :--- | :--- | :--- |
| **Runner API / Integración / Resiliencia** | **Vitest** | Jest, Mocha + Supertest | Arranque ultrarrápido en Node 20/22, soporte nativo de ESM/CommonJS y `async/await`, timeouts configurables por hook de ciclo de vida de procesos y reportería limpia para CI. *(Supertest no aplica directamente porque `src/*.js` no exporta la instancia `app`; usar `fetch` real sobre puertos efímeros prueba la frontera HTTP auténtica).* |
| **Contract Testing** | **Pact (`@pact-foundation/pact`)** | JSON Schema aislado / OpenAPI | `Reserva360` no incluye documento OpenAPI mantenido. Pact implementa *Consumer-Driven Contract Testing* real: genera el artefacto de contrato desde las expectativas del consumidor (`Booking`), lo verifica contra el proveedor real (`Inventory`) y detecta rupturas de compatibilidad. |
| **Automatización UI / E2E** | **Playwright (`@playwright/test`)** | Cypress, Selenium | *Auto-waiting* nativo determinístico, locators orientados a accesibilidad (`getByRole`, `getByLabel`), ejecución *headless* rápida en GitHub Actions y generación automática de reporte HTML, capturas y trazas ante fallos. |
| **Pruebas de Rendimiento** | **Grafana k6** | JMeter, Artillery | Requerido por el enunciado; scripts en JavaScript versionables en Git, soporte nativo de *executors/stages*, métricas personalizadas (`Trend`, `Rate`), *thresholds* con código de salida distinto de cero para *Quality Gates* y bajo consumo de memoria. |
| **CI/CD** | **GitHub Actions** | GitLab CI, Jenkins | Integración nativa con repositorios GitHub (`pull_request` y `push` a `main`), soporte oficial para Node 20+, navegadores de Playwright, `grafana/setup-k6-action` y retención de *artifacts*. |

---

## 7. Ambientes, Datos de Prueba y Estrategia de Aislamiento

### 7.1. Ambientes de Ejecución
1. **Ambiente Local de Ingeniería:** Windows 11 (`Node.js v22.16.0`, `npm 10.9.2`, `k6 v2.4.0`, Chromium gestionado por Playwright). Todos los servicios corren en `127.0.0.1` / `localhost`.
2. **Ambiente CI Efímero:** Runner `ubuntu-latest` de GitHub Actions con `Node.js 20.x`, instalación limpia vía `npm ci` y procesos levantados exclusivamente durante la vida del job.

### 7.2. Estrategia de Datos de Prueba y Aislamiento de Estado en Memoria
El mayor desafío técnico de `Reserva360` es que **`Inventory API` inicia únicamente con 2 habitaciones disponibles (`R101`, `R102`) y 1 ocupada (`R103`), manteniendo todo en memoria sin endpoint `/reset`**.

Para garantizar **independencia, determinismo y cero contaminación entre pruebas** sin alterar la lógica de negocio de `src/*.js`:
1. **Aislamiento por procesos y puertos dedicados en Integración y Resiliencia:** Un utilitario (`tests/helpers/service-runner.js`) levantará instancias frescas de `src/inventory.js` y `src/booking.js` en puertos libres dedicados (`INVENTORY_PORT`, `BOOKING_PORT`, `INVENTORY_URL`), esperando activamente a `GET /health` (`status: "UP"`) antes de cada escenario o bloque y terminando los procesos al finalizar (`afterEach` / `afterAll`).
2. **Estado controlado en Pruebas de Contrato (Pact):**
   - Fase Consumidor: se ejecuta contra el Mock Server de Pact (100% aislado).
   - Fase Proveedor: levanta una instancia limpia de `src/inventory.js` donde `R101` y `R102` están disponibles (`GET /rooms/R101/availability` $\rightarrow$ `200`, `POST /rooms/R102/reserve` $\rightarrow$ `200 HELD`), `R103` está ocupada (`POST /rooms/R103/reserve` $\rightarrow$ `409`) y `R999` no existe (`404`), evitando colisión de estado durante la verificación.
3. **Aislamiento en Pruebas UI (Playwright):** Cada prueba E2E (o fixture de servidor aislado) contará con instancias frescas del stack `Inventory + Booking + Gateway` para que la reserva de `R101` en `E2E-03` no agote ni altere el estado inicial esperado por `E2E-01`, `E2E-02` o `E2E-05`.
4. **Manejo de datos sintéticos y agotamiento en k6:** Se generan identificadores de huésped sintéticos por VU/iteración (`Huésped VU-${__VU}-${__ITER}`). Dado que tras las 2 primeras reservas el inventario legítimamente responde `409 ROOM_UNAVAILABLE`, k6 validará mediante `checks` tanto `201` (cuando hay cupo) como `409` con cuerpo `ROOM_UNAVAILABLE` (cuando el cupo se agotó), contabilizando por separado la tasa de conflictos de negocio frente a fallos técnicos reales (`5xx` / errores de red).

---

## 8. Matriz de Cobertura Consolidada

| Bloque del Enunciado | Requisitos Cubiertos | Riesgos Asociados | Mínimo Exigido | Cobertura Planificada | Artefacto de Prueba | Evidencia Esperada |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **Estrategia QA** | `REQ-STR-01..07` | `RSK-01..07` | 1 doc ($\ge 5$ riesgos) | **7 riesgos** + estrategia integral | `qa-deliverables/01-strategy/test-strategy.md` | Documento auditado y trazado |
| **Integración** | `REQ-INT-01..06` | `RSK-01`, `02`, `03`, `05` | $\ge 5$ pruebas | **7 pruebas** (incluye concurrencia) | `tests/integration/booking-inventory.integration.test.js` | Reporte Vitest `7/7 PASS` + plan |
| **Contratos** | `REQ-CON-01..05` | `RSK-01`, `RSK-02` | $\ge 5$ contratos | **6 interacciones Pact** + test de ruptura | `tests/contract/*.pact.test.js` + `pacts/*.json` | Pact JSON + Verifier `PASS` |
| **UI / E2E** | `REQ-UI-01..05` | `RSK-01`, `04`, `05` | $\ge 5$ flujos E2E | **5 escenarios E2E** con POM | `tests/e2e/reserva360.spec.js` | `playwright-report/` `5/5 PASS` |
| **Rendimiento k6** | `REQ-PERF-01..05` | `RSK-06` | $\ge 4$ escenarios | **4 escenarios** (`Smoke`, `Load`, `Stress`, `Spike`) | `performance/reserva360.k6.js` | JSON summaries + informe técnico |
| **Resiliencia** | `REQ-RES-01..02` | `RSK-03` | Complementario | **5 experimentos** automatizados + análisis | `tests/resilience/fault-tolerance.test.js` | Ejecución `5/5 PASS` + reporte brechas |
| **CI/CD** | `REQ-CICD-01..04` | `RSK-07` | 1 pipeline con gates | **Workflow completo** + artefactos + evidencia Pass/Fail | `.github/workflows/qa.yml` | Runs verificables en GitHub Actions |

---

## 9. Criterios del Ciclo de Pruebas, Severidad y Regresión

### 9.1. Criterios de Entrada, Salida, Suspensión y Reanudación
- **Criterios de Entrada (*Entry Criteria*):**
  1. Entorno con Node.js `>= 20` y dependencias instaladas sin errores (`npm ci` / `npm install`).
  2. Los tres servicios base responden `status: "UP"` en sus endpoints `/health` (`/api/health`).
  3. Inventario compartido de interfaces (`assignment-analysis.md`) aprobado como línea base.
- **Criterios de Salida (*Exit Criteria*):**
  1. `100%` de los requisitos obligatorios del enunciado implementados y trazados a evidencia real.
  2. `100%` de aprobación (`PASS`) en las suites automatizadas de Integración ($\ge 5$), Contrato ($\ge 5$) y UI/E2E ($\ge 5$).
  3. Ejecución completada de los 4 escenarios k6 con métricas exportadas, *thresholds* de Smoke superados e interpretación técnica de hallazgos/límites.
  4. Pipeline CI/CD operativo demostrando bloqueo ante fallos y publicación de artefactos.
  5. Defectos detectados en la aplicación base (como `FINDING-01` o `FINDING-03`) documentados con severidad, pasos de reproducción e impacto.
- **Criterios de Suspensión (*Suspension Criteria*):**
  1. Fallo de arranque de cualquiera de los 3 procesos base (`EADDRINUSE` por puertos bloqueados o error fatal en runtime).
  2. Inestabilidad del entorno anfitrión (agotamiento de CPU/puertos efímeros) que invalide las mediciones de rendimiento en k6.
- **Criterios de Reanudación (*Resumption Criteria*):**
  1. Liberación verificada de puertos y comprobación exitosa de `GET /health` en los tres servicios.
  2. Re-ejecución limpia desde estado en memoria recién inicializado.

### 9.2. Clasificación de Severidad de Defectos y Política de Regresión
- **Crítica (`S1`):** Sobreventa de habitación ocupada, confirmación `201` cuando `Inventory API` falla, pérdida de integridad o fallo del pipeline sin bloqueo.
- **Alta (`S2`):** Ruptura de contrato entre `Booking` e `Inventory`, código HTTP engañoso ante entradas inválidas (`FINDING-01`: `503` en vez de `400`), ausencia de timeouts en llamadas entre servicios (`FINDING-03`) o flujo principal roto en UI.
- **Media (`S3`):** Mensajes de validación ambiguos en casos borde o degradación moderada de `p95` bajo estrés extremo.
- **Baja (`S4`):** Detalles cosméticos de interfaz o rutas no utilizadas por el frontend (`FINDING-04`).
- **Política de Regresión:** En cada *Pull Request* y *push* a `main` se ejecuta automáticamente la regresión completa de **Sintaxis + Integración + Contratos Pact + UI Playwright + Performance Smoke (k6)**. Los perfiles pesados (`Load`, `Stress`, `Spike`) se ejecutan localmente o bajo demanda (`workflow_dispatch`) para proteger recursos de CI sin perder cobertura rápida en cada cambio.

---

## 10. Quality Gates y Métricas de Calidad

### 10.1. Quality Gates Bloqueantes en CI/CD

| Gate | Etapa del Pipeline | Condición de Aprobación (*Pass Criteria*) | Acción ante Incumplimiento |
| :--- | :--- | :--- | :--- |
| **`QG-01`** | Build / Validación Sintáctica | `node --check` exitoso sobre `src/*.js` y `npm ci` sin errores | **Bloquea pipeline** inmediatamente |
| **`QG-02`** | Pruebas de Integración y Resiliencia | `100%` de casos pasando (`0` fallos en los $\ge 6$ escenarios) | **Bloquea merge / entrega** |
| **`QG-03`** | Verificación de Contratos (Pact) | `100%` de interacciones generadas por consumidor y verificadas por `Inventory API` | **Bloquea merge / entrega** |
| **`QG-04`** | Pruebas UI / E2E (Playwright) | `5/5` recorridos críticos pasando sin reintentos fallidos definitivos | **Bloquea merge** y adjunta trazas/reporte HTML |
| **`QG-05`** | Performance Smoke (k6) | `http_req_failed < 1%`, `p95(GET) < 800 ms`, `p95(Booking) < 1500 ms`, `checks > 99%` | **Bloquea merge** y publica resumen JSON |

> *Justificación de los umbrales de rendimiento:* Los valores `http_req_failed < 1%`, `p95 GET < 800 ms` y `p95 Booking < 1500 ms` corresponden a los objetivos académicos de referencia definidos en la sección 5.5 del enunciado oficial. Se justifica que el umbral de `Booking` (`1500 ms`) sea casi el doble que el de consulta (`800 ms`) porque una creación de reserva atraviesa tres saltos de red síncronos (`Cliente -> Gateway -> Booking -> Inventory x2`), mientras que una consulta realiza un único salto de lectura.

### 10.2. Métricas de Calidad a Reportar
1. **Cobertura de Requisitos (`ReqCov`):** $\frac{\text{Requisitos con prueba/artefacto ejecutado}}{\text{Total requisitos obligatorios}} \times 100$ (Meta: **`100%`**).
2. **Cobertura de Riesgos Críticos/Altos (`RiskCov`):** Porcentaje de riesgos `Críticos` y `Altos` cubiertos por al menos una verificación automatizada (Meta: **`100%`**).
3. **Tasa de Éxito Funcional (`Pass Rate`):** Porcentaje de pruebas automatizadas en estado `PASS` con evidencia de ejecución real (Meta: **`100%`**).
4. **Indicadores de Desempeño y Fiabilidad (k6):** Latencia media, `p90`, `p95`, throughput (`req/s`), tasa de fallos técnicos (`http_req_failed`) y tasa de rechazo funcional por agotamiento de stock (`409`).
5. **Defectos Detectados pre-entrega:** Conteo y severidad de defectos/brechas reales identificados en la aplicación base mediante inspección y pruebas.

---

## 11. Supuestos Explícitos y Preguntas Abiertas

- **Supuestos:**
  1. Se preserva intacto el código fuente funcional de `src/` y `public/` para evaluar el sistema tal como fue entregado, gestionando el reinicio de datos mediante aislamiento de procesos.
  2. Las mediciones de rendimiento reflejan la capacidad de un entorno de laboratorio monomáquina (`localhost` / runner estándar de CI) y constituyen una línea base comparativa (*baseline*), no una certificación de capacidad productiva en nube.
  3. El despliegue en CI/CD es opcional según la sección 5.6 del enunciado; se modelará como un job de despliegue simulado/controlado estrictamente condicionado (`needs: [...]`) a la aprobación de todos los *Quality Gates* previos, sin publicar a infraestructura externa no autorizada.
- **Preguntas abiertas (`OPEN QUESTIONS`):** Ninguna pendiente. La estrategia queda lista para habilitar las Fases 3 (`qa-integration-testing`) y 4 (`qa-contract-testing`).
