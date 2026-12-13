import { Global, Module } from '@nestjs/common';

import { MailService } from './mail.service';
import { OutboxService } from '@/shared/outbox/outbox.service';
import { OutboxRelay } from '@/shared/outbox/outbox.relay';

@Global()
@Module({
  providers: [MailService, OutboxService, OutboxRelay],
  exports: [MailService, OutboxService, OutboxRelay],
})
export class MailModule {}
