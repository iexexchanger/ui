import { uiLabel } from '../../utils/locale';
import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import type { UiAction } from '../../utils/action';
import { UiDrawerComponent } from './drawer.component';
import { UiDrawerContentComponent } from './drawer-content.component';
import { UiDrawerTriggerDirective } from './drawer-trigger.directive';
import { UiDrawerTitleComponent } from './drawer-title.component';

/**
 * A list of explicit, named actions with a visible cancel command. The same Drawer owns
 * gesture cancellation, modal focus and native back events.
 */
@Component({
    selector: 'ui-action-sheet',
    imports: [
        UiDrawerComponent,
        UiDrawerContentComponent,
        UiDrawerTriggerDirective,
        UiDrawerTitleComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <ui-drawer [open]="open()" (openChange)="open.set(!!$event)" showSwipeHandle>
            <button type="button" uiDrawerTrigger>{{ localizedLabel() }}</button>
            <ui-drawer-content scrollable>
                <ui-drawer-title>{{ localizedLabel() }}</ui-drawer-title>
                @for (action of actions(); track action.id) {
                    <button
                        type="button"
                        [disabled]="action.disabled ?? false"
                        (click)="choose(action)"
                    >
                        {{ action.label }}
                    </button>
                }
                <button type="button" (click)="open.set(false)">{{ localizedCancelLabel() }}</button>
            </ui-drawer-content>
        </ui-drawer>
    `,
    styles: 'button{min-block-size:44px;padding:.5rem 1rem;overflow-wrap:anywhere} button:disabled{opacity:.5}',
})
export class UiActionSheetComponent {
    /** Actions in display order. */
    readonly actions = input.required<readonly UiAction[]>();
    /** Localized heading shared with the trigger. */
    readonly label = input('Actions');
    protected readonly localizedLabel = uiLabel(
        this.label, 'ui.actionSheet.label', 'Actions', 'Действия',
    );
    /** Dismiss the sheet without a selection. */
    readonly cancelLabel = input('Cancel');
    protected readonly localizedCancelLabel = uiLabel(
        this.cancelLabel, 'ui.actionSheet.cancelLabel', 'Cancel', 'Отмена',
    );
    /** Request an open or closed state. */
    readonly open = model(false);
    /** Enabled action key, after closing the panel. */
    readonly invoked = output<string>();
    /**
     * Require a visible sheet and ignore commands disabled during an update.
     */
    protected choose(action: UiAction): void {
        if (!this.open() || action.disabled) return;
        this.open.set(false);
        this.invoked.emit(action.id);
    }
}

/**
 * A filter editor with explicit submission. Keep the draft in the host and restore it on
 * cancellation. Project the fields in the drawer's lazy body so Angular inserts them on the
 * first client opening even when the trigger was hydrated without an open portal.
 */
@Component({
    selector: 'ui-filter-sheet',
    imports: [
        UiDrawerComponent,
        UiDrawerContentComponent,
        UiDrawerTriggerDirective,
        UiDrawerTitleComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <ui-drawer [open]="open()" (openChange)="change(!!$event)">
            <button type="button" uiDrawerTrigger>{{ localizedLabel() }}</button>
            <ng-template #editor>
                <div class="fields"><ng-content /></div>
                <footer>
                    <button type="button" (click)="change(false)">{{ localizedCancelLabel() }}</button>
                    <button type="button" [disabled]="disabled()" (click)="commit()">
                        {{ localizedApplyLabel() }}
                    </button>
                </footer>
            </ng-template>
            <ui-drawer-content
                panelHeight="var(--drawer-viewport-height,100dvh)"
                panelMaxHeight="100dvh"
                [bodyTemplate]="editor"
            >
                <ui-drawer-title>{{ localizedLabel() }}</ui-drawer-title>
            </ui-drawer-content>
        </ui-drawer>
    `,
    styles: `
        .fields {
            min-block-size: 0;
            overflow: auto;
            flex: 1;
            padding: 1rem;
            overscroll-behavior: contain;
        }
        footer {
            display: flex;
            flex-wrap: wrap;
            justify-content: end;
            gap: 0.5rem;
            padding: 0.5rem;
        }
        button {
            min-block-size: 44px;
            padding: 0.5rem 1rem;
            overflow-wrap: anywhere;
        }
        footer button:last-child {
            background: var(--primary);
            color: var(--primary-foreground);
            border-radius: var(--radius);
        }
    `,
})
export class UiFilterSheetComponent {
    /** Localized heading and trigger name. */
    readonly label = input('Filters');
    protected readonly localizedLabel = uiLabel(
        this.label, 'ui.filterSheet.label', 'Filters', 'Фильтры',
    );
    /** Label for committing the current draft. */
    readonly applyLabel = input('Apply');
    protected readonly localizedApplyLabel = uiLabel(
        this.applyLabel, 'ui.filterSheet.applyLabel', 'Apply', 'Применить',
    );
    /** Dismiss the editor and request draft restoration. */
    readonly cancelLabel = input('Cancel');
    protected readonly localizedCancelLabel = uiLabel(
        this.cancelLabel, 'ui.filterSheet.cancelLabel', 'Cancel', 'Отмена',
    );
    /** Disable confirmation while a filter is invalid or pending. */
    readonly disabled = input(false);
    /** Allows the parent to open the sheet. Programmatic closes remain silent. */
    readonly open = model(false);
    /** Fired once for explicit confirmation. */
    readonly applied = output<void>();
    /** Emitted for user cancellation, including Escape or a swipe. */
    readonly canceled = output<void>();
    /**
     * Forward only transitions to keep repeated dismissal events idempotent.
     */
    protected change(next: boolean): void {
        if (this.open() === next) return;
        this.open.set(next);
        if (!next) this.canceled.emit();
    }
    /**
     * Leave persistence and filters to the containing page.
     */
    protected commit(): void {
        if (!this.open() || this.disabled()) return;
        this.open.set(false);
        this.applied.emit();
    }
}
