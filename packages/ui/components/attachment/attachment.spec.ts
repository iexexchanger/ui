import { Component, ErrorHandler, PLATFORM_ID, signal } from '@angular/core';
import { UiDeferredActionScheduler } from '@ui/utils';
import { TestBed } from '@angular/core/testing';
import { Router, RouterLink, provideRouter } from '@angular/router';
import {
    UiAttachmentActionDirective,
    UiAttachmentComponent,
    UiAttachmentPreviewComponent,
    UiAttachmentTriggerDirective,
} from '@ui/components/attachment';

/** Notify the owner of the requested action and keep the file until the owner updates it. */
@Component({
    imports: [UiAttachmentComponent, UiAttachmentActionDirective, UiAttachmentTriggerDirective],
    template: `
        <div (click)="cancelAtParent ? $event.preventDefault() : null">
            <ui-attachment
                [disabled]="disabled()"
                (removeRequested)="removed = removed + 1"
                (retryRequested)="retried = retried + 1"
            >
                <button
                    uiAttachmentAction
                    action="remove"
                    (click)="cancelAtTarget ? $event.preventDefault() : null"
                >
                    Удалить
                </button>
                <button uiAttachmentAction action="retry">Повторить</button>
                <button uiAttachmentTrigger aria-label="Открыть файл"></button>
                <a uiAttachmentTrigger href="/attachment-file" aria-label="Скачать файл"></a>
            </ui-attachment>
        </div>
    `,
})
class AttachmentActionsHost {
    readonly disabled = signal(false);
    cancelAtTarget = false;
    cancelAtParent = false;
    removed = 0;
    retried = 0;
}

/**
 * Disable the enclosing fieldset without changing the card’s disabled state. Also cover disabling
 * it between the click and the deferred request.
 */
@Component({
    imports: [UiAttachmentComponent, UiAttachmentActionDirective],
    template: `
        <fieldset [disabled]="disabled()">
            <ui-attachment (removeRequested)="removed = removed + 1">
                <button uiAttachmentAction action="remove">Удалить</button>
            </ui-attachment>
        </fieldset>
    `,
})
class AttachmentFieldsetHost {
    readonly disabled = signal(false);
    removed = 0;
}

/**
 * Scope the action queue to the lifetime of the UI directive.
 */
@Component({ template: '' })
class DeferredActionHost {
    readonly scheduler = new UiDeferredActionScheduler();
}

/**
 * Exercise the native trigger with application routing.
 */
@Component({
    imports: [UiAttachmentComponent, UiAttachmentTriggerDirective, RouterLink],
    template: `
        <ui-attachment [disabled]="disabled()">
            <a uiAttachmentTrigger routerLink="/files">Файлы</a>
        </ui-attachment>
    `,
})
class AttachmentRouterHost {
    readonly disabled = signal(true);
}

