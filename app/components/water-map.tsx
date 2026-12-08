// app/components/water-map.tsx
import { useEffect, useRef } from "react";
import { setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import Map, {
    Marker,
    NavigationControl,
    type MapRef,
} from "react-map-gl/maplibre";
import type { Waterbody } from "~/data/types/lakes";

// MapLibre GL 6 поставляет worker отдельным ESM-файлом.
// Vite должен явно собрать его и передать итоговый URL MapLibre.
// Этот модуль загружается только на клиенте вместе с лениво подключаемой картой.
setWorkerUrl(workerUrl);

// Сохраняем воду, её названия, населённые пункты и контуры зданий.
// Остальные слои (дороги, POI, транспорт и т. п.) скрываем.
const KEEP_SOURCE_LAYERS = new Set([
    "water",
    "waterway",
    "water_name",
    "place",
    "building",
]);

export default function WaterMap({
    lakes,
    selectedId,
    onSelect,
}: {
    lakes: Waterbody[];
    selectedId?: string;
    onSelect: (id: string) => void;
}) {
    const mapRef = useRef<MapRef>(null);

    useEffect(() => {
        const lake = lakes.find((l) => l.id === selectedId);
        if (lake) {
            mapRef.current?.flyTo({
                center: [lake.position.lng, lake.position.lat],
                zoom: 12,
                duration: 800,
            });
        }
    }, [selectedId, lakes]);

    return (
        <Map
            ref={mapRef}
            initialViewState={{ longitude: 61.05, latitude: 55.56, zoom: 7 }}
            minZoom={5}
            maxZoom={17}
            dragRotate={false}
            pitchWithRotate={false}
            mapStyle="https://tiles.openfreemap.org/styles/liberty"
            style={{ width: "100%", height: "100%" }}
            onError={(event) => {
                console.error("[Карта рыбака] Ошибка MapLibre:", event.error);
            }}
            onLoad={(e) => {
                // прячем все слои, кроме воды, подписей и контуров зданий
                const map = e.target;
                for (const layer of map.getStyle().layers) {
                    if (layer.type === "background") continue;
                    const sourceLayer = (layer as { "source-layer"?: string })[
                        "source-layer"
                    ];
                    if (!sourceLayer || !KEEP_SOURCE_LAYERS.has(sourceLayer)) {
                        map.setLayoutProperty(layer.id, "visibility", "none");
                    }
                }
            }}
        >
            <NavigationControl position="bottom-left" showCompass={false} />

            {lakes.map((l) => (
                <Marker
                    key={l.id}
                    longitude={l.position.lng}
                    latitude={l.position.lat}
                    anchor="bottom"
                    onClick={(e) => {
                        e.originalEvent.stopPropagation();
                        onSelect(l.id);
                    }}
                >
                    {/* любой свой JSX */}
                    <button
                        className={`size-4 rounded-full border-2 border-white shadow ${
                            l.id === selectedId ? "bg-amber-500" : "bg-red-500"
                        }`}
                        aria-label={l.name}
                    />
                </Marker>
            ))}
        </Map>
    );
}
