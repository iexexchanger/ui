import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Overlay } from '@angular/cdk/overlay';
import { firstValueFrom, timer } from 'rxjs';
import {
    UiAlertDialogComponent,
    UiAlertDialogTriggerComponent,
    UiAlertDialogContentComponent,
    UiAlertDialogHeaderComponent,
    UiAlertDialogTitleComponent,
    UiAlertDialogDescriptionComponent,
    UiAlertDialogFooterComponent,
    UiAlertDialogActionComponent,
    UiAlertDialogCancelComponent,
    UiAlertDialogMediaComponent,
} from '@ui/components/alert-dialog';
import type { UiAlertDialogSize } from '@ui/components/alert-dialog';

/**
 * Exercise a real confirmation portal, both button forms, and click cancellation. The consumer
 * counts actions so duplicate events are observable.
 */
@Component({
    imports: [
        UiAlertDialogComponent,
        UiAlertDialogTriggerComponent,
        UiAlertDialogContentComponent,
        UiAlertDialogHeaderComponent,
        UiAlertDialogTitleComponent,
        UiAlertDialogDescriptionComponent,
        UiAlertDialogFooterComponent,
        UiAlertDialogActionComponent,
        UiAlertDialogCancelComponent,
        UiAlertDialogMediaComponent,
    ],
    template: `
        <div [class.dark]="dark()" [attr.dir]="rtl() ? 'rtl' : 'ltr'">
            <ui-alert-dialog [(open)]="open" [restoreFocus]="restore()">
                <ui-alert-dialog-trigger>
                    <button id="alert-open" [disabled]="triggerDisabled()">Открыть</button>
                </ui-alert-dialog-trigger>
                <ui-alert-dialog-content
                    [size]="size()"
                    [closeOnEscape]="escape()"
                    [closeOnInteractOutside]="outside()"
                    (blockedInteractOutside)="blocked = blocked + 1"
                    aria-label="Подтверждение"
                >
                    <ui-alert-dialog-header>
                        <ui-alert-dialog-media>!</ui-alert-dialog-media>
                        <ui-alert-dialog-title>Удалить черновик?</ui-alert-dialog-title>
                        @if (hasDescription()) {
                            <ui-alert-dialog-description>Данные будут удалены.</ui-alert-dialog-description>
                        }
                    </ui-alert-dialog-header>
                    <ui-alert-dialog-footer>
                        <button uiAlertDialogCancel id="alert-cancel">Отмена</button>
                        <button
                            uiAlertDialogAction
                            id="alert-action"
                            [disabled]="disabled()"
                            [closeOnClick]="closeOnClick()"
                            (click)="onAction($event)"
                        >
                            Удалить
                        </button>
                    </ui-alert-dialog-footer>
                </ui-alert-dialog-content>
            </ui-alert-dialog>
        </div>
        <button id="alert-outside">Снаружи</button>
    `,
})
class AlertDialogHost {
    readonly open = signal(false);
    readonly size = signal<UiAlertDialogSize>('default');
    readonly escape = signal(true);
    readonly outside = signal(false);
    readonly disabled = signal(false);
    readonly triggerDisabled = signal(false);
    readonly cancelAction = signal(false);
    readonly closeOnClick = signal(true);
    readonly hasDescription = signal(true);
    readonly restore = signal(true);
    readonly dark = signal(false);
    readonly rtl = signal(false);
    actions = 0;
    blocked = 0;

    /**
     * Model an application handler that can veto automatic dismissal.
     */
    onAction(event: MouseEvent): void {
        this.actions += 1;
        if (this.cancelAction()) {
            event.preventDefault();
        }
    }
}

