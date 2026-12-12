import { Component, Injectable, Injector, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiDialogRef, UiDialogService, UiDialogTitleComponent } from '@ui/components/dialog';

/** Count disposals of a dependency scoped to one dialog. */
@Injectable()
class DialogResource {
    readonly destroyed = vi.fn();

    ngOnDestroy(): void {
        this.destroyed();
    }
}

@Component({
    imports: [UiDialogTitleComponent],
    template: '<ui-dialog-title>Содержимое диалога</ui-dialog-title>',
})
class DialogContent {
    readonly resource = inject(DialogResource);
}

@Component({ template: '' })
class FailingDialogContent {
    constructor() {
        inject(DialogResource);
        throw new Error('Не удалось создать содержимое диалога');
    }
}

@Component({ template: '' })
class ImmediateDialogContent {
    constructor() {
        inject<UiDialogRef<string>>(UiDialogRef).close('ready');
    }
}

describe('UiDialogService lifecycle', () => {
    it('releases a dialog that requests closure from its content constructor', async () => {
        vi.useFakeTimers();
        try {
            const service = TestBed.inject(UiDialogService);
            const ref = service.open<ImmediateDialogContent, string>(ImmediateDialogContent, { autoFocus: false });
            await vi.advanceTimersByTimeAsync(300);

            expect(service.getOpenDialogs()).toEqual([]);
            expect(ref.isClosed()).toBe(true);
            const closed = vi.fn();
            ref.afterClosed().subscribe(closed);
            expect(closed).toHaveBeenCalledExactlyOnceWith('ready');
        } finally {
            vi.useRealTimers();
        }
    });

    it('disposes dependencies exactly once when a dialog closes', () => {
        const resource = new DialogResource();
        const service = TestBed.inject(UiDialogService);
        const ref = service.open(DialogContent, {
            autoFocus: false,
            providers: [{ provide: DialogResource, useValue: resource }],
        });

        expect(service.getOpenDialogs()).toContain(ref);
        ref.dispose();
        ref.dispose();
        expect(service.getOpenDialogs()).toEqual([]);
        expect(resource.destroyed).toHaveBeenCalledTimes(1);
    });

    it('releases the overlay and dependencies if the content constructor throws', () => {
        const resource = new DialogResource();
        const service = TestBed.inject(UiDialogService);

        expect(() => service.open(FailingDialogContent, {
            autoFocus: false,
            providers: [{ provide: DialogResource, useValue: resource }],
        })).toThrow('Не удалось создать содержимое диалога');

        expect(service.getOpenDialogs()).toEqual([]);
        expect(document.querySelector('.ui-dialog-cdk-pane')).toBeNull();
        expect(resource.destroyed).toHaveBeenCalledTimes(1);
    });

    it('closes every dialog when the service injector is destroyed', () => {
        const injector = Injector.create({
            parent: TestBed.inject(Injector),
            providers: [UiDialogService],
        });
        const service = injector.get(UiDialogService);
        const resource = new DialogResource();
        const ref = service.open(DialogContent, {
            autoFocus: false,
            providers: [{ provide: DialogResource, useValue: resource }],
        });
        const completion = ref.afterClosed().subscribe();

        injector.destroy();
        expect(ref.isClosed()).toBe(true);
        expect(completion.closed).toBe(true);
        expect(service.getOpenDialogs()).toEqual([]);
        expect(resource.destroyed).toHaveBeenCalledTimes(1);
    });

    it('releases the remaining dialogs after a dependency throws during teardown', () => {
        const injector = Injector.create({
            parent: TestBed.inject(Injector),
            providers: [UiDialogService],
        });
        const service = injector.get(UiDialogService);
        const failingResource = new DialogResource();
        failingResource.destroyed.mockImplementation(() => {
            throw new Error('Ошибка освобождения зависимости');
        });
        const otherResource = new DialogResource();
        const first = service.open(DialogContent, {
            autoFocus: false,
            providers: [{ provide: DialogResource, useValue: failingResource }],
        });
        const second = service.open(DialogContent, {
            autoFocus: false,
            providers: [{ provide: DialogResource, useValue: otherResource }],
        });

        expect(() => injector.destroy()).toThrow(AggregateError);
        expect(first.isClosed()).toBe(true);
        expect(second.isClosed()).toBe(true);
        expect(service.getOpenDialogs()).toEqual([]);
        expect(otherResource.destroyed).toHaveBeenCalledTimes(1);
    });
});
