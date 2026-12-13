import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { validateBundle } from '../src/vendor/tensor-core/index.mjs';
import { summarizeValidation } from '../src/lib/investigationLab.mjs';
import { currentSources, actionNotice, reviewSummary } from '../src/lib/recordReview.mjs';
import { checkLayerBase, layerMetadata, mergeLegacyGraphWithLayers } from '../src/lib/legacyGraph.mjs';
import { normalizeQuery, matchesQuery, discoveryResources, questionContext } from '../src/lib/investigationDiscovery.mjs';

const read = async path => JSON.parse(await readFile(new URL('../public/' + path, import.meta.url)));
const graph = await read('graphs/working/tensor.core.graph.json');
const criteria = await read('graphs/working/entry-evidence-criteria.json');
const catalog = await read('investigations/v1/catalog.json');
const profiles = await read('graphs/working/event-profiles/catalog.json');
const inventory = await read('dataset/current.json');
const resources = discoveryResources(catalog, profiles, criteria.domains);

test('both alert phrases reach the sign in case, with qualified profiles separate from base questions', () => {
  for (const query of ['suspicious login', 'Suspicious sign-in', 'suspicious sign in', 'suspicious sign‑in']) {
    assert.ok(resources.some(row => row.url === '/investigations/soc-signin/' && matchesQuery(normalizeQuery(query), row.text)));
  }
  const qualified = resources.filter(row => matchesQuery(normalizeQuery('email-mailbox-rule:Q5'), row.text));
  assert.deepEqual(qualified.map(row => row.url), ['/graphs/profiles/email-mailbox-rule/']);
  for (const id of ['Q1','Q5','Q451']) {
    const found = graph.nodes.filter(n => matchesQuery(normalizeQuery(id), n.id + ' ' + n.text, n.id));
    assert.deepEqual(found.map(n => n.id), [id]);
  }
});

test('entry hints come from evidence prerequisites and distinguish repeated predicates', () => {
  const contexts = new Map(graph.nodes.map(n => [n.id, questionContext(n, criteria.nodes[n.id], graph.entryNodeIds.includes(n.id))]));
  const rows = [...contexts.values()];
  assert.equal(rows.filter(r => r.stage === 'Start').length, 73);
  assert.equal(rows.filter(r => r.stage === 'Resume').length, 301);
  assert.notEqual(contexts.get('Q451').focus, contexts.get('Q458').focus);
  assert.equal(new Set(rows.map(r => r.label)).size, graph.nodes.length);
});

test('known definitions link to the inventory only with consistent record, layer and policy declarations', async () => {
  for (const sample of catalog.scenarios) {
    const bundle = await read('investigations/v1/' + sample.bundle);
    const report = await validateBundle(bundle);
    const source = currentSources(bundle, report);
    assert.equal(source.graph.version, inventory.graphVersion);
    assert.equal(source.definitionPath, '/investigations/v1/' + sample.definition);
    assert.equal(currentSources(bundle, { status: 'fail' }), null);
    const wrongSource = structuredClone(inventory);
    wrongSource.files.find(f => f.publicPath === inventory.graph).sha256 = '0'.repeat(64);
    assert.equal(currentSources(bundle, report, wrongSource), null);
    for (const mutate of [
      r => { r.metadata.sources.graph.version = 'obsolete'; },
      r => { r.metadata.layers[1].version = 'different'; },
      r => { r.entries.find(e => e.type === 'PolicyReference').version = 'another'; },
      r => { delete r.metadata.sources; },
    ]) {
      const changed = structuredClone(bundle);
      mutate(changed.record);
      assert.equal(currentSources(changed, await validateBundle(changed)), null);
    }
  }
  const previous = await read('core/0.1.0-draft.1/examples/case-a.bundle.json');
  assert.equal(currentSources(previous, await validateBundle(previous)), null);
});

test('completion claims and unresolved evidence remain visible after successful record validation', async () => {
  const bundle = await read('investigations/v1/soc-signin.bundle.json');
  const [action] = reviewSummary(bundle).actions;
  assert.match(actionNotice(action.stage), /Planned only/);
  action.stage = 'completed';
  action.result = 'Reported complete without a receipt';
  const report = await validateBundle(bundle);
  assert.equal(summarizeValidation(report).title, 'Record checks passed');
  const summary = reviewSummary(bundle);
  assert.match(actionNotice(summary.actions[0].stage), /corroboration is unavailable/);
  assert.ok(summary.unknown > 0 && summary.unavailable > 0);
  assert.equal(summary.unassessed.length, 0);
  bundle.record.entries = bundle.record.entries.filter(e => !e.id.endsWith(':assessment-1'));
  bundle.record.omissions.push({ expectedType: 'Assessment', reason: 'Withheld' });
  assert.equal(reviewSummary(bundle).unassessed.length, 1);
  assert.equal(reviewSummary(bundle).omissions[0].reason, 'Withheld');
});

test('Studio preserves public questions, routes, layer identities and versions through composition', async () => {
  const pack = await read('examples/layers/cloud-investigation.layers.json');
  const digest = inventory.files.find(f => f.publicPath === inventory.graph).sha256;
  checkLayerBase(pack, graph, digest);
  assert.throws(() => checkLayerBase(pack, graph, 'different'));
  const layers = pack.layers.map(l => ({ ...l, ...l.metadata }));
  for (const layer of layers) assert.deepEqual(layerMetadata(layer), layer.metadata);
  const composed = mergeLegacyGraphWithLayers(graph, layers);
  assert.deepEqual(composed.edges.slice(0, graph.edges.length), graph.edges);
  assert.equal(composed.nodes.length, graph.nodes.length + 2);
  assert.deepEqual(composed.extensions['tensor.studio:layers'].active.map(l => l.version), ['1.1','1.1']);
  const base = composed.nodes.find(n => n.id === 'Q4');
  assert.equal(base.text, criteria.nodes.Q4.predicate);
  assert.deepEqual(base.extensions['tensor.studio:overlays'].map(o => o.source.version), ['1.1','1.1']);
});
