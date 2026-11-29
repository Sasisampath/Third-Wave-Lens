import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import type {
  DrinkCustomisation,
  HealthStatus,
  MenuItem,
  OrderRecord,
  PreferenceInput,
  RecommendationResponse
} from "../shared/types.ts";
import { api } from "./api/client.ts";
import { availableProductItems } from "./productAssets.ts";
import type { ARProductId, ARProductInfo } from "./features/ar/types.ts";
import { AR_DEMO_PRODUCTS } from "./features/ar/fixtures/demoProducts.ts";
import { AiBaristaScreen } from "./screens/AiBaristaScreen.tsx";
import { OrderConfirmationScreen } from "./screens/OrderConfirmationScreen.tsx";
import { ProductDetailScreen } from "./screens/ProductDetailScreen.tsx";
import { RecommendationsScreen } from "./screens/RecommendationsScreen.tsx";
import { WelcomeScreen } from "./screens/WelcomeScreen.tsx";

const LazyCoffeeAR = lazy(() =>
  import("./features/ar/CoffeeAR.tsx").then((mod) => ({
    default: mod.CoffeeAR
  }))
);

type ScreenName =
  | "welcome"
  | "barista"
  | "recommendations"
  | "menu"
  | "product"
  | "ar"
  | "confirmation";

const DEFAULT_PREFERENCES: PreferenceInput = {
  temperature: "cold",
  strength: "any",
  sweetness: "low",
  maxBudgetInr: 300,
  mood: "Refreshed",
  freeTextPrompt: "I want something cold, less sweet and under ₹300."
};

function isStandaloneArRoute(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.location.pathname === "/ar-demo" ||
    new URLSearchParams(window.location.search).has("arDemo")
  );
}

function toARProductId(slug: string): ARProductId | null {
  if (
    slug === "cappuccino" ||
    slug === "iced-latte" ||
    slug === "butter-croissant" ||
    slug === "americano" || slug === "hot-chocolate" || slug === "lemon-iced-tea" || slug === "iced-matcha-latte" || slug === "cheesecake"
  ) {
    return slug;
  }
  return null;
}

function mapMenuToARProducts(items: MenuItem[]): ARProductInfo[] {
  const mapped: ARProductInfo[] = [];
  for (const item of items) {
    const id = toARProductId(item.slug);
    if (!id) continue;
    mapped.push({
      id,
      slug: id,
      name: item.name,
      subtitle: item.shortTagline,
      servingLabel: item.servingSizeLabel,
      temperatureLabel: item.temperature.toUpperCase(),
      modelGlbUrl: item.modelGlbPath,
      modelUsdzUrl: item.modelUsdzPath,
      imageUrl: item.imagePath,
      dimensionsCm: item.dimensionsCm,
      priceLabel: `₹${item.priceInr}`
    });
  }
  return mapped.length > 0 ? mapped : AR_DEMO_PRODUCTS;
}

