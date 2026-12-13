import type {TeamWithRelations} from "@/db/queries/TeamQueries";
import type {TeamListModel, TeamListInTableModel} from "@/custom_models/admin/team/teamModels";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import {getStringFromMultiLangValueByLang} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";
import {ButtonVariant} from "@nextjs-shared/shared";

const toIsoOrNull = (d?: Date | null): string | null => (d ? d.toISOString() : null);

export async function mapTeamToListRow({entity, iso3Locale}: {
    entity: TeamWithRelations;
    iso3Locale: string;
}): Promise<TeamListInTableModel> {
    const {t} = await getTranslations();

    const nameText: string | null =
        getStringFromMultiLangValueByLang(parseToMultiLangValue(entity.name), iso3Locale) ?? null;

    const fullNameText: string | null =
        getStringFromMultiLangValueByLang(parseToMultiLangValue(entity.fullName), iso3Locale) ?? null;

    const coachNameText: string | null =
        getStringFromMultiLangValueByLang(parseToMultiLangValue(entity.coachName), iso3Locale) ?? null;

    const currentLeagueName: string | null =
        getStringFromMultiLangValueByLang(parseToMultiLangValue(entity.currentLeague?.name), iso3Locale) ??
        entity.currentLeague?.id ?? null;

    const homeStadiumName: string | null =
        getStringFromMultiLangValueByLang(parseToMultiLangValue(entity.homeStadium?.name), iso3Locale) ??
        entity.homeStadium?.id ?? null;

    const base: TeamListModel = {
        teamId: entity.id,
        nameText,
        fullNameText,
        coachNameText,
        currentLeagueName,
        homeStadiumName,

        primaryColor: entity.primaryColor ?? null,
        secondaryColor: entity.secondaryColor ?? null,

        createdAt: toIsoOrNull(entity.createdAt),
        updatedAt: toIsoOrNull(entity.updatedAt),
    };

    return {
        id: entity.id,
        ...base,
        actions: [
            {type: "serverButton", key: "modify", label: t("modify"), variant: ButtonVariant.Warning},
        ],
    };
}

export async function teamsToListInTable({list, iso3Locale}: {
    list: TeamWithRelations[];
    iso3Locale: string;
}): Promise<TeamListInTableModel[]> {
    if (list.length === 0) return [];
    return Promise.all(list.map((entity) => mapTeamToListRow({entity, iso3Locale})));
}

export async function teamToListInTableRow({entity, iso3Locale}: {
    entity: TeamWithRelations;
    iso3Locale: string;
}): Promise<TeamListInTableModel> {
    return mapTeamToListRow({entity, iso3Locale});
}

