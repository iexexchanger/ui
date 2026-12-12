import { bootstrapApplication, type BootstrapContext } from '@angular/platform-browser';
import { VerificationAppComponent } from './verification-app.component';
import { serverAppConfig } from './app.config.server';

/** Each SSR request gets a fresh application injector and its own UI IDs. */
const bootstrap = (context: BootstrapContext) =>
    bootstrapApplication(VerificationAppComponent, serverAppConfig, context);

export default bootstrap;
