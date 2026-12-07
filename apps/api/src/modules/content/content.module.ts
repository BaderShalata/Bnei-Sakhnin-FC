import { Module } from '@nestjs/common';
import { ContentController } from './content.controller';
import { AdminContentController } from './admin-content.controller';
import { ContentService } from './content.service';
import { AdminContentService } from './admin-content.service';
import { AdminVideosController } from './admin-videos.controller';
import { AdminVideosService } from './admin-videos.service';
import { ScheduledPublisher } from './scheduled-publisher';
import { VideosController } from './videos.controller';
import { VideosService } from './videos.service';

@Module({
  controllers: [
    ContentController,
    AdminContentController,
    VideosController,
    AdminVideosController,
  ],
  providers: [
    ContentService,
    AdminContentService,
    ScheduledPublisher,
    VideosService,
    AdminVideosService,
  ],
  exports: [ContentService, ScheduledPublisher],
})
export class ContentModule {}
