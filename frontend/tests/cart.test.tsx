import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CartProvider, MAX_QTY, useCart } from "@/context/CartContext";

const line = {
  productId: 1,
  slug: "moon-rabbit-classic-tee",
  title: "Moon Rabbit · Classic Tee",
  image: "/x.jpg",
  price: "22.00",
  variantId: 10,
  size: "M",
  color: "Black",
};

const setup = async () => {
  const hook = renderHook(() => useCart(), { wrapper: CartProvider });
  await waitFor(() => expect(hook.result.current.hydrated).toBe(true));
  return hook;
};

describe("CartContext", () => {
  it("merges the same variant and totals precisely", async () => {
    const { result } = await setup();
    act(() => result.current.addItem(line, 2));
    act(() => result.current.addItem(line, 1));
    expect(result.current.items).toHaveLength(1);
    expect(result.current.totalItems).toBe(3);
    expect(result.current.subtotal).toBe(66);
  });

  it("keeps different sizes as separate lines", async () => {
    const { result } = await setup();
    act(() => result.current.addItem(line));
    act(() => result.current.addItem({ ...line, variantId: 11, size: "L" }));
    expect(result.current.items).toHaveLength(2);
  });

  it("caps quantity and removes at zero", async () => {
    const { result } = await setup();
    act(() => result.current.addItem(line, 50));
    expect(result.current.items[0].quantity).toBe(MAX_QTY);
    act(() => result.current.updateQuantity(10, 1, 0));
    expect(result.current.items).toHaveLength(0);
  });

  it("persists to localStorage and ignores corrupt data", async () => {
    localStorage.setItem("tl_cart_v2", "{not json");
    const { result } = await setup();
    expect(result.current.items).toEqual([]);
    act(() => result.current.addItem(line));
    await waitFor(() => expect(JSON.parse(localStorage.getItem("tl_cart_v2")!)).toHaveLength(1));
  });

  it("toggles wishlist entries", async () => {
    const { result } = await setup();
    act(() => result.current.toggleWishlist("a"));
    expect(result.current.wishlist).toEqual(["a"]);
    act(() => result.current.toggleWishlist("a"));
    expect(result.current.wishlist).toEqual([]);
  });
});
