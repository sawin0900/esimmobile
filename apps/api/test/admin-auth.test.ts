import assert from "node:assert/strict";
import test from "node:test";
import { getAdminEmails, isAdminEmail } from "../src/lib/admin-auth";

test("admin allowlist parses comma-separated addresses and normalizes case", () => {
  assert.deepEqual(getAdminEmails(" Admin@example.com,ops@example.com , "), ["admin@example.com", "ops@example.com"]);
});

test("admin access requires an exact allowlisted email", () => {
  const allowlist = "owner@example.com,ops@example.com";
  assert.equal(isAdminEmail("OWNER@example.com", allowlist), true);
  assert.equal(isAdminEmail("ops@example.com", allowlist), true);
  assert.equal(isAdminEmail("owner@example.com.attacker.test", allowlist), false);
  assert.equal(isAdminEmail("customer@example.com", allowlist), false);
  assert.equal(isAdminEmail("", allowlist), false);
});
