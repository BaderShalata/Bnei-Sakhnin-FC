import { Module } from '@nestjs/common';
import { ContentController } from './content.controller';
import { AdminContentController } from './admin-content.controller';
import { ContentService } from './content.service';
import { AdminContentService } from './admin-content.service';
import { ScheduledPublisher } from './scheduled-publisher';
import { VideosController } from './videos.controller';
import { VideosService } from './videos.service';

@Module({
  controllers: [ContentController, AdminContentController, VideosController],
  providers: [ContentService, AdminContentService, ScheduledPublisher, VideosService],
  exports: [ContentService, ScheduledPublisher],
})
export class ContentModule {}
