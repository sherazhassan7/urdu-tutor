import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { verifiers, verifyResponse } from "./verify.ts";

function pass(type: string, args: Record<string, unknown>) {
  const result = verifiers[type](args);
  assert.equal(result.ok, true, `expected ok:true, got ${JSON.stringify(result)}`);
}

function fail(type: string, args: Record<string, unknown>) {
  const result = verifiers[type](args);
  assert.equal(result.ok, false, `expected ok:false, got ${JSON.stringify(result)}`);
}

describe("arithmetic_eval", () => {
  test("passing", () => pass("arithmetic_eval", { expr: "3 + 4 * 2", result: 11 }));
  test("wrong answer", () => fail("arithmetic_eval", { expr: "3 + 4 * 2", result: 14 }));
  test("malformed args", () => fail("arithmetic_eval", { expr: 123, result: "eleven" }));
});

describe("compare_fractions", () => {
  test("passing", () =>
    pass("compare_fractions", { a: [3, 4], b: [2, 3], expect: "a_greater" }));
  test("wrong answer", () =>
    fail("compare_fractions", { a: [3, 4], b: [2, 3], expect: "b_greater" }));
  test("malformed args — zero denominator", () =>
    fail("compare_fractions", { a: [3, 0], b: [2, 3], expect: "a_greater" }));
});

describe("add_fractions", () => {
  test("passing", () =>
    pass("add_fractions", { a: [1, 4], b: [1, 4], result: [1, 2] }));
  test("wrong answer — not reduced", () =>
    fail("add_fractions", { a: [1, 4], b: [1, 4], result: [2, 4] }));
  test("malformed args — not a tuple", () =>
    fail("add_fractions", { a: [1, 4], b: "1/4", result: [1, 2] }));
});

describe("simplify_fraction", () => {
  test("passing", () => pass("simplify_fraction", { a: [4, 8], result: [1, 2] }));
  test("wrong answer", () => fail("simplify_fraction", { a: [4, 8], result: [1, 3] }));
  test("malformed args — zero denominator", () =>
    fail("simplify_fraction", { a: [4, 0], result: [1, 2] }));
});

describe("percentage", () => {
  test("passing", () => pass("percentage", { part: 25, whole: 50, result: 50 }));
  test("wrong answer", () => fail("percentage", { part: 25, whole: 50, result: 40 }));
  test("malformed args — zero whole", () =>
    fail("percentage", { part: 25, whole: 0, result: 50 }));
});

describe("ratio_scale", () => {
  test("passing", () => pass("ratio_scale", { ratio: [2, 3], result: [4, 6] }));
  test("wrong answer", () => fail("ratio_scale", { ratio: [2, 3], result: [4, 7] }));
  test("malformed args — [0,0] ratio", () =>
    fail("ratio_scale", { ratio: [0, 0], result: [4, 6] }));
});

describe("unit_convert", () => {
  test("passing", () => pass("unit_convert", { value: 3, from: "km", to: "m", result: 3000 }));
  test("wrong answer", () =>
    fail("unit_convert", { value: 3, from: "km", to: "m", result: 300 }));
  test("malformed args — incompatible dimensions", () =>
    fail("unit_convert", { value: 3, from: "km", to: "kg", result: 3000 }));
});

describe("rect_area", () => {
  test("passing", () => pass("rect_area", { w: 5, h: 3, result: 15 }));
  test("wrong answer", () => fail("rect_area", { w: 5, h: 3, result: 16 }));
  test("malformed args — negative height", () =>
    fail("rect_area", { w: 5, h: -3, result: 15 }));
});

describe("rect_perimeter", () => {
  test("passing", () => pass("rect_perimeter", { w: 5, h: 3, result: 16 }));
  test("wrong answer", () => fail("rect_perimeter", { w: 5, h: 3, result: 15 }));
  test("malformed args — missing h", () => fail("rect_perimeter", { w: 5, result: 16 }));
});

describe("triangle_area", () => {
  test("passing", () => pass("triangle_area", { base: 6, height: 4, result: 12 }));
  test("wrong answer", () => fail("triangle_area", { base: 6, height: 4, result: 24 }));
  test("malformed args — negative base", () =>
    fail("triangle_area", { base: -6, height: 4, result: 12 }));
});

describe("circle_circumference", () => {
  test("passing", () =>
    pass("circle_circumference", { radius: 7, result: 2 * Math.PI * 7 }));
  test("wrong answer", () => fail("circle_circumference", { radius: 7, result: 22 }));
  test("malformed args — negative radius", () =>
    fail("circle_circumference", { radius: -7, result: 43.98 }));
});

describe("linear_solve", () => {
  test("passing", () =>
    pass("linear_solve", { equation: "2*x + 3", equals: 11, variable: "x", result: 4 }));
  test("wrong answer", () =>
    fail("linear_solve", { equation: "2*x + 3", equals: 11, variable: "x", result: 5 }));
  test("malformed args — unsafe expression", () =>
    fail("linear_solve", {
      equation: "import('fs')",
      equals: 11,
      variable: "x",
      result: 4,
    }));
});

