import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source = await readFile(new URL('./history.js',import.meta.url),'utf8');
const {History} = await import('data:text/javascript,'+encodeURIComponent(source));
test('snapshots are isolated and undo and redo are symmetric',()=>{
    const history=new History();
    const state={map:{x:1}};
    history.checkpoint(state);
    state.map.x=2;
    const previous=history.undo(state);
    assert.equal(previous.map.x,1);
    assert.equal(history.redo(previous).map.x,2);
});
test('new edits invalidate redo and history is bounded',()=>{
    const history=new History(1);
    history.checkpoint({x:1});
    history.checkpoint({x:2});
    assert.deepEqual(history.undo({x:3}),{x:2});
    assert.equal(history.undo({x:2}),null);
    history.checkpoint({x:2});
    assert.equal(history.redo({x:4}),null);
});
