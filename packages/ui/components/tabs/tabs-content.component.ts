import { UiIdGenerator } from '../../utils/id-generator';
import { NgTemplateOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    TemplateRef,
    booleanAttribute,
    computed,
    contentChild,
    forwardRef,
    inject,
    input,
    signal,
} from '@angular/core';
import type { OnInit } from '@angular/core';
import { cn } from '../../utils';
import { UiTabsComponent } from './tabs.component';
import { UI_TABS_PANEL } from './tabs.tokens';
import type { UiTabsPanelContext } from './tabs.tokens';
import type { UiTabsValue } from './tabs.types';

/**
 * Displays the selected tab's content and maintains its ARIA association.
 *
 * The parent Angular template controls ordinary projected content. For lazy creation, supply a
 * direct `ng-template` child. By default its view is destroyed when the selection changes. With
 * `keepMounted`, the view is created immediately and retains its state.
 */
@Component({
    selector: 'ui-tabs-content, [uiTabsContent]',
    imports: [NgTemplateOutlet],
    template: `
        @if (isSelected() || keepMounted()) {
            @if (lazyContent(); as content) {
                <ng-container [ngTemplateOutlet]="content" />
            } @else {
                <ng-content />
            }
        }
    `,
    styleUrl: './tabs-content.component.scss',
    providers: [{ provide: UI_TABS_PANEL, useExisting: forwardRef(() => UiTabsContentComponent) }],
    host: {
        'data-slot': 'tabs-content',
        role: 'tabpanel',
        '[attr.id]': 'id()',
        '[attr.aria-labelledby]': 'tabs.getTriggerId(value())',
        '[attr.tabindex]': 'isSelected() ? tabIndex() : -1',
        '[attr.hidden]': 'isSelected() ? null : ""',
        '[attr.inert]': 'isSelected() ? null : ""',
        '[attr.data-state]': 'isSelected() ? "active" : "inactive"',
        '[attr.data-hidden]': 'isSelected() ? null : ""',
        '[attr.data-orientation]': 'tabs.orientation()',
        '[attr.data-activation-direction]': 'tabs.activationDirection()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTabsContentComponent implements OnInit, UiTabsPanelContext {
    readonly tabs = inject(UiTabsComponent);
    private readonly initializedState = signal(false);
    readonly initialized = this.initializedState.asReadonly();
    readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly fallbackId = inject(UiIdGenerator).getId('ui-tabs-panel-');
    protected readonly lazyContent = contentChild<TemplateRef<unknown>>(TemplateRef, {
        descendants: false,
    });
    readonly value = input.required<Exclude<UiTabsValue, null>>();
    readonly id = input<string>(this.fallbackId);
    readonly keepMounted = input(false, { transform: booleanAttribute });
    readonly tabIndex = input<number>(0);
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Shows only the panel matching the actual selection.
     */
    protected readonly isSelected = computed<boolean>(() => {
        return this.tabs.isSelected(this.value());
    });

    /**
     * Keeps the reference panel's neutral styling with no extra padding or required animation.
     * Enable the optional iEX UI animation with `animated` on the root.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'block min-w-0 flex-1 text-sm outline-none',
            this.tabs.isAnimated() && 'ui-tabs-content-animated',
            this.className(),
        );
    });

    /**
     * Registers the panel for ARIA associations after its required `value` is available.
     */
    ngOnInit(): void {
        this.initializedState.set(true);
    }
}
