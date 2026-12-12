import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    computed,
    inject,
    input,
} from '@angular/core';

import { cn } from '../../utils';
import type { UiItemSize, UiItemVariant } from './item.types';

/**
 * Root item. Use `<ui-item>` or apply `uiItem` directly to a native element.
 *
 * - `<a uiItem>`
 * - `<button uiItem>`
 * - `<div uiItem>`
 * - `<li uiItem>`
 *
 * These Angular selectors cover iEX UI's `asChild` use cases while preserving native element
 * behavior.
 */
@Component({
    selector: 'ui-item, a[uiItem], button[uiItem], div[uiItem], li[uiItem]',
    template: `<ng-content />`,
    styles: [`
        :host {
            display: grid;
        }
    `],
    host: {
        'data-slot': 'item',
        '[attr.data-variant]': 'variant()',
        '[attr.data-size]': 'size()',
        '[attr.type]': 'isNativeButton() ? type() : null',
        '[class]': 'hostClass()',
    },
    exportAs: 'uiItem',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiItemComponent {
    /**
     * The item's host element.
     */
    private readonly hostElement = inject(ElementRef<HTMLElement>).nativeElement;

    /**
     * Tag name of the host element.
     */
    private readonly hostTagName = this.hostElement.tagName.toLowerCase();

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Button type when the host is a native button.
     */
    readonly type = input<'button' | 'submit' | 'reset'>('button');

    /**
     * Visual style of the item.
     */
    readonly variant = input<UiItemVariant>('default');

    /**
     * Size of the item.
     */
    readonly size = input<UiItemSize>('default');

    /**
     * Resolved host classes.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'group/item relative w-full min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center transition-[color,background-color,border-color,box-shadow] outline-none',
            this.size() === 'default' && 'gap-x-4 gap-y-3 rounded-xl p-4',
            this.size() === 'sm' && 'gap-x-3 gap-y-2.5 rounded-lg p-3',
            this.size() === 'xs' && 'gap-x-2.5 gap-y-2 rounded-lg p-2.5',
            this.variant() === 'default' && 'bg-transparent',
            this.variant() === 'outline' && 'border bg-background',
            this.variant() === 'muted' && 'bg-muted/50',
            this.isInteractiveHost() && [
                'cursor-pointer',
                'hover:bg-accent/50',
                'focus-visible:ring-[3px] focus-visible:ring-ring/30',
            ],
            this.className(),
        );
    });

    /**
     * Reads the item's current size.
     *
     * @returns Size used by the item and its children.
     */
    public getSize(): UiItemSize {
        return this.size();
    }

    /**
     * Checks whether the host is a native button.
     *
     * @returns `true` for a `button` element.
     */
    protected isNativeButton(): boolean {
        return this.hostTagName === 'button';
    }

    /**
     * Checks whether the host is interactive.
     *
     * @returns `true` for a `button` or `a` element.
     */
    protected isInteractiveHost(): boolean {
        return this.hostTagName === 'button' || this.hostTagName === 'a';
    }
}
