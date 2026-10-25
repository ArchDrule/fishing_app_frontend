// app/components/lake-panel.tsx
import * as Tabs from "@radix-ui/react-tabs";
import { getLastCatch, type Waterbody } from "~/data/types/lakes";

const dateFormat = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function LakePanel({ lake, onClose }: { lake: Waterbody; onClose: () => void }) {
  return (
    <div className="flex min-h-full flex-col">
      <header className="flex items-start justify-between gap-3 border-b border-neutral-200 p-4">
        <div className="min-w-0">
          <span className="inline-block rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium capitalize text-sky-800">
            {lake.type}
          </span>
          <h2 className="mt-2 text-lg font-semibold leading-tight text-neutral-900">{lake.name}</h2>
          <p className="mt-1 text-sm text-neutral-500">{lake.address}</p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть"
          className="grid size-8 shrink-0 place-items-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </header>

      <Tabs.Root defaultValue="info" className="flex flex-1 flex-col">
        <Tabs.List className="flex border-b border-neutral-200 px-4" aria-label="Разделы">
          <TabTrigger value="info">Информация</TabTrigger>
          <TabTrigger value="catch">Мой последний улов</TabTrigger>
        </Tabs.List>

        <Tabs.Content value="info" className="flex-1 space-y-5 p-4 outline-none">
          <InfoTab lake={lake} />
        </Tabs.Content>

        <Tabs.Content value="catch" className="flex-1 p-4 outline-none">
          <CatchTab lakeId={lake.id} />
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}

function TabTrigger({ value, children }: { value: string; children: React.ReactNode }) {
  return (
    <Tabs.Trigger
      value={value}
      className="-mb-px border-b-2 border-transparent px-3 py-2.5 text-sm text-neutral-500 outline-none hover:text-neutral-900 focus-visible:text-neutral-900 data-[state=active]:border-sky-600 data-[state=active]:font-medium data-[state=active]:text-sky-700"
    >
      {children}
    </Tabs.Trigger>
  );
}

function InfoTab({ lake }: { lake: Waterbody }) {
  return (
    <>
      {lake.description && <p className="text-sm leading-relaxed text-neutral-700">{lake.description}</p>}

      <section>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-400">Рыба</h3>
        <div className="flex flex-wrap gap-1.5">
          {lake.fish.map((f) => (
            <span key={f} className="rounded-full bg-sky-100 px-2.5 py-1 text-xs text-sky-800">
              {f}
            </span>
          ))}
        </div>
      </section>

      <section>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-400">Параметры</h3>
        <dl className="grid grid-cols-2 gap-3">
          <Stat label="Площадь" value={lake.areaKm2 != null ? `${lake.areaKm2} км²` : "—"} />
          <Stat label="Макс. глубина" value={lake.maxDepthM != null ? `${lake.maxDepthM} м` : "—"} />
          <Stat label="Доступ" value={lake.access ?? "—"} />
          <Stat
            label="Координаты"
            value={`${lake.position.lat.toFixed(3)}, ${lake.position.lng.toFixed(3)}`}
          />
        </dl>
      </section>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-neutral-50 p-3">
      <dt className="text-xs text-neutral-500">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium capitalize text-neutral-900">{value}</dd>
    </div>
  );
}

function CatchTab({ lakeId }: { lakeId: string }) {
  // Сейчас данные берутся из мока. Позже замените на запрос к API
  // (useFetcher / clientLoader / React Query) по lakeId + userId.
  const last = getLastCatch(lakeId);

  if (!last) {
    return (
      <div className="rounded-xl border border-dashed border-neutral-300 p-6 text-center">
        <p className="text-sm font-medium text-neutral-800">Здесь вы еще не рыбачили</p>
        <p className="mt-1 text-sm text-neutral-500">Когда добавите улов, он появится в этом разделе.</p>
      </div>
    );
  }

  return (
    <article className="rounded-xl border border-neutral-200 p-4">
      <p className="text-xs text-neutral-500">{dateFormat.format(new Date(last.date))}</p>
      <p className="mt-1 text-base font-semibold capitalize text-neutral-900">{last.fish}</p>

      <dl className="mt-3 grid grid-cols-2 gap-3">
        <Stat label="Количество" value={`${last.count} шт.`} />
        <Stat label="Общий вес" value={`${last.weightKg} кг`} />
      </dl>

      {last.note && <p className="mt-3 text-sm text-neutral-600">{last.note}</p>}
    </article>
  );
}
