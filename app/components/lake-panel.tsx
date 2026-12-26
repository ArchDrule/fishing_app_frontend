// app/components/lake-panel.tsx
import { useEffect, useRef, useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import type { Waterbody, WaterbodyAccessType } from "~/data/types/lakes";
import { WeatherTab } from "~/components/weather-tab";

const dateFormat = new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
});

const shortDateFormat = new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
});

const ACCESS_LABELS: Record<WaterbodyAccessType, string> = {
    FREE: "Бесплатный доступ",
    PAID: "Платный доступ",
    PERMIT: "Требуется разрешение",
    UNKNOWN: "Условия доступа не подтверждены",
};

export function LakePanel({
    lake,
    onClose,
    onFishSelect,
}: {
    lake: Waterbody;
    onClose: () => void;
    onFishSelect: (fish: string) => void;
}) {
    const tabsListRef = useRef<HTMLDivElement>(null);
    return (
        <div className="flex min-h-full flex-col">
            <header className="flex items-start justify-between gap-3 border-b border-neutral-200 p-4">
                <div className="min-w-0">
                    <span className="inline-block rounded-full bg-[#E9A4A4] px-2 py-0.5 text-xs font-medium capitalize ">
                        {lake.type}
                    </span>
                    <h2 className="mt-2 text-lg font-semibold leading-tight text-neutral-900">
                        {lake.name}
                    </h2>
                    {lake.address && (
                        <p className="mt-1 text-sm text-neutral-500">
                            {lake.address}
                        </p>
                    )}
                </div>

                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Закрыть"
                    className="grid size-8 shrink-0 place-items-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                >
                    <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        className="size-4"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                    >
                        <path d="M6 6l12 12M18 6 6 18" />
                    </svg>
                </button>
            </header>

            <Tabs.Root defaultValue="info" className="flex min-h-0 flex-1 flex-col">
                <Tabs.List
                    ref={tabsListRef}
                    onWheelCapture={(event) => {
                        // Колесо над вкладками управляет только горизонтальной навигацией.
                        // Не даём событию прокручивать содержимое панели даже на краях списка.
                        event.stopPropagation();
                        if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
                            event.preventDefault();
                            event.currentTarget.scrollLeft += event.deltaY;
                        }
                    }}
                    className="flex shrink-0 snap-x snap-mandatory border-b border-neutral-200 px-4 py-3 gap-3 overflow-x-auto overscroll-x-contain overscroll-y-none text-nowrap scrollbar-none"
                    aria-label="Разделы"
                >
                    <TabTrigger value="info">
                        <svg
                            width="20"
                            height="20"
                            viewBox="0 0 20 20"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            className="fill-current"
                        >
                            <path d="M16.8163 1.51567C15.3268 1.58546 13.528 1.95434 12.2247 2.45615C9.53823 3.49632 7.82594 5.16791 6.73207 7.82317C6.33641 8.78359 5.97401 10.2159 5.82771 11.4189C5.80112 11.6316 5.77119 11.8111 5.76454 11.8177C5.75789 11.8243 4.89344 11.8908 3.84611 11.9639C2.79547 12.0337 1.90441 12.1002 1.86451 12.1101C1.82129 12.1201 1.73817 12.1733 1.67167 12.2298C1.44891 12.4259 1.44559 12.7582 1.66502 12.9476C1.73485 13.0074 2.43639 13.3198 3.5901 13.805C3.5901 13.805 5.09072 14.2513 5.40878 14.5693C5.72685 14.8874 6.19345 16.4137 6.19345 16.4137C6.6822 17.5569 7.01468 18.2947 7.06788 18.3512C7.23412 18.524 7.53335 18.5506 7.71954 18.4044C7.90241 18.2615 7.90241 18.2581 8.04205 16.2044C8.1152 15.1409 8.17837 14.2536 8.18834 14.2337C8.19499 14.2138 8.30804 14.1872 8.44436 14.1739C9.1459 14.1041 10.2198 13.8848 11.0477 13.6388C14.828 12.5222 17.0756 10.0996 18.0465 6.10174C18.2925 5.08483 18.4188 4.18755 18.482 2.98122C18.5286 2.07398 18.5086 1.95434 18.2859 1.72504C18.1861 1.62202 18.083 1.55223 17.9966 1.52896C17.8736 1.49573 17.3616 1.48909 16.8163 1.51567ZM17.3619 2.83472C17.3519 2.95103 17.3353 3.21689 17.3253 3.42626C17.3021 3.91145 17.1837 4.6874 17.0129 5.3249C16.8421 5.9624 16.7203 6.39849 16.6837 6.43505C16.6571 6.46496 16.2544 6.25461 15.9452 6.07515C14.8679 5.43709 14.1291 4.56243 13.6603 3.40594L13.5739 3.1999L13.7468 3.15338C14.435 2.96063 14.7685 2.86795 15.4468 2.7749C15.9788 2.70511 16.7501 2.63865 17.1026 2.632L17.3785 2.62868L17.3619 2.83472ZM12.6594 3.93064C13.3143 5.51915 14.401 6.64342 15.9504 7.29146C16.1532 7.37786 16.3327 7.45762 16.346 7.47091C16.3593 7.48088 16.3061 7.64372 16.2263 7.8265C15.6079 9.28207 14.692 10.2349 13.5017 11.0624C12.0554 12.0693 10.3355 12.7522 8.08788 12.9749C7.61908 13.0214 7.38373 13.3231 7.28399 13.5258C7.22082 13.6555 7.20419 13.8017 7.14102 14.7687C7.10112 15.3702 7.06787 15.3124 7.06455 15.319C7.0579 15.3224 7.06191 15.2266 6.82585 14.6749C6.58978 14.1232 6.46276 13.7704 6.29387 13.6015C6.12499 13.4326 5.78517 13.3622 5.28977 13.1529C4.79105 12.9435 4.68788 12.9576 4.68788 12.9476C4.68788 12.9376 4.67067 12.9044 5.26582 12.8645C6.07043 12.8113 6.37964 12.7781 6.46276 12.7382C6.6556 12.6452 7.018 12.5089 7.06788 12.0171C7.26072 10.1461 7.55999 8.62407 8.27483 7.29146C9.17253 5.61987 10.2821 4.58532 12.1307 3.76116C12.3036 3.6814 12.5271 3.62158 12.5504 3.6249C12.5737 3.62823 12.5895 3.76448 12.6594 3.93064Z" />
                            <path d="M15.3927 3.5924C15.1542 3.71827 14.9714 4.06061 15.0069 4.32744C15.0475 4.65972 15.3217 4.94165 15.6567 4.992C15.9257 5.03731 16.2557 4.86614 16.3978 4.61441C16.7735 3.95489 16.0679 3.23999 15.3927 3.5924Z" />
                        </svg>
                        Информация
                    </TabTrigger>
                    <TabTrigger value="depth">
                        <svg
                            width="24"
                            height="24"
                            viewBox="0 0 24 24"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            className="fill-current"
                        >
                            <mask
                                id="mask0_16_131"
                                maskUnits="userSpaceOnUse"
                                x="0"
                                y="0"
                                width="24"
                                height="24"
                            >
                                <rect width="24" height="24" fill="#D9D9D9" />
                            </mask>
                            <g mask="url(#mask0_16_131)">
                                <path d="M12 21L5.8 15L3 17V14.55L6 12.4L12.125 18.35L16.3 15H21V17H17L12 21ZM12 12L7.625 7.625L3 11V8.525L7.825 5L12.2 9.375L21 3V5.475L12 12Z" />
                            </g>
                        </svg>
                        Карта глубины
                    </TabTrigger>
                    <TabTrigger value="weather">
                        <svg
                            width="24"
                            height="24"
                            viewBox="0 0 24 24"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            className="fill-current"
                        >
                            <mask
                                id="mask0_16_102"
                                maskUnits="userSpaceOnUse"
                                x="0"
                                y="0"
                                width="24"
                                height="24"
                            >
                                <rect width="24" height="24" fill="#D9D9D9" />
                            </mask>
                            <g mask="url(#mask0_16_102)">
                                <path d="M11 5V1H13V5H11ZM17.65 7.75L16.275 6.375L19.075 3.5L20.475 4.925L17.65 7.75ZM19 13V11H23V13H19ZM11 23V19H13V23H11ZM6.35 7.7L3.5 4.925L4.925 3.525L7.75 6.35L6.35 7.7ZM19.05 20.5L16.275 17.625L17.625 16.275L20.475 19.025L19.05 20.5ZM1 13V11H5V13H1ZM4.925 20.5L3.525 19.075L6.325 16.275L7.05 16.95L7.775 17.65L4.925 20.5ZM7.75 16.25C6.58333 15.0833 6 13.6667 6 12C6 10.3333 6.58333 8.91667 7.75 7.75C8.91667 6.58333 10.3333 6 12 6C13.6667 6 15.0833 6.58333 16.25 7.75C17.4167 8.91667 18 10.3333 18 12C18 13.6667 17.4167 15.0833 16.25 16.25C15.0833 17.4167 13.6667 18 12 18C10.3333 18 8.91667 17.4167 7.75 16.25ZM14.825 14.825C15.6083 14.0417 16 13.1 16 12C16 10.9 15.6083 9.95833 14.825 9.175C14.0417 8.39167 13.1 8 12 8C10.9 8 9.95833 8.39167 9.175 9.175C8.39167 9.95833 8 10.9 8 12C8 13.1 8.39167 14.0417 9.175 14.825C9.95833 15.6083 10.9 16 12 16C13.1 16 14.0417 15.6083 14.825 14.825Z" />
                            </g>
                        </svg>
                        Погода
                    </TabTrigger>
                    <TabTrigger value="share">
                        <svg
                            width="20"
                            height="20"
                            viewBox="0 0 20 20"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            className="fill-current"
                        >
                            <mask
                                id="mask0_13_78"
                                maskUnits="userSpaceOnUse"
                                x="0"
                                y="0"
                                width="20"
                                height="20"
                            >
                                <rect width="20" height="20" fill="#D9D9D9" />
                            </mask>
                            <g mask="url(#mask0_13_78)">
                                <path d="M5.00004 18.3333C4.54171 18.3333 4.14935 18.1701 3.82296 17.8437C3.49657 17.5173 3.33337 17.1249 3.33337 16.6666V8.33325C3.33337 7.87492 3.49657 7.48256 3.82296 7.15617C4.14935 6.82978 4.54171 6.66658 5.00004 6.66658H7.50004V8.33325H5.00004V16.6666H15V8.33325H12.5V6.66658H15C15.4584 6.66658 15.8507 6.82978 16.1771 7.15617C16.5035 7.48256 16.6667 7.87492 16.6667 8.33325V16.6666C16.6667 17.1249 16.5035 17.5173 16.1771 17.8437C15.8507 18.1701 15.4584 18.3333 15 18.3333H5.00004ZM9.16671 13.3333V4.02075L7.83337 5.35409L6.66671 4.16659L10 0.833252L13.3334 4.16659L12.1667 5.35409L10.8334 4.02075V13.3333H9.16671Z" />
                            </g>
                        </svg>
                        Поделиться
                    </TabTrigger>
                </Tabs.List>

                <Tabs.Content value="info" className="min-h-0 flex-1 overflow-y-auto p-4 outline-none">
                    <div className="space-y-5">
                        <InfoTab lake={lake} onFishSelect={onFishSelect} />
                        <LastCatchSection lakeId={lake.id} lakeName={lake.name} />
                    </div>
                </Tabs.Content>

                <Tabs.Content value="depth" className="min-h-0 flex-1 overflow-y-auto p-4 outline-none">
                    <div className="space-y-5">
                        <DepthTab lake={lake} />
                        <LastCatchSection lakeId={lake.id} lakeName={lake.name} />
                    </div>
                </Tabs.Content>

                <Tabs.Content value="weather" className="min-h-0 flex-1 overflow-y-auto p-4 outline-none">
                    <div className="space-y-5">
                        <WeatherTab lake={lake} />
                        <LastCatchSection lakeId={lake.id} lakeName={lake.name} />
                    </div>
                </Tabs.Content>

                <Tabs.Content value="share" className="min-h-0 flex-1 overflow-y-auto p-4 outline-none">
                    <div className="space-y-5">
                        <ShareTab lake={lake} />
                        <LastCatchSection lakeId={lake.id} lakeName={lake.name} />
                    </div>
                </Tabs.Content>
            </Tabs.Root>
        </div>
    );
}

