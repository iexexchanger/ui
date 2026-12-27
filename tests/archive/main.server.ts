import type { ApplicationRef } from '@angular/core';
import type { BootstrapContext } from '@angular/platform-browser';
import { bootstrapApplication, provideClientHydration } from '@angular/platform-browser';
import { provideServerRendering, RenderMode, withRoutes } from '@angular/ssr';
import { ArchiveApp } from './archive-app';

/**
 * Prerender each consumer's actual application with hydration metadata.
 * Only dependencies installed alongside the packaged CLI are available here.
 */
export default function bootstrap(context: BootstrapContext): Promise<ApplicationRef> {
    return bootstrapApplication(
        ArchiveApp,
        {
            providers: [
                provideClientHydration(),
                provideServerRendering(
                    withRoutes([{ path: '**', renderMode: RenderMode.Prerender }]),
                ),
            ],
        },
        context,
    );
}
