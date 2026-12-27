import { apiBlobRequest, apiRequest } from "./api-client";

export type CatchPhoto = {
    id: string;
    contentType: "image/jpeg" | "image/png";
    sizeBytes: number;
    width: number | null;
    height: number | null;
    createdAt: string;
};

/** All timestamp strings now carry an explicit UTC offset (Instant / ISO-8601). */
export type CatchResponse = {
    id: string;
    userId: string;
    waterBodyId: number | null;
    speciesId: number | null;
    speciesName: string | null;
    speciesSource: "USER" | "AI";
    caughtAt: string;
    weightG: number | null;
    lengthCm: number | null;
    bait: string | null;
    rig: string | null;
    notes: string | null;
    visibility: "PRIVATE" | "PUBLIC";
    weather: string | null;
    createdAt: string;
    updatedAt: string;
    photo: CatchPhoto | null;
};

export type CreateCatchRequest = {
    waterBodyId: number;
    speciesId: number;
    caughtAt: string;
    weightG: number | null;
    lengthCm: number | null;
    bait: string | null;
    rig: string | null;
    notes: string | null;
    visibility: "PRIVATE";
    weather: string | null;
};

// Explicit null clears optional fields; omission preserves them.
export type UpdateCatchRequest = Partial<{
    speciesId: number;
    weightG: number | null;
    lengthCm: number | null;
    bait: string | null;
    rig: string | null;
    notes: string | null;
}>;

export type FishOption = { id: number; name: string; nameLat?: string | null;
    minCatchSizeCm?: number | null; isProtected?: boolean; releaseAdvice?: string | null };
type FishSpeciesDto = Omit<FishOption, "name"> & { nameRu: string };
const path = "/api/v1/catches";
const itemPath = (id: string) => `${path}/${encodeURIComponent(id)}`;

export async function getFishSpecies(signal?: AbortSignal): Promise<FishOption[]> {
    const items = await apiRequest<FishSpeciesDto[]>("/api/v1/fish-species", { signal });
    return items.map(({ id, nameRu, ...details }) => ({ id, name: nameRu, ...details }));
}

export function getCatches(waterBodyId?: string, signal?: AbortSignal) {
    const query = waterBodyId ? `?${new URLSearchParams({ waterBodyId })}` : "";
    return apiRequest<CatchResponse[]>(path + query, { signal });
}

export type CatchFilters = {
    waterBodyId?: number; speciesId?: number; bait?: string;
    season?: "winter" | "spring" | "summer" | "autumn";
    aroundDate?: string; windowDays?: number; page?: number; size?: number;
};

export type CatchSearchPage = { content: CatchResponse[]; number: number; size: number;
    totalElements: number; totalPages: number; first: boolean; last: boolean };

export function searchCatches(filters: CatchFilters = {}, signal?: AbortSignal) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
        if (value !== undefined && value !== "") params.set(key, String(value));
    }
    const query = params.toString();
    return apiRequest<CatchSearchPage>(`${path}/search${query ? "?" + query : ""}`, { signal });
}

function photoForm(payload: CreateCatchRequest | UpdateCatchRequest, photo: File): FormData {
    const body = new FormData();
    body.append("data", new Blob([JSON.stringify(payload)], { type: "application/json" }), "data.json");
    body.append("photo", photo);
    return body;
}

export function createCatch(payload: CreateCatchRequest, photo: File, signal?: AbortSignal, useExif = false) {
    return apiRequest<CatchResponse>(path + (useExif ? "?useExif=true" : ""), { method: "POST", signal, body: photoForm(payload, photo) });
}

export function getCatch(id: string, signal?: AbortSignal) {
    return apiRequest<CatchResponse>(itemPath(id), { signal });
}

export function getCatchPhoto(id: string, signal?: AbortSignal) {
    return apiBlobRequest(`${itemPath(id)}/photo`, signal);
}

export function updateCatch(id: string, payload: UpdateCatchRequest, photo: File | null, signal?: AbortSignal) {
    return apiRequest<CatchResponse>(itemPath(id), {
        method: "PATCH", signal,
        body: photo ? photoForm(payload, photo) : JSON.stringify(payload),
    });
}

export async function deleteCatch(id: string, signal?: AbortSignal): Promise<void> {
    await apiRequest<null>(itemPath(id), { method: "DELETE", signal });
}
