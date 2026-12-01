import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

test("the root and website-intake routes use identical HTML", () => {
  const rootPage = readFileSync(new URL("../public/index.html", import.meta.url));
  const aliasPage = readFileSync(new URL("../public/website-intake/index.html", import.meta.url));

  assert.ok(
    rootPage.equals(aliasPage),
    "Keep public/index.html and public/website-intake/index.html in sync."
  );
});
