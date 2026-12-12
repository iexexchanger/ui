import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ViewContainerRef,
    inject,
    signal,
    viewChild,
} from '@angular/core';
import {
    UiAlertDialogComponent,
    UiAlertDialogContentComponent,
    UiAlertDialogTitleComponent,
    UiAlertDialogTriggerComponent,
} from '@ui/components/alert-dialog';
import { UiButtonComponent } from '@ui/components/button';
import {
    UI_DIALOG_DATA,
    UiDialogCloseDirective,
    UiDialogService,
    UiDialogRef,
    UiDialogTitleComponent,
} from '@ui/components/dialog';
import {
    UiDrawerComponent,
    UiDrawerContentComponent,
    UiDrawerTriggerDirective,
} from '@ui/components/drawer';
import {
    UiPopoverComponent,
    UiPopoverContentComponent,
    UiPopoverTriggerDirective,
} from '@ui/components/popover';
import {
    UiDropdownMenuComponent,
    UiDropdownMenuContentComponent,
    UiDropdownMenuItemComponent,
    UiDropdownMenuTriggerDirective,
} from '@ui/components/dropdown-menu';
import {
    UiNavigationMenuComponent,
    UiNavigationMenuContentComponent,
    UiNavigationMenuItemComponent,
    UiNavigationMenuListComponent,
    UiNavigationMenuTriggerComponent,
} from '@ui/components/navigation-menu';
import {
    UiSheetComponent,
    UiSheetContentComponent,
    UiSheetTriggerDirective,
    UiSheetCloseDirective,
    UiSheetHeaderComponent,
    UiSheetFooterComponent,
    UiSheetTitleComponent,
    UiSheetDescriptionComponent,
} from '@ui/components/sheet';
import type { UiSheetSide } from '@ui/components/sheet';

/**
 * Gives the top window one action on the underlying AlertDialog.
 */
interface OverlayReviewDialogActions {
    readonly closeLower: () => void;
}

/**
 * Checks that the top window keeps focus when the confirmation beneath it closes. A user action
 * drives focus during the E2E test.
 */
