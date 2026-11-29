import { Global, Module } from '@nestjs/common';

import { MediaController } from './media.controller';
import { MediaService } from './media.service';
import { MediaSweeper } from './media.sweeper';
import { StorageService } from './storage.service';

@Global()
@Module({
  controllers: [MediaController],
  providers: [MediaService, StorageService, MediaSweeper],
  exports: [MediaService, StorageService, MediaSweeper],
})
export class MediaModule {}
