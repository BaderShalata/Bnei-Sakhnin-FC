import { Module } from '@nestjs/common';
import { ContentController } from './content.controller';
import { AdminContentController } from './admin-content.controller';
import { ContentService } from './content.service';
import { AdminContentService } from './admin-content.service';
import { ScheduledPublisher } from './scheduled-publisher';

@Module({
  controllers: [ContentController, AdminContentController],
  providers: [ContentService, AdminContentService, ScheduledPublisher],
  exports: [ContentService, ScheduledPublisher],
})
export class ContentModule {}
