// app/routes/map.tsx
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";

import { lakes, getLakeById } from "~/data/types/lakes";
import { SearchBox } from "~/components/search-box";
import { LakePanel } from "~/components/lake-panel";

// maplibre-gl обращается к window, поэтому карту грузим только на клиенте
const WaterMap = lazy(() => import("~/components/water-map"));

export function meta() {
    return [{ title: "Карта рыбака" }];
}

export default function MapRoute() {
    const [params, setParams] = useSearchParams();
    const selectedId = params.get("lake") ?? undefined;
    const selected = getLakeById(selectedId);

    const [query, setQuery] = useState("");

    // рендерим карту только после монтирования (иначе SSR упадёт)
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);

    // поиск по названию, адресу, типу и виду рыбы
    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return lakes;
        return lakes.filter((lake) =>
            [
                lake.name,
                lake.type,
                lake.address,
                lake.description,
                lake.bottom,
                lake.shoreline,
                lake.access,
                ...lake.fish,
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase()
                .includes(q),
        );
    }, [query]);

    const select = (id?: string) => {
        setParams(id ? { lake: id } : {}, { replace: true });
    };

    return (
        <div className="relative h-dvh w-full overflow-hidden">
            {/* Карта на весь экран */}
            <div className="absolute inset-0">
                {mounted ? (
                    <Suspense fallback={<MapPlaceholder />}>
                        <WaterMap
                            lakes={filtered}
                            selectedId={selectedId}
                            onSelect={select}
                        />
                    </Suspense>
                ) : (
                    <MapPlaceholder />
                )}
            </div>

            {/* Поиск поверх карты */}
            <div className="absolute left-4 top-4 z-10 w-80 max-w-[calc(100%-2rem)]">
                <SearchBox
                    value={query}
                    onChange={setQuery}
                    results={filtered}
                    onPick={(id) => select(id)}
                />
            </div>

            {/* Панель выбранного водоема */}
            {selected && (
                <aside className="absolute inset-y-0 right-0 z-10 w-full overflow-y-auto bg-white shadow-xl sm:w-96">
                    <LakePanel
                        lake={selected}
                        onClose={() => select(undefined)}
                        onFishSelect={(fish) => setQuery(fish)}
                    />
                </aside>
            )}
        </div>
    );
}

function MapPlaceholder() {
    return (
        <div className="grid h-full w-full place-items-center bg-[#E9A4A4] text-sm text-neutral-500">
            Загрузка карты…
        </div>
    );
}
