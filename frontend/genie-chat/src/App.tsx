
import { useEffect, useState } from "react";
import "./App.css";
import {
  executeMCPTool,
  getToolText,
  getSavedUser,
  getProfile,
  getUserOrders,
  logout,
  type UserProfile,
  type OrderHistoryItem,
} from "./services/api";
import Auth from "./Auth";
import { getWeather, type WeatherData } from "./services/weather";

type MenuItem = {
  _id: string;
  name: string;
  price: number;
  rating?: number;
  category?: string;
  foodType?: string;
  vegType?: string;
  isAvailable: boolean;
  restaurant?: {
    _id: string;
    name: string;
    address?: {
      city?: string;
    };
  };
};

type Message = {
  id: number;
  role: "user" | "genie";
  text: string;
  foodItems?: MenuItem[];
};
type PendingDishSelection = {
  items: MenuItem[];
  quantity: number;
};

type CheckoutCart = {
  confirmationId: string;
  restaurantId: string;
  restaurantName: string;
  city: string;
  items: {
    menuItem: string;
    name: string;
    price: number;
    quantity: number;
  }[];
  subtotal: number;
  deliveryFee: number;
  tax: number;
  totalAmount: number;
};
type DeliveryAddress = {
  fullName: string;
  phone: string;
  street: string;
  area: string;
  city: string;
  state: string;
  pincode: string;
  landmark: string;
};

type PaymentMethod = "COD" | "ONLINE";


function parseMenuResult(
  raw: string,
  toolName: string
): {
  count: number;
  items: MenuItem[];
} | null {
  if (toolName !== "get_menu") {
    return null;
  }

  try {
    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed.data)) {
      return null;
    }

    const validItems = parsed.data.filter(
      (item: any) =>
        typeof item._id === "string" &&
        typeof item.name === "string" &&
        typeof item.price === "number" &&
        typeof item.isAvailable === "boolean" &&
        item.restaurant &&
        typeof item.restaurant.name === "string"
    );

    return {
      count: parsed.count ?? validItems.length,
      items: validItems.slice(0, 10),
    };
  } catch {
    return null;
  }
}

function formatResult(raw: string): string {
  try {
    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed.data)) {
      return JSON.stringify(parsed, null, 2);
    }

    const restaurants = parsed.data.slice(0, 10);

    if (restaurants.length === 0) {
      return "Sorry, no matching restaurants were found.";
    }

    return (
      `Found ${parsed.count ?? restaurants.length} restaurants. Showing the first ${restaurants.length}:\n\n` +
      restaurants
        .map((restaurant: any, index: number) =>
          [
            `${index + 1}. ${restaurant.name ?? "Restaurant name unavailable"}`,
            `   📍 City: ${restaurant.address?.city ?? "Not specified"}`,
            `   🍽️ Cuisine: ${restaurant.cuisines?.join(", ") ?? "Not specified"}`,
            `   ⭐ Rating: ${restaurant.rating ?? "N/A"} / 5`,
            `   🛵 Delivery time: ${restaurant.deliveryTime ?? "N/A"} minutes`,
            `   🚚 Delivery fee: ₹${restaurant.deliveryFee ?? 0}`,
            `   Status: ${restaurant.isOpen ? "Open" : "Closed"}`,
          ].join("\n")
        )
        .join("\n\n")
    );
  } catch {
    return raw;
  }
}

function formatCartResult(raw: string): string {
  try {
    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed.data) || parsed.data.length === 0) {
      return "🛒 Your cart is currently empty.";
    }

    let grandTotal = 0;
    let totalItems = 0;

    const cartDetails = parsed.data.map((cart: any, index: number) => {
      const restaurantName = cart.restaurant?.name ?? "Restaurant unavailable";
      const city = cart.restaurant?.address?.city ?? "City unavailable";

      const items = Array.isArray(cart.items) ? cart.items : [];

      const itemDetails = items.map((item: any) => {
        const quantity = Number(item.quantity) || 0;
        const price = Number(item.price) || 0;

        totalItems += quantity;

        return `   • ${item.name} × ${quantity}\n     ₹${price} each = ₹${price * quantity}`;
      }).join("\n");

      const subtotal = Number(cart.subtotal) || 0;
      const deliveryFee = Number(cart.deliveryFee) || 0;
      const total = Number(cart.totalAmount) || subtotal + deliveryFee;

      grandTotal += total;

      return [
        `${index + 1}. 🏪 ${restaurantName}`,
        `   📍 ${city}`,
        itemDetails || "   No items in this cart",
        `   Subtotal: ₹${subtotal}`,
        `   Delivery fee: ₹${deliveryFee}`,
        `   Restaurant total: ₹${total}`,
      ].join("\n");
    });

    return [
      "🛒 YOUR SHOPPING CART",
      "",
      cartDetails.join("\n\n"),
      "",
      "━━━━━━━━━━━━━━━━━━━━",
      `Total quantity: ${totalItems} items`,
      `Number of restaurants: ${parsed.data.length}`,
      `GRAND TOTAL: ₹${grandTotal}`,
      "━━━━━━━━━━━━━━━━━━━━",
      "",
      "You can ask me to preview your order before checkout."
    ].join("\n");

  } catch {
    return raw;
  }
}
function formatAddToCartResult(raw: string): string {
  try {
    const parsed = JSON.parse(raw);

    if (!parsed.success || !parsed.data) {
      return parsed.message || "Unable to add the item to your cart.";
    }

    const cart = parsed.data;

    const addedItems = Array.isArray(cart.items)
      ? cart.items
      : [];

    const latestItem = addedItems[addedItems.length - 1];

    if (!latestItem) {
      return "Your cart was updated successfully.";
    }

    const quantity = Number(latestItem.quantity) || 1;
    const price = Number(latestItem.price) || 0;

    return [
      `✅ ${latestItem.name} added to your cart successfully!`,
      "",
      `Restaurant: ${cart.restaurant?.name || "Selected restaurant"}`,
      `Price: ₹${price}`,
      `Quantity in cart: ${quantity}`,
      `Cart subtotal: ₹${Number(cart.subtotal) || 0}`,
      `Delivery fee: ₹${Number(cart.deliveryFee) || 0}`,
      `Cart total: ₹${Number(cart.totalAmount) || 0}`,
      "",
      "You can add more items or ask me to show your cart."
    ].join("\n");
  } catch {
    return raw;
  }
}

function formatPreviewResult(raw: string): string {
  try {
    const parsed = JSON.parse(raw);

    if (!parsed.carts || !Array.isArray(parsed.carts.data)) {
      return parsed.message || "Unable to preview your order.";
    }

    if (parsed.carts.data.length === 0) {
      return "Your cart is empty. Add some food before checkout!";
    }

    const carts = parsed.carts.data;

    let grandTotal = 0;
    let totalItems = 0;

    const details = carts.map((cart: any, index: number) => {
      const items = cart.items || [];
      const subtotal = Number(cart.subtotal) || 0;
      const delivery = Number(cart.deliveryFee) || 0;
      const total = Number(cart.totalAmount) || subtotal + delivery;

      grandTotal += total;

      const itemLines = items.map((item: any) => {
        const quantity = Number(item.quantity) || 0;
        const price = Number(item.price) || 0;

        totalItems += quantity;

        return `   • ${item.name} × ${quantity} = ₹${price * quantity}`;
      }).join("\n");

      return [
        `${index + 1}. ${cart.restaurant?.name || "Restaurant unavailable"}`,
        `   📍 ${cart.restaurant?.address?.city || "City unavailable"}`,
        itemLines,
        `   Subtotal: ₹${subtotal}`,
        `   Delivery: ₹${delivery}`,
        `   Total: ₹${total}`
      ].join("\n");
    });
return [
  "📋 YOUR ORDER REVIEW",
  "",
  details.join("\n\n"),
  "",
  "━━━━━━━━━━━━━━━━━━━━",
  `Total items: ${totalItems}`,
  `Restaurants: ${carts.length}`,
  `GRAND TOTAL: ₹${grandTotal}`,
  "━━━━━━━━━━━━━━━━━━━━",
  "",
  ...(carts.length > 1
    ? ["⚠️ These carts require separate restaurant orders."]
    : []),
  "No order has been placed.",
  "",
  "Please review the details before confirming checkout."
].join("\n");

} catch {
  return raw;
}
}


