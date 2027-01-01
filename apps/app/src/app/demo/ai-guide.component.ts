import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
    UiTabsComponent,
    UiTabsContentComponent,
    UiTabsListComponent,
    UiTabsTriggerComponent,
    type UiTabsValue,
} from '@ui/components/tabs';
import { UI_CLI_RUNNER, UI_MANAGERS } from './cli-package';
import { CodeBlockComponent } from './code-block.component';
import type { AI_GUIDES } from './navigation';

// Resolve the scoped CLI already installed in the workspace. Avoid a network
// request or an unattended install when an editor opens the wrong folder.
const args = ['--offline', '--no', '@iexexchanger/ui-cli', 'mcp'];
const codex = [
    '[mcp_servers.iex-ui]',
    'command = "npx"',
    'args = ' + JSON.stringify(args, null, 2),
].join('\n');
const json = JSON.stringify(
    { mcpServers: { 'iex-ui': { type: 'stdio', command: 'npx', args } } },
    null,
    2,
);

/**
 * Shows setup instructions for the selected client and keeps the workspace launcher
 * consistent across steps. Keep inactive panels mounted so the Markdown export
 * includes every client and package manager.
 */
@Component({
    selector: 'iex-ai-guide',
    imports: [
        CodeBlockComponent,
        NgTemplateOutlet,
        RouterLink,
        UiTabsComponent,
        UiTabsListComponent,
        UiTabsTriggerComponent,
        UiTabsContentComponent,
    ],
    templateUrl: './ai-guide.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'block min-w-0' },
})
export class AiGuideComponent {
    /**
     * Selected guide from the documentation route. The parent owns the title,
     * breadcrumb, section navigation and previous and next links.
     */
    readonly guide = input.required<keyof typeof AI_GUIDES>();

    protected readonly managers = UI_MANAGERS;
    protected readonly runners = UI_CLI_RUNNER;
    protected readonly manager = signal<UiTabsValue>(UI_MANAGERS[0]);

    protected readonly clients = [
        { name: 'Codex', file: '.codex/config.toml', language: 'toml', code: codex },
        { name: 'Cursor', file: '.cursor/mcp.json', language: 'json', code: json },
        { name: 'Claude Code', file: '.mcp.json', language: 'json', code: json },
        { name: 'VS Code', file: '.mcp.json', language: 'json', code: json },
    ] as const;
    protected readonly inspect = [
        'pnpm exec iex-ui registry health @iex-ui',
        'pnpm exec iex-ui view @iex-ui/button --json',
        'pnpm exec iex-ui add button --dry-run',
    ].join('\n');
    protected readonly connect =
        "pnpm exec iex-ui registry connect 'https://ui.iexexchanger.com/r/{name}.json' --dry-run";
}
