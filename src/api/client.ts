import type {
  CreateOrderInput,
  HealthStatus,
  MenuItem,
  OrderRecord,
  PreferenceInput,
  RecommendationResponse
} from "../../shared/types.ts";

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {})
    }
  });

  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
  } & T;

  if (!response.ok) {
    throw new Error(payload.error ?? `Request failed (${response.status})`);
  }

  return payload;
}

export const api = {
  getHealth: (): Promise<HealthStatus> => requestJson<HealthStatus>("/api/health"),

  getMenu: async (params?: {
    temperature?: string;
    maxPrice?: number;
  }): Promise<{ items: MenuItem[]; demoNotice: string }> => {
    const query = new URLSearchParams();
    if (params?.temperature && params.temperature !== "any") {
      query.set("temperature", params.temperature);
    }
    if (params?.maxPrice) {
      query.set("maxPrice", String(params.maxPrice));
    }
    const qs = query.toString();
    return requestJson<{ items: MenuItem[]; demoNotice: string }>(
      `/api/menu${qs ? `?${qs}` : ""}`
    );
  },

  getMenuItem: async (idOrSlug: string): Promise<{ item: MenuItem }> =>
    requestJson<{ item: MenuItem }>(`/api/menu/${encodeURIComponent(idOrSlug)}`),

  getRecommendations: (
    preferences: PreferenceInput
  ): Promise<RecommendationResponse> =>
    requestJson<RecommendationResponse>("/api/recommendations", {
      method: "POST",
      body: JSON.stringify(preferences)
    }),

  createOrder: (
    order: CreateOrderInput
  ): Promise<{ message: string; order: OrderRecord }> =>
    requestJson<{ message: string; order: OrderRecord }>("/api/orders", {
      method: "POST",
      body: JSON.stringify(order)
    }),

  getOrder: (idOrRef: string): Promise<{ order: OrderRecord }> =>
    requestJson<{ order: OrderRecord }>(
      `/api/orders/${encodeURIComponent(idOrRef)}`
    )
};
