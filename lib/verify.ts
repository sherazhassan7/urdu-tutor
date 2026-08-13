// Server-only. The model proposes maths working; this file checks it before
// the student ever sees it — SPEC.md section 11.2. Every verifier receives
// its `verify` object straight from lib/schema.ts, which only validates
// `{ type }` and passes everything else through unchecked (.passthrough()).
// That means a verifier can be called with the right `type` and completely
// wrong argument shapes — every function here re-validates its own inputs
// and returns `{ ok: false, detail }` rather than throwing.

import { all, create } from "mathjs";

export type VerifyResult = { ok: boolean; detail?: string };

type VerifyArgs = Record<string, unknown>;

// mathjs's default `evaluate` exposes `import`/`createUnit` in scope, which
// mathjs's own security docs flag as a sandbox-escape risk on untrusted
// expressions. We only ever evaluate short arithmetic/linear expressions, so
// disable both.
const mathInstance = create(all);
mathInstance.import(
  {
    import: function () {
      throw new Error("Function import is disabled");
    },
    createUnit: function () {
      throw new Error("Function createUnit is disabled");
    },
  },
  { override: true },
);

// Belt-and-suspenders on top of disabling import/createUnit: reject anything
// outside plain arithmetic syntax before it ever reaches mathjs.
const SAFE_EXPR = /^[0-9a-zA-Z+\-*/^().\s]*$/;

function safeEvaluate(
  expr: string,
  scope?: Record<string, number>,
): number | null {
  if (!SAFE_EXPR.test(expr)) return null;
  try {
    // mathjs's evaluate() dispatches on arity — an explicit `undefined`
    // second argument is a type error, not "no scope", so only pass it
    // when the caller actually provided one.
    const value =
      scope === undefined
        ? mathInstance.evaluate(expr)
        : mathInstance.evaluate(expr, scope);
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

function isFiniteNumber(x: unknown): x is number {
  return typeof x === "number" && Number.isFinite(x);
}

function isInteger(x: unknown): x is number {
  return typeof x === "number" && Number.isInteger(x);
}

function isBoolean(x: unknown): x is boolean {
  return typeof x === "boolean";
}

function isIntArray(x: unknown): x is number[] {
  return Array.isArray(x) && x.length > 0 && x.every(isInteger);
}

function isFractionTuple(x: unknown): x is [number, number] {
  return (
    Array.isArray(x) &&
    x.length === 2 &&
    isFiniteNumber(x[0]) &&
    isFiniteNumber(x[1])
  );
}

function isNonEmptyNumberArray(x: unknown): x is number[] {
  return Array.isArray(x) && x.length > 0 && x.every(isFiniteNumber);
}

// Tolerance for genuinely real-valued results (percentages, pi, unit
// conversions, averages). A fixed absolute epsilon alone is too loose for
// large converted values and too tight for very small ones, so this floors
// at 0.01 and scales relatively beyond that.
const TOLERANCE_ABS = 0.01;
const TOLERANCE_REL = 1e-4;

function withinTolerance(actual: number, expected: number): boolean {
  const diff = Math.abs(actual - expected);
  return (
    diff <=
    Math.max(
      TOLERANCE_ABS,
      TOLERANCE_REL * Math.max(Math.abs(actual), Math.abs(expected)),
    )
  );
}

function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) {
    [a, b] = [b, a % b];
  }
  return a;
}

// a/gcd*b, not a*b/gcd — divide before multiply so the intermediate product
// stays smaller and overflow past Number.MAX_SAFE_INTEGER is less likely.
function lcm2(a: number, b: number): number {
  const g = gcd(a, b);
  if (g === 0) return 0;
  return (a / g) * b;
}

// Grade 6-8 students (and the model) write negative fractions either as
// [-a,b] or [a,-b]. Cross-multiplication only gives the right sign once
// both sides use the same convention, so normalize to a positive
// denominator before comparing.
function normalizeFraction(f: [number, number]): [number, number] {
  const [num, den] = f;
  return den < 0 ? [-num, -den] : [num, den];
}

