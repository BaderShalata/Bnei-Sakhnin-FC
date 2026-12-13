import type {JSX} from "react";
import BlogIndexServer from "@/custom_components/website/blog/BlogIndex/BlogIndexServer";

type Params = Promise<{ lng?: string }>;
type SearchParams = Promise<{ page?: string }>;

export default async function Page(
    {params, searchParams}: { params: Params; searchParams: SearchParams }
): Promise<JSX.Element> {
    const {lng} = await params;
    const {page: pageRaw} = await searchParams;

    const pageNum: number = Number(pageRaw);
    const page: number = Number.isFinite(pageNum) && pageNum > 0 ? pageNum : 1;

    return <BlogIndexServer params={{lng}} paging={{page}}/>;
}
