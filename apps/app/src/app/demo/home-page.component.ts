import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
    ArrowRight,
    ArrowUpRight,
    Box,
    CircleDot,
    Eye,
    EyeOff,
    Lock,
    Mail,
    SquareCheck,
    Tag,
    TextCursorInput,
    Type,
} from '@lucide/icons';
import { UiProgressComponent } from '@ui/components/progress';
import { UiButtonComponent, type UiButtonSize, type UiButtonVariant } from '@ui/components/button';
import { UiCardComponent } from '@ui/components/card';
import { UiCheckboxComponent } from '@ui/components/checkbox';
import { UiClipboardComponent } from '@ui/components/clipboard';
import { UiCodeBlockComponent } from '@ui/components/code-block';
import {
    UiDialogCloseDirective,
    UiDialogComponent,
    UiDialogContentComponent,
    UiDialogDescriptionComponent,
    UiDialogTitleComponent,
    UiDialogTriggerDirective,
} from '@ui/components/dialog';
import {
    UiInputGroupAddonComponent,
    UiInputGroupButtonDirective,
    UiInputGroupComponent,
    UiInputGroupInputDirective,
} from '@ui/components/input-group';
import { UiLabelDirective } from '@ui/components/label';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
    type UiSelectValue,
} from '@ui/components/select';
import {
    UiTabsComponent,
    UiTabsContentComponent,
    UiTabsListComponent,
    UiTabsTriggerComponent,
    type UiTabsValue,
} from '@ui/components/tabs';
import { UiControlGlyphComponent } from '@ui/utils/control-glyph.component';
import { COMPONENT_COUNT } from '../component-count.generated';
import { HomeActivityComponent } from './home-activity.component';
import { HomeSamplerComponent } from './home-sampler.component';
import { HomeTeamComponent } from './home-team.component';
import { HomeCalendarComponent } from './home-calendar.component';
import { HomeControlsComponent } from './home-controls.component';
import { HomeExamplesComponent } from './home-examples.component';

/**
 * Assembles independent home page examples. Settings and Profile share only the notifications
 * preference. The sign-in form runs locally. Button settings update both the preview and the
 * corresponding Angular snippet.
 */
@Component({
    selector: 'iex-home-page',
    imports: [
        RouterLink,
        HomeControlsComponent,
        HomeExamplesComponent,
        HomeSamplerComponent,
        HomeActivityComponent,
        HomeTeamComponent,
        UiProgressComponent,
        UiButtonComponent,
        HomeCalendarComponent,
        UiCardComponent,
        UiControlGlyphComponent,
        UiCheckboxComponent,
        UiClipboardComponent,
        UiCodeBlockComponent,
        UiDialogCloseDirective,
        UiDialogComponent,
        UiDialogContentComponent,
        UiDialogDescriptionComponent,
        UiDialogTitleComponent,
        UiDialogTriggerDirective,
        UiInputGroupAddonComponent,
        UiInputGroupButtonDirective,
        UiInputGroupComponent,
        UiInputGroupInputDirective,
        UiLabelDirective,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
        UiTabsComponent,
        UiTabsContentComponent,
        UiTabsListComponent,
        UiTabsTriggerComponent,
    ],
    templateUrl: './home-page.component.html',
    styleUrl: './home-page.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePageComponent {
    protected readonly count = COMPONENT_COUNT;
    protected readonly shortcuts = [
        {
            title: 'Foundations',
            entries: [
                { title: 'Button', path: 'button', icon: Box },
                { title: 'Typography', path: 'typography', icon: Type },
                { title: 'Badge', path: 'badge', icon: Tag },
            ],
        },
        {
            title: 'Forms',
            entries: [
                { title: 'Input', path: 'input', icon: TextCursorInput },
                { title: 'Checkbox', path: 'checkbox', icon: SquareCheck },
                { title: 'Radio Group', path: 'radio-group', icon: CircleDot },
            ],
        },
    ] as const;
    protected readonly icons = {
        arrow: ArrowRight,
        open: ArrowUpRight,
        envelope: Mail,
        eye: Eye,
        hidden: EyeOff,
        lock: Lock,
    };
    protected readonly notifications = signal(true);
    protected readonly showPassword = signal(false);
    protected readonly loginStatus = signal('');
    protected readonly variants = [
        { label: 'Primary', value: 'default' },
        { label: 'Secondary', value: 'secondary' },
        { label: 'Outline', value: 'outline' },
        { label: 'Ghost', value: 'ghost' },
    ] as const;
    protected readonly sizes = [
        { label: 'Medium', value: 'default' },
        { label: 'Small', value: 'sm' },
        { label: 'Large', value: 'lg' },
    ] as const;
    protected readonly buttonVariant = signal<UiButtonVariant>('default');
    protected readonly buttonSize = signal<UiButtonSize>('default');
    protected readonly language = signal<UiTabsValue>('html');
    protected readonly sent = signal(false);
    protected readonly buttonText = computed(() => (this.sent() ? 'Done' : 'Button'));

    /**
     * Uses actual API values even when the menu displays friendly labels. Users can paste the
     * example into an Angular template.
     */
    protected readonly markup = computed(() =>
        [
            '<button',
            '  uiButton',
            '  variant="' + this.buttonVariant() + '"',
            '  size="' + this.buttonSize() + '"',
            '>',
            '  ' + this.buttonText(),
            '</button>',
        ].join('\n'),
    );
    protected readonly typescript = computed(() =>
        [
            "import { Component } from '@angular/core';",
            "import { UiButtonComponent } from '@ui/components/button';",
            '',
            '@Component({',
            '  imports: [UiButtonComponent],',
            '  template: `',
            this.markup().replace(/^/gm, '    '),
            '  `,',
            '})',
            'export class ButtonExample {}',
        ].join('\n'),
    );

    /**
     * Narrows the shared Select value to the options in the example menu.
     * @param value User selection. This example requires one value and disallows clearing it.
     */
    protected chooseVariant(value: UiSelectValue): void {
        const variant = this.variants.find((item) => item.value === value);
        if (variant) {
            this.buttonVariant.set(variant.value);
        }
    }

    /**
     * Keeps the button and snippet at the same size regardless of menu order.
     * @param value Size menu key. Unknown keys leave the previous selection intact.
     */
    protected chooseSize(value: UiSelectValue): void {
        const size = this.sizes.find((item) => item.value === value);
        if (size) {
            this.buttonSize.set(size.value);
        }
    }

    /**
     * Confirms successful native validation locally.
     * @param event Demo form submission after the browser checks its constraints.
     */
    protected submitLogin(event: SubmitEvent): void {
        // The browser checks required, type, and minlength before submit. Entered data stays in
        // this form.
        event.preventDefault();
        this.loginStatus.set('Success! This form is running in demo mode.');
    }
}
