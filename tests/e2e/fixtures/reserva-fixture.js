const base = require("@playwright/test");
const { startFullStack } = require("../../helpers/service-runner");
const { ReservaPage } = require("../pages/ReservaPage");

const test = base.test.extend({
  stack: async ({}, use) => {
    const runningStack = await startFullStack();
    try {
      await use(runningStack);
    } finally {
      await runningStack.stopAll();
    }
  },
  reservaPage: async ({ page, stack }, use) => {
    const pom = new ReservaPage(page, stack.gateway.baseUrl);
    await pom.gotoAndWaitReady();
    await use(pom);
  }
});

module.exports = {
  test,
  expect: base.expect
};
