import type {MetadataRoute} from "next";
import prisma from "@/custom_utils/prisma";
import {FAV_TEAM_ID} from "@/config/apiConfigs";
import {languages, locales, origin, sections} from "@/custom_utils/club-seo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const [posts, players, highlights, matches] = await Promise.all([
        prisma.post.findMany({
            where: {status: "PUBLISHED", visibility: "PUBLIC"},
            select: {id: true, slugKey: true, updatedAt: true, publishedAt: true},
        }),
        prisma.player.findMany({
            where: {status: "PUBLISHED", visibility: "PUBLIC"},
            select: {id: true, updatedAt: true},
        }),
        prisma.matchHighlight.findMany({
            where: {visibility: "PUBLIC"},
            select: {id: true, slugKey: true, updatedAt: true, publishedAt: true},
        }),
        prisma.match.findMany({
            where: {OR: [
                {homeTeam: {externalNumericId: FAV_TEAM_ID}},
                {awayTeam: {externalNumericId: FAV_TEAM_ID}},
            ]},
            select: {externalNumericId: true, updatedAt: true},
        }),
    ]);

    const pages = [
        ...sections.map(path => ({path, date: null})),
        ...posts.map(post => ({path: "blog/" + encodeURIComponent(post.slugKey || post.id), date: post.updatedAt ?? post.publishedAt})),
        ...players.map(player => ({path: "players/" + player.id, date: player.updatedAt})),
        ...highlights.map(video => ({path: "highlights/" + encodeURIComponent(video.slugKey || video.id), date: video.updatedAt ?? video.publishedAt})),
        ...matches.map(match => ({path: "matches/" + match.externalNumericId, date: match.updatedAt})),
    ];

    return [...new Map(pages.map(page => [page.path, page])).values()].flatMap(({path, date}) =>
        locales.map(locale => ({
            url: origin + "/" + locale + "/" + path,
            ...(date ? {lastModified: date} : {}),
            alternates: {languages: languages(path)},
        })),
    );
}
