import common from "./common";
import layout from "./layout";
import cart from "./cart";
import auth from "./auth";
import home from "./home";
import shop from "./shop";
import product from "./product";
import designers from "./designers";
import sell from "./sell";
import wishlist from "./wishlist";
import dashboard from "./dashboard";
import staff from "./staff";
import checkout from "./checkout";
import orders from "./orders";
import payment from "./payment";

// One namespace per area of the app; t("shop.title") reads shop.ts.
export const namespaces = {
  common,
  layout,
  cart,
  auth,
  home,
  shop,
  product,
  designers,
  sell,
  wishlist,
  dashboard,
  staff,
  checkout,
  orders,
  payment,
};
