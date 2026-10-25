// app/components/water-map.tsx
import { useEffect, useRef } from "react";
import Map, {
    Marker,
    NavigationControl,
    type MapRef,
} from "react-map-gl/maplibre";
import type { Waterbody } from "~/data/types/lakes";

// слои схемы OpenMapTiles, которые оставляем
const KEEP = new Set(["water", "waterway", "water_name", "place"]);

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
                zoom: 11,
                duration: 800,
            });
        }
    }, [selectedId, lakes]);

    return (
        <Map
            ref={mapRef}
            initialViewState={{ longitude: 60.6, latitude: 56.84, zoom: 7 }}
            minZoom={5}
            maxZoom={17}
            dragRotate={false}
            pitchWithRotate={false}
            mapStyle="https://tiles.openfreemap.org/styles/liberty"
            style={{ width: "100%", height: "100%" }}
            onLoad={(e) => {
                // прячем всё, кроме воды и названий населённых пунктов
                const map = e.target;
                for (const layer of map.getStyle().layers) {
                    if (layer.type === "background") continue;
                    const src = (layer as { "source-layer"?: string })["source-layer"];
                    if (!src || !KEEP.has(src)) {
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
                        className={`size-4 rounded-full border-2 border-white shadow ${l.id === selectedId ? "bg-amber-500" : "bg-sky-600"
                            }`}
                        aria-label={l.name}
                    />
                </Marker>
            ))}
        </Map>
    );
}
