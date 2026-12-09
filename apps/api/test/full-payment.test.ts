import assert from "node:assert/strict";
import test from "node:test";
import { isFullPayment } from "../src/lib/full-payment";

test("requires exact positive full payment to the cent", () => {
  assert.equal(isFullPayment("100.00", "100.00"), true);
  assert.equal(isFullPayment("100", "100.00"), true);
  assert.equal(isFullPayment("100.00", "99.99"), false);
  assert.equal(isFullPayment("100.00", "100.01"), false);
  assert.equal(isFullPayment("0.00", "0.00"), false);
  assert.equal(isFullPayment(null, "100.00"), false);
  assert.equal(isFullPayment("100.00", null), false);
  assert.equal(isFullPayment("100.001", "100.00"), false);
  assert.equal(isFullPayment("1e2", "100.00"), false);
});

 

test("full refund requires exact equality in minor units and fails closed", () => {
  assert.equal(isFullPayment("100.00", "100.00"), true);
  assert.equal(isFullPayment("100.00", "99.99"), false);
  assert.equal(isFullPayment("100.00", "100.01"), false);
  assert.equal(isFullPayment("9007199254740993.00", "9007199254740993"), true);
  assert.equal(isFullPayment("9007199254740993.00", "9007199254740992.99"), false);
  assert.equal(isFullPayment("100.00", null), false);
});
