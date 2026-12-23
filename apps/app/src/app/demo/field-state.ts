/**
 * These fixtures describe the outcome of an application request. The host owns the message,
 * editable value and availability. Keep the input directive independent of request semantics.
 */
export interface FieldState {
    readonly id: string;
    readonly label: string;
    readonly message: string;
    readonly value: string;
    readonly disabled?: boolean;
    readonly readonly?: boolean;
    readonly invalid?: boolean;
}

export const FIELD_STATES: readonly FieldState[] = [
    { id: 'loading', label: 'Loading', message: 'Loading workspace…', value: '', disabled: true },
    {
        id: 'stale',
        label: 'Stale',
        message: 'Showing the last saved name. Refresh to see recent changes.',
        value: 'River Studio',
    },
    { id: 'empty', label: 'Empty', message: 'Enter a name to get started.', value: '' },
    {
        id: 'failed',
        label: 'Failed',
        message: 'This name is taken. Choose another name.',
        value: 'River Studio',
        invalid: true,
    },
    {
        id: 'readonly',
        label: 'Read only',
        message: 'Only the owner can rename this workspace.',
        value: 'River Studio',
        readonly: true,
    },
    {
        id: 'disabled',
        label: 'Disabled',
        message: 'Archived workspaces cannot be edited.',
        value: 'River Studio',
        disabled: true,
    },
    {
        id: 'long',
        label: 'Long content',
        message:
            'Check how the name fits in a narrow column. The entire value remains available for selection and copying.',
        value: 'River Studio · Research and development · International partnerships',
    },
];

/**
 * Generates the stand-alone HTML from a trusted, static fixture. Never use the editable field
 * or the code editor as a template source. The same HTML is embedded in the component export.
 * @param state Selected field from FIELD_STATES.
 */
export function fieldExample(state: FieldState): { template: string; typescript: string } {
    const attributes = [
        'uiInput',
        'aria-label="Workspace name"',
        'aria-describedby="workspace-hint"',
        'value="' + state.value + '"',
    ];
    if (state.disabled) attributes.push('disabled');
    if (state.readonly) attributes.push('readonly');
    if (state.invalid) attributes.push('aria-invalid="true"');

    const template = [
        '<div class="grid min-w-0 gap-2" data-state="' + state.id + '">',
        '    <label class="grid min-w-0 gap-1">',
        '        Workspace name',
        '        <input ' + attributes.join(' ') + ' />',
        '    </label>',
        '    <p id="workspace-hint" class="text-sm" role="status">' + state.message + '</p>',
        '</div>',
    ].join('\n');
    const typescript = [
        "import { ChangeDetectionStrategy, Component } from '@angular/core';",
        "import { UiInputDirective } from '@ui/components/input';",
        '',
        '/**',
        ' * Demonstrates the ' +
            state.label.toLowerCase() +
            ' state of an editable workspace name.',
        ' * Use a unique description ID when rendering multiple instances on one page.',
        ' */',
        '@Component({',
        "    selector: 'app-workspace-example',",
        '    imports: [UiInputDirective],',
        '    changeDetection: ChangeDetectionStrategy.OnPush,',
        '    template: `',
        ...template.split('\n').map((line) => '        ' + line),
        '    `,',
        '})',
        'export class WorkspaceExample {}',
    ].join('\n');
    return { template, typescript };
}
