import {
    contactUsImageAttachmentKey,
    markdownImageAttachmentKey,
    matchHighlightCoverMediaKey, matchHighlightVideoMediaKey, playerProfileImageKey,
    postHeroImageKey,
    sliderSlideImageKey, teamLogoImageKey,
    userPersonalPhotoKey,
} from "@/config/mediaUploadProcessesConfig";

export interface RuleType {
    minFileSize: number | null;
    maxFileSize: number | null;
    allowedExtensions: string[];
    allowedMimeTypes: string[];
    minWidth: number | null;
    minHeight: number | null;
    maxWidth: number | null;
    maxHeight: number | null;
    minVideoLength: number | null;
    maxVideoLength: number | null;

}

export interface MediaUploadProcess {
    processKey: string;
    requiresAuth: boolean;
    rules: RuleType;
}

export const mediaUploadProcessesDB: MediaUploadProcess[] = [
    {
        processKey: userPersonalPhotoKey,
        requiresAuth: true,
        rules: {
            minFileSize: null,
            maxFileSize: 20 * 1024 * 1024, // 20MB
            allowedExtensions: ["jpg", "jpeg", "png"],
            allowedMimeTypes: ["image/jpeg", "image/png"],
            minWidth: 250,
            minHeight: 250,
            maxWidth: null,
            maxHeight: null,
            minVideoLength: null,
            maxVideoLength: null
        }
    },
    {
        processKey: sliderSlideImageKey,
        requiresAuth: true,
        rules: {
            minFileSize: null,
            maxFileSize: 20 * 1024 * 1024, // 20MB
            allowedExtensions: ["jpg", "jpeg", "png"],
            allowedMimeTypes: ["image/jpeg", "image/png"],
            minWidth: 250,
            minHeight: 250,
            maxWidth: null,
            maxHeight: null,
            minVideoLength: null,
            maxVideoLength: null
        }
    },
    {
        processKey: postHeroImageKey,
        requiresAuth: true,
        rules: {
            minFileSize: null,
            maxFileSize: 20 * 1024 * 1024, // 20MB
            allowedExtensions: ["jpg", "jpeg", "png"],
            allowedMimeTypes: ["image/jpeg", "image/png"],
            minWidth: 250,
            minHeight: 250,
            maxWidth: null,
            maxHeight: null,
            minVideoLength: null,
            maxVideoLength: null
        }
    },
    {
        processKey: markdownImageAttachmentKey,
        requiresAuth: true,
        rules: {
            minFileSize: null,
            maxFileSize: 20 * 1024 * 1024, // 20MB
            allowedExtensions: ["jpg", "jpeg", "png"],
            allowedMimeTypes: ["image/jpeg", "image/png"],
            minWidth: 250,
            minHeight: 250,
            maxWidth: null,
            maxHeight: null,
            minVideoLength: null,
            maxVideoLength: null
        }
    },
    {
        processKey: matchHighlightCoverMediaKey,
        requiresAuth: true,
        rules: {
            minFileSize: null,
            maxFileSize: 20 * 1024 * 1024, // 20MB
            allowedExtensions: ["jpg", "jpeg", "png"],
            allowedMimeTypes: ["image/jpeg", "image/png"],
            minWidth: 250,
            minHeight: 250,
            maxWidth: null,
            maxHeight: null,
            minVideoLength: null,
            maxVideoLength: null
        }
    },
    {
        processKey: playerProfileImageKey,
        requiresAuth: true,
        rules: {
            minFileSize: null,
            maxFileSize: 20 * 1024 * 1024, // 20MB
            allowedExtensions: ["jpg", "jpeg", "png"],
            allowedMimeTypes: ["image/jpeg", "image/png"],
            minWidth: 250,
            minHeight: 250,
            maxWidth: null,
            maxHeight: null,
            minVideoLength: null,
            maxVideoLength: null
        }
    },
    {
        processKey: teamLogoImageKey,
        requiresAuth: true,
        rules: {
            minFileSize: null,
            maxFileSize: 20 * 1024 * 1024, // 20MB
            allowedExtensions: ["jpg", "jpeg", "png"],
            allowedMimeTypes: ["image/jpeg", "image/png"],
            minWidth: 250,
            minHeight: 250,
            maxWidth: null,
            maxHeight: null,
            minVideoLength: null,
            maxVideoLength: null
        }
    },
    {
        processKey: contactUsImageAttachmentKey,
        requiresAuth: false,
        rules: {
            minFileSize: null,
            maxFileSize: 20 * 1024 * 1024, // 20MB
            allowedExtensions: ["jpg", "jpeg", "png"],
            allowedMimeTypes: ["image/jpeg", "image/png"],
            minWidth: 250,
            minHeight: 250,
            maxWidth: null,
            maxHeight: null,
            minVideoLength: null,
            maxVideoLength: null
        }
    },
    {
        processKey: matchHighlightVideoMediaKey ,
        requiresAuth: true,
        rules: {
            minFileSize: null,
            maxFileSize: 700 * 1024 * 1024, // 700 MB
            allowedExtensions: ["mp4"],
            allowedMimeTypes: ["video/mp4"],
            minWidth: null,
            minHeight: null,
            maxWidth: null,
            maxHeight: null,
            minVideoLength: null,
            maxVideoLength: null
        }
    },
];
