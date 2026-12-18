import assert from 'node:assert/strict';
import { appendFileSync, cpSync, mkdtempDisposableSync, readFileSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { check } from '../scripts/check.mjs';
import { root, skills, verifyExport } from '../scripts/skills.mjs';

test('checks listing prompts, descriptions and public links', () => {
  using copy = mkdtempDisposableSync(path.join(tmpdir(), 'chatgpt-listing-'));
  cpSync(root, copy.path, { recursive: true });
  const file = path.join(copy.path, 'plugin.json');
  const plugin = JSON.parse(readFileSync(file));
  const extension = plugin.extensions['com.openai'];
  const listing = extension.interface;
  for (const change of [
    { defaultPrompt: [] }, { defaultPrompt: 'List plans' }, { defaultPrompt: ['   '] },
    { defaultPrompt: ['One', 'Two', 'Three', 'Four'] }, { defaultPrompt: ['Line\nbreak'] },
    { defaultPrompt: ['List plans', ' List  plans '] }, { defaultPrompt: ['x'.repeat(129)] },
    { shortDescription: 'x'.repeat(31) }, { longDescription: ' ' }, { termsOfServiceURL: undefined },
    { websiteURL: 'https://wealthagent.ca/' }, { supportURL: 'https://wealthagent.ca/contact/' },
    { websiteURL: 'https://example.invalid/' }, { category: '' }, { developerName: '' },
  ]) {
    extension.interface = { ...listing, ...change };
    writeFileSync(file, JSON.stringify(plugin));
    assert.throws(() => check(copy.path), assert.AssertionError);
  }
  extension.interface = { ...listing, defaultPrompt: ['x'.repeat(128)] };
  writeFileSync(file, JSON.stringify(plugin));
  check(copy.path);
});

test('rejects private files, credentials and unreviewed workflows', () => {
  using copy = mkdtempDisposableSync(path.join(tmpdir(), 'public-source-'));
  cpSync(root, copy.path, { recursive: true });
  check(copy.path);
  const file = path.join(copy.path, 'review.md');
  writeFileSync(file, 'private');
  assert.throws(() => check(copy.path), /Unexpected file/);
  unlinkSync(file);
  assert.throws(() => verifyExport(copy.path, Buffer.from('{}'), true), /Unreviewed/);
  appendFileSync(path.join(copy.path, 'README.md'), 'client_secret: example');
  assert.throws(() => check(copy.path), /credentials/);
  appendFileSync(path.join(copy.path, skills[0]), 'changed');
  assert.throws(() => check(copy.path), /differ/);
});

test('rejects linked files and unapproved connection settings', () => {
  using copy = mkdtempDisposableSync(path.join(tmpdir(), 'public-source-'));
  cpSync(root, copy.path, { recursive: true });
  const config = path.join(copy.path, 'mcp.json');
  writeFileSync(config, '{"mcpServers":{"wealthagent":{"url":"https://example.invalid"}}}');
  assert.throws(() => check(copy.path), /public endpoint/);
  unlinkSync(config);
  const file = path.join(copy.path, skills[0]);
  unlinkSync(file);
  symlinkSync(path.join(root, skills[0]), file);
  assert.throws(() => check(copy.path), /regular file/);
});
