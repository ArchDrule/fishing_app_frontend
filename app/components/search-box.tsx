// app/components/search-box.tsx
import { useRef } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Link } from "react-router";
import type { WaterbodySearchItem } from "~/data/types/lakes";
import { WATER_BODY_SEARCH_LIMIT, WATER_BODY_SEARCH_MAX_LENGTH } from "~/services/water-body-service";

export function SearchBox({
    value,
    onChange,
    results,
    open,
    onOpenChange,
    loading = false,
    error,
    onRetry,
    onPick,
}: {
    value: string;
    onChange: (value: string) => void;
    results: WaterbodySearchItem[];
    open: boolean;
    onOpenChange: (open: boolean) => void;
    loading?: boolean;
    error?: string;
    onRetry: () => void;
    onPick: (item: WaterbodySearchItem) => void;
}) {
    const inputRef = useRef<HTMLInputElement>(null);
    const hasQuery = value.trim().length > 0;

    const pick = (item: WaterbodySearchItem) => {
        onPick(item);
        onOpenChange(false);
    };

    return (
        <Popover.Root open={open && hasQuery} onOpenChange={onOpenChange}>
            <Popover.Anchor asChild>
                <div className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 shadow-lg ring-1 ring-black/5">
                    <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        className="size-4 shrink-0 text-neutral-400"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                    >
                        <circle cx="11" cy="11" r="7" />
                        <path d="m20 20-3.5-3.5" />
                    </svg>

                    <input
                        ref={inputRef}
                        type="search"
                        value={value}
                        placeholder="Водоём, район, рыба…"
                        maxLength={WATER_BODY_SEARCH_MAX_LENGTH}
                        aria-label="Поиск водоемов"
                        className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-neutral-400"
                        onChange={(e) => onChange(e.target.value)}
                        onFocus={() => onOpenChange(true)}
                        onClick={() => onOpenChange(true)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter" && open && !loading && !error && results[0]) {
                                e.preventDefault();
                                pick(results[0]);
                            }
                            if (e.key === "Escape") onOpenChange(false);
                        }}
                    />
                    <Link
                        to="/login"
                        aria-label="Авторизация"
                        title="Войти"
                        className="grid size-8 shrink-0 place-items-center rounded-full text-neutral-600 hover:bg-neutral-100"
                    >
                        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                            <circle cx="12" cy="8" r="3.5" />
                            <path d="M5 20c.7-3.5 3.1-5.3 7-5.3s6.3 1.8 7 5.3" />
                        </svg>
                    </Link>
                </div>
            </Popover.Anchor>

            <Popover.Portal>
                <Popover.Content
                    align="start"
                    sideOffset={6}
                    // не уводим фокус из поля ввода, пока пользователь печатает
                    onOpenAutoFocus={(e) => e.preventDefault()}
                    onCloseAutoFocus={(e) => e.preventDefault()}
                    onInteractOutside={(e) => {
                        if (e.target === inputRef.current) e.preventDefault();
                    }}
                    className="z-50 max-h-80 w-[var(--radix-popover-trigger-width)] overflow-y-auto rounded-xl bg-white p-1 shadow-xl ring-1 ring-black/5"
                >
                    {loading ? (
                        <p role="status" className="px-3 py-4 text-center text-sm text-neutral-500">
                            Поиск водоёмов…
                        </p>
                    ) : error ? (
                        <div role="alert" className="space-y-2 px-3 py-4 text-center text-sm text-neutral-500">
                            <p>{error}</p>
                            <button type="button" onClick={onRetry} className="font-semibold text-[#A14B4B]">Повторить</button>
                        </div>
                    ) : results.length === 0 ? (
                        <p className="px-3 py-4 text-center text-sm text-neutral-500">
                            Ничего не найдено
                        </p>
                    ) : (
                        <ul>
                            {results.map((lake) => (
                                <li key={lake.id}>
                                    <button
                                        type="button"
                                        onClick={() => pick(lake)}
                                        className="flex w-full flex-col gap-1 rounded-lg px-3 py-2 text-left hover:bg-[#E9A4A4] focus-visible:bg-[#E9A4A4] focus-visible:outline-none"
                                    >
                                        <span className="text-sm font-medium text-neutral-900">
                                            {lake.name}
                                        </span>
                                        <span className="text-xs text-neutral-500">
                                            {lake.type}
                                        </span>
                                        {lake.address && (
                                            <span className="text-xs text-neutral-500">{lake.address}</span>
                                        )}
                                        {lake.fish.length > 0 && (
                                            <span className="line-clamp-2 text-xs text-neutral-600">Рыба: {lake.fish.join(", ")}</span>
                                        )}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}

                    <p className="px-3 py-2 text-xs text-neutral-400">
                        Поиск по всему справочнику водоёмов.
                    </p>
                    {!loading && !error && results.length === WATER_BODY_SEARCH_LIMIT && (
                        <p className="px-3 py-2 text-center text-xs text-neutral-400">
                            Показано до {WATER_BODY_SEARCH_LIMIT} результатов. Уточните запрос, если нужного водоёма нет.
                        </p>
                    )}
                </Popover.Content>
            </Popover.Portal>
        </Popover.Root>
    );
}
