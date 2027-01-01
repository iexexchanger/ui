// Generated from live examples by tools/build-docs.mjs.
import type { ComponentCatalogEntry } from './demo/catalog';
export const COMPONENT_CATALOG: readonly ComponentCatalogEntry[] = [
  {
    "name": "accordion",
    "title": "Accordion",
    "description": "Open one section at a time, or close the active section to collapse the entire list.",
    "selectors": [
      "ui-accordion",
      "ui-accordion-item",
      "ui-accordion-trigger",
      "ui-accordion-content"
    ],
    "aliases": [
      "аккордеон",
      "панели",
      "faq"
    ],
    "alternatives": [
      "collapsible",
      "tabs"
    ],
    "section": "data-display",
    "parts": 4,
    "referenceAsset": "reference/accordion.423c1f333313f6a6.json",
    "sourceAsset": "examples/accordion-preview.886f12331646dfe7.txt"
  },
  {
    "name": "alert",
    "title": "Alert",
    "description": "Show a payment result, link to more details, or let users dismiss a notice.",
    "selectors": [
      "ui-alert",
      "[uiAlertIcon]",
      "ui-alert-title",
      "ui-alert-description",
      "ui-alert-action"
    ],
    "aliases": [
      "уведомление",
      "предупреждение",
      "notice"
    ],
    "alternatives": [
      "alert-dialog",
      "toast"
    ],
    "section": "foundations",
    "parts": 5,
    "referenceAsset": "reference/alert.8f59f86527589175.json",
    "sourceAsset": "examples/alert-preview.115e41f3f8cf3e10.txt"
  },
  {
    "name": "alert-dialog",
    "title": "Alert Dialog",
    "description": "Confirm a deletion or keep the dialog open while settings are saved.",
    "selectors": [
      "ui-alert-dialog",
      "ui-alert-dialog-trigger",
      "ui-alert-dialog-title",
      "ui-alert-dialog-description",
      "ui-alert-dialog-content",
      "ui-alert-dialog-header",
      "ui-alert-dialog-footer",
      "ui-alert-dialog-body",
      "button[uiAlertDialogAction]",
      "button[uiAlertDialogCancel]",
      "ui-alert-dialog-media",
      "[uiAlertDialogMedia]"
    ],
    "aliases": [
      "подтверждение",
      "confirm",
      "popconfirm"
    ],
    "alternatives": [
      "dialog",
      "alert"
    ],
    "section": "overlays",
    "parts": 11,
    "referenceAsset": "reference/alert-dialog.a40beadf1fe036ef.json",
    "sourceAsset": "examples/alert-dialog-examples.5833cbf53bae7a02.txt"
  },
  {
    "name": "app-shell",
    "title": "App Shell",
    "description": "Move one set of destinations from a bottom bar to a rail or a full sidebar.",
    "selectors": [
      "ui-bottom-navigation",
      "ui-navigation-rail",
      "ui-shell-navigation",
      "ui-app-shell",
      "ui-mobile-header",
      "ui-action-bar",
      "ui-sticky-actions",
      "button[uiFloatingActionButton]"
    ],
    "aliases": [
      "bottom bar",
      "navigation rail"
    ],
    "alternatives": [
      "sidebar"
    ],
    "section": "data-display",
    "parts": 5,
    "referenceAsset": "reference/app-shell.1573e51af19e17ef.json",
    "sourceAsset": "examples/app-shell-examples.3700cadd08cf918b.txt"
  },
  {
    "name": "aspect-ratio",
    "title": "Aspect Ratio",
    "description": "Switch between 16:9, square, and portrait frames to see how much space each reserves.",
    "selectors": [
      "ui-aspect-ratio"
    ],
    "aliases": [
      "пропорции",
      "соотношение сторон",
      "ratio"
    ],
    "alternatives": [
      "image-cropper"
    ],
    "section": "foundations",
    "parts": 1,
    "referenceAsset": "reference/aspect-ratio.8088d364a3a33e56.json",
    "sourceAsset": "examples/aspect-ratio-examples.3837b2c83822c269.txt"
  },
  {
    "name": "attachment",
    "title": "Attachment",
    "description": "Track a PDF upload, simulate a failure, and retry or remove the file.",
    "selectors": [
      "ui-attachment",
      "[uiAttachment]",
      "button[uiAttachmentAction]",
      "ui-attachment-preview",
      "a[uiAttachmentTrigger]",
      "button[uiAttachmentTrigger]",
      "ui-attachment-group",
      "div[uiAttachmentGroup]",
      "ui-attachment-media",
      "[uiAttachmentMedia]",
      "ui-attachment-content",
      "[uiAttachmentContent]",
      "ui-attachment-title",
      "[uiAttachmentTitle]",
      "ui-attachment-description",
      "[uiAttachmentDescription]",
      "ui-attachment-actions",
      "[uiAttachmentActions]"
    ],
    "aliases": [
      "вложение",
      "прикрепить",
      "attachment preview"
    ],
    "alternatives": [
      "file-picker"
    ],
    "section": "data-display",
    "parts": 10,
    "referenceAsset": "reference/attachment.d8e291cc13b00efc.json",
    "sourceAsset": "examples/attachment-preview.0f371716ba2cce10.txt"
  },
  {
    "name": "avatar",
    "title": "Avatar",
    "description": "Show a profile photo with a status badge, then try initials when the photo fails to load.",
    "selectors": [
      "ui-avatar",
      "ui-avatar-image",
      "ui-avatar-fallback",
      "ui-avatar-badge",
      "ui-avatar-group",
      "ui-avatar-group-count"
    ],
    "aliases": [
      "аватар",
      "фотография",
      "initials"
    ],
    "alternatives": [
      "badge"
    ],
    "section": "foundations",
    "parts": 6,
    "referenceAsset": "reference/avatar.e70673710c81c2bb.json",
    "sourceAsset": "examples/avatar-preview.e9c0769f5938ab21.txt"
  },
  {
    "name": "badge",
    "title": "Badge",
    "description": "Compare status badges with icons, links, loading indicators, and custom colors.",
    "selectors": [
      "ui-badge",
      "[uiBadge]"
    ],
    "aliases": [
      "статус",
      "бейдж",
      "tag"
    ],
    "alternatives": [
      "marker",
      "alert"
    ],
    "section": "foundations",
    "parts": 1,
    "referenceAsset": "reference/badge.dae1ca00b53dd3cf.json",
    "sourceAsset": "examples/badge-preview.667b7af66e1e1c6d.txt"
  },
  {
    "name": "breadcrumb",
    "title": "Breadcrumb",
    "description": "Expand a shortened trail and follow a link back to a parent page.",
    "selectors": [
      "ui-breadcrumb"
    ],
    "aliases": [
      "хлебные крошки",
      "путь",
      "breadcrumbs"
    ],
    "alternatives": [
      "navigation-menu"
    ],
    "section": "data-display",
    "parts": 1,
    "referenceAsset": "reference/breadcrumb.420b43c7a281c379.json",
    "sourceAsset": "examples/breadcrumb-examples.272111879651d9f8.txt"
  },
  {
    "name": "bubble",
    "title": "Bubble",
    "description": "Compare seven message styles and see how bubbles align in right-to-left text.",
    "selectors": [
      "ui-bubble-content",
      "[uiBubbleContent]",
      "ui-bubble-group",
      "[uiBubbleGroup]",
      "ui-bubble-reactions",
      "[uiBubbleReactions]",
      "ui-bubble",
      "[uiBubble]"
    ],
    "aliases": [
      "облако",
      "реплика",
      "chat bubble"
    ],
    "alternatives": [
      "message"
    ],
    "section": "data-display",
    "parts": 4,
    "referenceAsset": "reference/bubble.40558c729f7647bd.json",
    "sourceAsset": "examples/bubble-examples.18be73a0d0629cda.txt"
  },
  {
    "name": "button",
    "title": "Button",
    "description": "Compare button sizes and icons, then try a loading button that keeps keyboard focus.",
    "selectors": [
      "button[uiButton]",
      "a[uiButton]",
      "div[uiButton]",
      "span[uiButton]"
    ],
    "aliases": [
      "кнопка",
      "действие",
      "action"
    ],
    "alternatives": [
      "button-group",
      "toggle"
    ],
    "section": "foundations",
    "parts": 1,
    "referenceAsset": "reference/button.7f66d0a9a0704381.json",
    "sourceAsset": "examples/button-preview.bfe908fb86025252.txt"
  },
  {
    "name": "button-group",
    "title": "Button Group",
    "description": "Group related actions, pair an amount with its currency, or stack zoom controls vertically.",
    "selectors": [
      "ui-button-group",
      "[uiButtonGroup]",
      "ui-button-group-separator",
      "ui-button-group-text",
      "[uiButtonGroupText]"
    ],
    "aliases": [
      "группа кнопок",
      "split button"
    ],
    "alternatives": [
      "toolbar",
      "toggle-group"
    ],
    "section": "foundations",
    "parts": 3,
    "referenceAsset": "reference/button-group.bec49a7d96f75557.json",
    "sourceAsset": "examples/button-group-preview.5f517386a10027b9.txt"
  },
  {
    "name": "calendar",
    "title": "Calendar",
    "description": "Pick one date, several dates, or a range. Compare prices right on the calendar.",
    "selectors": [
      "ng-template[uiCalendarDay]",
      "ui-calendar"
    ],
    "aliases": [
      "календарь",
      "дата",
      "single date"
    ],
    "alternatives": [
      "range-calendar",
      "date-picker"
    ],
    "section": "forms",
    "parts": 2,
    "referenceAsset": "reference/calendar.547d9c4d8afd5dcb.json",
    "sourceAsset": "examples/calendar-preview.fff6ee077ef2cffb.txt"
  },
  {
    "name": "card",
    "title": "Card",
    "description": "Adjust the spacing in a card or use it to group a sign-in form and its actions.",
    "selectors": [
      "ui-card",
      "[uiCard]",
      "ui-card-header",
      "[uiCardHeader]",
      "ui-card-title",
      "[uiCardTitle]",
      "ui-card-description",
      "[uiCardDescription]",
      "ui-card-action",
      "[uiCardAction]",
      "ui-card-content",
      "[uiCardContent]",
      "ui-card-footer",
      "[uiCardFooter]"
    ],
    "aliases": [
      "карточка",
      "панель",
      "panel"
    ],
    "alternatives": [
      "item"
    ],
    "section": "foundations",
    "parts": 7,
    "referenceAsset": "reference/card.999f113ff7653901.json",
    "sourceAsset": "examples/card-preview.9564fbda8c2ccf6f.txt"
  },
  {
    "name": "carousel",
    "title": "Carousel",
    "description": "Drag, swipe or use the arrow keys to move between slides.",
    "selectors": [
      "ui-carousel",
      "ui-carousel-content",
      "ui-carousel-item",
      "ui-carousel-previous",
      "ui-carousel-next"
    ],
    "aliases": [
      "карусель",
      "слайды",
      "slides"
    ],
    "alternatives": [
      "horizontal-scroll"
    ],
    "section": "data-display",
    "parts": 5,
    "referenceAsset": "reference/carousel.72f5cde3c819aa51.json",
    "sourceAsset": "examples/carousel-examples.8ca703867241bc1a.txt"
  },
  {
    "name": "cascade-select",
    "title": "Cascade Select",
    "description": "Choose Cards or Crypto, then pick a payout method from that category.",
    "selectors": [
      "ui-cascade-select"
    ],
    "aliases": [
      "каскад",
      "иерархия",
      "cascader",
      "tree select"
    ],
    "alternatives": [
      "select",
      "combobox"
    ],
    "section": "forms",
    "parts": 1,
    "referenceAsset": "reference/cascade-select.60154af3b4b8f58a.json",
    "sourceAsset": "examples/cascade-select-examples.af1a7d9db8ea6846.txt"
  },
  {
    "name": "chart",
    "title": "Chart",
    "description": "Compare trends and proportions across 70 examples. Explore values with the keyboard or open the data table.",
    "selectors": [
      "ui-chart"
    ],
    "aliases": [
      "график",
      "диаграмма",
      "graph"
    ],
    "alternatives": [
      "table",
      "data-table"
    ],
    "section": "data-display",
    "parts": 1,
    "referenceAsset": "reference/chart.4f87393b5308d627.json",
    "sourceAsset": "examples/chart-preview.ba58ab2580c3e4c0.txt"
  },
  {
    "name": "checkbox",
    "title": "Checkbox",
    "description": "Select individual rows and watch the header checkbox reflect a partial selection.",
    "selectors": [
      "ui-checkbox"
    ],
    "aliases": [
      "флажок",
      "галочка",
      "check"
    ],
    "alternatives": [
      "switch",
      "toggle"
    ],
    "section": "forms",
    "parts": 1,
    "referenceAsset": "reference/checkbox.467a28e14441599f.json",
    "sourceAsset": "examples/checkbox-preview.6651a62d32cd8454.txt"
  },
  {
    "name": "clipboard",
    "title": "Clipboard",
    "description": "Copy a CLI command and get confirmation when the clipboard updates.",
    "selectors": [
      "ui-clipboard"
    ],
    "aliases": [
      "копировать",
      "буфер",
      "copy"
    ],
    "alternatives": [
      "code-block"
    ],
    "section": "foundations",
    "parts": 1,
    "referenceAsset": "reference/clipboard.1b56a53f3c0827eb.json",
    "sourceAsset": "examples/clipboard-preview.2eca2b970fe0ac9b.txt"
  },
  {
    "name": "code-block",
    "title": "Code Block",
    "description": "Review added and removed lines, expand the snippet, or copy the entire file.",
    "selectors": [
      "[uiCodeBlockHeader]",
      "[uiCodeBlockActions]",
      "[uiCodeBlockFooter]",
      "ui-code-block"
    ],
    "aliases": [
      "код",
      "сниппет",
      "snippet"
    ],
    "alternatives": [
      "clipboard",
      "typography"
    ],
    "section": "data-display",
    "parts": 4,
    "referenceAsset": "reference/code-block.7d82eb8ce89238c3.json",
    "sourceAsset": "examples/code-block-preview.de3c00d67989b943.txt"
  },
  {
    "name": "collapsible",
    "title": "Collapsible",
    "description": "Expand an order summary, reveal settings, or browse a nested file tree.",
    "selectors": [
      "ui-collapsible",
      "[uiCollapsible]",
      "[uiCollapsibleTrigger]",
      "ui-collapsible-content",
      "[uiCollapsibleContent]"
    ],
    "aliases": [
      "свернуть",
      "раскрытие",
      "disclosure"
    ],
    "alternatives": [
      "accordion"
    ],
    "section": "data-display",
    "parts": 3,
    "referenceAsset": "reference/collapsible.7a23afd158c01f79.json",
    "sourceAsset": "examples/collapsible-preview.aaadccc945033976.txt"
  },
  {
    "name": "color-picker",
    "title": "Color Picker",
    "description": "Choose a color with swatches, sliders or editable HEX, RGB and HSL values.",
    "selectors": [
      "input[uiColorPicker][type=color]",
      "ui-color-picker"
    ],
    "aliases": [
      "цвет",
      "палитра",
      "пипетка",
      "прозрачность",
      "color input",
      "opacity",
      "swatches"
    ],
    "alternatives": [
      "input"
    ],
    "section": "forms",
    "parts": 2,
    "referenceAsset": "reference/color-picker.9041120be3d7cf8f.json",
    "sourceAsset": "examples/color-picker-examples.61000c0f779e6248.txt"
  },
  {
    "name": "combobox",
    "title": "Combobox",
    "description": "Search for a framework, select several as chips, or filter options inside the dropdown.",
    "selectors": [
      "ui-combobox",
      "ui-combobox-input",
      "ui-combobox-content",
      "ui-combobox-label",
      "ui-combobox-group",
      "ui-combobox-item",
      "ui-combobox-list",
      "ui-combobox-empty",
      "ui-combobox-separator",
      "ui-combobox-chips",
      "ui-combobox-value",
      "ui-combobox-chip",
      "ui-combobox-chips-input",
      "ui-combobox-trigger",
      "ui-combobox-clear"
    ],
    "aliases": [
      "автодополнение",
      "поиск по списку",
      "autocomplete",
      "multi select"
    ],
    "alternatives": [
      "select",
      "command"
    ],
    "section": "forms",
    "parts": 15,
    "referenceAsset": "reference/combobox.feffc1ddff520324.json",
    "sourceAsset": "examples/combobox-examples.05c0690f12faae85.txt"
  },
  {
    "name": "command",
    "title": "Command",
    "description": "Filter commands as you type, move with the arrow keys, and press Enter to choose one.",
    "selectors": [
      "ui-command",
      "ui-command-input",
      "ui-command-group",
      "ui-command-item",
      "ui-command-list",
      "ui-command-empty",
      "ui-command-separator",
      "ui-command-shortcut"
    ],
    "aliases": [
      "палитра команд",
      "команды",
      "command palette",
      "cmdk"
    ],
    "alternatives": [
      "combobox",
      "dropdown-menu"
    ],
    "section": "data-display",
    "parts": 8,
    "referenceAsset": "reference/command.c6bec114727d4d46.json",
    "sourceAsset": "examples/command-preview.817f0341603df58d.txt"
  },
  {
    "name": "connectivity",
    "title": "Connectivity",
    "description": "Show browser connectivity changes and offer a manual retry when offline.",
    "selectors": [
      "ui-connectivity-banner",
      "ui-offline-indicator"
    ],
    "aliases": [
      "offline indicator",
      "online status"
    ],
    "alternatives": [
      "alert"
    ],
    "section": "data-display",
    "parts": 1,
    "referenceAsset": "reference/connectivity.6e8fa56309c36878.json",
    "sourceAsset": "examples/connectivity-examples.4c583cb11c9eb7cc.txt"
  },
  {
    "name": "context-menu",
    "title": "Context Menu",
    "description": "Right-click, press and hold, or use Shift + F10 to open a menu of actions.",
    "selectors": [
      "ui-context-menu",
      "[uiContextMenuTrigger]"
    ],
    "aliases": [
      "контекстное меню",
      "right click"
    ],
    "alternatives": [
      "dropdown-menu",
      "menubar"
    ],
    "section": "overlays",
    "parts": 2,
    "referenceAsset": "reference/context-menu.4704d08e9aca1fc3.json",
    "sourceAsset": "examples/context-menu-preview.ebb4c4534041e0ce.txt"
  },
  {
    "name": "data-table",
    "title": "Data Table",
    "description": "Sort, filter and select rows. Resize, pin or hide columns and switch between pages and virtual scrolling.",
    "selectors": [
      "ui-data-table"
    ],
    "aliases": [
      "таблица данных",
      "сортировка",
      "data grid"
    ],
    "alternatives": [
      "table",
      "pagination"
    ],
    "section": "data-display",
    "parts": 1,
    "referenceAsset": "reference/data-table.068cedf291c443b2.json",
    "sourceAsset": "examples/data-table-preview.bb0e38d049fb56ec.txt"
  },
  {
    "name": "date-picker",
    "title": "Date Picker",
    "description": "Choose a date range, set a time, or type a phrase like next Friday.",
    "selectors": [
      "ui-date-picker",
      "ui-date-time-range"
    ],
    "aliases": [
      "выбор даты",
      "поле даты",
      "date input"
    ],
    "alternatives": [
      "calendar",
      "range-calendar"
    ],
    "section": "forms",
    "parts": 2,
    "referenceAsset": "reference/date-picker.8009c4a6db818114.json",
    "sourceAsset": "examples/date-picker-preview.d511d9aaf58f1381.txt"
  },
  {
    "name": "decimal-field",
    "title": "Decimal Field",
    "description": "Preserve up to 18 fractional places and compare a draft with its submitted value.",
    "selectors": [
      "ui-decimal-field",
      "ui-amount-field"
    ],
    "aliases": [
      "exact decimal",
      "amount",
      "precision",
      "scale"
    ],
    "alternatives": [
      "number-field",
      "input"
    ],
    "section": "forms",
    "parts": 2,
    "referenceAsset": "reference/decimal-field.2bd658df7fc33ccb.json",
    "sourceAsset": "examples/decimal-field-preview.5762aec943ec2088.txt"
  },
  {
    "name": "dialog",
    "title": "Dialog",
    "description": "Edit a profile, choose how to close the dialog, or keep actions visible as you scroll.",
    "selectors": [
      "ui-dialog",
      "[uiDialogTrigger]",
      "[uiDialogClose]",
      "ui-dialog-scrollable",
      "ui-dialog-content",
      "ui-dialog-header",
      "ui-dialog-footer",
      "ui-dialog-title",
      "ui-dialog-description",
      "ui-dialog-overlay-container"
    ],
    "aliases": [
      "диалог",
      "модальное окно",
      "modal"
    ],
    "alternatives": [
      "alert-dialog",
      "drawer",
      "sheet"
    ],
    "section": "overlays",
    "parts": 10,
    "referenceAsset": "reference/dialog.9465da2b9ff2cab9.json",
    "sourceAsset": "examples/dialog-preview.b1c45150a3860274.txt"
  },
  {
    "name": "drawer",
    "title": "Drawer",
    "description": "Choose a delivery time in a side panel on desktop or a bottom drawer on mobile.",
    "selectors": [
      "ui-drawer",
      "[uiDrawerTrigger]",
      "[uiDrawerClose]",
      "ui-drawer-scrollable",
      "ui-drawer-portal",
      "ui-drawer-overlay",
      "[uiDrawerOverlay]",
      "ui-drawer-swipe-handle",
      "[uiDrawerSwipeHandle]",
      "ui-drawer-content",
      "ui-drawer-header",
      "ui-drawer-footer",
      "ui-drawer-title",
      "ui-drawer-description",
      "ui-action-sheet",
      "ui-filter-sheet"
    ],
    "aliases": [
      "шторка",
      "выдвижная панель",
      "bottom sheet"
    ],
    "alternatives": [
      "sheet",
      "responsive-overlay"
    ],
    "section": "overlays",
    "parts": 14,
    "referenceAsset": "reference/drawer.bc26077340f7e8c6.json",
    "sourceAsset": "examples/drawer-examples.994074d000232f01.txt"
  },
  {
    "name": "dropdown-menu",
    "title": "Dropdown Menu",
    "description": "Toggle menu items, explore nested submenus, or type to jump to an action.",
    "selectors": [
      "ui-dropdown-menu",
      "[uiDropdownMenuTrigger]",
      "ui-dropdown-menu-content",
      "ui-dropdown-menu-portal",
      "ui-dropdown-menu-group",
      "ui-dropdown-menu-label",
      "ui-dropdown-menu-separator",
      "ui-dropdown-menu-shortcut",
      "ui-dropdown-menu-item",
      "ui-dropdown-menu-checkbox-item",
      "ui-dropdown-menu-radio-group",
      "ui-dropdown-menu-radio-item",
      "ui-dropdown-menu-sub",
      "ui-dropdown-menu-sub-trigger",
      "ui-dropdown-menu-sub-content"
    ],
    "aliases": [
      "меню действий",
      "выпадающее меню",
      "actions menu"
    ],
    "alternatives": [
      "navigation-menu",
      "popover"
    ],
    "section": "overlays",
    "parts": 15,
    "referenceAsset": "reference/dropdown-menu.604833f820fff3db.json",
    "sourceAsset": "examples/dropdown-menu-examples.efbdc1157b7229e2.txt"
  },
  {
    "name": "dynamic-form",
    "title": "Dynamic Form",
    "description": "Edit an invitation, add a guest and try closing the dialog before submitting.",
    "selectors": [
      "ui-dynamic-form"
    ],
    "aliases": [
      "schema",
      "form builder",
      "conditional fields",
      "repeatable sections"
    ],
    "alternatives": [
      "form",
      "questionnaire"
    ],
    "section": "forms",
    "parts": 1,
    "referenceAsset": "reference/dynamic-form.bb4e8f6be383f00e.json",
    "sourceAsset": "examples/dynamic-form-preview.6ae58bf5503814f4.txt"
  },
  {
    "name": "empty",
    "title": "Empty",
    "description": "Help users create their first project or upload a file when storage is empty.",
    "selectors": [
      "ui-empty",
      "ui-empty-header",
      "ui-empty-media",
      "ui-empty-title",
      "ui-empty-description",
      "ui-empty-content"
    ],
    "aliases": [
      "нет данных",
      "пустое состояние",
      "empty state"
    ],
    "alternatives": [
      "skeleton"
    ],
    "section": "data-display",
    "parts": 6,
    "referenceAsset": "reference/empty.cb755e46685142e7.json",
    "sourceAsset": "examples/empty-preview.b30c46dee69fdee3.txt"
  },
  {
    "name": "field",
    "title": "Field",
    "description": "Connect labels, hints, and validation errors to a profile form with Signal Forms.",
    "selectors": [
      "ui-field",
      "ui-field-content",
      "ui-field-group",
      "fieldset[uiFieldSet]",
      "legend[uiFieldLegend]",
      "label[uiFieldLabel]",
      "ui-field-title",
      "ui-field-description",
      "ui-field-separator",
      "ui-field-error"
    ],
    "aliases": [
      "поле",
      "ошибка поля",
      "form field"
    ],
    "alternatives": [
      "form",
      "label"
    ],
    "section": "forms",
    "parts": 10,
    "referenceAsset": "reference/field.5f51fc0138788914.json",
    "sourceAsset": "examples/field-examples.8bf557ebe1f0551b.txt"
  },
  {
    "name": "file-picker",
    "title": "File Picker",
    "description": "Choose, drop or paste text files. Files stay on this device.",
    "selectors": [
      "[uiFilePicker]"
    ],
    "aliases": [
      "файл",
      "выбор файла",
      "dropzone",
      "file input",
      "upload"
    ],
    "alternatives": [
      "attachment"
    ],
    "section": "forms",
    "parts": 1,
    "referenceAsset": "reference/file-picker.1361eaf482aa20b8.json",
    "sourceAsset": "examples/file-picker-examples.252054fe0b51ca62.txt"
  },
  {
    "name": "form",
    "title": "Form",
    "description": "Show a support email field with help text and a validation error supplied by the form.",
    "selectors": [
      "ui-form-field",
      "ui-form",
      "[uiFormControl]",
      "ui-form-item",
      "label[uiFormLabel]",
      "ui-form-control",
      "ui-form-description",
      "ui-form-message",
      "ui-form-error-summary",
      "fieldset[uiConditionalSection]",
      "ng-template[uiRepeatRow]",
      "ui-form-repeat",
      "ui-form-step",
      "form[uiAdaptiveForm]"
    ],
    "aliases": [
      "форма",
      "валидация",
      "validation"
    ],
    "alternatives": [
      "field"
    ],
    "section": "forms",
    "parts": 14,
    "referenceAsset": "reference/form.c2b7a01b0c5989c7.json",
    "sourceAsset": "examples/form-examples.bb95907414dfa93d.txt"
  },
  {
    "name": "horizontal-scroll",
    "title": "Horizontal Scroll",
    "description": "Move through a row of buttons with the keyboard or page through it with the arrows.",
    "selectors": [
      "ui-horizontal-scroll"
    ],
    "aliases": [
      "горизонтальная прокрутка",
      "scroll row"
    ],
    "alternatives": [
      "scroll-area",
      "carousel"
    ],
    "section": "data-display",
    "parts": 1,
    "referenceAsset": "reference/horizontal-scroll.60c44217d8e8e504.json",
    "sourceAsset": "examples/horizontal-scroll-examples.4d736888ee2826ec.txt"
  },
  {
    "name": "hover-card",
    "title": "Hover Card",
    "description": "Hover over a profile link to preview its details without leaving the page.",
    "selectors": [
      "ui-hover-card",
      "[uiHoverCardTrigger]",
      "ui-hover-card-content"
    ],
    "aliases": [
      "предпросмотр",
      "наведение",
      "preview"
    ],
    "alternatives": [
      "popover",
      "tooltip"
    ],
    "section": "overlays",
    "parts": 3,
    "referenceAsset": "reference/hover-card.a6054fa1f3f1b9ba.json",
    "sourceAsset": "examples/hover-card-examples.56cc0bf161b74d16.txt"
  },
  {
    "name": "image-cropper",
    "title": "Image Cropper",
    "description": "Move and zoom the image, then create a PNG from the visible area.",
    "selectors": [
      "ui-image-cropper"
    ],
    "aliases": [
      "обрезка",
      "кадрирование",
      "crop image"
    ],
    "alternatives": [
      "file-picker",
      "aspect-ratio"
    ],
    "section": "forms",
    "parts": 1,
    "referenceAsset": "reference/image-cropper.3eb54a6ad00bcb04.json",
    "sourceAsset": "examples/image-cropper-examples.3ba10c172a4c9e8c.txt"
  },
  {
    "name": "input",
    "title": "Input",
    "description": "Try native input types, clear a field, or validate a contact form.",
    "selectors": [
      "input[uiInput]",
      "ui-text-input",
      "input[uiInputMask]"
    ],
    "aliases": [
      "ввод",
      "текстовое поле",
      "text input"
    ],
    "alternatives": [
      "input-group",
      "textarea"
    ],
    "section": "forms",
    "parts": 3,
    "referenceAsset": "reference/input.53fbea2eeec5a515.json",
    "sourceAsset": "examples/input-preview.6e3c69ef4160df7e.txt"
  },
  {
    "name": "input-group",
    "title": "Input Group",
    "description": "Add icons, text, or buttons beside an input or above and below a multiline field.",
    "selectors": [
      "ui-input-group",
      "[uiInputGroup]",
      "ui-input-group-addon",
      "[uiInputGroupAddon]",
      "ui-input-group-text",
      "[uiInputGroupText]",
      "input[uiInputGroupInput]",
      "textarea[uiInputGroupTextarea]",
      "button[uiInputGroupButton]",
      "a[uiInputGroupButton]"
    ],
    "aliases": [
      "группа ввода",
      "приставка",
      "addon",
      "prefix",
      "suffix"
    ],
    "alternatives": [
      "input",
      "field"
    ],
    "section": "forms",
    "parts": 6,
    "referenceAsset": "reference/input-group.aff1e13568e8d920.json",
    "sourceAsset": "examples/input-group-examples.899a9999fa36b636.txt"
  },
  {
    "name": "input-otp",
    "title": "Input OTP",
    "description": "Enter a six-digit code in two groups of three.",
    "selectors": [
      "ui-input-otp",
      "ui-input-otp-group",
      "ui-input-otp-slot",
      "ui-input-otp-separator"
    ],
    "aliases": [
      "одноразовый код",
      "код подтверждения",
      "pin",
      "otp"
    ],
    "alternatives": [
      "input",
      "password-input"
    ],
    "section": "forms",
    "parts": 4,
    "referenceAsset": "reference/input-otp.71ebd4ea7b2ebc3d.json",
    "sourceAsset": "examples/input-otp-examples.12eca6b86efce7f3.txt"
  },
  {
    "name": "item",
    "title": "Item",
    "description": "Pair an order summary with a status badge and action, or make the entire row a button.",
    "selectors": [
      "ui-item",
      "a[uiItem]",
      "button[uiItem]",
      "div[uiItem]",
      "li[uiItem]",
      "ui-item-group",
      "ui-item-separator",
      "ui-item-header",
      "ui-item-footer",
      "ui-item-content",
      "ui-item-actions",
      "ui-item-media",
      "ui-item-title",
      "ui-item-description"
    ],
    "aliases": [
      "строка списка",
      "list item"
    ],
    "alternatives": [
      "card",
      "table"
    ],
    "section": "data-display",
    "parts": 10,
    "referenceAsset": "reference/item.d0c18689e8c96829.json",
    "sourceAsset": "examples/item-examples.cb8d758cead0d6d3.txt"
  },
  {
    "name": "kbd",
    "title": "Kbd",
    "description": "Show keyboard shortcuts like ⌘ K and Shift + Enter with a separate label for each key.",
    "selectors": [
      "ui-kbd",
      "ui-kbd-group"
    ],
    "aliases": [
      "клавиша",
      "горячие клавиши",
      "shortcut"
    ],
    "alternatives": [
      "command"
    ],
    "section": "foundations",
    "parts": 2,
    "referenceAsset": "reference/kbd.798c54d31a6964be.json",
    "sourceAsset": "examples/kbd-preview.ca7db912fb35c378.txt"
  },
  {
    "name": "label",
    "title": "Label",
    "description": "Click a label to focus its field or toggle a checkbox. Compare disabled controls.",
    "selectors": [
      "label[uiLabel]"
    ],
    "aliases": [
      "подпись",
      "название поля",
      "caption"
    ],
    "alternatives": [
      "field"
    ],
    "section": "forms",
    "parts": 1,
    "referenceAsset": "reference/label.1fdb26afd29a9812.json",
    "sourceAsset": "examples/label-preview.9b77eba35ee7690d.txt"
  },
  {
    "name": "layout",
    "title": "Layout",
    "description": "Filter the review queue or resize the page to see the grid adapt to its available width.",
    "selectors": [
      "ui-stack",
      "ui-grid",
      "ui-split",
      "ui-flex",
      "ui-container",
      "ui-section",
      "ui-cluster",
      "ui-surface",
      "ng-template[uiSlot]",
      "ui-page",
      "ui-page-header",
      "ui-page-content",
      "ui-page-footer",
      "ui-filter-bar"
    ],
    "aliases": [
      "grid",
      "stack",
      "split",
      "cluster",
      "slots",
      "page header",
      "filter bar"
    ],
    "alternatives": [
      "app-shell",
      "page-panel"
    ],
    "section": "data-display",
    "parts": 14,
    "referenceAsset": "reference/layout.9cea8370c0f1163e.json",
    "sourceAsset": "examples/layout-preview.2cdab886af5a12d2.txt"
  },
  {
    "name": "load-more",
    "title": "Load More",
    "description": "Click “Load more” to count requests. The loading button ignores extra clicks.",
    "selectors": [
      "ui-load-more",
      "ui-resource-view"
    ],
    "aliases": [
      "загрузить ещё",
      "дозагрузка",
      "infinite scroll"
    ],
    "alternatives": [
      "pagination"
    ],
    "section": "data-display",
    "parts": 2,
    "referenceAsset": "reference/load-more.3244616f9018731e.json",
    "sourceAsset": "examples/load-more-examples.3c320253b4c968ba.txt"
  },
  {
    "name": "marker",
    "title": "Marker",
    "description": "Mark a new day in a feed, report a sync in progress, or show a completed deployment.",
    "selectors": [
      "ui-marker",
      "[uiMarker]",
      "ui-marker-icon",
      "[uiMarkerIcon]",
      "ui-marker-content",
      "[uiMarkerContent]"
    ],
    "aliases": [
      "маркер",
      "точка",
      "dot"
    ],
    "alternatives": [
      "badge"
    ],
    "section": "data-display",
    "parts": 3,
    "referenceAsset": "reference/marker.886e20c8e8fb0f2e.json",
    "sourceAsset": "examples/marker-examples.1a1ef44b8531de80.txt"
  },
  {
    "name": "master-detail",
    "title": "Master Detail",
    "description": "Keep the same selection and editor when a two-pane view narrows.",
    "selectors": [
      "ui-master-detail"
    ],
    "aliases": [
      "split view",
      "two panes"
    ],
    "alternatives": [
      "resizable"
    ],
    "section": "data-display",
    "parts": 1,
    "referenceAsset": "reference/master-detail.b92f88ca775bba98.json",
    "sourceAsset": "examples/master-detail-examples.7383eb29cae392bb.txt"
  },
  {
    "name": "media-gallery",
    "title": "Media Gallery",
    "description": "Open images at full height, zoom and move between slides.",
    "selectors": [
      "ui-media-gallery",
      "ui-image-viewer"
    ],
    "aliases": [
      "image viewer",
      "zoom"
    ],
    "alternatives": [
      "carousel"
    ],
    "section": "overlays",
    "parts": 1,
    "referenceAsset": "reference/media-gallery.7aba389dfbe92e78.json",
    "sourceAsset": "examples/media-gallery-examples.10b8da9158bfd505.txt"
  },
  {
    "name": "menubar",
    "title": "Menubar",
    "description": "Move between command menus with the arrow keys and type to find a section.",
    "selectors": [
      "ui-menubar-menu",
      "ui-menubar"
    ],
    "aliases": [
      "строка меню",
      "панель меню",
      "menu bar"
    ],
    "alternatives": [
      "navigation-menu",
      "toolbar"
    ],
    "section": "data-display",
    "parts": 2,
    "referenceAsset": "reference/menubar.dfd42bc09eb09473.json",
    "sourceAsset": "examples/menubar-examples.10986b22d4cb09c3.txt"
  },
  {
    "name": "message",
    "title": "Message",
    "description": "Reply to a message, add a reaction, or select an attachment in a team conversation.",
    "selectors": [
      "ui-message-avatar",
      "[uiMessageAvatar]",
      "ui-message-header",
      "[uiMessageHeader]",
      "ui-message-footer",
      "[uiMessageFooter]",
      "ui-message-content",
      "[uiMessageContent]",
      "ui-message-group",
      "[uiMessageGroup]",
      "ui-message",
      "[uiMessage]"
    ],
    "aliases": [
      "сообщение",
      "чат",
      "chat message"
    ],
    "alternatives": [
      "bubble",
      "message-scroller"
    ],
    "section": "data-display",
    "parts": 6,
    "referenceAsset": "reference/message.39427ea6d8710461.json",
    "sourceAsset": "examples/message-examples.aa7cfafd50bc2719.txt"
  },
  {
    "name": "message-scroller",
    "title": "Message Scroller",
    "description": "Follow a streaming reply or load earlier messages without losing your place.",
    "selectors": [
      "button[uiMessageScrollerButton]",
      "ui-message-scroller-content",
      "[uiMessageScrollerContent]",
      "ui-message-scroller-item",
      "[uiMessageScrollerItem]",
      "ui-message-scroller-provider",
      "[uiMessageScrollerProvider]",
      "ui-message-scroller-viewport",
      "[uiMessageScrollerViewport]",
      "ui-message-scroller",
      "[uiMessageScroller]"
    ],
    "aliases": [
      "история сообщений",
      "лента",
      "chat history"
    ],
    "alternatives": [
      "scroll-area",
      "message"
    ],
    "section": "data-display",
    "parts": 6,
    "referenceAsset": "reference/message-scroller.512411c51ca04f68.json",
    "sourceAsset": "examples/message-scroller-examples.1f4b930ecfe18bb4.txt"
  },
  {
    "name": "native-select",
    "title": "Native Select",
    "description": "Use the system menu, grouped options and a multi-row list.",
    "selectors": [
      "select[uiNativeSelect]"
    ],
    "aliases": [
      "нативный список",
      "html select"
    ],
    "alternatives": [
      "select",
      "combobox"
    ],
    "section": "forms",
    "parts": 1,
    "referenceAsset": "reference/native-select.6827c7ec46f6efac.json",
    "sourceAsset": "examples/native-select-examples.392d9a5feb6e89f3.txt"
  },
  {
    "name": "navigation-menu",
    "title": "Navigation Menu",
    "description": "Explore grouped links with the mouse or keyboard in a header or sidebar.",
    "selectors": [
      "ui-navigation-menu",
      "ui-navigation-menu-list",
      "ui-navigation-menu-item",
      "ui-navigation-menu-trigger",
      "ui-navigation-menu-content",
      "a[uiNavigationMenuLink]",
      "button[uiNavigationMenuLink]",
      "ui-navigation-menu-indicator"
    ],
    "aliases": [
      "навигация",
      "меню сайта",
      "site navigation"
    ],
    "alternatives": [
      "dropdown-menu",
      "tabs"
    ],
    "section": "data-display",
    "parts": 7,
    "referenceAsset": "reference/navigation-menu.f603cc69bb482571.json",
    "sourceAsset": "examples/navigation-menu-examples.9828657bc3ae70a5.txt"
  },
  {
    "name": "number-field",
    "title": "Number Field",
    "description": "Type a number or adjust it in steps with the buttons or arrow keys.",
    "selectors": [
      "ui-number-field-group",
      "[uiNumberFieldGroup]",
      "input[uiNumberFieldInput]",
      "button[uiNumberFieldIncrement]",
      "button[uiNumberFieldDecrement]",
      "ui-number-field"
    ],
    "aliases": [
      "число",
      "числовое поле",
      "number input",
      "spinbutton"
    ],
    "alternatives": [
      "input"
    ],
    "section": "forms",
    "parts": 5,
    "referenceAsset": "reference/number-field.b39beb3e354685ed.json",
    "sourceAsset": "examples/number-field-preview.776e367730881aaa.txt"
  },
  {
    "name": "onboarding",
    "title": "Onboarding",
    "description": "Guide readers through a sequence and distinguish completion from dismissal.",
    "selectors": [
      "ui-onboarding"
    ],
    "aliases": [
      "walkthrough",
      "introduction"
    ],
    "alternatives": [
      "stepper"
    ],
    "section": "data-display",
    "parts": 1,
    "referenceAsset": "reference/onboarding.7d05a5b39ccdf480.json",
    "sourceAsset": "examples/onboarding-examples.d2ff128d9fd0001c.txt"
  },
  {
    "name": "page-panel",
    "title": "Page Panel",
    "description": "Filter documents, select a title and edit a note. Resize the page to move the same controls into a drawer or a side sheet.",
    "selectors": [
      "ui-page-panel"
    ],
    "aliases": [
      "responsive filters",
      "details",
      "adaptive panel",
      "fullscreen"
    ],
    "alternatives": [
      "drawer",
      "master-detail",
      "layout"
    ],
    "section": "data-display",
    "parts": 1,
    "referenceAsset": "reference/page-panel.6e8961772acca6a9.json",
    "sourceAsset": "examples/page-panel-preview.72899fffdfbd92a7.txt"
  },
  {
    "name": "pagination",
    "title": "Pagination",
    "description": "Use numbered links or let the component generate page numbers and ellipses.",
    "selectors": [
      "ui-pagination",
      "ui-pagination-content",
      "ui-pagination-item",
      "ui-pagination-link",
      "ui-pagination-ellipsis",
      "ui-pagination-previous",
      "ui-pagination-next",
      "ui-pagination-first",
      "ui-pagination-last"
    ],
    "aliases": [
      "пагинация",
      "страницы",
      "pager"
    ],
    "alternatives": [
      "load-more"
    ],
    "section": "data-display",
    "parts": 9,
    "referenceAsset": "reference/pagination.6b07160f80de0561.json",
    "sourceAsset": "examples/pagination-examples.4aa2062b1a73aff4.txt"
  },
  {
    "name": "password-input",
    "title": "Password Input",
    "description": "Reveal or clear a password and check its strength as you type.",
    "selectors": [
      "ui-password-input"
    ],
    "aliases": [
      "пароль",
      "показать пароль",
      "password"
    ],
    "alternatives": [
      "input"
    ],
    "section": "forms",
    "parts": 1,
    "referenceAsset": "reference/password-input.59ea7b7a903d6ea4.json",
    "sourceAsset": "examples/password-input-preview.62869e1198fe7f0e.txt"
  },
  {
    "name": "popover",
    "title": "Popover",
    "description": "Open a form next to its trigger or nest one popover inside another.",
    "selectors": [
      "ui-popover",
      "[uiPopoverTrigger]",
      "ui-popover-content",
      "ui-popover-header",
      "ui-popover-title",
      "ui-popover-description"
    ],
    "aliases": [
      "поповер",
      "всплывающая панель",
      "popup"
    ],
    "alternatives": [
      "hover-card",
      "dialog"
    ],
    "section": "overlays",
    "parts": 6,
    "referenceAsset": "reference/popover.6d13f7c622c17904.json",
    "sourceAsset": "examples/popover-preview.202a0d91af9e3896.txt"
  },
  {
    "name": "progress",
    "title": "Progress",
    "description": "Show how much work is done, how much is buffered, or that a task is still running.",
    "selectors": [
      "ui-progress"
    ],
    "aliases": [
      "прогресс",
      "индикатор прогресса",
      "progress bar"
    ],
    "alternatives": [
      "spinner",
      "skeleton"
    ],
    "section": "foundations",
    "parts": 1,
    "referenceAsset": "reference/progress.6b349fccee12e221.json",
    "sourceAsset": "examples/progress-preview.221aa0752078a146.txt"
  },
  {
    "name": "pull-to-refresh",
    "title": "Pull to Refresh",
    "description": "Request a refresh at the top of a scroll region or use the refresh button.",
    "selectors": [
      "ui-pull-to-refresh",
      "ui-scroll-to-top"
    ],
    "aliases": [
      "reload",
      "scroll to top"
    ],
    "alternatives": [
      "load-more"
    ],
    "section": "data-display",
    "parts": 2,
    "referenceAsset": "reference/pull-to-refresh.4038718decb9c1ac.json",
    "sourceAsset": "examples/pull-to-refresh-examples.77349aa078f759c2.txt"
  },
  {
    "name": "questionnaire",
    "title": "Questionnaire",
    "description": "Answer a project questionnaire, skip optional steps, or resume with saved answers.",
    "selectors": [
      "fieldset[uiQuestionnaireItem]",
      "ui-questionnaire",
      "form[uiQuestionnaire]",
      "ui-questionnaire-actions",
      "ui-questionnaire-choice-description",
      "ui-questionnaire-choice",
      "ui-questionnaire-choices",
      "input[uiQuestionnaireInput]",
      "button[uiQuestionnaireNext]",
      "button[uiQuestionnairePrevious]",
      "button[uiQuestionnaireSkip]",
      "button[uiQuestionnaireSubmit]",
      "legend[uiQuestionnaireTitle]",
      "ui-questionnaire-description",
      "ui-questionnaire-error",
      "ui-questionnaire-progress"
    ],
    "aliases": [
      "анкета",
      "опрос",
      "survey"
    ],
    "alternatives": [
      "form",
      "stepper"
    ],
    "section": "forms",
    "parts": 15,
    "referenceAsset": "reference/questionnaire.a7127f29ac8a6d7f.json",
    "sourceAsset": "examples/questionnaire-examples.cf0f54e03b2ae237.txt"
  },
  {
    "name": "radio-group",
    "title": "Radio Group",
    "description": "Choose one option from a set using native radio inputs and clickable labels.",
    "selectors": [
      "ui-radio-group",
      "ui-radio-group-item"
    ],
    "aliases": [
      "радиокнопка",
      "одиночный выбор",
      "radio"
    ],
    "alternatives": [
      "segmented-control",
      "select"
    ],
    "section": "forms",
    "parts": 2,
    "referenceAsset": "reference/radio-group.822df0fbc20932ca.json",
    "sourceAsset": "examples/radio-group-preview.99dbf1076086ae66.txt"
  },
  {
    "name": "range-calendar",
    "title": "Range Calendar",
    "description": "Pick a start and end date across two months. Both values use CalendarDate.",
    "selectors": [
      "ui-range-calendar"
    ],
    "aliases": [
      "диапазон дат",
      "период",
      "date range"
    ],
    "alternatives": [
      "calendar",
      "date-picker"
    ],
    "section": "forms",
    "parts": 1,
    "referenceAsset": "reference/range-calendar.be73c0a82a703acc.json",
    "sourceAsset": "examples/range-calendar-examples.78b8224b086774c4.txt"
  },
  {
    "name": "rating",
    "title": "Rating",
    "description": "Rate the support experience from one to five stars. Select the same star again to clear it.",
    "selectors": [
      "ng-template[uiRatingOnIcon]",
      "ng-template[uiRatingOffIcon]",
      "ui-rating"
    ],
    "aliases": [
      "оценка",
      "звёзды",
      "stars"
    ],
    "alternatives": [
      "radio-group"
    ],
    "section": "forms",
    "parts": 3,
    "referenceAsset": "reference/rating.da20c69a70b76783.json",
    "sourceAsset": "examples/rating-preview.f3e34bb5e2060027.txt"
  },
  {
    "name": "resizable",
    "title": "Resizable",
    "description": "Drag the divider or use the arrow keys, Home and End. Escape cancels a drag.",
    "selectors": [
      "ui-resizable"
    ],
    "aliases": [
      "разделение панелей",
      "изменение размера",
      "splitter"
    ],
    "alternatives": [
      "separator",
      "sidebar"
    ],
    "section": "foundations",
    "parts": 1,
    "referenceAsset": "reference/resizable.5be1ca0c52bfc154.json",
    "sourceAsset": "examples/resizable-examples.e48df39637291883.txt"
  },
  {
    "name": "responsive-overlay",
    "title": "Responsive Overlay",
    "description": "Filter releases in a popover on desktop or a drawer on mobile.",
    "selectors": [
      "ng-template[uiResponsiveOverlayContent]",
      "button[uiResponsiveOverlayTrigger]",
      "ui-responsive-overlay"
    ],
    "aliases": [
      "адаптивная панель",
      "мобильный диалог",
      "responsive dialog"
    ],
    "alternatives": [
      "drawer",
      "popover"
    ],
    "section": "overlays",
    "parts": 3,
    "referenceAsset": "reference/responsive-overlay.70399adec82674be.json",
    "sourceAsset": "examples/responsive-overlay-examples.f68801045eee9823.txt"
  },
  {
    "name": "scroll-area",
    "title": "Scroll Area",
    "description": "Add rows to a list and watch the scrollbar thumb adjust to the new content.",
    "selectors": [
      "ui-scroll-area-viewport",
      "ui-scroll-area",
      "ui-scroll-area-scrollbar",
      "ui-scroll-area-thumb",
      "ui-scroll-area-corner"
    ],
    "aliases": [
      "прокрутка",
      "полоса прокрутки",
      "scrollbar"
    ],
    "alternatives": [
      "horizontal-scroll",
      "message-scroller"
    ],
    "section": "data-display",
    "parts": 5,
    "referenceAsset": "reference/scroll-area.ae652dda71df7509.json",
    "sourceAsset": "examples/scroll-area-examples.5846e2c1beb6a2e7.txt"
  },
  {
    "name": "search-bar",
    "title": "Search Bar",
    "description": "Submit a query and optionally keep recent searches in memory.",
    "selectors": [
      "ui-search-bar"
    ],
    "aliases": [
      "search history",
      "suggestions"
    ],
    "alternatives": [
      "input"
    ],
    "section": "forms",
    "parts": 1,
    "referenceAsset": "reference/search-bar.3e1a7cf031327c4b.json",
    "sourceAsset": "examples/search-bar-examples.c6d1223c0c59ef6f.txt"
  },
  {
    "name": "segmented-control",
    "title": "Segmented Control",
    "description": "Switch between automatic and manual verification while the third option stays disabled.",
    "selectors": [
      "ui-segmented-control"
    ],
    "aliases": [
      "сегменты",
      "переключатель вида",
      "segments"
    ],
    "alternatives": [
      "radio-group",
      "toggle-group"
    ],
    "section": "forms",
    "parts": 1,
    "referenceAsset": "reference/segmented-control.9446bec44b2dc11b.json",
    "sourceAsset": "examples/segmented-control-examples.537587fb39ccbdc8.txt"
  },
  {
    "name": "select",
    "title": "Select",
    "description": "Select multiple options, search by label, or scroll through 5,000 virtualized items.",
    "selectors": [
      "ui-select",
      "ui-select-trigger",
      "ui-select-value",
      "ui-select-scroll-up-button",
      "ui-select-scroll-down-button",
      "ui-select-item",
      "ng-template[uiSelectPanel]",
      "ui-select-content",
      "ui-select-label",
      "ui-select-group",
      "ui-select-separator"
    ],
    "aliases": [
      "выпадающий список",
      "выбор из списка",
      "dropdown"
    ],
    "alternatives": [
      "combobox",
      "radio-group"
    ],
    "section": "forms",
    "parts": 11,
    "referenceAsset": "reference/select.ee6af95e1499b83b.json",
    "sourceAsset": "examples/select-preview.5e3d02f2b17b884e.txt"
  },
  {
    "name": "separator",
    "title": "Separator",
    "description": "Separate rows in a list or place a vertical divider between navigation links.",
    "selectors": [
      "ui-separator",
      "[uiSeparator]"
    ],
    "aliases": [
      "разделитель",
      "линия",
      "divider"
    ],
    "alternatives": [
      "typography"
    ],
    "section": "foundations",
    "parts": 1,
    "referenceAsset": "reference/separator.4e326a714c9c56ef.json",
    "sourceAsset": "examples/separator-preview.c2582e51274c2e0c.txt"
  },
  {
    "name": "sheet",
    "title": "Sheet",
    "description": "Open a panel from any of the four screen edges and compare its placement in RTL.",
    "selectors": [
      "ui-sheet",
      "ui-sheet-content",
      "[uiSheetTrigger]",
      "[uiSheetClose]",
      "ui-sheet-portal",
      "ui-sheet-header",
      "ui-sheet-footer",
      "ui-sheet-title",
      "ui-sheet-description"
    ],
    "aliases": [
      "боковая панель",
      "панель сбоку",
      "side panel"
    ],
    "alternatives": [
      "drawer",
      "dialog"
    ],
    "section": "overlays",
    "parts": 9,
    "referenceAsset": "reference/sheet.4d03c3bc908991bf.json",
    "sourceAsset": "examples/sheet-preview.a60e7759ac35c05b.txt"
  },
  {
    "name": "sidebar",
    "title": "Sidebar",
    "description": "Search nested workspace links, collapse the sidebar to icons, or open it as a mobile sheet.",
    "selectors": [
      "ui-sidebar",
      "[uiSidebarIcon]",
      "a[uiSidebarLink]",
      "button[uiSidebarLink]",
      "a[uiSidebarMenuButton]",
      "button[uiSidebarMenuButton]",
      "a[uiSidebarMenuSubButton]",
      "button[uiSidebarMenuSubButton]",
      "ui-sidebar-provider",
      "[uiSidebarProvider]",
      "[uiSidebarInset]",
      "button[uiSidebarTrigger]",
      "button[uiSidebarRail]",
      "[uiSidebarHeader]",
      "[uiSidebarFooter]",
      "[uiSidebarContent]",
      "hr[uiSidebarSeparator]",
      "input[uiSidebarInput]",
      "[uiSidebarGroup]",
      "[uiSidebarGroupLabel]",
      "button[uiSidebarGroupAction]",
      "[uiSidebarGroupContent]",
      "ul[uiSidebarMenu]",
      "li[uiSidebarMenuItem]",
      "button[uiSidebarMenuAction]",
      "[uiSidebarMenuBadge]",
      "ul[uiSidebarMenuSub]",
      "li[uiSidebarMenuSubItem]",
      "ui-sidebar-menu-skeleton"
    ],
    "aliases": [
      "боковая навигация",
      "сайдбар",
      "side navigation"
    ],
    "alternatives": [
      "navigation-menu",
      "sheet"
    ],
    "section": "data-display",
    "parts": 23,
    "referenceAsset": "reference/sidebar.6a9bb8755ac5eff9.json",
    "sourceAsset": "examples/sidebar-examples.0c3f36cf59d4a9e5.txt"
  },
  {
    "name": "skeleton",
    "title": "Skeleton",
    "description": "Preview placeholders for a profile, form, or table and turn the pulse animation on or off.",
    "selectors": [
      "ui-skeleton"
    ],
    "aliases": [
      "скелетон",
      "заглушка",
      "placeholder"
    ],
    "alternatives": [
      "spinner",
      "progress"
    ],
    "section": "foundations",
    "parts": 1,
    "referenceAsset": "reference/skeleton.8fb94b9437c54dc2.json",
    "sourceAsset": "examples/skeleton-preview.8c4253ce42760f2f.txt"
  },
  {
    "name": "slider",
    "title": "Slider",
    "description": "Adjust the volume with the arrow keys and press Tab to save your choice.",
    "selectors": [
      "input[uiSlider][type=range]"
    ],
    "aliases": [
      "ползунок",
      "шкала",
      "range input"
    ],
    "alternatives": [
      "number-field",
      "rating"
    ],
    "section": "forms",
    "parts": 1,
    "referenceAsset": "reference/slider.2abfe04fb45e8ed2.json",
    "sourceAsset": "examples/slider-examples.dca74862f86503ce.txt"
  },
  {
    "name": "sonner",
    "title": "Sonner",
    "description": "Track a save operation in one notification that updates when the promise resolves.",
    "selectors": [
      "ui-sonner"
    ],
    "aliases": [
      "очередь уведомлений",
      "notifications"
    ],
    "alternatives": [
      "toast",
      "alert"
    ],
    "section": "overlays",
    "parts": 1,
    "referenceAsset": "reference/sonner.477c16f670d1cf14.json",
    "sourceAsset": "examples/sonner-preview.d7883e10a067cb9b.txt"
  },
  {
    "name": "spinner",
    "title": "Spinner",
    "description": "Compare spinner sizes in buttons and fields, then show progress as a percentage.",
    "selectors": [
      "ui-spinner"
    ],
    "aliases": [
      "загрузка",
      "спиннер",
      "loading",
      "loader"
    ],
    "alternatives": [
      "progress",
      "skeleton"
    ],
    "section": "foundations",
    "parts": 1,
    "referenceAsset": "reference/spinner.d9afc9571c35379b.json",
    "sourceAsset": "examples/spinner-preview.65bd6f28f15d6a5a.txt"
  },
  {
    "name": "stepper",
    "title": "Stepper",
    "description": "Move through a multi-step form and review your choices.",
    "selectors": [
      "ui-stepper",
      "ui-stepper-description",
      "ui-stepper-title",
      "ui-stepper-item",
      "ui-stepper-trigger",
      "ui-stepper-indicator",
      "ui-stepper-separator"
    ],
    "aliases": [
      "шаги",
      "этапы",
      "wizard"
    ],
    "alternatives": [
      "tabs",
      "questionnaire"
    ],
    "section": "data-display",
    "parts": 7,
    "referenceAsset": "reference/stepper.e66090db2c836f4e.json",
    "sourceAsset": "examples/stepper-examples.43ea09dc41f573b6.txt"
  },
  {
    "name": "swipe-actions",
    "title": "Swipe Actions",
    "description": "Reveal row commands with a swipe or use the visible action button.",
    "selectors": [
      "ui-swipe-actions"
    ],
    "aliases": [
      "row commands",
      "swipe"
    ],
    "alternatives": [
      "dropdown-menu"
    ],
    "section": "overlays",
    "parts": 1,
    "referenceAsset": "reference/swipe-actions.f8bd1fdd60438296.json",
    "sourceAsset": "examples/swipe-actions-examples.c53048029762e7c8.txt"
  },
  {
    "name": "switch",
    "title": "Switch",
    "description": "Toggle a setting from its label or card and check the value submitted with the form.",
    "selectors": [
      "ui-switch"
    ],
    "aliases": [
      "переключатель",
      "тумблер",
      "on off"
    ],
    "alternatives": [
      "checkbox",
      "toggle"
    ],
    "section": "forms",
    "parts": 1,
    "referenceAsset": "reference/switch.b68efe30040544ed.json",
    "sourceAsset": "examples/switch-preview.07610a4e8efbf0a7.txt"
  },
  {
    "name": "table",
    "title": "Table",
    "description": "Display invoices, edit rows and sort amounts in a native table.",
    "selectors": [
      "table[uiTable]",
      "thead[uiTableHeader]",
      "tbody[uiTableBody]",
      "tfoot[uiTableFooter]",
      "tr[uiTableRow]",
      "th[uiTableHead]",
      "td[uiTableCell]",
      "caption[uiTableCaption]",
      "ui-table-container"
    ],
    "aliases": [
      "таблица",
      "табличные данные",
      "grid"
    ],
    "alternatives": [
      "item"
    ],
    "section": "data-display",
    "parts": 9,
    "referenceAsset": "reference/table.6ddba2a9438c2a4e.json",
    "sourceAsset": "examples/table-preview.b9b0996c3e3311a6.txt"
  },
  {
    "name": "tabs",
    "title": "Tabs",
    "description": "Navigate horizontal and vertical tabs, nest a second set, or keep form values between tabs.",
    "selectors": [
      "ui-tabs",
      "[uiTabs]",
      "ui-tabs-list",
      "[uiTabsList]",
      "button[uiTabsTrigger]",
      "a[uiTabsTrigger]",
      "ui-tabs-content",
      "[uiTabsContent]"
    ],
    "aliases": [
      "вкладки",
      "табы",
      "tab list"
    ],
    "alternatives": [
      "accordion",
      "segmented-control"
    ],
    "section": "data-display",
    "parts": 4,
    "referenceAsset": "reference/tabs.549defada87fe232.json",
    "sourceAsset": "examples/tabs-preview.0f8c7f99010faf2c.txt"
  },
  {
    "name": "textarea",
    "title": "Textarea",
    "description": "Add lines to a comment and watch the field grow from three to six rows.",
    "selectors": [
      "textarea[uiTextarea]"
    ],
    "aliases": [
      "многострочное поле",
      "текстовая область",
      "multiline"
    ],
    "alternatives": [
      "input"
    ],
    "section": "forms",
    "parts": 1,
    "referenceAsset": "reference/textarea.ac7d8866ea64f8d3.json",
    "sourceAsset": "examples/textarea-preview.b5ad4cdea5f9bb7b.txt"
  },
  {
    "name": "time-input",
    "title": "Time Input",
    "description": "Set local time with a fixed interval or include seconds.",
    "selectors": [
      "input[uiTimeInput][type=time]"
    ],
    "aliases": [
      "время",
      "часы",
      "time picker"
    ],
    "alternatives": [
      "date-picker"
    ],
    "section": "forms",
    "parts": 1,
    "referenceAsset": "reference/time-input.b9ab526d1f5e4531.json",
    "sourceAsset": "examples/time-input-examples.d5d9510de32f148c.txt"
  },
  {
    "name": "toast",
    "title": "Toast",
    "description": "Show several notifications, then hover over the stack or press F6 to expand it.",
    "selectors": [
      "ui-toast-item",
      "ui-toaster"
    ],
    "aliases": [
      "тост",
      "всплывающее уведомление",
      "snackbar"
    ],
    "alternatives": [
      "sonner",
      "alert"
    ],
    "section": "overlays",
    "parts": 2,
    "referenceAsset": "reference/toast.08e0165ef5035ef0.json",
    "sourceAsset": "examples/toast-examples.d388649106b2463c.txt"
  },
  {
    "name": "toggle",
    "title": "Toggle",
    "description": "Toggle bold or italic formatting, or bookmark a page with a single button.",
    "selectors": [
      "button[uiToggle]"
    ],
    "aliases": [
      "кнопка переключатель",
      "pressed button"
    ],
    "alternatives": [
      "switch",
      "toggle-group"
    ],
    "section": "forms",
    "parts": 1,
    "referenceAsset": "reference/toggle.cea3e5e3a49403f9.json",
    "sourceAsset": "examples/toggle-examples.5998472ea5f11af0.txt"
  },
  {
    "name": "toggle-group",
    "title": "Toggle Group",
    "description": "Choose several notification channels or switch between list and grid views.",
    "selectors": [
      "ui-toggle-group",
      "ui-toggle-group-item"
    ],
    "aliases": [
      "группа переключателей",
      "multiple toggle"
    ],
    "alternatives": [
      "button-group",
      "segmented-control"
    ],
    "section": "forms",
    "parts": 2,
    "referenceAsset": "reference/toggle-group.edc648cd171ea0b2.json",
    "sourceAsset": "examples/toggle-group-examples.9ac9c0a0e137516e.txt"
  },
  {
    "name": "token-input",
    "title": "Token Input",
    "description": "Confirm individual tags or paste a list. Duplicates are skipped.",
    "selectors": [
      "ui-token-input"
    ],
    "aliases": [
      "теги",
      "метки",
      "tags",
      "chips"
    ],
    "alternatives": [
      "combobox"
    ],
    "section": "forms",
    "parts": 1,
    "referenceAsset": "reference/token-input.b043ab213ea773e8.json",
    "sourceAsset": "examples/token-input-examples.ff8f0b0b566612a4.txt"
  },
  {
    "name": "toolbar",
    "title": "Toolbar",
    "description": "Change the header density, browse a long menu or pin the header while scrolling.",
    "selectors": [
      "ui-toolbar",
      "ui-toolbar-shell",
      "ui-toolbar-topbar",
      "ui-toolbar-main",
      "ui-toolbar-brand",
      "ui-toolbar-nav",
      "ui-toolbar-actions",
      "ui-toolbar-overflow"
    ],
    "aliases": [
      "панель инструментов",
      "панель действий",
      "tools"
    ],
    "alternatives": [
      "button-group"
    ],
    "section": "data-display",
    "parts": 8,
    "referenceAsset": "reference/toolbar.74edf5ecd6c99f65.json",
    "sourceAsset": "examples/toolbar-examples.92afcaeb0848b940.txt"
  },
  {
    "name": "tooltip",
    "title": "Tooltip",
    "description": "Hover over a button or focus it to reveal a hint. Compare placement and shared delays.",
    "selectors": [
      "ui-tooltip-provider",
      "ui-tooltip",
      "ui-tooltip-content",
      "[uiTooltipTrigger]"
    ],
    "aliases": [
      "подсказка",
      "хинт",
      "hint"
    ],
    "alternatives": [
      "hover-card",
      "popover"
    ],
    "section": "foundations",
    "parts": 4,
    "referenceAsset": "reference/tooltip.3aa42d57b8a904a7.json",
    "sourceAsset": "examples/tooltip-examples.45aaa58af64692e2.txt"
  },
  {
    "name": "trace",
    "title": "Trace",
    "description": "Follow a document through three steps and expand a step to review its details.",
    "selectors": [
      "ui-trace",
      "ol[uiTrace]",
      "ul[uiTrace]",
      "ui-trace-step",
      "li[uiTraceStep]",
      "button[uiTraceTrigger]",
      "ui-trace-details",
      "[uiTraceDetails]",
      "ui-trace-line",
      "[uiTraceLine]",
      "ui-trace-icon",
      "[uiTraceIcon]",
      "ui-trace-title",
      "[uiTraceTitle]",
      "ui-trace-description",
      "[uiTraceDescription]",
      "ui-trace-meta",
      "[uiTraceMeta]",
      "ui-trace-actions",
      "[uiTraceActions]"
    ],
    "aliases": [
      "трассировка",
      "шаги выполнения",
      "execution trace"
    ],
    "alternatives": [
      "stepper"
    ],
    "section": "data-display",
    "parts": 10,
    "referenceAsset": "reference/trace.3452fbebf29d1171.json",
    "sourceAsset": "examples/trace-preview.57868c494697bc84.txt"
  },
  {
    "name": "tree",
    "title": "Tree",
    "description": "Expand folders with the arrow keys, type a name or select multiple items with Space.",
    "selectors": [
      "ui-tree"
    ],
    "aliases": [
      "дерево",
      "иерархический список",
      "tree view"
    ],
    "alternatives": [
      "cascade-select",
      "accordion"
    ],
    "section": "data-display",
    "parts": 1,
    "referenceAsset": "reference/tree.b3179884362aba94.json",
    "sourceAsset": "examples/tree-examples.febe41ffcc8bfd0c.txt"
  },
  {
    "name": "typography",
    "title": "Typography",
    "description": "Adjust text density and compare the spacing of headings, paragraphs, tables, and code.",
    "selectors": [
      "ui-typography",
      "[uiTypography]"
    ],
    "aliases": [
      "типографика",
      "текст",
      "заголовок",
      "prose"
    ],
    "alternatives": [
      "label"
    ],
    "section": "foundations",
    "parts": 1,
    "referenceAsset": "reference/typography.9997b50d9910ca90.json",
    "sourceAsset": "examples/typography-examples.1c02bfe62d243a19.txt"
  },
  {
    "name": "wheel-picker",
    "title": "Wheel Picker",
    "description": "Select a value with native scrolling, a tap or arrow keys.",
    "selectors": [
      "ui-wheel-picker"
    ],
    "aliases": [
      "scroll picker",
      "time wheel"
    ],
    "alternatives": [
      "time-input"
    ],
    "section": "forms",
    "parts": 1,
    "referenceAsset": "reference/wheel-picker.6a9cdf82cba612fa.json",
    "sourceAsset": "examples/wheel-picker-examples.ddb564259fab41cd.txt"
  }
];
