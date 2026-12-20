import { describe, expect, it } from "vitest";
import { buildQuery } from "@/lib/api";
import { formatPhone, normalizePhone, regionName } from "@/lib/ethiopia";
import { formatMoney, sumMoney } from "@/lib/format";
import { translate } from "@/lib/i18n/translate";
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
  it("formats Birr in English and Amharic", () => {
    // Intl separates the currency with a non-breaking space.
    const plain = (s: string) => s.replace(/\u00a0/g, " ");
    expect(plain(formatMoney("1250.00"))).toBe("ETB 1,250");
    expect(plain(formatMoney(1250.5))).toBe("ETB 1,250.50");
    expect(plain(formatMoney(800, "am"))).toBe("ብር 800");
  });
});

describe("estimateShipping", () => {
  it("is free above the threshold and for empty carts", () => {
    expect(estimateShipping(0)).toBe(0);
    expect(estimateShipping(3000)).toBe(0);
    expect(estimateShipping(2999.99)).toBe(200);
  });
});

describe("buildQuery", () => {
  it("drops empty values and encodes the rest", () => {
    expect(buildQuery({ search: "moon rabbit", color: "", page: 2, size: undefined })).toBe("?search=moon+rabbit&page=2");
  });
});

describe("Ethiopian phone numbers", () => {
  it.each(["0911223344", "0911 22 33 44", "+251911223344", "251911223344", "911223344", "0711223344"])(
    "accepts %s",
    (value) => {
      expect(normalizePhone(value)).toMatch(/^\+251[79]\d{8}$/);
    },
  );
  it.each(["0811223344", "+15035550100", "09112233", "abc"])("rejects %s", (value) => {
    expect(normalizePhone(value)).toBeNull();
  });
  it("formats for display", () => {
    expect(formatPhone("+251911223344")).toBe("0911 22 33 44");
  });
});

describe("regions", () => {
  it("names regions in both languages", () => {
    expect(regionName("addis_ababa", "en")).toBe("Addis Ababa");
    expect(regionName("addis_ababa", "am")).toBe("አዲስ አበባ");
  });
});

describe("translate", () => {
  it("returns the text for the chosen language", () => {
    expect(translate("en", "common.status.paid")).toBe("Paid");
    expect(translate("am", "common.status.paid")).toBe("ተከፍሏል");
  });
  it("fills placeholders and picks English plural forms", () => {
    expect(translate("en", "orders.items", { count: 1 })).toBe("1 item");
    expect(translate("en", "orders.items", { count: 3 })).toBe("3 items");
    expect(translate("am", "orders.items", { count: 3 })).toBe("3 እቃ");
    expect(translate("en", "checkout.reservedToast", { number: "TL-1" })).toContain("TL-1");
  });
});
