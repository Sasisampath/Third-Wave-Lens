import type { HealthStatus } from "../../shared/types.ts";
interface WelcomeScreenProps {
  health: HealthStatus | null;
  onStartAiBarista: () => void;
  onExploreMenu: () => void;
}
export function WelcomeScreen({ health, onStartAiBarista, onExploreMenu }: WelcomeScreenProps) {
  return <div className="screen-content welcome-screen">
    <div className="splash-branding">
      <img className="original-logo" src="/assets/branding/third-wave-coffee.png" alt="Third Wave Coffee" width="1200" height="900" fetchPriority="high" />
      <p className="product-wordmark">Third Wave Lens</p>
      <div className="cloud-lockup"><img src="/assets/branding/google-cloud.jpeg" alt="Google Cloud" width="184" height="148" /><span>Powered by Google Cloud</span></div>
    </div>
    <div className="welcome-copy"><p className="eyebrow">A little discovery in every cup</p>
      <h1 className="display-heading">Discover your<br />perfect brew.</h1>
      <p className="body-muted">Find your coffee with AI. See it on your table with AR.</p>
    </div>
    <img className="welcome-product" src="/assets/images/products/iced-latte.webp" alt="Iced latte served in a glass" width="600" height="600" />
    <div className="welcome-actions">
      <button type="button" className="btn-primary" onClick={onStartAiBarista}>Find my perfect coffee <span aria-hidden="true">↗</span></button>
      <button type="button" className="btn-secondary" onClick={onExploreMenu}>Explore the menu</button>
    </div>
    <p className="welcome-disclosure">Independent hackathon concept · Simulated orders</p>
    {health?.database.connected && <p className="connection-note">Menu connected</p>}
  </div>;
}
