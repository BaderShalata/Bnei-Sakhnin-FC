import {MediaUploadProcessRule} from "@/generated/prisma/client";
import type {MediaDetailsModel, ValidationMediaResultModel} from "@/models/core/mediaModels";
import {fileTypeFromBuffer} from "file-type";
import sizeOf from "image-size";
import {blobToUint8Array} from "@nextjs-shared/shared";

export const isValidFile = async (
    file: Blob,
    mediaUploadProcessRule: MediaUploadProcessRule
): Promise<ValidationMediaResultModel> => {

    const details: MediaDetailsModel = {};
    const fileBytes = await blobToUint8Array(file);
    const fileBuffer = Buffer.from(fileBytes);
    const allowedExtensions: string[] = mediaUploadProcessRule.allowedExtensions ?? [];
    const allowedMimeTypes: string[] = mediaUploadProcessRule.allowedMimeTypes ?? [];
    const minFileSize: number | null = mediaUploadProcessRule.minFileSize ?? null;
    const maxFileSize: number | null = mediaUploadProcessRule.maxFileSize ?? null;
    const minWidth: number | null = mediaUploadProcessRule.minWidth ?? null;
    const minHeight: number | null = mediaUploadProcessRule.minHeight ?? null;
    const maxWidth: number | null = mediaUploadProcessRule.maxWidth ?? null;
    const maxHeight: number | null = mediaUploadProcessRule.maxHeight ?? null;

    // Validate File Size
    const fileSize: number = fileBuffer.length;
    details.fileSize = fileSize;
    if (minFileSize && fileSize < minFileSize) {
        return {valid: false, message: `File size is too small: ${fileSize} bytes`};
    }

    if (maxFileSize && fileSize > maxFileSize) {
        return {valid: false, message: `File size is too large: ${fileSize} bytes`};
    }

    // Validate File Type and Extension
    const detectedFileType = await fileTypeFromBuffer(fileBuffer);

    if (!detectedFileType) return {valid: false, message: "Invalid file type"};

    details.ext = detectedFileType.ext;
    details.mime = detectedFileType.mime;

    if (!allowedExtensions.includes(detectedFileType.ext)) return {valid: false, message: "Invalid file extension"};
    if (!allowedMimeTypes.includes(detectedFileType.mime)) return {valid: false, message: "Invalid MIME type"};

    // Validate Dimensions (For Images)
    if (['image/jpeg', 'image/png'].includes(detectedFileType.mime)) {
        const dimensions = sizeOf(fileBuffer);
        if (!dimensions.width || !dimensions.height) return {valid: false, message: "Invalid image dimensions"};
        details.width = dimensions.width;
        details.height = dimensions.height;
        if (minWidth && dimensions.width < minWidth) return {
            valid: false,
            message: "Image should be at least " + minWidth + "px wide"
        };
        if (maxWidth && dimensions.width > maxWidth) return {
            valid: false,
            message: "Image should be at most " + maxWidth + "px wide"
        };
        if (minHeight && dimensions.height < minHeight) return {
            valid: false,
            message: "Image should be at least " + minHeight + "px tall"
        };
        if (maxHeight && dimensions.height > maxHeight) return {
            valid: false,
            message: "Image should be at most " + maxHeight + "px tall"
        };
    }


    // Validate Video Length (if applicable)
    // if (detectedFileType.mime.startsWith('video/') && (minVideoLength || maxVideoLength)) {
    //     //todo:
    //     // Your logic here to validate video length
    //     // This might require a different package to read video metadata
    // }

    return {
        valid: true,
        details: details
    };
};
