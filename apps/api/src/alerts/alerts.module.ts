import { Global, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { NotificationsModule } from '../notifications/notifications.module';
import { AlertsService } from './alerts.service';
import { ServerErrorFilter } from './server-error.filter';

@Global()
@Module({
  imports: [NotificationsModule],
  providers: [AlertsService, { provide: APP_FILTER, useClass: ServerErrorFilter }],
  exports: [AlertsService],
})
export class AlertsModule {}