// ---------------------------------------------------------------------------
// Verifiers
// ---------------------------------------------------------------------------

function arithmeticEval(args: VerifyArgs): VerifyResult {
  const { expr, result } = args;
  if (typeof expr !== "string" || expr.trim() === "") {
    return { ok: false, detail: "expr must be a non-empty string" };
  }
  if (!isFiniteNumber(result)) {
    return { ok: false, detail: "result must be a finite number" };
  }
  const value = safeEvaluate(expr);
  if (value === null) {
    return { ok: false, detail: `could not evaluate expression: ${expr}` };
  }
  if (withinTolerance(value, result)) return { ok: true };
  return { ok: false, detail: `expected ${value}, model said ${result}` };
}

function compareFractions(args: VerifyArgs): VerifyResult {
  const { a, b, expect } = args;
  if (!isFractionTuple(a) || !isFractionTuple(b)) {
    return { ok: false, detail: "a and b must be [numerator, denominator] tuples" };
  }
  if (a[1] === 0 || b[1] === 0) {
    return { ok: false, detail: "zero denominator" };
  }
  if (expect !== "a_greater" && expect !== "b_greater" && expect !== "equal") {
    return { ok: false, detail: "expect must be a_greater, b_greater, or equal" };
  }
  const [an, ad] = normalizeFraction(a);
  const [bn, bd] = normalizeFraction(b);
  const cmp = an * bd - bn * ad;
  const got = cmp > 0 ? "a_greater" : cmp < 0 ? "b_greater" : "equal";
  if (got === expect) return { ok: true };
  return { ok: false, detail: `cross-multiplication gives ${got}, model claimed ${expect}` };
}

function addFractions(args: VerifyArgs): VerifyResult {
  const { a, b, result } = args;
  if (!isFractionTuple(a) || !isFractionTuple(b) || !isFractionTuple(result)) {
    return { ok: false, detail: "a, b, and result must be [numerator, denominator] tuples" };
  }
  if (a[1] === 0 || b[1] === 0 || result[1] === 0) {
    return { ok: false, detail: "zero denominator" };
  }
  const [an, ad] = normalizeFraction(a);
  const [bn, bd] = normalizeFraction(b);
  const num = an * bd + bn * ad;
  const den = ad * bd;
  const g = gcd(num, den) || 1;
  const simplifiedNum = num / g;
  const simplifiedDen = den / g;
  const [rn, rd] = normalizeFraction(result);
  if (rn === simplifiedNum && rd === simplifiedDen) return { ok: true };
  return {
    ok: false,
    detail: `expected ${simplifiedNum}/${simplifiedDen} in lowest terms, model said ${result[0]}/${result[1]}`,
  };
}

function simplifyFraction(args: VerifyArgs): VerifyResult {
  const { a, result } = args;
  if (!isFractionTuple(a) || !isFractionTuple(result)) {
    return { ok: false, detail: "a and result must be [numerator, denominator] tuples" };
  }
  if (a[1] === 0 || result[1] === 0) {
    return { ok: false, detail: "zero denominator" };
  }
  const [an, ad] = normalizeFraction(a);
  const g = gcd(an, ad) || 1;
  const simplifiedNum = an / g;
  const simplifiedDen = ad / g;
  const [rn, rd] = normalizeFraction(result);
  if (rn === simplifiedNum && rd === simplifiedDen) return { ok: true };
  return {
    ok: false,
    detail: `expected ${simplifiedNum}/${simplifiedDen}, model said ${result[0]}/${result[1]}`,
  };
}

function percentage(args: VerifyArgs): VerifyResult {
  const { part, whole, result } = args;
  if (!isFiniteNumber(part) || !isFiniteNumber(whole) || !isFiniteNumber(result)) {
    return { ok: false, detail: "part, whole, and result must be finite numbers" };
  }
  if (whole === 0) {
    return { ok: false, detail: "whole is zero" };
  }
  const expected = (part / whole) * 100;
  if (withinTolerance(expected, result)) return { ok: true };
  return { ok: false, detail: `expected ${expected}%, model said ${result}%` };
}

