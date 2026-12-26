
export interface WeatherData {
  city: string;
  temperature: number;
  feelsLike: number;
  condition: string;
  description: string;
  icon: string;
  foodKeywords: string[];
}

export async function getWeather(city: string): Promise<WeatherData> {
  // Find the city's coordinates
  const geoResponse = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`
  );

  if (!geoResponse.ok) {
    throw new Error("Unable to find the city.");
  }

  const geoData = await geoResponse.json();
  const place = geoData.results?.[0];

  if (!place) {
    throw new Error("City not found. Please enter a valid city.");
  }

  // Fetch current weather
  const weatherResponse = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,apparent_temperature,precipitation,weather_code&timezone=auto`
  );

  if (!weatherResponse.ok) {
    throw new Error("Unable to fetch current weather.");
  }

  const weatherData = await weatherResponse.json();
  const current = weatherData.current;

  const temperature = current.temperature_2m;
  const feelsLike = current.apparent_temperature;
  const rain = current.precipitation;
  const code = current.weather_code;

  let condition = "pleasant";
  let description = "Pleasant weather";
  let icon = "🌤️";
  let foodKeywords = ["sandwich", "dosa", "snack"];

  if (
    rain > 0 ||
    (code >= 51 && code <= 67) ||
    (code >= 80 && code <= 82) ||
    code >= 95
  ) {
    condition = "rainy";
    description = "Rainy weather";
    icon = "🌧️";
    foodKeywords = ["soup", "biryani", "dosa", "tea"];
  } else if (temperature >= 30) {
    condition = "hot";
    description = "Hot and sunny weather";
    icon = "☀️";
    foodKeywords = ["juice", "lemonade", "salad", "ice cream"];
  } else if (temperature <= 18) {
    condition = "cold";
    description = "Cool weather";
    icon = "🥶";
    foodKeywords = ["hot chocolate", "coffee", "soup", "pasta"];
  } else if (
    code === 1 ||
    code === 2 ||
    code === 3 ||
    code === 45 ||
    code === 48
  ) {
    condition = "cloudy";
    description = "Cloudy weather";
    icon = "☁️";
    foodKeywords = ["noodles", "sandwich", "pizza", "coffee"];
  }

  return {
    city: place.name,
    temperature,
    feelsLike,
    condition,
    description,
    icon,
    foodKeywords,
  };
}