@Component({
    imports: [UiAlertDialogComponent, UiAlertDialogContentComponent, UiAlertDialogTitleComponent, UiAlertDialogCancelComponent],
    template: `
        <ui-alert-dialog [open]="true">
            <ui-alert-dialog-content>
                <ui-alert-dialog-title>Подтверждение</ui-alert-dialog-title>
                <div hidden><button cdkFocusInitial>Скрытый initial</button></div>
                <div inert><button cdkFocusInitial>Неактивный initial</button></div>
                <button uiAlertDialogCancel data-safe-cancel>Отмена</button>
            </ui-alert-dialog-content>
        </ui-alert-dialog>
    `,
})
class UnavailableAlertInitialHost {}

/**
 * Find the required element without masking a missing node with a type assertion.
 */
function node<T extends HTMLElement = HTMLElement>(selector: string): T {
    const element = document.querySelector<T>(selector);
    if (!element) {
        throw new Error(`No element matches ${selector}.`);
    }
    return element;
}

/**
 * Dispatch an outside pointerdown on the actual dialog positioner.
 */
function outsideClick(): void {
    node('.ui-alert-dialog-positioner').dispatchEvent(
        new PointerEvent('pointerdown', {
            bubbles: true,
            cancelable: true,
            button: 0,
            pointerType: 'mouse',
        }),
    );
}

