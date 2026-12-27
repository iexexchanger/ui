import { bootstrapApplication, provideClientHydration } from '@angular/platform-browser';
import { ArchiveApp } from './archive-app';

void bootstrapApplication(ArchiveApp, { providers: [provideClientHydration()] });
