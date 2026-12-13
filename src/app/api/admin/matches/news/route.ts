import {NextRequest} from 'next/server';
import {ServerResponse, successResponse, errorResponse, isValidUUID} from '@nextjs-shared/shared';
import {withAll} from '@/custom_utils/apiUtils';
import {getUserFromRequest} from '@/custom_services/user/userServices';
import Permissions from '@/config/permissions';
import {generateMatchNews, NewsError} from '@/custom_services/admin/matchNews';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const POST = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    let data;
    try {data = await request.json();} catch {data = null;}
    if (!data || typeof data.matchId !== 'string' || !isValidUUID(data.matchId)) return new ServerResponse(errorResponse({title: 'News', message: 'invalid'}), 400);
    const user = await getUserFromRequest(request);
    if (!user?.id) return new ServerResponse(errorResponse({title: 'News', message: 'unauthorized'}), 401);
    try {return new ServerResponse(successResponse({data: await generateMatchNews(data.matchId, user.id)}), 200);}
    catch (error) {
        // Never forward provider messages or credentials to logs/browser.
        const code = error instanceof NewsError ? error.code : 'failed';
        return new ServerResponse(errorResponse({title: 'News', message: code}), error instanceof NewsError ? error.status : 500);
    }
}, {apiUrl: '/api/admin/matches/news', requiresAuth: true, requiredPermission: [Permissions.CREATE_POST.key]});
