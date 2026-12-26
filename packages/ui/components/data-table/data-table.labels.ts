import { sourceText, type UiText } from '../../utils/locale';
import type { UiDataTableLabels } from './data-table.types';

/**
 * Clarifies the count's scope when the browser receives only one page.
 * @param count Selected records in scope.
 * @param total All records in scope.
 * @param scope Loaded page or local filtered results.
 * @returns Localized count label.
 */
function selectionSummary(text: UiText, count: number, total: number, scope: 'page' | 'filtered'): string {
    if (scope === 'page') {
        return text('ui.dataTable.selectedOnPage', $localize`:@@ui.dataTable.selectedOnPage:Выбрано на странице ${count}:count: из ${total}:total:`, 'Selected {count} of {total} on this page', undefined, { count, total });
    }
    return text('ui.dataTable.selected', $localize`:@@ui.dataTable.selected:Выбрано строк ${count}:count: из ${total}:total:`, 'Selected {count} of {total} rows', undefined, { count, total });
}

/**
 * Builds the application's labels after translations load.
 * @returns Russian defaults or the active Angular translation for each key.
 */
export function tableLabels(text: UiText = sourceText): Required<UiDataTableLabels> {
    return {
        search: text('ui.dataTable.search', $localize`:@@ui.dataTable.search:Поиск по таблице`, 'Search table'),
        filter: text('ui.dataTable.filter', $localize`:@@ui.dataTable.filter:Фильтр`, 'Filter'),
        columns: text('ui.dataTable.columns', $localize`:@@ui.dataTable.columns:Колонки`, 'Columns'),
        width: text('ui.dataTable.width', $localize`:@@ui.dataTable.width:Ширина`, 'Width'),
        before: text('ui.dataTable.before', $localize`:@@ui.dataTable.before:Переместить раньше`, 'Move earlier'),
        after: text('ui.dataTable.after', $localize`:@@ui.dataTable.after:Переместить позже`, 'Move later'),
        pin: text('ui.dataTable.pin', $localize`:@@ui.dataTable.pin:Закрепление`, 'Pin'),
        start: text('ui.dataTable.start', $localize`:@@ui.dataTable.start:В начале`, 'Start'),
        end: text('ui.dataTable.end', $localize`:@@ui.dataTable.end:В конце`, 'End'),
        unpinned: text('ui.dataTable.unpinned', $localize`:@@ui.dataTable.unpinned:Не закреплять`, 'Unpinned'),
        selectRow: text('ui.dataTable.selectRow', $localize`:@@ui.dataTable.selectRow:Выбрать строку`, 'Select row'),
        selectPage: text('ui.dataTable.selectPage', $localize`:@@ui.dataTable.selectPage:Выбрать страницу`, 'Select page'),
        first: text('ui.dataTable.first', $localize`:@@ui.dataTable.first:На первую страницу`, 'First page'),
        last: text('ui.dataTable.last', $localize`:@@ui.dataTable.last:На последнюю страницу`, 'Last page'),
        selectionSummary: (count, total, scope) => selectionSummary(text, count, total, scope),
        previous: text('ui.pagination.previous.label', $localize`:@@ui.pagination.previous.label:Назад`, 'Previous'),
        next: text('ui.pagination.next.label', $localize`:@@ui.pagination.next.label:Вперёд`, 'Next'),
        pageSize: text('ui.dataTable.pageSize', $localize`:@@ui.dataTable.pageSize:Строк на странице`, 'Rows per page'),
        loading: text('ui.dataTable.loading', $localize`:@@ui.dataTable.loading:Загрузка данных`, 'Loading data'),
    };
}