describe("mean", () => {
  test("passing", () => pass("mean", { values: [2, 4, 6], result: 4 }));
  test("wrong answer", () => fail("mean", { values: [2, 4, 6], result: 5 }));
  test("malformed args — empty values", () => fail("mean", { values: [], result: 0 }));
});

describe("prime_factors", () => {
  test("passing", () => pass("prime_factors", { n: 12, result: [2, 2, 3] }));
  test("wrong answer", () => fail("prime_factors", { n: 12, result: [2, 3, 3] }));
  test("malformed args — negative n", () =>
    fail("prime_factors", { n: -12, result: [2, 2, 3] }));
});

describe("integer_ops", () => {
  test("passing", () => pass("integer_ops", { a: -5, b: 3, op: "+", result: -2 }));
  test("wrong answer", () => fail("integer_ops", { a: -5, b: 3, op: "+", result: 2 }));
  test("malformed args — division by zero", () =>
    fail("integer_ops", { a: 5, b: 0, op: "/", result: 0 }));
});

describe("list_factors", () => {
  test("passing (order-independent)", () =>
    pass("list_factors", { n: 20, result: [20, 1, 10, 2, 5, 4] }));
  test("passing perfect square (no dup of sqrt)", () =>
    pass("list_factors", { n: 16, result: [1, 2, 4, 8, 16] }));
  test("wrong — missing a factor", () =>
    fail("list_factors", { n: 20, result: [1, 2, 4, 5, 20] }));
  test("wrong — includes a non-factor", () =>
    fail("list_factors", { n: 20, result: [1, 2, 3, 4, 5, 10, 20] }));
  test("malformed — negative n", () =>
    fail("list_factors", { n: -20, result: [1] }));
});

describe("is_factor", () => {
  test("passing — true claim", () =>
    pass("is_factor", { factor: 6, number: 24, result: true }));
  test("passing — false claim (misconception check)", () =>
    pass("is_factor", { factor: 5, number: 24, result: false }));
  test("wrong — claims non-factor is a factor", () =>
    fail("is_factor", { factor: 5, number: 24, result: true }));
  test("malformed — result not boolean", () =>
    fail("is_factor", { factor: 6, number: 24, result: 1 }));
});

describe("hcf", () => {
  test("passing — two numbers", () =>
    pass("hcf", { numbers: [36, 48], result: 12 }));
  test("passing — three numbers", () =>
    pass("hcf", { numbers: [24, 36, 60], result: 12 }));
  test("wrong answer", () => fail("hcf", { numbers: [36, 48], result: 6 }));
  test("malformed — single number", () =>
    fail("hcf", { numbers: [36], result: 36 }));
  test("malformed — non-integer member", () =>
    fail("hcf", { numbers: [36, 4.5], result: 1 }));
});

describe("lcm", () => {
  test("passing — two numbers", () =>
    pass("lcm", { numbers: [12, 18], result: 36 }));
  test("passing — three numbers", () =>
    pass("lcm", { numbers: [4, 6, 8], result: 24 }));
  test("wrong answer (product, not LCM)", () =>
    fail("lcm", { numbers: [12, 18], result: 216 }));
  test("malformed — empty/short array", () =>
    fail("lcm", { numbers: [12], result: 12 }));
});

describe("verifyResponse dispatch", () => {
  test("dispatches on math.verify.type", () => {
    const result = verifyResponse({
      verify: { type: "rect_area", w: 5, h: 3, result: 15 },
    });
    assert.equal(result.ok, true);
  });

  test("unknown verifier type returns ok:false, never throws", () => {
    const result = verifyResponse({ verify: { type: "quantum_flux", x: 1 } });
    assert.equal(result.ok, false);
  });

  test("malformed math object returns ok:false, never throws", () => {
    assert.doesNotThrow(() => verifyResponse(null));
    assert.doesNotThrow(() => verifyResponse("not an object"));
    assert.doesNotThrow(() => verifyResponse({ verify: "not an object either" }));
    assert.equal(verifyResponse(null).ok, false);
  });

  test("multi-claim array — all pass", () => {
    const result = verifyResponse({
      verify: [
        { type: "rect_perimeter", w: 8, h: 4, result: 24 },
        { type: "rect_area", w: 8, h: 4, result: 32 },
      ],
    });
    assert.equal(result.ok, true);
  });

  test("multi-claim array — one wrong fails the whole turn", () => {
    const result = verifyResponse({
      verify: [
        { type: "rect_perimeter", w: 8, h: 4, result: 24 },
        { type: "rect_area", w: 8, h: 4, result: 30 }, // wrong (should be 32)
      ],
    });
    assert.equal(result.ok, false);
  });

  test("empty verify array returns ok:false, never throws", () => {
    assert.doesNotThrow(() => verifyResponse({ verify: [] }));
    assert.equal(verifyResponse({ verify: [] }).ok, false);
  });
});

