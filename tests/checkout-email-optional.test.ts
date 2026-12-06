import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("checkout email optional", () => {
  it("allows blank email in the wizard and initialize API", () => {
    const wizard = readFileSync(
      join(process.cwd(), "components/checkout/checkout-wizard.tsx"),
      "utf8"
    );
    const init = readFileSync(
      join(process.cwd(), "app/api/checkout/initialize/route.ts"),
      "utf8"
    );

    assert.match(wizard, /Email \(optional\)/);
    assert.match(wizard, /email\.trim\(\) && !\/\^/);
    assert.doesNotMatch(wizard, /if \(!email\.trim\(\)\) next\.email/);
    assert.doesNotMatch(wizard, /autoComplete="email"\s*\n\s*required/);
    assert.doesNotMatch(init, /Valid email is required/);
    assert.match(init, /Enter a valid email or leave it blank/);
  });
});
