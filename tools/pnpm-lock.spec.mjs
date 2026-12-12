import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lockedPackageVersions } from './pnpm-lock.mjs';

/** @type {string[]} */
const temporaryDirectories = [];

/**
 * Create an isolated project using real YAML without contacting a registry.
 * @param {string} yaml Lockfile contents under test.
 * @returns {string} Temporary project root.
 */
function fixture(yaml) {
    const root = mkdtempSync(join(tmpdir(), 'iex-pnpm-lock-'));
    temporaryDirectories.push(root);
    writeFileSync(join(root, 'pnpm-lock.yaml'), yaml);
    return root;
}

afterEach(() => {
    for (const root of temporaryDirectories.splice(0)) {
        rmSync(root, { recursive: true, force: true });
    }
});

describe('Exact versions in the pnpm lockfile', () => {
    it('reads all root importer sections and strips nested peer suffixes', () => {
        const root = fixture(`
lockfileVersion: '9.0'
importers:
  .:
    dependencies:
      '@angular/core':
        specifier: ^22.2.2
        version: 22.2.2(rxjs@7.8.2)
    devDependencies:
      '@angular/build':
        specifier: ^22.2.5
        version: 22.2.5(@angular/compiler-cli@22.2.2(typescript@6.0.3))
    optionalDependencies:
      optional-tool:
        specifier: 1.2.3-beta.1
        version: 1.2.3-beta.1
  packages/other:
    dependencies:
      unrelated: { version: 9.9.9 }
`);
        expect(lockedPackageVersions(root)).toEqual(new Map([
            ['@angular/core', '22.2.2'],
            ['@angular/build', '22.2.5'],
            ['optional-tool', '1.2.3-beta.1'],
        ]));
    });

    it('skips local links and malformed dependency records', () => {
        const root = fixture(`
importers:
  .:
    dependencies:
      workspace-package: { version: 'workspace:*' }
      linked-package: { version: 'link:../package' }
      file-package: { version: 'file:../archive.tgz' }
      missing-version: { specifier: '^1.0.0' }
      range-version: { version: '^1.0.0' }
      null-record: null
      numeric-version: { version: 1 }
      list-record: [1.2.3]
    devDependencies: []
`);
        expect(lockedPackageVersions(root)).toEqual(new Map());
    });

    it('ignores package-lock.json when the pnpm lockfile is missing', () => {
        const root = fixture('importers: {}');
        rmSync(join(root, 'pnpm-lock.yaml'));
        writeFileSync(join(root, 'package-lock.json'), JSON.stringify({
            packages: { 'node_modules/esbuild': { version: '0.28.2' } },
        }));
        expect(() => lockedPackageVersions(root)).toThrow('pnpm-lock.yaml');
    });

    it.each(['null', '[]', 'true', 'text'])('rejects the YAML root value %s', (yaml) => {
        expect(() => lockedPackageVersions(fixture(yaml))).toThrow('Invalid pnpm lockfile');
    });

    it('rejects malformed YAML', () => {
        expect(() => lockedPackageVersions(fixture('importers: [broken'))).toThrow();
    });

    it('selects the native toolchain from the Angular build dependency graph', () => {
        const root = fixture(`
lockfileVersion: '9.0'
importers:
  .:
    devDependencies:
      '@angular/build': { version: '22.2.5(typescript@6.0.3)' }
      vite: { version: 8.3.7 }
snapshots:
  '@angular/build@22.2.5(typescript@6.0.3)':
    dependencies:
      esbuild: 0.28.2
      lmdb: 3.5.6
    optionalDependencies:
      '@parcel/watcher': 2.6.0
  esbuild@0.28.2:
    optionalDependencies:
      '@esbuild/darwin-arm64': 0.28.2
  lmdb@3.5.6:
    dependencies:
      msgpackr: 1.11.5
  msgpackr@1.11.5:
    optionalDependencies:
      msgpackr-extract: 3.0.4
  vite@8.3.7:
    dependencies:
      esbuild: 0.30.0
      lmdb: 4.0.0
      msgpackr-extract: 4.0.0
      '@parcel/watcher': 3.0.0
packages:
  '@angular/build@22.2.5': {}
  '@esbuild/darwin-arm64@0.28.2': {}
  '@parcel/watcher@2.6.0': {}
  '@parcel/watcher@3.0.0': {}
  esbuild@0.28.2: {}
  esbuild@0.30.0: {}
  lmdb@3.5.6: {}
  lmdb@4.0.0: {}
  msgpackr@1.11.5: {}
  msgpackr-extract@3.0.4: {}
  msgpackr-extract@4.0.0: {}
`);
        const versions = lockedPackageVersions(root);
        expect(versions.get('esbuild')).toBe('0.28.2');
        expect(versions.get('@parcel/watcher')).toBe('2.6.0');
        expect(versions.get('lmdb')).toBe('3.5.6');
        expect(versions.get('msgpackr-extract')).toBe('3.0.4');
        expect(versions.get('@esbuild/darwin-arm64')).toBe('0.28.2');
    });

    it('prefers a direct root version over a transitive Angular dependency', () => {
        const root = fixture(`
importers:
  .:
    devDependencies:
      '@angular/build': { version: 22.2.5 }
      esbuild: { version: 0.29.0 }
snapshots:
  '@angular/build@22.2.5':
    dependencies:
      esbuild: 0.28.2
`);
        expect(lockedPackageVersions(root).get('esbuild')).toBe('0.29.0');
    });

    it('rejects ambiguous versions within one dependency graph', () => {
        const root = fixture(`
importers:
  .:
    dependencies:
      one: { version: 1.0.0 }
      two: { version: 2.0.0 }
snapshots:
  one@1.0.0:
    dependencies:
      shared: 1.0.0
      cyclic: 1.0.0
  two@2.0.0:
    dependencies:
      shared: 2.0.0
  cyclic@1.0.0:
    dependencies:
      one: 1.0.0
packages:
  shared@1.0.0: {}
  shared@2.0.0: {}
`);
        const versions = lockedPackageVersions(root);
        expect(versions.has('shared')).toBe(false);
        expect(versions.get('cyclic')).toBe('1.0.0');
    });

    it('adds only unambiguous valid npm versions from the packages fallback', () => {
        const root = fixture(`
importers: {}
packages:
  '@scope/unique@1.2.3': { resolution: { integrity: abc } }
  single@4.5.6(peer@1.0.0): {}
  duplicate@1.0.0: {}
  duplicate@2.0.0: {}
  malformed@latest: {}
  absent-record@1.0.0: null
  array-record@1.0.0: []
  not-a-package: {}
snapshots: invalid
`);
        expect(lockedPackageVersions(root)).toEqual(new Map([
            ['@scope/unique', '1.2.3'],
            ['single', '4.5.6'],
        ]));
    });

    it('preserves a local root package when the npm fallback has the same name', () => {
        const root = fixture(`
importers:
  .:
    dependencies:
      local-package: { version: 'link:packages/local-package' }
packages:
  local-package@1.2.3: {}
`);
        expect(lockedPackageVersions(root).has('local-package')).toBe(false);
    });

    it('skips the separate pnpm 12 manager document and reads the project lockfile', () => {
        const root = fixture(`
---
lockfileVersion: '9.0'
importers:
  .:
    configDependencies: {}
    packageManagerDependencies:
      pnpm: { specifier: 12.21.0, version: 12.21.0 }
packages:
  pnpm@12.21.0: {}
  '@pnpm/exe.darwin-arm64@12.21.0': {}
---
lockfileVersion: '9.0'
importers:
  .:
    devDependencies:
      '@angular/build': { version: 22.2.5 }
snapshots:
  '@angular/build@22.2.5':
    dependencies:
      esbuild: 0.28.2
packages:
  '@angular/build@22.2.5': {}
  esbuild@0.28.2: {}
`);
        expect(lockedPackageVersions(root)).toEqual(new Map([
            ['@angular/build', '22.2.5'],
            ['esbuild', '0.28.2'],
        ]));
    });

    it('keeps separate project dependency documents isolated', () => {
        const root = fixture('importers: {}\n---\nimporters: {}\n');
        expect(() => lockedPackageVersions(root)).toThrow('project dependency document');
    });
});
