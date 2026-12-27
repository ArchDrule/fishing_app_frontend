import { apiRequest } from "./api-client";
import type {
    Waterbody,
    WaterbodyAccessType,
    WaterbodyMapItem,
    WaterbodySearchItem,
    WaterbodySource,
    WaterbodyFishDetail,
    WaterbodyType,
} from "~/data/types/lakes";

/** Порядок координат из контракта API: west, south, east, north. */
export type MapBounds = readonly [number, number, number, number];

export type ApiWaterBodyType =
    | "LAKE"
    | "RESERVOIR"
    | "RIVER"
    | "POND"
    | "QUARRY"
    | "OTHER";

export type WaterBodyMapItemDto = {
    id: number;
    name: string;
    waterType: ApiWaterBodyType;
    lat: number;
    lon: number;
};

export type WaterBodyCardDto = WaterBodyMapItemDto & {
    description: string | null;
    district: string | null;
    accessNotes: string | null;
    hasParking: boolean | null;
    parkingNotes: string | null;
    rulesNotes: string | null;
    verifiedAt: string | null;
    accessType: WaterbodyAccessType;
    areaKm2: number | null;
    meanDepthM: number | null;
    maxDepthM: number | null;
    altitudeM: number | null;
    bottom: string | null;
    shoreline: string | null;
    dataNote: string | null;
    fish: string[];
    sources: WaterbodySource[];
    fishDetails?: WaterbodyFishDetail[];
};

export type WaterBodySearchItemDto = WaterBodyMapItemDto & {
    district: string | null;
    fish: string[];
};

export const WATER_BODY_SEARCH_LIMIT = 20;
export const WATER_BODY_SEARCH_MAX_LENGTH = 200;

const WATER_TYPES: Record<ApiWaterBodyType, WaterbodyType> = {
    LAKE: "озеро",
    RESERVOIR: "водохранилище",
    RIVER: "река",
    POND: "пруд",
    QUARRY: "карьер",
    OTHER: "другое",
};

export function toMapItem(dto: WaterBodyMapItemDto): WaterbodyMapItem {
    return {
        id: String(dto.id),
        name: dto.name,
        type: WATER_TYPES[dto.waterType] ?? "другое",
        position: { lat: dto.lat, lng: dto.lon },
    };
}

export function toWaterbody(dto: WaterBodyCardDto): Waterbody {
    return {
        ...toMapItem(dto),
        address: dto.district ?? undefined,
        description: dto.description ?? undefined,
        accessType: dto.accessType ?? "UNKNOWN",
        accessNotes: dto.accessNotes ?? undefined,
        hasParking: dto.hasParking ?? undefined,
        parkingNotes: dto.parkingNotes ?? undefined,
        rulesNotes: dto.rulesNotes ?? undefined,
        checkedAt: dto.verifiedAt?.slice(0, 10),
        fish: dto.fish,
        areaKm2: dto.areaKm2 ?? undefined,
        meanDepthM: dto.meanDepthM ?? undefined,
        maxDepthM: dto.maxDepthM ?? undefined,
        altitudeM: dto.altitudeM ?? undefined,
        bottom: dto.bottom ?? undefined,
        shoreline: dto.shoreline ?? undefined,
        dataNote: dto.dataNote ?? undefined,
        sources: dto.sources,
        fishDetails: dto.fishDetails,
    };
}

/** MapLibre может возвращать долготы за пределами ±180° при прокрутке мира.
 * При пересечении антимеридиана делим область на две допустимые для API.
 */
export function normalizeBounds(bounds: MapBounds): MapBounds[] {
    const [west, south, east, north] = bounds;
    if (!bounds.every(Number.isFinite) || east <= west || north <= south) {
        return [];
    }
    const minLat = Math.max(-90, south);
    const maxLat = Math.min(90, north);
    if (minLat >= maxLat) return [];

    const width = east - west;
    if (width >= 360) return [[-180, minLat, 180, maxLat]];
    const start = ((west + 180) % 360 + 360) % 360 - 180;
    const end = start + width;
    if (end <= 180) return [[start, minLat, end, maxLat]];
    return [
        [start, minLat, 180, maxLat],
        [-180, minLat, end - 360, maxLat],
    ];
}

export async function getWaterBodies(
    bounds: MapBounds,
    signal?: AbortSignal,
): Promise<WaterbodyMapItem[]> {
    const regions = normalizeBounds(bounds);
    const responses = await Promise.all(
        regions.map((region) => {
            const query = new URLSearchParams({ bbox: region.join(",") });
            return apiRequest<WaterBodyMapItemDto[]>(
                `/api/v1/water-bodies?${query}`,
                { signal },
            );
        }),
    );
    // При двух bbox возможны совпадающие граничные точки.
    return Array.from(
        new Map(responses.flat().map((dto) => [String(dto.id), toMapItem(dto)])).values(),
    );
}

export async function getWaterBody(
    id: string,
    signal?: AbortSignal,
): Promise<Waterbody> {
    const dto = await apiRequest<WaterBodyCardDto>(
        `/api/v1/water-bodies/${encodeURIComponent(id)}`,
        { signal },
    );
    return toWaterbody(dto);
}

export function toSearchItem(dto: WaterBodySearchItemDto): WaterbodySearchItem {
    return {
        ...toMapItem(dto),
        address: dto.district ?? undefined,
        fish: dto.fish,
    };
}

/** Поиск по всему опубликованному справочнику, независимо от bbox. */
export async function searchWaterBodies(
    query: string,
    signal?: AbortSignal,
): Promise<WaterbodySearchItem[]> {
    const q = query.trim();
    if (!q) return [];
    const params = new URLSearchParams({ q, limit: String(WATER_BODY_SEARCH_LIMIT) });
    const items = await apiRequest<WaterBodySearchItemDto[]>(
        `/api/v1/water-bodies/search?${params}`,
        { signal },
    );
    return items.map(toSearchItem);
}
