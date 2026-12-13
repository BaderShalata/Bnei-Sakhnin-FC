import type {MultiLangValue} from "@nextjs-shared/shared";

/* -----------------------------------------------------------------------------
 * Slider config
 * ----------------------------------------------------------------------------*/

type SliderDefinition = {
    /** Unique key (<=64 chars, /^[A-Za-z0-9][A-Za-z0-9-_]*$/) */
    key: string;
    /** Human-readable name (multi-lang) */
    name: MultiLangValue;
    /** Default active state for seeds/UI defaults */
    isActiveByDefault?: boolean;
};

function createSlider(def: SliderDefinition): SliderDefinition {
    return {
        isActiveByDefault: true,
        ...def,
    };
}

/* -----------------------------------------------------------------------------
 * List of known sliders (add more here as you grow)
 * ----------------------------------------------------------------------------*/

const Sliders = {
    HOME_HERO: createSlider({
        key: "home-hero",
        name: {
            ara: "سلايدر الصفحة الرئيسية",
            eng: "Home page slider",
            heb: "סליידר דף הבית",
        },
        isActiveByDefault: true,
    }),
} as const;

export default Sliders;

/* -----------------------------------------------------------------------------
 * Convenience exports
 * ----------------------------------------------------------------------------*/

export const SliderKeys = {
    HOME_HERO: Sliders.HOME_HERO.key,
} as const;

export type SliderKey = typeof SliderKeys[keyof typeof SliderKeys];

export const SliderLabels: Record<SliderKey, { ara: string; eng: string; heb: string }> = {
    [Sliders.HOME_HERO.key]: {
        ara: Sliders.HOME_HERO.name.ara ?? "سلايدر الصفحة الرئيسية",
        eng: Sliders.HOME_HERO.name.eng ?? "Home page slider",
        heb: Sliders.HOME_HERO.name.heb ?? "סליידר דף הבית",
    },
};

export const ALL_SLIDERS: ReadonlyArray<SliderDefinition> = Object.values(Sliders);

/* -----------------------------------------------------------------------------
 * Helpers
 * ----------------------------------------------------------------------------*/

export function isValidSliderKey(value: string): value is SliderKey {
    return ALL_SLIDERS.some((s) => s.key === value);
}

export function getSliderByKey(key: SliderKey): SliderDefinition {
    return ALL_SLIDERS.find((s) => s.key === key)!;
}
