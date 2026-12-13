import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '@/shared/database/prisma.service';
import { Public } from '@/shared/authz/authz.decorators';
import { MailService } from '@/shared/mail/mail.service';

export class LiveDto {
  @ApiProperty({ enum: ['ok'] })
  status!: 'ok';

  @ApiProperty() uptime!: number;
}

export class ReadyDto {
  @ApiProperty({ enum: ['ok', 'degraded'] })
  status!: 'ok' | 'degraded';

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'string', enum: ['ok', 'failing'] },
  })
  checks!: Record<string, 'ok' | 'failing'>;
}

export class WorkHealthDto {
  @ApiProperty({ enum: ['ok', 'behind'] })
  status!: 'ok' | 'behind';

  @ApiProperty() overdueScheduledArticles!: number;
  @ApiProperty() stuckOutboxMessages!: number;
  @ApiProperty() failedOutboxMessages!: number;
}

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
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  @Get('live')
  @ApiOperation({ summary: 'Liveness probe — is the process running' })
  @ApiOkResponse({ type: LiveDto })
  live(): LiveDto {
    return { status: 'ok', uptime: Math.floor(process.uptime()) };
  }

  /**
   * Is background work keeping up?
   *
   * Deliberately a third endpoint rather than part of readiness. A stalled relay does not
   * make this process unable to serve traffic, so folding it into `/health/ready` would
   * pull a healthy instance out of the load balancer and make the problem worse. It is
   * also not liveness: restarting on a backlog would restart on the exact symptom a
   * restart cannot fix.
   *
   * Public, like the other two probes, because an infrastructure probe runs before any
   * credential exists. It returns two integers and no content — the most an unauthenticated
   * caller learns is that the club's relay is behind, which is the same thing they would
   * infer from the announcement not appearing.
   *
   * Both counts exist because their failure mode is silence. A scheduled article that is
   * never promoted, or an email that is owed and never sent, produces no error anywhere —
   * the only evidence is something that should have happened and did not, which nobody
   * notices until a supporter asks where the announcement went.
   */
  @Get('work')
  @ApiOperation({ summary: 'Background work — is anything overdue' })
  @ApiOkResponse({ type: WorkHealthDto })
  async work(): Promise<WorkHealthDto> {
    // Five minutes, against a 30-second poll: long enough that a slow pass or a restart
    // does not raise an alert, short enough that a stopped relay is noticed while the
    // article is only late rather than missed entirely.
    const threshold = new Date(Date.now() - 5 * 60 * 1000);

    const [overdueScheduledArticles, stuckOutboxMessages, failedOutboxMessages] =
      await Promise.all([
        this.prisma.article.count({
          where: { status: 'scheduled', deletedAt: null, publishedAt: { lte: threshold } },
        }),
        this.prisma.outboxMessage.count({
          where: { status: 'pending', createdAt: { lte: threshold } },
        }),
        // Counted separately, and this omission was worse than a missing metric.
        // `stuckOutboxMessages` matches on `status: 'pending'`, so the moment the relay
        // gives up on a message it stops being pending and **drops out of the count**.
        // This probe therefore returned to `ok` precisely when a message had been lost for
        // good — reporting health at the exact moment it should have raised the alarm.
        // Confirmed against the running stack: one permanently failed message, status
        // `ok`, both counts zero.
        //
        // No time threshold. `failed` is terminal; the relay will never touch it again, so
        // there is no window in which it is merely late.
        this.prisma.outboxMessage.count({ where: { status: 'failed' } }),
      ]);

    return {
      status:
        overdueScheduledArticles === 0 &&
        stuckOutboxMessages === 0 &&
        failedOutboxMessages === 0
          ? 'ok'
          : 'behind',
      overdueScheduledArticles,
      stuckOutboxMessages,
      failedOutboxMessages,
    };
  }

  @Get('ready')
  @ApiOperation({ summary: 'Readiness probe — can the process serve traffic' })
  @ApiOkResponse({ type: ReadyDto })
  async ready(): Promise<ReadyDto> {
    const [database, smtp] = await Promise.all([
      this.prisma.ping().then((ok) => (ok ? ('ok' as const) : ('failing' as const))),
      this.mail.verifyConnection().then((ok) => (ok ? ('ok' as const) : ('failing' as const))),
    ]);
    const checks = { database, smtp } as const;
    const status = Object.values(checks).every((c) => c === 'ok') ? 'ok' : 'degraded';
    return { status, checks };
  }
}
