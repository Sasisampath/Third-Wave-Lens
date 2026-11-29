import { useState } from "react";
import type { PreferenceInput } from "../../shared/types.ts";

interface AiBaristaScreenProps {
  initialPreferences: PreferenceInput;
  isLoading: boolean;
  error: string | null;
  onSubmit: (preferences: PreferenceInput) => void;
}

const EXAMPLE_PROMPTS = [
  "I want something cold, less sweet and under ₹300.",
  "A warm, balanced cappuccino for a focused morning.",
  "Something mild and flaky to pair under ₹250."
];

const MOOD_OPTIONS = ["Focused", "Refreshed", "Cozy", "Indulgent", "Quick Break"];

export function AiBaristaScreen({
  initialPreferences,
  isLoading,
  error,
  onSubmit
}: AiBaristaScreenProps) {
  const [prefs, setPrefs] = useState<PreferenceInput>(initialPreferences);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onSubmit(prefs);
  };

  return (
    <form className="screen-content" onSubmit={handleSubmit}>
      <div>
        <span className="pill pill-sage">Screen 02 · Gemini AI Barista</span>
        <h2 className="display-heading" style={{ fontSize: "1.55rem", marginTop: 10 }}>
          What are you in the mood for?
        </h2>
        <p className="body-muted" style={{ marginTop: 6 }}>
          Describe your craving or tap preferences below. Recommendations come
          strictly from verified Cloud SQL menu items.
        </p>
      </div>

      {error && <div className="status-banner error">{error}</div>}

      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div>
          <span className="field-label">Temperature</span>
          <div className="chip-grid">
            {(["cold", "hot", "any"] as const).map((option) => (
              <button
                key={option}
                type="button"
                className={`chip ${prefs.temperature === option ? "active" : ""}`}
                onClick={() => setPrefs((p) => ({ ...p, temperature: option }))}
              >
                {option === "cold" ? "Cold / Iced" : option === "hot" ? "Hot" : "Either"}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="field-label">Strength</span>
          <div className="chip-grid">
            {(["mild", "balanced", "strong", "any"] as const).map((option) => (
              <button
                key={option}
                type="button"
                className={`chip ${prefs.strength === option ? "active" : ""}`}
                onClick={() => setPrefs((p) => ({ ...p, strength: option }))}
              >
                {option.charAt(0).toUpperCase() + option.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="field-label">Sweetness</span>
          <div className="chip-grid">
            {(
              [
                { value: "unsweetened", label: "Unsweetened" },
                { value: "low", label: "Less Sweet" },
                { value: "medium", label: "Classic" },
                { value: "any", label: "Any" }
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`chip ${prefs.sweetness === opt.value ? "active" : ""}`}
                onClick={() => setPrefs((p) => ({ ...p, sweetness: opt.value }))}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="field-label">Budget</span>
          <div className="chip-grid">
            {[250, 300, 400, null].map((budget) => (
              <button
                key={String(budget)}
                type="button"
                className={`chip ${prefs.maxBudgetInr === budget ? "active" : ""}`}
                onClick={() => setPrefs((p) => ({ ...p, maxBudgetInr: budget }))}
              >
                {budget ? `Under ₹${budget}` : "Flexible"}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="field-label">Mood</span>
          <div className="chip-grid">
            {MOOD_OPTIONS.map((mood) => (
              <button
                key={mood}
                type="button"
                className={`chip ${prefs.mood === mood ? "active" : ""}`}
                onClick={() =>
                  setPrefs((p) => ({ ...p, mood: p.mood === mood ? "" : mood }))
                }
              >
                {mood}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="barista-prompt">
            Or tell the barista directly
          </label>
          <textarea
            id="barista-prompt"
            className="text-area"
            rows={3}
            placeholder='e.g. "I want something cold, less sweet and under ₹300."'
            value={prefs.freeTextPrompt}
            onChange={(e) =>
              setPrefs((p) => ({ ...p, freeTextPrompt: e.target.value }))
            }
          />
          <div className="chip-grid" style={{ marginTop: 8 }}>
            {EXAMPLE_PROMPTS.map((sample) => (
              <button
                key={sample}
                type="button"
                className="chip"
                style={{ fontSize: "0.74rem", padding: "6px 10px" }}
                onClick={() =>
                  setPrefs((p) => ({ ...p, freeTextPrompt: sample }))
                }
              >
                {sample}
              </button>
            ))}
          </div>
        </div>
      </div>

      <button type="submit" className="btn-primary" disabled={isLoading}>
        {isLoading ? "Consulting AI Barista..." : "Ask AI Barista"}
      </button>
    </form>
  );
}
