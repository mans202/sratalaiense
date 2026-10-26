import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const page=readFileSync('app/mobile-navigation.tsx','utf8');
test('mobile navigation closes when leaving mobile viewport',()=>{
 assert.match(page,/if \(!media\.matches\) setOpen\(false\)/);
 assert.match(page,/media\.addEventListener\('change', onViewportChange\)/);
 assert.match(page,/media\.removeEventListener\('change', onViewportChange\)/);
});
test('mobile sidebar aria-hidden follows viewport changes',()=>{
 assert.match(page,/const syncVisibility/);
 assert.match(page,/media\.addEventListener\('change', syncVisibility\)/);
 assert.match(page,/media\.removeEventListener\('change', syncVisibility\)/);
});