// { ratio: [a,b], result: [a2,b2] } — verified as pure proportionality
// (a*b2 === b*a2) via exact cross-multiplication. No separate scale factor:
// one fewer argument that could be wrong or omitted, and it stays in
// integer arithmetic instead of dividing to recover the scale.
function ratioScale(args: VerifyArgs): VerifyResult {
  const { ratio, result } = args;
  if (!isFractionTuple(ratio) || !isFractionTuple(result)) {
    return { ok: false, detail: "ratio and result must be [a, b] tuples" };
  }
  const [a, b] = ratio;
  const [a2, b2] = result;
  if (a === 0 && b === 0) {
    return { ok: false, detail: "ratio cannot be [0, 0]" };
  }
  const cmp = a * b2 - b * a2;
  if (cmp === 0) return { ok: true };
  return { ok: false, detail: `ratio ${a}:${b} does not scale to ${a2}:${b2}` };
}

type UnitDimension = "length" | "mass" | "volume" | "time";

// Metric only, matching the Pakistani curriculum — no imperial units.
const UNIT_TABLE: Record<string, { dimension: UnitDimension; toBase: number }> = {
  mm: { dimension: "length", toBase: 0.001 },
  cm: { dimension: "length", toBase: 0.01 },
  m: { dimension: "length", toBase: 1 },
  km: { dimension: "length", toBase: 1000 },
  g: { dimension: "mass", toBase: 1 },
  kg: { dimension: "mass", toBase: 1000 },
  ml: { dimension: "volume", toBase: 0.001 },
  l: { dimension: "volume", toBase: 1 },
  s: { dimension: "time", toBase: 1 },
  min: { dimension: "time", toBase: 60 },
  hr: { dimension: "time", toBase: 3600 },
  day: { dimension: "time", toBase: 86400 },
};

function unitConvert(args: VerifyArgs): VerifyResult {
  const { value, from, to, result } = args;
  if (!isFiniteNumber(value) || !isFiniteNumber(result)) {
    return { ok: false, detail: "value and result must be finite numbers" };
  }
  if (typeof from !== "string" || typeof to !== "string") {
    return { ok: false, detail: "from and to must be unit strings" };
  }
  const fromUnit = UNIT_TABLE[from];
  const toUnit = UNIT_TABLE[to];
  if (!fromUnit || !toUnit) {
    return { ok: false, detail: `unknown unit: ${!fromUnit ? from : to}` };
  }
  if (fromUnit.dimension !== toUnit.dimension) {
    return { ok: false, detail: `cannot convert ${from} to ${to} — different dimensions` };
  }
  const expected = (value * fromUnit.toBase) / toUnit.toBase;
  if (withinTolerance(expected, result)) return { ok: true };
  return { ok: false, detail: `expected ${expected} ${to}, model said ${result} ${to}` };
}

function rectArea(args: VerifyArgs): VerifyResult {
  const { w, h, result } = args;
  if (!isFiniteNumber(w) || !isFiniteNumber(h) || !isFiniteNumber(result)) {
    return { ok: false, detail: "w, h, and result must be finite numbers" };
  }
  if (w < 0 || h < 0) {
    return { ok: false, detail: "width and height cannot be negative" };
  }
  const expected = w * h;
  if (withinTolerance(expected, result)) return { ok: true };
  return { ok: false, detail: `expected ${expected}, model said ${result}` };
}

function rectPerimeter(args: VerifyArgs): VerifyResult {
  const { w, h, result } = args;
  if (!isFiniteNumber(w) || !isFiniteNumber(h) || !isFiniteNumber(result)) {
    return { ok: false, detail: "w, h, and result must be finite numbers" };
  }
  if (w < 0 || h < 0) {
    return { ok: false, detail: "width and height cannot be negative" };
  }
  const expected = 2 * (w + h);
  if (withinTolerance(expected, result)) return { ok: true };
  return { ok: false, detail: `expected ${expected}, model said ${result}` };
}

