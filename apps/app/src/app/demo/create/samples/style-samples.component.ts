import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { UiBadgeComponent } from '@ui/components/badge';
import { UiButtonComponent } from '@ui/components/button';
import { UiCardComponent } from '@ui/components/card';
import { UiInputDirective } from '@ui/components/input';
import { UiRatingComponent } from '@ui/components/rating';
import { UiSwitchComponent } from '@ui/components/switch';
import { UiTextareaDirective } from '@ui/components/textarea';
import { DESIGNER_FONTS } from '../../designer/fonts';
import type { CreateDesign } from '../create-design';
import { SampleAnalyticsComponent } from './sample-analytics.component';
import { SampleIconComponent, type SampleIcon } from './sample-icon.component';
import { SampleSelectComponent } from './sample-select.component';

const fonts = new Map(DESIGNER_FONTS.map(({ id, name }) => [id, name]));
const variants = [
    { value: 'default', label: 'Primary' },
    { value: 'secondary', label: 'Secondary' },
    { value: 'outline', label: 'Outline' },
    { value: 'destructive', label: 'Destructive' },
] as const;

/**
 * Previews typography, colors, and form controls for the current theme. Local input survives
 * changes to the design. Selecting a button variant updates the adjacent badge for comparison.
 */
@Component({
    selector: 'iex-style-samples',
    imports: [
        SampleAnalyticsComponent,
        SampleIconComponent,
        SampleSelectComponent,
        UiBadgeComponent,
        UiButtonComponent,
        UiCardComponent,
        UiInputDirective,
        UiRatingComponent,
        UiSwitchComponent,
        UiTextareaDirective,
    ],
    templateUrl: './style-samples.component.html',
    styleUrls: ['./sample-board.css', './style-samples.component.css'],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StyleSamplesComponent {
    readonly design = input.required<CreateDesign>();

    protected readonly typePair = computed(() => {
        const body = fonts.get(this.design().font);
        const heading = fonts.get(this.design().fontHeading);
        return heading && heading !== body ? heading + ' & ' + body : body;
    });
    protected readonly visibilityOptions = ['Private', 'Team', 'Public'];
    protected readonly visibility = signal('Private');
    protected readonly project = signal('');
    protected readonly created = signal(false);
    protected readonly feedback = signal('');
    protected readonly rating = signal(4);
    protected readonly reviewing = signal(false);
    protected readonly variants = variants;
    protected readonly variant = signal<(typeof variants)[number]['value']>('default');
    protected readonly badgeText = signal('Featured');
    protected readonly showIcon = signal(true);
    protected readonly swatches = [
        {
            name: 'Surfaces',
            tokens: ['--background', '--muted', '--border', '--muted-foreground', '--foreground'],
        },
        {
            name: 'Actions',
            tokens: ['--primary', '--secondary', '--accent', '--destructive', '--ring'],
        },
        {
            name: 'Chart',
            tokens: ['--chart-1', '--chart-2', '--chart-3', '--chart-4', '--chart-5'],
        },
    ];
    protected readonly currentToken = signal('--primary');
    protected readonly libraryNames = {
        regular: 'Lucide',
        outline: 'Outline',
        solid: 'Solid',
    };
    protected readonly icons: readonly SampleIcon[] = [
        'folder',
        'file',
        'people',
        'star',
        'bookmark',
        'calendar',
        'bell',
        'message',
        'mail',
        'clock',
        'heart',
        'chart',
    ];
    protected readonly currentIcon = signal<SampleIcon>('folder');

    /**
     * Submitting shows a summary card with the selected visibility. A second click clears the
     * fields while keeping focus on the button and staying on the page.
     * @param event Form submission by click or Enter.
     */
    protected submitProject(event: SubmitEvent): void {
        event.preventDefault();
        event.submitter?.focus();
        if (this.created()) {
            this.project.set('');
            this.visibility.set('Private');
            this.created.set(false);
        } else if (this.project().trim()) {
            this.created.set(true);
        }
    }
}
