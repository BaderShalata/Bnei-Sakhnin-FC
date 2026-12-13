import type {MatchHighlightWithRelations} from "@/db/queries/MatchHighlightQueries";
import type {
    MatchHighlightListModel, MatchHighlightListInTableModel, } from "@/custom_models/admin/matchHighlight/matchHighlightModels";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import {getStringFromMultiLangValueByLang} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";
import {ButtonVariant} from "@nextjs-shared/shared";

const toIsoOrNull = (d?: Date | null): string | null => (d ? d.toISOString() : null);

export async function mapHighlightToListRow(
    {
        entity,
        iso3Locale,
    }: {
        entity: MatchHighlightWithRelations;
        iso3Locale: string;
    }): Promise<MatchHighlightListInTableModel> {
    const {t} = await getTranslations();

    const titleText =
        getStringFromMultiLangValueByLang(parseToMultiLangValue(entity.title), iso3Locale) ?? null;
    const highlightText =
        getStringFromMultiLangValueByLang(parseToMultiLangValue(entity.highlight), iso3Locale) ?? null;

    const base: MatchHighlightListModel = {
        highlightId: entity.id,
        titleText,
        highlightText,
        visibility: (entity.visibility as unknown) as string,
        isFeatured: entity.isFeatured,
        videoSource: (entity.videoSource as unknown) as string,
        eventDate: toIsoOrNull(entity.eventDate),
        publishedAt: toIsoOrNull(entity.publishedAt),
        durationSeconds: entity.durationSeconds ?? null,
        viewsCount: entity.viewsCount ?? 0,
    };

    return {
        id: entity.id,
        ...base,
        actions: [
            {
                type: "serverButton",
                key: "modify",
                label: t("modify"),
                variant: ButtonVariant.Warning,
            },
        ],
    };
}

export async function highlightsToListInTable(
    {
        list,
        iso3Locale,
    }: {
        list: MatchHighlightWithRelations[];
        iso3Locale: string;
    }): Promise<MatchHighlightListInTableModel[]> {
    if (list.length === 0) return [];
    return Promise.all(list.map((entity) => mapHighlightToListRow({entity, iso3Locale})));
}

export async function highlightToListInTableRow(
    {
        entity,
        iso3Locale,
    }: {
        entity: MatchHighlightWithRelations;
        iso3Locale: string;
    }): Promise<MatchHighlightListInTableModel> {
    return mapHighlightToListRow({entity, iso3Locale});
}

