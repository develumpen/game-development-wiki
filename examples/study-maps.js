import {decodeProject} from '../games/engine/project-ecs.js';

export const studies = Object.freeze({
    'example-square-no-scroll': {
        name: 'Drawing a tile atlas',
        mode: 'atlas',
        width: 160,
        height: 160,
        spawn: [4, 5],
        rows: [
            '..........',
            '..PPP.....',
            '..P.P.....',
            '..PPP.....',
            '.....FFFF.',
            '.....FFFF.',
            '.B~~~~B...',
            '.BJJJJB...',
            '.B~~~~B...',
            '..........',
        ],
    },
    'example-square-layers': {
        name: 'Layers and sprite depth',
        mode: 'depth',
        width: 160,
        height: 160,
        spawn: [5, 6],
        rows: [
            '..........',
            '..T....T..',
            '..........',
            '.....P....',
            '..T..P.T..',
            '.....P....',
            'PPPPPPPPPP',
            '.....P....',
            '..T..P....',
            '..........',
        ],
    },
    'example-square-scroll': {
        name: 'Scrolling a viewport',
        mode: 'scroll',
        width: 240,
        height: 160,
        spawn: [11, 9],
        source: 'farm',
    },
    'example-square-logic-grid': {
        name: 'Character collision and camera follow',
        mode: 'collision',
        width: 240,
        height: 160,
        spawn: [11, 9],
        source: 'woods',
    },
    'example-performance-offcanvas': {
        name: 'Caching layers offscreen',
        mode: 'cache',
        width: 240,
        height: 160,
        spawn: [11, 9],
        source: 'farm',
    },
    'example-input-playground': {
        name: 'Input playground',
        mode: 'input',
        width: 160,
        height: 160,
        spawn: [5, 5],
        rows: [
            'TTTTTTTTTT',
            'T........T',
            'T..P.....T',
            'T..P..T..T',
            'T..P.....T',
            'TPPPPPPPPT',
            'T..P.....T',
            'T..P..T..T',
            'T........T',
            'TTTTTTTTTT',
        ],
    },
});

export const mapFormat = 'willowbrook-map-v1';

export function studyHasActor(study) {
    return ['depth', 'collision', 'input'].includes(study.mode);
}

// Each example owns its map while reusing the game's tileset and animations.
export function createNativeStudyProject(original, id) {
    if (!Object.hasOwn(studies, id)) {
        throw Error('Unknown tilemap study: ' + id);
    }
    const study = studies[id];
    if (original?.version !== 2) {
        throw Error('Native study project required');
    }
    const project = structuredClone(original);
    let map;
    if (study.source) {
        map = structuredClone(project.world.maps[study.source]);
    } else {
        map = {
            tileset: 'town',
            world: { x: 0, y: 0 },
            tiles: [...study.rows],
        };
    }
    map.name = study.name;
    delete map.events;
    project.id = id;
    project.scenario.title = study.name;
    const player = project.entities.find(record=>record.id==='player');
    player.components.position = {map:'main',x:study.spawn[0],y:study.spawn[1]};
    project.entities = [player];
    project.world.maps = { main: map };
    return project;
}

// Compatibility projection for older editor consumers.
export function createStudyProject(original,id) {
    return decodeProject(createNativeStudyProject(original,id));
}
