import assert from 'node:assert/strict';
import { getNextAutoSkipSegment, getSponsorBlockSegmentKey } from './sponsorblockPolicy.js';

const sponsor = { UUID: 's1', category: 'sponsor', segment: [30, 45] };
const intro = { UUID: 'i1', category: 'intro', segment: [5, 12] };
const outro = { UUID: 'o1', category: 'outro', segment: [90, 100] };

assert.equal(
  getNextAutoSkipSegment([sponsor], ['sponsor'], ['sponsor'], 0),
  sponsor,
  'Sponsor segments stay automatic even if an old config listed them as manual'
);
assert.equal(
  getNextAutoSkipSegment([intro], ['intro'], ['intro'], 0),
  null,
  'Other categories selected for manual-only mode are not auto-skipped'
);
assert.equal(
  getNextAutoSkipSegment([sponsor], ['sponsor'], [], 35),
  sponsor,
  'A seek into the middle of a sponsor segment schedules an immediate skip'
);
assert.equal(
  getNextAutoSkipSegment([sponsor], ['sponsor'], [], 45),
  null,
  'Completed segments are ignored'
);
assert.equal(
  getNextAutoSkipSegment([outro, sponsor], ['sponsor', 'outro'], [], 0),
  sponsor,
  'The earliest enabled automatic segment is selected'
);
assert.equal(
  getNextAutoSkipSegment([{ category: 'sponsor', segment: [4, 4] }], ['sponsor'], [], 0),
  null,
  'Invalid zero-length segments are ignored'
);
assert.equal(getSponsorBlockSegmentKey(sponsor), 's1');

console.log('SponsorBlock scheduler policy tests passed');
