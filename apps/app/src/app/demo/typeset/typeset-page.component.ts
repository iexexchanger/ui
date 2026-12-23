import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    signal,
    type OnDestroy,
} from '@angular/core';
import { UiIconComponent } from '@ui/utils';
import {
    ChevronDown,
    ChevronUp,
    Code,
    ExternalLink,
    Link,
    Moon,
    Redo2,
    RotateCcw,
    SlidersHorizontal,
    SunMedium,
    Undo2,
    X,
} from '@lucide/icons';
import { UiButtonComponent } from '@ui/components/button';
import { UiClipboardComponent } from '@ui/components/clipboard';
import {
    UiSheetCloseDirective,
    UiSheetComponent,
    UiSheetContentComponent,
    UiSheetDescriptionComponent,
    UiSheetHeaderComponent,
    UiSheetTitleComponent,
    UiSheetTriggerDirective,
} from '@ui/components/sheet';
import { ThemeService } from '@ui/core/theme';
import { DesignSession } from '../designer/design-session';
import { createDesignerState } from '../designer';
import { TypesetCodeComponent } from './typeset-code.component';
import { TypesetControlsComponent } from './typeset-controls.component';
import { TypesetDocumentComponent } from './typeset-document.component';
import {
    FIELDS,
    SAMPLES,
    SHUFFLE_LIMITS,
    TYPESET_CHOICES,
    TYPESET_DEFAULTS,
    type TypesetSettings,
} from './typeset-settings';

/**
 * Shares one typography panel across eight documents. All samples fit in the strip without
 * scrolling. Font changes preserve content and focus. Choosing a different sample starts at the
 * top. Exports and new tabs use only confirmed settings.
 */
@Component({
    selector: 'iex-typeset-page',
    imports: [
        UiIconComponent,
        UiButtonComponent,
        UiClipboardComponent,
        UiSheetCloseDirective,
        UiSheetComponent,
        UiSheetContentComponent,
        UiSheetDescriptionComponent,
        UiSheetHeaderComponent,
        UiSheetTitleComponent,
        UiSheetTriggerDirective,
        TypesetCodeComponent,
        TypesetControlsComponent,
        TypesetDocumentComponent,
    ],
    templateUrl: './typeset-page.component.html',
    styleUrl: './typeset-page.component.css',
    host: { '(document:keydown)': 'onShortcut($event)' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TypesetPageComponent implements OnDestroy {
    private readonly session = inject(DesignSession);
    protected readonly theme = inject(ThemeService);
    protected readonly editor = createDesignerState<TypesetSettings>(
        TYPESET_DEFAULTS,
        TYPESET_CHOICES,
        Math.random,
        this.session.current ? (this.session.current.editor.typeset ?? {}) : undefined,
    );
    private readonly initialSettings = this.editor.committed();
    protected readonly samples = SAMPLES;
    protected readonly expanded = signal(false);
    protected readonly codeOpen = signal(false);
    protected readonly icons = {
        undo: Undo2,
        redo: Redo2,
        reset: RotateCcw,
        dark: Moon,
        light: SunMedium,
        link: Link,
        code: Code,
        close: X,
        external: ExternalLink,
        settings: SlidersHorizontal,
        down: ChevronDown,
        up: ChevronUp,
    };
    protected readonly standalone = computed(
        () => new URL(this.editor.shareUrl()).searchParams.get('preview') === '1',
    );
    protected readonly alternateLink = computed(() => {
        const link = new URL(this.editor.shareUrl());
        if (this.standalone()) {
            link.searchParams.delete('preview');
        } else {
            link.searchParams.set('preview', '1');
        }
        return link.href;
    });

    /**
     * Hands confirmed typography changes to the next editor. Hover previews and simply
     * visiting Typeset must not change another editor's custom font stacks.
     */
    ngOnDestroy(): void {
        const settings = this.editor.committed();
        if (settings !== this.initialSettings || this.editor.hasInitialRecipe) {
            const baseline = this.editor.inheritsProfile() ? this.initialSettings : undefined;
            this.session.commitTypography(settings, baseline);
        }
    }

    /**
     * Shuffles unlocked typography settings, choosing proportional typefaces for prose and
     * monospace fonts for code.
     */
    protected shuffle(): void {
        this.editor.randomize(
            FIELDS.map((field) => field.key),
            SHUFFLE_LIMITS,
        );
    }

    /**
     * Routes shortcuts to the editor outside input fields and portals. Leaves reload and other
     * browser commands alone.
     * @param event Key event from the current document.
     */
    protected onShortcut(event: KeyboardEvent): void {
        if (
            event.defaultPrevented ||
            event.altKey ||
            event.isComposing ||
            this.codeOpen() ||
            this.standalone()
        )
            return;
        const target = event.target;
        if (
            target instanceof HTMLElement &&
            (target.isContentEditable ||
                target.closest(
                    'input, textarea, select, [role="listbox"], [role="menu"], [role="dialog"]',
                ))
        )
            return;
        const key = event.key.toLowerCase();
        if (event.metaKey || event.ctrlKey) {
            if (key === 'z' && !event.shiftKey) {
                this.editor.undo();
            } else if ((key === 'z' && event.shiftKey) || (key === 'y' && event.ctrlKey)) {
                this.editor.redo();
            } else {
                return;
            }
        } else if (key === 'r') {
            if (event.shiftKey) this.editor.reset();
            else this.shuffle();
        } else if (key === 'd') {
            this.theme.toggleBetweenLightAndDark();
        } else {
            return;
        }
        event.preventDefault();
    }
}
