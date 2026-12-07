import assert from "node:assert/strict";
import test from "node:test";
import { descriptionToText } from "./catalog-description.mjs";

test("keeps description text while removing markup, attributes, and embedded content", () => {
  const result = descriptionToText(
    '<p>High-speed <strong>data</strong> &amp; coverage</p><a href="javascript:alert(1)" onclick="alert(1)">Details</a><script>alert(1)</script><iframe src="https://example.invalid">embedded</iframe>',
  );

  assert.equal(result, "High-speed data & coverage\nDetails");
  assert.doesNotMatch(result, /javascript:|onclick|alert\(1\)|embedded/i);
});