describe('Alert Dialog confirmation and motion', () => {
    beforeEach(() => {
        // jsdom does not compute layout. The component checks hidden and inert states itself.
        vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue({
            length: 1,
            item: () => new DOMRect(0, 0, 100, 40),
            *[Symbol.iterator](): ArrayIterator<DOMRect> { yield new DOMRect(0, 0, 100, 40); },
        });
    });
    afterEach(() => vi.restoreAllMocks());

    it('keeps the static fallback name on the alertdialog alone', async () => {
        const fixture = TestBed.createComponent(AlertDialogHost);
        fixture.componentInstance.open.set(true);
        await fixture.whenStable();

        expect(node('[role="alertdialog"]').getAttribute('aria-label')).toBe('Подтверждение');
        expect(node('ui-alert-dialog-content').hasAttribute('aria-label')).toBe(false);
    });

    it('labels the alertdialog and initially focuses the safer cancel action', async () => {
        const fixture = TestBed.createComponent(AlertDialogHost);
        await fixture.whenStable();
        node('#alert-open').click();
        await fixture.whenStable();
        const panel = node('[role="alertdialog"]');
        expect(panel.getAttribute('aria-modal')).toBe('true');
        expect(node(`#${panel.getAttribute('aria-labelledby')}`).textContent).toContain('Удалить черновик');
        expect(node(`#${panel.getAttribute('aria-describedby')}`).textContent).toContain('Данные будут');
        expect(document.activeElement).toBe(node('#alert-cancel'));
    });

    it('skips hidden or inert initial targets and focuses the available cancel action', async () => {
        const fixture = TestBed.createComponent(UnavailableAlertInitialHost);
        await fixture.whenStable();
        expect(document.activeElement).toBe(node('[data-safe-cancel]'));
    });

    it('omits missing description references and accepts size on Content', async () => {
        const fixture = TestBed.createComponent(AlertDialogHost);
        fixture.componentInstance.hasDescription.set(false);
        fixture.componentInstance.size.set('sm');
        fixture.componentInstance.open.set(true);
        await fixture.whenStable();
        const panel = node('[role="alertdialog"]');
        expect(panel.getAttribute('aria-describedby')).toBeNull();
        expect(panel.getAttribute('data-size')).toBe('sm');
    });

    it('keeps the dialog open and plays the bounce animation on outside press', async () => {
        const fixture = TestBed.createComponent(AlertDialogHost);
        fixture.componentInstance.open.set(true);
        await fixture.whenStable();
        outsideClick();
        await firstValueFrom(timer(35));
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(true);
        expect(fixture.componentInstance.blocked).toBe(1);
        expect(
            node('.ui-alert-dialog-motion').classList.contains(
                'ui-alert-dialog-motion--outside-interaction-blocked',
            ),
        ).toBe(true);
        outsideClick();
        await firstValueFrom(timer(35));
        await fixture.whenStable();
        expect(fixture.componentInstance.blocked).toBe(2);
        expect(fixture.componentInstance.open()).toBe(true);
    });

    it('closes on Escape and restores trigger focus after exit', async () => {
        const fixture = TestBed.createComponent(AlertDialogHost);
        await fixture.whenStable();
        node('#alert-open').focus();
        node('#alert-open').click();
        await fixture.whenStable();
        node('#alert-cancel').dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(false);
        expect(node('[role="alertdialog"]').getAttribute('data-state')).toBe('closed');
        await firstValueFrom(timer(120));
        await fixture.whenStable();
        expect(document.querySelector('[role="alertdialog"]')).toBeNull();
        expect(document.activeElement).toBe(node('#alert-open'));
    });

    it('respects restoreFocus=false even when CDK could restore focus', async () => {
        const fixture = TestBed.createComponent(AlertDialogHost);
        fixture.componentInstance.restore.set(false);
        await fixture.whenStable();
        node('#alert-open').focus();
        node('#alert-open').click();
        await fixture.whenStable();
        node('#alert-cancel').click();
        await fixture.whenStable();
        await firstValueFrom(timer(120));
        await fixture.whenStable();
        expect(document.activeElement).not.toBe(node('#alert-open'));
    });

    it('keeps the dialog open for canceled or asynchronous confirmation', async () => {
        const fixture = TestBed.createComponent(AlertDialogHost);
        fixture.componentInstance.open.set(true);
        fixture.componentInstance.cancelAction.set(true);
        await fixture.whenStable();
        node('#alert-action').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(true);
        fixture.componentInstance.cancelAction.set(false);
        fixture.componentInstance.closeOnClick.set(false);
        await fixture.whenStable();
        node('#alert-action').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(true);
        expect(fixture.componentInstance.actions).toBe(2);
    });

    it('blocks programmatic clicks on disabled actions before they reach the consumer', async () => {
        const fixture = TestBed.createComponent(AlertDialogHost);
        fixture.componentInstance.open.set(true);
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        node('#alert-action').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        expect(fixture.componentInstance.actions).toBe(0);
        expect(fixture.componentInstance.open()).toBe(true);
    });

    it('ignores an old close timer after the portal reopens', async () => {
        const fixture = TestBed.createComponent(AlertDialogHost);
        fixture.componentInstance.open.set(true);
        await fixture.whenStable();
        const panel = node('[role="alertdialog"]');
        fixture.componentInstance.open.set(false);
        await fixture.whenStable();
        fixture.componentInstance.open.set(true);
        await fixture.whenStable();
        await firstValueFrom(timer(130));
        expect(node('[role="alertdialog"]')).toBe(panel);
        expect(fixture.componentInstance.open()).toBe(true);
    });

    it('resets state after navigation removes the overlay and allows reopening', async () => {
        const fixture = TestBed.createComponent(AlertDialogHost);
        const created = vi.spyOn(Overlay.prototype, 'create');
        fixture.componentInstance.open.set(true);
        await fixture.whenStable();
        const overlay = created.mock.results[0];
        if (overlay?.type !== 'return') {
            throw new Error('Missing confirmation overlay.');
        }
        overlay.value.dispose();
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(false);
        fixture.componentInstance.open.set(true);
        await fixture.whenStable();
        expect(created).toHaveBeenCalledTimes(2);
        expect(node('[role="alertdialog"]')).toBeDefined();
    });

    it('destroys the portal and cancels pending motion on navigation', async () => {
        const fixture = TestBed.createComponent(AlertDialogHost);
        fixture.componentInstance.open.set(true);
        await fixture.whenStable();
        outsideClick();
        fixture.destroy();
        await firstValueFrom(timer(35));
        expect(document.querySelector('[role="alertdialog"]')).toBeNull();
        expect(document.querySelector('.ui-alert-dialog-positioner')).toBeNull();
    });
});
