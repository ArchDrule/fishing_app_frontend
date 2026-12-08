import { useEffect, useMemo, useState } from "react";
import {
    getWeather,
    type WeatherHour,
    type WeatherSnapshot,
} from "~/services/weather-service";
import type { Waterbody } from "~/data/types/lakes";

type Period = {
    label: string;
    start: number;
    end: number;
    representative: number;
};
const PERIODS: Period[] = [
    { label: "Утром", start: 6, end: 11, representative: 9 },
    { label: "Днём", start: 12, end: 17, representative: 15 },
    { label: "Вечером", start: 18, end: 23, representative: 20 },
    { label: "Ночью", start: 0, end: 5, representative: 3 },
];

const dateFormatter = new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
});
const weekdayFormatter = new Intl.DateTimeFormat("ru-RU", { weekday: "long" });
const updatedFormatter = new Intl.DateTimeFormat("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
});

function weatherDescription(code: number | null): string {
    if (code === null) return "Нет описания";
    if (code === 0) return "Ясно";
    if (code === 1) return "Преимущественно ясно";
    if (code === 2) return "Переменная облачность";
    if (code === 3) return "Пасмурно";
    if ([45, 48].includes(code)) return "Туман";
    if ([51, 53, 55, 56, 57].includes(code)) return "Морось";
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "Дождь";
    if ([71, 73, 75, 77, 85, 86].includes(code)) return "Снег";
    if ([95, 96, 99].includes(code)) return "Гроза";
    return "Переменная погода";
}

function weatherIcon(code: number | null, hour: number): string {
    if (code === null) return "—";
    if ([95, 96, 99].includes(code)) return "⛈️";
    if ([71, 73, 75, 77, 85, 86].includes(code)) return "🌨️";
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "🌧️";
    if ([45, 48].includes(code)) return "🌫️";
    if (code === 0) return hour >= 6 && hour < 20 ? "☀️" : "🌙";
    if ([1, 2].includes(code)) return hour >= 6 && hour < 20 ? "🌤️" : "☁️";
    return "☁️";
}

function formatNumber(value: number | null, digits = 0): string {
    if (value === null || !Number.isFinite(value)) return "—";
    return new Intl.NumberFormat("ru-RU", {
        maximumFractionDigits: digits,
    }).format(value);
}

function pressureMmHg(hpa: number | null): string {
    return hpa === null ? "—" : formatNumber(hpa * 0.750061683, 0);
}

function windDirectionLabel(degrees: number | null): string {
    if (degrees === null) return "";
    const directions = ["С", "СВ", "В", "ЮВ", "Ю", "ЮЗ", "З", "СЗ"];
    return directions[Math.round(degrees / 45) % 8];
}

function hourOf(time: string): number {
    const match = time.match(/T(\d{2})/);
    return match ? Number(match[1]) : 0;
}

function dateKey(time: string): string {
    return time.slice(0, 10);
}

function selectPeriod(
    hours: WeatherHour[],
    date: string,
    period: Period,
): WeatherHour | null {
    const candidates = hours.filter((hour) => {
        if (dateKey(hour.time) !== date) return false;
        const hourValue = hourOf(hour.time);
        return hourValue >= period.start && hourValue <= period.end;
    });
    if (candidates.length === 0) return null;
    return candidates.reduce((best, item) =>
        Math.abs(hourOf(item.time) - period.representative) <
        Math.abs(hourOf(best.time) - period.representative)
            ? item
            : best,
    );
}

function periodKp(
    hours: WeatherHour[],
    date: string,
    period: Period,
): number | null {
    const item = selectPeriod(hours, date, period);
    return item?.kp ?? null;
}

function StatIcon({ type }: { type: "wind" | "humidity" | "pressure" | "kp" }) {
    const paths = {
        wind: (
            <>
                <path d="M3 8h12a3 3 0 1 0-3-3" />
                <path d="M2 12h17a2 2 0 1 1-2 2" />
                <path d="M4 16h7" />
            </>
        ),
        humidity: (
            <>
                <path d="M12 3.5S6 10 6 14a6 6 0 0 0 12 0c0-4-6-10.5-6-10.5Z" />
                <path d="M9 15a3 3 0 0 0 3 3" />
            </>
        ),
        pressure: (
            <>
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
            </>
        ),
        kp: (
            <>
                <path d="M3 12a9 9 0 0 1 18 0" />
                <path d="M7 12a5 5 0 0 1 10 0" />
                <path d="M12 12h.01" />
            </>
        ),
    };
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-4 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            {paths[type]}
        </svg>
    );
}

