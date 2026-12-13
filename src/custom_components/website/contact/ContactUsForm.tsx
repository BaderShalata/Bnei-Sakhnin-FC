"use client";
import ClubSocial from "../redesign/ClubSocial";


import "../redesign/contact.css";
import {MessageCircle, ShieldCheck, Send} from "lucide-react";
import React, {JSX, useMemo, useState, useCallback} from "react";
import {useTranslation} from "@/app/i18n/client_translation";
import {languages} from "@/config/localizationConfig";
import {useFormInput} from "@/custom_hooks/formHooks/useFormInput";
import {useRegularForm} from "@/custom_hooks/formHooks/useRegularForm";

import CMultiLangInput from "@/custom_components/Form/CMultiLangInput";
import {CButton} from "@nextjs-shared/shared";
import SingleFileDropzone from "@/custom_components/Form/SingleFileDropzone";
import {CTextArea} from "@nextjs-shared/shared";

import {useSaveContactUsServices} from "@/custom_services/website/contactUsServices";
import {contactUsImageAttachmentKey} from "@/config/mediaUploadProcessesConfig";
import {ContactUsModel} from "@/custom_models/website/contactUsModels";
import {MOBILE_EXAMPLE} from "@/config/appConfig";

export default function ContactUsForm(): JSX.Element {
    const {t, currentLng} = useTranslation();

    const emptyState: ContactUsModel = useMemo(
        () => ({fullName: "", phone: "", email: "", message: "", imageMediaId: ""}),
        []
    );

    const {state: bodyData, handleInputChange, reset} =
        useFormInput<ContactUsModel>(emptyState, currentLng);

    const [uploading, setUploading] = useState(false);

    // Bump this to force-reset SingleFileDropzone after successful submit/onReset
    const [resetToken, setResetToken] = useState<number>(0);

    const onReset = useCallback(() => {
        reset();
        // Important: force reset the dropzone UI + clear its internal file state
        setResetToken((x) => x + 1);
    }, [reset]);

    const {inProgress, register, errors, onSubmit, requiredFields} =
        useRegularForm<ContactUsModel>({onReset}, bodyData, useSaveContactUsServices);

    const copy = currentLng === 'heb' ? {title:'נשארים בקשר',sub:'האוהדים הם חלק מהדרך שלנו. נשמח לשמוע מכם.',form:'שלחו לנו הודעה',hint:'שאלות, הצעות או פנייה למועדון — אנחנו כאן.',attach:'אפשר לצרף תמונה כדי לעזור לנו להבין את הפנייה.'} : currentLng === 'eng' ? {title:'Let’s stay in touch',sub:'Our supporters are part of our story. We’d love to hear from you.',form:'Send us a message',hint:'Questions, suggestions or club inquiries — we’re here.',attach:'You can attach an image to help explain your inquiry.'} : {title:'خلّينا على تواصل',sub:'جمهورنا جزء من حكايتنا. يسعدنا نسمع منكم.',form:'أرسل لنا رسالة',hint:'سؤال، اقتراح، أو استفسار عن النادي — نحن هنا.',attach:'يمكنك إرفاق صورة تساعدنا على فهم رسالتك.'};
    return (
        <section className="ct-page" dir={currentLng === 'eng' ? 'ltr' : 'rtl'}>
            <header className="ct-hero"><div className="club-wrap"><span>BNEI SAKHNIN / CONTACT</span><h1>{copy.title}</h1><p>{copy.sub}</p></div></header>
            <div className="club-wrap ct-layout">
                <div className="ct-grid">
                    <aside className="ct-info">
                        <div className="ct-info-card"><MessageCircle size={32}/><h2>{t('contactTitle')}</h2><p>{copy.hint}</p><div className="ct-info-note"><Send size={18}/><p>{t('contactNote')}</p></div><div className="ct-info-note"><ShieldCheck size={20}/><p>{t('privacyHint')}</p></div><p className="ct-attachment-tip">{copy.attach}</p><ClubSocial/><img className="ct-crest" src="/assets/brand/sakhnin-crest.png" alt=""/></div>
                    </aside>
                    <div className="ct-form-column">
                        <form onSubmit={onSubmit} className="w-full">
                            <div
                                className="ct-form-card">
                                <h2 className="ct-form-title">{copy.form}</h2><p className="ct-form-intro">{t("contactIntro")}</p><div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                                    {/* full name */}
                                    <div className="sm:col-span-2">
                                        <CMultiLangInput
                                            {...register("fullName")}
                                            id="fullName"
                                            name="fullName"
                                            placeholder={t("yourFullName")}
                                            label={t("fullName")}
                                            error={errors.fullName}
                                            disabled={inProgress || uploading}
                                            initValue={bodyData?.fullName}
                                            onChange={handleInputChange}
                                            isRequired={requiredFields.some((f) => f === "fullName")}
                                            formLocale={currentLng}
                                            className="w-full"
                                            tipText={t("fullNameDescription")}
                                        />
                                    </div>

                                    {/* phone */}
                                    <div className="sm:col-span-1">
                                        <CMultiLangInput
                                            {...register("phone")}
                                            alwaysLTR
                                            type="text"
                                            sanitizeAs="phone"
                                            id="phone"
                                            name="phone"
                                            placeholder={t("yourMobileNumber")}
                                            label={t("mobileNumber")}
                                            error={errors.phone}
                                            disabled={inProgress || uploading}
                                            initValue={bodyData?.phone}
                                            onChange={handleInputChange}
                                            isRequired={requiredFields.some((f) => f === "phone")}
                                            formLocale={currentLng}
                                            className="w-full"
                                            tipText={t("mobileOptionalTip")}
                                            description={t("mobileNumberDescription", {
                                                exampleNumber: `\u202A${MOBILE_EXAMPLE}\u202C`,
                                            })}
                                        />
                                    </div>

                                    {/* email */}
                                    <div className="sm:col-span-1">
                                        <CMultiLangInput
                                            {...register("email")}
                                            type="text"
                                            id="email"
                                            name="email"
                                            placeholder={t("yourEmail")}
                                            label={t("email")}
                                            error={errors.email}
                                            disabled={inProgress || uploading}
                                            initValue={bodyData?.email}
                                            onChange={handleInputChange}
                                            isRequired={requiredFields.some((f) => f === "email")}
                                            formLocale={currentLng}
                                            className="w-full"
                                        />
                                    </div>

                                    {/* message */}
                                    <div className="sm:col-span-2">
                                    <CTextArea
                                        t={t}
                                        languages={languages}
                                        {...register("message")}
                                        id="message"
                                        name="message"
                                            placeholder={t("yourMessage")}
                                            label={t("message")}
                                            error={errors.message}
                                            disabled={inProgress || uploading}
                                            initValue={bodyData?.message}
                                            onChange={
                                                handleInputChange as unknown as React.ChangeEventHandler<HTMLTextAreaElement>
                                            }
                                            isRequired={requiredFields.some((f) => f === "message")}
                                            formLocale={currentLng}
                                            className="w-full"
                                            rows={6}
                                            tipText={t("messageTip")}
                                        />
                                    </div>

                                    {/* image */}
                                    <div className="sm:col-span-2">
                                        <SingleFileDropzone
                                            name="imageMediaId"
                                            id="imageMediaId"
                                            label={t("imageMediaId")}
                                            processKey={contactUsImageAttachmentKey}
                                            isRequired={requiredFields.some((f) => f === "imageMediaId")}
                                            error={errors.imageMediaId}
                                            onChangeAction={handleInputChange}
                                            setParentInProgressAction={setUploading}
                                            allowedExtensions={["jpg", "jpeg", "png", "webp", "gif"]}
                                            allowedMimeTypes={[
                                                "image/jpeg",
                                                "image/png",
                                                "image/webp",
                                                "image/gif",
                                            ]}
                                            initValue={null}
                                            allowReplace
                                            disabled={inProgress}
                                            variant="compact"
                                            tipText={t("imageDescription")}
                                            resetToken={resetToken}
                                        />
                                    </div>

                                    {/* footer */}
                                    <div
                                        className="sm:col-span-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                        <span className="text-xs text-zinc-400">{t("privacyHint")}</span>
                                        <CButton
                                            type="submit"
                                            text={t("submit")}
                                            loading={inProgress || uploading}
                                            className="ct-submit w-full sm:w-auto"
                                        />
                                    </div>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </section>
    );
}
