# Matriz de Pruebas UI / E2E con Playwright y Evidencia de Ejecución — Reserva360

- **Proyecto:** Reserva360 (`reserva360-proyecto-final` v1.0.0)
- **Skill especialista:** `qa-ui-e2e-playwright`
- **Herramienta:** Playwright (`@playwright/test` v1.65.2 — Chromium Headless)
- **Artefactos implementados:**
  - Configuración: `playwright.config.js`
  - Page Object Model: `tests/e2e/pages/ReservaPage.js`
  - Fixture de aislamiento de stack completo: `tests/e2e/fixtures/reserva-fixture.js`
  - Suite E2E: `tests/e2e/reserva360.spec.js`
  - Reporte HTML generado: `playwright-report/index.html`
- **Comando de ejecución:** `npm run test:e2e`
- **Estado verificado:** **`PASS (5/5 escenarios aprobados en 26.3s)`**

---

## 1. Arquitectura de Automatización UI (POM, Fixtures y Selectores Estables)

1. **Page Object Model (`ReservaPage.js`):** Encapsula los elementos e interacciones reales de `public/index.html` y `public/app.js` evitando duplicar selectores en los archivos `.spec.js`.
2. **Estrategia de Selectores Accesibles (Cero `XPath`):**
   - `page.getByRole("heading", { name: "Habitaciones disponibles", level: 1 })`
   - `page.getByLabel("Nombre del huésped")`, `page.getByLabel("Habitación")`, `page.getByLabel("Noches")`
   - `page.getByRole("button", { name: "Confirmar reserva" })`
   - `page.getByRole("status")` (mapeado semánticamente a `<p id="message" role="status">`)
   - Locators CSS estables por ID semántico únicamente para contenedores sin rol único (`#system-status`, `#room-list article.room`, `#booking-list`).
3. **Cero esperas fijas (`waitForTimeout` prohibido):** Toda sincronización descansa en *web-first assertions* con *auto-waiting* de Playwright (`await expect(reservaPage.systemStatus).toHaveText("Servicios operativos")`).
4. **Aislamiento total de estado por prueba (`reserva-fixture.js`):** Cada test levanta automáticamente su propio stack efímero (`Inventory API` + `Booking API` + `Gateway + UI`) en puertos libres y lo destruye al concluir. Así, ninguna reserva creada en `E2E-03` contamina la disponibilidad inicial requerida por `E2E-05`.
5. **Diagnóstico listo para CI:** `playwright.config.js` captura automáticamente trazas (`trace: "retain-on-failure"`), capturas de pantalla (`screenshot: "only-on-failure"`), videos ante fallo y el reporte HTML completo (`playwright-report/`).

---

## 2. Matriz de Recorridos de Usuario (*User Journey Matrix*)

| ID Test | Requisito / Riesgo | Recorrido de Negocio Validado | Acciones en el Navegador | Aserciones Observables por el Usuario | Tiempo | Estado |
| :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| **`E2E-01`** | `REQ-UI-01` / `RSK-04` | Carga inicial del portal y presentación del catálogo real | Navegar a la raíz `/` del Gateway. | Título `/Reserva360/`, indicador `"Servicios operativos"`, 3 tarjetas (`R101` y `R102` con `"Disponible"`, `R103` con `"No disponible"`) y texto `"Todavía no hay reservas."`. | `5.4s` | **`PASS`** |
| **`E2E-02`** | `REQ-UI-02` / `RSK-04` | Bloqueo de selección para habitaciones sin disponibilidad | Inspeccionar tarjeta `R103` y desplegable `"Habitación"`. | `R103` exhibe insignia `"No disponible"` y las opciones seleccionables de `<select id="roomId">` son exclusivamente `["R101", "R102"]` (excluye `"R103"`). | `2.5s` | **`PASS`** |
| **`E2E-03`** | `REQ-UI-03` / `RSK-01`, `04` | Confirmación extremo a extremo de una reserva válida | Completar `"Ana Pérez"`, seleccionar `"R101"`, `"3"` noches y pulsar `"Confirmar reserva"`. | `role="status"` muestra `"Reserva B0001 confirmada correctamente."` y el formulario se limpia (`customerName = ""`, `nights = "2"`). | `3.1s` | **`PASS`** |
| **`E2E-04`** | `REQ-UI-04` / `RSK-04`, `05` | Retroalimentación comprensible ante solicitud incompleta o inválida | 1. Pulsar `"Confirmar reserva"` vacío.<br>2. Enviar `customerName: "   "` con `"R101"` y `"2"` noches. | 1. Validación nativa HTML5 bloquea el envío (`checkValidity() === false`, `validationMessage` presente).<br>2. Con espacios en blanco, `role="status"` informa `"customerName, roomId y nights (1-30) son obligatorios"`, no se crean reservas y `R101` sigue `"Disponible"`. | `5.5s` | **`PASS`** |
| **`E2E-05`** | `REQ-UI-05` / `RSK-01`, `04` | Actualización reactiva de disponibilidad y listado post-reserva | Confirmar reserva de `"Mateo Vargas"` sobre `"R102"` por `"4"` noches. | 1. Tarjeta `R102` cambia a `"No disponible"`.<br>2. Selector `"Habitación"` conserva únicamente `["R101"]`.<br>3. `"Reservas registradas"` muestra `"B0001 · Mateo Vargas · R102 · 4 noches · CONFIRMED"`. | `5.7s` | **`PASS`** |

---

## 3. Comandos Reproducibles y Evidencia Real de Ejecución

### 3.1. Comandos Disponibles
```bash
npm run test:e2e          # Ejecución headless reproducible (local y CI)
npm run test:e2e:headed   # Ejecución visual con navegador abierto
npm run test:e2e:report   # Visualización del reporte HTML generado
```

### 3.2. Salida Observada
```text
> reserva360-proyecto-final@1.0.0 test:e2e
> playwright test

Running 5 tests using 1 worker

  ok 1 [chromium] › tests\e2e\reserva360.spec.js:4:3 › Reserva360 — Flujos Críticos UI / E2E › E2E-01 (REQ-UI-01): carga la pantalla principal, confirma servicios operativos y presenta las habitaciones con su estado (5.4s)
  ok 2 [chromium] › tests\e2e\reserva360.spec.js:25:3 › Reserva360 — Flujos Críticos UI / E2E › E2E-02 (REQ-UI-02): la habitación no disponible (R103) no puede seleccionarse para una nueva reserva (2.5s)
  ok 3 [chromium] › tests\e2e\reserva360.spec.js:36:3 › Reserva360 — Flujos Críticos UI / E2E › E2E-03 (REQ-UI-03): un usuario completa una reserva válida y recibe confirmación visible (3.1s)
  ok 4 [chromium] › tests\e2e\reserva360.spec.js:52:3 › Reserva360 — Flujos Críticos UI / E2E › E2E-04 (REQ-UI-04): una solicitud incompleta o inválida muestra validación comprensible y no registra reservas (5.5s)
  ok 5 [chromium] › tests\e2e\reserva360.spec.js:79:3 › Reserva360 — Flujos Críticos UI / E2E › E2E-05 (REQ-UI-05): tras confirmar una reserva, la habitación pasa a No disponible, sale del selector y aparece en el listado (5.7s)

  5 passed (26.3s)
```
