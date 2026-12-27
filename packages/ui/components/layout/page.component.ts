import { NgTemplateOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    contentChildren,
    input,
} from '@angular/core';
import { clusterStyles, layoutHost, layoutStyles, stackStyles } from './layout-base';
import type { UiLayoutGap } from './layout.types';
import { UiSlotDirective } from './slot.directive';
import type { UiSlotName } from './slot.directive';

/**
 * Composes named templates with projected page elements in reading order. Only direct slot
 * declarations participate so nested pages can reuse the same names independently.
 */
@Component({
    selector: 'ui-page',
    imports: [NgTemplateOutlet],
    host: layoutHost,
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <ng-content select="ui-page-header" />
        @if (slots().get('header'); as slot) {
            <ng-container
                [ngTemplateOutlet]="slot.template"
                [ngTemplateOutletContext]="slot.context()"
            />
        }
        @if (slots().get('actions'); as slot) {
            <ng-container
                [ngTemplateOutlet]="slot.template"
                [ngTemplateOutletContext]="slot.context()"
            />
        }
        <ng-content select="ui-filter-bar" />
        @if (slots().get('filters'); as slot) {
            <ng-container
                [ngTemplateOutlet]="slot.template"
                [ngTemplateOutletContext]="slot.context()"
            />
        }
        <div class="body" [hidden]="showPlaceholder()">
            @if (slots().get('content'); as slot) {
                <ng-container
                    [ngTemplateOutlet]="slot.template"
                    [ngTemplateOutletContext]="slot.context()"
                />
            }
            <ng-content />
        </div>
        @if (showPlaceholder()) {
            @if (slots().get('empty'); as slot) {
                <ng-container
                    [ngTemplateOutlet]="slot.template"
                    [ngTemplateOutletContext]="slot.context()"
                />
            }
        }
        @if (slots().get('details'); as slot) {
            <ng-container
                [ngTemplateOutlet]="slot.template"
                [ngTemplateOutletContext]="slot.context()"
            />
        }
        @if (slots().get('footer'); as slot) {
            <ng-container
                [ngTemplateOutlet]="slot.template"
                [ngTemplateOutletContext]="slot.context()"
            />
        }
        <ng-content select="ui-page-footer" />
    `,
    styles: [
        layoutStyles,
        stackStyles,
        `
            .body:not([hidden]) {
                display: grid;
                grid-template-columns: minmax(0, 1fr);
                gap: inherit;
            }
            .body:empty {
                display: none;
            }
        `,
    ],
})
export class UiPageComponent {
    /**
     * Spacing between page sections and named slots. Defaults to md.
     */
    readonly gap = input<UiLayoutGap>('md');

    /**
     * Shows the empty template in place of the body. Defaults to false. Without an empty
     * template the body stays visible. Hidden controls stay mounted and keep form values.
     */
    readonly empty = input(false, { transform: booleanAttribute });

    private readonly declarations = contentChildren(UiSlotDirective);
    protected readonly slots = computed(() => {
        const sections = new Map<UiSlotName, UiSlotDirective>();
        for (const section of this.declarations()) {
            const name = section.uiSlot();
            if (!sections.has(name)) {
                sections.set(name, section);
            }
        }
        return sections;
    });
    protected readonly showPlaceholder = computed(() => this.empty() && this.slots().has('empty'));
}

/**
 * Places the page title and description before projected actions. Actions wrap naturally
 * instead of clipping the heading or changing keyboard navigation order.
 */
@Component({
    selector: 'ui-page-header',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { ...layoutHost, '[attr.title]': 'null' },
    template: `
        @if (title() || description()) {
            <div>
                @if (title()) {
                    <h1>{{ title() }}</h1>
                }
                @if (description()) {
                    <p>{{ description() }}</p>
                }
            </div>
        }
        <ng-content />
    `,
    styles: [
        layoutStyles,
        clusterStyles,
        `
            div {
                flex: 1 1 16rem;
                min-inline-size: 0;
            }
            h1 {
                margin: 0;
                font-size: var(--ui-page-title-size, 1.5rem);
                font-weight: 500;
                line-height: 1.25;
            }
            p {
                margin: 0;
                color: var(--muted-foreground);
            }
        `,
    ],
})
export class UiPageHeaderComponent {
    /**
     * Spacing between the heading and projected actions. Defaults to md.
     */
    readonly gap = input<UiLayoutGap>('md');

    /**
     * Optional page heading. Omit it to project your own heading level.
     */
    readonly title = input('');
    /**
     * Optional supporting text below the heading. Empty by default.
     */
    readonly description = input('');
}

/**
 * Groups the main reading column without imposing a second main landmark in an app shell.
 */
@Component({
    selector: 'ui-page-content',
    host: layoutHost,
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: '<ng-content />',
    styles: [layoutStyles, stackStyles],
})
export class UiPageContentComponent {
    /**
     * Spacing between blocks in the main content area. Defaults to md.
     */
    readonly gap = input<UiLayoutGap>('md');
}

/**
 * Wraps closing information and actions below the body and detail sections.
 */
@Component({
    selector: 'ui-page-footer',
    host: layoutHost,
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: '<ng-content />',
    styles: [layoutStyles, clusterStyles],
})
export class UiPageFooterComponent {
    /**
     * Spacing between footer controls. Defaults to md.
     */
    readonly gap = input<UiLayoutGap>('md');
}

/**
 * Keeps related filters together in natural tab order without creating a nested form.
 */
@Component({
    selector: 'ui-filter-bar',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { ...layoutHost, role: 'group' },
    template: '<ng-content />',
    styles: [layoutStyles, clusterStyles],
})
export class UiFilterBarComponent {
    /**
     * Spacing between filters and wrapped rows. Defaults to md.
     */
    readonly gap = input<UiLayoutGap>('md');
}
