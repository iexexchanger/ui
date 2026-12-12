import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Groups the step heading and compact metadata in one logical row.
 */
@Component({
    selector: 'ui-trace-line, [uiTraceLine]',
    template: '<ng-content />',
    host: { 'data-slot': 'trace-line', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTraceLineComponent {
    /** Extends the default styles while preserving content semantics. */
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn('flex min-w-0 flex-wrap items-center gap-2', this.className()),
    );
}

/**
 * Reserves space for a decorative icon. Separate text keeps the status accessible.
 */
@Component({
    selector: 'ui-trace-icon, [uiTraceIcon]',
    template: '<ng-content />',
    host: { 'data-slot': 'trace-icon', '[class]': 'hostClass()', 'aria-hidden': 'true' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTraceIconComponent {
    /** Extends the default styles while preserving content semantics. */
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn(
            'inline-flex size-4 shrink-0 items-center justify-center [&_svg]:size-full',
            this.className(),
        ),
    );
}

/**
 * Displays the step name while leaving interaction to the trigger.
 */
@Component({
    selector: 'ui-trace-title, [uiTraceTitle]',
    template: '<ng-content />',
    host: { 'data-slot': 'trace-title', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTraceTitleComponent {
    /** Extends the default styles while preserving content semantics. */
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn('min-w-0 font-medium text-foreground wrap-break-word', this.className()),
    );
}

/**
 * Describes the step result or the cause of an error in words.
 */
@Component({
    selector: 'ui-trace-description, [uiTraceDescription]',
    template: '<ng-content />',
    host: { 'data-slot': 'trace-description', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTraceDescriptionComponent {
    /** Extends the default styles while preserving content semantics. */
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn('block text-sm text-muted-foreground wrap-break-word', this.className()),
    );
}

/**
 * Displays secondary details such as a duration or timestamp.
 */
@Component({
    selector: 'ui-trace-meta, [uiTraceMeta]',
    template: '<ng-content />',
    host: { 'data-slot': 'trace-meta', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTraceMetaComponent {
    /** Extends the default styles while preserving content semantics. */
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn('ms-auto shrink-0 text-xs tabular-nums text-muted-foreground', this.className()),
    );
}

/**
 * Places separate native actions outside the disclosure button.
 */
@Component({
    selector: 'ui-trace-actions, [uiTraceActions]',
    template: '<ng-content />',
    host: { 'data-slot': 'trace-actions', '[class]': 'hostClass()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTraceActionsComponent {
    /** Extends the default styles while preserving content semantics. */
    readonly className = input('', { alias: 'class' });
    protected readonly hostClass = computed(() =>
        cn('ms-auto flex shrink-0 items-center gap-1', this.className()),
    );
}
