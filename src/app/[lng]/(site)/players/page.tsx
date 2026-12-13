import type {JSX} from "react";
import PlayersIndexServer from "@/custom_components/website/players/PlayersIndex/PlayersIndexServer";

type Params = Promise<{ lng?: string }>;
type SearchParams = Promise<{ page?: string }>;

export default async function Page(
    {params, searchParams}: { params: Params; searchParams: SearchParams }
): Promise<JSX.Element> {
    const {lng} = await params;
    const {page: pageRaw} = await searchParams;

    const n = Number(pageRaw);
    const page = Number.isFinite(n) && n > 0 ? n : 1;

    return <PlayersIndexServer params={{lng}} paging={{page}}/>;
}
