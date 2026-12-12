import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { readFileSync } from 'node:fs';
import { parse } from 'postcss';

import { UiTypographyComponent } from '@ui/components/typography';
import type { UiTypographyPreset } from '@ui/components/typography';

/**
 * Use a typical Angular consumer with a native article, projected elements, and dynamic HTML. Mode
 * and text changes should preserve the consumer's nodes, semantics, and classes.
 */
@Component({
    imports: [UiTypographyComponent],
    template: `
        <article uiTypography id="article" [preset]="preset()" [class]="classes()" aria-label="Инструкция">
            <h2>Заголовок</h2>
            <p>Первый абзац.</p>
            @for (text of appended(); track $index) {
                <p>{{ text }}</p>
            }
            <div data-not-typeset><button type="button">Действие</button></div>
        </article>
        <ui-typography id="custom"><p>Проецируемый текст.</p></ui-typography>
        <section uiTypography id="html" [innerHTML]="html()"></section>
    `,
})
class TypographyTestHost {
    readonly preset = signal<UiTypographyPreset>('default');
    readonly classes = signal('max-w-prose');
    readonly appended = signal<readonly string[]>([]);
    readonly html = signal('<h2>HTML-заголовок</h2><p>Текст.</p>');
}

/**
 * Find a required DOM element or clearly report broken template structure. An explicit presence
 * check avoids casting null and explains the failure if the component markup changes.
 */
function getElement(fixture: ComponentFixture<TypographyTestHost>, selector: string): HTMLElement {
    const root = fixture.nativeElement as HTMLElement;
    const element = root.querySelector<HTMLElement>(selector);

    if (!element) {
        throw new Error(`No typography element matches ${selector}.`);
    }

    return element;
}

describe('Typography Angular composition', () => {
    afterEach(() => {
        TestBed.resetTestingModule();
    });

    it('preserves native headings and article without adding wrappers, roles, or tab stops', async () => {
        const fixture = TestBed.createComponent(TypographyTestHost);
        await fixture.whenStable();

        const article = getElement(fixture, '#article');
        expect(article.tagName).toBe('ARTICLE');
        expect(article.getAttribute('aria-label')).toBe('Инструкция');
        expect(article.getAttribute('role')).toBeNull();
        expect(article.tabIndex).toBe(-1);
        expect(article.firstElementChild?.tagName).toBe('H2');
        expect(getElement(fixture, '#custom').firstElementChild?.tagName).toBe('P');
        expect(getElement(fixture, '#article [data-not-typeset] button').textContent).toBe('Действие');
    });

    it('updates the mode and classes without recreating content', async () => {
        const fixture = TestBed.createComponent(TypographyTestHost);
        await fixture.whenStable();
        const paragraph = getElement(fixture, '#article > p');

        fixture.componentInstance.preset.set('reading');
        fixture.componentInstance.classes.set('text-lg');
        await fixture.whenStable();

        const article = getElement(fixture, '#article');
        expect(article.dataset['preset']).toBe('reading');
        expect(article.classList.contains('typeset')).toBe(true);
        expect(article.classList.contains('text-lg')).toBe(true);
        expect(article.classList.contains('max-w-prose')).toBe(false);
        expect(getElement(fixture, '#article > p')).toBe(paragraph);
    });

    it('renders and updates innerHTML through standard Angular binding', async () => {
        const fixture = TestBed.createComponent(TypographyTestHost);
        await fixture.whenStable();
        expect(getElement(fixture, '#html > h2').textContent).toBe('HTML-заголовок');

        fixture.componentInstance.html.set('<p>Обновлённый <strong>текст</strong>.</p>');
        await fixture.whenStable();

        expect(getElement(fixture, '#html > p').textContent).toBe('Обновлённый текст.');
        expect(getElement(fixture, '#html').querySelector('h2')).toBeNull();
    });

    it('preserves existing paragraphs when adding content', async () => {
        const fixture = TestBed.createComponent(TypographyTestHost);
        await fixture.whenStable();
        const paragraph = getElement(fixture, '#article > p');

        fixture.componentInstance.appended.set(['Второй абзац.', 'Третий абзац.']);
        await fixture.whenStable();

        expect(getElement(fixture, '#article > p')).toBe(paragraph);
        expect(getElement(fixture, '#article').querySelectorAll(':scope > p')).toHaveLength(3);
    });
});

describe.each(['typography.component.css', 'typography-content.css'])('Typography stability for %s', (filename) => {
    const stylesheet = parse(readFileSync(`packages/ui/components/typography/${filename}`, 'utf8'));

    it('keeps rendered blocks unchanged when neighboring elements appear', () => {
        const unstableSelectors = /:(?:last-child|last-of-type|nth-last-child|nth-last-of-type|only-child|only-of-type|has|empty)\b/;
        stylesheet.walkRules((rule) => {
            expect(rule.selector).not.toMatch(unstableSelectors);
        });

        stylesheet.walkDecls((declaration) => {
            expect(declaration.prop).not.toMatch(/^(?:margin|margin-bottom)$/);
            if (declaration.prop === 'margin-block-end') {
                expect(declaration.value).toBe('0');
            }
        });
    });

    it('scopes standalone selectors to the container and excludes widgets', () => {
        stylesheet.walkRules((rule) => {
            if (rule.selector.startsWith('&')) {
                return;
            }

            for (const selector of rule.selectors) {
                expect(selector.trim()).toMatch(/^\.typeset(?:\s|:)/);
                expect(selector).toContain('.not-typeset');
                expect(selector).toContain('[data-not-typeset]');
            }
        });
    });

    it('avoids global resets and forced precedence over utility classes', () => {
        stylesheet.walkDecls((declaration) => {
            expect(declaration.important).not.toBe(true);
        });

        for (const node of stylesheet.nodes) {
            if (node.type !== 'comment') {
                expect(node.type).toBe('atrule');
                if (node.type === 'atrule') {
                    expect(node.name).toBe('layer');
                    expect(node.params).toBe('components');
                }
            }
        }
    });
});
