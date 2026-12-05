import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "../src/worker.js";

function submit(body, contentType, env = {}) {
  return worker.fetch(new Request("https://intake.example.invalid/api/submit", {
    method: "POST",
    headers: { "content-type": contentType },
    body,
  }), env);
}

test("unreadable intake bodies receive a correction response", async () => {
  for (const [body, type] of [
    ['{"email":', "application/json"],
    ["missing multipart boundary", "multipart/form-data"],
  ]) {
    const response = await submit(body, type);
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
      error: "Could not read your intake. Check the form and try again.",
    });
  }
});

test("valid bodies still reach validation and storage", async () => {
  const invalid = await submit("{}", "application/json");
  assert.equal(invalid.status, 400);
  assert.match((await invalid.json()).error, /Missing required fields/);

  const stored = new Map();
  const env = { INTAKE: {
    get: async (key) => stored.get(key),
    put: async (key, value) => { stored.set(key, value); },
  } };
  const data = {
    full_name: "Sample Applicant",
    email: "applicant@example.invalid",
    business_name: "Sample Company",
    products_services: "Simple fixture",
    main_goals: ["Review"],
  };
  const ok = await submit(JSON.stringify(data), "application/json", env);
  assert.equal(ok.status, 200);
  const result = await ok.json();
  assert.equal(result.redirect, "/success");
  assert.equal(JSON.parse(stored.get("sub:" + result.id)).answers.email, data.email);
  assert.deepEqual(JSON.parse(stored.get("meta:ids")), [result.id]);
});
