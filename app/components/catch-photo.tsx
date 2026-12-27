import { useEffect, useState } from "react";
import { getCatchPhoto, type CatchResponse } from "~/services/catch-service";

/** Authenticated image downloads. Only a temporary, revocable object URL enters the DOM. */
export function useCatchPhoto(record?: CatchResponse) {
    const catchId = record?.id;
    const photoId = record?.photo?.id;
    const [revision, setRevision] = useState(0);
    const [result, setResult] = useState<{ key: string; url?: string; error?: string } | null>(null);
    const key = catchId && photoId ? `${catchId}:${photoId}:${revision}` : null;
    useEffect(() => {
        if (!key || !catchId) return;
        const controller = new AbortController();
        let url: string | undefined;
        getCatchPhoto(catchId, controller.signal).then((blob) => {
            if (controller.signal.aborted) return;
            url = URL.createObjectURL(blob);
            setResult({ key, url });
        }).catch(() => {
            if (!controller.signal.aborted) setResult({ key, error: "Не удалось загрузить фото." });
        });
        return () => {
            controller.abort();
            if (url) URL.revokeObjectURL(url);
        };
    }, [key, catchId]);
    const current = result?.key === key ? result : null;
    return {
        url: current?.url ?? null,
        error: current?.error,
        loading: Boolean(key && !current),
        retry: () => setRevision((value) => value + 1),
    };
}