@Component({
    imports: [UiDialogTitleComponent, UiDialogCloseDirective, UiButtonComponent],
    template: `
        <ui-dialog-title>Верхнее окно над подтверждением</ui-dialog-title>
        <button uiButton id="alert-close-lower" (click)="actions.closeLower()">
            Закрыть нижнее подтверждение
        </button>
        <button uiButton uiDialogClose id="alert-close-upper">Закрыть верхнее окно</button>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class OverlayReviewUpperDialog {
    protected readonly actions = inject<OverlayReviewDialogActions>(UI_DIALOG_DATA);
}

/**
 * Closes a programmatic Dialog from its child Popover. Focus remains in a separate anchored portal
 * during close and disposal.
 */
@Component({
    imports: [
        UiDialogTitleComponent,
        UiButtonComponent,
        UiPopoverComponent,
        UiPopoverContentComponent,
        UiPopoverTriggerDirective,
    ],
    template: `
        <ui-dialog-title>Программное окно с дочерней панелью</ui-dialog-title>
        <ui-popover>
            <button uiButton id="service-owned-popover-open" uiPopoverTrigger>
                Дочерняя панель
            </button>
            <ui-popover-content [autoFocus]="false">
                <button uiButton id="service-owned-close" (click)="dialog.close('close')">
                    Закрыть с анимацией
                </button>
                <button uiButton id="service-owned-dispose" (click)="dialog.dispose('dispose')">
                    Удалить сразу
                </button>
            </ui-popover-content>
        </ui-popover>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class OverlayReviewAnchoredDialog {
    protected readonly dialog = inject<UiDialogRef<string>>(UiDialogRef);
}

/**
 * Isolates nested overlays and Sheet in the browser. Windows open on user interaction, preserve
 * SSR markup, and close on route teardown. The host registers shared routes.
 */
@Component({
    selector: 'verification-overlay-review',
    imports: [
        UiAlertDialogComponent,
        UiAlertDialogContentComponent,
        UiAlertDialogTitleComponent,
        UiAlertDialogTriggerComponent,
        UiButtonComponent,
        UiDrawerComponent,
        UiDrawerContentComponent,
        UiDrawerTriggerDirective,
        UiDropdownMenuComponent,
        UiDropdownMenuContentComponent,
        UiDropdownMenuItemComponent,
        UiDropdownMenuTriggerDirective,
        UiNavigationMenuComponent,
        UiNavigationMenuContentComponent,
        UiNavigationMenuItemComponent,
        UiNavigationMenuListComponent,
        UiNavigationMenuTriggerComponent,
        UiSheetComponent,
        UiSheetContentComponent,
        UiSheetTriggerDirective,
        UiSheetCloseDirective,
        UiSheetHeaderComponent,
        UiSheetFooterComponent,
        UiSheetTitleComponent,
        UiSheetDescriptionComponent,
    ],
    template: `
        <main id="overlay-review-fixture" class="grid min-h-screen content-start gap-8 p-6">
            <h1 class="text-xl font-semibold">Вложенные overlays и Sheet</h1>
            <section aria-label="Портал дочернего меню" class="space-y-3">
                <ui-navigation-menu [(value)]="navigationValue">
                    <ui-navigation-menu-list>
                        <ui-navigation-menu-item value="products">
                            <ui-navigation-menu-trigger id="nav-products-trigger">
                                Продукты
                            </ui-navigation-menu-trigger>
                            <ui-navigation-menu-content>
                                <div class="min-w-48 p-4">
                                    <ui-dropdown-menu>
                                        <button
                                            uiButton
                                            uiDropdownMenuTrigger
                                            id="nav-child-trigger"
                                        >
                                            Действия продукта
                                        </button>
                                        <ui-dropdown-menu-content>
                                            <ui-dropdown-menu-item
                                                id="nav-child-action"
                                                (selected)="childActivations.update(increment)"
                                            >
                                                Выполнить дочернее действие
                                            </ui-dropdown-menu-item>
                                        </ui-dropdown-menu-content>
                                    </ui-dropdown-menu>
                                </div>
                            </ui-navigation-menu-content>
                        </ui-navigation-menu-item>
                    </ui-navigation-menu-list>
                </ui-navigation-menu>
                <output id="nav-current-value">{{ navigationValue() ?? 'closed' }}</output>
                <output id="nav-child-activations">{{ childActivations() }}</output>
                <button uiButton id="nav-outside" variant="outline">Внешнее действие</button>
            </section>

            <section aria-label="Владение фокусом подтверждения">
                <ui-alert-dialog>
                    <ui-alert-dialog-trigger>
                        <button uiButton id="alert-lower-open">Открыть нижнее подтверждение</button>
                    </ui-alert-dialog-trigger>
                    <ui-alert-dialog-content>
                        <ui-alert-dialog-title>Нижнее подтверждение</ui-alert-dialog-title>
                        <button uiButton id="alert-open-upper" (click)="openUpperDialog()">
                            Открыть окно поверх подтверждения
                        </button>
                    </ui-alert-dialog-content>
                </ui-alert-dialog>
            </section>

            <section aria-label="Фокус программного окна из дочернего портала" class="space-y-3">
                <button uiButton id="service-owned-origin" (click)="openAnchoredDialog()">
                    Открыть Dialog с Popover
                </button>
                <output id="service-owned-result">{{ anchoredResult() }}</output>
                <output id="service-owned-close-count">{{ anchoredCloseCount() }}</output>
            </section>

            <section aria-label="Внешний фокус немодальных окон" class="space-y-3">
                <ui-drawer [(open)]="nonModalDrawerOpened" [modal]="false">
                    <button uiButton uiDrawerTrigger id="nonmodal-drawer-open">
                        Немодальный Drawer
                    </button>
                    <ui-drawer-content
                        class="focus-review-drawer"
                        aria-label="Немодальный Drawer"
                        [initialFocus]="false"
                    >
                        <button uiButton id="nonmodal-drawer-action">Действие Drawer</button>
                    </ui-drawer-content>
                </ui-drawer>
                <ui-sheet [(open)]="nonModalSheetOpened" [modal]="false">
                    <button uiButton uiSheetTrigger id="nonmodal-sheet-open">
                        Немодальный Sheet
                    </button>
                    <ui-sheet-content
                        class="focus-review-sheet"
                        aria-label="Немодальный Sheet"
                        [initialFocus]="false"
                    >
                        <button uiButton id="nonmodal-sheet-action">Действие Sheet</button>
                    </ui-sheet-content>
                </ui-sheet>
                <button uiButton id="nonmodal-external-focus">Выбранное внешнее действие</button>
                <output id="nonmodal-drawer-state">
                    {{ nonModalDrawerOpened() ? 'open' : 'closed' }}
                </output>
                <output id="nonmodal-sheet-state">
                    {{ nonModalSheetOpened() ? 'open' : 'closed' }}
                </output>
            </section>

            <section
                id="sheet-review-scope"
                class="space-y-3"
                aria-label="Стороны и оформление Sheet"
                [class.light]="sheetLight()"
                [class.dark]="!sheetLight()"
                [attr.dir]="sheetRtl() ? 'rtl' : 'ltr'"
                [attr.lang]="sheetRtl() ? 'ar' : 'ru'"
                style="--overlay-review-accent: rgb(115, 45, 165)"
            >
                <ui-sheet [(open)]="sheetOpened" id="overlay-review-sheet-root">
                    <div class="flex flex-wrap gap-2">
                        <button
                            uiButton
                            uiSheetTrigger
                            id="sheet-open"
                            (click)="sheetSide.set('right')"
                        >
                            Открыть Sheet
                        </button>
                        @for (side of sides; track side) {
                            <button
                                uiButton
                                uiSheetTrigger
                                variant="outline"
                                [id]="'sheet-side-' + side"
                                (click)="sheetSide.set(side)"
                            >
                                Sheet {{ side }}
                            </button>
                        }
                    </div>
                    <ui-sheet-content [side]="sheetSide()" class="overlay-review-sheet">
                        <ui-sheet-header>
                            <ui-sheet-title>Настройки Sheet</ui-sheet-title>
                            <ui-sheet-description>
                                Проверка длинного содержимого и контекста.
                            </ui-sheet-description>
                        </ui-sheet-header>
                        <div class="flex flex-wrap gap-2 px-6">
                            <button uiButton id="sheet-theme-toggle" (click)="toggleSheetTheme()">
                                Сменить тему Sheet
                            </button>
                            <button
                                uiButton
                                id="sheet-direction-toggle"
                                (click)="toggleSheetDirection()"
                            >
                                Сменить направление Sheet
                            </button>
                        </div>
                        <div class="space-y-4 px-6 py-4" id="sheet-long-content">
                            @for (paragraph of paragraphs; track paragraph) {
                                <p>
                                    Раздел {{ paragraph }}. Длинное содержимое должно прокручиваться
                                    внутри окна, сохраняя доступ к последнему действию.
                                </p>
                            }
                        </div>
                        <ui-sheet-footer>
                            <button uiButton uiSheetClose id="sheet-long-end">
                                Завершить просмотр Sheet
                            </button>
                        </ui-sheet-footer>
                    </ui-sheet-content>
                </ui-sheet>
            </section>
        </main>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OverlayReviewComponent {
    private readonly dialogs = inject(UiDialogService);
    private readonly viewContainerRef = inject(ViewContainerRef);
    private readonly lowerAlert = viewChild.required(UiAlertDialogComponent);
    private upperDialog: UiDialogRef<unknown, OverlayReviewDialogActions> | null = null;
    private anchoredDialog: UiDialogRef<string> | null = null;
    protected readonly anchoredResult = signal('idle');
    protected readonly anchoredCloseCount = signal(0);
    protected readonly nonModalDrawerOpened = signal<boolean | null>(false);
    protected readonly nonModalSheetOpened = signal<boolean | null>(false);
    protected readonly navigationValue = signal<string | null>(null);
    protected readonly childActivations = signal(0);
    protected readonly sheetOpened = signal<boolean | null>(false);
    protected readonly sheetSide = signal<UiSheetSide>('right');
    protected readonly sheetLight = signal(true);
    protected readonly sheetRtl = signal(false);
    protected readonly sides: readonly UiSheetSide[] = ['top', 'right', 'bottom', 'left'];
    protected readonly paragraphs: readonly number[] = Array.from(
        { length: 24 },
        (_, index) => index + 1,
    );

    /**
     * Disposes of the programmatic window when the fixture route is destroyed.
     */
    constructor() {
        inject(DestroyRef).onDestroy(() => {
            this.upperDialog?.dispose();
            this.anchoredDialog?.dispose();
        });
    }

    /**
     * Counts user activations in the child menu.
     *
     * @param value The number of completed actions.
     * @returns The count after one user activation.
     */
    protected increment(value: number): number {
        return value + 1;
    }

    /**
     * Opens an independent Dialog that can close the underlying AlertDialog.
     */
    protected openUpperDialog(): void {
        this.upperDialog?.dispose();
        this.upperDialog = this.dialogs.open<
            OverlayReviewUpperDialog,
            unknown,
            OverlayReviewDialogActions
        >(OverlayReviewUpperDialog, {
            id: 'overlay-review-upper-dialog',
            viewContainerRef: this.viewContainerRef,
            data: { closeLower: () => this.lowerAlert().closeDialog() },
        });
    }

    /**
     * Opens a standalone Dialog with a child portal and observes its single result. An explicit
     * owner ties the window’s lifetime to the fixture route.
     */
    protected openAnchoredDialog(): void {
        this.anchoredDialog?.dispose();
        this.anchoredResult.set('pending');
        this.anchoredCloseCount.set(0);
        this.anchoredDialog = this.dialogs.open<OverlayReviewAnchoredDialog, string>(
            OverlayReviewAnchoredDialog,
            { viewContainerRef: this.viewContainerRef, id: 'service-anchored-review' },
        );
        this.anchoredDialog.afterClosed().subscribe((result) => {
            this.anchoredResult.set(result ?? 'none');
            this.anchoredCloseCount.update((count) => count + 1);
        });
    }

    /**
     * Changes the local owner’s theme while the Sheet portal stays open.
     */
    protected toggleSheetTheme(): void {
        this.sheetLight.update((light) => !light);
    }

    /**
     * Changes text direction while keeping the Sheet on the same physical side.
     */
    protected toggleSheetDirection(): void {
        this.sheetRtl.update((rtl) => !rtl);
    }
}
