import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { Dialog } from "radix-ui";
import type { Waterbody } from "~/data/types/lakes";
import { ApiError } from "~/services/api-client";
import {
    createCatch, deleteCatch, getCatch, updateCatch, getFishSpecies, type CatchResponse, type FishOption,
} from "~/services/catch-service";
import {
    createCatchPayload, fishName, formatCatchDate, getCatchWeather,
    initialCatchFields, updateCatchPayload, validateCatchFields, validatePhoto,
    type CatchFieldErrors, type CatchFields,
} from "~/services/catch-form";
import { ShareActions } from "./share-actions";
import { useCatchPhoto } from "./catch-photo";

export type CatchDialogAction =
    | { kind: "create"; lake: Waterbody }
    | { kind: "edit" | "delete" | "share"; id: string };

export const accentButton = "flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#A14B4B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#8e4242] disabled:cursor-not-allowed disabled:bg-[#E9A4A4]";
export const secondaryButton = "flex min-h-11 items-center justify-center rounded-xl border border-neutral-200 px-4 py-2.5 text-sm font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-50";

export function Spinner({ className = "" }: { className?: string }) {
    return <span aria-hidden="true" className={`inline-block size-5 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent ${className}`} />;
}

export function catchErrorMessage(error: unknown): string {
    if (error instanceof ApiError) {
        if (error.status === 401) return "Сессия истекла. Войдите в аккаунт повторно.";
        if (error.status === 403) return "Нет доступа к этому улову.";
        if (error.status === 404) return "Улов не найден.";
        return error.message;
    }
    return error instanceof Error ? error.message : "Не удалось выполнить запрос.";
}

