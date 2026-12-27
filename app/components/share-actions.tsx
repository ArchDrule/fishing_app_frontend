import { useState } from "react";

/** Same sharing targets as the water-body tab; the catch URL is provisional. */
export function ShareActions({ url, title, text }: { url: string; title: string; text: string }) {
    const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");
    const share = (service: "vk" | "telegram" | "max") => {
        if (!url) return;
        const target = service === "vk"
            ? `https://vk.com/share.php?url=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}`
            : service === "telegram"
                ? `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`
                : `https://max.ru/:share?text=${encodeURIComponent(`${text}\n${url}`)}`;
        window.open(target, "_blank", "noopener,noreferrer");
    };
    return (
        <div className="space-y-2">
            <div className="grid gap-2">
                <ShareButton label="ВКонтакте" onClick={() => share("vk")} className="bg-[#0077FF] hover:bg-[#0067df]" mark="VK" />
                <ShareButton label="Telegram" onClick={() => share("telegram")} className="bg-[#229ED9] hover:bg-[#168bc3]" mark="TG" />
                <ShareButton label="MAX" onClick={() => share("max")} className="bg-[#6D5CE8] hover:bg-[#5b4bd0]" mark="M" />
            </div>
            <input readOnly aria-label="Ссылка для отправки" value={url} onFocus={(event) => event.currentTarget.select()}
                className="w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-neutral-700" />
            <button type="button" disabled={!url} onClick={async () => {
                try {
                    await navigator.clipboard.writeText(url);
                    setCopyState("copied");
                } catch {
                    setCopyState("error");
                }
            }} className="w-full rounded-lg border border-neutral-200 px-4 py-2.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50">
                {copyState === "copied" ? "Ссылка скопирована" : "Скопировать ссылку"}
            </button>
            {copyState === "error" && <p className="text-xs text-[#A14B4B]" role="alert">Не удалось скопировать автоматически. Выделите ссылку и скопируйте вручную.</p>}
        </div>
    );
}

function ShareButton({ label, mark, className, onClick }: { label: string; mark: string; className: string; onClick: () => void }) {
    return (
        <button type="button" onClick={onClick} className={`flex items-center gap-3 rounded-lg px-4 py-3 text-left text-sm font-semibold text-white transition-colors ${className}`}>
            <span className="grid size-8 place-items-center rounded-full bg-white/20 text-xs font-bold">{mark}</span>
            Поделиться в {label}
        </button>
    );
}
