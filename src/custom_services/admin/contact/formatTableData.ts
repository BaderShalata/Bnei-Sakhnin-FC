import {ButtonVariant} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";
import type {ContactListInTableModel} from "@/custom_models/admin/contact/contactAdminModels";

function short(text: string, max = 90): string {
    const t = text ?? "";
    return t.length > max ? `${t.slice(0, max)}…` : t;
}

/** Map a single ContactSubmission record to a table row */
export async function mapContactToRow({
                                          rec,
                                      }: {
    rec: {
        id: string;
        fullName: string;
        email: string | null;
        phone: string | null;
        message: string;
        locale: string | null;
        ip: string | null;
        createdAt: Date;
    };
}): Promise<ContactListInTableModel> {
    const {t} = await getTranslations();
    const created = new Date(rec.createdAt);
    const createdStr = created.toISOString().replace("T", " ").slice(0, 16); // "YYYY-MM-DD HH:mm"

    return {
        id: rec.id,
        fullName: rec.fullName,
        email: rec.email,
        phone: rec.phone,
        messageShort: short(rec.message),
        locale: rec.locale,
        ip: rec.ip,
        createdAt: createdStr,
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
export async function contactsToRows(list: Array<{
    id: string; fullName: string; email: string | null; phone: string | null; message: string; locale: string | null; ip: string | null; createdAt: Date;
}>): Promise<ContactListInTableModel[]> {
    return Promise.all(list.map((rec) => mapContactToRow({rec})));
}
