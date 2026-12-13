import {JSX} from "react";
import Image from "next/image";

/** Avatar using Next/Image; falls back to initials */
export function UserAvatar(
    {
        imageUrl,
        initials,
        size, // px
    }: {
        imageUrl?: string | null;
        initials: string;
        size: number;
    }): JSX.Element {
    if (imageUrl) {
        return (
            <span
                className="relative rounded-full overflow-hidden"
                style={{width: size, height: size}}
            >
        <Image
            src={imageUrl}
            alt="User avatar"
            fill
            sizes={`${size}px`}
            className="object-cover rounded-full"
            priority={false}
        />
      </span>
        );
    }

    return (
        <span
            className="flex items-center justify-center rounded-full bg-red-500/90 text-white font-semibold select-none"
            style={{width: size, height: size, fontSize: Math.max(10, Math.floor(size / 2.6))}}
        >
      {initials}
    </span>
    );
}
