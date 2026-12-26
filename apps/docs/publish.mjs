// @ts-check
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

const worker = 'iex-ui-docs';
const origin = 'https://ui.iexexchanger.com';
const folder = 'dist/apps/docs';
const bundle = folder + '/.cloudflare/output/v1/workers/default';
const account = process.env['CLOUDFLARE_ACCOUNT_ID'];
const token = process.env['CLOUDFLARE_API_TOKEN'];
const commit = process.env['CF_PAGES_COMMIT_SHA'];
const tag = 'ci-' + randomUUID().slice(0, 18);
delete process.env['CLOUDFLARE_API_TOKEN'];

/**
 * Refuse an older build even when it passed every test. Fetch the branch tip again after the
 * upload because another push can arrive while the Worker is receiving the static assets.
 */
function checkBranch() {
    const ref = 'refs/heads/1.x';
    const remote = execFileSync('git', ['ls-remote', '--exit-code', 'origin', ref], {
        encoding: 'utf8',
        timeout: 30_000,
    });
    if (remote.trim() !== commit + '\t' + ref) {
        throw new Error('Branch 1.x has moved. This build cannot change production traffic.');
    }
}

/**
 * Match the unique tag of this upload. Another deployment may be first in the API response.
 * @returns {Promise<string>} Identifier of the one version this build may activate.
 */
async function uploadedVersion() {
    const url =
        'https://api.cloudflare.com/client/v4/accounts/' +
        account +
        '/workers/scripts/' +
        worker +
        '/versions';
    const response = await fetch(url, {
        headers: { Authorization: 'Bearer ' + token },
        redirect: 'error',
        signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error('Worker version lookup failed with HTTP ' + response.status);
    /** @type {unknown} */
    const payload = await response.json();
    if (!isRecord(payload) || payload['success'] !== true || !isRecord(payload['result'])) {
        throw new Error('Unexpected response from the Worker versions API.');
    }
    const items = payload['result']['items'];
    if (!Array.isArray(items)) throw new Error('Missing Worker versions.');
    const matches = [];
    for (const item of items) {
        if (!isRecord(item)) continue;
        const labels = item['annotations'];
        if (isRecord(labels) && labels['workers/tag'] === tag) matches.push(item['id']);
    }
    const id = matches[0];
    if (matches.length !== 1 || typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) {
        throw new Error('Cannot identify a unique Worker version for this upload.');
    }
    return id;
}

/**
 * Check JSON object boundaries before reading fields supplied by the build or Cloudflare.
 * @param {unknown} value Untrusted JSON value.
 * @returns {value is Record<string, unknown>}
 */
function isRecord(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Wait for the public domain to serve this artifact. A mismatch after the cutover needs
 * operator attention because an automatic rollback could overwrite a newer release.
 * @param {string} entry Hashed JavaScript filename from the generated guide.
 * @param {string} markdown Complete guide exported from the same checkout.
 */
async function checkSite(entry, markdown) {
    for (let attempt = 0; attempt < 12; attempt++) {
        if (attempt > 0) await delay(5_000);
        const [home, page, guide] = await Promise.all(
            ['/', '/docs/providers', '/docs/providers.md'].map(async (path) => {
                const response = await fetch(origin + path, {
                    signal: AbortSignal.timeout(15_000),
                    redirect: 'error',
                });
                return response.ok ? response.text() : '';
            }),
        ).catch(() => ['', '', '']);
        if (home.includes(entry) && page.includes(entry) && guide === markdown) return;
    }
    throw new Error('Traffic switched, but the public site does not match this build.');
}

if (
    !account ||
    !/^[a-f0-9]{32}$/.test(account) ||
    !token ||
    !commit ||
    !/^[a-f0-9]{40}$/.test(commit) ||
    process.env['CF_PAGES_BRANCH'] !== '1.x' ||
    process.env['CF_PAGES'] !== '1'
) {
    throw new Error('Missing production build identity or Worker credentials.');
}

/** @type {unknown} */
const config = JSON.parse(await readFile(bundle + '/worker.config.json', 'utf8'));
const html = await readFile(bundle + '/assets/docs/providers.html', 'utf8');
const markdown = await readFile(bundle + '/assets/docs/providers.md', 'utf8');
const entry = html.match(/src="(main-[\w-]+\.js)"/)?.[1];
if (!isRecord(config) || config['name'] !== worker || !entry || !markdown) {
    throw new Error('Expected the verified UI documentation bundle.');
}

const options = {
    cwd: folder,
    env: { ...process.env, CLOUDFLARE_API_TOKEN: token },
    stdio: /** @type {const} */ ('inherit'),
};
checkBranch();
execFileSync(
    'cf',
    [
        'workers',
        'versions',
        'create',
        '--prebuilt',
        '--tag',
        tag,
        '--message',
        'iexexchanger/ui@' + commit,
    ],
    options,
);
const version = await uploadedVersion();
checkBranch();
execFileSync(
    'cf',
    [
        'workers',
        'deployments',
        'create',
        '--worker',
        worker,
        '--strategy',
        'percentage',
        '--versions',
        JSON.stringify([{ version_id: version, percentage: 100 }]),
    ],
    options,
);
await checkSite(entry, markdown);
console.log('Verified ' + commit + ' on ' + origin);
