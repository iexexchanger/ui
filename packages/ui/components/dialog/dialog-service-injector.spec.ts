import {
    Component,
    Injectable,
    InjectionToken,
    Injector,
    TemplateRef,
    ViewChild,
    ViewContainerRef,
    inject,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiDialogService } from '@ui/components/dialog';
import type { UiDialogTemplateContext } from '@ui/components/dialog';

const OWNER_LABEL = new InjectionToken<string>('DIALOG_OWNER_LABEL');

/**
 * Track a dependency scoped to the owner to distinguish its lifetime from the portal's.
 */
@Injectable()
class DialogOwnerResource {
    readonly destroyed = vi.fn();

    /**
     * Report when the owner scope is released so the test can verify who disposes it.
     */
    ngOnDestroy(): void {
        this.destroyed();
    }
}

/**
 * Resolve local dependencies through the opened component's injector.
 */
@Component({
    selector: 'dialog-injector-content',
    template: '<span data-dialog-owner-label>{{ label }}</span>',
})
class DialogInjectorContent {
    readonly label = inject(OWNER_LABEL);
    readonly resource = inject(DialogOwnerResource);
}

/**
 * Create a local DI scope and template for the service to receive through ViewContainerRef.
 */
@Component({
    imports: [DialogInjectorContent],
    providers: [DialogOwnerResource, { provide: OWNER_LABEL, useValue: 'Локальный владелец' }],
    template: '<ng-template #dialogTemplate><dialog-injector-content /></ng-template>',
})
class DialogInjectorOwner {
    readonly viewContainerRef = inject(ViewContainerRef);
    readonly resource = inject(DialogOwnerResource);
    @ViewChild('dialogTemplate', { static: true })
    template: TemplateRef<UiDialogTemplateContext> | undefined;

    /**
     * Read the template once Angular has created it without forcing change detection.
     *
     * @returns The programmatic dialog template.
     * @throws If the owner view has not created the template yet.
     */
    getTemplate(): TemplateRef<UiDialogTemplateContext> {
        if (!this.template) {
            throw new Error('Missing dialog template in the owner view.');
        }
        return this.template;
    }
}

/**
 * Read the component's rendered text in the portal without inspecting its fields.
 *
 * @returns The label that the opened component resolved through DI.
 * @throws If Angular did not create the dialog content.
 */
function dialogOwnerLabel(): string {
    const label = document.querySelector('[data-dialog-owner-label]');
    if (!label) {
        throw new Error('Missing dialog content with local dependencies.');
    }
    return label.textContent ?? '';
}

