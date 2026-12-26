const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
describe("alignment dialogs in editor windows", () => {
  beforeEach(async () => {
    globalThis.attachToDOM(lumine.workspace.getElement());
    await lumine.packages.activatePackage("regex-aligner");
  });
  afterEach(async () => {
    await lumine.packages.deactivatePackage("regex-aligner");
    await lumine.workspace.discardEditorWindows();
  });
  it("keeps each separator query and editor target local", async () => {
    const workspace = lumine.workspace;
    const first = await workspace.open();
    const extra = await workspace.openEditorWindow({ show: false });
    const second = workspace.buildTextEditor();
    extra.getEditorContainer().getActivePane().activateItem(second, { activatePane: true });
    await lumine.commands.dispatch(first.getElement(), "regex-aligner:toggle");
    await lumine.commands.dispatch(second.getElement(), "regex-aligner:toggle");
    const main = lumine.packages.getActivePackage("regex-aligner").mainModule;
    const local = main.dialogs.get(workspace.getMainWindow()).dialog;
    const remote = main.dialogs.get(extra).dialog;
    assert.equal(local.isVisible(), true);
    assert.equal(remote.element.ownerDocument, extra.getDocument());
    local.miniEditor.setText("local");
    remote.miniEditor.setText("remote");
    assert.equal(local.editor, first);
    assert.equal(remote.editor, second);
    assert.equal(local.miniEditor.getText(), "local");
    await workspace.attachWindow(extra);
    assert.equal(main.dialogs.has(extra), false);
  });
});
