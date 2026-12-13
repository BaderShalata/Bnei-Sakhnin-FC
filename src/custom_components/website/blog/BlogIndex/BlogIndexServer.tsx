import prisma from "@/custom_utils/prisma";
import type {JSX} from "react";
import PostQueries, {type GetAllPostsResult, PostWithRelations} from "@/db/queries/PostQueries";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import type {SortModel, FilterModel} from "@nextjs-shared/shared";
import {defaultLng} from "@/config/localizationConfig";
import {type ContentStatusModel, type VisibilityModel} from "@/config/dbEnumMaperConfig";
import {pathBase} from "@/custom_utils/urlUtils";
import {resolveImageUrl} from "@/custom_utils/imageUrlUtils";
import BlogIndexClient from "./BlogIndexClient";
import type {MultiLangValue} from "@nextjs-shared/shared";

export interface BlogCardModel {
    id: string;
    href: string;
    title: MultiLangValue;
    summary: MultiLangValue;
    dateISO: string;
    image: string | null;
    category?: {id:string;name:MultiLangValue} | null;
}

export interface BlogPaginationModel {
    currentPage: number;
    totalPages: number;
    basePath: string; // locale-aware path to /blog
}

const PAGE_SIZE = 10 as const;

const SORTS = [
    {field: "publishedAt", operation: "desc"},
    {field: "createdAt", operation: "desc"},
] satisfies ReadonlyArray<SortModel>;

export default async function BlogIndexServer(
    {
        params: {lng = defaultLng} = {} as { lng?: string },
        paging: {page = 1} = {},
    }: {
        params?: { lng?: string };
        paging?: { page?: number };
    }
): Promise<JSX.Element> {
    const queries = new PostQueries();
    const publishedCount=await prisma.post.count({where:{status:"PUBLISHED",visibility:"PUBLIC"}});

    // Typed DB-level filters
    const filters: FilterModel[] = [
        {field: "status", operation: "=", value: "PUBLISHED" as ContentStatusModel},
        {field: "visibility", operation: "=", value: "PUBLIC" as VisibilityModel},
    ];

    const result: GetAllPostsResult<PostWithRelations> | null = await queries.getAllPosts({
        withTotalCounts: true,
        pagination: {
            page:1,
            pageSize:Math.max(1,publishedCount),
            filters,
            sorts: [...SORTS],
        },
    });

    const items: BlogCardModel[] = (result?.data ?? []).map((p) => {
        const d = (p.publishedAt ?? p.createdAt) as Date;
        const img = resolveImageUrl(p);
        return {
            id: p.id,
            category:p.category?{id:p.category.id,name:parseToMultiLangValue(p.category.name)}:null,
            href: p.slugKey ? pathBase(`/blog/${p.slugKey}`, lng) : pathBase(`/blog/${p.id}`, lng),
            title: parseToMultiLangValue(p.title),
            summary: parseToMultiLangValue(p.summary),
            dateISO: (d instanceof Date ? d : new Date(d)).toISOString(),
            image: img || null,
        };
    });

    const total = typeof result?.totalCount === "number" ? result?.totalCount : 0;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

    const pagination: BlogPaginationModel = {
        currentPage: page,
        totalPages,
        basePath: pathBase("/blog", lng),
    };

    return <BlogIndexClient items={items} pagination={pagination}/>;
}

