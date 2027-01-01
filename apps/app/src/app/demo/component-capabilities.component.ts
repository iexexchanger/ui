import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { COMPONENT_CAPABILITIES } from '../component-capabilities.generated';
import type { InstallationSummary } from './installation-summary';
import { PageFragmentDirective } from './page-fragment.directive';

/**
 * Historical gzip deltas in bytes from the isolated consumer builds at revision 3fc7c3f.
 * A measurement represents a specific import scenario, never the entire installed family.
 */
const BASELINE = new Map<string, number>([
    ['button', 16680],
    ['input', 14177],
    ['clipboard', 22781],
    ['select', 83807],
    ['combobox', 71825],
    ['date-picker', 81021],
]);

/**
 * Takes maintainers directly to the relevant migration examples. Unlisted families retain
 * the general source-upgrade guide and the same public API review process.
 */
const MIGRATIONS: Readonly<Record<string, readonly string[]>> = {
    'selection-and-data': [
        'combobox',
        'checkbox',
        'chart',
        'calendar',
        'range-calendar',
        'carousel',
    ],
    'native-controls': [
        'toggle',
        'tabs',
        'message-scroller',
        'toggle-group',
        'switch',
        'radio-group',
        'pagination',
    ],
    'panels-and-timing': ['drawer', 'sheet', 'sidebar', 'popover', 'avatar', 'tooltip', 'sonner'],
    'appearance-and-fields': [
        'accordion',
        'alert',
        'alert-dialog',
        'skeleton',
        'input',
        'input-group',
        'password-input',
        'collapsible',
        'hover-card',
    ],
    'custom-components-and-installations': ['select', 'dropdown-menu'],
};

/**
 * Known integration constraints come from the installation and migration guides. Do not infer
 * undocumented limitations or guarantee that an unreviewed family has no constraints.
 */
const LIMITS = new Map<string, string>([
    ['button', 'Set type="submit" explicitly to submit the parent form.'],
    ['tooltip', 'A disabled trigger needs a focusable wrapper with an accessible name.'],
    ['input', 'Use a native label and a unique field ID for each instance.'],
    ['password-input', 'Floating labels need an explicit placeholder and application styles.'],
    ['combobox', 'Multiple selection requires a string array. A null reset clears the selection.'],
    ['sidebar', 'Setting collapsible to none also disables the mobile dialog.'],
    ['range-calendar', 'Install this family separately from Calendar.'],
]);

/**
 * Links the evidence on the current page to public source and release notes. The editor and SSR
 * site read the same generated projection and form declarations. A missing test result is left
 * unverified even when the source exposes a compatible interface.
 */
@Component({
    selector: 'iex-component-capabilities',
    imports: [PageFragmentDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <details
            class="mt-4 rounded-lg border p-3 text-sm [overflow-wrap:anywhere]"
            aria-label="Component capabilities"
        >
            <summary class="cursor-pointer font-medium">Component capabilities</summary>
            <dl class="mt-3 grid gap-3">
                <div>
                    <dt class="font-medium">Forms</dt>
                    <dd>
                        {{ interfaces() }}. Compatibility across binding modes is unverified for
                        this build.
                        <a class="underline" [href]="repository + 'docs/quality.md#forms'">
                            Form checks
                        </a>
                    </dd>
                </div>
                <div>
                    <dt class="font-medium">Content slots</dt>
                    <dd>{{ slots() }}. Check individual parts before projecting content.</dd>
                </div>
                <div>
                    <dt class="font-medium">Keyboard and SSR</dt>
                    <dd>
                        <a iexPageFragment="keyboard" class="underline">Keyboard guide</a>
                        ·
                        <a [href]="repository + 'tests/docs/site.spec.ts'" class="underline">
                            SSR reference checks
                        </a>
                        · Runtime behavior unverified for this build.
                    </dd>
                </div>
                <div>
                    <dt class="font-medium">Installation and bundle size</dt>
                    <dd>Packages · {{ packages() }}</dd>
                    <dd>
                        @if (baseline(); as bytes) {
                            {{ bytes }} additional initial JS bytes after gzip in the
                            <a [href]="baselineUrl" class="underline">
                                {{ name() }} benchmark at 3fc7c3f
                            </a>
                            .
                        } @else {
                            No initial JS gzip measurement for this family.
                        }
                        Rebuild to measure your application.
                    </dd>
                </div>
                <div>
                    <dt class="font-medium">Owner and lifecycle</dt>
                    <dd>
                        iEX UI maintainers · Stability tracked through the 2.x
                        <a
                            class="underline"
                            [href]="repository + 'tests/contracts/ui-public-api.json'"
                        >
                            public API snapshot
                        </a>
                        . No fixed deprecation window.
                    </dd>
                    <dd>Limitations · {{ limitation() }}</dd>
                    <dd>
                        <a
                            [href]="repository + 'docs/quality.md#component-lifecycle'"
                            class="underline"
                        >
                            Support notes
                        </a>
                        ·
                        <a [href]="migrationUrl()" class="underline">Migration guide</a>
                        ·
                        <a [href]="sourceRoot + name()" class="underline">Family source</a>
                    </dd>
                </div>
            </dl>
        </details>
    `,
})
export class ComponentCapabilitiesComponent {
    /**
     * Selects the documentation row and any recorded import measurement by registry name.
     */
    readonly name = input.required<string>();

    /**
     * Transitive package requirements from the generated installation plan.
     */
    readonly installation = input<InstallationSummary>();
    protected readonly repository = 'https://github.com/iexexchanger/ui/blob/2.x/';
    protected readonly sourceRoot =
        'https://github.com/iexexchanger/ui/tree/2.x/packages/ui/components/';
    protected readonly migrationUrl = computed(() => {
        const section = Object.entries(MIGRATIONS).find(([, names]) => names.includes(this.name()));
        return this.repository + 'docs/migration.md' + (section ? '#' + section[0] : '');
    });
    protected readonly limitation = computed(
        () =>
            LIMITS.get(this.name()) ??
            'No family-specific review recorded. Verify the installed source in your application.',
    );
    protected readonly baselineUrl =
        'https://github.com/iexexchanger/ui/blob/3fc7c3f/tools/verify-import-budgets.mjs';
    protected readonly baseline = computed(() => BASELINE.get(this.name()));
    private readonly row = computed(() => COMPONENT_CAPABILITIES[this.name()]);
    protected readonly packages = computed(() => {
        const summary = this.installation();
        if (!summary) return 'Unverified';
        return summary.packages.join(', ') || 'No packages declared';
    });
    protected readonly interfaces = computed(() => {
        const forms = this.row()?.forms;
        return forms?.length
            ? 'Declared interfaces · ' + forms.join(', ')
            : 'No direct form interface detected';
    });
    protected readonly slots = computed(() => {
        const selectors = this.row()?.slots ?? [];
        if (!selectors.length) return 'No literal projection slot detected';
        return selectors.map((selector) => (selector === '*' ? 'Default' : selector)).join(', ');
    });
}