function TabTrigger({
    value,
    children,
}: {
    value: string;
    children: React.ReactNode;
}) {
    return (
        <Tabs.Trigger
            value={value}
            onClick={(event) => {
                event.currentTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
            }}
            className="flex shrink-0 snap-center gap-1 items-center -mb-px rounded-full bg-[#E9A4A4] border-transparent px-3 py-2 text-sm outline-none hover:text-neutral-900 focus-visible:text-neutral-900 data-[state=active]:font-medium data-[state=active]:text-white data-[state=active]:bg-[#A14B4B]"
        >
            {children}
        </Tabs.Trigger>
    );
}

function InfoTab({ lake, onFishSelect }: { lake: Waterbody; onFishSelect: (fish: string) => void }) {
    return (
        <>
            {lake.description && (
                <p className="text-sm leading-relaxed text-neutral-700">
                    {lake.description}
                </p>
            )}

            <section>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-400">
                    Какая рыба встречается
                </h3>
                <div className="flex flex-wrap gap-1.5">
                    {lake.fish.map((fish) => (
                        <button
                            key={fish}
                            type="button"
                            onClick={() => onFishSelect(fish)}
                            title={`Подставить в поиск: ${fish}`}
                            className="rounded-full bg-[#E9A4A4] px-2.5 py-1 text-xs transition-colors hover:bg-[#d98d8d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A14B4B]"
                        >
                            {fish}
                        </button>
                    ))}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-neutral-500">
                    {lake.fish.length > 0
                        ? "Справочный список не гарантирует наличие рыбы или клёв."
                        : "Нет подтверждённых сведений о видах рыб."}
                </p>
            </section>

            <section>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-400">
                    Характеристики
                </h3>
                <dl className="grid grid-cols-2 gap-3">
                    <Stat
                        label="Площадь зеркала"
                        value={formatMetric(lake.areaKm2, "км²")}
                    />
                    <Stat
                        label="Средняя глубина"
                        value={formatMetric(lake.meanDepthM, "м")}
                    />
                    <Stat
                        label="Макс. глубина"
                        value={formatMetric(lake.maxDepthM, "м")}
                    />
                    <Stat
                        label="Высота над уровнем моря"
                        value={formatMetric(lake.altitudeM, "м")}
                    />
                    <Stat label="Широта" value={lake.position.lat.toFixed(5)} />
                    <Stat
                        label="Долгота"
                        value={lake.position.lng.toFixed(5)}
                    />
                </dl>
                <p className="mt-2 text-xs text-neutral-500">
                    Координаты отмечают ориентир в пределах водоёма, а не
                    гарантированный подъезд к берегу.
                </p>
            </section>

            {(lake.bottom || lake.shoreline) && (
                <section className="space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                        Берег и дно
                    </h3>
                    {lake.bottom && <Detail label="Дно" value={lake.bottom} />}
                    {lake.shoreline && (
                        <Detail
                            label="Береговая линия"
                            value={lake.shoreline}
                        />
                    )}
                </section>
            )}

            <section className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                    Доступ и ограничения
                </h3>
                <p className="mt-1 text-sm font-semibold text-amber-950">
                    {ACCESS_LABELS[lake.accessType] ?? ACCESS_LABELS.UNKNOWN}
                </p>
                {lake.accessNotes && (
                    <p className="mt-1 text-sm leading-relaxed text-amber-950">
                        {lake.accessNotes}
                    </p>
                )}
                {lake.rulesNotes && (
                    <div className="mt-2 text-sm leading-relaxed text-amber-950">
                        <strong>Правила:</strong> {lake.rulesNotes}
                    </div>
                )}
            </section>

            <section className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                    Парковка
                </h3>
                <p className="text-sm text-neutral-700">
                    {lake.hasParking === true ? "Есть" : lake.hasParking === false ? "Нет" : "Нет сведений"}
                </p>
                {lake.parkingNotes && <p className="text-sm text-neutral-700">{lake.parkingNotes}</p>}
            </section>

            {lake.dataNote && (
                <Detail label="Примечание к данным" value={lake.dataNote} />
            )}

            <section>
                <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                        Источники
                    </h3>
                </div>
                <p className="mb-2 text-[11px] text-neutral-500">
                    Дата проверки карточки:{" "}
                    {lake.checkedAt && Number.isFinite(Date.parse(lake.checkedAt))
                        ? shortDateFormat.format(new Date(lake.checkedAt))
                        : "не указана"}
                </p>
                {lake.sources.length === 0 && (
                    <p className="text-xs text-neutral-500">Источники не указаны.</p>
                )}
                <ul className="space-y-2">
                    {lake.sources.map((source) => (
                        <li key={source.url}>
                            <a
                                href={source.url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-sm text-sky-700 underline decoration-sky-200 underline-offset-2 hover:text-sky-900"
                            >
                                {source.label}
                            </a>
                        </li>
                    ))}
                </ul>
            </section>
        </>
    );
}

function formatMetric(value: number | undefined, unit: string): string {
    return value == null
        ? "Нет подтверждённых данных"
        : `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 }).format(value)} ${unit}`;
}

function Detail({ label, value }: { label: string; value: string }) {
    return (
        <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                {label}
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-neutral-700">
                {value}
            </p>
        </div>
    );
}

function Stat({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-lg bg-neutral-50 p-3">
            <dt className="text-xs text-neutral-500">{label}</dt>
            <dd className="mt-0.5 text-sm font-medium capitalize text-neutral-900">
                {value}
            </dd>
        </div>
    );
}

type StoredCatch = {
    lakeId: string;
    date: string;
    photo: string;
};

const CATCH_STORAGE_KEY = "fishing-app-catches-v1";

function LastCatchSection({ lakeId, lakeName }: { lakeId: string; lakeName: string }) {
    const [record, setRecord] = useState<StoredCatch | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        try {
            const raw = window.localStorage.getItem(CATCH_STORAGE_KEY);
            const records: StoredCatch[] = raw ? JSON.parse(raw) : [];
            setRecord(records.find((item) => item.lakeId === lakeId) ?? null);
        } catch {
            setRecord(null);
            setError("Не удалось прочитать сохранённый улов.");
        }
    }, [lakeId]);

    const uploadPhoto = (file?: File) => {
        if (!file) return;
        setError("");
        if (!file.type.startsWith("image/")) {
            setError("Можно загрузить только изображение.");
            return;
        }
        setIsLoading(true);
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const next: StoredCatch = {
                    lakeId,
                    date: new Date().toISOString(),
                    photo: String(reader.result),
                };
                const raw = window.localStorage.getItem(CATCH_STORAGE_KEY);
                const records: StoredCatch[] = raw ? JSON.parse(raw) : [];
                const updated = [...records.filter((item) => item.lakeId !== lakeId), next];
                window.localStorage.setItem(CATCH_STORAGE_KEY, JSON.stringify(updated));
                setRecord(next);
            } catch {
                setError("Не удалось сохранить фото. Возможно, превышен лимит LocalStorage.");
            } finally {
                setIsLoading(false);
                if (inputRef.current) inputRef.current.value = "";
            }
        };
        reader.onerror = () => {
            setError("Не удалось прочитать выбранное фото.");
            setIsLoading(false);
        };
        reader.readAsDataURL(file);
    };

    const dateTimeFormat = new Intl.DateTimeFormat("ru-RU", {
        day: "2-digit", month: "2-digit", year: "numeric",
        hour: "2-digit", minute: "2-digit",
    });

    return (
        <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-neutral-900">Мои уловы</h3>
                <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    disabled={isLoading}
                    className="rounded-lg bg-[#E9A4A4] px-3 py-2 text-xs font-semibold text-neutral-900 transition hover:bg-[#df9292] disabled:cursor-wait disabled:opacity-60"
                >
                    {record ? "Заменить фото" : "Добавить улов"}
                </button>
                <input
                    ref={inputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(event) => uploadPhoto(event.currentTarget.files?.[0])}
                />
            </div>

            {isLoading ? (
                <div className="flex min-h-28 items-center justify-center gap-3 rounded-xl border border-neutral-200 bg-neutral-50 text-sm text-neutral-600" role="status" aria-live="polite">
                    <span className="size-5 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-800" />
                    Загружаем фото…
                </div>
            ) : record ? (
                <article className="flex gap-3 rounded-xl border border-neutral-200 bg-white p-3">
                    <img src={record.photo} alt="Фотография улова" className="h-28 w-24 shrink-0 rounded-lg bg-neutral-100 object-cover" />
                    <div className="min-w-0 flex-1 space-y-1.5 text-xs leading-relaxed text-neutral-700">
                        <p className="font-semibold text-neutral-900">
                            {dateTimeFormat.format(new Date(record.date))} — Карась (1 шт.)
                        </p>
                        <p><strong className="text-neutral-900">Место:</strong> {lakeName}</p>
                        <p><strong className="text-neutral-900">Погода:</strong> пасмурно, -12°C, ветер юго-западный 3 м/с, давление 745 мм рт. ст.</p>
                        <p><strong className="text-neutral-900">Снасть:</strong> поплавочная удочка</p>
                        <p><strong className="text-neutral-900">Наживка:</strong> мотыль</p>
                    </div>
                </article>
            ) : (
                <div className="rounded-xl border border-dashed border-neutral-300 p-6 text-center">
                    <p className="text-sm font-medium text-neutral-800">Здесь пока нет ваших уловов</p>
                    <p className="mt-1 text-sm text-neutral-500">Добавьте фотографию, чтобы сохранить демонстрационную запись об улове.</p>
                </div>
            )}
            {error && <p className="text-xs text-red-600" role="alert">{error}</p>}
        </section>
    );
}

