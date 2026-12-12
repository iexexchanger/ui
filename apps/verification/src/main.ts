import { bootstrapApplication } from '@angular/platform-browser';
import { VerificationAppComponent } from './verification-app.component';
import { appConfig } from './app.config';

bootstrapApplication(VerificationAppComponent, appConfig).catch((error: unknown) => {
    console.error(error);
});
