import assert from 'node:assert/strict';
import { checkSkills, readFiles, root, sha256, skills } from './skills.mjs';

const endpoint = 'https://mcp.wealthagent.ca';
const icon = 'assets/wealthagent-icon.png';
const inventory = ['plugin.json', 'mcp.json', 'README.md', icon, ...skills].sort();

export function check(directory = root) {
  const files = readFiles(directory, inventory);
  assert.deepEqual([...files.keys()].sort(), inventory, 'Incomplete source');
  assert.equal(sha256(files.get(icon)), '7adbe267ce7f08a03bdb1b0d6d60029d9071ab0f4bfddb8e80a8bb3ac5893a35', 'Unexpected icon');
  checkSkills(files);
  assert.deepEqual(JSON.parse(files.get('mcp.json')), { $schema: 'https://agent-plugins.org/schemas/1.0.0/mcp.schema.json',
    mcpServers: { wealthagent: { type: 'streamable-http', url: endpoint } } }, 'Only the public endpoint is allowed');
  const plugin = JSON.parse(files.get('plugin.json'));
  assert.equal(plugin.name, 'wealthagent');
  assert.equal(plugin.author.name, 'WealthAgent Inc.');
  assert.match(plugin.version, /^\d+\.\d+\.\d+$/);
  assert.deepEqual(Object.keys(plugin).sort(), ['$schema', 'author', 'description', 'extensions', 'homepage', 'keywords', 'name', 'version']);
  assert.equal(plugin.$schema, 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json');
  assert.deepEqual(Object.keys(plugin.extensions), ['com.openai']);
  const extension = plugin.extensions['com.openai'];
  assert.deepEqual(Object.keys(extension), ['interface'], 'Only the public listing belongs here');
  assert.equal(extension.interface.displayName, 'WealthAgent');
  assert.equal(extension.interface.logo, './' + icon);
  assert.equal(extension.interface.composerIcon, './' + icon);
  assert.equal(extension.interface.privacyPolicyURL, 'https://wealthagent.ca/privacy-policy/');
  assert.equal(extension.interface.supportURL, 'https://wealthagent.ca/en-ca/contact/');
  const text = files.get('README.md').toString('utf8').replace(/\s+/g, ' ');
  assert([endpoint, 'Plus', 'Premium', 'legal age in Canada.', 'Connections', 'read-only',
    'https://wealthagent.ca/privacy-policy/', 'https://wealthagent.ca/en-ca/contact/'].every(term => text.includes(term)),
    'Missing public access or privacy information');
  for (const [name, bytes] of files) {
    if (name === icon) continue;
    assert(!/-----BEGIN .*PRIVATE KEY-----|\bBearer\s+\S+|\b(?:client[_-]?id|client_secret|access_token|refresh_token|password|api_key)["']?\s*[:=]\s*\S+|offline_access|\breview[_-]|\/review\//i.test(bytes.toString()),
      'Private settings or credentials in ' + name);
  }
}

if (import.meta.main) {
  check();
  console.log('Verified public ChatGPT and Codex source and seven workflows.');
}