export function RequestError({ error }: { error: string }) {
    return <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-[#A14B4B]">
        {error}
        {error.includes("Войдите в аккаунт") && <Link className="ml-1 font-semibold underline" to="/login">Войти</Link>}
    </div>;
}

export function usePhotoUrl(file?: File | null) {
    const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
    useEffect(() => {
        if (!file) return;
        const url = URL.createObjectURL(file);
        setPreview({ file, url });
        return () => URL.revokeObjectURL(url);
    }, [file]);
    return file && preview?.file === file ? preview.url : null;
}

function DialogFrame({ title, description, busy, onClose, children }: {
    title: string; description: string; busy: boolean; onClose: () => void; children: ReactNode;
}) {
    return (
        <Dialog.Root open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
            <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/45" />
                <Dialog.Content
                    className="fixed top-1/2 left-1/2 z-[61] flex max-h-[calc(100dvh-24px)] w-[calc(100%-24px)] max-w-[480px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl bg-white text-neutral-900 shadow-2xl outline-none sm:max-h-[calc(100dvh-48px)]"
                    onEscapeKeyDown={(event) => { if (busy) event.preventDefault(); }}
                    onPointerDownOutside={(event) => event.preventDefault()}
                >
                    <header className="flex shrink-0 items-start justify-between gap-3 border-b border-neutral-200 px-5 py-4">
                        <div className="min-w-0">
                            <Dialog.Title className="text-lg font-semibold leading-tight">{title}</Dialog.Title>
                            <Dialog.Description className="mt-1 text-sm text-neutral-500">{description}</Dialog.Description>
                        </div>
                        <Dialog.Close asChild>
                            <button type="button" disabled={busy} aria-label="Закрыть окно" className="grid size-8 shrink-0 place-items-center rounded-full bg-neutral-100 text-xl leading-none text-neutral-600 hover:bg-neutral-200 disabled:opacity-40">×</button>
                        </Dialog.Close>
                    </header>
                    {children}
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}

const fieldClass = (invalid: boolean) => `w-full rounded-xl border bg-white px-3 py-2.5 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-[#A14B4B] disabled:bg-neutral-50 ${invalid ? "border-[#A14B4B] bg-red-50/40" : "border-neutral-200"}`;

function Field({ label, error, id, children }: { label: string; error?: string; id: string; children: ReactNode }) {
    return <div className="min-w-0 space-y-1">
        <label htmlFor={id} className="block text-sm font-medium text-neutral-800">{label}</label>
        {children}
        {error && <p id={`${id}-error`} role="alert" className="text-xs text-[#A14B4B]">{error}</p>}
    </div>;
}

function PhotoInput({ file, original, onChange, error, disabled, onError }: {
    file: File | null; original?: CatchResponse; onChange: (file: File | null) => void; error?: string; disabled: boolean; onError: (message?: string) => void;
}) {
    const ref = useRef<HTMLInputElement>(null);
    const localUrl = usePhotoUrl(file);
    const savedPhoto = useCatchPhoto(original);
    const url = file ? localUrl : savedPhoto.url;
    const hasPhoto = Boolean(file || original?.photo);
    const errorId = useId();
    return <div className="space-y-2">
        <p className="text-sm font-medium text-neutral-800">Фото улова <span className="text-[#A14B4B]">*</span></p>
        <input ref={ref} type="file" accept="image/jpeg,image/png" required={!original?.photo} disabled={disabled} className="hidden"
            onChange={(event) => {
                const picked = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (!picked) return;
                const invalid = validatePhoto(picked);
                if (invalid) {
                    onError(invalid);
                    return;
                }
                onError();
                onChange(picked);
            }} />
        <button type="button" disabled={disabled} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined}
            onClick={() => ref.current?.click()} className={`flex min-h-32 w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-dashed bg-neutral-50 p-4 text-center text-sm hover:bg-neutral-100 disabled:opacity-50 ${error ? "border-[#A14B4B] bg-red-50/40" : "border-neutral-300"}`}>
            {url ? <img src={url} alt={file ? "Предпросмотр выбранного фото" : "Сохранённое фото улова"} className="max-h-44 max-w-full rounded-lg object-contain" onLoad={(event) => {
                    if (file && event.currentTarget.naturalWidth * event.currentTarget.naturalHeight > 40_000_000) {
                        onError("Разрешение фотографии слишком велико (максимум 40 Мп).");
                    }
                }} onError={() => { if (file) onError("Не удалось открыть выбранное изображение."); }} />
                : !file && savedPhoto.loading ? <Spinner className="text-[#A14B4B]" />
                : <span aria-hidden="true" className="grid size-9 place-items-center rounded-full border border-neutral-300 text-xl text-neutral-500">+</span>}
            <span className="font-medium text-neutral-800">{hasPhoto ? "Заменить фото" : "Добавить фото"}</span>
            <span className="text-xs text-neutral-500">Одно фото JPEG или PNG, до 10 МБ</span>
        </button>
        {(file || error) && <button type="button" disabled={disabled} onClick={() => { onChange(null); onError(); }} className="text-xs font-medium text-[#A14B4B] underline">{original?.photo ? "Оставить сохранённое фото" : "Отменить выбор фото"}</button>}
        {!file && savedPhoto.error && <p className="text-xs text-neutral-500">{savedPhoto.error} <button type="button" disabled={disabled} onClick={savedPhoto.retry} className="font-medium text-[#A14B4B] underline">Повторить</button></p>}
        {error && <p id={errorId} role="alert" className="text-xs text-[#A14B4B]">{error}</p>}
    </div>;
}

function serverFieldErrors(error: unknown): CatchFieldErrors {
    if (!(error instanceof ApiError) || error.status < 400 || error.status >= 500) return {};
    const names: Record<string, keyof CatchFields | "photo"> = {
        speciesId: "speciesId", species_id: "speciesId",
        weightG: "weightG", weight_g: "weightG",
        lengthCm: "lengthCm", length_cm: "lengthCm",
        bait: "bait", rig: "rig", notes: "notes", photo: "photo",
    };
    const result: CatchFieldErrors = {};
    for (const [field, message] of Object.entries(error.fieldErrors)) {
        const name = names[field.split(".").at(-1) ?? ""];
        if (name) result[name] = message;
    }
    return result;
}

function relativeCatchUrl(record: CatchResponse): string {
    const url = new URL("/", window.location.href);
    if (record.waterBodyId != null) url.searchParams.set("lake", String(record.waterBodyId));
    url.searchParams.set("catch", record.id);
    return url.toString();
}

function CatchEditor({ lake, original, busy, onBusy, onSaved, onMissing }: {
    lake?: Waterbody; original?: CatchResponse;
    busy: boolean; onBusy: (busy: boolean) => void;
    onSaved: (record: CatchResponse, warning?: string) => void;
    onMissing: (id: string) => void;
}) {
    const [fields, setFields] = useState(() => initialCatchFields(original));
    const [errors, setErrors] = useState<CatchFieldErrors>({});
    const [photo, setPhoto] = useState<File | null>(null);
    const [useExif, setUseExif] = useState(false);
    const [photoError, setPhotoError] = useState<string | undefined>();
    const [fishOptionsResult, setFishOptionsResult] = useState<FishOption[] | null>(null);
    const [fishError, setFishError] = useState("");
    const [fishRevision, setFishRevision] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        getFishSpecies(controller.signal).then((options) => {
            if (!controller.signal.aborted) {
                setFishOptionsResult(options);
                if (!options.length) setFishError("Справочник рыб пуст.");
            }
        }).catch((reason) => {
            if (!controller.signal.aborted) setFishError(catchErrorMessage(reason));
        });
        return () => controller.abort();
    }, [fishRevision]);
    const [error, setError] = useState("");
    const [stage, setStage] = useState("");
    const request = useRef<AbortController | null>(null);
    useEffect(() => () => request.current?.abort(), []);
    const uid = useId();
    const id = (key: keyof CatchFields) => `${uid}-${key}`;
    const fieldProps = (key: keyof CatchFields) => ({
        id: id(key), value: fields[key], disabled: busy, "aria-invalid": Boolean(errors[key]),
        "aria-describedby": errors[key] ? `${id(key)}-error` : undefined,
        className: fieldClass(Boolean(errors[key])),
        onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
            const value = event.currentTarget.value;
            setFields((previous) => ({ ...previous, [key]: value }));
            setErrors((previous) => ({ ...previous, [key]: undefined }));
            setError("");
        },
    });
    const recommended = lake ? new Set(lake.fish.map((name) => name.toLocaleLowerCase("ru-RU"))) : null;
    const fishOptions = [...(fishOptionsResult ?? [])].sort((a, b) => {
        const rank = (name: string) => recommended?.has(name.toLocaleLowerCase("ru-RU")) ? 0 : 1;
        return rank(a.name) - rank(b.name) || a.name.localeCompare(b.name, "ru");
    });
    const originalUnmapped = original?.speciesId != null && !fishOptions.some((fish) => fish.id === original.speciesId);

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (request.current || busy) return;
        const nextErrors = validateCatchFields(fields, original, fishOptions, photo);
        if (photoError) nextErrors.photo = photoError;
        setErrors(nextErrors);
        setError("");
        if (Object.keys(nextErrors).length) return;
        const controller = new AbortController();
        request.current = controller;
        onBusy(true);
        setStage(original ? "Сохраняем изменения…" : "Получаем погоду…");
        try {
            let saved: CatchResponse;
            let warning: string | undefined;
            if (original) {
                saved = await updateCatch(original.id, updateCatchPayload(fields, original), photo, controller.signal);
            } else if (lake) {
                if (!photo) throw new Error("Добавьте фотографию улова.");
                const caughtAt = new Date().toISOString();
                const weather = await getCatchWeather(lake);
                if (controller.signal.aborted) return;
                setStage("Сохраняем улов…");
                saved = await createCatch(createCatchPayload(fields, lake.id, caughtAt, weather), photo, controller.signal, useExif);
                if (saved.weather === null) {
                    warning = weather === null ? "Улов сохранён без погоды: внешний сервис недоступен."
                        : "Улов сохранён с датой съёмки. Текущая погода не подставлена к прошлому улову.";
                }
            } else {
                throw new Error("Не выбран водоём.");
            }
            if (!controller.signal.aborted) onSaved(saved, warning);
        } catch (reason) {
            if (!controller.signal.aborted) {
                if (original && reason instanceof ApiError && reason.status === 404) onMissing(original.id);
                setErrors(serverFieldErrors(reason));
                setError(catchErrorMessage(reason));
            }
        } finally {
            if (!controller.signal.aborted) {
                request.current = null;
                onBusy(false);
                setStage("");
            }
        }
    };
    return <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain px-5 py-4">
            <PhotoInput file={photo} original={original} onChange={setPhoto} error={errors.photo} disabled={busy} onError={(message) => {
                setPhotoError(message);
                setErrors((previous) => ({ ...previous, photo: message }));
                setError("");
            }} />
            {!original && photo && <label className="flex items-start gap-2 rounded-xl bg-neutral-50 p-3 text-xs text-neutral-700">
                <input type="checkbox" checked={useExif} disabled={busy} onChange={(event) => setUseExif(event.currentTarget.checked)}
                    className="mt-0.5 size-4 shrink-0 accent-[#A14B4B]" />
                <span><strong>Использовать дату и GPS из фото</strong><br />
                    Если метаданные доступны, дата съёмки заменит дату добавления улова.
                    Выбранный водоём не изменится. Координаты останутся приватными.</span>
            </label>}
            <Field label="Вид рыбы *" id={id("speciesId")} error={errors.speciesId}>
                <select {...fieldProps("speciesId")} required>
                    <option value="">Выберите рыбу</option>
                    {originalUnmapped && <option value={original.speciesId!}>{fishName(original)}</option>}
                    {fishOptions.map((fish) => <option key={fish.id} value={fish.id}>{fish.name}{fish.isProtected ? " (охраняемый вид)" : ""}</option>)}
                </select>
                {!fishOptionsResult && !fishError && <p role="status" className="text-xs text-neutral-500">Загрузка справочника рыб…</p>}
                {fishError && <p role="alert" className="text-xs text-[#A14B4B]">{fishError} <button type="button" disabled={busy} className="underline" onClick={() => { setFishError(""); setFishOptionsResult(null); setFishRevision((value) => value + 1); }}>Повторить</button></p>}
            </Field>
            <div className="grid grid-cols-2 gap-3">
                <Field label="Вес (г)" id={id("weightG")} error={errors.weightG}>
                    <input {...fieldProps("weightG")} inputMode="numeric" placeholder="Например, 450" />
                </Field>
                <Field label="Длина (см)" id={id("lengthCm")} error={errors.lengthCm}>
                    <input {...fieldProps("lengthCm")} inputMode="decimal" placeholder="Например, 25,5" />
                </Field>
            </div>
            <Field label="Приманка" id={id("bait")} error={errors.bait}>
                <input {...fieldProps("bait")} maxLength={200} placeholder="На что поймали" />
            </Field>
            <Field label="Проводка" id={id("rig")} error={errors.rig}>
                <input {...fieldProps("rig")} maxLength={200} placeholder="Способ ловли" />
            </Field>
            <Field label="Заметка" id={id("notes")} error={errors.notes}>
                <textarea {...fieldProps("notes")} rows={5} placeholder="Расскажите о вашем улове" className={`${fieldClass(Boolean(errors.notes))} min-h-28 resize-y`} />
            </Field>
            {error && <RequestError error={error} />}
        </div>
        <footer className="shrink-0 space-y-1 border-t border-neutral-200 bg-white px-5 py-4">
            {stage && <p role="status" className="text-center text-xs text-neutral-500">{stage}</p>}
            <button type="submit" disabled={busy} className={accentButton} aria-label={busy ? stage : "Сохранить"}>{busy ? <Spinner /> : "Сохранить"}</button>
        </footer>
    </form>;
}

