import type { Waterbody } from "~/data/types/lakes";
import type { CatchResponse, CreateCatchRequest, UpdateCatchRequest, FishOption } from "./catch-service";
import { getWeather, type WeatherSnapshot } from "./weather-service";

export function fishName(record: Pick<CatchResponse, "speciesId" | "speciesName">): string {
    if (record.speciesId == null) return "Вид рыбы не указан";
    return record.speciesName || `Вид рыбы №${record.speciesId}`;
}

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png"];

export function validatePhoto(file: File): string | undefined {
    if (!PHOTO_TYPES.includes(file.type)) return "Выберите фотографию JPEG или PNG.";
    if (file.size === 0 || file.size > MAX_PHOTO_BYTES) return "Размер фото должен быть от 1 байта до 10 МБ.";
    return undefined;
}

export type CatchFields = {
    speciesId: string;
    weightG: string;
    lengthCm: string;
    bait: string;
    rig: string;
    notes: string;
};

export type CatchFieldErrors = Partial<Record<keyof CatchFields | "photo", string>>;

export function initialCatchFields(record?: CatchResponse): CatchFields {
    return {
        speciesId: record?.speciesId == null ? "" : String(record.speciesId),
        weightG: record?.weightG == null ? "" : String(record.weightG),
        lengthCm: record?.lengthCm == null ? "" : String(record.lengthCm),
        bait: record?.bait ?? "",
        rig: record?.rig ?? "",
        notes: record?.notes ?? "",
    };
}

export function validateCatchFields(
    fields: CatchFields,
    original: CatchResponse | undefined,
    options: FishOption[],
    photo: File | null,
): CatchFieldErrors {
    const errors: CatchFieldErrors = {};
    if (!fields.speciesId || (!options.some((item) => String(item.id) === fields.speciesId)
        && fields.speciesId !== String(original?.speciesId))) {
        errors.speciesId = "Выберите вид рыбы из справочника.";
    }
    if (photo) {
        const error = validatePhoto(photo);
        if (error) errors.photo = error;
    } else if (!original?.photo) {
        errors.photo = "Добавьте фотографию улова.";
    }
    const weight = fields.weightG.trim();
    if (weight && (!/^\d+$/.test(weight) || Number(weight) <= 0 || Number(weight) > 2147483647)) {
        errors.weightG = "Укажите целое число от 1 до 2 147 483 647 г.";
    }
    const length = fields.lengthCm.trim().replace(",", ".");
    if (length && (!/^\d+(\.\d)?$/.test(length) || Number(length) <= 0 || Number(length) > 9999.9)) {
        errors.lengthCm = "Укажите число от 0,1 до 9999,9 см (не более одного знака после запятой).";
    }
    if (fields.bait.length > 200) errors.bait = "Допустимо не более 200 символов.";
    if (fields.rig.length > 200) errors.rig = "Допустимо не более 200 символов.";
    return errors;
}

function numbers(fields: CatchFields) {
    return {
        speciesId: fields.speciesId ? Number(fields.speciesId) : null,
        weightG: fields.weightG.trim() ? Number(fields.weightG) : null,
        lengthCm: fields.lengthCm.trim() ? Number(fields.lengthCm.replace(",", ".")) : null,
    };
}

export function createCatchPayload(fields: CatchFields, lakeId: string, caughtAt: string, weather: string | null): CreateCatchRequest {
    const waterBodyId = Number(lakeId);
    if (!Number.isSafeInteger(waterBodyId) || waterBodyId <= 0) throw new Error("Некорректный ID водоёма.");
    const numeric = numbers(fields);
    if (!numeric.speciesId || !Number.isSafeInteger(numeric.speciesId) || numeric.speciesId <= 0) throw new Error("Выберите вид рыбы.");
    return {
        waterBodyId, ...numeric, speciesId: numeric.speciesId, caughtAt,
        bait: fields.bait.trim() || null,
        rig: fields.rig.trim() || null,
        notes: fields.notes.trim() || null,
        visibility: "PRIVATE",
        weather,
    };
}

export function updateCatchPayload(fields: CatchFields, original: CatchResponse): UpdateCatchRequest {
    const patch: UpdateCatchRequest = {};
    const numeric = numbers(fields);
    if (numeric.speciesId == null) throw new Error("Выберите вид рыбы.");
    if (numeric.speciesId !== original.speciesId) patch.speciesId = numeric.speciesId;
    for (const key of ["weightG", "lengthCm"] as const) {
        if (numeric[key] !== (original[key] ?? null)) patch[key] = numeric[key];
    }
    for (const key of ["bait", "rig", "notes"] as const) {
        const value = fields[key].trim() || null;
        if (value !== (original[key] ?? null)) patch[key] = value;
    }
    return patch;
}

