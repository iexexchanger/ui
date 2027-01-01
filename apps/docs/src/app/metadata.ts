import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { TitleStrategy, type RouterStateSnapshot } from '@angular/router';
import { DOC_LINKS, DEMO_SECTIONS } from '@demo/navigation';

/**
 * Keeps document titles and metadata consistent across direct visits and client navigation.
 * Canonical URLs exclude search parameters, the development origin and page fragments.
 */
@Injectable()
export class DocumentationTitle extends TitleStrategy {
    private readonly document = inject(DOCUMENT);
    private readonly meta = inject(Meta);
    private readonly title = inject(Title);

    /**
     * Reuse the existing tags during hydration. Prefer the description of the selected guide.
     * @param snapshot Resolved route after redirects.
     */
    override updateTitle(snapshot: RouterStateSnapshot): void {
        const path = snapshot.url.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
        const canonical = 'https://ui.iexexchanger.com' + path;
        const info: unknown = snapshot.root.firstChild?.data['componentInfo'];
        const component =
            info &&
            typeof info === 'object' &&
            'title' in info &&
            typeof info.title === 'string' &&
            'name' in info &&
            typeof info.name === 'string' &&
            'description' in info &&
            typeof info.description === 'string'
                ? { title: info.title, name: info.name, description: info.description }
                : undefined;
        const guide = DOC_LINKS.find((link) => link.path === path);
        const section = DEMO_SECTIONS.find((group) => '/' + group.path === path);
        const label = component?.title ?? guide?.title ?? 'Documentation';
        const title = this.buildTitle(snapshot) ?? label + ' — iEX UI';
        const description =
            component?.description ??
            section?.description ??
            (guide && 'description' in guide ? guide.description : undefined) ??
            (path === '/'
                ? 'Composable Angular components for your design system. Explore live examples, themes and source code with iEX UI.'
                : title.split(' — ')[0] +
                  ' for Angular. Explore iEX UI documentation, working examples and source code.');

        this.title.setTitle(title);
        const link =
            this.document.querySelector<HTMLLinkElement>('link[rel="canonical"]') ??
            this.document.createElement('link');
        link.rel = 'canonical';
        link.href = canonical;
        if (!link.parentNode) {
            this.document.head.appendChild(link);
        }
        this.meta.updateTag({ name: 'description', content: description });
        this.meta.updateTag({
            name: 'robots',
            content: title.startsWith('Page not found') ? 'noindex' : 'index, follow',
        });
        this.meta.updateTag({ property: 'og:url', content: canonical });
        this.meta.updateTag({ property: 'og:title', content: title });
        this.meta.updateTag({ property: 'og:description', content: description });
        this.meta.updateTag({ property: 'og:type', content: component ? 'article' : 'website' });
        const image = component?.name ?? 'index';
        this.meta.updateTag({
            property: 'og:image',
            content: 'https://ui.iexexchanger.com/og/' + image + '.png',
        });
        this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
        this.updateSchema(canonical, title, description);
    }

    /**
     * Публикует структурированное описание текущей страницы. В шаблон попадает только
     * JSON по данным каталога, параметры адреса посетителя не используются как разметка.
     * @param url Постоянный адрес без фильтров.
     * @param name Заголовок открытого руководства.
     * @param description Краткая аннотация для поисковой выдачи.
     */
    private updateSchema(url: string, name: string, description: string): void {
        const schema =
            this.document.getElementById('docs-schema') ?? this.document.createElement('script');
        schema.id = 'docs-schema';
        schema.setAttribute('type', 'application/ld+json');
        schema.textContent = JSON.stringify({
            '@context': 'https://schema.org',
            '@type': url.endsWith('/') ? 'WebSite' : 'TechArticle',
            name,
            url,
            description,
            inLanguage: 'en',
        }).replaceAll('<', '\\u003c');
        if (!schema.parentNode) {
            this.document.head.appendChild(schema);
        }
    }
}