function triangleArea(args: VerifyArgs): VerifyResult {
  const { base, height, result } = args;
  if (!isFiniteNumber(base) || !isFiniteNumber(height) || !isFiniteNumber(result)) {
    return { ok: false, detail: "base, height, and result must be finite numbers" };
  }
  if (base < 0 || height < 0) {
    return { ok: false, detail: "base and height cannot be negative" };
  }
  const expected = 0.5 * base * height;
  if (withinTolerance(expected, result)) return { ok: true };
  return { ok: false, detail: `expected ${expected}, model said ${result}` };
}

function circleCircumference(args: VerifyArgs): VerifyResult {
  const { radius, result } = args;
  if (!isFiniteNumber(radius) || !isFiniteNumber(result)) {
    return { ok: false, detail: "radius and result must be finite numbers" };
  }
  if (radius < 0) {
    return { ok: false, detail: "radius cannot be negative" };
  }
  const expected = 2 * Math.PI * radius;
  if (withinTolerance(expected, result)) return { ok: true };
  return { ok: false, detail: `expected ${expected}, model said ${result}` };
}

// { equation: "2*x + 3", equals: 11, variable: "x", result: 4 } — verified
// by substitution: plug the model's proposed result into the equation via
// mathjs and check it lands on `equals`. Uses mathjs for what it's actually
// good at (safe expression evaluation) instead of implementing a solver.
function linearSolve(args: VerifyArgs): VerifyResult {
  const { equation, equals, variable, result } = args;
  if (typeof equation !== "string" || equation.trim() === "") {
    return { ok: false, detail: "equation must be a non-empty string" };
  }
  if (!isFiniteNumber(equals) || !isFiniteNumber(result)) {
    return { ok: false, detail: "equals and result must be finite numbers" };
  }
  const varName = variable === undefined ? "x" : variable;
  if (typeof varName !== "string" || !/^[a-zA-Z]$/.test(varName)) {
    return { ok: false, detail: "variable must be a single letter" };
  }
  const value = safeEvaluate(equation, { [varName]: result });
  if (value === null) {
    return { ok: false, detail: `could not evaluate equation: ${equation}` };
  }
  if (withinTolerance(value, equals)) return { ok: true };
  return {
    ok: false,
    detail: `substituting ${varName}=${result} gives ${value}, expected ${equals}`,
  };
}

function mean(args: VerifyArgs): VerifyResult {
  const { values, result } = args;
  if (!isNonEmptyNumberArray(values)) {
    return { ok: false, detail: "values must be a non-empty array of finite numbers" };
  }
  if (!isFiniteNumber(result)) {
    return { ok: false, detail: "result must be a finite number" };
  }
  const expected = values.reduce((sum, v) => sum + v, 0) / values.length;
  if (withinTolerance(expected, result)) return { ok: true };
  return { ok: false, detail: `expected ${expected}, model said ${result}` };
}

const MAX_PRIME_FACTOR_N = 10_000_000;

function primeFactors(args: VerifyArgs): VerifyResult {
  const { n, result } = args;
  if (!isInteger(n) || n < 1) {
    return { ok: false, detail: "n must be a positive integer" };
  }
  if (n > MAX_PRIME_FACTOR_N) {
    return { ok: false, detail: `n exceeds supported range (${MAX_PRIME_FACTOR_N})` };
  }
  if (!Array.isArray(result) || !result.every((v) => isInteger(v) && v >= 2)) {
    return { ok: false, detail: "result must be an array of integers >= 2" };
  }
  const actual: number[] = [];
  let x = n;
  let d = 2;
  while (d * d <= x) {
    while (x % d === 0) {
      actual.push(d);
      x /= d;
    }
    d++;
  }
  if (x > 1) actual.push(x);
  const sortedActual = [...actual].sort((p, q) => p - q);
  const sortedResult = [...(result as number[])].sort((p, q) => p - q);
  const matches =
    sortedActual.length === sortedResult.length &&
    sortedActual.every((v, i) => v === sortedResult[i]);
  if (matches) return { ok: true };
  return {
    ok: false,
    detail: `expected [${sortedActual.join(",")}], model said [${sortedResult.join(",")}]`,
  };
}

