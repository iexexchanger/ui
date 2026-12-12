import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiCardComponent, UiCardHeaderComponent, UiCardTitleComponent, UiCardDescriptionComponent,
    UiCardActionComponent, UiCardContentComponent, UiCardFooterComponent,
} from '@ui/components/card';
import type { UiCardSize } from '@ui/components/card';

/**
 * Exercise semantic composition, dynamic sizing, and nested cards. Headings and links remain native
 * elements without wrappers.
 */
@Component({
    imports: [UiCardComponent, UiCardHeaderComponent, UiCardTitleComponent, UiCardDescriptionComponent,
        UiCardActionComponent, UiCardContentComponent, UiCardFooterComponent],
    template: `
        <article uiCard [size]="size()" [class]="classes()" aria-labelledby="title">
            <header uiCardHeader>
                <h2 uiCardTitle id="title">Внешняя карточка</h2>
                <p uiCardDescription>Описание</p>
                <span uiCardAction><a href="#details">Подробнее</a></span>
            </header>
            <div uiCardContent>
                <ui-card size="default">
                    <ui-card-header><h3 uiCardTitle id="nested-title">Вложенная карточка</h3></ui-card-header>
                    <ui-card-footer><button type="button">Сохранить</button></ui-card-footer>
                </ui-card>
            </div>
        </article>
    `,
})
class CardTestHost {
    readonly size = signal<UiCardSize>('default');
    readonly classes = signal('');
}

describe('Card composition and nesting', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('preserves native semantics, links, and headings', async () => {
        const fixture = TestBed.createComponent(CardTestHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const article = root.querySelector('article');
        expect(article?.getAttribute('data-slot')).toBe('card');
        expect(article?.getAttribute('aria-labelledby')).toBe('title');
        expect(article?.getAttribute('role')).toBeNull();
        expect(root.querySelector('#title')?.tagName).toBe('H2');
        expect(root.querySelector('a')?.getAttribute('href')).toBe('#details');
        expect(root.querySelectorAll('button')).toHaveLength(1);
        expect(article?.children).toHaveLength(2);
    });

    it('sizes each heading according to its nearest card', async () => {
        const fixture = TestBed.createComponent(CardTestHost);
        await fixture.whenStable();
        fixture.componentInstance.size.set('sm');
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(root.querySelector('article')?.getAttribute('data-size')).toBe('sm');
        expect(root.querySelector('#title')?.classList.contains('text-sm')).toBe(true);
        expect(root.querySelector('#nested-title')?.classList.contains('text-base')).toBe(true);
        fixture.componentInstance.size.set('default');
        await fixture.whenStable();
        expect(root.querySelector('#title')?.classList.contains('text-base')).toBe(true);
    });

    it('respects custom dimensions without forcing a display mode', async () => {
        const fixture = TestBed.createComponent(CardTestHost);
        fixture.componentInstance.classes.set('grid gap-8 rounded-none [--card-spacing:2rem]');
        await fixture.whenStable();
        const article = (fixture.nativeElement as HTMLElement).querySelector('article');
        expect(article?.classList.contains('grid')).toBe(true);
        expect(article?.classList.contains('flex')).toBe(false);
        expect(article?.classList.contains('gap-8')).toBe(true);
        expect(article?.classList.contains('rounded-xl')).toBe(false);
        expect(article?.classList.contains('[--card-spacing:2rem]')).toBe(true);
        expect(article?.classList.contains('[--card-spacing:1rem]')).toBe(false);
    });
});
