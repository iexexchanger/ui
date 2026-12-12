import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiMessageComponent,
    UiMessageAvatarComponent,
    UiMessageContentComponent,
    UiMessageHeaderComponent,
    UiMessageFooterComponent,
} from '@ui/components/message';
import {
    UiBubbleComponent,
    UiBubbleContentComponent,
    UiBubbleReactionsComponent,
    bubbleVariants,
    type UiBubbleVariant,
} from '@ui/components/bubble';
import { UiSeparatorComponent } from '@ui/components/separator';

/**
 * Check projected parts, native links and buttons, and dynamic labels.
 */
@Component({
    imports: [
        UiMessageComponent,
        UiMessageAvatarComponent,
        UiMessageContentComponent,
        UiMessageHeaderComponent,
        UiMessageFooterComponent,
        UiBubbleComponent,
        UiBubbleContentComponent,
        UiBubbleReactionsComponent,
        UiSeparatorComponent,
    ],
    template: `
        <ui-separator id="semantic" />
        <hr uiSeparator id="decorative" decorative />
        <ui-separator id="vertical" orientation="vertical" class="bg-primary" />
        <article uiMessage align="end" [align]="outgoing() ? 'end' : 'start'" aria-label="Сообщение Анны">
            <ui-message-avatar>АС</ui-message-avatar>
            <ui-message-content>
                @if (metadata()) {
                    <header uiMessageHeader>Анна</header>
                }
                <ui-bubble [variant]="variant()">
                    <button uiBubbleContent type="button" (click)="clicks.set(clicks() + 1)">
                        Открыть вложение
                    </button>
                    <ui-bubble-reactions side="top" align="start">👍 3</ui-bubble-reactions>
                </ui-bubble>
                <ui-bubble variant="outline"><a uiBubbleContent href="#details">Подробности</a></ui-bubble>
                @if (nestedMetadata()) {
                    <div>
                        <header uiMessageHeader>Подпись внутри вложения</header>
                        <footer uiMessageFooter>Описание вложения</footer>
                    </div>
                }
                @if (metadata()) {
                    <footer uiMessageFooter>Сегодня · Доставлено</footer>
                }
            </ui-message-content>
        </article>
    `,
})
class MessageHost {
    readonly metadata = signal(true);
    readonly nestedMetadata = signal(false);
    readonly outgoing = signal(false);
    readonly variant = signal<UiBubbleVariant>('secondary');
    readonly clicks = signal(0);
}

/**
 * Find the expected node or report which component part is missing.
 */
function element<T extends HTMLElement>(root: HTMLElement, selector: string): T {
    const found = root.querySelector<T>(selector);
    if (!found) {
        throw new Error(`No message element matches ${selector}.`);
    }
    return found;
}

describe('Message, Bubble, and Separator composition and native semantics', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('exposes a semantic separator by default and hides a decorative hr', async () => {
        const fixture = TestBed.createComponent(MessageHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(element(root, '#semantic').getAttribute('role')).toBe('separator');
        expect(element(root, '#semantic').hasAttribute('data-horizontal')).toBe(true);
        expect(element(root, '#decorative').getAttribute('role')).toBe('presentation');
        expect(element(root, '#decorative').getAttribute('aria-hidden')).toBe('true');
        expect(element(root, '#decorative').hasAttribute('aria-orientation')).toBe(false);
        expect(element(root, '#vertical').getAttribute('aria-orientation')).toBe('vertical');
        expect(element(root, '#vertical').hasAttribute('data-vertical')).toBe(true);
        expect(element(root, '#vertical').classList.contains('bg-border')).toBe(false);
    });

    it('preserves native elements, handlers, and the accessible message label', async () => {
        const fixture = TestBed.createComponent(MessageHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const button = element<HTMLButtonElement>(root, '[data-slot="bubble-content"]');
        expect(button.tagName).toBe('BUTTON');
        expect(button.querySelector('button')).toBeNull();
        button.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.clicks()).toBe(1);
        expect(element(root, 'a[data-slot="bubble-content"]').getAttribute('href')).toBe('#details');
        expect(element(root, 'article').getAttribute('aria-label')).toBe('Сообщение Анны');
        expect(element(root, 'article').hasAttribute('align')).toBe(false);
        expect(element(root, 'header').getAttribute('data-slot')).toBe('message-header');
        expect(element(root, 'footer').getAttribute('data-slot')).toBe('message-footer');
    });

    it('keeps the title and actions outside the body as they appear conditionally', async () => {
        const fixture = TestBed.createComponent(MessageHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const body = element(root, '.ui-message-body');
        expect(body.querySelector('[data-slot="message-header"]')).toBeNull();
        expect(body.querySelector('[data-slot="message-footer"]')).toBeNull();
        expect(body.querySelectorAll('[data-slot="bubble"]')).toHaveLength(2);
        fixture.componentInstance.metadata.set(false);
        await fixture.whenStable();
        expect(element(root, '.ui-message-header-row').hidden).toBe(true);
        expect(element(root, '.ui-message-footer-row').hidden).toBe(true);
        fixture.componentInstance.metadata.set(true);
        await fixture.whenStable();
        expect(element(root, '.ui-message-header-row').hidden).toBe(false);
        expect(element(root, '.ui-message-footer-row').hidden).toBe(false);
    });

    it('updates the message side and surface color without creating new nodes', async () => {
        const fixture = TestBed.createComponent(MessageHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const bubble = element(root, '[data-slot="bubble"]');
        fixture.componentInstance.variant.set('destructive');
        fixture.componentInstance.outgoing.set(true);
        await fixture.whenStable();
        expect(element(root, '[data-slot="bubble"]')).toBe(bubble);
        expect(bubble.getAttribute('data-variant')).toBe('destructive');
        expect(element(root, '[data-slot="message"]').getAttribute('data-align')).toBe('end');
        expect(element(root, '[data-slot="bubble-reactions"]').getAttribute('data-align')).toBe('start');
        expect(element(root, '[data-slot="bubble-reactions"]').getAttribute('data-side')).toBe('top');
    });

    it('avoids empty rows for labels inside nested content', async () => {
        const fixture = TestBed.createComponent(MessageHost);
        fixture.componentInstance.metadata.set(false);
        fixture.componentInstance.nestedMetadata.set(true);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;

        expect(element(root, '.ui-message-header-row').hidden).toBe(true);
        expect(element(root, '.ui-message-footer-row').hidden).toBe(true);
        expect(element(root, '.ui-message-body header').textContent).toContain('Подпись внутри вложения');
        expect(element(root, '.ui-message-body footer').textContent).toContain('Описание вложения');
    });

    it('allows an independent Bubble factory to override the width limit', () => {
        const classes = bubbleVariants({ variant: 'outline', className: 'max-w-full' });
        expect(classes).toContain('max-w-full');
        expect(classes.split(' ')).not.toContain('max-w-[80%]');
    });
});
