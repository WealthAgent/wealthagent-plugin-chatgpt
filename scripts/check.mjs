import assert from 'node:assert/strict';
import { checkSkills, readFiles, root, sha256, skills } from './skills.mjs';

const endpoint = 'https://mcp.wealthagent.ca';
const icon = 'assets/wealthagent-icon.png';
const inventory = ['plugin.json', 'mcp.json', 'README.md', icon, ...skills].sort();

function checkListing(listing) {
  assert.equal(listing.displayName, 'WealthAgent');
  assert.equal(listing.developerName, 'WealthAgent Inc.');
  assert.equal(listing.category, 'Finance');
  assert.equal(listing.logo, './' + icon);
  assert.equal(listing.composerIcon, './' + icon);
  assert.equal(listing.websiteURL, 'https://wealthagent.ca/en-ca/');
  assert.equal(listing.privacyPolicyURL, 'https://wealthagent.ca/privacy-policy/');
  assert.equal(listing.supportURL, 'https://wealthagent.ca/en-ca/contact/');
  assert.equal(listing.termsOfServiceURL, 'https://wealthagent.ca/terms-of-service/');
  for (const [field, limit] of [['shortDescription', 30], ['longDescription', 4000]]) {
    const value = listing[field];
    assert(typeof value === 'string' && value.trim() && value.length <= limit, 'Invalid ' + field);
  }
  const prompts = listing.defaultPrompt;
  assert(Array.isArray(prompts) && prompts.length >= 1 && prompts.length <= 3, 'Expected one to three prompts');
  const normalized = prompts.map(prompt => {
    assert(typeof prompt === 'string' && prompt.trim() && prompt.length <= 128 && !/[\r\n]/.test(prompt),
      'Expected a single-line prompt of at most 128 characters');
    return prompt.trim().replace(/\s+/g, ' ');
  });
  assert.equal(new Set(normalized).size, prompts.length, 'Duplicate prompts');
}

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
  checkListing(extension.interface);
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
