---
title: Game Programming Patterns — JavaScript
description: "Nineteen game programming patterns with independent modern JavaScript examples."
section: Books
nav_order: 2
---

This independent companion to [Robert Nystrom's Game Programming Patterns](https://gameprogrammingpatterns.com/contents.html) demonstrates the book's pattern catalog with original JavaScript examples. It is not a translation of the book's prose. Patterns are named solutions to recurring design problems, not mandatory layers. Start with simple code and introduce a pattern when its tradeoffs fit the problem.

Each snippet is independent; run it in a modern browser console (the Singleton example is an ES module). Assertions demonstrate expected behavior. No framework is required. The browser manages memory and presentation differently from C++, so manual allocation and pointer manipulation are intentionally omitted.

## Design patterns

### Command

Represent an action as a callable value so input, AI and replay can share an interface.

```javascript
const commands = {left: p => p.x--, right: p => p.x++};
const player = {x: 0};
const replay = ['right', 'right', 'left'];
for (const key of replay) commands[key](player);
console.assert(player.x === 1);
```

**Tradeoffs:** Record serializable action IDs, not closures, for persistent replays.

[Original chapter](https://gameprogrammingpatterns.com/command.html).

### Flyweight

Share immutable intrinsic data while keeping per-instance state separate.

```javascript
const cultist = Object.freeze({sprite: 'cultist', maxHp: 12});
const spawn = type => ({type, hp: type.maxHp});
const a = spawn(cultist), b = spawn(cultist);
a.hp--;
console.assert(a.type === b.type && b.hp === 12);
```

**Tradeoffs:** Freeze nested definitions too when necessary; do not share mutable HP.

[Original chapter](https://gameprogrammingpatterns.com/flyweight.html).

### Observer

Notify interested systems immediately without knowing their identities.

```javascript
const listeners = new Set();
const subscribe = fn => (listeners.add(fn), () => listeners.delete(fn));
const emit = event => { for (const fn of [...listeners]) fn(event); };
let kills = 0;
const off = subscribe(e => { if (e.type === 'defeat') kills++; });
emit({type: 'defeat'}); off();
console.assert(kills === 1);
```

**Tradeoffs:** Unsubscribe on teardown; synchronous listeners can cause reentrancy.

[Original chapter](https://gameprogrammingpatterns.com/observer.html).

### Prototype

Create a new object from an existing example rather than duplicating setup.

```javascript
const template = {hp: 10, bag: ['tonic']};
const enemy = structuredClone(template);
enemy.bag.push('key');
console.assert(template.bag.length === 1);
```

**Tradeoffs:** structuredClone is for cloneable data, not functions or custom class behavior; factories often fit better.

[Original chapter](https://gameprogrammingpatterns.com/prototype.html).

### Singleton

Keep one instance within an explicit scope, such as an ES module.

```javascript
// settings.js (one instance per module graph)
export const settings = {volume: 0.5};
// Other modules import {settings} from './settings.js';
```

**Tradeoffs:** Prefer per-game dependencies when multiple console instances or tests need isolation.

[Original chapter](https://gameprogrammingpatterns.com/singleton.html).

### State

Make behavior depend on an explicit mode and its allowed transitions.

```javascript
const states = {world: {talk: 'dialog'}, dialog: {close: 'world'}};
let mode = 'world';
function dispatch(action) { mode = states[mode][action] ?? mode; }
dispatch('talk');
console.assert(mode === 'dialog');
```

**Tradeoffs:** Use transition tables for simple modes; state objects help when modes own complex behavior.

[Original chapter](https://gameprogrammingpatterns.com/state.html).

## Sequencing patterns

### Double Buffer

Read a stable snapshot while computing the next one.

```javascript
let current = [0, 1, 0], next = [...current];
for (let i = 0; i < current.length; i++) next[i] = current[(i+2)%3];
[current, next] = [next, current];
console.assert(current.join() === '0,0,1');
```

**Tradeoffs:** Useful for simultaneous simulation updates; browser canvas presentation is already managed by the browser.

[Original chapter](https://gameprogrammingpatterns.com/double-buffer.html).

### Game Loop

Advance simulation independently of input and render at display cadence.

```javascript
let previous, frame;
function tick(now) {
  const dt = Math.min((now - (previous ?? now))/1000, 0.05);
  previous = now;
  update(dt); render();
  frame = requestAnimationFrame(tick);
}
let x = 0;
function update(dt) { x += 10*dt; }
function render() { /* draw x on canvas */ }
frame = requestAnimationFrame(tick);
// On unmount: cancelAnimationFrame(frame);
```

**Tradeoffs:** Use fixed steps for deterministic simulations; clamp long gaps and stop on teardown.

[Original chapter](https://gameprogrammingpatterns.com/game-loop.html).

### Update Method

Give independently active objects a common per-step interface.

```javascript
const entities = [{x: 0, update(dt) { this.x += 2*dt; }}];
for (const entity of [...entities]) entity.update(0.5);
console.assert(entities[0].x === 1);
```

**Tradeoffs:** Defer additions/removals when ordering matters.

[Original chapter](https://gameprogrammingpatterns.com/update-method.html).

## Behavioral patterns

### Bytecode

Interpret a small validated instruction vocabulary instead of executing arbitrary scripts.

```javascript
const program = [['heal', 3], ['damage', 1]];
const actor = {hp: 5, maxHp: 10};
const ops = {heal: n => actor.hp = Math.min(actor.maxHp, actor.hp+n), damage: n => actor.hp = Math.max(0,actor.hp-n)};
for (const [op,n] of program) {
  if (!Object.hasOwn(ops,op) || !Number.isSafeInteger(n) || n<0) throw Error('Invalid instruction');
  ops[op](n);
}
console.assert(actor.hp === 7);
```

**Tradeoffs:** Bound script length and execution cost; never use eval for untrusted content.

[Original chapter](https://gameprogrammingpatterns.com/bytecode.html).

### Subclass Sandbox

Expose a narrow set of gameplay operations to custom behaviors.

```javascript
function runAbility(ability, target) {
  const api = Object.freeze({damage: n => { target.hp = Math.max(0,target.hp-n); }});
  ability(api);
}
const target = {hp: 8};
runAbility(api => api.damage(3), target);
console.assert(target.hp === 5);
```

**Tradeoffs:** Composition replaces much inheritance boilerplate; this is not a security sandbox.

[Original chapter](https://gameprogrammingpatterns.com/subclass-sandbox.html).

### Type Object

Store gameplay types as data rather than one subclass per enemy.

```javascript
const types = {cultist: {hp: 12, attack: 3}, walker: {hp: 18, attack: 4}};
function spawn(id) { const type = types[id]; return {id, hp: type.hp, attack: type.attack}; }
console.assert(spawn('walker').hp === 18);
```

**Tradeoffs:** Validate data at load time; separate mutable instance state from type definitions.

[Original chapter](https://gameprogrammingpatterns.com/type-object.html).

## Decoupling patterns

### Component

Compose capabilities instead of requiring a deep entity inheritance tree.

```javascript
const entity = {position: {x: 0,y: 0}, velocity: {x: 2,y: 0}};
function movement(entities, dt) {
  for (const e of entities) if (e.position && e.velocity) {
    e.position.x += e.velocity.x*dt; e.position.y += e.velocity.y*dt;
  }
}
movement([entity], 0.5);
console.assert(entity.position.x === 1);
```

**Tradeoffs:** Use simple objects until profiling or entity counts justify a full ECS.

[Original chapter](https://gameprogrammingpatterns.com/component.html).

### Event Queue

Defer event handling to a deliberate point in the update cycle.

```javascript
let pending = [];
const post = e => pending.push(e);
function drain(handle) { const batch = pending; pending = []; for (const e of batch) handle(e); }
let kills = 0;
post({type:'defeat'});
drain(e => { if (e.type === 'defeat') kills++; });
console.assert(kills === 1);
```

**Tradeoffs:** Events posted during drain wait for the next batch; capture values rather than stale mutable references.

[Original chapter](https://gameprogrammingpatterns.com/event-queue.html).

### Service Locator

Resolve shared services through a scoped registry rather than hard-coding implementations.

```javascript
const services = new Map([['audio', {play: id => console.log(id)}]]);
function playHit(registry) { registry.get('audio')?.play('hit'); }
playHit(services);
```

**Tradeoffs:** Prefer explicit injection for required dependencies; avoid a global registry hiding dependencies.

[Original chapter](https://gameprogrammingpatterns.com/service-locator.html).

## Optimization patterns

### Data Locality

Use compact numeric storage for hot loops when measurements justify it.

```javascript
const x = new Float32Array([0, 2]);
const vx = new Float32Array([2, 4]);
for (let i = 0; i < x.length; i++) x[i] += vx[i]*0.5;
console.assert(x[1] === 4);
```

**Tradeoffs:** Typed arrays have specified numeric representation; ordinary object layout is engine-dependent.

[Original chapter](https://gameprogrammingpatterns.com/data-locality.html).

### Dirty Flag

Recompute derived data only after its inputs change.

```javascript
let hp = 10, dirty = true, label;
function setHp(value) { hp = value; dirty = true; }
function getLabel() { if (dirty) { label = 'HP '+hp; dirty = false; } return label; }
setHp(7);
console.assert(getLabel() === 'HP 7');
```

**Tradeoffs:** Every mutation path must invalidate the cache; do not cache cheap values without evidence.

[Original chapter](https://gameprogrammingpatterns.com/dirty-flag.html).

### Object Pool

Reuse a bounded set of temporary objects rather than repeatedly allocating them.

```javascript
const pool = Array.from({length: 4}, () => ({active:false,x:0}));
function acquire(x) { const p = pool.find(p => !p.active); if (!p) return null; Object.assign(p,{active:true,x}); return p; }
function release(p) { p.active = false; p.x = 0; }
const p = acquire(3); release(p);
console.assert(acquire(5) === p);
```

**Tradeoffs:** Specify overflow behavior, reset all fields and measure GC before adding pools.

[Original chapter](https://gameprogrammingpatterns.com/object-pool.html).

### Spatial Partition

Index objects by location so local queries need not scan the whole world.

```javascript
const cells = new Map();
const key = (x,y) => `${Math.floor(x/4)},${Math.floor(y/4)}`;
function insert(e) { const k = key(e.x,e.y); if (!cells.has(k)) cells.set(k,[]); cells.get(k).push(e); }
insert({x:1,y:2});
console.assert(cells.get(key(0,0)).length === 1);
```

**Tradeoffs:** For moving objects update membership; radius searches must inspect all overlapping cells and filter by distance.

[Original chapter](https://gameprogrammingpatterns.com/spatial-partition.html).

## Architecture and practical application

Separate game rules, presentation and scenario data. The Innsmouth demo uses a tile RPG runtime and separate scenario data and pixel art. Its existing mode field is a simple State pattern; enemy and item definitions are Type Objects; the browser animation callback supplies the Game Loop. Use commands for discrete input, observer notifications for gameplay changes, and a queue only when deferred processing is required. Tile collision already uses a grid; a second spatial index is unnecessary for a small map. Avoid adding global singletons or pools merely to demonstrate them.

## References

- [Original book and contents](https://gameprogrammingpatterns.com/contents.html), Robert Nystrom.
- [Author's source repository](https://github.com/munificent/game-programming-patterns).
- [Reading list]({{ '/books/' | relative_url }}).
