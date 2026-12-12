import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
    UiPopoverComponent,
    UiPopoverContentComponent,
    UiPopoverTriggerDirective,
} from '@ui/components/popover';
import {
    UiDrawerComponent,
    UiDrawerContentComponent,
    UiDrawerTriggerDirective,
} from '@ui/components/drawer';
import {
    UiSheetComponent,
    UiSheetContentComponent,
    UiSheetTriggerDirective,
} from '@ui/components/sheet';

/**
 * Checks native portal boundaries, Tab order, and editors without an explicit tabindex.
 *
 * Each scenario has its own model. Native wheel, Tab, and click events run through production
 * handlers. Tests read the model state from output elements.
 */
@Component({
    selector: 'iex-overlay-boundaries',
    imports: [
        UiPopoverComponent,
        UiPopoverContentComponent,
        UiPopoverTriggerDirective,
        UiDrawerComponent,
        UiDrawerContentComponent,
        UiDrawerTriggerDirective,
        UiSheetComponent,
        UiSheetContentComponent,
        UiSheetTriggerDirective,
    ],
    template: `
        <main id="overlay-boundaries-fixture">
            <h1>Границы всплывающих слоёв</h1>
            <label>
                <input
                    id="boundary-backdrop"
                    type="checkbox"
                    [checked]="backdrop()"
                    (change)="backdrop.set(!backdrop())"
                />
                Подложка родителя
            </label>
            <ui-popover [(open)]="parent" [backdrop]="backdrop()">
                <button id="boundary-parent" uiPopoverTrigger>Открыть родителя</button>
                <ui-popover-content
                    scrollStrategy="close"
                    aria-label="Родительская панель"
                    class="w-72"
                >
                    <ui-popover [(open)]="child">
                        <button id="boundary-child" uiPopoverTrigger>Открыть ребёнка</button>
                        <ui-popover-content aria-label="Дочерняя панель" class="w-64">
                            <button
                                id="boundary-toggle-backdrop"
                                (click)="backdrop.set(!backdrop())"
                            >
                                Переключить подложку предка
                            </button>
                            <div id="boundary-child-scroller" class="boundary-scroller">
                                <ui-popover [(open)]="grandchild">
                                    <button id="boundary-grandchild" uiPopoverTrigger>
                                        Открыть внука
                                    </button>
                                    <ui-popover-content aria-label="Панель внука">
                                        <button
                                            id="boundary-close-parent"
                                            (click)="parent.set(false)"
                                        >
                                            Закрыть предка
                                        </button>
                                    </ui-popover-content>
                                </ui-popover>
                                <div class="boundary-long-content">
                                    Прокручиваемое содержимое ребёнка
                                </div>
                                <button id="boundary-child-end">Конец ребёнка</button>
                            </div>
                        </ui-popover-content>
                    </ui-popover>
                </ui-popover-content>
            </ui-popover>
            <output id="boundary-tree-state">
                {{ parent() }}:{{ child() }}:{{ grandchild() }}
            </output>
            <div id="boundary-outside-scroller" class="boundary-scroller">
                <div class="boundary-long-content">Внешняя область прокрутки</div>
            </div>
            <ui-popover [(open)]="ordered">
                <button id="boundary-order-trigger" uiPopoverTrigger>Открыть порядок Tab</button>
                <ui-popover-content aria-label="Порядок Tab">
                    <button id="boundary-two" tabindex="2">Два</button>
                    <button id="boundary-one" tabindex="1">Один</button>
                    <button id="boundary-zero">Ноль</button>
                </ui-popover-content>
            </ui-popover>
            <button id="boundary-after">После порядка Tab</button>
            <ui-popover [(open)]="radios">
                <button id="boundary-radio-trigger" uiPopoverTrigger>Открыть radio</button>
                <ui-popover-content aria-label="Нативные radio">
                    <label>
                        <input id="boundary-radio-first" type="radio" name="boundary-choice" />
                        Первый
                    </label>
                    <label>
                        <input
                            id="boundary-radio-selected"
                            type="radio"
                            name="boundary-choice"
                            checked
                        />
                        Выбранный
                    </label>
                </ui-popover-content>
            </ui-popover>
            <button id="boundary-radio-after">После radio</button>
            <ui-drawer [(open)]="drawer">
                <button id="boundary-drawer-trigger" uiDrawerTrigger>
                    Открыть редактор Drawer
                </button>
                <ui-drawer-content
                    aria-label="Редактор Drawer"
                    [initialFocus]="true"
                    [swipeToClose]="false"
                >
                    <div
                        id="boundary-drawer-editor"
                        contenteditable="true"
                        role="textbox"
                        aria-label="Текст Drawer"
                    >
                        Редактор Drawer
                        <span id="boundary-drawer-nested" contenteditable="true">
                            Вложенный текст
                        </span>
                    </div>
                    <button id="boundary-drawer-end">Последнее действие Drawer</button>
                </ui-drawer-content>
            </ui-drawer>
            <ui-sheet [(open)]="sheet">
                <button id="boundary-sheet-trigger" uiSheetTrigger>Открыть редактор Sheet</button>
                <ui-sheet-content aria-label="Редактор Sheet" [showCloseButton]="false">
                    <div
                        id="boundary-sheet-editor"
                        contenteditable="plaintext-only"
                        role="textbox"
                        aria-label="Текст Sheet"
                    >
                        Редактор Sheet
                    </div>
                    <button id="boundary-sheet-end">Последнее действие Sheet</button>
                </ui-sheet-content>
            </ui-sheet>
        </main>
    `,
    styles: [
        `
            :host {
                display: block;
                padding: 2rem;
            }
            main {
                min-height: 100vh;
            }
            button {
                margin: 0.5rem;
                padding: 0.5rem;
            }
            output {
                display: block;
            }
            .boundary-scroller {
                height: 10rem;
                overflow: auto;
            }
            .boundary-long-content {
                height: 50rem;
            }
            [contenteditable] {
                padding: 1rem;
                border: 1px solid var(--border);
            }
        `,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OverlayBoundariesComponent {
    readonly backdrop = signal(false);
    readonly parent = signal(false);
    readonly child = signal(false);
    readonly grandchild = signal(false);
    readonly ordered = signal(false);
    readonly radios = signal(false);
    readonly drawer = signal<boolean | null>(false);
    readonly sheet = signal<boolean | null>(false);
}
