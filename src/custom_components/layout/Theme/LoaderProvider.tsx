"use client";
import {ReactElement, useEffect} from "react";
import Loader from "@/custom_components/layout/Theme/Loader";
import {useLoaderStore} from "@nextjs-shared/shared";
import {usePathname, useRouter} from "next/navigation";
import NProgress from "nprogress";

export default function LoaderProvider(): null | ReactElement {
    const {isLoading, setLoading} = useLoaderStore();
    const path = usePathname();
    const router = useRouter();

    useEffect(() => {
        //todo: this is temp fix, see https://github.com/TheSGJ/nextjs-toploader/issues/56
        NProgress.done();
    }, [path, router]);

    useEffect(() => {
        setLoading(false);  // set isLoading to false when path changes
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [path]);

    if (isLoading) {
        return (
            <div className="fixed z-50 inset-0 flex items-center justify-center bg-white dark:bg-black">
                <Loader fullScreenHeight={true} size={150}/>
            </div>
        );
    } else {
        return null;
    }
}
