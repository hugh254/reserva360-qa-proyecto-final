const { test, expect } = require("./fixtures/reserva-fixture");

test.describe("Reserva360 — Flujos Críticos UI / E2E", () => {
  test("E2E-01 (REQ-UI-01): carga la pantalla principal, confirma servicios operativos y presenta las habitaciones con su estado", async ({
    reservaPage,
    page
  }) => {
    await expect(page).toHaveTitle(/Reserva360/);
    await expect(reservaPage.mainHeading).toBeVisible();
    await expect(reservaPage.systemStatus).toHaveText("Servicios operativos");

    await expect(reservaPage.roomCards).toHaveCount(3);
    await expect(reservaPage.roomCard("R101")).toContainText("Suite Andina");
    await expect(reservaPage.roomStatusBadge("R101")).toHaveText("Disponible");

    await expect(reservaPage.roomCard("R102")).toContainText("Habitación Ejecutiva");
    await expect(reservaPage.roomStatusBadge("R102")).toHaveText("Disponible");

    await expect(reservaPage.roomCard("R103")).toContainText("Habitación Familiar");
    await expect(reservaPage.roomStatusBadge("R103")).toHaveText("No disponible");

    await expect(reservaPage.bookingList).toHaveText("Todavía no hay reservas.");
  });

  test("E2E-02 (REQ-UI-02): la habitación no disponible (R103) no puede seleccionarse para una nueva reserva", async ({
    reservaPage
  }) => {
    await expect(reservaPage.systemStatus).toHaveText("Servicios operativos");
    await expect(reservaPage.roomStatusBadge("R103")).toHaveText("No disponible");

    const selectableRoomIds = await reservaPage.getSelectableRoomValues();
    expect(selectableRoomIds).toEqual(["R101", "R102"]);
    expect(selectableRoomIds).not.toContain("R103");
  });

  test("E2E-03 (REQ-UI-03): un usuario completa una reserva válida y recibe confirmación visible", async ({
    reservaPage
  }) => {
    await expect(reservaPage.systemStatus).toHaveText("Servicios operativos");

    await reservaPage.submitBooking({
      customerName: "Ana Pérez",
      roomId: "R101",
      nights: 3
    });

    await expect(reservaPage.statusMessage).toHaveText("Reserva B0001 confirmada correctamente.");
    await expect(reservaPage.customerNameInput).toHaveValue("");
    await expect(reservaPage.nightsInput).toHaveValue("2");
  });

  test("E2E-04 (REQ-UI-04): una solicitud incompleta o inválida muestra validación comprensible y no registra reservas", async ({
    reservaPage
  }) => {
    await expect(reservaPage.systemStatus).toHaveText("Servicios operativos");

    // Caso A: formulario incompleto (sin nombre ni habitación) activa validación nativa HTML5
    await reservaPage.submitButton.click();
    const isNameInvalid = await reservaPage.customerNameInput.evaluate(el => !el.checkValidity());
    const nativeMessage = await reservaPage.customerNameInput.evaluate(el => el.validationMessage);
    expect(isNameInvalid).toBe(true);
    expect(nativeMessage.length).toBeGreaterThan(0);
    await expect(reservaPage.bookingList).toHaveText("Todavía no hay reservas.");

    // Caso B: nombre con espacios en blanco supera minlength HTML5 pero el backend responde validación clara
    await reservaPage.submitBooking({
      customerName: "   ",
      roomId: "R101",
      nights: 2
    });

    await expect(reservaPage.statusMessage).toHaveText(
      "customerName, roomId y nights (1-30) son obligatorios"
    );
    await expect(reservaPage.bookingList).toHaveText("Todavía no hay reservas.");
    await expect(reservaPage.roomStatusBadge("R101")).toHaveText("Disponible");
  });

  test("E2E-05 (REQ-UI-05): tras confirmar una reserva, la habitación pasa a No disponible, sale del selector y aparece en el listado", async ({
    reservaPage
  }) => {
    await expect(reservaPage.systemStatus).toHaveText("Servicios operativos");
    await expect(reservaPage.roomStatusBadge("R102")).toHaveText("Disponible");

    await reservaPage.submitBooking({
      customerName: "Mateo Vargas",
      roomId: "R102",
      nights: 4
    });

    await expect(reservaPage.statusMessage).toHaveText("Reserva B0001 confirmada correctamente.");

    // 1. La tarjeta R102 pasa a estado "No disponible"
    await expect(reservaPage.roomStatusBadge("R102")).toHaveText("No disponible");

    // 2. R102 ya no puede seleccionarse para nuevas reservas
    const remainingSelectable = await reservaPage.getSelectableRoomValues();
    expect(remainingSelectable).toEqual(["R101"]);

    // 3. La reserva confirmada se muestra en el listado inferior
    await expect(reservaPage.bookingRows).toHaveCount(1);
    await expect(reservaPage.bookingRows.first()).toContainText(
      "B0001 · Mateo Vargas · R102 · 4 noches · CONFIRMED"
    );
  });
});