describe('UiDialogService owner-scoped dependencies', () => {
    it.each(['component', 'template'] as const)(
        'inherits owner providers for %s without an explicit injector',
        async (kind) => {
            const fixture = TestBed.createComponent(DialogInjectorOwner);
            await fixture.whenStable();
            const owner = fixture.componentInstance;
            const service = TestBed.inject(UiDialogService);
            const content = kind === 'component' ? DialogInjectorContent : owner.getTemplate();

            const dialog = service.open(content, {
                viewContainerRef: owner.viewContainerRef,
                autoFocus: false,
            });
            await fixture.whenStable();

            expect(dialogOwnerLabel()).toBe('Локальный владелец');
            dialog.dispose();
            await fixture.whenStable();
            expect(owner.resource.destroyed).not.toHaveBeenCalled();

            fixture.destroy();
            expect(owner.resource.destroyed).toHaveBeenCalledTimes(1);
        },
    );

    it.each(['component', 'template'] as const)(
        'prefers the explicit injector for %s and leaves disposal to its owner',
        async (kind) => {
            const fixture = TestBed.createComponent(DialogInjectorOwner);
            await fixture.whenStable();
            const owner = fixture.componentInstance;
            const content = kind === 'component' ? DialogInjectorContent : owner.getTemplate();
            const injector = Injector.create({
                parent: owner.viewContainerRef.injector,
                providers: [
                    DialogOwnerResource,
                    { provide: OWNER_LABEL, useValue: 'Явный injector' },
                ],
            });
            const resource = injector.get(DialogOwnerResource);
            try {
                const dialog = TestBed.inject(UiDialogService).open(content, {
                    viewContainerRef: owner.viewContainerRef,
                    injector,
                    autoFocus: false,
                });
                await fixture.whenStable();

                expect(dialogOwnerLabel()).toBe('Явный injector');
                dialog.dispose();
                await fixture.whenStable();
                expect(resource.destroyed).not.toHaveBeenCalled();
                expect(owner.resource.destroyed).not.toHaveBeenCalled();
            } finally {
                injector.destroy();
            }
            expect(resource.destroyed).toHaveBeenCalledTimes(1);
        },
    );

    it.each(['component', 'template'] as const)(
        'closes the %s dialog and completes afterClosed when the ViewContainerRef owner is destroyed',
        async (kind) => {
            const fixture = TestBed.createComponent(DialogInjectorOwner);
            await fixture.whenStable();
            const owner = fixture.componentInstance;
            const content = kind === 'component' ? DialogInjectorContent : owner.getTemplate();
            const dialog = TestBed.inject(UiDialogService).open(content, {
                viewContainerRef: owner.viewContainerRef,
                autoFocus: false,
            });
            const closed = vi.fn();
            const completed = vi.fn();
            const subscription = dialog
                .afterClosed()
                .subscribe({ next: closed, complete: completed });
            await fixture.whenStable();
            expect(dialogOwnerLabel()).toBe('Локальный владелец');
            const pane = document.querySelector('.cdk-overlay-pane');
            expect(pane).not.toBeNull();

            fixture.destroy();

            expect(dialog.isClosed()).toBe(true);
            expect(closed).toHaveBeenCalledOnce();
            expect(completed).toHaveBeenCalledOnce();
            expect(pane?.isConnected).toBe(false);
            expect(document.querySelector('[data-dialog-owner-label]')).toBeNull();
            expect(owner.resource.destroyed).toHaveBeenCalledOnce();
            dialog.dispose();
            expect(closed).toHaveBeenCalledOnce();
            expect(owner.resource.destroyed).toHaveBeenCalledOnce();
            subscription.unsubscribe();
        },
    );

    it.each(['during-request', 'after-request'] as const)(
        'preserves the close result on owner teardown for %s',
        async (destruction) => {
            const fixture = TestBed.createComponent(DialogInjectorOwner);
            await fixture.whenStable();
            const dialog = TestBed.inject(UiDialogService).open<DialogInjectorContent, string>(
                DialogInjectorContent,
                { viewContainerRef: fixture.componentInstance.viewContainerRef, autoFocus: false },
            );
            const closed = vi.fn();
            const completed = vi.fn();
            const resultSubscription = dialog
                .afterClosed()
                .subscribe({ next: closed, complete: completed });
            const requestSubscription = dialog.closeRequested$.subscribe(() => {
                if (destruction === 'during-request') {
                    fixture.destroy();
                }
            });
            await fixture.whenStable();

            dialog.close('Сохранено');
            if (destruction === 'after-request') {
                fixture.destroy();
            }

            expect(dialog.isClosed()).toBe(true);
            expect(closed).toHaveBeenCalledExactlyOnceWith('Сохранено');
            expect(completed).toHaveBeenCalledOnce();
            dialog.dispose('Поздний результат');
            expect(closed).toHaveBeenCalledExactlyOnceWith('Сохранено');
            requestSubscription.unsubscribe();
            resultSubscription.unsubscribe();
        },
    );

    it('allows dialog providers to override local dependencies', async () => {
        const fixture = TestBed.createComponent(DialogInjectorOwner);
        await fixture.whenStable();
        const dialog = TestBed.inject(UiDialogService).open(DialogInjectorContent, {
            viewContainerRef: fixture.componentInstance.viewContainerRef,
            providers: [{ provide: OWNER_LABEL, useValue: 'Параметры диалога' }],
            autoFocus: false,
        });
        await fixture.whenStable();

        expect(dialogOwnerLabel()).toBe('Параметры диалога');
        dialog.dispose();
        await fixture.whenStable();
        expect(fixture.componentInstance.resource.destroyed).not.toHaveBeenCalled();
    });
});
