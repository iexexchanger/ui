import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Groups cards in a scrollable region. The caller supplies its accessible name.
 */
@Component({
    selector: 'ui-attachment-group, div[uiAttachmentGroup]',
    template: '<ng-content />',
    host: { 'data-slot': 'attachment-group', '[class]': 'hostClass()', role: 'group' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAttachmentGroupComponent {
    /** Extends the default styling while preserving native semantics. */
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn(
            'flex min-w-0 gap-2 overflow-x-auto overscroll-x-contain snap-x *:shrink-0 *:snap-start',
            this.className(),
        ),
    );
}

/**
 * Reserves space for a decorative icon or projected image.
 */
@Component({
    selector: 'ui-attachment-media, [uiAttachmentMedia]',
    template: '<ng-content />',
    host: { 'data-slot': 'attachment-media', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAttachmentMediaComponent {
    /** Extends the default styling while preserving native semantics. */
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn(
            'flex size-[var(--ui-attachment-media-size,3rem)] shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-muted-foreground [&_svg]:size-5',
            this.className(),
        ),
    );
}

/**
 * Groups the file name and metadata and allows long content to wrap.
 */
@Component({
    selector: 'ui-attachment-content, [uiAttachmentContent]',
    template: '<ng-content />',
    host: { 'data-slot': 'attachment-content', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAttachmentContentComponent {
    /** Extends the default styling while preserving native semantics. */
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() => cn('min-w-0 flex-1', this.className()));
}

/**
 * Displays the file name and preserves its full accessible name when truncated.
 */
@Component({
    selector: 'ui-attachment-title, [uiAttachmentTitle]',
    template: '<ng-content />',
    host: { 'data-slot': 'attachment-title', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAttachmentTitleComponent {
    /** Extends the default styling while preserving native semantics. */
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn('block min-w-0 truncate text-sm font-medium', this.className()),
    );
}

/**
 * Shows metadata or an error message so color alone never conveys status.
 */
@Component({
    selector: 'ui-attachment-description, [uiAttachmentDescription]',
    template: '<ng-content />',
    host: { 'data-slot': 'attachment-description', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAttachmentDescriptionComponent {
    /** Extends the default styling while preserving native semantics. */
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn('block text-xs text-muted-foreground wrap-break-word', this.className()),
    );
}

/**
 * Places independent native buttons above the card's trigger area.
 */
@Component({
    selector: 'ui-attachment-actions, [uiAttachmentActions]',
    template: '<ng-content />',
    host: { 'data-slot': 'attachment-actions', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAttachmentActionsComponent {
    /** Extends the default styling while preserving native semantics. */
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn('relative z-10 ms-auto flex shrink-0 items-center gap-1', this.className()),
    );
}
