import type {Prisma} from "@/generated/prisma/client";
import type {StadiumWithRelations} from "@/db/queries/StadiumQueries";
import type {StadiumListInTableModel, StadiumListModel} from "@/custom_models/admin/stadium/stadiumModels";
import {getStringFromMultiLangValueByLang} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";
import {ButtonVariant} from "@nextjs-shared/shared";
import {parseToMultiLangValue} from "@nextjs-shared/shared";

export async function mapStadiumToListRow(
    {
        stadium,
        iso3Locale,
    }: {
        stadium: StadiumWithRelations;
        iso3Locale: string;
    }): Promise<StadiumListInTableModel> {
    const {t} = await getTranslations();

    const nameText: string | null =
        getStringFromMultiLangValueByLang(parseToMultiLangValue(stadium.name), iso3Locale) ?? null;

    const base: StadiumListModel = {
        stadiumId: stadium.id,
        nameText,
        externalNumericId: stadium.externalNumericId ?? null,
        mongoObjectId: stadium.mongoObjectId ?? null,
        teamsCount: stadium._count?.teamsAsHome ?? 0,
        matchesCount: stadium._count?.matchs ?? 0,
        createdAt: new Date(stadium.createdAt).toISOString(),
        updatedAt: stadium.updatedAt ? new Date(stadium.updatedAt).toISOString() : null,
    };

    return {
        id: stadium.id,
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

export async function stadiumsToListInTable(
    {
        list,
        iso3Locale,
    }: {
        list: StadiumWithRelations[];
        iso3Locale: string;
        tx?: Prisma.TransactionClient;
    }): Promise<StadiumListInTableModel[]> {
    if (list.length === 0) return [];
    return Promise.all(list.map((stadium) => mapStadiumToListRow({stadium, iso3Locale})));
}

export async function stadiumToListRow(
    {
        stadium,
        iso3Locale,
    }: {
        stadium: StadiumWithRelations;
        iso3Locale: string;
        tx?: Prisma.TransactionClient;
    }): Promise<StadiumListInTableModel> {
    return mapStadiumToListRow({stadium, iso3Locale});
}

