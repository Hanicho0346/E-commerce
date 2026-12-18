import { describe, expect, it } from "vitest";
import { buildQuery } from "@/lib/api";
import { formatMoney, sumMoney } from "@/lib/format";
import { safeNext } from "@/lib/safe-redirect";
import { estimateShipping } from "@/lib/shipping";

describe("safeNext", () => {
  it("allows same-site paths", () => {
    expect(safeNext("/orders/abc")).toBe("/orders/abc");
  });
  it.each(["https://evil.com", "//evil.com", "/\\evil.com", "javascript:alert(1)", "", null])(
    "rejects open redirect %s",
    (value) => {
      expect(safeNext(value as string | null)).toBe("/");
    },
  );
});

describe("money", () => {
  it("sums decimals without float drift", () => {
    expect(sumMoney(["0.10", "0.20"])).toBe(0.3);
    expect(sumMoney([19.99, 19.99, 19.99])).toBe(59.97);
  });
  it("formats USD", () => {
    expect(formatMoney("22")).toBe("$22.00");
  });
});

describe("estimateShipping", () => {
  it("is free above the threshold and for empty carts", () => {
    expect(estimateShipping(0)).toBe(0);
    expect(estimateShipping(75)).toBe(0);
    expect(estimateShipping(74.99)).toBe(8);
  });
});

describe("buildQuery", () => {
  it("drops empty values and encodes the rest", () => {
    expect(buildQuery({ search: "moon rabbit", color: "", page: 2, size: undefined })).toBe("?search=moon+rabbit&page=2");
  });
});
