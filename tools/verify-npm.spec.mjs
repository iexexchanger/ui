// @ts-check
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, it } from 'vitest';
import { artifactDigest } from './stage-release.mjs';

it.each(['cli', 'schema', 'server.json'])(
    'rejects a changed %s artifact before installing either package',
    (name) => {
        const root = mkdtempSync(join(tmpdir(), 'iex-npm-evidence-'));
        try {
            const version = '2.0.0-rc.1';
            const directory = join(root, version);
            mkdirSync(directory);
            /**
             * Fake the two files so the test never needs a checkout build or a registry connection.
             * @param {string} kind Package suffix recorded by npm pack.
             * @returns {{version: string, archive: string, sha256: string}} Identity prior to replacement.
             */
            function candidate(kind) {
                const archive = 'iexexchanger-ui-' + kind + '-' + version + '.tgz';
                writeFileSync(join(directory, archive), name === kind ? 'changed' : kind);
                return {
                    version,
                    archive,
                    sha256: createHash('sha256').update(kind).digest('hex'),
                };
            }
            const release = {
                ...candidate('cli'),
                schema: candidate('schema'),
                artifactDigest: artifactDigest(directory),
            };
            if (name === 'server.json') {
                writeFileSync(join(directory, name), '{}');
            }
            writeFileSync(join(directory, 'release.json'), JSON.stringify(release));
            const result = spawnSync(
                process.execPath,
                [resolve('tools/verify-npm.mjs'), '--directory', directory],
                {
                    cwd: root,
                    encoding: 'utf8',
                    env: { ...process.env, npm_config_offline: 'true' },
                },
            );
            expect(result.status).toBe(1);
            const error =
                name === 'server.json'
                    ? 'Release artifact digest mismatch'
                    : 'Archive digest mismatch for iexexchanger-ui-' + name;
            expect(result.stderr).toContain(error);
        } finally {
            rmSync(root, { recursive: true, force: true });
        }
    },
);