export function App() {
  const [screen, setScreen] = useState<ScreenName>(() =>
    isStandaloneArRoute() ? "ar" : "welcome"
  );
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [preferences, setPreferences] =
    useState<PreferenceInput>(DEFAULT_PREFERENCES);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [recommendationData, setRecommendationData] =
    useState<RecommendationResponse | null>(null);
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [suggestedCustomisation, setSuggestedCustomisation] = useState<
    DrinkCustomisation | undefined
  >(undefined);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(
    null
  );

  const [loadingMenu, setLoadingMenu] = useState(false);
  const [loadingAi, setLoadingAi] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    api
      .getHealth()
      .then(setHealth)
      .catch(() => {
        setHealth(null);
      });
  }, []);

  const arProducts = useMemo(
    () => mapMenuToARProducts(selectedItem ? [selectedItem, ...menuItems.filter(i => i.id !== selectedItem.id)] : menuItems),
    [menuItems, selectedItem]
  );

  const openMenu = async () => {
    setErrorMsg(null);
    setLoadingMenu(true);
    setScreen("menu");
    try {
      const data = await api.getMenu();
      setMenuItems(await availableProductItems(data.items));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to load menu from Cloud SQL."
      );
    } finally {
      setLoadingMenu(false);
    }
  };

  const handleAskBarista = async (nextPrefs: PreferenceInput) => {
    setPreferences(nextPrefs);
    setErrorMsg(null);
    setLoadingAi(true);
    try {
      const result = await api.getRecommendations(nextPrefs);
      const readyItems = await availableProductItems(result.recommendations.map(r => r.menuItem));
      setRecommendationData({ ...result, recommendations: result.recommendations.flatMap(r => { const item = readyItems.find(i => i.id === r.menuItem.id); return item ? [{ ...r, menuItem: item }] : []; }) });
      setScreen("recommendations");
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unable to generate coffee recommendations."
      );
    } finally {
      setLoadingAi(false);
    }
  };

  const handleSelectProduct = (
    item: MenuItem,
    suggested?: DrinkCustomisation
  ) => {
    setSelectedItem(item);
    setSuggestedCustomisation(suggested);
    setErrorMsg(null);
    setScreen("product");
  };

  const handleAddToOrderFromAR = async (productId: ARProductId) => {
    setErrorMsg(null);
    const cached = menuItems.find((item) => item.slug === productId);
    if (cached) {
      setSelectedItem(cached);
      setScreen("product");
      return;
    }

    try {
      const data = await api.getMenuItem(productId);
      setSelectedItem(data.item);
      setScreen("product");
    } catch {
      // Fallback to menu screen if backend is unavailable in standalone AR demo
      void openMenu();
    }
  };

  const handleConfirmOrder = async (payload: {
    customerName: string;
    tableLabel: string;
    quantity: number;
    customisation: DrinkCustomisation;
  }) => {
    if (!selectedItem) return;
    setErrorMsg(null);
    setSubmittingOrder(true);
    try {
      const response = await api.createOrder({
        customerName: payload.customerName,
        tableLabel: payload.tableLabel,
        items: [
          {
            menuItemId: selectedItem.id,
            quantity: payload.quantity,
            customisation: payload.customisation
          }
        ]
      });
      setConfirmedOrder(response.order);
      setScreen("confirmation");
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Failed to save simulated order."
      );
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleBack = () => {
    setErrorMsg(null);
    switch (screen) {
      case "barista":
      case "menu":
        setScreen("welcome");
        break;
      case "recommendations":
        setScreen("barista");
        break;
      case "product":
        setScreen(recommendationData ? "recommendations" : "menu");
        break;
      case "ar":
        setScreen(selectedItem ? "product" : "welcome");
        break;
      case "confirmation":
        setScreen("welcome");
        break;
      default:
        setScreen("welcome");
    }
  };

  if (screen === "ar") {
    const initialArId =
      (selectedItem && toARProductId(selectedItem.slug)) ?? "cappuccino";
    return (
      <Suspense
        fallback={
          <div className="app-viewport">
            <div className="phone-shell" style={{ justifyContent: "center", alignItems: "center", padding: 24 }}>
              <p className="body-muted">Preparing Spatial AR experience…</p>
            </div>
          </div>
        }
      >
        <LazyCoffeeAR
          initialProductId={initialArId}
          products={arProducts}
          onExit={() => setScreen(selectedItem ? "product" : "welcome")}
          onAddToOrder={(productId) => void handleAddToOrderFromAR(productId)}
        />
      </Suspense>
    );
  }

  return (
    <div className="app-viewport">
      <div className="phone-shell">
        <header className="top-bar">
          <button
            type="button"
            className="brand-lockup"
            onClick={() => setScreen("welcome")}
          >
            <img
              src="/assets/branding/third-wave-coffee.png"
              alt="Third Wave Coffee"
            />
            <div>
              <div className="brand-title">Third Wave Lens</div>
              <div className="brand-sub">Powered by Google Cloud</div>
            </div>
          </button>

          {screen !== "welcome" ? (
            <button type="button" className="icon-btn" onClick={handleBack}>
              Back
            </button>
          ) : (
            <button
              type="button"
              className="icon-btn"
              onClick={() => void openMenu()}
            >
              Menu
            </button>
          )}
        </header>

        {screen === "welcome" && (
          <WelcomeScreen
            health={health}
            onStartAiBarista={() => {
              setErrorMsg(null);
              setScreen("barista");
            }}
            onExploreMenu={() => void openMenu()}
          />
        )}

        {screen === "barista" && (
          <AiBaristaScreen
            initialPreferences={preferences}
            isLoading={loadingAi}
            error={errorMsg}
            onSubmit={(nextPrefs) => void handleAskBarista(nextPrefs)}
          />
        )}

        {(screen === "recommendations" || screen === "menu") && (
          <RecommendationsScreen
            mode={screen}
            recommendationData={recommendationData}
            menuItems={menuItems}
            isLoading={loadingMenu}
            error={errorMsg}
            onSelectProduct={handleSelectProduct}
            onViewAr={(item) => { setSelectedItem(item); setSuggestedCustomisation(undefined); setErrorMsg(null); setScreen("ar"); }}
            onOpenBarista={() => {
              setErrorMsg(null);
              setScreen("barista");
            }}
          />
        )}

        {screen === "product" && selectedItem && (
          <ProductDetailScreen
            key={selectedItem.id}
            item={selectedItem}
            initialCustomisation={suggestedCustomisation}
            isSubmittingOrder={submittingOrder}
            orderError={errorMsg}
            onOpenAr={(customisation) => {
              setSuggestedCustomisation(customisation);
              setScreen("ar");
            }}
            onConfirmOrder={(payload) => void handleConfirmOrder(payload)}
          />
        )}

        {screen === "confirmation" && confirmedOrder && (
          <OrderConfirmationScreen
            order={confirmedOrder}
            onOrderRefreshed={setConfirmedOrder}
            onStartNewOrder={() => {
              setConfirmedOrder(null);
              setScreen("barista");
            }}
          />
        )}

        <footer className="footer-note">
          Third Wave Lens · Independent Hackathon Concept · Powered by Google Cloud
        </footer>
      </div>
    </div>
  );
}
