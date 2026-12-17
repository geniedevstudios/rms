import { useEffect, useLayoutEffect, useRef } from "react";
import { showRouteIntro } from "../intro";
import { ArrowRight } from "lucide-react";
import { useRoute } from "../routing/use-route";
import { servicePages, setPageMeta } from "../routing/page-meta";
import { Link } from "../routing/link";
import { customPath, go, piecePath, productPath } from "../routing/navigation";
import { siteContent } from "../content/content";
import { collections, collectionTitle } from "../data/collections";
import { products } from "../data/products";
import { findPiece } from "../data/catalog";
import { customDesigns } from "../data/custom-designs";
import { useOrders } from "../features/orders/orders.context";
import { Home } from "../pages/home/home";
import { Shop } from "../pages/shop/shop";
import { ProductPage } from "../pages/product/product";
import { Checkout } from "../pages/checkout/checkout";
import { Confirmation } from "../pages/confirmation/confirmation";
import { readAppointment } from "../pages/confirmation/appointment";
import { Orders } from "../pages/orders/orders";
import { Collection } from "../pages/collection/collection";
import { Custom } from "../pages/custom/custom";
import { CustomDesignPage } from "../pages/custom/custom-design";
import { About } from "../pages/about/about";
import { Faq } from "../pages/faq/faq";
import { GiftCards } from "../pages/gift-cards/gift-cards";
import { Journal } from "../pages/journal/journal";
import { Contact, Delivery, Privacy, Terms } from "../pages/legal/legal";
import { AccountPage } from "../pages/account/account-page";
import { SavedPage } from "../pages/saved/saved-page";

const pageTitles = new Map([
  ["/", "Home"],
  ["/shop", "Shop"],
  ["/collection", "Collections"],
  ["/custom", "Custom"],
  ["/about", "Our World"],
  ["/journal", "Journal"],
  ["/checkout", "Checkout"],
  ["/orders", "Your Orders"],
  ["/privacy", "Privacy Policy"],
  ["/terms", "Terms & Conditions"],
  ["/contact", "Contact"],
  ["/delivery", "Delivery & Returns"],
  ["/faq", "FAQs"],
  ["/gift-cards", "Gift cards"],
  ["/account", "Your Account"],
  ["/saved", "Saved Pieces"],
]);

export function AppRoutes() {
  const route = useRoute();
  const previousRoute = useRef(route);
  useLayoutEffect(() => {
    if (previousRoute.current === route) return;
    previousRoute.current = route;
    showRouteIntro();
  }, [route]);
  const [pathname, search = ""] = route.split("?");
  const params = new URLSearchParams(search);
  const product = products.find(
    (product) => pathname === productPath(product.id),
  );
  const customDesign = customDesigns.find(
    (design) => pathname === customPath(design.id),
  );
  const { orders } = useOrders();
  const collection = pathname.startsWith("/collection/")
    ? collections.find((item) => pathname === `/collection/${item.id}`)
    : undefined;
  const story = pathname.startsWith("/journal/")
    ? siteContent.journals.find(
        (item) => item.status === "published" && pathname === `/journal/${item.id}`,
      )
    : undefined;
  const pageTitle =
    product?.name ||
    customDesign?.name ||
    (collection && collectionTitle(collection)) ||
    story?.title ||
    pageTitles.get(pathname) ||
    (pathname.startsWith("/confirmation/CST-")
      ? "Appointment Confirmation"
      : pathname.startsWith("/confirmation/")
        ? "Order Confirmation"
        : "Page Not Found");

  const category = pathname === "/shop" ? params.get("category") : null;
  const service = servicePages.get(pathname);
  const piece = product || customDesign;
  const meta = category
    ? {
        title: `${category} for Women in Ghana | RIVERMINDSTYLE`,
        description: `Shop RIVERMINDSTYLE ${category.toLowerCase()}, designed in Accra, Ghana. Delivery across Ghana and worldwide shipping.`,
      }
    : service ??
      (piece
        ? {
            title: `${piece.name}${customDesign ? " · Made to Order" : ""} | RIVERMINDSTYLE`,
            description: piece.description,
          }
        : story
          ? { title: `${story.title} | RIVERMINDSTYLE`, description: story.excerpt }
          : { title: `${pageTitle} | RIVERMINDSTYLE`, description: undefined as string | undefined });
  const canonical = category ? `/shop?category=${encodeURIComponent(category)}` : pathname;
  useEffect(() => {
    setPageMeta({ ...meta, path: canonical });
  }, [meta.title, meta.description, canonical]);

  // A renamed piece keeps its old link: send visitors on to the new one.
  const movedTo =
    !product && !customDesign && /^\/(product|custom)\//.test(pathname)
      ? (() => {
          try {
            const old = decodeURIComponent(pathname.slice(pathname.indexOf("/", 1) + 1));
            const piece = findPiece(old);
            // A renamed piece, or one that moved between ready to wear and made to order.
            const wrongKind = piece && Boolean(piece.leadDays) !== pathname.startsWith("/custom/");
            return piece && (piece.id !== old || wrongKind) ? piecePath(piece) : undefined;
          } catch {
            return undefined;
          }
        })()
      : undefined;
  useEffect(() => {
    if (movedTo) go(movedTo, { replace: true });
  }, [movedTo]);

  if (pathname === "/") return <Home />;
  if (pathname === "/shop")
    return (
      <Shop
        key={search}
        category={params.get("category") || "All pieces"}
        newEdit={params.get("edit") === "new"}
      />
    );
  if (product) return <ProductPage key={product.id} product={product} />;
  if (pathname === "/checkout") return <Checkout />;
  if (pathname === "/orders") return <Orders />;
  if (pathname.startsWith("/confirmation/")) {
    const id = decodeURIComponent(pathname.slice("/confirmation/".length));
    if (id.startsWith("CST-"))
      return <Confirmation appointment={readAppointment(id)} />;
    return (
      <Confirmation
        order={orders.find((order) => pathname === `/confirmation/${order.id}`)}
      />
    );
  }
  if (pathname === "/collection") return <Collection />;
  if (pathname.startsWith("/collection/")) return <Collection id={pathname.slice("/collection/".length)} />;
  if (pathname === "/custom") return <Custom />;
  if (customDesign)
    return <CustomDesignPage key={customDesign.id} design={customDesign} />;
  if (pathname === "/about") return <About />;
  if (pathname === "/journal" || pathname.startsWith("/journal/"))
    return <Journal pathname={pathname} />;
  if (pathname === "/privacy") return <Privacy />;
  if (pathname === "/terms") return <Terms />;
  if (pathname === "/contact") return <Contact />;
  if (pathname === "/delivery") return <Delivery />;
  if (pathname === "/faq") return <Faq />;
  if (pathname === "/gift-cards") return <GiftCards />;
  if (pathname === "/account") return <AccountPage />;
  if (pathname === "/saved") return <SavedPage />;
  return (
    <div className="empty-page">
      <span className="eyebrow">A DIFFERENT DIRECTION</span>
      <h1>We couldn’t find that page.</h1>
      <p>It may have moved, or the link may be incomplete.</p>
      <Link to="/" className="button dark">
        Return home <ArrowRight size={16} />
      </Link>
    </div>
  );
}
