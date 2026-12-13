import sharp from "sharp";

const supportedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function optimizePostImage(input: Buffer, mimeType: string) {
    if (!supportedTypes.has(mimeType)) return null;

    const image = sharp(input, {limitInputPixels: 40_000_000, animated: true});
    const metadata = await image.metadata();
    if ((metadata.pages ?? 1) > 1) return null;
    if (!metadata.format || !supportedTypes.has(`image/${metadata.format}`)) throw new Error("Invalid image");

    const limit = 1920;
    const {data, info} = await image.rotate().resize({
        width: limit,
        height: limit,
        fit: "inside",
        withoutEnlargement: true,
    }).webp({quality: 78, effort: 5}).toBuffer({resolveWithObject: true});

    if (data.length >= input.length && (metadata.width ?? 0) <= limit && (metadata.height ?? 0) <= limit) return null;
    return {buffer: data, width: info.width, height: info.height};
}