describe('Attachment states and controlled actions', () => {
    it('ignores synthetic clicks on natively disabled buttons', async () => {
        const fixture = TestBed.createComponent(AttachmentFieldsetHost);
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const remove = root.querySelector('button');
        if (!remove) throw new Error('Missing delete action.');
        expect(remove.matches(':disabled')).toBe(true);

        remove.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        await fixture.whenStable();

        expect(fixture.componentInstance.removed).toBe(0);
    });

    it('rechecks fieldset state before a deferred request and resumes after re-enabling', async () => {
        const fixture = TestBed.createComponent(AttachmentFieldsetHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const remove = root.querySelector('button');
        if (!remove) throw new Error('Missing delete action.');

        remove.click();
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();

        expect(fixture.componentInstance.removed).toBe(0);
        fixture.componentInstance.disabled.set(false);
        await fixture.whenStable();
        remove.click();
        await fixture.whenStable();

        expect(fixture.componentInstance.removed).toBe(1);
    });

    it('respects click cancellation in the template and ancestors, including auxclick on disabled links', async () => {
        const fixture = TestBed.createComponent(AttachmentActionsHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const remove = root.querySelector('button');
        const link = root.querySelector('a');
        if (!remove || !link) throw new Error('Missing attachment controls.');
        fixture.componentInstance.cancelAtTarget = true;
        remove.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.removed).toBe(0);
        fixture.componentInstance.cancelAtTarget = false;
        fixture.componentInstance.cancelAtParent = true;
        remove.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.removed).toBe(0);
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        const middleClick = new MouseEvent('auxclick', {
            button: 1,
            bubbles: true,
            cancelable: true,
        });
        link.dispatchEvent(middleClick);
        expect(middleClick.defaultPrevented).toBe(true);
    });

    it('cancels pending actions when the owner is destroyed', async () => {
        const fixture = TestBed.createComponent(AttachmentActionsHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        root.querySelector('button')?.click();
        const stable = fixture.whenStable();
        fixture.destroy();
        await stable;
        expect(fixture.componentInstance.removed).toBe(0);
    });

    it('does not schedule interactive actions on the server', async () => {
        TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
        const fixture = TestBed.createComponent(AttachmentActionsHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        root.querySelector('button')?.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.removed).toBe(0);
    });

    it('releases Angular PendingTasks when a deferred action throws', async () => {
        const handleError = vi.fn();
        TestBed.configureTestingModule({
            rethrowApplicationErrors: false,
            providers: [{ provide: ErrorHandler, useValue: { handleError } }],
        });
        const fixture = TestBed.createComponent(DeferredActionHost);
        await fixture.whenStable();
        const error = new Error('Ошибка внешнего действия');
        fixture.componentInstance.scheduler.schedule(new Event('click'), () => {
            throw error;
        });
        await fixture.whenStable();
        expect(handleError).toHaveBeenCalledWith(error);
        const nextAction = vi.fn();
        fixture.componentInstance.scheduler.schedule(new Event('click'), nextAction);
        await fixture.whenStable();
        expect(nextAction).toHaveBeenCalledTimes(1);
    });

    it('blocks programmatic RouterLink navigation only while the trigger is disabled', async () => {
        TestBed.configureTestingModule({ providers: [provideRouter([])] });
        const fixture = TestBed.createComponent(AttachmentRouterHost);
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const link = root.querySelector('a');
        if (!link) throw new Error('Missing RouterLink trigger.');
        link.click();
        await fixture.whenStable();
        expect(navigate).not.toHaveBeenCalled();
        fixture.componentInstance.disabled.set(false);
        await fixture.whenStable();
        link.click();
        await fixture.whenStable();
        expect(navigate).toHaveBeenCalledTimes(1);
    });

    it('normalizes progress, reports busy state, and removes progress after failure', async () => {
        const fixture = TestBed.createComponent(UiAttachmentComponent);
        fixture.componentRef.setInput('state', 'uploading');
        fixture.componentRef.setInput('progress', 250);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(root.getAttribute('aria-busy')).toBe('true');
        expect(root.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe(
            '100',
        );
        fixture.componentRef.setInput('progress', Number.NaN);
        await fixture.whenStable();
        expect(root.querySelector('[role="progressbar"]')?.hasAttribute('aria-valuenow')).toBe(
            false,
        );
        fixture.componentRef.setInput('state', 'error');
        await fixture.whenStable();
        expect(root.hasAttribute('aria-busy')).toBe(false);
        expect(root.querySelector('[role="progressbar"]')).toBeNull();
    });

    it('emits remove and retry without changing the DOM and honors disabled or canceled actions', async () => {
        const fixture = TestBed.createComponent(AttachmentActionsHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const buttons = root.querySelectorAll('button');
        const remove = buttons[0];
        const retry = buttons[1];
        if (!remove || !retry) throw new Error('Missing attachment buttons.');
        expect(remove.type).toBe('button');
        remove.click();
        retry.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.removed).toBe(1);
        expect(fixture.componentInstance.retried).toBe(1);
        expect(root.querySelector('ui-attachment')).not.toBeNull();
        const cancelled = new MouseEvent('click', { bubbles: true, cancelable: true });
        cancelled.preventDefault();
        remove.dispatchEvent(cancelled);
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        expect(remove.disabled).toBe(true);
        const trigger = buttons[2];
        if (!trigger) throw new Error('Missing attachment trigger.');
        expect(trigger.type).toBe('button');
        expect(trigger.disabled).toBe(true);
        remove.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        await fixture.whenStable();
        expect(fixture.componentInstance.removed).toBe(1);
    });
});

describe('Attachment preview URL ownership', () => {
    it('ignores late image errors from the previous source', async () => {
        const fixture = TestBed.createComponent(UiAttachmentPreviewComponent);
        fixture.componentRef.setInput('src', 'https://example.test/first.png');
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const previous = root.querySelector('img');
        if (!previous) throw new Error('Missing source image.');
        fixture.componentRef.setInput('src', 'https://example.test/second.png');
        await fixture.whenStable();
        previous.dispatchEvent(new Event('error'));
        await fixture.whenStable();
        expect(root.hasAttribute('data-error')).toBe(false);
        root.querySelector('img')?.dispatchEvent(new Event('error'));
        await fixture.whenStable();
        expect(root.hasAttribute('data-error')).toBe(true);
    });

    it('revokes only owned Blob URLs on replacement and destruction', async () => {
        const createDescriptor = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
        const revokeDescriptor = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');
        const create = vi
            .fn()
            .mockReturnValueOnce('blob:first')
            .mockReturnValueOnce('blob:second')
            .mockReturnValueOnce('blob:third');
        const revoke = vi.fn();
        Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: create });
        Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revoke });
        const fixture = TestBed.createComponent(UiAttachmentPreviewComponent);
        try {
            fixture.componentRef.setInput('file', new Blob(['first']));
            fixture.componentRef.setInput('alt', 'Документ');
            await fixture.whenStable();
            expect(fixture.nativeElement.querySelector('img')?.getAttribute('src')).toBe(
                'blob:first',
            );
            fixture.componentRef.setInput('file', new Blob(['second']));
            await fixture.whenStable();
            expect(revoke).toHaveBeenCalledWith('blob:first');
            fixture.componentRef.setInput('src', 'https://example.test/preview.png');
            await fixture.whenStable();
            expect(revoke).toHaveBeenCalledWith('blob:second');
            expect(fixture.nativeElement.querySelector('img')?.alt).toBe('Документ');
            expect(create).toHaveBeenCalledTimes(2);
            fixture.componentRef.setInput('src', null);
            await fixture.whenStable();
            expect(create).toHaveBeenCalledTimes(3);
            fixture.destroy();
            expect(revoke).toHaveBeenCalledTimes(3);
            expect(revoke).toHaveBeenCalledWith('blob:third');
        } finally {
            fixture.destroy();
            if (createDescriptor) Object.defineProperty(URL, 'createObjectURL', createDescriptor);
            else Reflect.deleteProperty(URL, 'createObjectURL');
            if (revokeDescriptor) Object.defineProperty(URL, 'revokeObjectURL', revokeDescriptor);
            else Reflect.deleteProperty(URL, 'revokeObjectURL');
        }
    });

    it('keeps explicit image URLs without creating Blob URLs on the server', async () => {
        TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
        const fixture = TestBed.createComponent(UiAttachmentPreviewComponent);
        fixture.componentRef.setInput('file', new Blob(['server']));
        await fixture.whenStable();
        expect(fixture.nativeElement.querySelector('img')?.hasAttribute('src') ?? false).toBe(
            false,
        );
        fixture.componentRef.setInput('src', 'https://example.test/server.png');
        await fixture.whenStable();
        expect(fixture.nativeElement.querySelector('img')?.getAttribute('src')).toBe(
            'https://example.test/server.png',
        );
    });
});
