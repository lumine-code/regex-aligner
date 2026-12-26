const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
describe("Regex Aligner command editor targets", () => {
  let first, second, firstPane, main;

  beforeEach(async (t) => {
    for (const operation of ["openExternal", "openPath", "showItemInFolder", "openApplication"]) {
      t.mock.method(lumine.shell, operation, async () => "");
    }
    t.mock.method(lumine.application, "openWindow", async () => {});
    globalThis.attachToDOM(lumine.views.getView(lumine.workspace));
    await lumine.packages.activatePackage("language-text");
    first = await lumine.workspace.open();
    firstPane = lumine.workspace.paneForItem(first);
    firstPane.splitRight();
    second = await lumine.workspace.open();
    first.setText("x = 1\nyyy = 2\n");
    second.setText("a = 3\nbbb = 4\n");
    for (const editor of [first, second]) {
      editor.setCursorBufferPosition([0, 2]);
      editor.addCursorAtBufferPosition([1, 4]);
    }
    firstPane.activate();
    assert.equal(lumine.workspace.getActiveTextEditor(), first);
    main = (await lumine.packages.activatePackage("regex-aligner")).mainModule;
  });

  afterEach(async () => {
    if (lumine.packages.isPackageLoaded("regex-aligner")) {
      await lumine.packages.unloadPackage("regex-aligner");
    }
    first?.destroy();
    second?.destroy();
    await lumine.fileWatchClient.settlePendingTeardown();
  });

  it("aligns the split editor that dispatched Simple instead of the active editor", () => {
    lumine.commands.dispatch(second.element, "regex-aligner:simple");

    assert.equal(second.getText(), "a   = 3\nbbb = 4\n");
    assert.equal(first.getText(), "x = 1\nyyy = 2\n");
    assert.deepEqual(
      second.getCursors().map((cursor) => cursor.getBufferColumn()),
      [4, 4],
    );
  });

  it("captures the split editor that opens the regex dialog", async () => {
    second.setText("a,bb\nddd,e\n");
    second.setSelectedBufferRange([
      [0, 0],
      [1, 5],
    ]);
    lumine.commands.dispatch(second.element, "regex-aligner:toggle");
    main.dialog.miniEditor.setText(",");
    lumine.commands.dispatch(main.dialog.miniEditor.element, "core:confirm");
    await conditionPromise(() => !main.dialog.isVisible());

    assert.equal(second.getText(), "a   , bb\nddd , e\n");
    assert.equal(first.getText(), "x = 1\nyyy = 2\n");
    assert.equal(main.dialog.isVisible(), false);
  });

  it("does not redirect a workspace command to the active editor", () => {
    assert.equal(
      lumine.commands.canDispatch(lumine.workspace.getElement(), "regex-aligner:simple"),
      false,
    );
    lumine.commands.dispatch(lumine.views.getView(lumine.workspace), "regex-aligner:simple");

    assert.equal(first.getText(), "x = 1\nyyy = 2\n");
    assert.equal(second.getText(), "a = 3\nbbb = 4\n");
  });
  it("leaves readonly editors outside the command and shortcut scope", () => {
    const target = first.getElement();
    assert.ok(
      lumine.keymaps.findKeyBindings({ target, command: "regex-aligner:toggle" }).length > 0,
    );
    target.setAttribute("readonly", "");
    assert.equal(lumine.commands.canDispatch(target, "regex-aligner:toggle"), false);
    assert.equal(
      lumine.keymaps.findKeyBindings({ target, command: "regex-aligner:toggle" }).length,
      0,
    );
  });
  it("closes its own focused dialog through the same toggle and shortcut", () => {
    lumine.commands.dispatch(second.element, "regex-aligner:toggle");
    const target = main.dialog.miniEditor.element;
    assert.equal(lumine.commands.canDispatch(target, "regex-aligner:toggle"), true);
    assert.ok(
      lumine.keymaps.findKeyBindings({ target, command: "regex-aligner:toggle" }).length > 0,
    );
    lumine.commands.dispatch(target, "regex-aligner:toggle");
    assert.equal(main.dialog.isVisible(), false);
  });
});
