
const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000"
).replace(/\/$/, "") + "/api";
const AUTH_TOKEN_KEY = "twiggy_genie_auth_token";
const USER_KEY = "twiggy_genie_user";

let tokenPromise: Promise<string> | null = null;

export type UserProfile = {
  _id?: string;
  name: string;
  email: string;
  city?: string;
  diet?: string;
  allergens?: string[];
  budget?: number;
  deliveryAddress?: Record<string, unknown>;
};

export type AuthResponse = {
  success: boolean;
  message?: string;
  token?: string;
  user?: UserProfile;
};

function saveAuth(data: AuthResponse): UserProfile {
  if (!data.token || !data.user) {
    throw new Error(data.message || "Invalid authentication response.");
  }

  localStorage.setItem(AUTH_TOKEN_KEY, data.token);
  localStorage.setItem(USER_KEY, JSON.stringify(data.user));
  tokenPromise = Promise.resolve(data.token);

  return data.user;
}

export async function signup(details: {
  name: string;
  email: string;
  password: string;
  city: string;
  diet?: string;
  allergens?: string[];
  budget?: number;
}): Promise<UserProfile> {
  const response = await fetch(`${API_BASE_URL}/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(details),
  });

  const data: AuthResponse = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Signup failed.");
  }

  return saveAuth(data);
}

export async function login(
  email: string,
  password: string
): Promise<UserProfile> {
  const response = await fetch(`${API_BASE_URL}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  const data: AuthResponse = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Login failed.");
  }

  return saveAuth(data);
}

export function getSavedUser(): UserProfile | null {
  const saved = localStorage.getItem(USER_KEY);

  if (!saved) return null;

  try {
    return JSON.parse(saved) as UserProfile;
  } catch {
    localStorage.removeItem(USER_KEY);
    return null;
  }
}

export async function getProfile(): Promise<UserProfile> {
  const token = await getAuthToken();

  const response = await fetch(`${API_BASE_URL}/profile`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = await response.json();

  if (!response.ok || !data.success || !data.user) {
    throw new Error(data.message || "Unable to load profile.");
  }

  localStorage.setItem(USER_KEY, JSON.stringify(data.user));
  return data.user;
}

export function logout(): void {
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  tokenPromise = null;
}

async function getAuthToken(): Promise<string> {
  const savedToken = localStorage.getItem(AUTH_TOKEN_KEY);

  if (savedToken) return savedToken;

  if (!tokenPromise) {
    tokenPromise = (async () => {
      const response = await fetch(`${API_BASE_URL}/eval/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          diet: "veg",
          allergens: [],
          city: "Bengaluru",
          budget: 500,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.token) {
        throw new Error(
          data.message || "Unable to authenticate with TwiggyGenie."
        );
      }

      localStorage.setItem(AUTH_TOKEN_KEY, data.token);
      return data.token as string;
    })().catch((error) => {
      tokenPromise = null;
      throw error;
    });
  }

  return tokenPromise;
}

export type MCPResponse = {
  success: boolean;
  result?: {
    content?: Array<{
      type: string;
      text?: string;
    }>;
    isError?: boolean;
  };
  message?: string;
};

export async function executeMCPTool(
  toolName: string,
  args: Record<string, unknown> = {}
): Promise<MCPResponse> {
  const token = await getAuthToken();

  const response = await fetch(`${API_BASE_URL}/mcp/execute`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      toolName,
      arguments: args,
    }),
  });

  const data: MCPResponse = await response.json();

  if (!response.ok || !data.success || data.result?.isError) {
    const toolErrorMessage = data.result?.content
      ?.map((item) => item.text || "")
      .filter(Boolean)
      .join("\n");

    throw new Error(
      data.message ||
      toolErrorMessage ||
      "Unable to execute the requested action."
    );
  }

  return data;
}

export function getToolText(data: MCPResponse): string {
  return (
    data.result?.content
      ?.map((item) => item.text || "")
      .filter(Boolean)
      .join("\n") || "The request completed, but returned no details."
  );
}
export type OrderHistoryItem = {
  _id: string;
  orderNumber: string;
  restaurant: {
    name?: string;
    address?: {
      city?: string;
    };
  };
  items: {
    name: string;
    price: number;
    quantity: number;
  }[];
  orderStatus: string;
  paymentMethod: string;
  paymentStatus: string;
  subtotal: number;
  deliveryFee: number;
  tax: number;
  totalAmount: number;
  placedAt: string;
  estimatedDeliveryTime: number;
};

export async function getUserOrders(): Promise<OrderHistoryItem[]> {
  const token = await getAuthToken();

  const response = await fetch(`${API_BASE_URL}/orders/user`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Unable to load your orders.");
  }

  return data.data || [];
}