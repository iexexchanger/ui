import { findLocalRows } from './local-search';

/**
 * Accepts one isolated, structured-cloned request per worker. Throwing on malformed data lets the
 * host reject the active promise and release the worker through the same path as a runtime error.
 *
 * @param event Worker message sent by searchLocalRows.
 */
function search(event: MessageEvent<unknown>): void {
    removeEventListener('message', search);
    const request = event.data;
    if (
        !request ||
        typeof request !== 'object' ||
        !('query' in request) ||
        typeof request.query !== 'string' ||
        !('rows' in request) ||
        !Array.isArray(request.rows) ||
        !request.rows.every((row: unknown) => typeof row === 'string')
    ) {
        throw new TypeError('Expected a list of labels and a search string.');
    }
    postMessage(findLocalRows(request.rows, request.query));
}

addEventListener('message', search);
