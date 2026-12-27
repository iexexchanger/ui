import { createUiSearchSession, findLocalRows, type UiSearchSession } from './local-search';

let session: UiSearchSession | undefined;
let activeId: number | undefined;

/**
 * Narrow the structured clone before handing it to either search API. Both APIs also visit
 * sparse positions that Array.every would skip.
 */
function isLabelList(value: unknown): value is string[] {
    return Array.isArray(value) && value.every((label: unknown) => typeof label === 'string');
}

/**
 * Discards replies from an interrupted scan. A failed active scan yields a response without
 * positions so the host rejects the request and replaces the worker on the next search.
 */
async function runSearch(index: UiSearchSession, id: number, query: string): Promise<void> {
    activeId = id;
    try {
        const positions = await index.search(query);
        if (activeId === id) postMessage({ id, positions });
    } catch {
        if (activeId === id) postMessage({ id });
    } finally {
        if (activeId === id) activeId = undefined;
    }
}

/**
 * Accepts either a legacy one-shot request or a sequence of operations on one private snapshot.
 * Invalid operations fail the worker so the host can rebuild it from its retained labels.
 */
function search(event: MessageEvent<unknown>): void {
    const request = event.data;
    if (!request || typeof request !== 'object') {
        throw new TypeError('Expected a search request.');
    }
    if (!session && 'rows' in request && isLabelList(request.rows)) {
        if ('type' in request && request.type === 'init') {
            session = createUiSearchSession(request.rows);
            return;
        }
        if (!('type' in request) && 'query' in request && typeof request.query === 'string') {
            removeEventListener('message', search);
            postMessage(findLocalRows(request.rows, request.query));
            return;
        }
    }
    if (!session || !('type' in request)) {
        throw new TypeError('Expected an initial label snapshot.');
    }
    if (
        request.type === 'update' &&
        'index' in request &&
        typeof request.index === 'number' &&
        'label' in request &&
        typeof request.label === 'string'
    ) {
        session.update(request.index, request.label);
        return;
    }
    if (
        !('id' in request) ||
        typeof request.id !== 'number' ||
        !Number.isSafeInteger(request.id) ||
        request.id < 1
    ) {
        throw new TypeError('Expected a positive search identifier.');
    }
    if (request.type === 'cancel') {
        if (activeId === request.id) {
            activeId = undefined;
            session.cancel();
        }
        return;
    }
    if (request.type === 'search' && 'query' in request && typeof request.query === 'string') {
        void runSearch(session, request.id, request.query);
        return;
    }
    throw new TypeError('Expected a search, update or cancellation.');
}

addEventListener('message', search);
