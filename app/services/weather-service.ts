export type WeatherHour = {
    time: string;
    temperature: number | null;
    humidity: number | null;
    precipitationProbability: number | null;
    weatherCode: number | null;
    pressure: number | null;
    windSpeed: number | null;
    windDirection: number | null;
    kp: number | null;
};

export type WeatherSnapshot = {
    timezone: string;
    fetchedAt: string;
    current: {
        time: string;
        temperature: number | null;
        feelsLike: number | null;
        humidity: number | null;
        weatherCode: number | null;
        pressure: number | null;
        windSpeed: number | null;
        windDirection: number | null;
        kp: number | null;
    };
    hours: WeatherHour[];
    kpAvailable: boolean;
};

type OpenMeteoResponse = {
    timezone: string;
    current: Record<string, string | number | null>;
    hourly: Record<string, Array<string | number | null>>;
};

type KpRecord = { time: string; kp: number; status: "observed" | "estimated" | "predicted" };

const CACHE_TTL_MS = 20 * 60 * 1000;
const cache = new Map<string, { expiresAt: number; promise: Promise<WeatherSnapshot> }>();

const OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast";
const NOAA_CURRENT_URL = "https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json";
const NOAA_FORECAST_URL = "https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json";

function numberAt(source: Record<string, unknown>, key: string): number | null {
    const value = source[key];
    if (value === null || value === undefined || value === "") return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
}

function arrayNumber(source: Record<string, Array<string | number | null>>, key: string, index: number): number | null {
    const value = source[key]?.[index];
    if (value === null || value === undefined || value === "") return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
}

function parseKpPayload(payload: unknown, fallbackStatus: KpRecord["status"]): KpRecord[] {
    if (!Array.isArray(payload) || payload.length === 0) return [];

    let rows: Array<Record<string, unknown>>;
    if (Array.isArray(payload[0])) {
        const [headers, ...values] = payload as unknown[][];
        const keys = headers.map((header) => String(header));
        rows = values.map((row) => Object.fromEntries(keys.map((key, index) => [key, row[index]])));
    } else {
        rows = payload as Array<Record<string, unknown>>;
    }

    return rows.flatMap((row) => {
        const rawTime = String(row.time_tag ?? row.time ?? row.datetime ?? "");
        // NOAA публикует time_tag в UTC без суффикса зоны; явно добавляем Z.
        const time = rawTime && !/(Z|[+-]\d{2}:?\d{2})$/i.test(rawTime) ? `${rawTime}Z` : rawTime;
        const kp = numberAt(row, "kp") ?? numberAt(row, "estimated_kp") ?? numberAt(row, "Kp");
        if (!time || kp === null) return [];

        const observedValue = String(row.observed ?? row.status ?? row.type ?? "").toLowerCase();
        const status: KpRecord["status"] = observedValue.includes("predict")
            ? "predicted"
            : observedValue.includes("estimate")
                ? "estimated"
                : observedValue === "true" || observedValue === "observed"
                    ? "observed"
                    : fallbackStatus;
        return [{ time, kp, status }];
    });
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
    const response = await fetch(url, { signal, headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`Ошибка внешнего сервиса (${response.status})`);
    return response.json() as Promise<T>;
}

function makeOpenMeteoUrl(latitude: number, longitude: number): string {
    const params = new URLSearchParams({
        latitude: String(latitude),
        longitude: String(longitude),
        current: [
            "temperature_2m", "relative_humidity_2m", "apparent_temperature",
            "weather_code", "pressure_msl", "wind_speed_10m", "wind_direction_10m",
        ].join(","),
        hourly: [
            "temperature_2m", "relative_humidity_2m", "precipitation_probability",
            "weather_code", "pressure_msl", "wind_speed_10m", "wind_direction_10m",
        ].join(","),
        forecast_days: "7",
        timezone: "auto",
        wind_speed_unit: "ms",
    });
    return `${OPEN_METEO_URL}?${params.toString()}`;
}

async function loadWeather(latitude: number, longitude: number): Promise<WeatherSnapshot> {
    const [weatherResult, currentKpResult, forecastKpResult] = await Promise.allSettled([
        fetchJson<OpenMeteoResponse>(makeOpenMeteoUrl(latitude, longitude)),
        fetchJson<unknown>(NOAA_CURRENT_URL),
        fetchJson<unknown>(NOAA_FORECAST_URL),
    ]);

    if (weatherResult.status === "rejected") {
        throw new Error("Не удалось загрузить прогноз погоды. Проверьте подключение к интернету и попробуйте ещё раз.");
    }

    const weather = weatherResult.value;
    const kpRecords = [
        ...(currentKpResult.status === "fulfilled" ? parseKpPayload(currentKpResult.value, "observed") : []),
        ...(forecastKpResult.status === "fulfilled" ? parseKpPayload(forecastKpResult.value, "predicted") : []),
    ];
    const sortedKp = kpRecords.sort((a, b) => Date.parse(a.time) - Date.parse(b.time));

    const findKp = (time: string): number | null => {
        const target = Date.parse(time);
        if (!Number.isFinite(target) || sortedKp.length === 0) return null;
        let nearest: KpRecord | undefined;
        let nearestDistance = Number.POSITIVE_INFINITY;
        for (const record of sortedKp) {
            const distance = Math.abs(Date.parse(record.time) - target);
            if (distance < nearestDistance) {
                nearest = record;
                nearestDistance = distance;
            }
        }
        // Индекс Kp характеризует трёхчасовой интервал; не подставляем слишком далёкое значение.
        return nearest && nearestDistance <= 3 * 60 * 60 * 1000 ? nearest.kp : null;
    };

    const current = weather.current;
    const hourly = weather.hourly;
    const times = (hourly.time ?? []).map((time) => String(time));

    return {
        timezone: weather.timezone || "UTC",
        fetchedAt: new Date().toISOString(),
        kpAvailable: sortedKp.length > 0,
        current: {
            time: String(current.time ?? ""),
            temperature: numberAt(current, "temperature_2m"),
            feelsLike: numberAt(current, "apparent_temperature"),
            humidity: numberAt(current, "relative_humidity_2m"),
            weatherCode: numberAt(current, "weather_code"),
            pressure: numberAt(current, "pressure_msl"),
            windSpeed: numberAt(current, "wind_speed_10m"),
            windDirection: numberAt(current, "wind_direction_10m"),
            kp: findKp(String(current.time ?? "")),
        },
        hours: times.map((time, index) => ({
            time,
            temperature: arrayNumber(hourly, "temperature_2m", index),
            humidity: arrayNumber(hourly, "relative_humidity_2m", index),
            precipitationProbability: arrayNumber(hourly, "precipitation_probability", index),
            weatherCode: arrayNumber(hourly, "weather_code", index),
            pressure: arrayNumber(hourly, "pressure_msl", index),
            windSpeed: arrayNumber(hourly, "wind_speed_10m", index),
            windDirection: arrayNumber(hourly, "wind_direction_10m", index),
            kp: findKp(time),
        })),
    };
}

export function getWeather(latitude: number, longitude: number): Promise<WeatherSnapshot> {
    const key = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
    const cached = cache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.promise;

    const promise = loadWeather(latitude, longitude).catch((error: unknown) => {
        cache.delete(key);
        throw error;
    });
    cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, promise });
    return promise;
}
