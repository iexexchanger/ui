import { uiLabel } from '../../utils/locale';
import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';
import { UiToasterComponent } from '../toast';
import type { UiToastOffset, UiToastPosition } from '../toast';
import { UI_SONNER_DEFAULTS } from './sonner.defaults';

/**
 * Angular host for Sonner backed by the shared Toast engine. Configures the notification
 * destination and its visual stack. Toast owns the queue and timers.
 */
@Component({
    selector: 'ui-sonner',
    imports: [UiToasterComponent],
    template: `
        <ui-toaster
            [toasterId]="id()"
            [position]="position()"
            [duration]="duration()"
            [gap]="gap()"
            [visibleToasts]="visibleToasts()"
            [expand]="expand()"
            [closeButton]="closeButton()"
            [richColors]="richColors()"
            [offset]="offset()"
            [mobileOffset]="mobileOffset()"
            [hotkey]="hotkey()"
            [progressBar]="progressBar()"
            [collapsedOffset]="collapsedOffset()"
            [zIndex]="zIndex()"
            [showClearAllButton]="showClearAllButton()"
            [ariaLabel]="localizedAriaLabel()"
            [closeLabel]="localizedCloseLabel()"
            [clearAllLabel]="localizedClearAllLabel()"
            [fullTextLabel]="localizedFullTextLabel()"
            [class.dark]="theme() === 'dark'"
            [class.light]="theme() === 'light'"
            [attr.dir]="dir() === 'auto' ? null : dir()"
        />
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { 'data-slot': 'sonner' },
})
export class UiSonnerComponent {
    /** Unique destination ID. Each ID corresponds to a single mounted host. */
    readonly id = input<string>(UI_SONNER_DEFAULTS.id);
    /** Position of new messages for this destination. */
    readonly position = input<UiToastPosition>('bottom-right');
    /** Display time in milliseconds. Set `Infinity` to keep a message visible until dismissed. */
    readonly duration = input<number>(UI_SONNER_DEFAULTS.duration);
    /** Gap between cards in the expanded stack, in pixels. */
    readonly gap = input<number>(UI_SONNER_DEFAULTS.gap);
    /** Maximum number of visible cards. Available height may reduce this limit. */
    readonly visibleToasts = input(3);
    /** Keeps the stack expanded. Timers continue running until the user interacts with it. */
    readonly expand = input(false, { transform: booleanAttribute });
    /** The close button also respects each entry's `dismissible` setting. */
    readonly closeButton = input(UI_SONNER_DEFAULTS.closeButton, { transform: booleanAttribute });
    /** Semantic colors for success, error, info, and warning messages. */
    readonly richColors = input(false, { transform: booleanAttribute });
    /** Desktop offsets. Numeric values are in pixels. */
    readonly offset = input<UiToastOffset>(UI_SONNER_DEFAULTS.offset);
    /** Separate offsets for viewports up to 639 pixels wide. */
    readonly mobileOffset = input<UiToastOffset | null>(UI_SONNER_DEFAULTS.mobileOffset);
    /** Keyboard shortcut, defaulting to Alt+T. Pass an empty array to disable it. */
    readonly hotkey = input<readonly string[]>(UI_SONNER_DEFAULTS.hotkey);
    /** Connects the shared clock only to entries in this channel. */
    readonly progressBar = input(false, { transform: booleanAttribute });
    /** Visible strip of each card behind the top card in the collapsed stack, in pixels. */
    readonly collapsedOffset = input(12);
    /** Fallback CSS portal stacking level for browsers without the native Popover API. */
    readonly zIndex = input(9999);
    /** Lets the user dismiss the entire expanded stack in one action. */
    readonly showClearAllButton = input(false, { transform: booleanAttribute });
    /** `system` inherits the application theme. An explicit value scopes the theme to this host. */
    readonly theme = input<'system' | 'light' | 'dark'>('system');
    /** `auto` inherits direction from the original DOM, including dynamic RTL changes. */
    readonly dir = input<'auto' | 'ltr' | 'rtl'>('auto');
    /** Localizable accessible name for the notification region. */
    readonly ariaLabel = input($localize`:@@components.sonner.label:Уведомления`);
    protected readonly localizedAriaLabel = uiLabel(this.ariaLabel, 'components.sonner.label', 'Notifications');
    /** Accessible name for a card's close button. */
    readonly closeLabel = input($localize`:@@components.sonner.close:Закрыть уведомление`);
    protected readonly localizedCloseLabel = uiLabel(this.closeLabel, 'components.sonner.close', 'Dismiss notification');
    /** Label for the button that dismisses the expanded stack. */
    readonly clearAllLabel = input($localize`:@@components.sonner.clear:Очистить уведомления`);
    protected readonly localizedClearAllLabel = uiLabel(this.clearAllLabel, 'components.sonner.clear', 'Clear notifications');
    /** Name of the scrollable region in a notification that exceeds the available height. */
    readonly fullTextLabel = input(
        $localize`:@@components.sonner.fullText:Полный текст уведомления`,
    );
    protected readonly localizedFullTextLabel = uiLabel(this.fullTextLabel, 'components.sonner.fullText', 'Full notification text');
}
