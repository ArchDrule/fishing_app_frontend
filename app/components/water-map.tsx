// app/components/water-map.tsx
import { useEffect, useRef, useState } from "react";
import { setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import Map, {
    Marker,
    NavigationControl,
    type MapRef,
} from "react-map-gl/maplibre";
import type { WaterbodyMapItem } from "~/data/types/lakes";
import type { MapBounds } from "~/services/water-body-service";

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
    selectedPosition,
    focusRequest,
    onSelect,
    onBoundsChange,
}: {
    lakes: WaterbodyMapItem[];
    selectedId?: string;
    selectedPosition?: WaterbodyMapItem["position"];
    focusRequest?: number;
    onSelect: (id: string) => void;
    onBoundsChange: (bounds: MapBounds) => void;
}) {
    const mapRef = useRef<MapRef>(null);
    const [mapReady, setMapReady] = useState(false);
    const lastFocus = useRef<{ id: string; request?: number } | null>(null);

    const reportBounds = () => {
        const bounds = mapRef.current?.getBounds();
        if (!bounds) return;
        onBoundsChange([
            bounds.getWest(),
            bounds.getSouth(),
            bounds.getEast(),
            bounds.getNorth(),
        ]);
    };

    const lat = selectedPosition?.lat;
    const lng = selectedPosition?.lng;

    useEffect(() => {
        if (!selectedId) {
            lastFocus.current = null;
            return;
        }
        // Новый список маркеров после moveend не должен снова запускать flyTo.
        if (!mapReady || lat == null || lng == null) return;
        if (lastFocus.current?.id === selectedId &&
            (focusRequest === undefined || lastFocus.current.request === focusRequest)) return;
        const map = mapRef.current;
        if (!map) return;
        lastFocus.current = { id: selectedId, request: focusRequest };
        map.flyTo({ center: [lng, lat], zoom: 12, duration: 800 });
    }, [mapReady, selectedId, lat, lng, focusRequest]);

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
            onMoveEnd={reportBounds}
            onResize={reportBounds}
            onLoad={(e) => {
                // прячем все слои, кроме воды, подписей и контуров зданий
                const map = e.target;
                setMapReady(true);
                reportBounds();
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
