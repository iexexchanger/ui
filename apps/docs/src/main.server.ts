import { mergeApplicationConfig, type ApplicationRef } from '@angular/core';
import { bootstrapApplication, type BootstrapContext } from '@angular/platform-browser';
import { provideServerRendering, RenderMode, withRoutes } from '@angular/ssr';
import { AppComponent } from '../../app/src/app/app.component';
import { appConfig, SERVER_REFERENCES } from './app/app.config';
import references from '../../../dist/docs-data/references.json';

const config = mergeApplicationConfig(appConfig, {
    providers: [
        { provide: SERVER_REFERENCES, useValue: references },
        provideServerRendering(withRoutes([{ path: '**', renderMode: RenderMode.Server }])),
    ],
});

/**
 * Для каждого запроса создаёт собственные сервисы, идентификаторы и состояние гидратации.
 * @param context Платформа конкретного серверного запроса.
 * @returns Экземпляр витрины с неизменяемыми данными текущей сборки.
 */
export default function bootstrap(context: BootstrapContext): Promise<ApplicationRef> {
    return bootstrapApplication(AppComponent, config, context);
}
