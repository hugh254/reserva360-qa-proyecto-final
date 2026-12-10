class ReservaPage {
  /**
   * @param {import('@playwright/test').Page} page
   * @param {string} baseUrl
   */
  constructor(page, baseUrl) {
    this.page = page;
    this.baseUrl = baseUrl;

    // Encabezados e indicadores de estado observables
    this.mainHeading = page.getByRole("heading", { name: "Habitaciones disponibles", level: 1 });
    this.systemStatus = page.locator("#system-status");
    this.roomCards = page.locator("#room-list article.room");

    // Controles del formulario mediante etiquetas accesibles (cero XPath)
    this.customerNameInput = page.getByLabel("Nombre del huésped");
    this.roomSelect = page.getByLabel("Habitación");
    this.nightsInput = page.getByLabel("Noches");
    this.submitButton = page.getByRole("button", { name: "Confirmar reserva" });

    // Mensajes de retroalimentación y listado de reservas
    this.statusMessage = page.getByRole("status");
    this.bookingList = page.locator("#booking-list");
    this.bookingRows = page.locator("#booking-list .booking-row");
  }

  async gotoAndWaitReady() {
    await this.page.goto(this.baseUrl);
    await this.systemStatus.waitFor({ state: "visible" });
  }

  roomCard(roomId) {
    return this.roomCards.filter({ hasText: roomId });
  }

  roomStatusBadge(roomId) {
    return this.roomCard(roomId).locator(".pill");
  }

  async getSelectableRoomValues() {
    return this.roomSelect.locator("option").evaluateAll(options =>
      options.map(opt => opt.value).filter(val => val !== "")
    );
  }

  async submitBooking({ customerName, roomId, nights }) {
    if (customerName !== undefined) {
      await this.customerNameInput.fill(customerName);
    }
    if (roomId !== undefined) {
      await this.roomSelect.selectOption(roomId);
    }
    if (nights !== undefined) {
      await this.nightsInput.fill(String(nights));
    }
    await this.submitButton.click();
  }
}

module.exports = { ReservaPage };