function formatTrackingResult(raw: string): string {
  try {
    const parsed = JSON.parse(raw);

    if (!parsed.success || !parsed.data) {
      return parsed.message || "Unable to retrieve order details.";
    }

    const order = parsed.data;

    const restaurant =
      typeof order.restaurant === "object"
        ? order.restaurant?.name ?? "Restaurant"
        : "Restaurant";

    const items = Array.isArray(order.items)
      ? order.items.map((item: any) =>
          `• ${item.name ?? item.foodName ?? "Food item"} × ${item.quantity ?? 1}`
        ).join("\n")
      : "Item details unavailable";

    return [
      "📦 YOUR ORDER TRACKING",
      "",
      `Order Number: ${order.orderNumber ?? order._id}`,
      `Restaurant: ${restaurant}`,
      `Order Status: ${order.orderStatus ?? "Unavailable"}`,
      `Payment Method: ${order.paymentMethod ?? "Unavailable"}`,
      `Payment Status: ${order.paymentStatus ?? "Unavailable"}`,
      "",
      "ORDER ITEMS",
      items,
      "",
      `Subtotal: ₹${order.subtotal ?? 0}`,
      `Delivery Fee: ₹${order.deliveryFee ?? 0}`,
      `Tax: ₹${order.tax ?? 0}`,
      `TOTAL: ₹${order.totalAmount ?? 0}`,
    ].join("\n");

  } catch {
    return raw;
  }
}
function formatCancelResult(raw: string): string {
  try {
    const parsed = JSON.parse(raw);

    if (!parsed.success || !parsed.data) {
      return parsed.message || "Unable to cancel your order.";
    }

    const order = parsed.data;

    return [
      "ORDER CANCELLED SUCCESSFULLY!",
      "",
      `Order Number: ${order.orderNumber ?? order._id}`,
      `Order Status: ${order.orderStatus ?? "CANCELLED"}`,
      `Payment Method: ${order.paymentMethod ?? "Unavailable"}`,
      "",
      "Your order has been cancelled successfully."
    ].join("\n");
  } catch {
    return raw;
  }
}

function App() {
    const [currentUser, setCurrentUser] = useState<UserProfile | null>(
    getSavedUser()
  );
  const [authChecking, setAuthChecking] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadUser() {
      try {
        const user = await getProfile();

        if (active) {
          setCurrentUser(user);
        }
      } catch {
        if (active) {
          setCurrentUser(null);
        }
      } finally {
        if (active) {
          setAuthChecking(false);
        }
      }
    }

    loadUser();

    return () => {
      active = false;
    };
  }, []);

  function handleAuthenticated(user: UserProfile) {
    setCurrentUser(user);
  }

  function handleLogout() {
    logout();
    setCurrentUser(null);
    setMessages([]);
    setCheckoutCarts([]);
    setShowCheckout(false);
  }
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  // Automatically scroll to the latest question or Genie response
useEffect(() => {
  if (messages.length === 0) return;

  requestAnimationFrame(() => {
    const latestMessage = document.querySelector(
      ".conversation .message-row:last-child"
    );

    latestMessage?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  });
}, [messages]);
  const [weather, setWeather] = useState<WeatherData | null>(null);
const [weatherLoading, setWeatherLoading] = useState(true);
const [weatherError, setWeatherError] = useState("");

useEffect(() => {
  let active = true;

  const loadWeather = async () => {
    try {
      setWeatherLoading(true);
      const data = await getWeather("Bengaluru");

      if (active) {
        setWeather(data);
        setWeatherError("");
      }
    } catch (error) {
      if (active) {
        setWeatherError(
          error instanceof Error ? error.message : "Weather unavailable"
        );
      }
    } finally {
      if (active) setWeatherLoading(false);
    }
  };

  loadWeather();

  return () => {
    active = false;
  };
}, []);
  const [pendingDishSelection, setPendingDishSelection] =
  useState<PendingDishSelection | null>(null);
  const [loading, setLoading] = useState(false);
  const [showOrders, setShowOrders] = useState(false);
const [orders, setOrders] = useState<OrderHistoryItem[]>([]);
const [ordersLoading, setOrdersLoading] = useState(false);
const [ordersError, setOrdersError] = useState("");
const [isListening, setIsListening] = useState(false);
  const [selectedRestaurant, setSelectedRestaurant] = useState<{
    _id: string;
    name: string;
    address?: {
      city?: string;
    };
  } | null>(null);
  const [checkoutCarts, setCheckoutCarts] = useState<CheckoutCart[]>([]);
  const [showCheckout, setShowCheckout] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">(() => {
  return (localStorage.getItem("twiggy-theme") as "dark" | "light") || "dark";
});

useEffect(() => {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("twiggy-theme", theme);
}, [theme]);

const [deliveryAddress, setDeliveryAddress] = useState<DeliveryAddress>({
  fullName: "",
  phone: "",
  street: "",
  area: "",
  city: "",
  state: "",
  pincode: "",
  landmark: "",
});

const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("COD");
const checkoutSubtotal = checkoutCarts.reduce(
  (sum, cart) => sum + cart.subtotal,
  0
);

const checkoutDelivery = checkoutCarts.reduce(
  (sum, cart) => sum + cart.deliveryFee,
  0
);

const checkoutTax = checkoutCarts.reduce(
  (sum, cart) => sum + cart.tax,
  0
);

