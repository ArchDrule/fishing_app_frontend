import { createContext, useCallback, useContext, useEffect, useState, useRef, type ReactNode } from "react";
import { Link } from "react-router";
import { DropdownMenu } from "radix-ui";
import { useAuth } from "~/contexts/auth-context";
import type { Waterbody } from "~/data/types/lakes";
import { trackEvent } from "~/services/analytics-service";
import { getCatches, type CatchResponse } from "~/services/catch-service";
import { fishName, formatCatchDate, formatCatchWeather } from "~/services/catch-form";
import { CatchDialog, catchErrorMessage, RequestError, Spinner, type CatchDialogAction } from "./catch-dialogs";
import { useCatchPhoto } from "./catch-photo";

type HistoryContext = {
    authenticated: boolean;
    records: CatchResponse[];
    loading: boolean;
    busy: boolean;
    error: string;
    notice: string;
    retry: () => void;
    open: (action: CatchDialogAction) => void;
};

const HistoryContext = createContext<HistoryContext | null>(null);

function sortCatches(records: CatchResponse[]) {
    return [...records].sort((a, b) => (Date.parse(b.caughtAt) - Date.parse(a.caughtAt))
        || (Date.parse(b.createdAt) - Date.parse(a.createdAt)) || a.id.localeCompare(b.id));
}

function upsert(records: CatchResponse[], record: CatchResponse): CatchResponse[] {
    return sortCatches([...records.filter((item) => item.id !== record.id), record]);
}

/** One store and one modal for all four tabs and both responsive versions of LakePanel. */
export function CatchHistoryProvider({ lake, children }: { lake?: Waterbody; children: ReactNode }) {
    const { user, accessToken, isAuthenticated } = useAuth();
    return <CatchHistoryStore key={isAuthenticated ? `${user?.id}:${accessToken}` : "guest"} lake={lake}
        userId={isAuthenticated ? user?.id : undefined}>
        {children}
    </CatchHistoryStore>;
}

function CatchHistoryStore({ lake, userId, children }: { lake?: Waterbody; userId?: string; children: ReactNode }) {
    const lakeId = lake?.id;
    const trackedLake = useRef<string | undefined>(undefined);
    const [result, setResult] = useState<{ lakeId: string; revision: number; records: CatchResponse[]; error: string } | null>(null);
    const [revision, setRevision] = useState(0);
    const [notice, setNotice] = useState("");
    const [action, setAction] = useState<CatchDialogAction | null>(null);
    const [busy, setBusy] = useState(false);
    // Never render another lake's history during a fetch or after a rapid selection change.
    const current = result?.lakeId === lakeId && result?.revision === revision ? result : null;
    const loading = Boolean(userId && lakeId && !current);
    const records = current?.records ?? [];
    const error = current?.error ?? "";

    useEffect(() => {
        setNotice("");
        if (!userId || !lakeId) { trackedLake.current = undefined; return; }
        const controller = new AbortController();
        const timer = setTimeout(() => {
            getCatches(lakeId, controller.signal).then((items) => {
                if (!controller.signal.aborted) {
                    if (trackedLake.current !== lakeId) {
                        trackedLake.current = lakeId;
                        trackEvent("CATCH_HISTORY_VIEWED", lakeId);
                    }
                    setResult({ lakeId, revision, records: sortCatches(items.filter(
                        (item) => item.userId === userId && String(item.waterBodyId) === lakeId,
                    )), error: "" });
                }
            }).catch((reason) => {
                if (!controller.signal.aborted) setResult({
                    lakeId, revision, records: [], error: catchErrorMessage(reason),
                });
            });
        }, 0);
        return () => { clearTimeout(timer); controller.abort(); };
    }, [userId, lakeId, revision]);

    const onLoaded = useCallback((record: CatchResponse) => {
        if (record.userId !== userId) return;
        setResult((previous) => {
            if (!previous || previous.lakeId !== lakeId || previous.revision !== revision) return previous;
            const updated = String(record.waterBodyId) === lakeId
                ? upsert(previous.records, record) : previous.records.filter((item) => item.id !== record.id);
            return { ...previous, records: updated };
        });
    }, [userId, lakeId, revision]);
    const onSaved = (record: CatchResponse, warning?: string) => {
        onLoaded(record);
        setNotice(warning ?? "Улов сохранён.");
        setAction(null);
        setBusy(false);
    };
    const onMissing = useCallback((id: string) => {
        setResult((previous) => previous ? { ...previous, records: previous.records.filter((item) => item.id !== id) } : previous);
    }, []);
    const onDeleted = (id: string) => {
        onMissing(id);
        setNotice("Улов удалён.");
        setAction(null);
        setBusy(false);
    };
    const retry = () => {
        if (loading || busy || action) return;
        setNotice("");
        setRevision((value) => value + 1);
    };
    const open = (next: CatchDialogAction) => {
        if (userId && !loading && !busy && !action) {
            setNotice("");
            setAction(next);
        }
    };
    const close = () => { if (!busy) setAction(null); };

    return <HistoryContext.Provider value={{ authenticated: Boolean(userId), records, loading, busy, error, notice, retry, open }}>
        {children}
        {userId && action && <CatchDialog
            key={action.kind === "create" ? `create:${action.lake.id}` : `${action.kind}:${action.id}`}
            action={action} currentLake={lake} busy={busy} onBusy={setBusy}
            onClose={close} onLoaded={onLoaded} onSaved={onSaved} onDeleted={onDeleted} onMissing={onMissing}
        />}
    </HistoryContext.Provider>;
}

