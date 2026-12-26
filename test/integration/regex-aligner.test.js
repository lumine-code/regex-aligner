const { describe, beforeEach, it } = require("node:test");
const assert = require("node:assert/strict");
describe("regex-aligner", () => {
  let workspaceElement, editor, editorElement, mainModule;

  beforeEach(async () => {
    workspaceElement = lumine.views.getView(lumine.workspace);
    globalThis.attachToDOM(workspaceElement);
    editor = await lumine.workspace.open();
    editorElement = lumine.views.getView(editor);
    await lumine.packages.activatePackage("language-text");

    // The package defers activation until one of its commands is dispatched.
    const activation = lumine.packages.activatePackage("regex-aligner");
    lumine.commands.dispatch(editorElement, "regex-aligner:simple");
    mainModule = (await activation).mainModule;
  });

  describe("regex-aligner:simple", () => {
    it("aligns multiple cursors to the rightmost one", async () => {
      editor.setText("a = 1\nbbb = 2\ncc = 3\n");
      editor.setCursorBufferPosition([0, 2]);
      editor.addCursorAtBufferPosition([1, 4]);
      editor.addCursorAtBufferPosition([2, 3]);

      lumine.commands.dispatch(editorElement, "regex-aligner:simple");

      assert.equal(editor.getText(), "a   = 1\nbbb = 2\ncc  = 3\n");
      for (const cursor of editor.getCursors()) {
        assert.equal(cursor.getBufferColumn(), 4);
      }
    });
  });

  describe("regex-aligner:toggle", () => {
    function getDialog() {
      return mainModule.dialog;
    }

    it("shows and hides the regex dialog", async () => {
      lumine.commands.dispatch(editorElement, "regex-aligner:toggle");
      assert.equal(getDialog().isVisible(), true);
      assert.equal(getDialog().miniEditor.getGrammar().scopeName, "text.plain");
      assert.equal(getDialog().miniEditor.getText(), "");
      assert.equal(getDialog().miniEditor.getPlaceholderText(), "Examples: =, [,=], \\s+");

      lumine.commands.dispatch(editorElement, "regex-aligner:toggle");
      assert.equal(getDialog().isVisible(), false);
    });

    it("tabularizes the selection at the regex separator", async () => {
      editor.setText("a,bb,c\nddd,e,ff\n");
      editor.setSelectedBufferRange([
        [0, 0],
        [1, 8],
      ]);

      lumine.commands.dispatch(editorElement, "regex-aligner:toggle");
      const dialog = getDialog();
      dialog.miniEditor.setText(",");
      await dialog.confirm();

      assert.equal(editor.getText(), "a   , bb , c\nddd , e  , ff\n");
      assert.equal(dialog.isVisible(), false);
    });

    it("keeps the dialog open and reports invalid regular expressions", async () => {
      editor.setText("a,b\n");
      editor.setSelectedBufferRange([
        [0, 0],
        [0, 3],
      ]);

      lumine.commands.dispatch(editorElement, "regex-aligner:toggle");
      const dialog = getDialog();
      dialog.miniEditor.setText("([");
      await dialog.confirm();

      assert.equal(dialog.isVisible(), true);
      assert.equal(dialog.inputDialog.getStatus().type, "error");
      assert.ok(dialog.inputDialog.getStatus().message.includes("regular expression"));
    });

    it("preserves an oversized draft across reopen without reading or aligning it", async (t) => {
      lumine.commands.dispatch(editorElement, "regex-aligner:toggle");
      const dialog = getDialog();
      dialog.miniEditor.setText("x".repeat(65537));
      const oversizedRead = t.mock.fn();
      const read = dialog.miniEditor.getText.bind(dialog.miniEditor);
      t.mock.method(dialog.miniEditor, "getText", () => {
        if (dialog.miniEditor.getBuffer().getLength() > 65536) {
          oversizedRead();
          throw new Error("Oversized input read");
        }
        return read();
      });
      const align = t.mock.method(dialog, "tabularize", () => {});
      await dialog.confirm();
      dialog.hide();
      dialog.showForEditor(editor);
      assert.equal(oversizedRead.mock.callCount(), 0);
      assert.equal(align.mock.callCount(), 0);
      assert.equal(dialog.inputDialog.getQueryStatus().available, false);
      assert.equal(dialog.miniEditor.getBuffer().getLength(), 65537);
      assert.equal(dialog.isVisible(), true);
    });

    it("does not duplicate separator capture groups", async () => {
      editor.setText("a,bb,c\nddd,e,ff\n");
      editor.setSelectedBufferRange([
        [0, 0],
        [1, 8],
      ]);

      lumine.commands.dispatch(editorElement, "regex-aligner:toggle");
      const dialog = getDialog();
      dialog.miniEditor.setText("(,)");
      await dialog.confirm();

      assert.equal(editor.getText(), "a   , bb , c\nddd , e  , ff\n");
    });

    it("keeps empty columns and their separators", async () => {
      editor.setText(",a,,b\n,c,,d\n");
      editor.setSelectedBufferRange([
        [0, 0],
        [1, 5],
      ]);

      lumine.commands.dispatch(editorElement, "regex-aligner:toggle");
      const dialog = getDialog();
      dialog.miniEditor.setText(",");
      await dialog.confirm();

      assert.equal(editor.getText(), " , a ,  , b\n , c ,  , d\n");
    });

    it("does not add columns to lines with fewer separators", async () => {
      editor.setText("a,b,c\nd,e\n");
      editor.setSelectedBufferRange([
        [0, 0],
        [1, 3],
      ]);

      lumine.commands.dispatch(editorElement, "regex-aligner:toggle");
      const dialog = getDialog();
      dialog.miniEditor.setText("(,)|(=)");
      await dialog.confirm();

      assert.equal(editor.getText(), "a , b , c\nd , e\n");
    });

    it("aligns zero-width separators without losing the adjacent text", async () => {
      editor.setText("a,bb\nddd,e\n");
      editor.setSelectedBufferRange([
        [0, 0],
        [1, 5],
      ]);

      lumine.commands.dispatch(editorElement, "regex-aligner:toggle");
      const dialog = getDialog();
      dialog.miniEditor.setText("^|(?=,)|$");
      await dialog.confirm();

      assert.equal(editor.getText(), "a   ,bb\nddd ,e\n");
      assert.equal(dialog.isVisible(), false);
    });
  });
});
