"use client";
import type {ForwardedRef, JSX} from "react";
import {forwardRef} from "react";
import {communicationWords} from "@/custom_utils/adminCommunications";
import {CircleLoader} from "@nextjs-shared/shared";
import {useReadOnlyModalData} from "@/custom_hooks/formHooks/useReadOnlyModalData";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import {useTranslation} from "@/app/i18n/client_translation";
import {FormattedDate} from "@nextjs-shared/shared";
import type {FormPropsModel, FormRefModel, ServerSuccessModel} from "@nextjs-shared/shared";
import {TabScope} from "@nextjs-shared/shared";
import type {
    ViewNewsletterData,
    ResOfViewNewsletterFormData,
    ViewNewsletterResponseModel,
    NewsletterListInTableModel,
} from "@/custom_models/admin/newsletter/newsletterAdminModels";
import {ViewInput} from "@nextjs-shared/shared";

/* ------------------------ types for modal generic ------------------------ */
type Props = FormPropsModel<ViewNewsletterData, NewsletterListInTableModel>;

/** Read-only request shape (no save) */
const fetchFormDataAction = async (
    subscriptionId?: string
): Promise<ResOfViewNewsletterFormData | null> => {
    const res = await fetchUtil<ServerSuccessModel<ResOfViewNewsletterFormData>, ViewNewsletterData>({
        path: "/api/admin/newsletter-subscriptions/data",
        method: "GET",
        body: { subscriptionId },
    });
    return res.success?.data ?? null;
};

/** Maps server payload into a request body (read-only: id only) */
const ViewNewsletterSubscriptionForm = forwardRef<FormRefModel, Props>(
    (props: Props, ref: ForwardedRef<FormRefModel>): JSX.Element => {
        const {data, ready, error, reload} = useReadOnlyModalData<ResOfViewNewsletterFormData>(ref, props.data?.subscriptionId, fetchFormDataAction);
        const {currentLng, t} = useTranslation();

        const words = communicationWords(currentLng);
        if (!ready) return <CircleLoader sizePx={64} />;

        if (error) return <div role="alert" className="p-6"><p>{words.error}</p><button type="button" onClick={reload}>{words.retry}</button></div>;

        const f: ViewNewsletterResponseModel | undefined = data?.formData;

        return (
            <div className="p-6 flex flex-col gap-4 md:gap-6 sm:p-8">
                <TabScope loop>
                    <form className="flex flex-col gap-4 md:gap-6">
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <ViewInput currentLng={currentLng} label={t("email")} value={f?.email ?? ""} forceTextLTR />
                            <ViewInput currentLng={currentLng} label={t("locale")} value={(f?.locale ? t(f?.locale): "" )}/>
                            <ViewInput currentLng={currentLng} label={t("createdAt")} value={f?.createdAt ? <FormattedDate date={f?.createdAt} locale={currentLng} format={"datetime"} /> : ""}/>
                            <ViewInput currentLng={currentLng} label={t("updatedAt")} value={f?.updatedAt ? <FormattedDate date={f?.updatedAt} locale={currentLng} format={"datetime"} /> : ""}/>
                        </div>
                        <details className="ac-technical"><summary>{words.technical}</summary><div className="grid grid-cols-1 gap-4">
                            <ViewInput currentLng={currentLng} label="IP" value={f?.ip ?? ""}  forceTextLTR />
                            <ViewInput currentLng={currentLng} label="User Agent" value={f?.userAgent ?? ""}  forceTextLTR />
                        </div></details>
                    </form>
                </TabScope>
            </div>
        );
    }
);

ViewNewsletterSubscriptionForm.displayName = "ViewNewsletterSubscriptionForm";
export default ViewNewsletterSubscriptionForm;