export function CatchHistorySection({ lake }: { lake: Waterbody }) {
    const history = useContext(HistoryContext);
    if (!history) throw new Error("CatchHistorySection requires CatchHistoryProvider");
    const { authenticated, loading, busy, records, error, notice, retry, open } = history;
    return (
        <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-neutral-900">Мои уловы</h3>
                {authenticated ? <button type="button" disabled={loading || busy} onClick={() => open({ kind: "create", lake })}
                    className="flex items-center gap-1.5 rounded-lg bg-[#E9A4A4] px-3 py-2 text-xs font-semibold text-neutral-900 hover:bg-[#df9292] disabled:opacity-60">
                    {busy ? <Spinner className="size-3.5" /> : "Добавить улов"}
                    {busy && <span className="sr-only">Сохранение изменений</span>}
                </button> : <Link to="/login" className="rounded-lg bg-[#E9A4A4] px-3 py-2 text-xs font-semibold text-neutral-900">Войти</Link>}
            </div>
            {!authenticated ? (
                <div className="rounded-xl border border-dashed border-neutral-300 p-6 text-center">
                    <p className="text-sm font-medium text-neutral-800">Войдите, чтобы сохранять уловы</p>
                    <p className="mt-1 text-xs text-neutral-500">Ваша история будет доступна после авторизации.</p>
                </div>
            ) : <>
                <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
                    <span>Ваши уловы в этом водоёме</span>
                    <button type="button" disabled={loading || busy} onClick={retry} className="font-medium text-[#A14B4B] disabled:opacity-50">Обновить</button>
                </div>
                {(loading || busy) && <div role="status" aria-live="polite" className="flex min-h-20 items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 text-sm text-neutral-600">
                    <Spinner className="text-[#A14B4B]" /> {busy ? "Сохраняем изменения…" : "Загрузка уловов…"}
                </div>}
                {error && <RequestError error={error} />}
                {notice && <p role="status" className="rounded-lg bg-neutral-50 px-3 py-2 text-xs text-neutral-600">{notice}</p>}
                {!loading && !busy && !error && !records.length && (
                    <div className="rounded-xl border border-dashed border-neutral-300 p-6 text-center">
                        <p className="text-sm font-medium text-neutral-800">Здесь пока нет ваших уловов</p>
                        <p className="mt-1 text-sm text-neutral-500">Добавьте первый улов.</p>
                    </div>
                )}
                {records.length > 0 && <ul className="space-y-3">
                    {records.map((record) => {
                        return <li key={record.id}><CatchCard record={record} place={lake.name} disabled={busy || loading}
                            onAction={(kind) => open({ kind, id: record.id })} /></li>;
                    })}
                </ul>}
            </>}
        </section>
    );
}