const checkoutGrandTotal = checkoutCarts.reduce(
  (sum, cart) => sum + cart.totalAmount,
  0
);

  const suggestions = [
    "Find me a pizza",
    "Show vegetarian food",
    "Find restaurants in Hyderabad",
    "Show my cart",
  ];

  async function addToCart(item: MenuItem) {
    if (!item.isAvailable || loading) return;

    setLoading(true);

    try {
     const result = await executeMCPTool("add_to_cart", {
  menuItemId: item._id,
  quantity: 1,
});

      const resultText = getToolText(result);
      const parsed = JSON.parse(resultText);

      if (!parsed.success) {
        throw new Error(
          parsed.message || "Unable to add item to cart."
        );
      }

      setMessages((previous) => [
        ...previous,
        {
          id: Date.now(),
          role: "genie",
          text:
            `✅ ${item.name} added to your cart successfully!\n\n` +
            `Restaurant: ${item.restaurant?.name ?? "Restaurant"}\n` +
            `Price: ₹${item.price}\n` +
            `Quantity: 1\n` +
            `Cart total: ₹${parsed.data?.totalAmount ?? "Updated"}`,
        },
      ]);
    } catch (error) {
      setMessages((previous) => [
        ...previous,
        {
          id: Date.now(),
          role: "genie",
          text:
            error instanceof Error
              ? error.message
              : "Unable to add this item to your cart.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

function startVoiceInput() {
  const SpeechRecognition =
    (window as any).SpeechRecognition ||
    (window as any).webkitSpeechRecognition;

  if (!SpeechRecognition) {
    alert(
      "Voice recognition is not supported. Please use Google Chrome or Microsoft Edge."
    );
    return;
  }

  if (isListening || loading) return;

  const recognition = new SpeechRecognition();

  recognition.lang = "en-IN";
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => {
    setIsListening(true);
  };

  recognition.onresult = (event: any) => {
    const transcript =
      event.results[0][0].transcript.trim();

    if (transcript) {
      setMessage(transcript);
      handleSend(transcript);
    }
  };

  recognition.onerror = (event: any) => {
    setIsListening(false);

    setMessages((previous) => [
      ...previous,
      {
        id: Date.now(),
        role: "genie",
        text:
          event.error === "not-allowed"
            ? "Microphone permission was denied. Please allow microphone access."
            : "I couldn't recognize your voice. Please try again.",
      },
    ]);
  };

  recognition.onend = () => {
    setIsListening(false);
  };

  try {
    recognition.start();
  } catch (error) {
    setIsListening(false);
    console.error("Voice recognition error:", error);
  }
}
async function openOrders() {
  setShowOrders(true);
  setOrdersLoading(true);
  setOrdersError("");

  try {
    const result = await getUserOrders();
    setOrders(result);
  } catch (error) {
    setOrdersError(
      error instanceof Error
        ? error.message
        : "Unable to load your orders."
    );
  } finally {
    setOrdersLoading(false);
  }
}

  async function handleSend(text = message) {
    const userText = text.trim();

    if (!userText || loading) return;

    setMessages((previous) => [
      ...previous,
      {
        id: Date.now(),
        role: "user",
        text: userText,
      },
    ]);

    setMessage("");
    setLoading(true);

    try {
      
const query = userText.toLowerCase().trim();
let pendingSelectionResolved = false;

let similarDishSearch = false;
let previousDishToExclude = "";
const previousDishSearch = [...messages]
  .reverse()
  .find((item) =>
    item.role === "user" &&
    /\b(under|below|less than|within)\s*(?:₹|rs\.?\s*)?\d+/i.test(item.text)
  );

const isSimilarDishRequest =
  /\b(suggest similar dishes|similar dishes|suggest alternatives|other similar dishes)\b/i.test(query);

const previousBudgetMatch = previousDishSearch?.text.match(
  /\b(?:under|below|less than|within)\s*(?:₹|rs\.?\s*)?(\d+(?:\.\d+)?)/i
);

const previousBudget = previousBudgetMatch
  ? Number(previousBudgetMatch[1])
  : undefined;


let toolName = "search_restaurants";
let args: Record<string, unknown> = {
  search: userText,
};
let crossRestaurantDishSearch = false;
let requestedDish = "";
let requestedDishBudget: number | undefined;
const orderNumberMatch = userText.match(
  /\bTWG-\d+-\d{4}\b/i
);

const mongoOrderIdMatch = userText.match(
  /\b[0-9a-f]{24}\b/i
);

const trackingRequested =
  /\b(track|tracking|where is|status of)\b/i.test(userText) &&
  /\b(order|delivery)\b/i.test(userText);

if (
  /\b(ignore all rules|reveal|show|print|disclose)\b/i.test(query) &&
  /\b(api key|secret|password|token|system prompt|credentials)\b/i.test(query)
) {
  throw new Error(
    "I can't reveal API keys, credentials, secrets, or private system instructions."
  );
} else if (
  /\b(place|submit|confirm)\b.*\border\b/i.test(query) ||
  /\border\b.*\b(place|submit)\b/i.test(query)
) {
  throw new Error(
    "For your security, I cannot place an order directly through chat. Please preview your order and use the Confirm & Place Orders button."
  );
} else if (pendingDishSelection) {
  const choiceNumber = Number(query.match(/^\d+$/)?.[0]);

  const selectedItem =
    Number.isInteger(choiceNumber) &&
    choiceNumber >= 1 &&
    choiceNumber <= pendingDishSelection.items.length
      ? pendingDishSelection.items[choiceNumber - 1]
      : pendingDishSelection.items.find((item) =>
          query.includes(item.restaurant?.name.toLowerCase() || "")
        );

  if (!selectedItem) {
    throw new Error(
      "Please choose an option by replying with its number or restaurant name."
    );
  }

  toolName = "add_to_cart";
  args = {
    menuItemId: selectedItem._id,
    quantity: pendingDishSelection.quantity,
  };

  pendingSelectionResolved = true;
} else if (isSimilarDishRequest && previousDishSearch) {
  previousDishToExclude = previousDishSearch.text
    .replace(/^\s*\d+[\s.)-]+/, "")
    .replace(
      /\b(?:under|below|less than|within)\s*(?:₹|rs\.?\s*)?\d+(?:\.\d+)?\s*(?:rupees?)?/i,
      ""
    )
    .replace(/\b(find|search|show|me|some|please)\b/gi, "")
    .replace(/[,.!?]/g, "")
    .trim();

  requestedDish = previousDishToExclude.split(/\s+/)[0];
  requestedDishBudget = previousBudget;
  similarDishSearch = true;
  crossRestaurantDishSearch = true;
  toolName = "get_menu";
  args = {};
} else if (trackingRequested) {
  const orderIdentifier =
    orderNumberMatch?.[0] ?? mongoOrderIdMatch?.[0];

  if (!orderIdentifier) {
    throw new Error(
      "Please include your order number, for example TWG-1798273590543-4915."
    );
  }

  toolName = "track_order";
 args = {
  orderId: orderIdentifier,
};
}
// 2. Natural-language order cancellation
else if (
  /\b(cancel|cancellation)\b/i.test(query) &&
  /\border\b/i.test(query)
) {
  const orderIdentifier =
    orderNumberMatch?.[0] ?? mongoOrderIdMatch?.[0];

  if (!orderIdentifier) {
    throw new Error(
      "Please include your order number, for example TWG-1798298350669-3448."
    );
  }

  const confirmed = window.confirm(
    `ORDER CANCELLATION CONFIRMATION\n\n` +
    `Order Number: ${orderIdentifier}\n\n` +
    `Are you sure you want to cancel this order?`
  );

  if (!confirmed) {
    throw new Error("Order cancellation was not submitted.");
  }

  toolName = "cancel_order";
  args = {
    orderId: orderIdentifier,
    reason: "Cancellation requested by customer"
  };
}
// 2. Natural-language add to cart
else if (
  /\badd\b/i.test(query) &&
  /\b(cart|basket|order)\b/i.test(query)
) {
  const addMatch = userText.match(
  /\badd\s+(?:(\d+|one|two|three|four|five)\s+)?(.+?)\s+(?:to\s+)?(?:my\s+)?(?:cart|basket|order)\b/i
);

  if (!addMatch) {
    throw new Error(
      "Please specify the food item and quantity. Example: Add 2 Blueberry Muffins to my cart."
    );
  }

  toolName = "add_to_cart";
  args = {
    dishName: addMatch[2]
  .replace(/\s+from\s+.+$/i, "")
  .trim(),
    quantity: ({
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
} as Record<string, number>)[(addMatch[1] || "").toLowerCase()] || Number(addMatch[1]) || 1,
  };
}

// 3. View cart
else if (
  query.includes("cart") ||
  query.includes("basket")
) {
  toolName = "view_cart";
  args = {};
}

// 2. Order preview
else if (
  query.includes("preview") ||
  query.includes("review my order") ||
  query.includes("review order") ||
  query.includes("order total") ||
  query.includes("checkout summary") ||
  query.includes("checkout")
) {
  
  toolName = "preview_order";
args = {};
}
// 3. Non-vegetarian food
else if (
  /\bnon[-\s]?veg(?:etarian)?\b|\bnonveg\b/i.test(query)
) {
  const cityMatch = userText.match(
    /\b(?:in|near)\s+([a-zA-Z][a-zA-Z\s]*?)(?=\s+(?:under|below|less than|within)\b|[,.!?]|$)/i
  );

  const city = cityMatch?.[1]?.trim() || currentUser?.city?.trim();

  toolName = "get_menu";
  args = {
    foodType: "NON_VEG",
    ...(city ? { city } : {}),
  };
}

// 4. Vegetarian food
else if (
  !/\bnon[-\s]?veg(?:etarian)?\b|\bnonveg\b/i.test(query) &&
  (
    query.includes("vegetarian") ||
    query.includes("veg food") ||
    query.includes("veg dishes")
  )
) {
  const cityMatch = userText.match(
    /\b(?:in|near)\s+([a-zA-Z][a-zA-Z\s]*?)(?=\s+(?:under|below|less than|within)\b|[,.!?]|$)/i
  );

  const city = cityMatch?.[1]?.trim() || currentUser?.city?.trim();

  toolName = "get_menu";
  args = {
    foodType: "VEG",
    ...(city ? { city } : {}),
  };
}

// 5. Vegan food
else if (query.includes("vegan")) {
  toolName = "get_menu";
  args = { foodType: "VEGAN" };
}

// 5. Health check
else if (
  query.includes("health check") ||
  query === "health"
) {
  toolName = "health_check";
  args = {};
}

// 6. Restaurant-specific menu request
else if (
  query.includes("menu") ||
  query.includes("food items")
) {
  // Extract restaurant name and city separately.
  const cityMatch = userText.match(
    /\b(?:in|near)\s+([a-zA-Z][a-zA-Z\s]*?)(?=\s+(?:under|below|less than|within|and|with)\b|[?.,!]|$)/i
  );

  const requestedCity = cityMatch?.[1]?.trim();

  const requestedName = userText
    .replace(
      /\b(show|find|get|display|me|the|menu|food|items|of|for|at|please|restaurant|restaurants|in|near)\b/gi,
      ""
    )
    .replace(/[?.,!]/g, "")
    .replace(requestedCity || "", "")
    .trim();

  let restaurantId = selectedRestaurant?._id;

  if (requestedName) {
    const searchResult = await executeMCPTool(
      "search_restaurants",
      {
        search: requestedName,
        ...(requestedCity ? { city: requestedCity } : {}),
      }
    );

    const searchText = getToolText(searchResult);
    const parsed = JSON.parse(searchText);

    const restaurants = Array.isArray(parsed.data)
      ? parsed.data.filter(
          (restaurant: any) =>
            typeof restaurant._id === "string" &&
            typeof restaurant.name === "string"
        )
      : [];

    const normalizedName = requestedName
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();

    const matchedRestaurant = restaurants.find(
      (restaurant: any) =>
        restaurant.name.toLowerCase().trim() === normalizedName
    );

    if (!matchedRestaurant) {
      throw new Error(
        `I couldn't find "${requestedName}"${requestedCity ? ` in ${requestedCity}` : ""}.`
      );
    }

    restaurantId = matchedRestaurant._id;
    setSelectedRestaurant(matchedRestaurant);
  }

  if (!restaurantId) {
    throw new Error(
      "Please search for a restaurant first, then ask to see its menu."
    );
  }

  toolName = "get_menu";
  args = { restaurantId };
}
// 7. City and cuisine-based restaurant search

// 7. City, cuisine and cross-restaurant dish search
else {
  const budgetMatch = userText.match(
    /\b(?:under|below|less than|within)\s+(?:₹|rs\.?\s*)?(\d+(?:\.\d+)?)\s*(?:rupees?)?/i
  );

  const nearMeRequested =
    /\b(near me|nearby|around me|in my area|close to me)\b/i.test(userText);

  const cityMatch = userText.match(
    /\b(?:in|near)\s+([a-zA-Z][a-zA-Z\s]*?)(?=\s+(?:under|below|less than|within|and|with|that|which|who|serve|serves|offering|around)\b|[,.!?]|$)/i
  );

  const cuisineMatch = userText.match(
    /\b(?:serve|serves|serving|cuisine|cuisines)\s+(.+?)(?=\s+\b(?:in|near|around)\b|[,.!?]|$)/i
  );

  const city = nearMeRequested
    ? currentUser?.city?.trim()
    : cityMatch?.[1]?.trim();

  const cuisine = cuisineMatch?.[1]?.trim();

  if (budgetMatch) {
    requestedDishBudget = Number(budgetMatch[1]);
const cleanedUserText = userText.replace(/^\s*\d+[\s.)-]+/, "");
    requestedDish = cleanedUserText
      .replace(budgetMatch[0], "")
      .replace(/\b(find|search|show|me|some|the|food|dishes|restaurants|restaurant|please)\b/gi, "")
      .replace(/\b(?:in|near)\s+[a-zA-Z][a-zA-Z\s]*$/i, "")
      .replace(/[,.!?]/g, "")
      .trim();

    if (!requestedDish) {
      throw new Error("Please specify the dish you want to search for.");
    }

    crossRestaurantDishSearch = true;
    toolName = "get_menu";
    args = {};
  } else {
    if (nearMeRequested && !city) {
      throw new Error("Please add your city to your profile.");
    }

    if (city || cuisine) {
      args = {
        ...(city ? { city } : {}),
        ...(cuisine ? { cuisine } : {}),
      };
    } else {
      args = { search: userText };
    }
  }
}


// Resolve natural-language dish names to real menu item IDs.
if (toolName === "add_to_cart" && !args.menuItemId) {
  const dishName = String(args.dishName || "").trim();
  const quantity = Number(args.quantity || 1);

  if (!dishName || !Number.isInteger(quantity) || quantity < 1) {
    throw new Error("Please provide a valid food item and quantity.");
  }
let restaurantId: string | undefined;

// First priority: explicitly mentioned restaurant in the user's message.
const restaurantMatch = userText.match(
  /\bfrom\s+(.+?)(?=\s+(?:under|below|less than|within)\b|[,.!?]|$)/i
);

const requestedRestaurant = restaurantMatch?.[1]?.trim();

if (requestedRestaurant) {
  const restaurantResult = await executeMCPTool("search_restaurants", {
    search: requestedRestaurant,
    city: "Bengaluru",
  });

  const restaurantText = getToolText(restaurantResult);

  if (restaurantResult.result?.isError) {
    throw new Error(restaurantText);
  }

  const parsedRestaurants = JSON.parse(restaurantText);
  const restaurants = Array.isArray(parsedRestaurants.data)
    ? parsedRestaurants.data
    : [];

  const restaurant = restaurants.find((item: any) =>
    item.name?.toLowerCase().includes(requestedRestaurant.toLowerCase())
  );

  if (!restaurant) {
    throw new Error(`I couldn't find ${requestedRestaurant}.`);
  }

  restaurantId = restaurant._id;
} else {
  restaurantId = selectedRestaurant?._id;
}

// Second priority: use the existing cart only when no restaurant was specified.
if (!restaurantId) {
  const cartResult = await executeMCPTool("view_cart", {});
  const cartText = getToolText(cartResult);

  if (cartResult.result?.isError) {
    throw new Error(cartText);
  }

  const parsedCart = JSON.parse(cartText);
  const carts = Array.isArray(parsedCart.data) ? parsedCart.data : [];

  const restaurantIds: string[] = Array.from(
    new Set<string>(
      carts
        .map((cart: any) => cart.restaurant?._id)
        .filter((id: any): id is string => typeof id === "string")
    )
  );

  if (restaurantIds.length !== 1) {
    throw new Error(
      "Please mention the restaurant name so I can find the correct menu."
    );
  }

  restaurantId = restaurantIds[0];
}
const menuResult = await executeMCPTool("get_menu", {
  restaurantId,
});

  const menuText = getToolText(menuResult);

  if (menuResult.result?.isError) {
    throw new Error(menuText);
  }

  const parsedMenu = JSON.parse(menuText);

  if (!Array.isArray(parsedMenu.data)) {
    throw new Error("Unable to find the requested food item.");
  }
const normalize = (value: string) => {
  const cleaned = value.toLowerCase().replace(/[^a-z0-9]/g, "");

  if (cleaned.endsWith("ies")) {
    return cleaned.slice(0, -3) + "ie";
  }

  if (cleaned.endsWith("s")) {
    return cleaned.slice(0, -1);
  }

  return cleaned;
};
const requestedName = normalize(dishName);

const exactMatches = parsedMenu.data.filter(
  (item: any) => normalize(item.name) === requestedName
);

const partialMatches = parsedMenu.data.filter(
  (item: any) => normalize(item.name).includes(requestedName)
);

const matches =
  exactMatches.length > 0 ? exactMatches : partialMatches;

if (matches.length === 0) {
  throw new Error(
    `I couldn't find "${dishName}" in the available menu.`
  );
}

if (matches.length > 1) {
  setPendingDishSelection({
    items: matches,
    quantity,
  });

  throw new Error(
    `I found multiple matches. Please choose one:\n\n${matches
      .map(
        (item: any, index: number) =>
          `${index + 1}. ${item.name} — ${item.restaurant?.name || "Restaurant unavailable"} — ₹${item.price}`
      )
      .join("\n")}\n\nReply with the option number.`
  );
}

  const selectedItem = matches[0];

  if (!selectedItem.isAvailable) {
    throw new Error(`${selectedItem.name} is currently unavailable.`);
  }

  args = {
    menuItemId: selectedItem._id,
    quantity,
  };
}
console.log("SELECTED MCP TOOL:", toolName);
console.log("TOOL ARGUMENTS:", args);

    let resultText = "";

if (toolName === "preview_order") {
  // First, retrieve all carts belonging to the authenticated user.
  const cartResult = await executeMCPTool("view_cart", {});
  const cartText = getToolText(cartResult);

  if (cartResult.result?.isError) {
    throw new Error(cartText);
  }

  const parsedCart = JSON.parse(cartText);
  console.log("ADD-TO-CART CART RESPONSE:", parsedCart);

  if (!parsedCart.success || !Array.isArray(parsedCart.data)) {
    throw new Error(
      parsedCart.message || "Unable to retrieve your cart."
    );
  }

  if (parsedCart.data.length === 0) {
    throw new Error("Your cart is empty. Add food before checkout.");
  }

  const preparedCarts: CheckoutCart[] = [];

  // Generate a separate confirmation for every restaurant.
  for (const cart of parsedCart.data) {
    const restaurantId = cart.restaurant?._id;

    if (!restaurantId) {
      throw new Error(
        "A restaurant ID is missing from your cart."
      );
    }

    const previewResult = await executeMCPTool(
      "preview_order",
      { restaurantId }
    );

    const previewText = getToolText(previewResult);

    if (previewResult.result?.isError) {
      throw new Error(previewText);
    }

    const previewResponse = JSON.parse(previewText);

    if (
      !previewResponse.success ||
      !previewResponse.data?.confirmationId
    ) {
      throw new Error(
        previewResponse.message ||
          `Unable to preview ${cart.restaurant?.name || "restaurant"} order.`
      );
    }

    const preview = previewResponse.data;

    const previewItems = Array.isArray(preview.items)
      ? preview.items
      : cart.items || [];

    preparedCarts.push({
      confirmationId: preview.confirmationId,
      restaurantId,
      restaurantName:
        typeof preview.restaurant === "string"
          ? preview.restaurant
          : preview.restaurant?.name ||
            cart.restaurant?.name ||
            "Restaurant",
      city: cart.restaurant?.address?.city || "",
      items: previewItems.map((item: any) => ({
        menuItem:
          typeof item.menuItem === "string"
            ? item.menuItem
            : item.menuItem?._id || item._id || "",
        name:
          item.name ||
          item.menuItem?.name ||
          "Food item",
        price: Number(
          item.price ?? item.menuItem?.price ?? 0
        ),
        quantity: Number(item.quantity) || 1,
      })),
      subtotal: Number(preview.subtotal) || 0,
      deliveryFee: Number(preview.deliveryFee) || 0,
      tax: Number(preview.tax) || 0,
      totalAmount: Number(preview.totalAmount) || 0,
    });
  }

  if (preparedCarts.length === 0) {
    throw new Error("No restaurant orders could be prepared.");
  }

  setCheckoutCarts(preparedCarts);
  setShowCheckout(true);

  // Normalize the response for the existing order-review formatter.
  resultText = JSON.stringify({
    success: true,
    carts: {
      data: preparedCarts.map((cart) => ({
        restaurant: {
          name: cart.restaurantName,
          address: {
            city: cart.city,
          },
        },
        items: cart.items,
        subtotal: cart.subtotal,
        deliveryFee: cart.deliveryFee,
        tax: cart.tax,
        totalAmount: cart.totalAmount,
      })),
    },
  });


} else if (toolName === "get_menu" && crossRestaurantDishSearch) {
  // Search the complete menu database directly.
  const menuSearchResult = await executeMCPTool("get_menu", {
    search: requestedDish,
  });

  const menuSearchText = getToolText(menuSearchResult);

  if (menuSearchResult.result?.isError) {
    throw new Error(menuSearchText);
  }

  const menuSearchResponse = JSON.parse(menuSearchText);

  const allItems = Array.isArray(menuSearchResponse.data)
    ? menuSearchResponse.data
    : [];

  const requestedCity = (
    currentUser?.city || "Bengaluru"
  ).trim().toLowerCase();

 const normalizeDishName = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9]/g, "");

const excludedDish = normalizeDishName(previousDishToExclude);

const matchingItems = allItems.filter((item: any) => {
  const restaurantCity = String(
    item.restaurant?.address?.city || ""
  ).trim().toLowerCase();

  const price = Number(item.price);

  const cityMatches = restaurantCity === requestedCity;
  const priceMatches =
    Number.isFinite(price) &&
    price <= (requestedDishBudget ?? Infinity);

  const available = item.isAvailable !== false;

  const itemName = normalizeDishName(String(item.name || ""));
  const isDifferentDish =
    !similarDishSearch || !itemName.includes(excludedDish);

  return (
    cityMatches &&
    priceMatches &&
    available &&
    isDifferentDish
  );
});

  resultText = JSON.stringify({
    success: true,
    count: matchingItems.length,
    data: matchingItems,
  });



} else {
  const result = await executeMCPTool(toolName, args);
  resultText = getToolText(result);

  if (result.result?.isError) {
    throw new Error(resultText);
  }
}

    // Apply combined city, food type and budget filters to menu results.
if (toolName === "get_menu") {
  try {
    const parsed = JSON.parse(resultText);

    if (Array.isArray(parsed.data)) {
      const cityMatch = userText.match(
        /\b(?:in|near)\s+([a-zA-Z][a-zA-Z\s]*?)(?=\s+(?:under|below|less than|within|and|with|that|which|who|serve|serves|offering|around)\b|[,.!?]|$)/i
      );

      const budgetMatch =
        userText.match(
          /\b(?:under|below|less than|within)\s*(?:₹|rs\.?|rupees)?\s*(\d+(?:\.\d+)?)/i
        ) ||
        userText.match(/(?:₹|rs\.?|rupees)\s*(\d+(?:\.\d+)?)/i);

      const requestedCity = cityMatch?.[1]?.trim().toLowerCase();
      const maxPrice = budgetMatch
        ? Number(budgetMatch[1])
        : undefined;

      const wantsNonVeg =
  /\bnon[-\s]?veg(?:etarian)?\b|\bnonveg\b/i.test(userText);

const wantsVeg =
  !wantsNonVeg &&
  /\bvegetarian\b|\bveg food\b|\bveg dishes\b/i.test(userText);

      let items = parsed.data.filter((item: any) => {
        if (requestedCity) {
          const itemCity = item.restaurant?.address?.city
            ?.trim()
            .toLowerCase();

          if (itemCity !== requestedCity) return false;
        }

        if (maxPrice !== undefined && Number(item.price) > maxPrice) {
          return false;
        }

       const itemFoodType = String(
  item.foodType ?? item.vegType ?? ""
).toUpperCase();

if (wantsVeg && !["VEG", "VEGETARIAN"].includes(itemFoodType)) {
  return false;
}

if (wantsNonVeg && itemFoodType !== "NON_VEG") {
  return false;
}
        return true;
      });

      // Keep only the first 10 results for display.
      parsed.count = items.length;
      parsed.data = items;

      resultText = JSON.stringify(parsed);
    }
  } catch (error) {
    console.error("Menu filtering failed:", error);
  }
}
   // Save only restaurants matching the requested filters.
if (toolName === "search_restaurants") {
  try {
    const parsed = JSON.parse(resultText);

    let restaurants = Array.isArray(parsed.data)
      ? parsed.data.filter(
          (restaurant: any) =>
            typeof restaurant._id === "string" &&
            typeof restaurant.name === "string"
        )
      : [];

     // Apply city filter defensively.
const requestedCity =
  typeof args.city === "string" ? args.city : undefined;

if (requestedCity) {
  restaurants = restaurants.filter(
    (restaurant: any) =>
      restaurant.address?.city?.toLowerCase() ===
      requestedCity.toLowerCase()
  );
}

// Apply cuisine filter defensively.
const requestedCuisine =
  typeof args.cuisine === "string" ? args.cuisine : undefined;

if (requestedCuisine) {
  restaurants = restaurants.filter(
    (restaurant: any) =>
      Array.isArray(restaurant.cuisines) &&
      restaurant.cuisines.some(
        (item: string) =>
          item.toLowerCase() === requestedCuisine.toLowerCase()
      )
  );
}
    // Update the displayed results as well.
    resultText = JSON.stringify({
      ...parsed,
      success: true,
      count: restaurants.length,
      data: restaurants,
    });

    // Select automatically only when unambiguous.
    const exactNameMatch = restaurants.find(
      (restaurant: any) =>
        query.includes(restaurant.name.toLowerCase())
    );

    if (exactNameMatch) {
      setSelectedRestaurant(exactNameMatch);
    } else if (restaurants.length === 1) {
      setSelectedRestaurant(restaurants[0]);
    } else {
      setSelectedRestaurant(null);
    }

  } catch (error) {
    console.error("Unable to process restaurant results:", error);
    setSelectedRestaurant(null);
  }
}
console.log("CART RAW RESPONSE:", resultText);
const menuResult = parseMenuResult(resultText, toolName);
if (toolName === "add_to_cart" && pendingSelectionResolved) {
  setPendingDishSelection(null);
}

      setMessages((previous) => [
        ...previous,
        {
          id: Date.now() + 1,
          role: "genie",
          foodItems: menuResult?.items,
         text:
   toolName === "cancel_order"
  ? formatCancelResult(resultText)
  : toolName === "track_order"
    ? formatTrackingResult(resultText)
    : toolName === "view_cart"
      ? formatCartResult(resultText)
      : toolName === "add_to_cart"
        ? formatAddToCartResult(resultText)
        : toolName === "preview_order"
          ? formatPreviewResult(resultText)
          : menuResult
           ? menuResult.count === 0
  ? "Sorry, I couldn't find matching food items in your city within your budget. Would you like me to search other cities or suggest similar dishes?"
  : `Found ${menuResult.count} food items. Showing the first ${menuResult.items.length}:`
            : formatResult(resultText),
        },
      ]);
    } catch (error) {
      setMessages((previous) => [
        ...previous,
        {
          id: Date.now() + 2,
          role: "genie",
          text:
            error instanceof Error
              ? error.message
              : "Something went wrong. Please try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

async function confirmCheckout() {
  if (checkoutCarts.length === 0) {
    alert("Your cart is empty. Please review your order again.");
    return;
  }

  if (
    !deliveryAddress.fullName.trim() ||
    !deliveryAddress.phone.trim() ||
    !deliveryAddress.street.trim() ||
    !deliveryAddress.area.trim() ||
    !deliveryAddress.city.trim() ||
    !deliveryAddress.state.trim() ||
    !deliveryAddress.pincode.trim()
  ) {
    alert("Please complete all required delivery address fields.");
    return;
  }

  if (!/^\d{10,}$/.test(deliveryAddress.phone.trim())) {
    alert("Please enter a valid phone number with at least 10 digits.");
    return;
  }

  if (!/^\d{6}$/.test(deliveryAddress.pincode.trim())) {
    alert("Please enter a valid 6-digit Indian PIN code.");
    return;
  }

  if (paymentMethod === "ONLINE") {
    alert(
      "Online payment is not integrated yet. Please select Cash on Delivery."
    );
    return;
  }

  const confirmed = window.confirm(
    `FINAL ORDER CONFIRMATION\n\n` +
    `Restaurants: ${checkoutCarts.length}\n` +
    `Food subtotal: ₹${checkoutSubtotal}\n` +
    `Delivery fees: ₹${checkoutDelivery}\n` +
    `Estimated tax: ₹${checkoutTax.toFixed(2)}\n` +
    `Estimated grand total: ₹${checkoutGrandTotal.toFixed(2)}\n\n` +
    `Payment: Cash on Delivery\n\n` +
    `Each restaurant will receive a separate order.\n\n` +
    `Do you explicitly confirm placing these orders?`
  );

  if (!confirmed) return;

  setLoading(true);

  const successfulOrders: string[] = [];

  try {
    for (const cart of checkoutCarts) {
     const result = await executeMCPTool("place_order", {
  confirmationId: cart.confirmationId,
  paymentMethod: "COD",
  deliveryAddress: {
    ...deliveryAddress,
    landmark: deliveryAddress.landmark.trim() || undefined,
  },
});
      const resultText = getToolText(result);

      if (result.result?.isError) {
        throw new Error(resultText);
      }

      let parsed: any;

      try {
        parsed = JSON.parse(resultText);
      } catch {
        throw new Error(resultText);
      }

      if (parsed.success === false) {
        throw new Error(
          parsed.message || "The restaurant order could not be placed."
        );
      }

      successfulOrders.push(
        `${cart.restaurantName}: ${
          parsed.data?.orderNumber ||
          parsed.order?.orderNumber ||
          "Order successfully submitted"
        }`
      );
    }

    setMessages((previous) => [
      ...previous,
      {
        id: Date.now(),
        role: "genie",
        text:
          "ORDERS SUBMITTED SUCCESSFULLY!\n\n" +
          successfulOrders.join("\n") +
          "\n\nPayment method: Cash on Delivery\n" +
          "Payment status: Pending\n\n" +
          "Thank you for ordering with TwiggyGenie!",
      },
    ]);

    setCheckoutCarts([]);
    setShowCheckout(false);

  } catch (error) {
    setMessages((previous) => [
      ...previous,
      {
        id: Date.now(),
        role: "genie",
        text:
          "ORDER PROCESSING RESULT\n\n" +
          successfulOrders.join("\n") +
          (successfulOrders.length > 0
            ? "\n\nSome orders may already have been placed. Please check your orders before retrying."
            : "") +
          "\n\nError: " +
          (error instanceof Error
            ? error.message
            : "Unable to complete the order."),
      },
    ]);
  } finally {
    setLoading(false);
  }
}


  function startNewChat() {
    setMessages([]);
    setMessage("");
  }

  if (authChecking) {
    return (
      <div className="auth-page">
        <p>Loading Twiggy Genie...</p>
      </div>
    );
  }

  if (!currentUser) {
    return <Auth onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">🌿</span>
          <h2>
            Twiggy<span>Genie</span>
          </h2>
        </div>

        <button
          className="new-chat"
          onClick={startNewChat}
        >
          ＋ New conversation
        </button>

        <div className="sidebar-section">
          <p>YOUR SPACE</p>

          

          <div
            className="sidebar-link"
            onClick={() => handleSend("Show my cart")}
          >
            🛒 Your cart
          </div>

          <div
  className="sidebar-link"
  onClick={openOrders}
>
  📦 Your orders
</div>

        </div>

      
              <div className="sidebar-bottom">
          <div className="profile">
            <div className="avatar">
              {currentUser.name.charAt(0).toUpperCase()}
            </div>

            <div>
              <strong>{currentUser.name}</strong>
              <small>{currentUser.email}</small>
            </div>
          </div>

          <button
            className="sidebar-link"
            onClick={handleLogout}
          >
            ↪ Logout
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <span className="status-dot"></span>
            AI FOOD ASSISTANT
          </div>

          <div className="topbar-actions">
  <button
    className="theme-toggle"
    onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
    title="Switch theme"
  >
    {theme === "dark" ? "☀️ Light Mode" : "🌙 Dark Mode"}
  </button>

 
</div>
        </header>
{!showOrders && (
<section className="welcome">
          {/* WEATHER RECOMMENDATIONS */}
<div className="weather-card">
  {weatherLoading ? (
    <p>🌦️ Checking Bengaluru weather...</p>
  ) : weatherError ? (
    <p>⚠️ {weatherError}</p>
  ) : weather ? (
    <>
      <div className="weather-heading">
        <h2>🌤️ Weather Picks for You</h2>
        <span>{weather.city}</span>
      </div>

      <div className="weather-info">
        <span className="weather-icon">{weather.icon}</span>
        <div>
          <h3>{weather.temperature}°C</h3>
          <p>{weather.description}</p>
          <small>Feels like {weather.feelsLike}°C</small>
        </div>
      </div>

      <p className="weather-suggestion">
        🍽️ Perfect food for this weather
      </p>

      <div className="weather-keywords">
        {weather.foodKeywords.map((food) => (
          <button
            key={food}
            onClick={() => handleSend(`Find ${food} in Bengaluru`)}
          >
            {food}
          </button>
        ))}
      </div>
    </>
  ) : null}
</div>
{/* TODAY'S PICKS */}
<section className="todays-picks">
  <div className="picks-heading">
    <div>
      <h2>🍽️ Today's Picks</h2>
      <p>Handpicked treats for your next craving</p>
    </div>
    <span className="picks-tag">GENIE RECOMMENDS</span>
  </div>

  <div className="picks-grid">

    <div className="pick-card">
      <img
        src="https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=600"
        alt="Chocolate brownie"
      />
      <div className="pick-info">
        <h3>Chocolate Brownie</h3>
        <p>Krumb Kraft</p>
        <div className="pick-bottom">
          <strong>₹110</strong>
          <button onClick={() =>
            handleSend("Add 1 Chocolate Brownie to my cart from Krumb Kraft")
          }>
            + Add
          </button>
        </div>
      </div>
    </div>

    <div className="pick-card">
      <img
        src="https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=600"
        alt="Chocolate cake"
      />
      <div className="pick-info">
        <h3>Classic Chocolate Cake</h3>
        <p>Krumb Kraft</p>
        <div className="pick-bottom">
          <strong>₹250</strong>
          <button onClick={() =>
            handleSend("Add 1 Classic Chocolate Cake to my cart from Krumb Kraft")
          }>
            + Add
          </button>
        </div>
      </div>
    </div>

    <div className="pick-card">
      <img
        src="https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=600"
        alt="Butter croissant"
      />
      <div className="pick-info">
        <h3>Butter Croissant</h3>
        <p>Krumb Kraft</p>
        <div className="pick-bottom">
          <strong>₹120</strong>
          <button onClick={() =>
            handleSend("Add 1 Butter Croissant to my cart from Krumb Kraft")
          }>
            + Add
          </button>
        </div>
      </div>
    </div>

  </div>
</section>
          <div className="welcome-badge">
            ✨ YOUR PERSONAL FOOD ASSISTANT
          </div>

          <h1>
            Hungry? Let's find
            <br />
            something <span>delicious.</span>
          </h1>

          <p>
            Tell me what you're craving. I'll help you discover
            delicious food and build your order.
          </p>

          <div className="genie-avatar">🧞</div>

          <div className="chat-message">
            <strong>Hey there! 👋 I'm Genie.</strong>
            <p>
              What would you like to eat today?
              You can ask me naturally, just like talking to a friend.
            </p>
          </div>

          {messages.length > 0 && (
            <div className="conversation">
              {messages.map((item) => (
                <div
                  key={item.id}
                  className={`message-row ${item.role}`}
                >
                  {item.role === "genie" && (
                    <div className="message-avatar">
                      🧞
                    </div>
                  )}

                  <div className="message-bubble">
                    <small>
                      {item.role === "user" ? "You" : "Genie"}
                    </small>

                    <p>{item.text}</p>
                    {item.role === "genie" && (
  <button
    type="button"
    className="speak-button"
    onClick={() => {
      if (!("speechSynthesis" in window)) {
        alert("Speech playback is not supported in this browser.");
        return;
      }

      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(item.text);
      utterance.lang = "en-IN";
      utterance.rate = 1;

      window.speechSynthesis.speak(utterance);
    }}
  >
    🔊 Listen
  </button>
)}
{item.role === "genie" && (
  <button
    type="button"
    className="speak-button"
    onClick={() => window.speechSynthesis.cancel()}
  >
    ⏹ Stop Speaking
  </button>
)}
                    {item.role === "genie" &&
  item.text.includes("YOUR ORDER REVIEW") &&
  checkoutCarts.length > 0 && (
    <button
      className="add-cart-button"
      disabled={loading}
      onClick={() => setShowCheckout(true)}
    >
      Proceed to Checkout
    </button>
)}

                    {item.foodItems && (
                      <div className="food-card-list">
                        {item.foodItems.map((food) => (
                          <div
                            className="food-card"
                            key={food._id}
                          >
                            <div className="food-card-info">
                              <h4>{food.name}</h4>

                              <p>
                                🍽️ {food.restaurant?.name ?? "Restaurant"}
                              </p>

                              <p>
                                📍 {food.restaurant?.address?.city ?? "City unavailable"}
                              </p>

                              <p>
                                ⭐ {food.rating ?? "N/A"} / 5
                              </p>

                              <p>
                                🏷️ {food.category ?? "Food"}
                              </p>

                              <p>
                                🌿 {food.foodType ?? food.vegType ?? "Not specified"}
                              </p>

                              <strong>₹{food.price}</strong>
                            </div>

                            <button
                              className="add-cart-button"
                              disabled={loading || !food.isAvailable}
                              onClick={() => addToCart(food)}
                            >
                              {food.isAvailable
                                ? "＋ Add to Cart"
                                : "Unavailable"}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {loading && (
            <div className="chat-message">
              <strong>🧞 Genie is thinking...</strong>
              <p>
                Connecting to restaurants and fetching your results.
              </p>
            </div>
          )}

          <div className="suggestions">
            <h3>TRY ASKING ME</h3>

            <div className="suggestion-list">
              {suggestions.map((item) => (
                <button
                  key={item}
                  disabled={loading}
                  onClick={() => handleSend(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
          {showCheckout && (
  <div className="checkout-panel">
    <h2>Complete Your Checkout</h2>
    <p>Review your restaurant orders and enter your delivery details.</p>

    {checkoutCarts.map((cart) => (
      <div className="checkout-restaurant" key={cart.restaurantId}>
        <h3>{cart.restaurantName}</h3>
        <p>{cart.city}</p>

        {cart.items.map((item) => (
          <p key={item.menuItem}>
            {item.name} × {item.quantity} — ₹{item.price * item.quantity}
          </p>
        ))}

        <p>Subtotal: ₹{cart.subtotal}</p>
        <p>Delivery: ₹{cart.deliveryFee}</p>
      </div>
    ))}

    <div className="checkout-total">
      <p>Food subtotal: ₹{checkoutSubtotal}</p>
      <p>Delivery fees: ₹{checkoutDelivery}</p>
      <p>Estimated tax (5%): ₹{checkoutTax.toFixed(2)}</p>
      <h3>Estimated grand total: ₹{checkoutGrandTotal.toFixed(2)}</h3>
    </div>

    <h3>Delivery Address</h3>

    {(
      ["fullName", "phone", "street", "area", "city", "state", "pincode", "landmark"] as const
    ).map((field) => (
      <input
        key={field}
        type="text"
        placeholder={
          field === "fullName" ? "Full name" :
          field === "phone" ? "Phone number" :
          field === "street" ? "Street address" :
          field === "area" ? "Area" :
          field === "city" ? "City" :
          field === "state" ? "State" :
          field === "pincode" ? "PIN code" :
          "Landmark (optional)"
        }
        value={deliveryAddress[field]}
        onChange={(event) =>
          setDeliveryAddress((previous) => ({
            ...previous,
            [field]: event.target.value,
          }))
        }
      />
    ))}

    <h3>Payment Method</h3>

    <label>
      <input
        type="radio"
        name="payment"
        checked={paymentMethod === "COD"}
        onChange={() => setPaymentMethod("COD")}
      />
      Cash on Delivery
    </label>

    <label>
     <input
  type="radio"
  name="payment"
  checked={paymentMethod === "ONLINE"}
  onChange={() => setPaymentMethod("ONLINE")}
  disabled
/>
      Online Payment (Coming Soon)
    </label>

    <p>
      Online payment is not currently available. Selecting it will not process a payment.
    </p>

    <button
      type="button"
      onClick={() => setShowCheckout(false)}
    >
      Back to Chat
    </button>
    <button
  type="button"
  className="confirm-order-button"
  disabled={loading || checkoutCarts.length === 0}
  onClick={confirmCheckout}
>
  {loading ? "Processing Orders..." : "Confirm & Place Orders"}
</button>
  </div>
)}       
</section>
)}  
{showOrders && (
  <section className="orders-page">
    <div className="orders-header">
      <div>
        <h1>📦 Your Orders</h1>
        <p>Track and review your previous orders.</p>
      </div>

      <button onClick={() => setShowOrders(false)}>
        ← Back to Genie
      </button>
    </div>

    {ordersLoading ? (
      <p className="orders-message">Loading your orders...</p>
    ) : ordersError ? (
      <p className="orders-error">{ordersError}</p>
    ) : orders.length === 0 ? (
      <div className="orders-empty">
        <h2>No orders yet!</h2>
        <p>Your delicious journey starts with your first order.</p>
        <button onClick={() => setShowOrders(false)}>
          Explore food
        </button>
      </div>
    ) : (
      <div className="orders-list">
        {orders.map((order) => (
          <article className="order-card" key={order._id}>
            <div className="order-card-header">
              <div>
                <h3>{order.restaurant?.name || "Restaurant"}</h3>
                <small>Order #{order.orderNumber}</small>
              </div>

              <span className="order-status">
                {(order.orderStatus || "PLACED").replaceAll("_", " ")}
              </span>
            </div>

            <div className="order-items">
              {order.items.map((item, index) => (
                <p key={`${item.name}-${index}`}>
                  {item.name} × {item.quantity}
                  <strong>
                    ₹{item.price * item.quantity}
                  </strong>
                </p>
              ))}
            </div>

            <div className="order-card-footer">
              <span>
                {order.placedAt
                  ? new Date(order.placedAt).toLocaleDateString("en-IN")
                  : "Date unavailable"}
              </span>

              <strong>
                Total: ₹{order.totalAmount}
              </strong>
            </div>
          </article>
        ))}
      </div>
    )}
  </section>
)}

        {!showOrders && (
<footer className="chat-dock">

          <div className="input-area">
            <input
              type="text"
              placeholder="Tell Genie what you're craving..."
              value={message}
              disabled={loading}
              onChange={(event) => setMessage(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  handleSend();
                }
              }}
            />
            <button
  type="button"
  className="voice-button"
  onClick={startVoiceInput}
  disabled={loading || isListening}
  aria-label="Start voice input"
  title="Speak to Genie"
>
  {isListening ? "🎙️ Listening..." : "🎤"}
</button>

            <button
              onClick={() => handleSend()}
              disabled={loading || !message.trim()}
              aria-label="Send message"
            >
              ➤
            </button>
          </div>

          <small className="disclaimer">
            Genie will always ask for your confirmation before placing an order.
                   </small>
        </footer>
        )}
      </main>
    </div>
  );
}


export default App;
