"use client";
import type {ForwardedRef, JSX} from "react";
import {forwardRef, useState} from "react";
import {communicationWords} from "@/custom_utils/adminCommunications";
import {CircleLoader} from "@nextjs-shared/shared";
import {useReadOnlyModalData} from "@/custom_hooks/formHooks/useReadOnlyModalData";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import {useTranslation} from "@/app/i18n/client_translation";
import {FormattedDate} from "@nextjs-shared/shared";
import type {FormPropsModel, FormRefModel, ServerSuccessModel} from "@nextjs-shared/shared";
import {TabScope} from "@nextjs-shared/shared";
import type {
    ViewContactData,
    ResOfViewContactFormData,
    ViewContactResponseModel,
    ContactListInTableModel,
} from "@/custom_models/admin/contact/contactAdminModels";
import {ViewInput} from "@nextjs-shared/shared";
import Link from "next/link";
import {CImage} from "@nextjs-shared/shared";

type Props = FormPropsModel<ViewContactData, ContactListInTableModel>;

const fetchFormDataAction = async (
    submissionId?: string
): Promise<ResOfViewContactFormData | null> => {
    const res = await fetchUtil<ServerSuccessModel<ResOfViewContactFormData>, ViewContactData>({
        path: "/api/admin/contact-submissions/data",
        method: "GET",
        body: {submissionId},
    });
    return res.success?.data ?? null;
};

const ViewContactSubmissionForm = forwardRef<FormRefModel, Props>(
    (props: Props, ref: ForwardedRef<FormRefModel>): JSX.Element => {
        const {data, ready, error, reload} = useReadOnlyModalData<ResOfViewContactFormData>(ref, props.data?.submissionId, fetchFormDataAction);
        const {currentLng, t} = useTranslation();

        const words = communicationWords(currentLng);
        const [copyStatus, setCopyStatus] = useState("");

        if (!ready) return <CircleLoader sizePx={64}/>;

        if (error) return <div role="alert" className="p-6"><p>{words.error}</p><button type="button" onClick={reload}>{words.retry}</button></div>;

        const f: ViewContactResponseModel | undefined = data?.formData;

        const handleCopySubjectAndBody = async (): Promise<void> => {
            if (!f) return;
            const text = `Subject: ${f.replySubject}\n\n${f.replyBody}`;
            try { await navigator.clipboard.writeText(text); setCopyStatus(words.copied); } catch { setCopyStatus(words.copyError); }
        };

        const handleCopyBody = async (): Promise<void> => {
            if (!f) return;
            try { await navigator.clipboard.writeText(f.replyBody); setCopyStatus(words.copied); } catch { setCopyStatus(words.copyError); }
        };

        return (
            <div className="p-6 flex flex-col gap-4 md:gap-6 sm:p-8">
                <TabScope loop>
                    <form className="flex flex-col gap-4 md:gap-6">
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <ViewInput currentLng={currentLng} label={t("fullName")} value={f?.fullName ?? ""}/>
                            <ViewInput currentLng={currentLng} label={t("email")} value={f?.email ?? ""} forceTextLTR/>
                            <ViewInput currentLng={currentLng} label={t("mobileNumber")} value={f?.phone ?? ""} forceTextLTR/>
                            <ViewInput currentLng={currentLng} label={t("locale")} value={(f?.locale ? t(f?.locale): "" )}/>
                            <ViewInput currentLng={currentLng} label={t("createdAt")} value={f?.createdAt ? <FormattedDate date={f?.createdAt} locale={currentLng} format={"datetime"} /> : ""}/>
                        </div>

                        <div className="flex flex-col gap-2">
                            <div className="text-sm font-medium">{t("message")}</div>
                            <pre className="ac-message-body" dir="auto">
                {f?.message ?? ""}
              </pre>
                        </div>

                        {f?.imageFile && (
                            <div className="flex flex-col gap-2">
                                <div className="text-sm font-medium">{t("attachment")}</div>
                                <CImage
                                    media={f.imageFile}
                                    width={160}
                                    height={160}
                                    objectFit="contain"
                                    bordered
                                    wrapperClassName="bg-white"
                                    allowModal
                                />
                            </div>
                        )}

                        <div className="flex flex-wrap items-center gap-3">
                            {f?.mailtoHref && (
                                <Link
                                    className="inline-flex items-center rounded-md px-3 py-2 text-sm font-medium border hover:bg-gray-50 dark:hover:bg-gray-800"
                                    href={f.mailtoHref}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    {t("replyViaEmail")}
                                </Link>
                            )}
                            <button
                                type="button"
                                className="inline-flex items-center rounded-md px-3 py-2 text-sm font-medium border hover:bg-gray-50 dark:hover:bg-gray-800"
                                onClick={handleCopySubjectAndBody}
                            >
                                {t("copySubjectAndBody")}
                            </button>
                            <button
                                type="button"
                                className="inline-flex items-center rounded-md px-3 py-2 text-sm font-medium border hover:bg-gray-50 dark:hover:bg-gray-800"
                                onClick={handleCopyBody}
                            >
                                {t("copyBody")}
                            </button>
                        </div>

                        <p className="ac-reply-hint">{words.replyHint}</p>
                        {copyStatus && <p className="ac-copy-status" role="status">{copyStatus}</p>}
                        <details className="ac-technical"><summary>{words.technical}</summary><div className="grid grid-cols-1 gap-4">
                            <ViewInput currentLng={currentLng} label="IP" value={f?.ip ?? ""} forceTextLTR/>
                            <ViewInput currentLng={currentLng} label="User Agent" value={f?.userAgent ?? ""} forceTextLTR/>
                        </div></details>
                    </form>
                </TabScope>
            </div>
        );
    }
);

ViewContactSubmissionForm.displayName = "ViewContactSubmissionForm";
export default ViewContactSubmissionForm;



