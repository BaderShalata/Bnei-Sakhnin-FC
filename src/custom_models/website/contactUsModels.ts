export interface ContactUsModel {
    fullName: string;
    phone?: string;
    email?: string;
    message: string;
    imageMediaId?: string | null; // Media.id (UUID) or null
}

export interface ContactUsResponseModel {
    id?: string;
}