// --- curriculum verifiers (volume, statistics, probability, sets) ---

describe("cube_volume", () => {
  test("passing", () => pass("cube_volume", { side: 4, result: 64 }));
  test("wrong answer", () => fail("cube_volume", { side: 4, result: 16 }));
  test("malformed args", () => fail("cube_volume", { side: "four", result: 64 }));
});

describe("cuboid_volume", () => {
  test("passing", () => pass("cuboid_volume", { l: 5, w: 3, h: 2, result: 30 }));
  test("wrong answer", () => fail("cuboid_volume", { l: 5, w: 3, h: 2, result: 25 }));
  test("malformed args", () => fail("cuboid_volume", { l: 5, w: 3, result: 30 }));
});

describe("cuboid_surface_area", () => {
  test("passing", () => pass("cuboid_surface_area", { l: 5, w: 3, h: 2, result: 62 }));
  test("wrong answer", () => fail("cuboid_surface_area", { l: 5, w: 3, h: 2, result: 30 }));
  test("malformed args", () => fail("cuboid_surface_area", { l: -5, w: 3, h: 2, result: 62 }));
});

describe("median", () => {
  test("passing (odd count)", () => pass("median", { values: [7, 1, 3], result: 3 }));
  test("passing (even count averages middles)", () =>
    pass("median", { values: [1, 2, 3, 10], result: 2.5 }));
  test("wrong answer", () => fail("median", { values: [7, 1, 3], result: 1 }));
  test("malformed args", () => fail("median", { values: [], result: 3 }));
});

describe("mode", () => {
  test("passing", () => pass("mode", { values: [2, 5, 2, 8, 2], result: 2 }));
  test("passing (multimodal accepts either)", () =>
    pass("mode", { values: [2, 2, 5, 5, 8], result: 5 }));
  test("wrong answer", () => fail("mode", { values: [2, 5, 2, 8, 2], result: 5 }));
  test("no mode when all unique", () => fail("mode", { values: [1, 2, 3], result: 1 }));
  test("malformed args", () => fail("mode", { values: "2,5,2", result: 2 }));
});

describe("range", () => {
  test("passing", () => pass("range", { values: [12, 3, 9, 20], result: 17 }));
  test("wrong answer", () => fail("range", { values: [12, 3, 9, 20], result: 20 }));
  test("malformed args", () => fail("range", { values: [12, "x"], result: 17 }));
});

describe("simple_probability", () => {
  test("passing (decimal)", () =>
    pass("simple_probability", { favorable: 1, total: 6, result: 1 / 6 }));
  test("passing (fraction pair)", () =>
    pass("simple_probability", { favorable: 2, total: 6, result: [1, 3] }));
  test("wrong answer", () =>
    fail("simple_probability", { favorable: 1, total: 6, result: 0.5 }));
  test("malformed args", () =>
    fail("simple_probability", { favorable: 7, total: 6, result: 1 }));
});

describe("evaluate_expression", () => {
  test("passing (with variables)", () =>
    pass("evaluate_expression", { expr: "3x + 2", values: { x: 4 }, result: 14 }));
  test("passing (no variables)", () =>
    pass("evaluate_expression", { expr: "2^3 + 1", result: 9 }));
  test("wrong answer", () =>
    fail("evaluate_expression", { expr: "3x + 2", values: { x: 4 }, result: 12 }));
  test("malformed args", () =>
    fail("evaluate_expression", { expr: "3x + 2", values: { xy: 4 }, result: 14 }));
});

describe("set_union", () => {
  test("passing (any order, deduped)", () =>
    pass("set_union", { a: [1, 2, 3], b: [3, 4], result: [4, 3, 2, 1] }));
  test("wrong answer (duplicate member)", () =>
    fail("set_union", { a: [1, 2, 3], b: [3, 4], result: [1, 2, 3, 3, 4] }));
  test("malformed args", () => fail("set_union", { a: [1, 2], b: "3,4", result: [1, 2, 3, 4] }));
});

describe("set_intersection", () => {
  test("passing (empty intersection)", () =>
    pass("set_intersection", { a: [1, 2], b: [3, 4], result: [] }));
  test("wrong answer", () =>
    fail("set_intersection", { a: [1, 2, 3], b: [2, 3, 4], result: [2] }));
  test("malformed args", () =>
    fail("set_intersection", { a: [1.5, 2], b: [2], result: [2] }));
});

describe("set_membership", () => {
  test("passing", () => pass("set_membership", { element: 3, set: [1, 3, 5], result: true }));
  test("wrong answer", () => fail("set_membership", { element: 4, set: [1, 3, 5], result: true }));
  test("malformed args", () => fail("set_membership", { element: 3, set: [1, 3], result: "yes" }));
});
