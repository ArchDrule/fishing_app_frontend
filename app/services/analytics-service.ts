import { apiRequest } from "./api-client";

type ClientEvent = "MAP_OPENED" | "WATER_BODY_VIEWED" | "CATCH_HISTORY_VIEWED";
let fallbackSession: string | undefined;
function sessionId(): string | undefined {
    if (typeof window === "undefined") return undefined;
    try {
        const key = "fishing-app-analytics-session";
        const saved = window.sessionStorage.getItem(key);
        if (saved) return saved;
        const id = window.crypto.randomUUID();
        window.sessionStorage.setItem(key, id);
        return id;
    } catch {
        // Storage or randomUUID may be unavailable in private mode / insecure LAN.
        return fallbackSession ??= Math.random().toString(36).slice(2);
    }
}

/** Best effort: analytics must never block map, history, authentication or catch saving. */
export function trackEvent(eventType: ClientEvent, lakeId?: string): void {
    if (typeof window === "undefined") return;
    const id = lakeId === undefined ? undefined : Number(lakeId);
    if (id !== undefined && (!Number.isSafeInteger(id) || id <= 0)) return;
    void apiRequest<null>("/api/v1/events", {
        method: "POST",
        body: JSON.stringify({ eventType, sessionId: sessionId(), waterBodyId: id }),
    }).catch(() => undefined);
}