export type CatchWeather = {
    source: string;
    timezone: string;
    fetchedAt: string;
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

export function serializeCatchWeather(weather: WeatherSnapshot): string {
    // Java accepts String, but the database column is jsonb: pass valid JSON inside that string.
    const snapshot: CatchWeather = {
        source: "Open-Meteo / NOAA",
        timezone: weather.timezone,
        fetchedAt: weather.fetchedAt,
        ...weather.current,
    };
    return JSON.stringify(snapshot);
}

/** Weather failure must not prevent saving the user's catch. */
export async function getCatchWeather(lake: Waterbody): Promise<string | null> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
        const timeout = new Promise<null>((resolve) => {
            timer = setTimeout(() => resolve(null), 6000);
        });
        return await Promise.race([
            getWeather(lake.position.lat, lake.position.lng).then(serializeCatchWeather),
            timeout,
        ]);
    } catch {
        return null;
    } finally {
        if (timer !== undefined) clearTimeout(timer);
    }
}

const dateTimeFormatter = new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", timeZone: "Asia/Yekaterinburg",
});

export function formatCatchDate(value: string | null | undefined): string {
    if (!value) return "Не указано";
    // Support legacy wall-clock values; new API dates use Instant and the catalog local timezone.
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
    if (match && !/(Z|[+-]\d{2}:?\d{2})$/i.test(value)) {
        return `${match[3]}.${match[2]}.${match[1]}, ${match[4]}:${match[5]}`;
    }
    const date = new Date(value);
    return Number.isNaN(date.valueOf()) ? "Не указано" : dateTimeFormatter.format(date);
}

function description(code: unknown): string | undefined {
    if (code === 0) return "ясно";
    if (code === 1) return "преимущественно ясно";
    if (code === 2) return "переменная облачность";
    if (code === 3) return "пасмурно";
    if ([45, 48].includes(Number(code))) return "туман";
    if ([51, 53, 55, 56, 57].includes(Number(code))) return "морось";
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(Number(code))) return "дождь";
    if ([71, 73, 75, 77, 85, 86].includes(Number(code))) return "снег";
    if ([95, 96, 99].includes(Number(code))) return "гроза";
    return undefined;
}

const formatNumber = (value: number, digits = 1) => new Intl.NumberFormat("ru-RU", {
    maximumFractionDigits: digits,
}).format(value);

export function formatCatchWeather(raw: unknown): string {
    if (raw == null || raw === "") return "Нет данных";
    let data: unknown = raw;
    // Accommodate existing string weather records as well as a JSON snapshot.
    for (let i = 0; i < 2 && typeof data === "string"; i++) {
        try { data = JSON.parse(data); } catch { break; }
    }
    if (typeof data === "string") return data || "Нет данных";
    if (!data || typeof data !== "object" || Array.isArray(data)) return "Нет данных";
    const value = data as Record<string, unknown>;
    const number = (key: string) => typeof value[key] === "number" && Number.isFinite(value[key]) ? value[key] as number : null;
    const parts: string[] = [];
    const weatherDescription = description(value.weatherCode);
    if (weatherDescription) parts.push(weatherDescription);
    const temperature = number("temperature");
    const feelsLike = number("feelsLike");
    const humidity = number("humidity");
    const wind = number("windSpeed");
    const direction = number("windDirection");
    const pressure = number("pressure");
    const kp = number("kp");
    if (temperature !== null) parts.push(`${formatNumber(temperature)} °C`);
    if (feelsLike !== null) parts.push(`ощущается как ${formatNumber(feelsLike)} °C`);
    if (humidity !== null) parts.push(`влажность ${formatNumber(humidity)}%`);
    if (wind !== null) {
        const directions = ["С", "СВ", "В", "ЮВ", "Ю", "ЮЗ", "З", "СЗ"];
        const windDirection = direction === null ? "" : directions[((Math.round(direction / 45) % 8) + 8) % 8] + " ";
        parts.push(`ветер ${windDirection}${formatNumber(wind)} м/с`);
    }
    if (pressure !== null) parts.push(`давление ${formatNumber(pressure * 0.750061683, 0)} мм рт. ст.`);
    if (kp !== null) parts.push(`Kp ${formatNumber(kp)}`);
    return parts.length ? parts.join(", ") : "Нет данных";
}
