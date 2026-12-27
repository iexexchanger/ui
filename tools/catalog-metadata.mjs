// @ts-check

/**
 * The gallery and CLI share search terms and suggested alternatives. Aliases never affect
 * dependency resolution.
 * @typedef {{description: string, aliases: string[], alternatives: string[]}} ComponentDiscovery
 */

/** @type {Readonly<Record<string, ComponentDiscovery>>} */
const components = {
    'onboarding': {
        description: 'Guide readers through a sequence and distinguish completion from dismissal.',
        aliases: ['walkthrough', 'introduction'],
        alternatives: ['stepper'],
    },
    'search-bar': {
        description: 'Submit a query and optionally keep recent searches in memory.',
        aliases: ['search history', 'suggestions'],
        alternatives: ['input'],
    },
    'connectivity': {
        description: 'Show browser connectivity changes and offer a manual retry when offline.',
        aliases: ['offline indicator', 'online status'],
        alternatives: ['alert'],
    },
    'media-gallery': {
        description: 'Open images at full height, zoom and move between slides.',
        aliases: ['image viewer', 'zoom'],
        alternatives: ['carousel'],
    },
    'wheel-picker': {
        description: 'Select a value with native scrolling, a tap or arrow keys.',
        aliases: ['scroll picker', 'time wheel'],
        alternatives: ['time-input'],
    },
    'pull-to-refresh': {
        description: 'Request a refresh at the top of a scroll region or use the refresh button.',
        aliases: ['reload', 'scroll to top'],
        alternatives: ['load-more'],
    },
    'swipe-actions': {
        description: 'Reveal row commands with a swipe or use the visible action button.',
        aliases: ['row commands', 'swipe'],
        alternatives: ['dropdown-menu'],
    },
    'master-detail': {
        description: 'Keep the same selection and editor when a two-pane view narrows.',
        aliases: ['split view', 'two panes'],
        alternatives: ['resizable'],
    },
    'app-shell': {
        description: 'Move one set of destinations from a bottom bar to a rail or a full sidebar.',
        aliases: ['bottom bar', 'navigation rail'],
        alternatives: ['sidebar'],
    },
    'accordion': {
        description: 'Group related content into panels that readers can expand individually.',
        aliases: ['аккордеон', 'панели', 'faq'],
        alternatives: ['collapsible', 'tabs'],
    },
    'alert': {
        description: 'Show an inline notice without moving focus.',
        aliases: ['уведомление', 'предупреждение', 'notice'],
        alternatives: ['alert-dialog', 'toast'],
    },
    'alert-dialog': {
        description: 'Ask for confirmation in a modal before continuing.',
        aliases: ['подтверждение', 'confirm', 'popconfirm'],
        alternatives: ['dialog', 'alert'],
    },
    'aspect-ratio': {
        description: 'Reserve space for content at a fixed width-to-height ratio.',
        aliases: ['пропорции', 'соотношение сторон', 'ratio'],
        alternatives: ['image-cropper'],
    },
    'attachment': {
        description: 'Show an attached file with its details and available actions.',
        aliases: ['вложение', 'прикрепить', 'attachment preview'],
        alternatives: ['file-picker'],
    },
    'avatar': {
        description: 'Display a profile photo with initials as a fallback.',
        aliases: ['аватар', 'фотография', 'initials'],
        alternatives: ['badge'],
    },
    'badge': {
        description: 'Label a status or category in a small space.',
        aliases: ['статус', 'бейдж', 'tag'],
        alternatives: ['marker', 'alert'],
    },
    'breadcrumb': {
        description: 'Trace the path to the current page and collapse long trails.',
        aliases: ['хлебные крошки', 'путь', 'breadcrumbs'],
        alternatives: ['navigation-menu'],
    },
    'bubble': {
        description: 'Style an individual message in a conversation.',
        aliases: ['облако', 'реплика', 'chat bubble'],
        alternatives: ['message'],
    },
    'button': {
        description: 'Trigger an action or style a link using size, variant, and state options.',
        aliases: ['кнопка', 'действие', 'action'],
        alternatives: ['button-group', 'toggle'],
    },
    'button-group': {
        description: 'Join adjacent buttons into a single group.',
        aliases: ['группа кнопок', 'split button'],
        alternatives: ['toolbar', 'toggle-group'],
    },
    'calendar': {
        description: 'Pick a date from a calendar grid.',
        aliases: ['календарь', 'дата', 'single date'],
        alternatives: ['range-calendar', 'date-picker'],
    },
    'card': {
        description: 'Group a heading, content, and actions in a card.',
        aliases: ['карточка', 'панель', 'panel'],
        alternatives: ['item'],
    },
    'carousel': {
        description: 'Browse slides by scrolling or using navigation buttons.',
        aliases: ['карусель', 'слайды', 'slides'],
        alternatives: ['horizontal-scroll'],
    },
    'cascade-select': {
        description: 'Narrow a choice through a series of dependent lists.',
        aliases: ['каскад', 'иерархия', 'cascader', 'tree select'],
        alternatives: ['select', 'combobox'],
    },
    'chart': {
        description: 'Plot numeric data in an accessible SVG chart.',
        aliases: ['график', 'диаграмма', 'graph'],
        alternatives: ['table', 'data-table'],
    },
    'checkbox': {
        description: 'Toggle a choice or show a partially selected group.',
        aliases: ['флажок', 'галочка', 'check'],
        alternatives: ['switch', 'toggle'],
    },
    'clipboard': {
        description: 'Copy text to the system clipboard.',
        aliases: ['копировать', 'буфер', 'copy'],
        alternatives: ['code-block'],
    },
    'code-block': {
        description: 'Display formatted source code with a copy action.',
        aliases: ['код', 'сниппет', 'snippet'],
        alternatives: ['clipboard', 'typography'],
    },
    'collapsible': {
        description: 'Let users expand or collapse a single section.',
        aliases: ['свернуть', 'раскрытие', 'disclosure'],
        alternatives: ['accordion'],
    },
    'color-picker': {
        description: 'Choose a color from a palette, enter HEX, RGB, or HSL values, or open the system picker.',
        aliases: ['цвет', 'палитра', 'пипетка', 'прозрачность', 'color input', 'opacity', 'swatches'],
        alternatives: ['input'],
    },
    'combobox': {
        description: 'Filter options as you type and select one or more values.',
        aliases: ['автодополнение', 'поиск по списку', 'autocomplete', 'multi select'],
        alternatives: ['select', 'command'],
    },
    'command': {
        description: 'Find commands by name and run them from the keyboard.',
        aliases: ['палитра команд', 'команды', 'command palette', 'cmdk'],
        alternatives: ['combobox', 'dropdown-menu'],
    },
    'context-menu': {
        description: 'Open a menu of actions for the selected item.',
        aliases: ['контекстное меню', 'right click'],
        alternatives: ['dropdown-menu', 'menubar'],
    },
    'data-table': {
        description: 'Sort and filter records, then select rows to work with.',
        aliases: ['таблица данных', 'сортировка', 'data grid'],
        alternatives: ['table', 'pagination'],
    },
    'date-picker': {
        description: 'Choose a date from a calendar attached to a field.',
        aliases: ['выбор даты', 'поле даты', 'date input'],
        alternatives: ['calendar', 'range-calendar'],
    },
    'dialog': {
        description: 'Open a modal window that manages keyboard focus.',
        aliases: ['диалог', 'модальное окно', 'modal'],
        alternatives: ['alert-dialog', 'drawer', 'sheet'],
    },
    'drawer': {
        description: 'Slide a panel over the current screen.',
        aliases: ['шторка', 'выдвижная панель', 'bottom sheet'],
        alternatives: ['sheet', 'responsive-overlay'],
    },
    'dropdown-menu': {
        description: 'Open a list of actions from a button.',
        aliases: ['меню действий', 'выпадающее меню', 'actions menu'],
        alternatives: ['navigation-menu', 'popover'],
    },
    'empty': {
        description: 'Explain why a view is empty and offer a next step.',
        aliases: ['нет данных', 'пустое состояние', 'empty state'],
        alternatives: ['skeleton'],
    },
    'field': {
        description: 'Connect a control to its label, help text, and validation message.',
        aliases: ['поле', 'ошибка поля', 'form field'],
        alternatives: ['form', 'label'],
    },
    'file-picker': {
        description: 'Choose files from a system dialog, paste them, or drag them into a drop zone.',
        aliases: ['файл', 'выбор файла', 'dropzone', 'file input', 'upload'],
        alternatives: ['attachment'],
    },
    'form': {
        description: 'Group related fields and show validation feedback.',
        aliases: ['форма', 'валидация', 'validation'],
        alternatives: ['field'],
    },
    'horizontal-scroll': {
        description: 'Let users scroll horizontally through a row of content.',
        aliases: ['горизонтальная прокрутка', 'scroll row'],
        alternatives: ['scroll-area', 'carousel'],
    },
    'hover-card': {
        description: 'Preview details next to an item on hover.',
        aliases: ['предпросмотр', 'наведение', 'preview'],
        alternatives: ['popover', 'tooltip'],
    },
    'image-cropper': {
        description: 'Select and crop a region of an image.',
        aliases: ['обрезка', 'кадрирование', 'crop image'],
        alternatives: ['file-picker', 'aspect-ratio'],
    },
    'input': {
        description: 'Style a native text input on its own or as part of a composite field.',
        aliases: ['ввод', 'текстовое поле', 'text input'],
        alternatives: ['input-group', 'textarea'],
    },
    'input-group': {
        description: 'Align a field with prefixes, units, and inline actions.',
        aliases: ['группа ввода', 'приставка', 'addon', 'prefix', 'suffix'],
        alternatives: ['input', 'field'],
    },
    'input-otp': {
        description: 'Display a verification code in separate slots backed by one native input.',
        aliases: ['одноразовый код', 'код подтверждения', 'pin', 'otp'],
        alternatives: ['input', 'password-input'],
    },
    'item': {
        description: 'Arrange content and secondary actions in a list row.',
        aliases: ['строка списка', 'list item'],
        alternatives: ['card', 'table'],
    },
    'kbd': {
        description: 'Display a key or keyboard shortcut.',
        aliases: ['клавиша', 'горячие клавиши', 'shortcut'],
        alternatives: ['command'],
    },
    'label': {
        description: 'Give a form control a visible label.',
        aliases: ['подпись', 'название поля', 'caption'],
        alternatives: ['field'],
    },
    'load-more': {
        description: 'Let users request the next batch of results.',
        aliases: ['загрузить ещё', 'дозагрузка', 'infinite scroll'],
        alternatives: ['pagination'],
    },
    'marker': {
        description: 'Mark a position or status with a small indicator.',
        aliases: ['маркер', 'точка', 'dot'],
        alternatives: ['badge'],
    },
    'menubar': {
        description: 'Organize keyboard-accessible menus in a single bar.',
        aliases: ['строка меню', 'панель меню', 'menu bar'],
        alternatives: ['navigation-menu', 'toolbar'],
    },
    'message': {
        description: 'Show a message with its author and related actions.',
        aliases: ['сообщение', 'чат', 'chat message'],
        alternatives: ['bubble', 'message-scroller'],
    },
    'message-scroller': {
        description: 'Manage the scroll position as new messages arrive.',
        aliases: ['история сообщений', 'лента', 'chat history'],
        alternatives: ['scroll-area', 'message'],
    },
    'native-select': {
        description: 'Use the built-in browser picker in a native form.',
        aliases: ['нативный список', 'html select'],
        alternatives: ['select', 'combobox'],
    },
    'navigation-menu': {
        description: 'Organize navigation links into expandable sections.',
        aliases: ['навигация', 'меню сайта', 'site navigation'],
        alternatives: ['dropdown-menu', 'tabs'],
    },
    layout: {
        description: 'Compose a page from stacks, responsive grids, surfaces and named slots.',
        aliases: ['grid', 'stack', 'split', 'cluster', 'slots', 'page header', 'filter bar'],
        alternatives: ['app-shell', 'page-panel'],
    },
    'page-panel': {
        description: 'Move filters and details into a drawer or a sheet as their container narrows.',
        aliases: ['responsive filters', 'details', 'adaptive panel', 'fullscreen'],
        alternatives: ['drawer', 'master-detail', 'layout'],
    },
    'dynamic-form': {
        description: 'Build a responsive form from typed fields, validate steps and protect unsaved edits.',
        aliases: ['schema', 'form builder', 'conditional fields', 'repeatable sections'],
        alternatives: ['form', 'questionnaire'],
    },
    'decimal-field': {
        description: 'Edit exact decimal text, constrain precision and choose an optional unit.',
        aliases: ['exact decimal', 'amount', 'precision', 'scale'],
        alternatives: ['number-field', 'input'],
    },
    'number-field': {
        description: 'Enter a number or adjust it in steps within a range.',
        aliases: ['число', 'числовое поле', 'number input', 'spinbutton'],
        alternatives: ['input'],
    },
    'pagination': {
        description: 'Move between pages of results.',
        aliases: ['пагинация', 'страницы', 'pager'],
        alternatives: ['load-more'],
    },
    'password-input': {
        description: 'Mask a password and let users reveal it briefly.',
        aliases: ['пароль', 'показать пароль', 'password'],
        alternatives: ['input'],
    },
    'popover': {
        description: 'Anchor an interactive panel to another element.',
        aliases: ['поповер', 'всплывающая панель', 'popup'],
        alternatives: ['hover-card', 'dialog'],
    },
    'progress': {
        description: 'Show how much of a task is complete.',
        aliases: ['прогресс', 'индикатор прогресса', 'progress bar'],
        alternatives: ['spinner', 'skeleton'],
    },
    'questionnaire': {
        description: 'Collect responses to a series of questions.',
        aliases: ['анкета', 'опрос', 'survey'],
        alternatives: ['form', 'stepper'],
    },
    'radio-group': {
        description: 'Choose one option from a set of visible choices.',
        aliases: ['радиокнопка', 'одиночный выбор', 'radio'],
        alternatives: ['segmented-control', 'select'],
    },
    'range-calendar': {
        description: 'Pick a start and end date on a calendar grid.',
        aliases: ['диапазон дат', 'период', 'date range'],
        alternatives: ['calendar', 'date-picker'],
    },
    'rating': {
        description: 'Display a score or let users submit a rating.',
        aliases: ['оценка', 'звёзды', 'stars'],
        alternatives: ['radio-group'],
    },
    'resizable': {
        description: 'Resize adjacent panels with a pointer or the keyboard.',
        aliases: ['разделение панелей', 'изменение размера', 'splitter'],
        alternatives: ['separator', 'sidebar'],
    },
    'responsive-overlay': {
        description: 'Adapt an overlay to the width of the screen.',
        aliases: ['адаптивная панель', 'мобильный диалог', 'responsive dialog'],
        alternatives: ['drawer', 'popover'],
    },
    'scroll-area': {
        description: 'Keep scrolling inside a region with custom scrollbars.',
        aliases: ['прокрутка', 'полоса прокрутки', 'scrollbar'],
        alternatives: ['horizontal-scroll', 'message-scroller'],
    },
    'segmented-control': {
        description: 'Pick a value from a compact row of options.',
        aliases: ['сегменты', 'переключатель вида', 'segments'],
        alternatives: ['radio-group', 'toggle-group'],
    },
    'select': {
        description: 'Choose a value from a dropdown with optional virtualization for long lists.',
        aliases: ['выпадающий список', 'выбор из списка', 'dropdown'],
        alternatives: ['combobox', 'radio-group'],
    },
    'separator': {
        description: 'Divide adjacent sections with a horizontal or vertical line.',
        aliases: ['разделитель', 'линия', 'divider'],
        alternatives: ['typography'],
    },
    'sheet': {
        description: 'Present content in a panel along the edge of the screen.',
        aliases: ['боковая панель', 'панель сбоку', 'side panel'],
        alternatives: ['drawer', 'dialog'],
    },
    'sidebar': {
        description: 'Put navigation in a side panel that can collapse to save space.',
        aliases: ['боковая навигация', 'сайдбар', 'side navigation'],
        alternatives: ['navigation-menu', 'sheet'],
    },
    'skeleton': {
        description: 'Reserve space for content while it loads.',
        aliases: ['скелетон', 'заглушка', 'placeholder'],
        alternatives: ['spinner', 'progress'],
    },
    'slider': {
        description: 'Adjust a numeric value by moving a handle along a scale.',
        aliases: ['ползунок', 'шкала', 'range input'],
        alternatives: ['number-field', 'rating'],
    },
    'sonner': {
        description: 'Manage a queue of short notifications.',
        aliases: ['очередь уведомлений', 'notifications'],
        alternatives: ['toast', 'alert'],
    },
    'spinner': {
        description: 'Indicate that work is in progress when its duration is unknown.',
        aliases: ['загрузка', 'спиннер', 'loading', 'loader'],
        alternatives: ['progress', 'skeleton'],
    },
    'stepper': {
        description: 'Show the steps in a process and highlight the current one.',
        aliases: ['шаги', 'этапы', 'wizard'],
        alternatives: ['tabs', 'questionnaire'],
    },
    'switch': {
        description: 'Turn a setting on or off.',
        aliases: ['переключатель', 'тумблер', 'on off'],
        alternatives: ['checkbox', 'toggle'],
    },
    'table': {
        description: 'Present rows and columns in a native HTML table.',
        aliases: ['таблица', 'табличные данные', 'grid'],
        alternatives: ['item'],
    },
    'tabs': {
        description: 'Switch between related panels of content.',
        aliases: ['вкладки', 'табы', 'tab list'],
        alternatives: ['accordion', 'segmented-control'],
    },
    'textarea': {
        description: 'Edit multiple lines of text in a native field.',
        aliases: ['многострочное поле', 'текстовая область', 'multiline'],
        alternatives: ['input'],
    },
    'time-input': {
        description: 'Enter a time in a native field with configurable limits and intervals.',
        aliases: ['время', 'часы', 'time picker'],
        alternatives: ['date-picker'],
    },
    'toast': {
        description: 'Show a brief notification with an optional action.',
        aliases: ['тост', 'всплывающее уведомление', 'snackbar'],
        alternatives: ['sonner', 'alert'],
    },
    'toggle': {
        description: 'Switch a button between pressed and unpressed states.',
        aliases: ['кнопка переключатель', 'pressed button'],
        alternatives: ['switch', 'toggle-group'],
    },
    'toggle-group': {
        description: 'Group toggle buttons and allow one or more active choices.',
        aliases: ['группа переключателей', 'multiple toggle'],
        alternatives: ['button-group', 'segmented-control'],
    },
    'token-input': {
        description: 'Turn typed values into a collection of editable tags.',
        aliases: ['теги', 'метки', 'tags', 'chips'],
        alternatives: ['combobox'],
    },
    'toolbar': {
        description: 'Group tools and commands with keyboard navigation.',
        aliases: ['панель инструментов', 'панель действий', 'tools'],
        alternatives: ['button-group'],
    },
    'tooltip': {
        description: 'Show a short hint when an element receives focus or the pointer hovers over it.',
        aliases: ['подсказка', 'хинт', 'hint'],
        alternatives: ['hover-card', 'popover'],
    },
    'trace': {
        description: 'Display the stages of a task and the status of each stage.',
        aliases: ['трассировка', 'шаги выполнения', 'execution trace'],
        alternatives: ['stepper'],
    },
    'tree': {
        description: 'Explore and select items in an expandable hierarchy.',
        aliases: ['дерево', 'иерархический список', 'tree view'],
        alternatives: ['cascade-select', 'accordion'],
    },
    'typography': {
        description: 'Set a consistent hierarchy for headings, paragraphs, and lists.',
        aliases: ['типографика', 'текст', 'заголовок', 'prose'],
        alternatives: ['label'],
    },
};

/**
 * Requires explicit metadata for each family when generating the catalog.
 * @param {string} name Public component name from the installation path.
 * @returns {ComponentDiscovery} Description, aliases, and related families.
 */
export function discoveryFor(name) {
    if (!Object.hasOwn(components, name)) {
        throw new Error('Missing search metadata for ' + name);
    }
    return components[name];
}
