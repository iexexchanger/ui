import { InjectionToken } from '@angular/core';
import type { Type } from '@angular/core';

/**
 * Maps known component families to loaders for their detailed examples. Entries use dynamic
 * imports to keep UI primitives out of the manifest.
 */
export type ExampleLoaders = Readonly<Partial<Record<string, () => Promise<Type<unknown>>>>>;

/**
 * Loads each catalog card independently. Section pages reuse these components. Individual
 * component routes skip the section module and its unrelated forms, icons, and handlers.
 */
export const EXAMPLE_LOADERS: ExampleLoaders = Object.freeze({
    onboarding: () =>
        import('./onboarding-examples.component').then(
            (module) => module.OnboardingDetailedExamplesComponent,
        ),
    'search-bar': () =>
        import('./search-bar-examples.component').then(
            (module) => module.SearchBarDetailedExamplesComponent,
        ),
    connectivity: () =>
        import('./connectivity-examples.component').then(
            (module) => module.ConnectivityDetailedExamplesComponent,
        ),
    'media-gallery': () =>
        import('./media-gallery-examples.component').then(
            (module) => module.MediaGalleryDetailedExamplesComponent,
        ),
    'wheel-picker': () =>
        import('./wheel-picker-examples.component').then(
            (module) => module.WheelPickerDetailedExamplesComponent,
        ),
    'pull-to-refresh': () =>
        import('./pull-to-refresh-examples.component').then(
            (module) => module.PulltoRefreshDetailedExamplesComponent,
        ),
    'swipe-actions': () =>
        import('./swipe-actions-examples.component').then(
            (module) => module.SwipeActionsDetailedExamplesComponent,
        ),
    'master-detail': () =>
        import('./master-detail-examples.component').then(
            (module) => module.MasterDetailDetailedExamplesComponent,
        ),
    'app-shell': () =>
        import('./app-shell-examples.component').then(
            (module) => module.AppShellDetailedExamplesComponent,
        ),
    'context-menu': () =>
        import('./context-menu-examples.component').then(
            (module) => module.ContextMenuDetailedExamplesComponent,
        ),
    resizable: () =>
        import('./resizable-examples.component').then(
            (module) => module.ResizableDetailedExamplesComponent,
        ),
    'aspect-ratio': () =>
        import('./aspect-ratio-examples.component').then(
            (module) => module.AspectRatioDetailedExamplesComponent,
        ),
    chart: () =>
        import('./chart-examples.component').then(
            (module) => module.ChartDetailedExamplesComponent,
        ),
    'data-table': () =>
        import('./data-table-examples.component').then(
            (module) => module.DataTableDetailedExamplesComponent,
        ),
    tree: () =>
        import('./tree-examples.component').then((module) => module.TreeDetailedExamplesComponent),
    menubar: () =>
        import('./menubar-examples.component').then(
            (module) => module.MenubarDetailedExamplesComponent,
        ),
    sidebar: () =>
        import('./sidebar-examples.component').then(
            (module) => module.SidebarDetailedExamplesComponent,
        ),
    breadcrumb: () =>
        import('./breadcrumb-examples.component').then(
            (module) => module.BreadcrumbDetailedExamplesComponent,
        ),
    'image-cropper': () =>
        import('./image-cropper-examples.component').then(
            (module) => module.ImageCropperDetailedExamplesComponent,
        ),
    'token-input': () =>
        import('./token-input-examples.component').then(
            (module) => module.TokenInputDetailedExamplesComponent,
        ),
    'color-picker': () =>
        import('./color-picker-examples.component').then(
            (module) => module.ColorPickerDetailedExamplesComponent,
        ),
    'time-input': () =>
        import('./time-input-examples.component').then(
            (module) => module.TimeInputDetailedExamplesComponent,
        ),
    slider: () =>
        import('./slider-examples.component').then(
            (module) => module.SliderDetailedExamplesComponent,
        ),
    'native-select': () =>
        import('./native-select-examples.component').then(
            (module) => module.NativeSelectDetailedExamplesComponent,
        ),
    'responsive-overlay': () =>
        import('./responsive-overlay-examples.component').then(
            (module) => module.ResponsiveOverlayDetailedExamplesComponent,
        ),
    'file-picker': () =>
        import('./file-picker-examples.component').then(
            (module) => module.FilePickerDetailedExamplesComponent,
        ),
    layout: () =>
        import('./layout-examples.component').then(
            (module) => module.LayoutDetailedExamplesComponent,
        ),
    'page-panel': () =>
        import('./page-panel-examples.component').then(
            (module) => module.PagePanelDetailedExamplesComponent,
        ),
    'dynamic-form': () =>
        import('./dynamic-form-examples.component').then(
            (module) => module.DynamicFormDetailedExamplesComponent,
        ),
    'decimal-field': () =>
        import('./decimal-field-examples.component').then(
            (module) => module.DecimalFieldDetailedExamplesComponent,
        ),
    'number-field': () =>
        import('./number-field-examples.component').then(
            (module) => module.NumberFieldDetailedExamplesComponent,
        ),
    table: () =>
        import('./table-examples.component').then(
            (module) => module.TableDetailedExamplesComponent,
        ),
    attachment: () =>
        import('./attachment-examples.component').then(
            (module) => module.AttachmentDetailedExamplesComponent,
        ),
    'code-block': () =>
        import('./code-block-examples.component').then(
            (module) => module.CodeBlockDetailedExamplesComponent,
        ),
    trace: () =>
        import('./trace-examples.component').then(
            (module) => module.TraceDetailedExamplesComponent,
        ),
    sheet: () =>
        import('./sheet-examples.component').then(
            (module) => module.SheetDetailedExamplesComponent,
        ),
    sonner: () =>
        import('./sonner-examples.component').then(
            (module) => module.SonnerDetailedExamplesComponent,
        ),
    typography: () =>
        import('./typography-examples.component').then(
            (module) => module.TypographyDetailedExamplesComponent,
        ),
    button: () =>
        import('./button-examples.component').then(
            (module) => module.ButtonDetailedExamplesComponent,
        ),
    'button-group': () =>
        import('./button-group-examples.component').then(
            (module) => module.ButtonGroupDetailedExamplesComponent,
        ),
    badge: () =>
        import('./badge-examples.component').then(
            (module) => module.BadgeDetailedExamplesComponent,
        ),
    alert: () =>
        import('./alert-examples.component').then(
            (module) => module.AlertDetailedExamplesComponent,
        ),
    avatar: () =>
        import('./avatar-examples.component').then(
            (module) => module.AvatarDetailedExamplesComponent,
        ),
    card: () =>
        import('./card-examples.component').then((module) => module.CardDetailedExamplesComponent),
    clipboard: () =>
        import('./clipboard-examples.component').then(
            (module) => module.ClipboardDetailedExamplesComponent,
        ),
    kbd: () =>
        import('./kbd-examples.component').then((module) => module.KbdDetailedExamplesComponent),
    progress: () =>
        import('./progress-examples.component').then(
            (module) => module.ProgressDetailedExamplesComponent,
        ),
    separator: () =>
        import('./separator-examples.component').then(
            (module) => module.SeparatorDetailedExamplesComponent,
        ),
    skeleton: () =>
        import('./skeleton-examples.component').then(
            (module) => module.SkeletonDetailedExamplesComponent,
        ),
    spinner: () =>
        import('./spinner-examples.component').then(
            (module) => module.SpinnerDetailedExamplesComponent,
        ),
    tooltip: () =>
        import('./tooltip-examples.component').then(
            (module) => module.TooltipDetailedExamplesComponent,
        ),
    label: () =>
        import('./label-examples.component').then(
            (module) => module.LabelDetailedExamplesComponent,
        ),
    input: () =>
        import('./input-examples.component').then(
            (module) => module.InputDetailedExamplesComponent,
        ),
    'input-group': () =>
        import('./input-group-examples.component').then(
            (module) => module.InputGroupDetailedExamplesComponent,
        ),
    textarea: () =>
        import('./textarea-examples.component').then(
            (module) => module.TextareaDetailedExamplesComponent,
        ),
    'password-input': () =>
        import('./password-input-examples.component').then(
            (module) => module.PasswordInputDetailedExamplesComponent,
        ),
    checkbox: () =>
        import('./checkbox-examples.component').then(
            (module) => module.CheckboxDetailedExamplesComponent,
        ),
    switch: () =>
        import('./switch-examples.component').then(
            (module) => module.SwitchDetailedExamplesComponent,
        ),
    'radio-group': () =>
        import('./radio-group-examples.component').then(
            (module) => module.RadioGroupDetailedExamplesComponent,
        ),
    select: () =>
        import('./select-examples.component').then(
            (module) => module.SelectDetailedExamplesComponent,
        ),
    combobox: () =>
        import('./combobox-examples.component').then(
            (module) => module.ComboboxDetailedExamplesComponent,
        ),
    'cascade-select': () =>
        import('./cascade-select-examples.component').then(
            (module) => module.CascadeSelectDetailedExamplesComponent,
        ),
    'segmented-control': () =>
        import('./segmented-control-examples.component').then(
            (module) => module.SegmentedControlDetailedExamplesComponent,
        ),
    toggle: () =>
        import('./toggle-examples.component').then(
            (module) => module.ToggleDetailedExamplesComponent,
        ),
    'toggle-group': () =>
        import('./toggle-group-examples.component').then(
            (module) => module.ToggleGroupDetailedExamplesComponent,
        ),
    rating: () =>
        import('./rating-examples.component').then(
            (module) => module.RatingDetailedExamplesComponent,
        ),
    'input-otp': () =>
        import('./input-otp-examples.component').then(
            (module) => module.InputOtpDetailedExamplesComponent,
        ),
    calendar: () =>
        import('./calendar-examples.component').then(
            (module) => module.CalendarDetailedExamplesComponent,
        ),
    'range-calendar': () =>
        import('./range-calendar-examples.component').then(
            (module) => module.RangeCalendarDetailedExamplesComponent,
        ),
    'date-picker': () =>
        import('./date-picker-examples.component').then(
            (module) => module.DatePickerDetailedExamplesComponent,
        ),
    questionnaire: () =>
        import('./questionnaire-examples.component').then(
            (module) => module.QuestionnaireDetailedExamplesComponent,
        ),
    field: () =>
        import('./field-examples.component').then(
            (module) => module.FieldDetailedExamplesComponent,
        ),
    form: () =>
        import('./form-examples.component').then((module) => module.FormDetailedExamplesComponent),
    dialog: () =>
        import('./dialog-examples.component').then(
            (module) => module.DialogDetailedExamplesComponent,
        ),
    'alert-dialog': () =>
        import('./alert-dialog-examples.component').then(
            (module) => module.AlertDialogDetailedExamplesComponent,
        ),
    drawer: () =>
        import('./drawer-examples.component').then(
            (module) => module.DrawerDetailedExamplesComponent,
        ),
    'dropdown-menu': () =>
        import('./dropdown-menu-examples.component').then(
            (module) => module.DropdownMenuDetailedExamplesComponent,
        ),
    popover: () =>
        import('./popover-examples.component').then(
            (module) => module.PopoverDetailedExamplesComponent,
        ),
    'hover-card': () =>
        import('./hover-card-examples.component').then(
            (module) => module.HoverCardDetailedExamplesComponent,
        ),
    toast: () =>
        import('./toast-examples.component').then(
            (module) => module.ToastDetailedExamplesComponent,
        ),
    bubble: () =>
        import('./bubble-examples.component').then(
            (module) => module.BubbleDetailedExamplesComponent,
        ),
    message: () =>
        import('./message-examples.component').then(
            (module) => module.MessageDetailedExamplesComponent,
        ),
    'message-scroller': () =>
        import('./message-scroller-examples.component').then(
            (module) => module.MessageScrollerDetailedExamplesComponent,
        ),
    command: () =>
        import('./command-examples.component').then(
            (module) => module.CommandDetailedExamplesComponent,
        ),
    accordion: () =>
        import('./accordion-examples.component').then(
            (module) => module.AccordionDetailedExamplesComponent,
        ),
    collapsible: () =>
        import('./collapsible-examples.component').then(
            (module) => module.CollapsibleDetailedExamplesComponent,
        ),
    marker: () =>
        import('./marker-examples.component').then(
            (module) => module.MarkerDetailedExamplesComponent,
        ),
    tabs: () =>
        import('./tabs-examples.component').then((module) => module.TabsDetailedExamplesComponent),
    carousel: () =>
        import('./carousel-examples.component').then(
            (module) => module.CarouselDetailedExamplesComponent,
        ),
    'scroll-area': () =>
        import('./scroll-area-examples.component').then(
            (module) => module.ScrollAreaDetailedExamplesComponent,
        ),
    'horizontal-scroll': () =>
        import('./horizontal-scroll-examples.component').then(
            (module) => module.HorizontalScrollDetailedExamplesComponent,
        ),
    'load-more': () =>
        import('./load-more-examples.component').then(
            (module) => module.LoadMoreDetailedExamplesComponent,
        ),
    item: () =>
        import('./item-examples.component').then((module) => module.ItemDetailedExamplesComponent),
    empty: () =>
        import('./empty-examples.component').then(
            (module) => module.EmptyDetailedExamplesComponent,
        ),
    'navigation-menu': () =>
        import('./navigation-menu-examples.component').then(
            (module) => module.NavigationMenuDetailedExamplesComponent,
        ),
    pagination: () =>
        import('./pagination-examples.component').then(
            (module) => module.PaginationDetailedExamplesComponent,
        ),
    stepper: () =>
        import('./stepper-examples.component').then(
            (module) => module.StepperDetailedExamplesComponent,
        ),
    toolbar: () =>
        import('./toolbar-examples.component').then(
            (module) => module.ToolbarDetailedExamplesComponent,
        ),
});

/**
 * Allows tests to exercise family selection, navigation, and retries without fetching chunks.
 */
export const COMPONENT_EXAMPLE_LOADERS = new InjectionToken<ExampleLoaders>(
    'COMPONENT_EXAMPLE_LOADERS',
    { providedIn: 'root', factory: () => EXAMPLE_LOADERS },
);
