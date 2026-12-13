import {JSX} from "react";
import Image from "next/image";

export default async function FullScreenLoader(): Promise<JSX.Element> {
    return (
        <div className="flex items-center justify-center h-screen w-screen bg-black">
            <div className="relative flex items-center justify-center">
                {/* Outer circle rotating slowly */}
                <div className="absolute w-48 h-48 rounded-full border-4 border-red-600/20 animate-spin-slow"/>

                {/* Inner circle rotating fast in reverse */}
                <div
                    className="absolute w-36 h-36 rounded-full border-4 border-red-600/40 border-t-transparent animate-spin-fast"/>

                <Image
                    src="/assets/images/logo/logo.svg"
                    alt="Sakhnin FC Logo"
                    width={130}
                    height={130}
                    className="z-10 drop-shadow-[0_0_25px_rgba(220,38,38,0.9)] animate-pulse"
                    priority
                />
            </div>
        </div>
    );
}
