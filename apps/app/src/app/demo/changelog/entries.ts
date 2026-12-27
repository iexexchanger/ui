/**
 * A user-visible change. Entries within each status run from newest to oldest. The date records
 * when the source became available in the repository, independently of npm releases. Stable IDs
 * preserve links across title changes.
 */
export interface ChangelogEntry {
    readonly id: string;
    readonly date: string;
    readonly status: 'unreleased' | 'published';
    readonly category: 'feature' | 'improvement' | 'fix' | 'breaking';
    readonly title: string;
    readonly description: string;
    readonly details: readonly string[];
    readonly components: readonly string[];
    readonly links: readonly { readonly title: string; readonly path: string }[];
    readonly migration?: string;
}

export const CHANGELOG: readonly ChangelogEntry[] = [
    {
        id: 'reduced-motion-menu-position',
        date: '2026-12-27',
        status: 'unreleased',
        category: 'fix',
        title: 'Keep nested menus aligned with reduced motion',
        description:
            'The showcase now applies positioning changes immediately when you request reduced motion.',
        details: [
            'Open Export, Tables and Additional options in the three-level example. Scroll the page and check that each submenu stays aligned with its trigger.',
        ],
        components: ['dropdown-menu'],
        links: [{ title: 'Dropdown Menu examples', path: '/components/dropdown-menu#examples' }],
    },
    {
        id: 'deferred-control-glyph-size',
        date: '2026-12-27',
        status: 'unreleased',
        category: 'fix',
        title: 'Keep controls in place while icons load',
        description:
            'Deferred icons reserve space before their first render so nearby controls stay under the pointer.',
        details: [
            'At a narrow width, scroll directly to the button playground and switch to TypeScript while the example cards load.',
            'Explicit icon dimensions and the size of the finished control stay unchanged.',
        ],
        components: ['button', 'input-group'],
        links: [
            { title: 'Button playground', path: '/#playground' },
            { title: 'Input Group', path: '/components/input-group' },
        ],
    },
    {
        id: 'portable-project-installation',
        date: '2026-12-27',
        status: 'unreleased',
        category: 'feature',
        title: 'Install a versioned catalog and keep your own changes',
        description:
            'Run the CLI from a local package, choose a theme during setup and preview upgrades before changing your application.',
        details: [
            'Try init --preset graphite --dry-run. Add components with --save-base to review a later three-way merge.',
            'Fetch individual families and their dependencies from a named source. Repeating a fetch reuses verified files.',
            'Use registry connect to preview components.json and workspace aliases before sharing a static catalog. Use info --json or the local MCP tools to check the active project.',
        ],
        components: ['button', 'dialog', 'select'],
        links: [
            { title: 'Install from an archive', path: '/docs/installation#archive' },
            { title: 'Review updates', path: '/docs/cli#review-updates' },
            { title: 'Assistant tools', path: '/docs/cli#assistant' },
        ],
    },
    {
        id: 'reusable-recipes-and-blocks',
        date: '2026-12-27',
        status: 'unreleased',
        category: 'feature',
        title: 'Reuse a Create recipe and start with a working screen',
        description:
            'Save your design profile and component choices in a recipe. Nine new blocks cover tasks including record review, amount entry and account settings.',
        details: [
            'Download a recipe from Create and preview it with the matching CLI. The preview checks the catalog and block versions.',
            'Try blocks add records-workspace --dry-run to inspect the files for a filterable table and details drawer.',
        ],
        components: ['data-table', 'decimal-field', 'dialog', 'drawer'],
        links: [
            { title: 'Create', path: '/create' },
            { title: 'Recipes and blocks', path: '/docs/cli#project-recipes' },
        ],
    },
    {
        id: 'option-navigation-filtered-lists',
        date: '2026-12-27',
        status: 'unreleased',
        category: 'fix',
        title: 'Keep keyboard navigation responsive as options change',
        description:
            'Virtual Select reuses the list index when moving between options. A focused listbox can restore filtered options without reading them before Angular binds their values.',
        details: [
            'Open a long list and move back from the last option. Disabled options are skipped and the selected value stays unchanged until you commit.',
            'Filter a listbox, bring back the selected row and check that keyboard focus stays on the list.',
        ],
        components: ['combobox', 'select'],
        links: [
            { title: 'Select', path: '/components/select' },
            { title: 'Combobox', path: '/components/combobox' },
        ],
    },
    {
        id: 'cli-import-prefix',
        date: '2026-12-27',
        status: 'unreleased',
        category: 'feature',
        title: 'Choose a TypeScript import prefix for your application',
        description:
            'Set importPrefix in iex-ui.config.json to use your own namespace. Existing projects keep @ui by default.',
        details: [
            'Set importPrefix to @iexui and run init with --dry-run to preview the TypeScript paths. Install @iex-ui/button and import it from @iexui/components/button.',
            'Use codemod with --from-prefix @ui to preview changes to selected files before applying them.',
        ],
        components: ['button'],
        links: [
            { title: 'Choose an import prefix', path: '/docs/installation#import-prefix' },
            { title: 'CLI and Registry', path: '/docs/cli#registry' },
        ],
    },
    {
        id: 'server-rendered-documentation',
        date: '2026-12-12',
        status: 'unreleased',
        category: 'improvement',
        title: 'Read component guides before JavaScript loads',
        description:
            'Open a component link to read its installation steps and API straight away. The live examples become interactive as the page loads.',
        details: [
            'Each component page has its own title, description and permanent link.',
            'Component pages use permanent links under /components/. Missing pages return a 404.',
        ],
        components: ['button'],
        links: [
            { title: 'Button API', path: '/components/button#api-reference' },
            { title: 'Installation', path: '/docs/installation' },
        ],
    },
    {
        id: 'adaptive-account-and-unit-pickers',
        date: '2026-12-27',
        status: 'published',
        category: 'fix',
        title: 'Use the same Select for accounts and units',
        description:
            'The Dynamic Form and Decimal Field previews now use the themed Select. On a phone, choices open in a drawer.',
        details: [
            'Register provideUiSelectEditor() to enable both pickers. Without it, native unit selection stays available.',
            'Choose Company to reveal its name field. In Decimal Field, change the unit while typing a number and check that the draft stays intact.',
        ],
        components: ['decimal-field', 'dynamic-form', 'select'],
        links: [
            { title: 'Decimal Field', path: '/components/decimal-field#examples' },
            { title: 'Dynamic Form', path: '/components/dynamic-form#examples' },
        ],
    },
    {
        id: 'nested-panel-position-and-field-validation',
        date: '2026-12-27',
        status: 'published',
        category: 'fix',
        title: 'Keep nested menus aligned and check dates before opening a picker',
        description:
            'Nested panels follow their triggers when an outer container scrolls. Long drawer titles wrap beside the close button.',
        details: [
            'Scroll the container of an open menu with a submenu. Both panels follow their triggers in the same frame.',
            'Try submitting a required date range with only a start date. The form keeps the draft and focuses the field even before Date Picker loads.',
        ],
        components: ['drawer', 'dropdown-menu', 'dynamic-form', 'date-picker'],
        links: [
            { title: 'Drawer', path: '/components/drawer#examples' },
            { title: 'Dynamic Form', path: '/components/dynamic-form#examples' },
        ],
    },
    {
        id: 'responsive-page-layout',
        date: '2026-12-27',
        status: 'published',
        category: 'feature',
        title: 'Compose a page for the space it has',
        description:
            'Use layout primitives and named templates to place headers, actions, filters, results, details and empty states.',
        details: [
            'Resize the Layout example to see the same grid use fewer columns inside a narrow pane.',
            'Open a document in Page Panel and enter a note. The editor moves between the page, a side sheet and a full-screen panel without losing the draft.',
        ],
        components: ['layout', 'page-panel'],
        links: [
            { title: 'Layout', path: '/components/layout#examples' },
            { title: 'Page Panel', path: '/components/page-panel#examples' },
        ],
    },
    {
        id: 'focused-ui-loading',
        date: '2026-12-27',
        status: 'published',
        category: 'improvement',
        title: 'Load fewer controls at startup',
        description:
            'Select loads its panel on first use. Dynamic Form can install and load each picker family independently.',
        details: [
            'Choose the Select, Combobox or Date Picker provider in the provider guide. Keep provideUiFormEditors() to register all three.',
            'Type a longer query in Command or Combobox to refine existing built-in matches. Custom filters keep their original behavior.',
            'Repeat a search with different casing or outer whitespace. A search session reuses the last result without a second worker request.',
            'Configure rendering with provideUiPerformance() and opt into automatic windowing for plain rows on Data Table.',
        ],
        components: ['select', 'combobox', 'dynamic-form', 'command', 'data-table', 'avatar'],
        links: [
            { title: 'Deferred form pickers', path: '/docs/providers#provideUiLazySelectEditor' },
            { title: 'Rendering policy', path: '/docs/providers#provideUiPerformance' },
        ],
    },
    {
        id: 'protect-record-and-account-changes',
        date: '2026-12-26',
        status: 'published',
        category: 'fix',
        title: 'Keep drafts, files and searches with the right record',
        description:
            'Switch accounts without replaying a pending search or writing a setting to the next profile. Reset a form without losing its saved values.',
        details: [
            'Switch records in Dynamic Form. The new record becomes the reset snapshot and the previous file selection clears.',
            'Edit a field while a save is pending. Try closing again without waiting for the canceled request.',
            'Continue through an empty page that has a next cursor. Readers sharing a request can retry the same page together.',
        ],
        components: ['dynamic-form', 'dialog', 'drawer', 'sheet', 'load-more', 'data-table'],
        links: [
            { title: 'Delivery preferences', path: '/components/dynamic-form#examples' },
            { title: 'Resource pages', path: '/components/load-more#examples' },
            { title: 'Provider reference', path: '/docs/providers#reference' },
        ],
    },
    {
        id: 'editing-data-and-preferences',
        date: '2026-12-26',
        status: 'published',
        category: 'feature',
        title: 'Keep edits and loaded rows through retries',
        description:
            'Protect changes during a slow save, load dependent choices in adaptive panels and remember layout settings per account.',
        details: [
            'Bind the revision from trackUiForm to a dialog, drawer or sheet. Change a field during a save and check that the newer draft stays open.',
            'Try the delivery form at phone width. Choose Portugal, retry the city lookup and select Lisbon. Reload after choosing Compact layout to restore only the layout.',
            'Load another page in Resource pages. The first rows stay visible through an error and retry.',
            'Restore table order, widths and pinned columns against the current column definitions. Removed columns stay unavailable.',
        ],
        components: ['dynamic-form', 'dialog', 'drawer', 'sheet', 'load-more', 'data-table'],
        links: [
            { title: 'Delivery preferences', path: '/components/dynamic-form#examples' },
            { title: 'Resource pages', path: '/components/load-more#examples' },
            { title: 'Provider reference', path: '/docs/providers#reference' },
        ],
    },
    {
        id: 'scoped-editing-and-inspection',
        date: '2026-12-26',
        status: 'published',
        category: 'feature',
        title: 'Configure language, commands and protected forms together',
        description:
            'Switch UI labels at runtime, share shortcuts with menus and protect unfinished edits in dialogs, sheets and drawers.',
        details: [
            'Try the invitation editor. Change the event, press Escape and choose whether to keep editing, discard or save a draft.',
            'Build a form from typed fields. Conditional sections, repeat rows and step validation share one draft.',
            'With event replay enabled, open a dialog or drawer before hydration or press End in the wheel. Each control applies the early action once.',
            'Open the date picker from the keyboard. Its calendar dialog keeps its accessible name when the language changes.',
            'Try a configured Ctrl or Meta shortcut on a Cyrillic keyboard. Explicit local bindings take precedence.',
            'Change a second editor during a pending save. The second draft stays open for review, and storage accepts only approved text fields.',
            'Install the optional developer tools and press Alt+Shift+I in a development build to inspect layout decisions and focus.',
        ],
        components: [
            'dynamic-form',
            'wheel-picker',
            'dialog',
            'drawer',
            'sheet',
            'calendar',
            'date-picker',
            'pagination',
        ],
        links: [
            { title: 'Invitation editor', path: '/components/dynamic-form#examples' },
            { title: 'Provider reference', path: '/docs/providers#reference' },
        ],
    },
    {
        id: 'documentation-permalink-reload',
        date: '2026-12-26',
        status: 'published',
        category: 'fix',
        title: 'Return to the linked section after reloading a guide',
        description:
            'If a browser opens a saved link at the top of the page, the documentation restores the requested section once the layout settles.',
        details: [
            'Open the provider reference on a phone and reload it. The reference stays in view. If you already focused a field or scrolled elsewhere, the page respects that choice.',
        ],
        components: ['select', 'drawer'],
        links: [{ title: 'Provider reference', path: '/docs/providers#reference' }],
    },
    {
        id: 'device-preview-pointer-release',
        date: '2026-12-26',
        status: 'published',
        category: 'fix',
        title: 'Keep the device preview still while pressing a control',
        description:
            'The fitted preview waits for you to release the pointer before scrolling a focused field into view. A press on Select now opens its drawer even when part of the phone is below the fold.',
        details: [
            'Open Devices on the Select page. Press and hold the field, then release it without moving the pointer. The drawer opens and its close button stays within reach.',
        ],
        components: ['select', 'drawer'],
        links: [{ title: 'Select preview', path: '/components/select#preview' }],
    },
    {
        id: 'providers-and-configuration',
        date: '2026-12-26',
        status: 'published',
        category: 'feature',
        title: 'Try Angular provider settings before copying them',
        description:
            'Compare the same Select on desktop, mobile, tablet and WebView profiles. Search the provider reference for an option, its default and a working import.',
        details: [
            'Choose Mobile, open the drawer and select a time zone. Switch to Desktop to see the same choice in an anchored list.',
            'Check how application defaults, route overrides and explicit component inputs interact.',
        ],
        components: ['drawer', 'select', 'button', 'input', 'table', 'data-table'],
        links: [
            { title: 'Try a profile', path: '/docs/providers#profiles' },
            { title: 'Provider reference', path: '/docs/providers#reference' },
        ],
    },
    {
        id: 'adaptive-form-and-navigation-fixes',
        date: '2026-12-26',
        status: 'published',
        category: 'fix',
        title: 'Keep draft forms private and preserve focus across layout changes',
        description:
            'Press Enter in an intermediate address field to continue. The form sends the completed address only on the final step.',
        details: [
            'Resize a focused tab list. Focus follows the selected tab or the compact selector, and an empty selection stays empty. Link tabs retain native navigation.',
            'Load a Wheel Picker with no selection. An initial browser scroll snap leaves the field empty until you choose a value.',
            'Reduce the search history limit, then raise it. Discarded queries stay deleted.',
            'A nested provider respects existing tab settings and sends Back requests to its local host. Invalid viewport measurements no longer collapse the panel.',
        ],
        components: ['form', 'tabs', 'search-bar', 'wheel-picker', 'drawer'],
        links: [
            { title: 'Form', path: '/components/form' },
            { title: 'Tabs', path: '/components/tabs' },
            { title: 'Search Bar', path: '/components/search-bar' },
            { title: 'Embedded browsers', path: '/docs/installation#mobile-host' },
        ],
    },
    {
        id: 'mobile-workspaces',
        date: '2026-12-26',
        status: 'published',
        category: 'feature',
        title: 'Test responsive workspaces and use adaptive controls throughout an app',
        description:
            'Choose Devices in a component preview. Rotate a phone, open the same example at desktop width or test a narrow view with larger text.',
        details: [
            'Register provideUi() once. On a phone, open a long Select and change its height with the handle or Expand. A labeled close icon dismisses a single choice. Done and Back keep their visible names.',
            'Change the width of App Shell and Master Detail to see the same destinations and editor stay mounted. Try compact tabs, generated record summaries and native form steps.',
            'Open a filter sheet after server rendering. Its fields remain available on the first opening and when you return to the sheet.',
            'Use the optional mobile-host integration for embedded Back requests, theme changes and insets. Verify the bridge in your application before shipping.',
        ],
        components: [
            'app-shell',
            'master-detail',
            'swipe-actions',
            'wheel-picker',
            'media-gallery',
            'search-bar',
            'pull-to-refresh',
            'onboarding',
            'connectivity',
            'drawer',
            'select',
            'tabs',
            'pagination',
            'stepper',
            'chart',
            'form',
            'data-table',
            'tooltip',
        ],
        links: [
            { title: 'Adaptive controls', path: '/docs/installation#adaptive-controls' },
            { title: 'Device preview', path: '/docs/installation#devices' },
            { title: 'Embedded browsers', path: '/docs/installation#mobile-host' },
            { title: 'App Shell', path: '/components/app-shell' },
            { title: 'Master Detail', path: '/components/master-detail' },
        ],
    },
    {
        id: 'adaptive-controls',
        date: '2026-12-26',
        status: 'published',
        category: 'feature',
        title: 'Open pickers and menus in a drawer on small screens',
        description:
            'Register provideUiAdaptiveControls() once to let pickers, menus and dialogs adapt to the available space. Try opening Select on a phone and rotating it while a search is active.',
        details: [
            'Choose a presentation for the application, a subtree or a single panel. Existing installations keep their original positioning until the provider is added.',
            'Use staged multiple selection to review changes before applying them. Provide a row summary to switch a narrow Data Table between details and a compact list.',
            'Tap the Combobox arrow or clear button directly. The Data Table selection cell accepts taps around the checkbox. Preview controls and installation tabs wrap when text is enlarged.',
        ],
        components: [
            'drawer',
            'select',
            'combobox',
            'cascade-select',
            'date-picker',
            'popover',
            'dialog',
            'dropdown-menu',
            'context-menu',
            'menubar',
            'data-table',
        ],
        links: [
            { title: 'Select', path: '/components/select' },
            { title: 'Combobox', path: '/components/combobox' },
            { title: 'Drawer', path: '/components/drawer' },
            { title: 'Data Table', path: '/components/data-table' },
        ],
    },
    {
        id: 'consistent-example-controls',
        date: '2026-12-23',
        status: 'published',
        category: 'improvement',
        title: 'Use iEX UI controls throughout the interactive examples',
        description:
            'Placement and other example settings now use Select and Checkbox. The same keyboard controls work in the compact preview and on the full page.',
        details: [
            'Open Placement in Toast, choose a corner and show a notification. Press Escape in the open picker to keep the current choice.',
            'Change the chart example, date range or active month. Closing the menu above a line, area or bar chart keeps the selected point until you move the pointer or click.',
            'In Input, switch the example state to update both code tabs. Edited code stays protected until you reset it.',
        ],
        components: [
            'toast',
            'select',
            'checkbox',
            'aspect-ratio',
            'message-scroller',
            'input',
            'sidebar',
            'chart',
            'collapsible',
            'stepper',
            'typography',
            'navigation-menu',
            'resizable',
        ],
        links: [
            { title: 'Toast', path: '/components/toast' },
            { title: 'Chart', path: '/components/chart' },
            { title: 'Select', path: '/components/select' },
        ],
    },
    {
        id: 'iex-ui-example-branding',
        date: '2026-12-23',
        status: 'published',
        category: 'improvement',
        title: 'Use the iEX UI logo in navigation examples',
        description:
            'Sidebar and Toolbar now display the same wordmark as the documentation header. The compact mark keeps the brand visible when space is limited.',
        details: [
            'Collapse the sidebar, then open its mobile panel. The full wordmark returns as soon as the panel opens.',
            'Choose Custom in the design showcase to try your own name and logo. Reset the image to restore the iEX UI mark.',
        ],
        components: ['sidebar', 'toolbar'],
        links: [
            { title: 'Sidebar', path: '/components/sidebar' },
            { title: 'Toolbar', path: '/components/toolbar' },
            { title: 'Design showcase', path: '/design-showcase' },
        ],
    },
    {
        id: 'preserve-edits-across-transitions',
        date: '2026-12-23',
        status: 'published',
        category: 'fix',
        title: 'Keep edits intact across resets, navigation and source updates',
        description:
            'Changing text size preserves custom fonts in both palettes. Resetting a project clears imported settings, and Undo brings them back. ZIP exports include fonts used only in dark mode.',
        details: [
            'Change a color in Theme Builder, open Create, reset the project and choose Undo. Compare the exported profile before and after.',
            'Try a decimal field that validates on blur, then disable and re-enable the form. The value, visible errors and selected unit stay in sync.',
            'Switch an open panel between viewport and container sizing. The active field keeps its focus and text selection.',
            'Preview an update or rollback with --dry-run. The CLI checks for local edits and removes the managed parser import when natural date parsing is turned off.',
        ],
        components: ['decimal-field', 'input', 'form', 'responsive-overlay', 'date-picker'],
        links: [
            { title: 'Theme Builder', path: '/docs/theme-builder' },
            { title: 'Decimal Field', path: '/components/decimal-field' },
            { title: 'CLI and registry', path: '/docs/cli' },
        ],
    },
    {
        id: 'portable-design-profiles',
        date: '2026-12-23',
        status: 'published',
        category: 'feature',
        title: 'Carry one design across the editors and your Angular app',
        description:
            'Create, Typeset and Theme Builder share a draft in the current tab. Save revisions, compare changes and export both palettes with fonts, chart colors, control sizes and motion settings.',
        details: [
            'In Create, open Create Project, choose Theme and download Profile. Import the JSON in Theme Builder or with the CLI. Existing 13-token themes still work.',
            'Open the layout comparison and switch between operator, account and touch controls. Try a long brand name, a narrow column and a second color scheme.',
        ],
        components: ['button', 'input', 'chart', 'toolbar'],
        links: [
            { title: 'Design profiles', path: '/docs/theme-builder' },
            { title: 'Compare layouts', path: '/design-showcase' },
            { title: 'Create a project', path: '/create' },
        ],
    },
    {
        id: 'precise-fields-and-form-workflows',
        date: '2026-12-23',
        status: 'published',
        category: 'feature',
        title: 'Keep decimal precision through editing and submission',
        description:
            'Enter a decimal as text, choose a unit and decide how to handle excess fractional digits. Use repeatable groups, linked errors and recoverable drafts in longer forms.',
        details: [
            'Paste a long decimal, change the selected unit, then compare the submitted text with the visible amount.',
            'Check a date range near a daylight saving transition and review the time zone before submitting.',
        ],
        components: ['decimal-field', 'form', 'input', 'date-picker'],
        links: [
            { title: 'Decimal Field', path: '/components/decimal-field' },
            { title: 'Form contracts', path: '/components/form' },
            { title: 'Date Picker', path: '/components/date-picker' },
        ],
    },
    {
        id: 'scoped-angular-defaults',
        date: '2026-12-23',
        status: 'published',
        category: 'feature',
        title: 'Set defaults by feature and adapt panels to narrow containers',
        description:
            'Set button, input and table defaults in a feature injector. Keep explicit settings on individual controls. A responsive panel can follow the width of its container.',
        details: [
            'Compare two sibling sections with different sizes and try the same field in an open panel.',
            'Use the toolbar overflow menu with the keyboard, then widen the container and check focus.',
        ],
        components: [
            'button',
            'input',
            'table',
            'data-table',
            'responsive-overlay',
            'toolbar',
            'resizable',
            'image-cropper',
        ],
        links: [
            { title: 'Responsive Overlay', path: '/components/responsive-overlay' },
            { title: 'Toolbar', path: '/components/toolbar' },
            { title: 'Input states', path: '/components/input' },
        ],
    },
    {
        id: 'reviewable-source-upgrades',
        date: '2026-12-23',
        status: 'published',
        category: 'improvement',
        title: 'Choose optional dependencies and review source updates',
        description:
            'Install controls with your preferred icon provider, choose whether to include natural date parsing and inspect which families a shared dependency affects.',
        details: [
            'Run the CLI impact report for a shared item. Review local edits and preview an update before writing files.',
            'Try a long list of options or open several panels. Virtual lists defer identifier work and anchored panels share viewport measurements.',
        ],
        components: ['select', 'combobox', 'date-picker', 'popover', 'command'],
        links: [
            { title: 'CLI and registry', path: '/docs/cli' },
            { title: 'Select', path: '/components/select' },
        ],
    },
    {
        id: 'simplify-component-contracts',
        date: '2026-12-20',
        status: 'published',
        category: 'breaking',
        title: 'Use one selection model and native action buttons',
        description:
            'Combobox now reads and writes only value. Toggle, Tabs, Alert Dialog, Tooltip and Message Scroller attach actions to native elements so focus and activation stay on the same control.',
        details: [
            'Reset a multiple Combobox and check that its chips and submitted values clear together.',
            'Try the native triggers with Tab, Enter and Space. Each activation should fire once. Jumping to the latest message inside a form leaves the form unsubmitted.',
            'Cancel a click with preventDefault() on Toggle or Message Scroller to keep the form value, focus and reading position unchanged.',
            'Press a tooltip trigger before its delay expires to cancel the pending popup. A disabled trigger leaves the active trigger alone.',
            'Check destructive text and button hover colors in both palettes. Custom themes need the foreground and hover tokens from the foundation stylesheet.',
            'Preview a CLI update to find retired TypeScript files. Preserve local edits and move obsolete sources outside the application before building.',
            'Chart rows use a values map for every series. The registry now lists all installable items in index.json.',
        ],
        migration:
            'Change [(values)] to [(value)], Drawer direction to swipeDirection, pagination label to text, and avatar and tooltip delays to delay. Replace wrapper tags with their button directives. See docs/migration.md in the repository for the full list.',
        components: [
            'accordion',
            'alert',
            'alert-dialog',
            'avatar',
            'badge',
            'bubble',
            'button',
            'calendar',
            'carousel',
            'chart',
            'checkbox',
            'collapsible',
            'combobox',
            'drawer',
            'dropdown-menu',
            'form',
            'hover-card',
            'input',
            'input-group',
            'message-scroller',
            'pagination',
            'password-input',
            'popover',
            'radio-group',
            'range-calendar',
            'select',
            'sheet',
            'sidebar',
            'skeleton',
            'sonner',
            'switch',
            'tabs',
            'toast',
            'toggle',
            'toggle-group',
            'tooltip',
        ],
        links: [
            { title: 'Combobox API', path: '/components/combobox#api-reference' },
            { title: 'Drawer API', path: '/components/drawer#api-reference' },
            { title: 'Tooltip API', path: '/components/tooltip#api-reference' },
        ],
    },
    {
        id: 'dialog-preserve-opening-focus',
        date: '2026-12-15',
        status: 'published',
        category: 'fix',
        title: 'Dialog keeps the control you focus while it opens',
        description:
            'Moving to a link or field during the opening animation keeps focus there. A second dialog can also take focus without the first one pulling it back.',
        details: [
            'The default focus still moves to the first available control when nothing else has received focus.',
            'On a narrow screen, open the menu and focus Installation. Press Ctrl+K to search, then Escape to return to the menu button.',
        ],
        components: ['dialog'],
        links: [{ title: 'Dialog keyboard controls', path: '/components/dialog#keyboard' }],
    },
    {
        id: 'dialog-header-and-footer',
        date: '2026-12-15',
        status: 'published',
        category: 'improvement',
        title: 'A lighter backdrop and a full-width footer for Dialog',
        description:
            'A compact heading and a softly blurred backdrop keep the form in focus. The footer stays neutral across brand palettes and stacks actions on small screens.',
        details: [
            'Use showCloseButton on ui-dialog-footer to add a Close button without submitting a form. The corner button has its own setting.',
            'Long action labels wrap inside narrow forms. When the keyboard leaves too little space for pinned actions, the entire dialog scrolls.',
            'Open the profile editor, save a change and reopen it. Try Sticky footer to see how the actions stay visible as you scroll.',
        ],
        components: ['dialog'],
        links: [
            { title: 'Profile editor', path: '/components/dialog' },
            { title: 'Dialog examples', path: '/components/dialog#examples' },
        ],
    },
    {
        id: 'toolbar-navigation-spacing',
        date: '2026-12-15',
        status: 'published',
        category: 'improvement',
        title: 'Consistent menu spacing and a smoother compact toolbar',
        description:
            'Links and dropdown buttons share a 40 px target height. The utility row folds as the toolbar narrows, then returns as the toolbar opens.',
        details: [
            'At the default text size, toolbar menus leave 6 px between items and 8 px between a label and its 12 px chevron.',
            'Set --ui-navigation-menu-overscroll-y to auto on a navigation panel to let the page scroll at either edge of the list.',
            'Toggle Compact mode in the Toolbar example to see the rows fold before the shell narrows. Toggle again during the transition to reverse it. Reduced motion skips the transition.',
        ],
        components: ['toolbar', 'navigation-menu'],
        links: [
            { title: 'Toolbar', path: '/components/toolbar' },
            { title: 'Navigation Menu', path: '/components/navigation-menu' },
        ],
    },
    {
        id: 'select-scroll-arrow-spacing',
        date: '2026-12-15',
        status: 'published',
        category: 'fix',
        title: 'More space around Select scroll arrows',
        description:
            'The arrows now have more room above and below them. Keyboard navigation keeps the focused option clear of both arrows.',
        details: [
            'Arrow spacing follows the list density. Short panels hide the arrows to leave room for a full option.',
            'Open the time zone list in the Select examples. Hover over the lower arrow to scroll, then press Home and End to check the first and last options.',
        ],
        components: ['select'],
        links: [{ title: 'Select examples', path: '/components/select#examples' }],
    },
    {
        id: 'local-registry-namespace',
        date: '2026-12-12',
        status: 'published',
        category: 'improvement',
        title: 'Use the same component names in the CLI and the exported catalog',
        description:
            'The CLI accepts both button and @iex-ui/button. Switching between them keeps your installation history intact.',
        details: [
            'New Angular projects read the catalog from the local checkout. You can list components and check their source files offline.',
            'Running init again preserves existing registry settings. The static export now uses @iex-ui for component, example, and block dependencies.',
            'You can verify the files in each exported item after imports are rewritten. Both installation and export now report circular dependencies before writing files.',
        ],
        components: [],
        links: [{ title: 'CLI and Registry', path: '/docs/cli#registry' }],
    },
    {
        id: 'english-component-guides',
        date: '2026-12-12',
        status: 'published',
        category: 'improvement',
        title: 'Read the component guides in English',
        description:
            'Each guide now links to the Angular source for the component and its example.',
        details: [
            'The guides cover all 85 component families. Each one includes a formatted example you can copy into your own template.',
            'The CLI shows component and block descriptions in English. You can still search for components in Russian.',
        ],
        components: [],
        links: [
            { title: 'Browse components', path: '/components' },
            { title: 'Install iEX UI', path: '/docs/installation' },
        ],
    },
    {
        id: 'lucide-icons',
        date: '2026-12-12',
        status: 'published',
        category: 'breaking',
        title: 'Use Lucide icons by default',
        description:
            'Install components from the public npm registry. No paid icon subscription is required.',
        details: [
            'Accordion, Select and other controls now use individual Lucide icons.',
            'Pass a Font Awesome Pro definition to a single icon or use provideUiIcons to override named icons across a component tree.',
        ],
        migration:
            'Install @lucide/icons with the updated component sources. Import UiIconComponent from @ui/utils for custom icons. Keep your existing icon packages if your own templates still need them.',
        components: ['accordion', 'select', 'spinner'],
        links: [
            { title: 'Try Accordion', path: '/components/accordion' },
            { title: 'Explore Spinner', path: '/components/spinner' },
        ],
    },
    {
        id: 'number-field-steps',
        date: '2026-12-12',
        status: 'published',
        category: 'improvement',
        title: 'Adjust numbers without losing your place',
        description:
            'Number Field centers the value between equal step buttons. With buttons hidden, text starts at the edge of the input.',
        details: [
            'Try the localized decimal example. Paste 12, and press ArrowUp to get 12,01.',
            'End and PageUp stop at the last valid step. Hold Shift with Home or End to select text without changing the number.',
            'Compare sizes, currency and percentage formats, or try validation and reset in the form examples.',
        ],
        components: ['number-field'],
        links: [
            { title: 'Try Number Field', path: '/components/number-field' },
            { title: 'Compare formats', path: '/components/number-field#examples' },
        ],
    },
    {
        id: 'radio-group-examples',
        date: '2026-12-12',
        status: 'published',
        category: 'improvement',
        title: 'Try Radio Group with labels and keyboard navigation',
        description:
            'Choose a display density by clicking the label or moving with the arrow keys. The controls and labels stay aligned on narrow screens.',
        details: [
            'Try the delivery options to see how a valid choice clears an error and navigation skips disabled options.',
            'The keyboard guide explains focus, selection and how left and right work in RTL.',
        ],
        components: ['radio-group'],
        links: [
            { title: 'Try Radio Group', path: '/components/radio-group' },
            { title: 'Keyboard guide', path: '/components/radio-group#keyboard' },
        ],
    },
    {
        id: 'docs-layout',
        date: '2026-12-12',
        status: 'published',
        category: 'improvement',
        title: 'Keep the component menu in place',
        description:
            'The desktop sidebar stays below the header as you switch pages or scroll to the footer. Guides, components and examples share a centered layout.',
        details: [
            'Open a component near the bottom of the menu. The list scrolls only as far as needed to show the selected link.',
            'The Payments example in Data Table uses the width of the preview. On phones, you can scroll the table without moving the page sideways.',
        ],
        components: ['data-table'],
        links: [
            { title: 'Browse components', path: '/components' },
            { title: 'Explore Data Table', path: '/components/data-table' },
        ],
    },
    {
        id: 'showcase-navigation',
        date: '2026-12-12',
        status: 'published',
        category: 'fix',
        title: 'Share a filtered component list',
        description:
            'Choose a section in Components and copy the address. The same section opens when you follow the link, reload the page or use Back and Forward.',
        details: [
            'Choose All to clear the section from the address. Other query parameters stay in place.',
            'Links from Changelog now open the intended example on the component page.',
            'When you host the docs in a subdirectory, the logo, tab icon and links in examples use that same directory.',
        ],
        components: ['breadcrumb', 'pagination'],
        links: [{ title: 'Browse form components', path: '/components#forms' }],
    },
    {
        id: 'home-gallery',
        date: '2026-12-12',
        status: 'published',
        category: 'improvement',
        title: 'Try components together on the home page',
        description:
            'Explore a chart, change team roles and try form controls side by side. On phones the examples stack in a single column.',
        details: [
            'The header and card labels stay compact on wide screens. Links and buttons keep their original hit areas.',
            'The component directory loads on demand. Open the mobile menu or use the search shortcut to find a component.',
        ],
        components: ['chart', 'select', 'button'],
        links: [{ title: 'Try the examples', path: '/' }],
    },
    {
        id: 'color-picker-panel',
        date: '2026-12-12',
        status: 'published',
        category: 'feature',
        title: 'Pick a color without leaving the form',
        description:
            'Use the new inline Color Picker to adjust hue and opacity, choose a saved swatch or enter exact HEX, RGB and HSL values.',
        details: [
            'Move the marker with the arrow keys. In supported browsers, the eyedropper can sample a color from your screen.',
            'If you start typing a value or pick another swatch, a delayed eyedropper result keeps your latest edit intact.',
            'Resetting the form clears unfinished input and stops any drag in progress, even when the color value stays the same.',
            'Place the panel in a popover to save space. Existing input[uiColorPicker] fields still open the system picker.',
        ],
        components: ['color-picker', 'popover'],
        links: [{ title: 'Try Color Picker', path: '/components/color-picker' }],
    },
    {
        id: 'context-menu-touch',
        date: '2026-12-12',
        status: 'published',
        category: 'improvement',
        title: 'Open a context menu by touch',
        description:
            'Press and hold to open the same menu you get with a right-click or Shift+F10.',
        details: [
            'Moving your finger to scroll cancels the gesture. Lifting your finger after the menu opens leaves it ready for selection.',
            'Try the formatting example to change alignment in a submenu and toggle several text styles.',
            'If the open submenu becomes unavailable, focus returns to an available action in its parent menu.',
        ],
        components: ['context-menu'],
        links: [{ title: 'Try Context Menu', path: '/components/context-menu' }],
    },
    {
        id: 'responsive-tables',
        date: '2026-12-12',
        status: 'published',
        category: 'improvement',
        title: 'Read tables on a smaller screen',
        description:
            'The invoice example moves the payment method below the invoice number to keep the amount in view.',
        details: [
            'Select invoices to see their total. The selection follows each invoice when you sort the table.',
            'In Data Table, collapse column filters without clearing them. Clear column filters without losing your search text.',
            'Sending the same empty filter again keeps your page and avoids a duplicate request.',
        ],
        components: ['table', 'data-table'],
        links: [
            { title: 'View invoices', path: '/components/table' },
            { title: 'Filter documents', path: '/components/data-table#examples' },
        ],
    },
    {
        id: 'typography-samples',
        date: '2026-12-12',
        status: 'published',
        category: 'improvement',
        title: 'Read one typography sample at a time',
        description:
            'Choose from seven samples in Typography. Each gets the full reading column, even when the sidebar is open.',
        details: [
            'Compare Default, Compact and Reading across articles, tables and right-to-left text.',
            'Invert the sample theme independently to check contrast without changing the rest of the page.',
        ],
        components: ['typography'],
        links: [{ title: 'View Typography', path: '/components/typography' }],
    },
    {
        id: 'create-angular-design',
        date: '2026-12-12',
        status: 'published',
        category: 'feature',
        title: 'Design an Angular project in Create',
        description:
            'Try a palette, typeface and corner radius on working components before choosing a theme.',
        details: [
            'Try 12 interactive cards on Dashboard. Pick a date in the calendar to see meeting times, write a note or change the storage plan.',
            'Switch to Styles to compare buttons and badges or search for an individual component. Your theme stays in place.',
            'Lock the settings you want to keep, then shuffle the others. Undo takes you back to the previous combination.',
            'Share a link, copy CSS, or download a starter project as an Angular app or workspace.',
            'In Create and Typeset, an empty preset leaves your work intact. Reset removes invalid design settings from the link and keeps unrelated parameters.',
        ],
        components: ['badge', 'button', 'calendar', 'chart', 'radio-group', 'select'],
        links: [{ title: 'Open Create', path: '/create' }],
    },
    {
        id: 'typeset-reading',
        date: '2026-12-12',
        status: 'published',
        category: 'feature',
        title: 'Test typography on a real page',
        description:
            'Typeset shows how your headings, paragraphs and code look together in articles, notes and documentation.',
        details: [
            'Choose from eight samples, all visible on phones. Switch documents without losing your settings.',
            'Adjust the fonts and line length. Preview line height and paragraph spacing in pixels before applying a change.',
            'Open Get code to copy the CSS and Angular markup. If the browser blocks copying, select the code in the text field.',
        ],
        components: ['typography'],
        links: [
            { title: 'Open Typeset', path: '/typeset' },
            { title: 'Typography', path: '/components/typography' },
        ],
    },
    {
        id: 'edit-component-examples',
        date: '2026-12-12',
        status: 'published',
        category: 'improvement',
        title: 'Edit and format component examples',
        description:
            'Open Code to edit an Angular template or TypeScript file and copy the result with syntax-aware formatting.',
        details: [
            'Each file keeps its own draft while you switch tabs. Preview still runs the original example.',
            'Reset restores the selected file. Leaving the component clears both drafts.',
        ],
        components: ['alert', 'code-block'],
        links: [{ title: 'Try the Alert example', path: '/components/alert' }],
    },
    {
        id: 'data-table-keyboard-focus',
        date: '2026-12-12',
        status: 'published',
        category: 'fix',
        title: 'Keep focused table controls in view',
        description:
            'On narrow screens, a pinned column could cover the sort button when you pressed Tab.',
        details: [
            'Data Table now scrolls horizontally to reveal the focused control between pinned columns. The rest of the page stays in place.',
            'In Table, Shift+Tab moves the focused row below the sticky header so you can see which control is active.',
            'In virtual tables, Page Up and Page Down now move by the number of rows visible below the header.',
        ],
        components: ['data-table', 'table'],
        links: [{ title: 'Explore Data Table', path: '/components/data-table' }],
    },
    {
        id: 'charts-series-and-polar',
        date: '2026-12-12',
        status: 'published',
        category: 'feature',
        title: 'Compare series and explore polar charts',
        description: 'Chart supports multiple data series as well as pie, radial and radar views.',
        details: [
            'Use the same series configuration for labels and colors. Switch views without losing the selected observation.',
            'For precise values, move through the data with the keyboard or open the table.',
        ],
        components: ['chart'],
        links: [{ title: 'Explore Chart', path: '/components/chart' }],
    },
    {
        id: 'carousel-layout',
        date: '2026-12-12',
        status: 'published',
        category: 'improvement',
        title: 'Choose how many slides to show',
        description: 'Carousel displays full slides by default in horizontal and vertical layouts.',
        details: [
            'Set slidesPerView and gap to control the number of visible items and the space between them.',
            'To hint that more slides are available, set peek to the visible portion of the next slide in pixels.',
        ],
        components: ['carousel'],
        links: [{ title: 'Explore Carousel', path: '/components/carousel' }],
    },
];
