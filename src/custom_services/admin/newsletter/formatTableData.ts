import {ButtonVariant} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";
import type {NewsletterListInTableModel} from "@/custom_models/admin/newsletter/newsletterAdminModels";

/** Map a single NewsletterSubscription record to a table row */
export async function mapNewsletterToRow({
                                             rec,
                                         }: {
    rec: {
        id: string;
        email: string;
        locale: string | null;
        ip: string | null;
        createdAt: Date;
        updatedAt: Date;
    };
}): Promise<NewsletterListInTableModel> {
    const {t} = await getTranslations();
    const createdStr = rec.createdAt.toISOString().replace("T", " ").slice(0, 16);
    const updatedStr = rec.updatedAt.toISOString().replace("T", " ").slice(0, 16);

    return {
        id: rec.id,
        email: rec.email,
        locale: rec.locale,
        ip: rec.ip,
        createdAt: createdStr,
        updatedAt: updatedStr,
        actions: [
            {
                type: "serverButton",
                key: "view",
                label: t("view"),
                variant: ButtonVariant.Info,
            },
        ],
    };
}

/** Batch mapping */
export async function newslettersToRows(list: Array<{
    id: string; email: string; locale: string | null; ip: string | null; createdAt: Date; updatedAt: Date;
}>): Promise<NewsletterListInTableModel[]> {
    return Promise.all(list.map((rec) => mapNewsletterToRow({rec})));
}
