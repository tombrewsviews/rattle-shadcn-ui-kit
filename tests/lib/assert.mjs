// Assertions for component tests: node:assert/strict plus a few DOM-oriented helpers.
import assert from "node:assert/strict";

/** |a - b| <= tol */
assert.near = (a, b, tol = 1, message) => {
  if (!(Math.abs(a - b) <= tol)) throw new assert.AssertionError({ message: message || `expected ${a} to be within ${tol} of ${b}`, actual: a, expected: b });
};

export default assert;
