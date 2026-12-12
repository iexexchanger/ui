import type { UiDataTableLabels } from './data-table.types';

/**
 * Clarifies the count's scope when the browser receives only one page.
 * @param count Selected records in scope.
 * @param total All records in scope.
 * @param scope Loaded page or local filtered results.
 * @returns Localized count label.
 */
function selectionSummary(count: number, total: number, scope: 'page' | 'filtered'): string {
    if (scope === 'page') {
        return $localize`:@@ui.dataTable.selectedOnPage:Выбрано на странице ${count}:count: из ${total}:total:`;
    }
    return $localize`:@@ui.dataTable.selected:Выбрано строк ${count}:count: из ${total}:total:`;
}

/**
 * Builds the application's labels after translations load.
 * @returns Russian defaults or the active Angular translation for each key.
 */
export function tableLabels(): Required<UiDataTableLabels> {
    return {
        search: $localize`:@@ui.dataTable.search:Поиск по таблице`,
        filter: $localize`:@@ui.dataTable.filter:Фильтр`,
        columns: $localize`:@@ui.dataTable.columns:Колонки`,
        width: $localize`:@@ui.dataTable.width:Ширина`,
        before: $localize`:@@ui.dataTable.before:Переместить раньше`,
        after: $localize`:@@ui.dataTable.after:Переместить позже`,
        pin: $localize`:@@ui.dataTable.pin:Закрепление`,
        start: $localize`:@@ui.dataTable.start:В начале`,
        end: $localize`:@@ui.dataTable.end:В конце`,
        unpinned: $localize`:@@ui.dataTable.unpinned:Не закреплять`,
        selectRow: $localize`:@@ui.dataTable.selectRow:Выбрать строку`,
        selectPage: $localize`:@@ui.dataTable.selectPage:Выбрать страницу`,
        first: $localize`:@@ui.dataTable.first:На первую страницу`,
        last: $localize`:@@ui.dataTable.last:На последнюю страницу`,
        selectionSummary,
        previous: $localize`:@@ui.pagination.previous.label:Назад`,
        next: $localize`:@@ui.pagination.next.label:Вперёд`,
        pageSize: $localize`:@@ui.dataTable.pageSize:Строк на странице`,
        loading: $localize`:@@ui.dataTable.loading:Загрузка данных`,
    };
}
