import {markdownImageAttachmentKey, postHeroImageKey} from "@/config/mediaUploadProcessesConfig";
import {optimizePostImage} from "@/custom_utils/optimizePostImage";
import {NextRequest} from "next/server";
import mime from "mime";
import {join} from "path";
import {stat, mkdir, writeFile} from "fs/promises";
import {ServerResponse} from "@nextjs-shared/shared";
import {errorResponse, successResponse} from "@nextjs-shared/shared";
import {MediaUploadProcessRule} from "@/generated/prisma/client";
import type {MediaData, MediaDetailsModel, MediaType, ValidationMediaResultModel} from "@/models/core/mediaModels";
import MediaQueries, {MediaWithRelations} from "@/db/queries/MediaQueries";
import type {UserModel} from "@nextjs-shared/shared";
import MediaUploadProcessQueries, {MediaUploadProcessWithRelations} from "@/db/queries/MediaUploadProcessQueries";
import {getUserFromRequest} from "@/custom_services/user/userServices";
import {getFileType} from "@nextjs-shared/shared";
import ServerQueries from "@/db/queries/ServerQueries";
import {uniqueSuffix} from "@nextjs-shared/shared";
import {isValidFile} from "@/custom_utils/mediaUtils";

export async function POST(request: NextRequest) {
    const processKey: string = request.headers.get("ProcessKey") ?? "";

    if (processKey) {
        const mediaUploadProcess: MediaUploadProcessWithRelations | null =
            await new MediaUploadProcessQueries().getByKey(processKey);

        const mediaUploadProcessRule: MediaUploadProcessRule | null =
            mediaUploadProcess?.mediaUploadProcessRule?.[0] ?? null;

        if (mediaUploadProcess && mediaUploadProcessRule) {
            const user: UserModel | null = await getUserFromRequest(request);

            if (mediaUploadProcess.requiresAuth && !user) {
                return new ServerResponse(errorResponse({}), 403);
            }

            const formData = await request.formData();
            const file = formData.get("file") as Blob | null;

            if (!file) {
                return new ServerResponse(errorResponse({}), 400);
            }

            const validStatus: ValidationMediaResultModel = await isValidFile(file, mediaUploadProcessRule);
            if (!validStatus.valid) {
                return new ServerResponse(errorResponse({message: validStatus.message}), 400);
            }

            const type = getFileType(file.type);

            const original = Buffer.from(await file.arrayBuffer());
            let optimized: Awaited<ReturnType<typeof optimizePostImage>> = null;
            if (processKey === postHeroImageKey || processKey === markdownImageAttachmentKey) {
                try {
                    optimized = await optimizePostImage(original, file.type);
                } catch {
                    return new ServerResponse(errorResponse({message: "Invalid image"}), 400);
                }
            }
            const buffer = optimized?.buffer ?? original;
            const extension = optimized ? "webp" : mime.getExtension(file.type);
            const now = new Date();
            const year = now.getFullYear();
            const month = String(now.getMonth() + 1).padStart(2, "0");
            const day = String(now.getDate()).padStart(2, "0");
            const hour = String(now.getHours()).padStart(2, "0");
            const minute = String(now.getMinutes()).padStart(2, "0");

            const dateStr = `${type}/${year}/${month}/${day}/${hour}/${minute}`;
            const relativeUploadDir = `/media/${dateStr}`;

            const server = await new ServerQueries().getFirstServer();
            const absoluteUploadDir = server?.absolutePath ?? process.cwd();
            const uploadDir = join(
                absoluteUploadDir,
                server?.absolutePath ? relativeUploadDir.substring(1) : `public${relativeUploadDir}`
            );

            try {
                await stat(uploadDir);
            } catch (e: unknown) {
                if (e instanceof Error && "code" in e && (e as { code?: string }).code === "ENOENT") {
                    await mkdir(uploadDir, {recursive: true});
                } else {
                    console.error("Error while trying to create directory when uploading a file\n", e);
                    return new ServerResponse(errorResponse({}), 500);
                }
            }

            try {
                const uniqueStr: string = uniqueSuffix();
                const filename: string = `${uniqueStr}.${extension}`;
                await writeFile(`${uploadDir}/${filename}`, buffer);

                const details: MediaDetailsModel = {};
                const width = optimized?.width ?? validStatus.details?.width;
                const height = optimized?.height ?? validStatus.details?.height;
                if (width) details.width = width;
                if (height) details.height = height;
                const mediaData: MediaData = {
                    url: relativeUploadDir,
                    filename: filename,
                    fileExtension: optimized ? "webp" : validStatus.details?.ext ?? "",
                    mimeType: optimized ? "image/webp" : validStatus.details?.mime ?? "",
                    type: type.toUpperCase() as MediaType,
                    size: optimized ? buffer.length : validStatus.details?.fileSize,
                    order: 0,
                    details: details,
                    tags: ["original"],
                    serverId: server?.absolutePath ? server.id : null,
                    parentId: null,
                    uploadedByUserId: user?.id,
                    mediaUploadProcessRuleId: mediaUploadProcessRule.id,
                };

                const media: MediaWithRelations | null = await new MediaQueries().create(mediaData);

                // Important: return publicUrl for immediate usage in the editor
                const publicUrl = `${relativeUploadDir}/${filename}`;

                return new ServerResponse(
                    successResponse({data: {
                        mediaId: media?.id,
                        publicUrl,
                        imageUrl: media ? new MediaQueries().generateFullUrl(media) : publicUrl,
                    }}),
                    200
                );
            } catch (e) {
                console.error("Error while trying to upload a file\n", e);
                return new ServerResponse(errorResponse({}), 500);
            }
        }
    }

    return new ServerResponse(errorResponse({}), 400);
}
