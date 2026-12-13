import type {PlayerWithRelations} from "@/db/queries/PlayerQueries";
import type {PlayerListModel, PlayerListInTableModel} from "@/custom_models/admin/player/playerModels";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import {getStringFromMultiLangValueByLang} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";
import {ButtonVariant} from "@nextjs-shared/shared";

const toIsoOrNull = (d?: Date | null): string | null => (d ? d.toISOString() : null);

export async function mapPlayerToListRow(
    {
        entity,
        iso3Locale,
    }: {
        entity: PlayerWithRelations;
        iso3Locale: string;
    },
): Promise<PlayerListInTableModel> {
    const {t} = await getTranslations();

    const nameText: string | null =
        getStringFromMultiLangValueByLang(parseToMultiLangValue(entity.name), iso3Locale) ?? null;

    const nationalityName: string | null =
        getStringFromMultiLangValueByLang(parseToMultiLangValue(entity.nationalityCountry?.name), iso3Locale) ??
        entity.nationalityCountry?.id ??
        null;

    const base: PlayerListModel = {
        playerId: entity.id,
        nameText,
        role: (entity.role ?? null) as string | null,
        positionPrimary: (entity.positionPrimary ?? null) as string | null,
        shirtNumber: entity.shirtNumber ?? null,
        preferredFoot: (entity.preferredFoot ?? null) as string | null,
        nationalityName,
        status: entity.status as unknown as string,
        visibility: entity.visibility as unknown as string,
        isFeatured: entity.isFeatured,
        publishedAt: toIsoOrNull(entity.publishedAt),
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

export async function playersToListInTable(
    {
        list,
        iso3Locale,
    }: {
        list: PlayerWithRelations[];
        iso3Locale: string;
    },
): Promise<PlayerListInTableModel[]> {
    if (list.length === 0) return [];
    return Promise.all(list.map((entity) => mapPlayerToListRow({entity, iso3Locale})));
}

export async function playerToListInTableRow(
    {
        entity,
        iso3Locale,
    }: {
        entity: PlayerWithRelations;
        iso3Locale: string;
    },
): Promise<PlayerListInTableModel> {
    return mapPlayerToListRow({entity, iso3Locale});
}