// Grade 6 sub-domain 1 — Factors, Multiples, HCF, LCM.
// data/curriculum-g6-maths.json. Bound n so the O(sqrt n) factor scan and
// the HCF/LCM arithmetic stay well inside safe-integer range for the
// small numbers this age uses.
const MAX_FACTOR_N = 10_000_000;

// { n, result: [all factors, any order] } — ALL factors, not just primes
// (that is prime_factors). Collects divisors up to sqrt(n) with their
// co-divisors, so 20 -> 1,2,4,5,10,20.
function listFactors(args: VerifyArgs): VerifyResult {
  const { n, result } = args;
  if (!isInteger(n) || n < 1) {
    return { ok: false, detail: "n must be a positive integer" };
  }
  if (n > MAX_FACTOR_N) {
    return { ok: false, detail: `n exceeds supported range (${MAX_FACTOR_N})` };
  }
  if (!Array.isArray(result) || !result.every((v) => isInteger(v) && v >= 1)) {
    return { ok: false, detail: "result must be an array of positive integers" };
  }
  const actual: number[] = [];
  for (let d = 1; d * d <= n; d++) {
    if (n % d === 0) {
      actual.push(d);
      if (d !== n / d) actual.push(n / d);
    }
  }
  const sortedActual = [...actual].sort((p, q) => p - q);
  // Dedupe the model's list before comparing — [1,2,2,4] shouldn't pass as
  // the factors of a number, but a duplicate shouldn't crash the compare.
  const sortedResult = [...new Set(result as number[])].sort((p, q) => p - q);
  const matches =
    sortedActual.length === sortedResult.length &&
    sortedActual.every((v, i) => v === sortedResult[i]);
  if (matches) return { ok: true };
  return {
    ok: false,
    detail: `expected [${sortedActual.join(",")}], model said [${[...(result as number[])].join(",")}]`,
  };
}

// { factor, number, result: boolean } — is `factor` a factor of `number`?
// result true asserts yes, false asserts no. Supports the misconception
// check "is 5 a factor of 24?" (false) as well as "is 6?" (true).
function isFactor(args: VerifyArgs): VerifyResult {
  const { factor, number, result } = args;
  if (!isInteger(factor) || factor < 1) {
    return { ok: false, detail: "factor must be a positive integer" };
  }
  if (!isInteger(number) || number < 1) {
    return { ok: false, detail: "number must be a positive integer" };
  }
  if (!isBoolean(result)) {
    return { ok: false, detail: "result must be a boolean" };
  }
  const actual = number % factor === 0;
  if (actual === result) return { ok: true };
  return {
    ok: false,
    detail: `${factor} ${actual ? "is" : "is not"} a factor of ${number}, model said ${result}`,
  };
}

// { numbers: [a, b, ...], result } — HCF of two OR MORE numbers (the book
// poses HCF of three), reduced via gcd.
function hcf(args: VerifyArgs): VerifyResult {
  const { numbers, result } = args;
  if (!isIntArray(numbers) || numbers.length < 2) {
    return { ok: false, detail: "numbers must be an array of >= 2 integers" };
  }
  if (numbers.some((v) => v < 1)) {
    return { ok: false, detail: "numbers must be positive" };
  }
  if (!isInteger(result)) {
    return { ok: false, detail: "result must be an integer" };
  }
  const expected = numbers.reduce((acc, v) => gcd(acc, v));
  if (expected === result) return { ok: true };
  return { ok: false, detail: `expected HCF ${expected}, model said ${result}` };
}