function DepthTab({ lake }: { lake: Waterbody }) {
    const maxDepth = lake.maxDepthM;
    const meanDepth = lake.meanDepthM;
    const levels = maxDepth != null && maxDepth > 0
        ? [0.2, 0.4, 0.65, 1].map((part) =>
            new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 }).format(maxDepth * part),
        )
        : null;
    const palette = ["#a7e4f2", "#62c9ed", "#42afe0", "#246f9c"];

    return (
        <section className="space-y-4">
            <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-neutral-900">Рельеф дна</h3>
                    <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800">Схематическая модель</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                    Демонстрация цветовых зон по условному диапазону глубин. Форма и расположение изобат не являются промером этого водоёма.
                </p>
            </div>

            <div className="overflow-hidden rounded-2xl border border-[#dce7df] bg-[#edf1e8]">
                <svg viewBox="0 0 600 420" role="img" aria-label="Схематичное изображение водоёма с цветными зонами глубины" className="block h-auto w-full">
                    <defs>
                        <pattern id="depth-land-grid" width="34" height="34" patternUnits="userSpaceOnUse">
                            <path d="M34 0H0V34" fill="none" stroke="#d7dfd1" strokeWidth="1" />
                        </pattern>
                        <clipPath id="depth-water-clip">
                            <path d="M110 22 C165 9 205 48 235 89 C267 132 294 152 329 192 C366 234 399 253 428 299 C455 341 430 383 389 397 C342 413 301 379 272 344 C237 303 209 278 179 235 C145 188 111 158 91 112 C73 72 77 36 110 22Z" />
                        </clipPath>
                    </defs>
                    <rect width="600" height="420" fill="#edf1e8" />
                    <rect width="600" height="420" fill="url(#depth-land-grid)" />
                    <path d="M0 85L600 22M0 300L600 360M35 0L180 420M475 0L365 420" stroke="#e1d9bf" strokeWidth="8" opacity=".8" />
                    <path d="M0 85L600 22M0 300L600 360M35 0L180 420M475 0L365 420" stroke="#fffdf5" strokeWidth="5" />
                    <g clipPath="url(#depth-water-clip)">
                        <rect width="600" height="420" fill={palette[0]} />
                        <path d="M132 28 C177 21 207 65 240 109 C275 154 307 177 344 219 C382 263 417 292 425 331 C433 368 399 391 366 384 C324 375 296 336 267 300 C234 260 202 232 171 189 C140 148 109 103 104 70 C101 49 112 34 132 28Z" fill={palette[1]} />
                        <path d="M158 51 C194 53 219 93 250 133 C284 176 320 202 352 242 C384 281 409 313 402 345 C395 372 367 372 340 350 C305 321 283 285 252 251 C222 218 188 182 164 143 C143 109 133 72 158 51Z" fill={palette[2]} />
                        <path d="M203 98 C232 105 255 145 284 180 C313 215 348 242 371 279 C392 312 384 339 362 343 C336 347 313 316 288 284 C262 251 231 220 210 185 C190 151 180 111 203 98Z" fill={palette[3]} />
                        <path d="M123 39 C166 31 197 80 228 121M145 167 C184 207 214 243 247 281M270 310C303 352 337 386 373 390" fill="none" stroke="#e7f8ff" strokeWidth="2" opacity=".75" />
                    </g>
                    <path d="M110 22 C165 9 205 48 235 89 C267 132 294 152 329 192 C366 234 399 253 428 299 C455 341 430 383 389 397 C342 413 301 379 272 344 C237 303 209 278 179 235 C145 188 111 158 91 112 C73 72 77 36 110 22Z" fill="none" stroke="#6da9a0" strokeWidth="3" />
                    <g fill="#174b67" fontSize="12" fontWeight="600">
                        <text x="128" y="70">мельче</text>
                        <text x="306" y="239">глубже</text>
                    </g>
                    <g fill="#ffffff" opacity=".9">
                        <circle cx="147" cy="113" r="3"/><circle cx="214" cy="202" r="3"/><circle cx="322" cy="296" r="3"/><circle cx="376" cy="337" r="3"/>
                    </g>
                </svg>
            </div>

            {levels ? (
                <div className="grid grid-cols-4 gap-2" aria-label="Условная легенда глубин">
                    {palette.map((color, index) => (
                        <div key={color} className="min-w-0 text-center">
                            <span className="mx-auto block size-8 rounded-full ring-1 ring-black/5" style={{ backgroundColor: color }} />
                            <span className="mt-1 block text-xs font-semibold text-neutral-700">{levels[index]} м</span>
                        </div>
                    ))}
                </div>
            ) : (
                <p className="text-xs text-neutral-500">Числовая шкала недоступна: максимальная глубина не указана.</p>
            )}

            <dl className="grid grid-cols-2 gap-3">
                <Stat label="Средняя глубина" value={formatMetric(meanDepth, "м")} />
                <Stat label="Максимальная глубина" value={formatMetric(maxDepth, "м")} />
            </dl>
            <p className="text-xs leading-relaxed text-neutral-500">
                Цвета показывают условное увеличение глубины от светлого к тёмному. Для точной карты нужны батиметрические данные или GPS-треки эхолота; сейчас они для этого водоёма не подключены.
            </p>
        </section>
    );
}

