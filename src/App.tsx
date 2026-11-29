import { useEffect, useState } from "react";
import type {
  DrinkCustomisation,
  HealthStatus,
  MenuItem,
  OrderRecord,
  PreferenceInput,
  RecommendationResponse
} from "../shared/types.ts";
import { api } from "./api/client.ts";
import { AiBaristaScreen } from "./screens/AiBaristaScreen.tsx";
import { ArExperienceScreen } from "./screens/ArExperienceScreen.tsx";
import { OrderConfirmationScreen } from "./screens/OrderConfirmationScreen.tsx";
import { ProductDetailScreen } from "./screens/ProductDetailScreen.tsx";
import { RecommendationsScreen } from "./screens/RecommendationsScreen.tsx";
import { WelcomeScreen } from "./screens/WelcomeScreen.tsx";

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

export function App() {
  const [screen, setScreen] = useState<ScreenName>("welcome");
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

  const openMenu = async () => {
    setErrorMsg(null);
    setLoadingMenu(true);
    setScreen("menu");
    try {
      const data = await api.getMenu();
      setMenuItems(data.items);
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
      setRecommendationData(result);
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
        setScreen("product");
        break;
      case "confirmation":
        setScreen("welcome");
        break;
      default:
        setScreen("welcome");
    }
  };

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
              src="/assets/branding/third-wave-lens-mark.svg"
              alt="Third Wave Lens"
            />
            <div>
              <div className="brand-title">Third Wave Lens</div>
              <div className="brand-sub">Discover · Experience</div>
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
            onOpenBarista={() => {
              setErrorMsg(null);
              setScreen("barista");
            }}
          />
        )}

        {screen === "product" && selectedItem && (
          <ProductDetailScreen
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

        {screen === "ar" && selectedItem && (
          <ArExperienceScreen
            item={selectedItem}
            onBackToProduct={() => setScreen("product")}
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
