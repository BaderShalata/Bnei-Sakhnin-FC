export interface MediaDetailsModel {
    fileSize?: number;
    ext?: string;
    mime?: string;
    height?: number;
    width?: number;
}

export interface ValidationMediaResultModel {
    valid: boolean;
    message?: string,
    details?: MediaDetailsModel
}

export interface MediaDetailsModel {
    height?: number;
    width?: number;
}

export enum MediaType {
    IMAGE = "IMAGE",
    DOCUMENT = "DOCUMENT",
    VIDEO = "VIDEO",
    TEXT = "TEXT",
    AUDIO = "AUDIO",
    COMPRESSED = "COMPRESSED",
    OTHER = "OTHER"
}

export interface MediaData{
    url: string,
    filename: string,
    fileExtension: string,
    mimeType: string,
    type: MediaType,
    size?: number | null,
    order?: number,
    details?: MediaDetailsModel,
    tags?: string[],
    serverId?: string | null,
    parentId?: string | null,
    uploadedByUserId?: string| null,
    mediaUploadProcessRuleId: string,
}
