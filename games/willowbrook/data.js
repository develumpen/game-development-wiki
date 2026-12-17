/* Node regression fixture: reads the same JSON as the browser. */
const fs=require('node:fs'),path=require('node:path');
const read=n=>JSON.parse(fs.readFileSync(path.join(__dirname,n),'utf8'));
const world=read('maps.json'),tileset=read('tilesets.json');
globalThis.Willowbrook={...read('scenario.json'),maps:world.maps,worldLayout:Object.fromEntries(Object.entries(world.maps).map(([id,m])=>[id,m.world])),solid:Object.keys(tileset.tiles).filter(k=>tileset.tiles[k].solid),tileset};
