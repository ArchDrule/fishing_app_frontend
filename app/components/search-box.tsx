// app/components/search-box.tsx
import { useEffect, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Link } from "react-router";
import type { Waterbody } from "~/data/types/lakes";

const MAX_RESULTS = 8;

export function SearchBox({
    value,
    onChange,
    results,
    onPick,
}: {
    value: string;
    onChange: (value: string) => void;
    results: Waterbody[];
    onPick: (id: string) => void;
}) {
    const [open, setOpen] = useState(false);

    const hasQuery = value.trim().length > 0;
    const shown = results.slice(0, MAX_RESULTS);

    useEffect(() => {
        if (hasQuery) setOpen(true);
    }, [value, hasQuery]);

    const pick = (id: string) => {
        onPick(id);
        setOpen(false);
    };

    return (
        <Popover.Root open={open && hasQuery} onOpenChange={setOpen}>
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
                        type="search"
                        value={value}
                        placeholder="Водоем, рыба, адрес…"
                        aria-label="Поиск водоемов"
                        className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-neutral-400"
                        onChange={(e) => {
                            onChange(e.target.value);
                            setOpen(true);
                        }}
                        onFocus={() => setOpen(true)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter" && shown[0])
                                pick(shown[0].id);
                            if (e.key === "Escape") setOpen(false);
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
                    className="z-50 max-h-80 w-[var(--radix-popover-trigger-width)] overflow-y-auto rounded-xl bg-white p-1 shadow-xl ring-1 ring-black/5"
                >
                    {shown.length === 0 ? (
                        <p className="px-3 py-4 text-center text-sm text-neutral-500">
                            Ничего не найдено
                        </p>
                    ) : (
                        <ul>
                            {shown.map((lake) => (
                                <li key={lake.id}>
                                    <button
                                        type="button"
                                        onClick={() => pick(lake.id)}
                                        className="flex w-full flex-col gap-1 rounded-lg px-3 py-2 text-left hover:bg-bg-[#E9A4A4] focus-visible:bg-bg-[#E9A4A4] focus-visible:outline-none"
                                    >
                                        <span className="text-sm font-medium text-neutral-900">
                                            {lake.name}
                                        </span>
                                        <span className="text-xs text-neutral-500">
                                            {lake.address}
                                        </span>
                                        <span className="flex flex-wrap gap-1">
                                            {lake.fish.slice(0, 4).map((f) => (
                                                <span
                                                    key={f}
                                                    className="rounded-full bg-[#E9A4A4] px-2 py-0.5 text-[11px] "
                                                >
                                                    {f}
                                                </span>
                                            ))}
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}

                    {results.length > MAX_RESULTS && (
                        <p className="px-3 py-2 text-center text-xs text-neutral-400">
                            Показаны первые {MAX_RESULTS} из {results.length}
                        </p>
                    )}
                </Popover.Content>
            </Popover.Portal>
        </Popover.Root>
    );
}
