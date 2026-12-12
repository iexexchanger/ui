import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiDialogComponent, UiDialogContentComponent, UiDialogService, UiDialogTriggerDirective } from '@ui/components/dialog';
import { UiAlertDialogComponent, UiAlertDialogContentComponent, UiAlertDialogTriggerComponent } from '@ui/components/alert-dialog';
import { UiPopoverComponent, UiPopoverContentComponent, UiPopoverTriggerDirective } from '@ui/components/popover';
import { ResizeObserverProbe } from '../../../../tools/testing/dom-resources';

/** Each public way of opening a portal must preserve the same local context. */
@Component({
    imports: [UiDialogComponent, UiDialogContentComponent, UiDialogTriggerDirective,
        UiAlertDialogComponent, UiAlertDialogContentComponent, UiAlertDialogTriggerComponent,
        UiPopoverComponent, UiPopoverContentComponent, UiPopoverTriggerDirective],
    template: `
        <div class="dark">
            <section [class.light]="light()" [class.dark]="!light()" [attr.dir]="direction()" [attr.lang]="language()">
                @switch (kind()) {
                    @case ('dialog') {
                        <ui-dialog [(open)]="open">
                            <button uiDialogTrigger data-open-context>Открыть</button>
                            <ui-dialog-content style="--accent: coral; font-family: PortalFont" data-context-source aria-label="Диалог">
                                <button>Действие</button>
                            </ui-dialog-content>
                        </ui-dialog>
                    }
                    @case ('alert') {
                        <ui-alert-dialog [(open)]="open">
                            <ui-alert-dialog-trigger><button style="--accent: coral; font-family: PortalFont" data-context-source data-open-context>Открыть</button></ui-alert-dialog-trigger>
                            <ui-alert-dialog-content aria-label="Подтверждение"><button>Действие</button></ui-alert-dialog-content>
                        </ui-alert-dialog>
                    }
                    @case ('popover') {
                        <ui-popover [(open)]="open">
                            <button uiPopoverTrigger style="--accent: coral; font-family: PortalFont" data-context-source data-open-context>Открыть</button>
                            <ui-popover-content aria-label="Подсказка"><button>Действие</button></ui-popover-content>
                        </ui-popover>
                    }
                }
            </section>
        </div>
    `,
})
class PortalContextHost {
    readonly kind = signal<'dialog' | 'alert' | 'popover'>('dialog');
    readonly open = signal(false);
    readonly light = signal(true);
    readonly direction = signal('rtl');
    readonly language = signal('ar');
}

@Component({ template: '<button>Действие сервиса</button>' })
class ServiceContextContent {}

describe('Live local context in portals', () => {
    beforeEach(() => vi.stubGlobal('ResizeObserver', ResizeObserverProbe));
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    for (const kind of ['dialog', 'alert', 'popover'] as const) {
        it(`${kind} preserves and updates the theme, dir, lang, and tokens in the existing pane`, async () => {
            const fixture = TestBed.createComponent(PortalContextHost);
            fixture.componentInstance.kind.set(kind);
            await fixture.whenStable();
            const source = fixture.nativeElement.querySelector('[data-context-source]') as HTMLElement;
            (fixture.nativeElement.querySelector('[data-open-context]') as HTMLElement).click();
            await fixture.whenStable();
            const pane = document.querySelector<HTMLElement>('.cdk-overlay-pane')!;
            expect(pane.classList.contains('light')).toBe(true);
            expect(pane.classList.contains('dark')).toBe(false);
            expect(pane.dir).toBe('rtl');
            expect(pane.lang).toBe('ar');
            expect(pane.style.getPropertyValue('--accent')).toBe('coral');
            fixture.componentInstance.light.set(false);
            fixture.componentInstance.direction.set('ltr');
            fixture.componentInstance.language.set('ru');
            source.style.setProperty('--accent', 'blue');
            await fixture.whenStable();
            await Promise.resolve();
            expect(document.querySelector('.cdk-overlay-pane')).toBe(pane);
            expect(pane.classList.contains('dark')).toBe(true);
            expect(pane.classList.contains('light')).toBe(false);
            expect(pane.dir).toBe('ltr');
            expect(pane.lang).toBe('ru');
            expect(pane.style.getPropertyValue('--accent')).toBe('blue');
            fixture.componentInstance.open.set(false);
            await fixture.whenStable();
            source.style.setProperty('--accent', 'green');
            await Promise.resolve();
            await Promise.resolve();
            // Stop forwarding changes to the pane during its exit animation.
            expect(pane.style.getPropertyValue('--accent')).toBe('blue');
        });
    }

    it('UiDialogService inherits context from the focused trigger and releases it on disposal', async () => {
        const scope = document.createElement('section');
        scope.className = 'light';
        scope.dir = 'rtl';
        scope.lang = 'ar';
        const button = document.createElement('button');
        button.style.setProperty('--accent', 'coral');
        scope.append(button);
        document.body.append(scope);
        button.focus();
        const service = TestBed.inject(UiDialogService);
        const ref = service.open(ServiceContextContent, { autoFocus: false });
        TestBed.tick();
        const pane = document.querySelector<HTMLElement>('.cdk-overlay-pane')!;
        try {
            expect(pane.classList.contains('light')).toBe(true);
            expect(pane.dir).toBe('rtl');
            expect(pane.lang).toBe('ar');
            expect(pane.style.getPropertyValue('--accent')).toBe('coral');
            scope.lang = 'ru';
            await Promise.resolve();
            await Promise.resolve();
            expect(pane.lang).toBe('ru');
            ref.dispose();
            expect(pane.isConnected).toBe(false);
            button.style.setProperty('--accent', 'blue');
            await Promise.resolve();
            await Promise.resolve();
            expect(pane.style.getPropertyValue('--accent')).toBe('coral');
        } finally {
            ref.dispose();
            scope.remove();
        }
    });
});
