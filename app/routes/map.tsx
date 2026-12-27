import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";

import type { Waterbody, WaterbodyMapItem, WaterbodySearchItem } from "~/data/types/lakes";
import { ApiError } from "~/services/api-client";
import { trackEvent } from "~/services/analytics-service";
import { getWaterBodies, getWaterBody, searchWaterBodies, type MapBounds } from "~/services/water-body-service";
import { SearchBox } from "~/components/search-box";
import { LakePanel } from "~/components/lake-panel";
import { CatchHistoryProvider } from "~/components/catch-history";

const WaterMap = lazy(() => import("~/components/water-map"));

type ListResult = {
    bounds: MapBounds;
    lakes: WaterbodyMapItem[];
    error?: string;
};
type CardResult = {
    id: string;
    lake?: Waterbody;
    error?: string;
};

type SearchResult = {
    query: string;
    items: WaterbodySearchItem[];
    error?: string;
};

function errorMessage(error: unknown, fallback: string) {
    return error instanceof ApiError ? error.message : fallback;
}

export function meta() {
    return [{ title: "Карта рыбака" }];
}

export default function MapRoute() {
    const [params, setParams] = useSearchParams();
    const selectedId = params.get("lake") ?? undefined;
    const [bounds, setBounds] = useState<MapBounds | null>(null);
    const [listResult, setListResult] = useState<ListResult | null>(null);
    const [cardResult, setCardResult] = useState<CardResult | null>(null);
    const [listRetry, setListRetry] = useState(0);
    const [cardRetry, setCardRetry] = useState(0);
    const [query, setQuery] = useState("");
    const [searchOpen, setSearchOpen] = useState(false);
    const [searchResult, setSearchResult] = useState<SearchResult | null>(null);
    const [searchRetry, setSearchRetry] = useState(0);
    const [selectionPreview, setSelectionPreview] = useState<WaterbodyMapItem | null>(null);
    const [focusTarget, setFocusTarget] = useState<{ id: string; request: number } | null>(null);
    const searchQuery = query.trim();
    const [mounted, setMounted] = useState(false);
    const [sheetExpanded, setSheetExpanded] = useState(Boolean(selectedId));
    const pointerStart = useRef<number | null>(null);
    const didDragHandle = useRef(false);

    const mapTracked = useRef(false);
    const viewedLake = useRef<string | undefined>(undefined);
    useEffect(() => {
        setMounted(true);
        if (!mapTracked.current) {
            mapTracked.current = true;
            trackEvent("MAP_OPENED");
        }
    }, []);
    useEffect(() => {
        if (!selectedId) viewedLake.current = undefined;
    }, [selectedId]);

    const onBoundsChange = useCallback((next: MapBounds) => {
        setBounds((previous) =>
            previous && previous.every((value, index) => value === next[index])
                ? previous
                : next,
        );
    }, []);

    useEffect(() => {
        if (!bounds) return;
        const controller = new AbortController();
        // moveend/resize могут прийти подряд: отправляем только последний запрос.
        const timeout = window.setTimeout(() => {
            getWaterBodies(bounds, controller.signal)
                .then((lakes) => {
                    if (!controller.signal.aborted) setListResult({ bounds, lakes });
                })
                .catch((error: unknown) => {
                    if (!controller.signal.aborted) {
                        setListResult({
                            bounds,
                            lakes: [],
                            error: errorMessage(error, "Не удалось загрузить водоёмы."),
                        });
                    }
                });
        }, 180);
        return () => {
            window.clearTimeout(timeout);
            controller.abort();
        };
    }, [bounds, listRetry]);

    useEffect(() => {
        if (!mounted || !selectedId) return;
        const controller = new AbortController();
        getWaterBody(selectedId, controller.signal)
            .then((lake) => {
                if (!controller.signal.aborted) {
                    setCardResult({ id: selectedId, lake });
                    if (viewedLake.current !== lake.id) {
                        viewedLake.current = lake.id;
                        trackEvent("WATER_BODY_VIEWED", lake.id);
                    }
                }
            })
            .catch((error: unknown) => {
                if (!controller.signal.aborted) {
                    setCardResult({
                        id: selectedId,
                        error: error instanceof ApiError && error.status === 404
                            ? "Водоём не найден или не опубликован."
                            : errorMessage(error, "Не удалось загрузить карточку водоёма."),
                    });
                }
            });
        return () => controller.abort();
    }, [mounted, selectedId, cardRetry]);

    useEffect(() => {
        if (!searchQuery) return;
        const controller = new AbortController();
        // Поиск не зависит от карты; запрос отправляется после паузы ввода.
        const timeout = window.setTimeout(() => {
            searchWaterBodies(searchQuery, controller.signal)
                .then((items) => {
                    if (!controller.signal.aborted) setSearchResult({ query: searchQuery, items });
                })
                .catch((error: unknown) => {
                    if (!controller.signal.aborted) {
                        setSearchResult({
                            query: searchQuery,
                            items: [],
                            error: errorMessage(error, "Не удалось выполнить поиск."),
                        });
                    }
                });
        }, 300);
        return () => {
            window.clearTimeout(timeout);
            controller.abort();
        };
    }, [searchQuery, searchRetry]);

    // Результаты старой области и старой карточки никогда не показываем как новые.
    const currentList = listResult?.bounds === bounds ? listResult : null;
    const lakes = useMemo(() => currentList?.lakes ?? [], [currentList]);
    const currentCard = cardResult?.id === selectedId ? cardResult : null;
    const selected = currentCard?.lake;
    const selectedPreview = selected
        ?? (selectionPreview?.id === selectedId ? selectionPreview : undefined)
        ?? lakes.find((lake) => lake.id === selectedId);
    const listLoading = Boolean(bounds && !currentList);
    const currentSearch = searchResult?.query === searchQuery ? searchResult : null;
    const searchLoading = Boolean(searchQuery && !currentSearch);

    const changeQuery = (value: string) => {
        if (value.trim() !== searchQuery) setSearchResult(null);
        setQuery(value);
        setSearchOpen(Boolean(value.trim()));
    };

    const select = (id?: string, preview?: WaterbodyMapItem) => {
        if (id !== selectedId) setCardResult(null);
        if (id) {
            setSelectionPreview(preview ?? lakes.find((lake) => lake.id === id) ?? null);
            setFocusTarget((previous) => ({ id, request: (previous?.request ?? 0) + 1 }));
        } else {
            setSelectionPreview(null);
            changeQuery("");
        }
        setParams(id ? { lake: id } : {}, { replace: true });
        setSearchOpen(false);
        setSheetExpanded(false);
    };

    const retrySearch = () => {
        setSearchResult(null);
        setSearchRetry((value) => value + 1);
    };

    const retryList = () => {
        setListResult(null);
        setListRetry((value) => value + 1);
    };
    const retryCard = () => {
        setCardResult(null);
        setCardRetry((value) => value + 1);
    };
    const selectFish = (fish: string) => {
        changeQuery(fish);
        setSheetExpanded(false);
    };

    const renderCard = () =>
        selected ? (
            <LakePanel
                key={selected.id}
                lake={selected}
                onClose={() => select(undefined)}
                onFishSelect={selectFish}
            />
        ) : (
            <CardStatus
                name={selectedPreview?.name}
                error={currentCard?.error}
                onRetry={retryCard}
                onClose={() => select(undefined)}
            />
        );

    const mobilePanel = (
        <section
            className={`mobile-lake-sheet fixed inset-x-0 bottom-0 z-30 flex flex-col overflow-hidden rounded-t-[22px] bg-white shadow-[0_-8px_32px_rgba(0,0,0,.16)] sm:hidden ${sheetExpanded ? "is-expanded" : "is-collapsed"}`}
            aria-label="Карточка водоёма"
        >
            <button
                type="button"
                className="flex h-7 shrink-0 touch-none items-center justify-center"
                aria-label={
                    sheetExpanded ? "Свернуть карточку" : "Развернуть карточку"
                }
                onClick={() => {
                    if (didDragHandle.current) {
                        didDragHandle.current = false;
                        return;
                    }
                    setSheetExpanded((value) => !value);
                }}
                onPointerDown={(event) => {
                    pointerStart.current = event.clientY;
                    event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerUp={(event) => {
                    if (pointerStart.current === null) return;
                    const delta = event.clientY - pointerStart.current;
                    if (Math.abs(delta) > 25) {
                        didDragHandle.current = true;
                        setSheetExpanded(delta < 0);
                    }
                    pointerStart.current = null;
                }}
            >
                <span className="h-1 w-10 rounded-full bg-neutral-400" />
            </button>
            {selectedId && sheetExpanded ? (
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                    {renderCard()}
                </div>
            ) : selectedId ? (
                <CollapsedSelectedPanel
                    name={selectedPreview?.name ?? (currentCard?.error ? "Не удалось загрузить водоём" : "Загрузка водоёма…")}
                    onOpen={() => setSheetExpanded(true)}
                    onClose={() => select(undefined)}
                />
            ) : (
                <EmptyMobilePanel />
            )}
        </section>
    );

    return (
        <CatchHistoryProvider lake={selected}>
        <div className="relative h-dvh w-full overflow-hidden bg-neutral-100">
            <div className="absolute inset-0">
                {mounted ? (
                    <Suspense fallback={<MapPlaceholder />}>
                        <WaterMap
                            lakes={lakes}
                            selectedId={selectedId}
                            selectedPosition={selectedPreview?.position}
                            focusRequest={focusTarget?.id === selectedId ? focusTarget?.request : undefined}
                            onSelect={select}
                            onBoundsChange={onBoundsChange}
                        />
                    </Suspense>
                ) : (
                    <MapPlaceholder />
                )}
            </div>

            <div
                className={`absolute left-3 right-3 top-3 z-20 sm:left-4 sm:top-4 sm:right-auto sm:w-80 ${sheetExpanded ? "max-sm:invisible max-sm:pointer-events-none" : ""}`}
            >
                <SearchBox
                    value={query}
                    onChange={changeQuery}
                    open={searchOpen}
                    onOpenChange={setSearchOpen}
                    results={currentSearch?.items ?? []}
                    loading={searchLoading}
                    error={currentSearch?.error}
                    onRetry={retrySearch}
                    onPick={(item) => {
                        select(item.id, item);
                        setSheetExpanded(true);
                    }}
                />
            </div>

            {bounds && (listLoading || currentList?.error || currentList?.lakes.length === 0) && (
                <div className="absolute left-3 right-3 top-16 z-10 rounded-xl bg-white px-3 py-2 text-xs text-neutral-600 shadow-md sm:left-4 sm:right-auto sm:w-80" role={currentList?.error ? "alert" : "status"}>
                    {listLoading ? (
                        <span className="flex items-center gap-2">
                            <span className="size-4 animate-spin rounded-full border-2 border-neutral-300 border-t-[#A14B4B]" />
                            Загрузка водоёмов…
                        </span>
                    ) : currentList?.error ? (
                        <div className="space-y-1">
                            <p>{currentList.error}</p>
                            <button type="button" onClick={retryList} className="font-semibold text-[#A14B4B]">Повторить</button>
                        </div>
                    ) : (
                        "В этой области нет опубликованных водоёмов."
                    )}
                </div>
            )}

            {selectedId && (
                <aside className="absolute inset-y-0 right-0 z-10 hidden w-96 overflow-y-auto bg-white shadow-xl sm:block">
                    {renderCard()}
                </aside>
            )}

            {mobilePanel}
        </div>
        </CatchHistoryProvider>
    );
}

function CardStatus({
    name,
    error,
    onRetry,
    onClose,
}: {
    name?: string;
    error?: string;
    onRetry: () => void;
    onClose: () => void;
}) {
    return (
        <div className="p-4">
            <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-neutral-900">{name ?? "Водоём"}</h2>
                <button type="button" onClick={onClose} aria-label="Закрыть" className="grid size-8 shrink-0 place-items-center rounded-lg bg-neutral-100 text-neutral-600">×</button>
            </div>
            {error ? (
                <div role="alert" className="space-y-3 rounded-xl border border-neutral-200 p-4 text-sm">
                    <p className="text-neutral-700">{error}</p>
                    <button type="button" onClick={onRetry} className="rounded-lg bg-[#E9A4A4] px-3 py-2 font-semibold text-neutral-900">Повторить</button>
                </div>
            ) : (
                <div role="status" className="flex items-center gap-3 rounded-xl bg-neutral-50 p-4 text-sm text-neutral-600">
                    <span className="size-5 animate-spin rounded-full border-2 border-neutral-300 border-t-[#A14B4B]" />
                    Загрузка карточки…
                </div>
            )}
        </div>
    );
}

function CollapsedSelectedPanel({
    name,
    onOpen,
    onClose,
}: {
    name: string;
    onOpen: () => void;
    onClose: () => void;
}) {
    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex items-center justify-between gap-3 px-4 pb-2">
                <button
                    type="button"
                    onClick={onOpen}
                    className="min-w-0 flex-1 text-left text-sm font-semibold text-neutral-800"
                >
                    {name}
                </button>
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Снять выбор водоёма"
                    className="grid size-8 shrink-0 place-items-center rounded-full bg-neutral-100 text-neutral-600"
                >
                    ×
                </button>
            </div>
            <nav className="mt-auto grid h-[68px] grid-cols-3 border-t border-neutral-100 bg-[#f0f0f3]">
                <HistoryAction label="Рыба рядом">
                    <svg
                        width="32"
                        height="32"
                        viewBox="0 0 40 40"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                    >
                        <path
                            d="M33.6326 3.03135C30.6535 3.17092 27.056 3.90868 24.4494 4.9123C19.0765 6.99264 15.6519 10.3358 13.4641 15.6463C12.6728 17.5672 11.948 20.4318 11.6554 22.8378C11.6022 23.2632 11.5424 23.6221 11.5291 23.6354C11.5158 23.6487 9.78687 23.7816 7.69223 23.9278C5.59093 24.0674 3.80883 24.2004 3.72903 24.2203C3.64258 24.2402 3.47634 24.3466 3.34335 24.4596C2.89782 24.8517 2.89117 25.5164 3.33005 25.8952C3.46969 26.0148 4.87277 26.6396 7.1802 27.61C7.1802 27.61 10.1814 28.5026 10.8176 29.1387C11.4537 29.7748 12.3869 32.8275 12.3869 32.8275C13.3644 35.1139 14.0294 36.5894 14.1358 36.7024C14.4682 37.048 15.0667 37.1012 15.4391 36.8087C15.8048 36.5229 15.8048 36.5163 16.0841 32.4087C16.2304 30.2819 16.3567 28.5073 16.3767 28.4674C16.39 28.4275 16.6161 28.3743 16.8887 28.3478C18.2918 28.2082 20.4396 27.7695 22.0954 27.2777C29.6561 25.0445 34.1512 20.1992 36.0929 12.2035C36.585 10.1697 36.8377 8.37511 36.964 5.96244C37.0571 4.14795 37.0172 3.90868 36.5717 3.45007C36.3722 3.24403 36.1661 3.10445 35.9932 3.05793C35.7472 2.99147 34.7231 2.97817 33.6326 3.03135ZM34.7238 5.66944C34.7038 5.90207 34.6706 6.43378 34.6507 6.85251C34.6041 7.8229 34.3674 9.37481 34.0258 10.6498C33.6841 11.9248 33.4406 12.797 33.3674 12.8701C33.3142 12.9299 32.5088 12.5092 31.8904 12.1503C29.7359 10.8742 28.2582 9.12486 27.3206 6.81188L27.1477 6.39981L27.4935 6.30675C28.87 5.92126 29.5371 5.73591 30.8936 5.5498C31.9575 5.41023 33.5003 5.2773 34.2051 5.26401L34.757 5.25736L34.7238 5.66944ZM25.3187 7.86128C26.6287 11.0383 28.802 13.2868 31.9008 14.5829C32.3064 14.7557 32.6655 14.9152 32.6921 14.9418C32.7187 14.9618 32.6123 15.2874 32.4527 15.653C31.2158 18.5641 29.3841 20.4698 27.0035 22.1248C24.1109 24.1387 20.6709 25.5045 16.1758 25.9498C15.2382 26.0429 14.7675 26.6463 14.568 27.0517C14.4416 27.3109 14.4084 27.6033 14.282 29.5375C14.2022 30.7405 14.1357 30.6248 14.1291 30.6381C14.1158 30.6447 14.1238 30.4531 13.6517 29.3498C13.1796 28.2465 12.9255 27.5408 12.5877 27.203C12.25 26.8652 11.5703 26.7245 10.5795 26.3057C9.5821 25.887 9.37576 25.9151 9.37576 25.8952C9.37576 25.8753 9.34134 25.8088 10.5316 25.729C12.1409 25.6227 12.7593 25.5562 12.9255 25.4765C13.3112 25.2904 14.036 25.0179 14.1358 24.0342C14.5214 20.2922 15.12 17.2481 16.5497 14.5829C18.3451 11.2397 20.5642 9.17064 24.2614 7.52231C24.6072 7.36279 25.0542 7.24316 25.1008 7.24981C25.1473 7.25645 25.1791 7.52896 25.3187 7.86128Z"
                            fill="black"
                        />
                        <path
                            d="M30.7855 7.18481C30.3083 7.43653 29.9428 8.12123 30.0139 8.65489C30.0951 9.31944 30.6433 9.88331 31.3134 9.984C31.8515 10.0746 32.5114 9.73227 32.7957 9.22882C33.547 7.90978 32.1358 6.47997 30.7855 7.18481Z"
                            fill="black"
                        />
                    </svg>
                </HistoryAction>
                <HistoryAction label="История" active>
                    <svg
                        width="32"
                        height="32"
                        viewBox="0 0 40 40"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                    >
                        <mask
                            id="mask0_6_1509"
                            maskUnits="userSpaceOnUse"
                            x="0"
                            y="0"
                            width="40"
                            height="40"
                        >
                            <rect width="40" height="40" fill="#D9D9D9" />
                        </mask>
                        <g mask="url(#mask0_6_1509)">
                            <path
                                d="M20 35C16.1667 35 12.8264 33.7292 9.97917 31.1875C7.13194 28.6458 5.5 25.4722 5.08333 21.6667H8.5C8.88889 24.5556 10.1736 26.9444 12.3542 28.8333C14.5347 30.7222 17.0833 31.6667 20 31.6667C23.25 31.6667 26.0069 30.5347 28.2708 28.2708C30.5347 26.0069 31.6667 23.25 31.6667 20C31.6667 16.75 30.5347 13.9931 28.2708 11.7292C26.0069 9.46528 23.25 8.33333 20 8.33333C18.0833 8.33333 16.2917 8.77778 14.625 9.66667C12.9583 10.5556 11.5556 11.7778 10.4167 13.3333H15V16.6667H5V6.66667H8.33333V10.5833C9.75 8.80556 11.4792 7.43056 13.5208 6.45833C15.5625 5.48611 17.7222 5 20 5C22.0833 5 24.0347 5.39583 25.8542 6.1875C27.6736 6.97917 29.2569 8.04861 30.6042 9.39583C31.9514 10.7431 33.0208 12.3264 33.8125 14.1458C34.6042 15.9653 35 17.9167 35 20C35 22.0833 34.6042 24.0347 33.8125 25.8542C33.0208 27.6736 31.9514 29.2569 30.6042 30.6042C29.2569 31.9514 27.6736 33.0208 25.8542 33.8125C24.0347 34.6042 22.0833 35 20 35ZM24.6667 27L18.3333 20.6667V11.6667H21.6667V19.3333L27 24.6667L24.6667 27Z"
                                fill="#1C1B1F"
                            />
                        </g>
                    </svg>
                </HistoryAction>
                <HistoryAction label="Дневник">
                    <svg
                        width="32"
                        height="32"
                        viewBox="0 0 40 40"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                    >
                        <mask
                            id="mask0_6_1514"
                            maskUnits="userSpaceOnUse"
                            x="0"
                            y="0"
                            width="40"
                            height="40"
                        >
                            <rect width="40" height="40" fill="#D9D9D9" />
                        </mask>
                        <g mask="url(#mask0_6_1514)">
                            <path
                                d="M12.25 26C13.425 26 14.5687 26.1313 15.6812 26.3937C16.7937 26.6562 17.9 27.05 19 27.575V12.8C17.975 12.2 16.8875 11.75 15.7375 11.45C14.5875 11.15 13.425 11 12.25 11C11.35 11 10.4563 11.0875 9.56875 11.2625C8.68125 11.4375 7.825 11.7 7 12.05V26.9C7.875 26.6 8.74375 26.375 9.60625 26.225C10.4688 26.075 11.35 26 12.25 26ZM22 27.575C23.1 27.05 24.2063 26.6562 25.3188 26.3937C26.4313 26.1313 27.575 26 28.75 26C29.65 26 30.5313 26.075 31.3938 26.225C32.2563 26.375 33.125 26.6 34 26.9V12.05C33.175 11.7 32.3188 11.4375 31.4313 11.2625C30.5438 11.0875 29.65 11 28.75 11C27.575 11 26.4125 11.15 25.2625 11.45C24.1125 11.75 23.025 12.2 22 12.8V27.575ZM20.5 32C19.3 31.05 18 30.3125 16.6 29.7875C15.2 29.2625 13.75 29 12.25 29C11.2 29 10.1687 29.1375 9.15625 29.4125C8.14375 29.6875 7.175 30.075 6.25 30.575C5.725 30.85 5.21875 30.8375 4.73125 30.5375C4.24375 30.2375 4 29.8 4 29.225V11.15C4 10.875 4.06875 10.6125 4.20625 10.3625C4.34375 10.1125 4.55 9.925 4.825 9.8C5.975 9.2 7.175 8.75 8.425 8.45C9.675 8.15 10.95 8 12.25 8C13.7 8 15.1188 8.1875 16.5063 8.5625C17.8938 8.9375 19.225 9.5 20.5 10.25C21.775 9.5 23.1063 8.9375 24.4938 8.5625C25.8813 8.1875 27.3 8 28.75 8C30.05 8 31.325 8.15 32.575 8.45C33.825 8.75 35.025 9.2 36.175 9.8C36.45 9.925 36.6562 10.1125 36.7938 10.3625C36.9313 10.6125 37 10.875 37 11.15V29.225C37 29.8 36.7563 30.2375 36.2688 30.5375C35.7813 30.8375 35.275 30.85 34.75 30.575C33.825 30.075 32.8563 29.6875 31.8438 29.4125C30.8312 29.1375 29.8 29 28.75 29C27.25 29 25.8 29.2625 24.4 29.7875C23 30.3125 21.7 31.05 20.5 32Z"
                                fill="#1C1B1F"
                            />
                        </g>
                    </svg>
                </HistoryAction>
            </nav>
            <div className="flex h-5 items-center justify-center bg-[#f0f0f3]">
                <span className="h-1 w-28 rounded-full bg-neutral-900" />
            </div>
        </div>
    );
}

function EmptyMobilePanel() {
    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex items-center justify-between px-4 pb-2">
                <h2 className="text-sm font-semibold text-neutral-800">
                    Ваша история
                </h2>
                <span
                    className="grid size-8 place-items-center rounded-full bg-neutral-100 text-neutral-500"
                    aria-hidden="true"
                >
                    <svg
                        viewBox="0 0 24 24"
                        className="size-4"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                    >
                        <circle cx="11" cy="11" r="7" />
                        <path d="m20 20-4-4" />
                    </svg>
                </span>
            </div>
            <nav className="mt-auto grid h-[68px] grid-cols-3 border-t border-neutral-100 bg-[#f0f0f3]">
                <HistoryAction label="Рыба рядом">
                    <svg
                        width="32"
                        height="32"
                        viewBox="0 0 40 40"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                    >
                        <path
                            d="M33.6326 3.03135C30.6535 3.17092 27.056 3.90868 24.4494 4.9123C19.0765 6.99264 15.6519 10.3358 13.4641 15.6463C12.6728 17.5672 11.948 20.4318 11.6554 22.8378C11.6022 23.2632 11.5424 23.6221 11.5291 23.6354C11.5158 23.6487 9.78687 23.7816 7.69223 23.9278C5.59093 24.0674 3.80883 24.2004 3.72903 24.2203C3.64258 24.2402 3.47634 24.3466 3.34335 24.4596C2.89782 24.8517 2.89117 25.5164 3.33005 25.8952C3.46969 26.0148 4.87277 26.6396 7.1802 27.61C7.1802 27.61 10.1814 28.5026 10.8176 29.1387C11.4537 29.7748 12.3869 32.8275 12.3869 32.8275C13.3644 35.1139 14.0294 36.5894 14.1358 36.7024C14.4682 37.048 15.0667 37.1012 15.4391 36.8087C15.8048 36.5229 15.8048 36.5163 16.0841 32.4087C16.2304 30.2819 16.3567 28.5073 16.3767 28.4674C16.39 28.4275 16.6161 28.3743 16.8887 28.3478C18.2918 28.2082 20.4396 27.7695 22.0954 27.2777C29.6561 25.0445 34.1512 20.1992 36.0929 12.2035C36.585 10.1697 36.8377 8.37511 36.964 5.96244C37.0571 4.14795 37.0172 3.90868 36.5717 3.45007C36.3722 3.24403 36.1661 3.10445 35.9932 3.05793C35.7472 2.99147 34.7231 2.97817 33.6326 3.03135ZM34.7238 5.66944C34.7038 5.90207 34.6706 6.43378 34.6507 6.85251C34.6041 7.8229 34.3674 9.37481 34.0258 10.6498C33.6841 11.9248 33.4406 12.797 33.3674 12.8701C33.3142 12.9299 32.5088 12.5092 31.8904 12.1503C29.7359 10.8742 28.2582 9.12486 27.3206 6.81188L27.1477 6.39981L27.4935 6.30675C28.87 5.92126 29.5371 5.73591 30.8936 5.5498C31.9575 5.41023 33.5003 5.2773 34.2051 5.26401L34.757 5.25736L34.7238 5.66944ZM25.3187 7.86128C26.6287 11.0383 28.802 13.2868 31.9008 14.5829C32.3064 14.7557 32.6655 14.9152 32.6921 14.9418C32.7187 14.9618 32.6123 15.2874 32.4527 15.653C31.2158 18.5641 29.3841 20.4698 27.0035 22.1248C24.1109 24.1387 20.6709 25.5045 16.1758 25.9498C15.2382 26.0429 14.7675 26.6463 14.568 27.0517C14.4416 27.3109 14.4084 27.6033 14.282 29.5375C14.2022 30.7405 14.1357 30.6248 14.1291 30.6381C14.1158 30.6447 14.1238 30.4531 13.6517 29.3498C13.1796 28.2465 12.9255 27.5408 12.5877 27.203C12.25 26.8652 11.5703 26.7245 10.5795 26.3057C9.5821 25.887 9.37576 25.9151 9.37576 25.8952C9.37576 25.8753 9.34134 25.8088 10.5316 25.729C12.1409 25.6227 12.7593 25.5562 12.9255 25.4765C13.3112 25.2904 14.036 25.0179 14.1358 24.0342C14.5214 20.2922 15.12 17.2481 16.5497 14.5829C18.3451 11.2397 20.5642 9.17064 24.2614 7.52231C24.6072 7.36279 25.0542 7.24316 25.1008 7.24981C25.1473 7.25645 25.1791 7.52896 25.3187 7.86128Z"
                            fill="black"
                        />
                        <path
                            d="M30.7855 7.18481C30.3083 7.43653 29.9428 8.12123 30.0139 8.65489C30.0951 9.31944 30.6433 9.88331 31.3134 9.984C31.8515 10.0746 32.5114 9.73227 32.7957 9.22882C33.547 7.90978 32.1358 6.47997 30.7855 7.18481Z"
                            fill="black"
                        />
                    </svg>
                </HistoryAction>
                <HistoryAction label="История" active>
                    <svg
                        width="32"
                        height="32"
                        viewBox="0 0 40 40"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                    >
                        <mask
                            id="mask0_6_1509"
                            maskUnits="userSpaceOnUse"
                            x="0"
                            y="0"
                            width="40"
                            height="40"
                        >
                            <rect width="40" height="40" fill="#D9D9D9" />
                        </mask>
                        <g mask="url(#mask0_6_1509)">
                            <path
                                d="M20 35C16.1667 35 12.8264 33.7292 9.97917 31.1875C7.13194 28.6458 5.5 25.4722 5.08333 21.6667H8.5C8.88889 24.5556 10.1736 26.9444 12.3542 28.8333C14.5347 30.7222 17.0833 31.6667 20 31.6667C23.25 31.6667 26.0069 30.5347 28.2708 28.2708C30.5347 26.0069 31.6667 23.25 31.6667 20C31.6667 16.75 30.5347 13.9931 28.2708 11.7292C26.0069 9.46528 23.25 8.33333 20 8.33333C18.0833 8.33333 16.2917 8.77778 14.625 9.66667C12.9583 10.5556 11.5556 11.7778 10.4167 13.3333H15V16.6667H5V6.66667H8.33333V10.5833C9.75 8.80556 11.4792 7.43056 13.5208 6.45833C15.5625 5.48611 17.7222 5 20 5C22.0833 5 24.0347 5.39583 25.8542 6.1875C27.6736 6.97917 29.2569 8.04861 30.6042 9.39583C31.9514 10.7431 33.0208 12.3264 33.8125 14.1458C34.6042 15.9653 35 17.9167 35 20C35 22.0833 34.6042 24.0347 33.8125 25.8542C33.0208 27.6736 31.9514 29.2569 30.6042 30.6042C29.2569 31.9514 27.6736 33.0208 25.8542 33.8125C24.0347 34.6042 22.0833 35 20 35ZM24.6667 27L18.3333 20.6667V11.6667H21.6667V19.3333L27 24.6667L24.6667 27Z"
                                fill="#1C1B1F"
                            />
                        </g>
                    </svg>
                </HistoryAction>
                <HistoryAction label="Дневник">
                    <svg
                        width="32"
                        height="32"
                        viewBox="0 0 40 40"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                    >
                        <mask
                            id="mask0_6_1514"
                            maskUnits="userSpaceOnUse"
                            x="0"
                            y="0"
                            width="40"
                            height="40"
                        >
                            <rect width="40" height="40" fill="#D9D9D9" />
                        </mask>
                        <g mask="url(#mask0_6_1514)">
                            <path
                                d="M12.25 26C13.425 26 14.5687 26.1313 15.6812 26.3937C16.7937 26.6562 17.9 27.05 19 27.575V12.8C17.975 12.2 16.8875 11.75 15.7375 11.45C14.5875 11.15 13.425 11 12.25 11C11.35 11 10.4563 11.0875 9.56875 11.2625C8.68125 11.4375 7.825 11.7 7 12.05V26.9C7.875 26.6 8.74375 26.375 9.60625 26.225C10.4688 26.075 11.35 26 12.25 26ZM22 27.575C23.1 27.05 24.2063 26.6562 25.3188 26.3937C26.4313 26.1313 27.575 26 28.75 26C29.65 26 30.5313 26.075 31.3938 26.225C32.2563 26.375 33.125 26.6 34 26.9V12.05C33.175 11.7 32.3188 11.4375 31.4313 11.2625C30.5438 11.0875 29.65 11 28.75 11C27.575 11 26.4125 11.15 25.2625 11.45C24.1125 11.75 23.025 12.2 22 12.8V27.575ZM20.5 32C19.3 31.05 18 30.3125 16.6 29.7875C15.2 29.2625 13.75 29 12.25 29C11.2 29 10.1687 29.1375 9.15625 29.4125C8.14375 29.6875 7.175 30.075 6.25 30.575C5.725 30.85 5.21875 30.8375 4.73125 30.5375C4.24375 30.2375 4 29.8 4 29.225V11.15C4 10.875 4.06875 10.6125 4.20625 10.3625C4.34375 10.1125 4.55 9.925 4.825 9.8C5.975 9.2 7.175 8.75 8.425 8.45C9.675 8.15 10.95 8 12.25 8C13.7 8 15.1188 8.1875 16.5063 8.5625C17.8938 8.9375 19.225 9.5 20.5 10.25C21.775 9.5 23.1063 8.9375 24.4938 8.5625C25.8813 8.1875 27.3 8 28.75 8C30.05 8 31.325 8.15 32.575 8.45C33.825 8.75 35.025 9.2 36.175 9.8C36.45 9.925 36.6562 10.1125 36.7938 10.3625C36.9313 10.6125 37 10.875 37 11.15V29.225C37 29.8 36.7563 30.2375 36.2688 30.5375C35.7813 30.8375 35.275 30.85 34.75 30.575C33.825 30.075 32.8563 29.6875 31.8438 29.4125C30.8312 29.1375 29.8 29 28.75 29C27.25 29 25.8 29.2625 24.4 29.7875C23 30.3125 21.7 31.05 20.5 32Z"
                                fill="#1C1B1F"
                            />
                        </g>
                    </svg>
                </HistoryAction>
            </nav>
            <div className="flex h-5 items-center justify-center bg-[#f0f0f3]">
                <span className="h-1 w-28 rounded-full bg-neutral-900" />
            </div>
        </div>
    );
}

function HistoryAction({
    label,
    active = false,
    children,
}: {
    label: string;
    active?: boolean;
    children: React.ReactNode;
}) {
    return (
        <button
            type="button"
            className={`flex flex-col items-center justify-center gap-1 text-[10px] ${active ? "text-neutral-900" : "text-neutral-600"}`}
        >
            <span
                className={`grid size-9 place-items-center rounded-full text-xl ${active ? "bg-[#e9a4a4]" : ""}`}
            >
                {children}
            </span>
            {label}
        </button>
    );
}

function MapPlaceholder() {
    return (
        <div className="grid h-full w-full place-items-center bg-[#E9A4A4] text-sm text-neutral-500">
            Загрузка карты…
        </div>
    );
}