// { numbers: [a, b, ...], result } — LCM of two OR MORE numbers, reduced via
// lcm2. Rejects a result that overflowed safe-integer range.
function lcm(args: VerifyArgs): VerifyResult {
  const { numbers, result } = args;
  if (!isIntArray(numbers) || numbers.length < 2) {
    return { ok: false, detail: "numbers must be an array of >= 2 integers" };
  }
  if (numbers.some((v) => v < 1)) {
    return { ok: false, detail: "numbers must be positive" };
  }
  if (!isInteger(result)) {
    return { ok: false, detail: "result must be an integer" };
  }
  const expected = numbers.reduce((acc, v) => lcm2(acc, v));
  if (!Number.isSafeInteger(expected)) {
    return { ok: false, detail: "LCM exceeds safe integer range" };
  }
  if (expected === result) return { ok: true };
  return { ok: false, detail: `expected LCM ${expected}, model said ${result}` };
}

function integerOps(args: VerifyArgs): VerifyResult {
  const { a, b, op, result } = args;
  if (!isInteger(a) || !isInteger(b)) {
    return { ok: false, detail: "a and b must be integers" };
  }
  if (!isFiniteNumber(result)) {
    return { ok: false, detail: "result must be a finite number" };
  }
  if (op !== "+" && op !== "-" && op !== "*" && op !== "/") {
    return { ok: false, detail: "op must be one of + - * /" };
  }
  if (op === "/" && b === 0) {
    return { ok: false, detail: "division by zero" };
  }
  const expected =
    op === "+" ? a + b : op === "-" ? a - b : op === "*" ? a * b : a / b;
  const ok = op === "/" ? withinTolerance(expected, result) : expected === result;
  if (ok) return { ok: true };
  return { ok: false, detail: `expected ${expected}, model said ${result}` };
}

// ---------------------------------------------------------------------------
// Dispatch
// ---------------------------------------------------------------------------


// ---------------------------------------------------------------------------
// Curriculum verifiers (data/curriculum-g6-maths.json "verifier_needed"):
// volume/surface area, statistics, probability, expression evaluation, sets.
// Same contract as every verifier above: validate own arguments, ok:false on
// malformed input (never throw), integer arithmetic where exact.
// ---------------------------------------------------------------------------

function cubeVolume(args: VerifyArgs): VerifyResult {
  const { side, result } = args;
  if (!isFiniteNumber(side) || side < 0 || !isFiniteNumber(result)) {
    return { ok: false, detail: "side and result must be finite numbers, side >= 0" };
  }
  const expected = side * side * side;
  if (withinTolerance(expected, result)) return { ok: true };
  return { ok: false, detail: `expected ${expected}, model said ${result}` };
}

function cuboidVolume(args: VerifyArgs): VerifyResult {
  const { l, w, h, result } = args;
  if (![l, w, h, result].every(isFiniteNumber) || (l as number) < 0 || (w as number) < 0 || (h as number) < 0) {
    return { ok: false, detail: "l, w, h and result must be finite numbers, dimensions >= 0" };
  }
  const expected = (l as number) * (w as number) * (h as number);
  if (withinTolerance(expected, result as number)) return { ok: true };
  return { ok: false, detail: `expected ${expected}, model said ${result}` };
}

function cuboidSurfaceArea(args: VerifyArgs): VerifyResult {
  const { l, w, h, result } = args;
  if (![l, w, h, result].every(isFiniteNumber) || (l as number) < 0 || (w as number) < 0 || (h as number) < 0) {
    return { ok: false, detail: "l, w, h and result must be finite numbers, dimensions >= 0" };
  }
  const L = l as number, W = w as number, H = h as number;
  const expected = 2 * (L * W + L * H + W * H);
  if (withinTolerance(expected, result as number)) return { ok: true };
  return { ok: false, detail: `expected ${expected}, model said ${result}` };
}

