import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { caseModel } from '../src/lib/caseInvestigations.mjs';
import { labPath } from '../src/lib/labPath.mjs';

const read = async (id) =>
  caseModel(
    JSON.parse(
      await readFile(new URL('../public/investigations/v1/' + id + '.bundle.json', import.meta.url), 'utf8'),
    ),
  );

test('both cloud checks branch from Q4 and light only after assessment', async () => {
  const model = await read('cloud-review');
  const end = labPath(model, 2);
  assert.deepEqual(
    end.edges.map((e) => [e.fromStep, e.to.step]),
    [
      [1, 2],
      [1, 3],
    ],
  );
  assert.deepEqual(
    end.points.map((p) => p.layerId),
    ['public', 'vendor', 'company'],
  );
  const middle = labPath(model, 1);
  assert.deepEqual(
    middle.points.map((p) => p.layerId),
    ['public', 'vendor'],
  );
  assert.equal(labPath(model, 0).edges.length, 0);
});
test('revision uses one marker and retains the original selected branch', async () => {
  const model = await read('attachment-host-tool');
  const revised = labPath(model, 5);
  assert.equal(revised.points.length, 5);
  assert.equal(revised.current.revisedFrom, 5);
  assert.equal(revised.edges.length, 4);
  assert.equal(labPath(model, 6).edges.at(-1).fromStep, 5);
});
test('parallel branches and returns follow decision targets, not frame order', async () => {
  const model = await read('parallel-followup');
  const { points, edges, current } = labPath(model, 7);
  assert.equal(points.length, 8);
  assert.equal(points.filter((p) => p.category === 'Identity').length, 2);
  assert.equal(edges.find((e) => e.to === current).fromStep, 7);
  assert.equal(edges.find((e) => e.to.step === 3).fromStep, 1);
  assert.equal(edges.find((e) => e.to.step === 4).fromStep, 2);
});
