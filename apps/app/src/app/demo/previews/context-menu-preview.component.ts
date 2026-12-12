import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { UiIconComponent } from '@ui/utils';
import { Italic, LetterB, RemoveFormatting, TextAlignCenter, Underline } from '@lucide/icons';
import { UiContextMenuComponent, UiContextMenuTriggerDirective } from '@ui/components/context-menu';
import {
    UiDropdownMenuCheckboxItemComponent,
    UiDropdownMenuGroupComponent,
    UiDropdownMenuItemComponent,
    UiDropdownMenuRadioGroupComponent,
    UiDropdownMenuRadioItemComponent,
    UiDropdownMenuSeparatorComponent,
    UiDropdownMenuShortcutComponent,
    UiDropdownMenuSubComponent,
    UiDropdownMenuSubContentComponent,
    UiDropdownMenuSubTriggerComponent,
} from '@ui/components/dropdown-menu';

/**
 * Applies formatting to the trigger area itself. Checkboxes operate independently, and
 * alignment comes from a submenu. A primary click supports devices without a secondary button.
 * The trigger directive handles long presses.
 */
@Component({
    selector: 'iex-context-menu-preview',
    imports: [
        UiIconComponent,
        UiContextMenuComponent,
        UiContextMenuTriggerDirective,
        UiDropdownMenuCheckboxItemComponent,
        UiDropdownMenuGroupComponent,
        UiDropdownMenuItemComponent,
        UiDropdownMenuRadioGroupComponent,
        UiDropdownMenuRadioItemComponent,
        UiDropdownMenuSeparatorComponent,
        UiDropdownMenuShortcutComponent,
        UiDropdownMenuSubComponent,
        UiDropdownMenuSubContentComponent,
        UiDropdownMenuSubTriggerComponent,
    ],
    host: { class: 'mx-auto block w-full max-w-xs' },
    templateUrl: './context-menu-preview.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContextMenuPreviewComponent {
    protected readonly icons = {
        bold: LetterB,
        italic: Italic,
        underline: Underline,
        alignment: TextAlignCenter,
        reset: RemoveFormatting,
    };
    protected readonly bold = signal(false);
    protected readonly italic = signal(false);
    protected readonly underline = signal(false);
    protected readonly alignment = signal<string | null>('center');
    protected readonly formatted = computed(
        () => this.bold() || this.italic() || this.underline() || this.alignment() !== 'center',
    );

    /**
     * Restores the original text appearance. The shortcut works only within the example and its
     * menu and respects browser shortcuts and IME composition.
     *
     * @param event Shift+R key event, omitted for a menu selection.
     * @param menu Menu that returns focus from an open submenu on a quick reset.
     */
    protected reset(event?: Event, menu?: UiContextMenuComponent): void {
        if (event instanceof KeyboardEvent && (event.isComposing || event.keyCode === 229)) return;
        if (!this.formatted()) return;
        event?.preventDefault();
        this.bold.set(false);
        this.italic.set(false);
        this.underline.set(false);
        this.alignment.set('center');
        menu?.closeMenu();
    }
}
