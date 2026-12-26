const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
describe("regex-aligner initialization cleanup", () => {
  let pack;

  beforeEach(async () => {
    if (lumine.packages.isPackageLoaded("regex-aligner"))
      await lumine.packages.unloadPackage("regex-aligner", { serialize: false });
    pack = lumine.packages.loadPackage("regex-aligner");
    pack.initializeForExternalUse("workspace restoration");
  });

  afterEach(async () => {
    if (lumine.packages.isPackageLoaded("regex-aligner"))
      await lumine.packages.unloadPackage("regex-aligner", { serialize: false });
  });

  it("deactivates before activation and can activate again", async () => {
    const scope = pack.lifecycleContext.subscriptions;
    assert.equal(pack.mainActivationStarted, false);
    await assert.doesNotReject(pack.deactivate());
    assert.equal(scope.disposed, true);
    pack = await lumine.packages.activatePackage("regex-aligner");
    assert.equal(pack.mainActivated, true);
    assert.notEqual(pack.lifecycleContext.subscriptions, scope);
  });

  it("unloads before activation starts", async () => {
    assert.equal(pack.mainInitialized, true);
    assert.equal(pack.mainActivationStarted, false);
    await assert.doesNotReject(
      lumine.packages.unloadPackage("regex-aligner", { serialize: false }),
    );
    assert.equal(lumine.packages.isPackageLoaded("regex-aligner"), false);
  });
});