export function WeatherTab({ lake }: { lake: Waterbody }) {
    const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError(null);
        getWeather(lake.position.lat, lake.position.lng)
            .then((result) => {
                if (active) setWeather(result);
            })
            .catch((reason: unknown) => {
                if (active)
                    setError(
                        reason instanceof Error
                            ? reason.message
                            : "Не удалось загрузить погоду.",
                    );
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [lake.id, lake.position.lat, lake.position.lng, retry]);

    const days = useMemo(() => {
        if (!weather) return [];
        const keys = [
            ...new Set(weather.hours.map((hour) => dateKey(hour.time))),
        ].slice(0, 7);
        return keys.map((date) => ({
            date,
            periods: PERIODS.map((period) => ({
                period,
                hour: selectPeriod(weather.hours, date, period),
            })),
        }));
    }, [weather]);

    if (loading)
        return (
            <WeatherState
                icon="cloud-sun"
                title="Загружаем погоду"
                description={`Получаем прогноз для водоёма «${lake.name}»…`}
            />
        );
    if (error || !weather) {
        return (
            <section className="rounded-xl border border-rose-200 bg-rose-50 p-4">
                <h3 className="text-sm font-semibold text-rose-900">
                    Не удалось загрузить погоду
                </h3>
                <p className="mt-1 text-sm text-rose-800">
                    {error ?? "Попробуйте обновить данные позже."}
                </p>
                <button
                    type="button"
                    onClick={() => setRetry((value) => value + 1)}
                    className="mt-3 rounded-lg bg-white px-3 py-2 text-sm font-medium text-rose-900 shadow-sm"
                >
                    Повторить
                </button>
            </section>
        );
    }

    const currentHour = hourOf(weather.current.time);
    const currentDescription = weatherDescription(weather.current.weatherCode);
    const currentIcon = weatherIcon(weather.current.weatherCode, currentHour);
    const currentHourForecast = weather.hours.reduce<WeatherHour | null>(
        (nearest, item) => {
            if (!nearest) return item;
            return Math.abs(
                Date.parse(item.time) - Date.parse(weather.current.time),
            ) <
                Math.abs(
                    Date.parse(nearest.time) - Date.parse(weather.current.time),
                )
                ? item
                : nearest;
        },
        null,
    );
    const currentRainChance = currentHourForecast?.precipitationProbability;
    const precipitationText =
        currentRainChance === null || currentRainChance === undefined
            ? "Вероятность осадков не указана"
            : currentRainChance < 20
              ? "Осадков практически не ожидается"
              : currentRainChance < 50
                ? `Вероятность осадков ${formatNumber(currentRainChance)}%`
                : `Высокая вероятность осадков: ${formatNumber(currentRainChance)}%`;

    return (
        <section className="space-y-4">
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
                <div className="flex items-center gap-3">
                    <span
                        className="text-5xl leading-none"
                        role="img"
                        aria-label={currentDescription}
                    >
                        {currentIcon}
                    </span>
                    <div className="min-w-0 flex-1">
                        <div className="text-4xl font-semibold tracking-tight text-neutral-900">
                            {weather.current.temperature === null
                                ? "—"
                                : `${formatNumber(weather.current.temperature)}°`}
                        </div>
                        <p className="mt-1 text-sm font-medium text-neutral-800">
                            {currentDescription}
                        </p>
                        <p className="text-xs text-neutral-500">
                            Ощущается как{" "}
                            {weather.current.feelsLike === null
                                ? "—"
                                : `${formatNumber(weather.current.feelsLike)}°`}
                        </p>
                        <p className="text-xs text-neutral-500">
                            {precipitationText}
                        </p>
                    </div>
                </div>
                <div className="mt-4 grid grid-cols-4 gap-2 border-t border-neutral-100 pt-3 text-center text-xs text-neutral-600">
                    <Metric
                        type="wind"
                        value={
                            weather.current.windSpeed === null
                                ? "—"
                                : `${formatNumber(weather.current.windSpeed, 1)} м/с`
                        }
                        detail={windDirectionLabel(
                            weather.current.windDirection,
                        )}
                    />
                    <Metric
                        type="humidity"
                        value={
                            weather.current.humidity === null
                                ? "—"
                                : `${formatNumber(weather.current.humidity)}%`
                        }
                    />
                    <Metric
                        type="pressure"
                        value={
                            weather.current.pressure === null
                                ? "—"
                                : `${pressureMmHg(weather.current.pressure)} мм`
                        }
                        detail="рт. ст."
                    />
                    <Metric
                        type="kp"
                        value={
                            weather.current.kp === null
                                ? "—"
                                : formatNumber(weather.current.kp, 1)
                        }
                        detail="Kp"
                    />
                </div>
                {!weather.kpAvailable && (
                    <p className="mt-2 text-[11px] text-neutral-400">
                        Индекс Kp временно недоступен от NOAA.
                    </p>
                )}
            </div>

            <div className="overflow-hidden rounded-xl border border-neutral-200 divide-y divide-neutral-200">
                {days.map((day, index) => {
                    const date = new Date(`${day.date}T12:00:00`);
                    const isToday = index === 0;
                    return (
                        <section key={day.date} className="bg-white p-3">
                            <h3 className="mb-3 text-base font-semibold capitalize text-neutral-900">
                                {isToday
                                    ? "Сегодня"
                                    : index === 1
                                      ? "Завтра"
                                      : weekdayFormatter.format(date)}
                                , {dateFormatter.format(date)}
                            </h3>
                            <div className="space-y-3">
                                {day.periods.map(({ period, hour }) => (
                                    <ForecastRow
                                        key={period.label}
                                        period={period.label}
                                        hour={hour}
                                    />
                                ))}
                            </div>
                            <div className="mt-3 flex items-center justify-center gap-5 border-t border-neutral-100 pt-3 text-xs text-neutral-600">
                                <span className="inline-flex items-center gap-1.5">
                                    <StatIcon type="pressure" />
                                    {hourForPressure(day.periods)} мм рт. ст.
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <StatIcon type="kp" />
                                    {formatNumber(
                                        periodKp(
                                            weather.hours,
                                            day.date,
                                            PERIODS[1],
                                        ),
                                        1,
                                    )}
                                </span>
                            </div>
                        </section>
                    );
                })}
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px] text-neutral-400">
                <span>Источник: Open-Meteo · NOAA SWPC</span>
                <span>
                    Обновлено в{" "}
                    {updatedFormatter.format(new Date(weather.fetchedAt))}
                </span>
            </div>
            <p className="text-[11px] leading-relaxed text-neutral-400">
                Прогнозная погода рассчитана для координат водоёма. Kp —
                планетарный индекс геомагнитной активности, а не локальное
                измерение магнитного поля.
            </p>
        </section>
    );
}

