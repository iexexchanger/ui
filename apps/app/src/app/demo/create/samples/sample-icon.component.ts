import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import {
    Bell,
    Bookmark,
    Calendar,
    ChartNoAxesColumn,
    Clock,
    FileText,
    Folder,
    Heart,
    Mail,
    MessageSquare,
    Star,
    Users,
} from '@lucide/icons';
import { UiControlGlyphComponent } from '@ui/utils/control-glyph.component';
import type { CreateDesign } from '../create-design';

const lucideIcons = {
    folder: Folder,
    file: FileText,
    people: Users,
    star: Star,
    bookmark: Bookmark,
    calendar: Calendar,
    bell: Bell,
    message: MessageSquare,
    mail: Mail,
    clock: Clock,
    heart: Heart,
    chart: ChartNoAxesColumn,
};

export type SampleIcon = keyof typeof lucideIcons;

/**
 * Each pair of paths shares a 24 × 24 grid. The evenodd rule preserves cutouts in filled icons,
 * including in dark mode.
 */
const paths: Record<SampleIcon, string> = {
    folder: 'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z',
    file: 'M5 3h9l5 5v13H5ZM8 11h8v1H8Zm0 4h6v1H8Z',
    people: 'M9 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM2 20a7 7 0 0 1 14 0Zm14-16a3 3 0 1 1 0 6m1 3q5 0 5 7h-3',
    star: 'm12 2 3 6.4 7 1-5.1 5 1.3 7-6.2-3.3-6.2 3.3 1.3-7L2 9.4l7-1Z',
    bookmark: 'M5 4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17l-7-5-7 5Z',
    calendar: 'M3 5h18v16H3Zm5-3v5m8-5v5M5 10h14v1H5Z',
    bell: 'M4 17h16l-2-4V9A6 6 0 0 0 6 9v4Zm6 3q2 3 4 0',
    message: 'M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4Z',
    mail: 'M2 5h20v14H2Zm2 2 8 5 8-5v1l-8 5-8-5Z',
    clock: 'M12 2a10 10 0 1 1 0 20 10 10 0 1 1 0-20Zm-1 4v7l5 3 .5-1-4.5-3V6Z',
    heart: 'M12 21 4 13C-3 6 6 0 12 7 18 0 27 6 20 13Z',
    chart: 'M3 12h4v9H3Zm7-9h4v18h-4Zm7 5h4v13h-4Z',
};

/**
 * Changes the icon inside the existing button to preserve focus and the accessible name. Icons
 * are decorative. The control label describes each action.
 */
@Component({
    selector: 'iex-sample-icon',
    imports: [UiControlGlyphComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        'aria-hidden': 'true',
        '[attr.data-icon-library]': 'library()',
    },
    styles: `
        :host {
            display: inline-flex;
            flex: none;
        }
        svg {
            width: 1em;
            height: 1em;
        }
    `,
    template: `
        @if (library() === 'regular') {
            <svg [uiControlGlyph]="icons[name()]" />
        } @else {
            <svg
                viewBox="0 0 24 24"
                fill-rule="evenodd"
                stroke="currentColor"
                stroke-linejoin="round"
                stroke-linecap="round"
                focusable="false"
                [attr.stroke-width]="library() === 'solid' ? 1 : 1.7"
                [attr.fill]="library() === 'solid' ? 'currentColor' : 'none'"
            >
                <path [attr.d]="paths[name()]" />
            </svg>
        }
    `,
})
export class SampleIconComponent {
    readonly name = input.required<SampleIcon>();
    readonly library = input.required<CreateDesign['iconLibrary']>();
    protected readonly icons = lucideIcons;
    protected readonly paths = paths;
}