function DeleteConfirmation({ record, busy, onBusy, onDeleted, onClose, onMissing }: {
    record: CatchResponse; busy: boolean; onBusy: (busy: boolean) => void;
    onDeleted: (id: string) => void; onClose: () => void; onMissing: (id: string) => void;
}) {
    const [error, setError] = useState("");
    const request = useRef<AbortController | null>(null);
    useEffect(() => () => request.current?.abort(), []);
    const confirm = async () => {
        if (request.current || busy) return;
        const controller = new AbortController();
        request.current = controller;
        setError("");
        onBusy(true);
        try {
            await deleteCatch(record.id, controller.signal);
            if (!controller.signal.aborted) onDeleted(record.id);
        } catch (reason) {
            if (!controller.signal.aborted) {
                if (reason instanceof ApiError && reason.status === 404) onMissing(record.id);
                setError(catchErrorMessage(reason));
            }
        } finally {
            if (!controller.signal.aborted) { request.current = null; onBusy(false); }
        }
    };
    return <div className="space-y-4 overflow-y-auto px-5 py-4">
        <p className="text-sm text-neutral-700">Удалить улов «{fishName(record)}» от {formatCatchDate(record.caughtAt)}? Отменить удаление через приложение будет невозможно.</p>
        {error && <RequestError error={error} />}
        <div className="grid grid-cols-2 gap-3">
            <button type="button" disabled={busy} onClick={onClose} className={secondaryButton}>Отмена</button>
            <button type="button" disabled={busy} onClick={() => void confirm()} className={accentButton} aria-label={busy ? "Удаляем улов" : "Удалить"}>{busy ? <Spinner /> : "Удалить"}</button>
        </div>
    </div>;
}

