// Модели справочника водоёмов, загружаемого из API.

export type WaterbodyType = "озеро" | "водохранилище" | "пруд" | "река" | "карьер" | "другое";

export type WaterbodyAccessType = "FREE" | "PAID" | "PERMIT" | "UNKNOWN";

export type WaterbodySource = {
    label: string;
    url: string;
};

/** Минимальная модель для маркеров. */
export type WaterbodyMapItem = {
    id: string;
    name: string;
    type: WaterbodyType;
    /** MapLibre и остальной код используют lat / lng. Это ориентир в пределах водоёма. */
    position: { lat: number; lng: number };
};

/** Облегчённая модель глобального поиска. */
export type WaterbodySearchItem = WaterbodyMapItem & {
    address?: string;
    fish: string[];
};

export type WaterbodyFishDetail = {
    speciesId: number;
    nameRu: string;
    isProtected: boolean;
    abundance: "RARE" | "COMMON" | "ABUNDANT" | null;
};

export type Waterbody = WaterbodyMapItem & {
    /** Район / населённый пункт из district. */
    address?: string;
    /** Виды рыб, упоминаемые в справочных/рыболовных источниках; не гарантия наличия или клёва. */
    fish: string[];
    fishDetails?: WaterbodyFishDetail[];
    /** Площадь зеркала, км². */
    areaKm2?: number;
    /** Средняя глубина, м. */
    meanDepthM?: number;
    /** Максимальная глубина, м. */
    maxDepthM?: number;
    /** Высота над уровнем моря, м. */
    altitudeM?: number;
    /** Характер дна. */
    bottom?: string;
    /** Характер береговой линии/подходов. */
    shoreline?: string;
    /** Условия доступа — только в пределах того, что подтверждают источники. */
    accessType: WaterbodyAccessType;
    accessNotes?: string;
    hasParking?: boolean;
    parkingNotes?: string;
    rulesNotes?: string;
    /** Краткое описание водоёма. */
    description?: string;
    /** Важные оговорки по точности или расхождению опубликованных данных. */
    dataNote?: string;
    /** Дата проверки ссылок/карточки в формате YYYY-MM-DD. */
    checkedAt?: string;
    sources: WaterbodySource[];
};
