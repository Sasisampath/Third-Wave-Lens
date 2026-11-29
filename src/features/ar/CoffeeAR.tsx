import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { TabletopARSession } from "./engine/xr8-runtime.ts";
import { initialARSnapshot, scanMessages } from "./engine/tracking.ts";
import { AR_DEMO_PRODUCTS } from "./fixtures/demoProducts.ts";
import { ModelViewerStage } from "../../components/ModelViewerStage.tsx";
import type { ARProductId, ARProductInfo, ARScreenStep } from "./types.ts";
import { CameraPermissionView } from "./components/CameraPermissionView.tsx";
import { PlacementControlsBar } from "./components/PlacementControlsBar.tsx";
import { ProductSelectorSheet } from "./components/ProductSelectorSheet.tsx";
import "./styles/coffee-ar.css";

export interface CoffeeARProps {
  initialProductId?: ARProductId;
  products?: ARProductInfo[];
  skipPermissionGate?: boolean;
  onExit: () => void;
  onProductChange?: (productId: ARProductId) => void;
  onAddToOrder: (productId: ARProductId) => void;
}

const noopSubscribe = () => () => {};
const getInitialSnapshot = () => initialARSnapshot;

export function CoffeeAR({
  initialProductId = "cappuccino",
  products = AR_DEMO_PRODUCTS,
  skipPermissionGate = false,
  onExit,
  onProductChange,
  onAddToOrder
}: CoffeeARProps) {
  const [native, setNative] = useState(false);
  const debug = new URLSearchParams(location.search).get("arDebug") === "1";
  const [,refreshDebug] = useState(0);
  const [permissionGranted, setPermissionGranted] =
    useState<boolean>(skipPermissionGate);
  const [attempt, setAttempt] = useState(0);
  const [session, setSession] = useState<TabletopARSession | null>(null);
  const [step, setStep] = useState<ARScreenStep>("scan");

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const latestProductIdRef = useRef<ARProductId>(initialProductId);

  const snapshot = useSyncExternalStore(
    session?.subscribe ?? noopSubscribe,
    session?.getSnapshot ?? getInitialSnapshot
  );

  if (session) latestProductIdRef.current = snapshot.selectedProductId;
  const activeProduct =
    products.find((p) => p.id === latestProductIdRef.current) ?? products[0];

  useEffect(() => {
    if (!debug || !session || native) return;
    const timer = window.setInterval(() => refreshDebug(n => n + 1), 750);
    return () => clearInterval(timer);
  }, [debug, session, native]);

  useEffect(() => {
    if (native || !permissionGranted || !canvasRef.current) return;

    const next = new TabletopARSession(
      canvasRef.current,
      products,
      latestProductIdRef.current
    );
    setSession(next);
    void next.start();

    return () => {
      next.dispose();
    };
    // Re-run only when permissionGranted or retry attempt changes; product switching keeps the session alive
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [permissionGranted, attempt, native]);

  useEffect(() => {
    session?.setStep(step);
  }, [session, step]);

  const nativeButton = (
    <button type="button" className="twl-ar-btn-secondary" onClick={() => {
      session?.dispose();
      setNative(true);
    }}>Use device AR viewer</button>
  );

  if (native && activeProduct) {
    return <main className="twl-ar-permission-screen"><section className="twl-ar-permission-card">
      <h1 className="twl-ar-sheet-title">{activeProduct.name}</h1>
      <ModelViewerStage arMode height={320} item={{
        name: activeProduct.name, modelGlbPath: activeProduct.modelGlbUrl,
        modelUsdzPath: activeProduct.modelUsdzUrl, imagePath: activeProduct.imageUrl ?? "",
        dimensionsCm: activeProduct.dimensionsCm
      }} />
      <button className="twl-ar-btn-secondary" onClick={onExit}>Back to product</button>
    </section></main>;
  }

  if (!permissionGranted) {
    return <CameraPermissionView productName={activeProduct?.name ?? "Coffee"}
      onEnableCamera={() => setPermissionGranted(true)} onExit={onExit}
      alternative={nativeButton} />;
  }

  const failed =
    snapshot.scanState === "ERROR" || snapshot.scanState === "UNSUPPORTED";
  const tabletopReady =
    snapshot.scanState === "READY" &&
    snapshot.candidateValid &&
    !snapshot.paused;

  const handleExit = () => {
    session?.dispose();
    onExit();
  };

  const handleRetry = () => {
    session?.dispose();
    setStep("scan");
    setAttempt((n) => n + 1);
  };

  const handleConfirmScan = () => {
    if (!session?.confirmTabletopScan()) return;
    setStep("choose");
  };

  const handleSelectProduct = (id: ARProductId) => {
    session?.selectProduct(id);
    onProductChange?.(id);
  };

  return (
    <main
      className="twl-ar-root"
      aria-label="Third Wave Lens Spatial AR"
      data-ar-state={snapshot.scanState}
      data-ar-step={step}
    >
      <canvas
        ref={canvasRef}
        className="twl-ar-canvas"
        aria-label="Live rear-camera tabletop AR view"
      />

      <header className="twl-ar-topbar">
        <button
          type="button"
          className="twl-ar-icon-btn"
          aria-label="Exit AR"
          onClick={handleExit}
        >
          ✕
        </button>

        <div className={`twl-ar-status-pill ${tabletopReady ? "is-ready" : ""}`}>
          {snapshot.paused
            ? "Session paused"
            : scanMessages[snapshot.scanState]}
        </div>

        <button
          type="button"
          className="twl-ar-icon-btn"
          aria-label="Reset tabletop scan"
          disabled={!session || snapshot.scanState === "INITIALIZING"}
          onClick={() => {
            session?.recenter();
            setStep("scan");
          }}
        >
          ↺
        </button>
      </header>

      <a
        className="twl-ar-attribution"
        href={`${import.meta.env.BASE_URL}licenses/8thwall-engine-LICENSE.txt`}
        target="_blank"
        rel="noreferrer"
        aria-label="Powered by 8th Wall by Niantic Spatial. View engine license."
      >
        <img
          src={`${import.meta.env.BASE_URL}vendor/8thwall/resources/powered-by.svg`}
          alt="Powered by 8th Wall"
          width={92}
          height={18}
        />
      </a>

      {!failed && step === "scan" && !tabletopReady && (
        <div className="twl-ar-aim" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </div>
      )}

      {failed ? (
        <section className="twl-ar-failure" role="alert">
          <h2 className="twl-ar-sheet-title">
            {scanMessages[snapshot.scanState]}
          </h2>
          <p className="twl-ar-sheet-copy">{snapshot.error}</p>
          {nativeButton}
          {snapshot.scanState !== "UNSUPPORTED" && (
            <button
              type="button"
              className="twl-ar-btn-copper"
              onClick={handleRetry}
            >
              Retry AR
            </button>
          )}
          <button
            type="button"
            className="twl-ar-btn-secondary"
            onClick={handleExit}
          >
            Back to Menu
          </button>
        </section>
      ) : step === "choose" ? (
        <ProductSelectorSheet
          products={products}
          selectedId={snapshot.selectedProductId}
          tabletopReady={tabletopReady}
          onSelect={handleSelectProduct}
          onContinue={() => setStep("place")}
          onBackToScan={() => {
            session?.rescanTable();
            setStep("scan");
          }}
        />
      ) : step === "place" || step === "explore" ? (
        <PlacementControlsBar
          product={activeProduct}
          placementPhase={snapshot.placementPhase}
          hasPlacedCoffee={snapshot.hasPlacedCoffee}
          canPlaceCoffee={snapshot.canPlaceCoffee}
          rotationDeg={snapshot.rotationDeg}
          onPlace={() => {
            const placed = session?.placeCoffee();
            if (placed) setStep("explore");
          }}
          onRotate={(delta) => session?.rotateCoffee(delta)}
          onReposition={() => {
            session?.repositionCoffee();
            setStep("place");
          }}
          onRescan={() => {
            session?.rescanTable();
            setStep("scan");
          }}
          onSwitchProduct={() => setStep("choose")}
          onAddToOrder={() => {
            const picked = snapshot.selectedProductId;
            session?.dispose();
            onAddToOrder(picked);
          }}
        />
      ) : (
        <footer className="twl-ar-sheet" aria-live="polite">
          <h2 className="twl-ar-sheet-title">Scan your table</h2>
          <p className="twl-ar-sheet-copy">
            Slowly move your phone to scan your table. Keep a well-lit
            horizontal surface in view.
          </p>
          <button
            type="button"
            className="twl-ar-btn-copper"
            disabled={!tabletopReady}
            onClick={handleConfirmScan}
          >
            {tabletopReady ? "Choose your coffee →" : "Scanning tabletop…"}
          </button>
          {nativeButton}
        </footer>
      )}

      {debug && session && <pre className="twl-ar-debug">{Object.entries(session.diagnostics())
        .map(([key, value]) => `${key}: ${value}`).join("\n")}</pre>}
    </main>
  );
}
