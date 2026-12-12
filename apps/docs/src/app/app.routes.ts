import { ChangeDetectionStrategy, Component, RESPONSE_INIT, inject } from '@angular/core';
import {
    RouterLink,
    type Route,
    type Routes,
    type ActivatedRouteSnapshot,
    type CanMatchFn,
} from '@angular/router';
import { routes } from '../../../app/src/app/app.routes';
import { DOC_LINKS } from '@demo/navigation';
import type { ComponentCatalogEntry } from '@demo/catalog';

/**
 * Загружает индекс только для страниц компонентов. Неверное имя пропускается
 * к обработчику 404 до загрузки редактора и интерактивных примеров.
 * @param _route Параметризованный маршрут каталога.
 * @param segments Сегменты запроса с именем семейства после components.
 * @returns Существует ли страница в текущей версии библиотеки.
 */
const matchesComponent: CanMatchFn = async (_route, segments) => {
    const { findComponent } = await import('@demo/catalog');
    return !!findComponent(segments[1]?.path);
};

/**
 * Передаёт заголовок и описание стратегии SEO без синхронного импорта каталога на главной.
 * @param route Снимок подтверждённого маршрута компонента.
 * @returns Данные той же версии, что использует страница.
 */
async function componentInfo(
    route: ActivatedRouteSnapshot,
): Promise<ComponentCatalogEntry | undefined> {
    const { findComponent } = await import('@demo/catalog');
    return findComponent(route.paramMap.get('component'));
}

/**
 * Показывает доступную страницу возврата и выставляет HTTP-статус при прямом обращении.
 * На клиенте тот же шаблон работает после обычного перехода по ссылке.
 */
@Component({
    selector: 'iex-page-not-found',
    imports: [RouterLink],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <article class="docs-article">
            <h1 class="text-3xl font-semibold">Page not found</h1>
            <p class="docs-lead">This page may have moved or the link may be incorrect.</p>
            <a routerLink="/components" class="demo-button">Browse components</a>
        </article>
    `,
})
class PageNotFound {
    /**
     * Статус относится только к текущему ответу, включая неизвестные имена компонентов.
     */
    constructor() {
        const response = inject(RESPONSE_INIT);
        if (response) {
            response.status = 404;
        }
    }
}

/**
 * Ограничивает параметризованные маршруты реальными записями из каталога.
 * @param route Исходный маршрут локальной витрины.
 * @returns Конфигурация для сайта с сохранением отложенных импортов примеров.
 */
function publicRoute(route: Route): Route {
    switch (route.path) {
        case 'components/:component':
            return { ...route, canMatch: [matchesComponent], resolve: { componentInfo } };
        case 'docs/:page':
            return {
                ...route,
                canMatch: [
                    (_, segments) =>
                        DOC_LINKS.some((link) => link.path === '/docs/' + segments[1]?.path),
                ],
            };
        case '**':
            return { path: '**', component: PageNotFound, title: 'Page not found — iEX UI' };
        default:
            return route;
    }
}

export const pages: Routes = routes.map(publicRoute);
