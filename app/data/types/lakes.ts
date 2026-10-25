// app/data/lakes.ts
//
// Моковые данные для старта. Координаты ПРИБЛИЗИТЕЛЬНЫЕ, это заглушки:
// замените их реальными данными (из своей БД или выгрузки OpenStreetMap).
// Позже этот файл заменяется на loader / API.

export type WaterbodyType = "озеро" | "водохранилище" | "пруд" | "река";

export type Waterbody = {
    id: string;
    name: string;
    type: WaterbodyType;
    address: string;
    /** MapLibre и остальной код используют lat / lng */
    position: { lat: number; lng: number };
    /** Виды рыбы, которые водятся в водоеме */
    fish: string[];
    /** Площадь зеркала, км² */
    areaKm2?: number;
    /** Максимальная глубина, м */
    maxDepthM?: number;
    /** Платная рыбалка / разрешения */
    access?: "свободный" | "платный" | "по разрешению";
    description?: string;
};

export type LastCatch = {
    lakeId: string;
    /** ISO-дата */
    date: string;
    fish: string;
    count: number;
    weightKg: number;
    note?: string;
};

export const lakes: Waterbody[] = [
    {
        id: "shartash",
        name: "Озеро Шарташ",
        type: "озеро",
        address: "Екатеринбург, Октябрьский район",
        position: { lat: 56.874, lng: 60.727 },
        fish: ["щука", "окунь", "плотва", "лещ", "карась"],
        areaKm2: 7.0,
        maxDepthM: 3,
        access: "свободный",
        description:
            "Крупное городское озеро с пологими берегами. Хорошо подходит для спиннинга и поплавочной удочки.",
    },
    {
        id: "verkh-iset-pond",
        name: "Верх-Исетский пруд",
        type: "пруд",
        address: "Екатеринбург, центр",
        position: { lat: 56.843, lng: 60.553 },
        fish: ["окунь", "плотва", "карась", "ерш"],
        areaKm2: 2.5,
        maxDepthM: 5,
        access: "свободный",
        description: "Городской пруд, много рыбаков в течение всего сезона.",
    },
    {
        id: "baltym",
        name: "Озеро Балтым",
        type: "озеро",
        address: "Свердловская область, г. Верхняя Пышма",
        position: { lat: 56.95, lng: 60.58 },
        fish: ["щука", "окунь", "лещ", "линь"],
        areaKm2: 4.3,
        maxDepthM: 6,
        access: "по разрешению",
        description: "Озеро с чистой водой, часть береговой линии закрыта для свободного доступа.",
    },
    {
        id: "volchikha",
        name: "Волчихинское водохранилище",
        type: "водохранилище",
        address: "Свердловская область, Режевской район",
        position: { lat: 56.72, lng: 60.0 },
        fish: ["щука", "судак", "окунь", "лещ", "налим"],
        areaKm2: 13,
        maxDepthM: 14,
        access: "свободный",
        description: "Большое водохранилище с глубинами, подходит для ловли хищника и зимней рыбалки.",
    },
    {
        id: "tavatuy",
        name: "Озеро Таватуй",
        type: "озеро",
        address: "Свердловская область, Невьянский район",
        position: { lat: 57.02, lng: 60.2 },
        fish: ["щука", "окунь", "сиг", "налим"],
        areaKm2: 20,
        maxDepthM: 8,
        access: "платный",
        description: "Популярное озеро с базами отдыха, часть мест платная.",
    },
];

/** Моковый «последний улов» текущего пользователя по водоемам (замените запросом к API). */
export const lastCatches: LastCatch[] = [
    { lakeId: "shartash", date: "2026-09-14", fish: "щука", count: 2, weightKg: 3.4, note: "Спиннинг, воблер" },
    { lakeId: "volchikha", date: "2026-10-03", fish: "судак", count: 1, weightKg: 2.1, note: "Джиг, вечером" },
];

export function getLakeById(id: string | undefined): Waterbody | undefined {
    return id ? lakes.find((l) => l.id === id) : undefined;
}

export function getLastCatch(lakeId: string): LastCatch | undefined {
    return lastCatches.find((c) => c.lakeId === lakeId);
}

/** Все виды рыбы из списка водоемов, для фильтров. */
export const allFish: string[] = Array.from(new Set(lakes.flatMap((l) => l.fish))).sort((a, b) =>
    a.localeCompare(b, "ru"),
);
