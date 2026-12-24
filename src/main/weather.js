// Weather from Open-Meteo (free, no key). The only thing sent is the city name the user typed.
const FRESH = 30 * 60 * 1000;

function kind(code) {
  if (code === 0) return "clear";
  if (code <= 2) return "partly";
  if (code === 3) return "cloudy";
  if (code <= 48) return "fog";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95) return "storm";
  return "rain";
}
function shape(place, data) {
  const c = data.current, d = data.daily;
  return {
    city: place.name, temp: c.temperature_2m, feels: c.apparent_temperature, humidity: c.relative_humidity_2m,
    wind: c.wind_speed_10m, kind: kind(c.weather_code), night: c.is_day === 0,
    days: d.time.map((date, i) => ({ date, kind: kind(d.weather_code[i]), max: d.temperature_2m_max[i], min: d.temperature_2m_min[i] })),
  };
}
class Weather {
  cache = new Map();
  constructor(fetch) { this.fetch = fetch; }
  async json(url) {
    const res = await this.fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }
  get(city, language = "en") {
    const name = String(city).trim().slice(0, 80).toLowerCase(), key = `${language}:${name}`;
    if (!name) return Promise.resolve(null);
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < (hit.failed ? 60000 : FRESH)) return hit.value;
    const entry = { at: Date.now(), failed: false };
    entry.value = this.load(name, language).catch(() => { entry.failed = true; return { error: "Could not load the weather" }; });
    if (this.cache.size > 20) this.cache.clear();
    this.cache.set(key, entry);
    return entry.value;
  }
  async load(city, language) {
    const geo = await this.json(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=${language}&name=${encodeURIComponent(city)}`);
    const place = geo.results && geo.results[0];
    if (!place) return { error: "Could not find “{0}”", city };
    return shape(place, await this.json(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
      "&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day" +
      "&daily=weather_code,temperature_2m_max,temperature_2m_min&forecast_days=5&timezone=auto"));
  }
}
module.exports = { Weather, kind, shape };