function hourForPressure(periods: Array<{ hour: WeatherHour | null }>): string {
    const values = periods
        .map(({ hour }) => hour?.pressure)
        .filter(
            (value): value is number => value !== null && value !== undefined,
        );
    if (!values.length) return "—";
    const average =
        values.reduce((sum, value) => sum + value, 0) / values.length;
    return pressureMmHg(average);
}

function Metric({
    type,
    value,
    detail,
}: {
    type: "wind" | "humidity" | "pressure" | "kp";
    value: string;
    detail?: string;
}) {
    return (
        <div className="flex min-w-0 flex-col items-center gap-1">
            <span className="inline-flex items-center gap-1">
                <StatIcon type={type} />
                <span className="font-semibold text-neutral-700">{value}</span>
            </span>
            {detail && (
                <span className="text-[10px] text-neutral-400">{detail}</span>
            )}
        </div>
    );
}

function ForecastRow({
    period,
    hour,
}: {
    period: string;
    hour: WeatherHour | null;
}) {
    if (!hour)
        return (
            <div className="grid grid-cols-[1fr_auto_auto_auto_auto] items-center gap-2 text-sm text-neutral-400">
                <span>{period}</span>
                <span>—</span>
                <span>—</span>
                <span>—</span>
                <span>—</span>
            </div>
        );
    return (
        <div className="grid grid-cols-[1fr_auto_auto_auto_auto] items-center gap-2 text-sm">
            <span className="text-neutral-500">{period}</span>
            <span className="min-w-9 text-right font-medium text-neutral-900">
                {hour.temperature === null
                    ? "—"
                    : `${formatNumber(hour.temperature)}°`}
            </span>
            <span
                className="w-8 text-center text-xl"
                role="img"
                aria-label={weatherDescription(hour.weatherCode)}
            >
                {weatherIcon(hour.weatherCode, hourOf(hour.time))}
            </span>
            <span className="whitespace-nowrap text-xs text-neutral-600">
                {hour.windSpeed === null
                    ? "—"
                    : `${formatNumber(hour.windSpeed, 1)} м/с`}
            </span>
            <span className="whitespace-nowrap text-xs text-neutral-600">
                {hour.humidity === null
                    ? "—"
                    : `${formatNumber(hour.humidity)}%`}
            </span>
        </div>
    );
}

function WeatherState({
    icon,
    title,
    description,
}: {
    icon: string;
    title: string;
    description: string;
}) {
    return (
        <div className="flex min-h-40 flex-col items-center justify-center rounded-xl border border-neutral-200 p-5 text-center">
            <span className="text-3xl" aria-hidden="true">
                {icon === "cloud-sun" ? "🌤️" : "☁️"}
            </span>
            <h3 className="mt-2 text-sm font-semibold text-neutral-800">
                {title}
            </h3>
            <p className="mt-1 text-sm text-neutral-500">{description}</p>
        </div>
    );
}
