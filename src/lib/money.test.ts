import { describe, expect, it } from "vitest";
import {
  centsToNumeric,
  parseInputToCents,
  splitEvenCents,
  sumCents,
  toCents,
} from "./money";

const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";

describe("conversao sem float", () => {
  it("le numeric do Postgres", () => {
    expect(toCents("340.12")).toBe(34012);
    expect(toCents("101.01")).toBe(10101);
    expect(toCents("0.5")).toBe(50);
    expect(toCents("")).toBe(0);
  });

  it("volta para numeric com duas casas", () => {
    expect(centsToNumeric(34012)).toBe("340.12");
    expect(centsToNumeric(5)).toBe("0.05");
    expect(centsToNumeric(10000)).toBe("100.00");
  });

  it("limpa o que o usuario digita", () => {
    expect(parseInputToCents("$1,234.5")).toBe(123450);
    expect(parseInputToCents("abc")).toBe(0);
  });
});

describe("rateio 50/50", () => {
  it("valor impar soma exatamente o total (spec 11)", () => {
    const total = toCents("101.01");
    const split = splitEvenCents(total, [B, A]);
    expect(sumCents(Object.values(split))).toBe(total);
  });

  it("o centavo residual vai sempre para o mesmo lado", () => {
    const split = splitEvenCents(10101, [B, A]);
    // Ordenado por id: A e o primeiro e absorve o residual.
    expect(split[A]).toBe(5050);
    expect(split[B]).toBe(5051);
  });

  it("valor par divide igual", () => {
    expect(splitEvenCents(10000, [A, B])).toEqual({ [A]: 5000, [B]: 5000 });
  });

  it("um membro so fica com tudo", () => {
    expect(splitEvenCents(9999, [A])).toEqual({ [A]: 9999 });
  });

  it("tres membros ainda somam o total", () => {
    const C = "33333333-3333-3333-3333-333333333333";
    const split = splitEvenCents(10000, [A, B, C]);
    expect(sumCents(Object.values(split))).toBe(10000);
  });
});