function median(args: VerifyArgs): VerifyResult {
  const { values, result } = args;
  if (!isNonEmptyNumberArray(values) || !isFiniteNumber(result)) {
    return { ok: false, detail: "values must be a non-empty number array, result a finite number" };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const expected =
    sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  if (withinTolerance(expected, result)) return { ok: true };
  return { ok: false, detail: `expected ${expected}, model said ${result}` };
}

function mode(args: VerifyArgs): VerifyResult {
  const { values, result } = args;
  if (!isNonEmptyNumberArray(values) || !isFiniteNumber(result)) {
    return { ok: false, detail: "values must be a non-empty number array, result a finite number" };
  }
  const freq = new Map<number, number>();
  for (const v of values) freq.set(v, (freq.get(v) ?? 0) + 1);
  const max = Math.max(...freq.values());
  if (max === 1) {
    return { ok: false, detail: "no mode: every value occurs once" };
  }
  // Multimodal data: any value at the maximum frequency is a correct mode.
  if (freq.get(result) === max) return { ok: true };
  const modes = [...freq.entries()].filter(([, c]) => c === max).map(([v]) => v);
  return { ok: false, detail: `expected one of [${modes.join(",")}], model said ${result}` };
}

function range_(args: VerifyArgs): VerifyResult {
  const { values, result } = args;
  if (!isNonEmptyNumberArray(values) || !isFiniteNumber(result)) {
    return { ok: false, detail: "values must be a non-empty number array, result a finite number" };
  }
  const expected = Math.max(...values) - Math.min(...values);
  if (withinTolerance(expected, result)) return { ok: true };
  return { ok: false, detail: `expected ${expected}, model said ${result}` };
}

function simpleProbability(args: VerifyArgs): VerifyResult {
  const { favorable, total, result } = args;
  if (!isInteger(favorable) || !isInteger(total) || total <= 0 || favorable < 0 || favorable > total) {
    return { ok: false, detail: "favorable/total must be integers with 0 <= favorable <= total, total > 0" };
  }
  // Accept the probability as a decimal OR as a [numerator, denominator]
  // fraction — Grade 6 answers use both forms.
  if (isFractionTuple(result)) {
    const [n, d] = result;
    if (d <= 0) return { ok: false, detail: "fraction denominator must be positive" };
    // Exact cross-multiplication: n/d === favorable/total.
    if (n * total === d * favorable) return { ok: true };
    return { ok: false, detail: `expected ${favorable}/${total}, model said ${n}/${d}` };
  }
  if (isFiniteNumber(result)) {
    const expected = favorable / total;
    if (withinTolerance(expected, result)) return { ok: true };
    return { ok: false, detail: `expected ${expected}, model said ${result}` };
  }
  return { ok: false, detail: "result must be a number or a [numerator, denominator] pair" };
}

function evaluateExpression(args: VerifyArgs): VerifyResult {
  const { expr, values, result } = args;
  if (typeof expr !== "string" || expr.trim() === "" || expr.length > 200) {
    return { ok: false, detail: "expr must be a non-empty string (max 200 chars)" };
  }
  if (!isFiniteNumber(result)) {
    return { ok: false, detail: "result must be a finite number" };
  }
  let scope: Record<string, number> | undefined;
  if (values !== undefined) {
    if (typeof values !== "object" || values === null || Array.isArray(values)) {
      return { ok: false, detail: "values must be an object of variable -> number" };
    }
    scope = {};
    for (const [k, v] of Object.entries(values)) {
      if (!/^[a-zA-Z]$/.test(k) || !isFiniteNumber(v)) {
        return { ok: false, detail: "values keys must be single letters with finite number values" };
      }
      scope[k] = v;
    }
  }
  const value = safeEvaluate(expr, scope);
  if (value === null) {
    return { ok: false, detail: `could not evaluate expression: ${expr}` };
  }
  if (withinTolerance(value, result)) return { ok: true };
  return { ok: false, detail: `expected ${value}, model said ${result}` };
}

// Sets are integer arrays (Grade 6 sets of numbers). Inputs a/b may not be
// empty (a Grade 6 problem always states members); results MAY be empty
// (an intersection can be). Duplicates in the model's answer are rejected —
// a set has no repeated members.
function isIntArrayMaybeEmpty(x: unknown): x is number[] {
  return Array.isArray(x) && x.every(isInteger);
}

function sortedUnique(xs: number[]): number[] {
  return [...new Set(xs)].sort((a, b) => a - b);
}

function sameSet(expected: number[], result: number[]): boolean {
  if (new Set(result).size !== result.length) return false; // duplicates
  const r = [...result].sort((a, b) => a - b);
  return expected.length === r.length && expected.every((v, i) => v === r[i]);
}

function setUnion(args: VerifyArgs): VerifyResult {
  const { a, b, result } = args;
  if (!isIntArray(a) || !isIntArray(b) || !isIntArrayMaybeEmpty(result)) {
    return { ok: false, detail: "a and b must be non-empty integer arrays, result an integer array" };
  }
  const expected = sortedUnique([...a, ...b]);
  if (sameSet(expected, result)) return { ok: true };
  return { ok: false, detail: `expected {${expected.join(",")}}, model said {${(result as number[]).join(",")}}` };
}

function setIntersection(args: VerifyArgs): VerifyResult {
  const { a, b, result } = args;
  if (!isIntArray(a) || !isIntArray(b) || !isIntArrayMaybeEmpty(result)) {
    return { ok: false, detail: "a and b must be non-empty integer arrays, result an integer array" };
  }
  const bSet = new Set(b);
  const expected = sortedUnique(a.filter((v) => bSet.has(v)));
  if (sameSet(expected, result)) return { ok: true };
  return { ok: false, detail: `expected {${expected.join(",")}}, model said {${(result as number[]).join(",")}}` };
}

function setMembership(args: VerifyArgs): VerifyResult {
  const { element, set, result } = args;
  if (!isInteger(element) || !isIntArray(set) || !isBoolean(result)) {
    return { ok: false, detail: "element must be an integer, set a non-empty integer array, result a boolean" };
  }
  const actual = set.includes(element);
  if (actual === result) return { ok: true };
  return { ok: false, detail: `${element} ${actual ? "IS" : "is NOT"} in the set, model said ${result}` };
}

export const verifiers: Record<string, (args: VerifyArgs) => VerifyResult> = {
  arithmetic_eval: arithmeticEval,
  compare_fractions: compareFractions,
  add_fractions: addFractions,
  simplify_fraction: simplifyFraction,
  percentage,
  ratio_scale: ratioScale,
  unit_convert: unitConvert,
  rect_area: rectArea,
  rect_perimeter: rectPerimeter,
  triangle_area: triangleArea,
  circle_circumference: circleCircumference,
  linear_solve: linearSolve,
  mean,
  prime_factors: primeFactors,
  list_factors: listFactors,
  is_factor: isFactor,
  hcf,
  lcm,
  integer_ops: integerOps,
  cube_volume: cubeVolume,
  cuboid_volume: cuboidVolume,
  cuboid_surface_area: cuboidSurfaceArea,
  median,
  mode,
  range: range_,
  simple_probability: simpleProbability,
  evaluate_expression: evaluateExpression,
  set_union: setUnion,
  set_intersection: setIntersection,
  set_membership: setMembership,
};

// Runs one claim. Unknown type -> ok:false (with no detail, matching the
// prior contract that the route treats as "unrecognized").
function runClaim(verify: unknown): VerifyResult {
  if (typeof verify !== "object" || verify === null) {
    return { ok: false, detail: "verify claim is not an object" };
  }
  const type = (verify as { type?: unknown }).type;
  if (typeof type !== "string" || !(type in verifiers)) {
    return { ok: false };
  }
  return verifiers[type](verify as VerifyArgs);
}

// Dispatches on math.verify, which is either a single claim object or an
// array of them. Every claim must pass; the FIRST failure is returned (so
// the route logs a specific reason). Never throws — an unknown type, or any
// unexpected shape of `math` itself, returns { ok: false }.
export function verifyResponse(math: unknown): VerifyResult {
  try {
    if (typeof math !== "object" || math === null) {
      return { ok: false, detail: "math is not an object" };
    }
    const verify = (math as { verify?: unknown }).verify;
    const claims = Array.isArray(verify) ? verify : [verify];
    if (claims.length === 0) {
      return { ok: false, detail: "no verify claims" };
    }
    for (const claim of claims) {
      const result = runClaim(claim);
      if (!result.ok) return result;
    }
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, detail: `verifier threw: ${message}` };
  }
}
