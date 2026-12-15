import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    InjectionToken,
    ViewContainerRef,
    inject,
    viewChild,
} from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import {
    UI_DIALOG_DATA,
    UiDialogCloseDirective,
    UiDialogComponent,
    UiDialogContentComponent,
    UiDialogFooterComponent,
    UiDialogHeaderComponent,
    UiDialogScrollableComponent,
    UiDialogService,
    UiDialogTitleComponent,
    UiDialogTriggerDirective,
} from '@ui/components/dialog';
import type { UiDialogRef } from '@ui/components/dialog';
import {
    UiPopoverComponent,
    UiPopoverContentComponent,
    UiPopoverTriggerDirective,
} from '@ui/components/popover';

const DIALOG_OWNER_LABEL = new InjectionToken<string>('VERIFICATION_DIALOG_OWNER_LABEL');

/**
 * Lets the top window act on the window beneath it without looking up components in the DOM.
 */
interface DialogFocusActions {
    readonly closeLower: () => void;
}

/**
 * Displays the dependency that the programmatic dialog inherited from its local owner.
 */
@Component({
    imports: [UiDialogTitleComponent, UiDialogCloseDirective],
    template: `
        <ui-dialog-title>Локальные зависимости</ui-dialog-title>
        <p role="status" aria-label="Область DI диалога">{{ ownerLabel }}</p>
        <button uiDialogClose>Закрыть окно зависимостей</button>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class DialogOwnerContextContent {
    protected readonly ownerLabel = inject(DIALOG_OWNER_LABEL);
}

/**
 * Closes the lower window through a user action while keeping the top window open.
 */
@Component({
    imports: [UiDialogTitleComponent, UiDialogCloseDirective],
    template: `
        <ui-dialog-title>Верхнее окно</ui-dialog-title>
        <button (click)="actions.closeLower()">Закрыть нижнее окно</button>
        <button uiDialogClose>Закрыть верхнее окно</button>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class UpperDialogContextContent {
    protected readonly actions = inject<DialogFocusActions>(UI_DIALOG_DATA);
}

/**
 * Uses an ordinary component host so the dialog must constrain the projected scroll region
 * through the extra element that CDK creates for a component portal.
 */
@Component({
    imports: [
        UiDialogFooterComponent,
        UiDialogHeaderComponent,
        UiDialogScrollableComponent,
        UiDialogTitleComponent,
    ],
    template: `
        <ui-dialog-scrollable role="region" aria-label="Sections" tabindex="0">
            <ui-dialog-header>
                <ui-dialog-title>Review sections</ui-dialog-title>
            </ui-dialog-header>
            @for (section of sections; track section) {
                <p>Section {{ section }}</p>
            }
            <ui-dialog-footer showCloseButton />
        </ui-dialog-scrollable>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class ScrollableDialogContent {
    protected readonly sections = Array.from({ length: 32 }, (_, index) => index + 1);
}

/**
 * Checks local dependency injection and focus ownership across CDK portals. User actions open
 * windows after hydration. Leaving the route releases its references without affecting other
 * windows.
 */
@Component({
    selector: 'verification-dialog-context',
    imports: [
        UiButtonComponent,
        UiDialogCloseDirective,
        UiDialogComponent,
        UiDialogContentComponent,
        UiDialogFooterComponent,
        UiDialogTitleComponent,
        UiDialogTriggerDirective,
        UiPopoverComponent,
        UiPopoverContentComponent,
        UiPopoverTriggerDirective,
    ],
    providers: [{ provide: DIALOG_OWNER_LABEL, useValue: 'Локальная область владельца' }],
    template: `
        <h1>Контекст диалогов</h1>
        <button (click)="openOwnerDialog()">Проверить локальные зависимости</button>
        <ui-dialog id="context-lower-dialog">
            <button uiDialogTrigger>Открыть нижнее окно</button>
            <ui-dialog-content>
                <ui-dialog-title>Нижнее окно</ui-dialog-title>
                <button (click)="openUpperDialog()">Открыть верхнее окно</button>
                <ui-popover>
                    <button uiPopoverTrigger>Открыть дочерний Popover</button>
                    <ui-popover-content aria-label="Дочерний Popover">
                        <button (click)="closeLowerDialog()">Закрыть нижнее из Popover</button>
                    </ui-popover-content>
                </ui-popover>
            </ui-dialog-content>
        </ui-dialog>
        <button (click)="openSections()">Review sections</button>
        <ui-dialog>
            <button uiDialogTrigger>Open compact form</button>
            <ui-dialog-content maxWidth="18rem">
                <ui-dialog-title>Delivery preferences</ui-dialog-title>
                <form>
                    <input aria-label="Destination" />
                    <ui-dialog-footer>
                        <button uiButton uiDialogClose variant="outline">Cancel</button>
                        <button uiButton uiDialogClose>
                            Save and continue with the recommended settings
                        </button>
                    </ui-dialog-footer>
                </form>
            </ui-dialog-content>
        </ui-dialog>
    `,
    styles: [':host { display: grid; justify-items: start; gap: 1rem; padding: 2rem; }'],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogContextComponent {
    private readonly service = inject(UiDialogService);
    private readonly viewContainerRef = inject(ViewContainerRef);
    private readonly lowerDialog = viewChild.required(UiDialogComponent);
    private ownerDialog: UiDialogRef | null = null;
    private upperDialog: UiDialogRef<unknown, DialogFocusActions> | null = null;

    /**
     * Closes only the windows owned by this fixture when the route is destroyed.
     */
    constructor() {
        inject(DestroyRef).onDestroy(() => {
            this.upperDialog?.dispose();
            this.ownerDialog?.dispose();
        });
    }

    /**
     * Opens a component with a local provider through ViewContainerRef without passing an
     * injector.
     */
    protected openOwnerDialog(): void {
        this.ownerDialog?.dispose();
        this.ownerDialog = this.service.open(DialogOwnerContextContent, {
            id: 'owner-context-dialog',
            viewContainerRef: this.viewContainerRef,
        });
    }

    /**
     * Constrains the panel independently of the viewport. The owner releases this portal
     * through its view container when the route changes.
     */
    protected openSections(): void {
        this.service.open(ScrollableDialogContent, {
            viewContainerRef: this.viewContainerRef,
            size: 'sm',
            maxHeight: '18rem',
            scrollMode: 'content',
            stickyHeader: true,
            stickyFooter: true,
        });
    }

    /**
     * Closes the parent Dialog while its child portal holds focus.
     */
    protected closeLowerDialog(): void {
        this.lowerDialog().closeDialog();
    }

    /**
     * Opens an independent top window with an accessible control for closing the lower window.
     */
    protected openUpperDialog(): void {
        this.upperDialog?.dispose();
        this.upperDialog = this.service.open<
            UpperDialogContextContent,
            unknown,
            DialogFocusActions
        >(UpperDialogContextContent, {
            id: 'upper-context-dialog',
            data: { closeLower: () => this.lowerDialog().closeDialog() },
        });
    }
}