function CatchCard({ record, place, disabled, onAction }: {
    record: CatchResponse; place: string; disabled: boolean;
    onAction: (kind: "edit" | "delete" | "share") => void;
}) {
    const photo = useCatchPhoto(record);
    return <article className="relative flex items-start gap-3 rounded-xl border border-neutral-200 bg-white p-3">
        <div className="w-20 shrink-0 space-y-1">
            {photo.url ? <img src={photo.url} alt="Фотография улова" loading="lazy" className="h-24 w-full rounded-lg bg-neutral-100 object-cover" />
                : <div className="grid h-24 place-items-center rounded-lg border border-dashed border-neutral-200 bg-neutral-50 px-2 text-center text-[10px] text-neutral-500">
                    {photo.loading ? <Spinner className="text-[#A14B4B]" /> : photo.error ?
                        <button type="button" onClick={photo.retry} className="text-[#A14B4B] underline">Повторить загрузку фото</button> : "Нет фото"}
                </div>}
        </div>
        <div className="min-w-0 flex-1 space-y-1.5 text-xs leading-relaxed text-neutral-700">
            <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                    <h4 className="break-words text-sm font-semibold capitalize text-neutral-900">{fishName(record)}</h4>
                    <p className="text-xs text-neutral-500">{formatCatchDate(record.caughtAt)}</p>
                </div>
                <DropdownMenu.Root modal={false}>
                    <DropdownMenu.Trigger asChild>
                        <button type="button" disabled={disabled} aria-label="Действия с уловом" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-700 hover:bg-neutral-200 disabled:opacity-50">
                            <span aria-hidden="true" className="flex w-4 flex-col gap-[3px]">
                                <span className="h-[2px] rounded bg-current" /><span className="h-[2px] rounded bg-current" /><span className="h-[2px] rounded bg-current" />
                            </span>
                        </button>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                        <DropdownMenu.Content align="end" sideOffset={5} collisionPadding={10} className="z-50 min-w-36 rounded-xl border border-neutral-200 bg-white p-1 text-sm text-neutral-800 shadow-lg">
                            {([["share", "Поделиться"], ["edit", "Изменить"], ["delete", "Удалить"]] as const).map(([kind, label]) => (
                                <DropdownMenu.Item key={kind} onSelect={() => onAction(kind)} className={`cursor-pointer rounded-lg px-3 py-2 outline-none data-[highlighted]:bg-neutral-100 ${kind === "delete" ? "text-[#A14B4B]" : ""}`}>{label}</DropdownMenu.Item>
                            ))}
                        </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                </DropdownMenu.Root>
            </div>
            <p><strong className="text-neutral-900">Место:</strong> {place}</p>
            <p><strong className="text-neutral-900">Вес:</strong> {record.weightG == null ? "Не указан" : `${record.weightG.toLocaleString("ru-RU")} г`}</p>
            <p><strong className="text-neutral-900">Длина:</strong> {record.lengthCm == null ? "Не указана" : `${record.lengthCm.toLocaleString("ru-RU")} см`}</p>
            <p><strong className="text-neutral-900">Погода:</strong> {formatCatchWeather(record.weather)}</p>
            <p className="break-words"><strong className="text-neutral-900">Приманка:</strong> {record.bait || "Не указана"}</p>
            <p className="break-words"><strong className="text-neutral-900">Проводка:</strong> {record.rig || "Не указана"}</p>
            <p className="whitespace-pre-wrap break-words"><strong className="text-neutral-900">Заметка:</strong> {record.notes || "Нет заметки"}</p>
            <div className="space-y-0.5 border-t border-neutral-100 pt-1.5 text-[11px] text-neutral-500">
                <p>Сохранён: {formatCatchDate(record.createdAt)}</p>
                <p>Изменён: {formatCatchDate(record.updatedAt)}</p>
                <p>{record.visibility === "PUBLIC" ? "Публичный улов" : "Личный улов"}</p>
            </div>
        </div>
    </article>;
}