function ShareTab({ lake }: { lake: Waterbody }) {
    const getShareDetails = () => {
        const url = new URL(window.location.href);
        url.searchParams.set("lake", lake.id);
        const shareUrl = url.toString();
        const text = `Посмотри водоём: ${lake.name}`;
        return { shareUrl, text };
    };

    const share = (service: "vk" | "telegram" | "max") => {
        const { shareUrl, text } = getShareDetails();
        const target = service === "vk"
            ? `https://vk.com/share.php?url=${encodeURIComponent(shareUrl)}&title=${encodeURIComponent(lake.name)}`
            : service === "telegram"
                ? `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(text)}`
                : `https://max.ru/:share?text=${encodeURIComponent(`${text}\n${shareUrl}`)}`;
        window.open(target, "_blank", "noopener,noreferrer");
    };

    return (
        <section className="space-y-3">
            <div>
                <h3 className="text-sm font-semibold text-neutral-900">Поделиться водоёмом</h3>
                <p className="mt-1 text-sm leading-relaxed text-neutral-500">Отправьте ссылку на карточку водоёма друзьям или в рыболовный чат.</p>
            </div>
            <div className="grid grid-cols-1 gap-2">
                <ShareButton label="ВКонтакте" onClick={() => share("vk")} className="bg-[#0077FF] hover:bg-[#0067df]" mark="VK" />
                <ShareButton label="Telegram" onClick={() => share("telegram")} className="bg-[#229ED9] hover:bg-[#168bc3]" mark="TG" />
                <ShareButton label="MAX" onClick={() => share("max")} className="bg-[#6D5CE8] hover:bg-[#5b4bd0]" mark="M" />
            </div>
            <button
                type="button"
                onClick={() => {
                    const { shareUrl } = getShareDetails();
                    void navigator.clipboard?.writeText(shareUrl);
                }}
                className="w-full rounded-lg border border-neutral-200 px-4 py-2.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
            >
                Скопировать ссылку
            </button>
            <p className="text-xs leading-relaxed text-neutral-400">Ссылка откроет карточку этого водоёма в приложении. Для корректной работы она должна быть опубликована на доступном извне домене.</p>
        </section>
    );
}

function ShareButton({ label, mark, className, onClick }: { label: string; mark: string; className: string; onClick: () => void }) {
    return (
        <button type="button" onClick={onClick} className={`flex items-center gap-3 rounded-lg px-4 py-3 text-left text-sm font-semibold text-white transition-colors ${className}`}>
            <span className="grid size-8 place-items-center rounded-full bg-white/20 text-xs font-bold">{mark}</span>
            Поделиться в {label}
        </button>
    );
}
