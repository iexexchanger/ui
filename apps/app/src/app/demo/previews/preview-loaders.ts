import { InjectionToken } from '@angular/core';
import type { PreviewLoaders } from './preview-loading';

/**
 * Load each family independently. Use only dynamic imports here to keep calendars, overlays,
 * and other primitives out of the shared documentation chunk.
 */
export const PREVIEW_LOADERS: PreviewLoaders = Object.freeze({
    button: () =>
        import('./button-preview.component').then((module) => module.ButtonPreviewComponent),
    badge: () => import('./badge-preview.component').then((module) => module.BadgePreviewComponent),
    'button-group': () =>
        import('./button-group-preview.component').then(
            (module) => module.ButtonGroupPreviewComponent,
        ),
    input: () => import('./input-preview.component').then((module) => module.InputPreviewComponent),
    layout: () =>
        import('./layout-preview.component').then((module) => module.LayoutPreviewComponent),
    'page-panel': () =>
        import('./page-panel-preview.component').then((module) => module.PagePanelPreviewComponent),
    'dynamic-form': () =>
        import('./dynamic-form-preview.component').then(
            (module) => module.DynamicFormPreviewComponent,
        ),
    'decimal-field': () =>
        import('./decimal-field-preview.component').then(
            (module) => module.DecimalFieldPreviewComponent,
        ),
    'number-field': () =>
        import('./number-field-preview.component').then(
            (module) => module.NumberFieldPreviewComponent,
        ),
    table: () => import('./table-preview.component').then((module) => module.TablePreviewComponent),
    'data-table': () =>
        import('./data-table-preview.component').then((module) => module.DataTablePreviewComponent),
    chart: () => import('./chart-preview.component').then((module) => module.ChartPreviewComponent),
    textarea: () =>
        import('./textarea-preview.component').then((module) => module.TextareaPreviewComponent),
    label: () => import('./label-preview.component').then((module) => module.LabelPreviewComponent),
    checkbox: () =>
        import('./checkbox-preview.component').then((module) => module.CheckboxPreviewComponent),
    switch: () =>
        import('./switch-preview.component').then((module) => module.SwitchPreviewComponent),
    avatar: () =>
        import('./avatar-preview.component').then((module) => module.AvatarPreviewComponent),
    progress: () =>
        import('./progress-preview.component').then((module) => module.ProgressPreviewComponent),
    spinner: () =>
        import('./spinner-preview.component').then((module) => module.SpinnerPreviewComponent),
    skeleton: () =>
        import('./skeleton-preview.component').then((module) => module.SkeletonPreviewComponent),
    separator: () =>
        import('./separator-preview.component').then((module) => module.SeparatorPreviewComponent),
    kbd: () => import('./kbd-preview.component').then((module) => module.KbdPreviewComponent),
    clipboard: () =>
        import('./clipboard-preview.component').then((module) => module.ClipboardPreviewComponent),
    alert: () => import('./alert-preview.component').then((module) => module.AlertPreviewComponent),
    calendar: () =>
        import('./calendar-preview.component').then((module) => module.CalendarPreviewComponent),
    'date-picker': () =>
        import('./date-picker-preview.component').then(
            (module) => module.DatePickerPreviewComponent,
        ),
    'password-input': () =>
        import('./password-input-preview.component').then(
            (module) => module.PasswordInputPreviewComponent,
        ),
    rating: () =>
        import('./rating-preview.component').then((module) => module.RatingPreviewComponent),
    'radio-group': () =>
        import('./radio-group-preview.component').then(
            (module) => module.RadioGroupPreviewComponent,
        ),
    select: () =>
        import('./select-preview.component').then((module) => module.SelectPreviewComponent),
    dialog: () =>
        import('./dialog-preview.component').then((module) => module.DialogPreviewComponent),
    popover: () =>
        import('./popover-preview.component').then((module) => module.PopoverPreviewComponent),
    tabs: () => import('./tabs-preview.component').then((module) => module.TabsPreviewComponent),
    accordion: () =>
        import('./accordion-preview.component').then((module) => module.AccordionPreviewComponent),
    collapsible: () =>
        import('./collapsible-preview.component').then(
            (module) => module.CollapsiblePreviewComponent,
        ),
    'context-menu': () =>
        import('./context-menu-preview.component').then(
            (module) => module.ContextMenuPreviewComponent,
        ),
    command: () =>
        import('./command-preview.component').then((module) => module.CommandPreviewComponent),
    empty: () => import('./empty-preview.component').then((module) => module.EmptyPreviewComponent),
    card: () => import('./card-preview.component').then((module) => module.CardPreviewComponent),
    attachment: () =>
        import('./attachment-preview.component').then(
            (module) => module.AttachmentPreviewComponent,
        ),
    'code-block': () =>
        import('./code-block-preview.component').then((module) => module.CodeBlockPreviewComponent),
    trace: () => import('./trace-preview.component').then((module) => module.TracePreviewComponent),
    sheet: () => import('./sheet-preview.component').then((module) => module.SheetPreviewComponent),
    sonner: () =>
        import('./sonner-preview.component').then((module) => module.SonnerPreviewComponent),
});

/** Lets component tests exercise successful and failed loads without network requests. */
export const COMPONENT_PREVIEW_LOADERS = new InjectionToken<PreviewLoaders>(
    'COMPONENT_PREVIEW_LOADERS',
    {
        providedIn: 'root',
        factory: () => PREVIEW_LOADERS,
    },
);
