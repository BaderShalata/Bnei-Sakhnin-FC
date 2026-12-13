"use client";
import Image, {ImageProps} from "next/image";
import {useState, CSSProperties} from "react";

/** Extend Next ImageProps with preload (Next 14+/15 API) */
type ImagePropsWithPreload = ImageProps & { preload?: boolean };

type ServerImageProps = Omit<ImagePropsWithPreload, "src"> & {
    src: string;
    alt: string;
    /** optional local/remote placeholder if the real src fails */
    fallbackSrc?: string;
    /** extra classes for the wrapper (optional) */
    wrapperClassName?: string;
};

/**
 * A Next‑Image wrapper that
 *  1) shows a spinner while the image is loading
 *  2) reserves the same size to prevent layout shifts
 *  3) swaps to a fallback if loading fails
 *  4) maps legacy `priority` -> `preload` and NEVER forwards `priority` to <Image/>
 */
export default function ServerImage(
    {
        src,
        alt,
        fallbackSrc = "/assets/images/placeholder/no-image.png",
        wrapperClassName = "",
        style,
        ...rest
    }: ServerImageProps) {
    const [loaded, setLoaded] = useState(false);
    const [failed, setFailed] = useState(false);

    /* ------------------------------------------------------------------ */
    /* Split props that collide with `fill` and intercept priority/preload */
    /* ------------------------------------------------------------------ */
    const {
        fill,
        width,
        height,
        className,

        // >>> prevent passing 'priority' to <Image/>:
        // accept it for backward-compat, but do not forward
        priority, // legacy flag (may be provided by callers)
        preload,  // modern flag (preferred)

        // caller may provide explicit values — we compute safe defaults below
        loading,
        fetchPriority,

        // the rest goes to <Image/> safely
        ...imgProps
    } = rest as ImagePropsWithPreload;

    /* Remove width/height completely when `fill` is present */
    const imageWidth = fill ? undefined : width;
    const imageHeight = fill ? undefined : height;

    /* Reserve wrapper space only when numeric width/height */
    const wrapperStyle: CSSProperties = {};
    if (!fill && typeof imageWidth === "number") wrapperStyle.width = `${imageWidth}px`;
    if (!fill && typeof imageHeight === "number") wrapperStyle.height = `${imageHeight}px`;

    /* Build safe style object for <Image> */
    const imageStyle: CSSProperties = {
        ...style,
        ...(failed && !fill ? {width: "auto", height: "auto"} : {}),
    };

    /* Ensure parent has explicit box when `fill` */
    const wrapperClasses = ["relative", fill ? "h-full w-full" : "", wrapperClassName]
        .filter(Boolean)
        .join(" ");

    /* ---------------- LCP helpers ----------------
       Prefer new `preload` API.
       If only legacy `priority` is provided, treat it as preload=true.
       Never forward `priority` to <Image />. */
    const effectivePreload: boolean | undefined = typeof preload === "boolean" ? preload : (priority ? true : undefined);

    const computedLoading: ImageProps["loading"] =
        loading ?? (effectivePreload ? "eager" : undefined);

    const computedFetchPriority: ImageProps["fetchPriority"] =
        fetchPriority ?? (effectivePreload ? "high" : undefined);

    return (
        <div className={wrapperClasses} style={{...wrapperStyle, lineHeight: 0}}>
            {/* Spinner overlay – visible until onLoad/onError */}
            {!loaded && (
                <div className="absolute inset-0 flex items-center justify-center bg-transparent">
                    <svg className="size-6 animate-spin text-gray-400" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"/>
                    </svg>
                </div>
            )}

            {/* The actual image element */}
            <Image
                {...imgProps}
                src={failed ? fallbackSrc : src}
                alt={alt}
                fill={fill}
                width={imageWidth}
                height={imageHeight}
                unoptimized
                /* new API */
                preload={effectivePreload}
                loading={computedLoading}
                fetchPriority={computedFetchPriority}
                onLoad={() => setLoaded(true)}
                onError={() => {
                    setFailed(true);
                    setLoaded(true); // stop spinner even if failed
                }}
                className={`${className ?? ""} ${!loaded ? "invisible" : ""}`}
                style={imageStyle}
            />
        </div>
    );
}
