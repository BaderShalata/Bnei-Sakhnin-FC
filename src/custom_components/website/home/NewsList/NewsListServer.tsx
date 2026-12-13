import type {JSX} from 'react';
import PostQueries from '@/db/queries/PostQueries';
import {parseToMultiLangValue} from '@nextjs-shared/shared';
import type {MultiLangValue} from '@nextjs-shared/shared';
import NewsListClient from './NewsListClient';
import {pathBase} from '@/custom_utils/urlUtils';
import {defaultLng} from '@/config/localizationConfig';
import {resolveImageUrl} from '@/custom_utils/imageUrlUtils';
import prisma from '@/custom_utils/prisma';

export interface NewsCardModel {
    id: string;
    href: string;
    title: MultiLangValue;
    summary: MultiLangValue;
    dateISO: string;
    image: string | null;
}

export default async function NewsListServer({params: {lng = defaultLng} = {}}: {params?: {lng?: string}}): Promise<JSX.Element> {
    // Sort by the same effective date displayed on the card, BEFORE limiting.
    // PostgreSQL DESC otherwise places NULL publishedAt rows ahead of dated news.
    const ids = await prisma.$queryRaw<Array<{id: string}>>`
        SELECT "id" FROM "Post"
        WHERE "status" = 'PUBLISHED' AND "visibility" = 'PUBLIC'
        ORDER BY COALESCE("publishedAt", "createdAt") DESC, "createdAt" DESC, "id" DESC
        LIMIT 2
    `;
    const queries = new PostQueries();
    const posts = await Promise.all(ids.map(row => queries.getPostById(row.id)));
    const items: NewsCardModel[] = posts.flatMap(post => {
        if (!post || post.status !== 'PUBLISHED' || post.visibility !== 'PUBLIC') return [];
        return [{
            id: post.id,
            href: pathBase(`/blog/${post.slugKey || post.id}`, lng),
            title: parseToMultiLangValue(post.title),
            summary: parseToMultiLangValue(post.summary),
            dateISO: (post.publishedAt ?? post.createdAt).toISOString(),
            image: resolveImageUrl(post) || null,
        }];
    });
    return <NewsListClient items={items}/>;
}