export function CatchDialog({ action, currentLake, busy, onBusy, onClose, onSaved, onDeleted, onLoaded, onMissing }: {
    action: CatchDialogAction; currentLake?: Waterbody;
    busy: boolean; onBusy: (busy: boolean) => void; onClose: () => void;
    onSaved: (record: CatchResponse, warning?: string) => void;
    onDeleted: (id: string) => void; onLoaded: (record: CatchResponse) => void; onMissing: (id: string) => void;
}) {
    const [detail, setDetail] = useState<CatchResponse | null>(null);
    const [error, setError] = useState("");
    const [retry, setRetry] = useState(0);
    const recordId = action.kind === "create" ? null : action.id;
    useEffect(() => {
        if (!recordId) return;
        const controller = new AbortController();
        getCatch(recordId, controller.signal).then((record) => {
            if (!controller.signal.aborted) {
                setDetail(record);
                onLoaded(record);
            }
        }).catch((reason) => {
            if (!controller.signal.aborted) {
                if (reason instanceof ApiError && reason.status === 404) onMissing(recordId);
                setError(catchErrorMessage(reason));
            }
        });
        return () => controller.abort();
    }, [recordId, retry, onLoaded, onMissing]);

    const title = { create: "Добавить улов", edit: "Изменить улов", delete: "Удалить улов", share: "Поделиться уловом" }[action.kind];
    const subtitle = action.kind === "create" ? action.lake.name
        : action.kind === "edit" ? "Измените данные вашего улова."
        : action.kind === "delete" ? "Подтвердите действие."
        : "Отправьте ссылку на карточку улова.";
    return <DialogFrame title={title} description={subtitle} busy={busy} onClose={onClose}>
        {action.kind === "create" ? (
            <CatchEditor lake={action.lake} busy={busy} onBusy={onBusy} onSaved={onSaved} onMissing={onMissing} />
        ) : !detail ? (
            <div className="space-y-3 px-5 py-5">
                {error ? <>
                    <RequestError error={error} />
                    <button type="button" className={secondaryButton} onClick={() => { setError(""); setRetry((previous) => previous + 1); }}>Повторить</button>
                </> : <div role="status" className="flex items-center gap-2 text-sm text-neutral-600"><Spinner className="text-[#A14B4B]" /> Загрузка улова…</div>}
            </div>
        ) : action.kind === "edit" ? (
            <CatchEditor original={detail} lake={String(detail.waterBodyId) === currentLake?.id ? currentLake : undefined} busy={busy} onBusy={onBusy} onSaved={onSaved} onMissing={onMissing} />
        ) : action.kind === "delete" ? (
            <DeleteConfirmation record={detail} busy={busy} onBusy={onBusy} onDeleted={onDeleted} onClose={onClose} onMissing={onMissing} />
        ) : (
            <div className="space-y-3 overflow-y-auto px-5 py-4">
                <ShareActions url={relativeCatchUrl(detail)} title="Улов рыбака" text="Посмотри мой улов" />
                <p className="text-xs leading-relaxed text-neutral-500">Ссылка предварительная: открытие отдельной карточки и предоставление доступа другим пользователям ещё не реализованы. Отправка ссылки не меняет приватность улова.</p>
            </div>
        )}
    </DialogFrame>;
}
