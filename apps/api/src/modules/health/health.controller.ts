import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '@/shared/database/prisma.service';
import { Public } from '@/shared/authz/authz.decorators';

/**
 * Liveness and readiness are deliberately different endpoints.
 *
 * `/health/live` answers "is this process running" — if it fails, restart the container.
 * `/health/ready` answers "can this process serve traffic" — if it fails, take it out of
 * the load balancer but do NOT restart it, because the problem is a dependency.
 *
 * Conflating the two causes restart loops during a database blip, which turns a brief
 * degradation into an outage.
 */
@ApiTags('health')
@Public() // probes run before any credential exists; the guard denies by default
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('live')
  @ApiOperation({ summary: 'Liveness probe — is the process running' })
  live(): { status: 'ok'; uptime: number } {
    return { status: 'ok', uptime: Math.floor(process.uptime()) };
  }

  @Get('ready')
  @ApiOperation({ summary: 'Readiness probe — can the process serve traffic' })
  async ready(): Promise<{
    status: 'ok' | 'degraded';
    checks: Record<string, 'ok' | 'failing'>;
  }> {
    const database = (await this.prisma.ping()) ? 'ok' : 'failing';
    const checks = { database } as const;
    const status = Object.values(checks).every((c) => c === 'ok') ? 'ok' : 'degraded';
    return { status, checks };
  }
}
