import {damage, createOpponent, opponentView} from './combat-components.js';

export function attackEntity(world, attacker, target) {
    return damage(world, target, world.get(attacker, 'attack').power);
}

export function retaliation(world, attacker, target, turn, guard) {
    const power = world.get(attacker, 'attack').power;
    const hit = Math.max(1, power + (turn % 3 === 0 ? 3 : 0) - (guard ? power : 0));
    damage(world, target, hit);
    return hit;
}

const attacks = {
    Attack(game) {
        attackEntity(game.world, game.playerEntity, game.opponentEntity);
        return {};
    },
    Guard() {
        return {guard: true};
    },
    Medicine(game) {
        const id = Object.keys(game.state.bag).find(key => game.count(key) && game.data.items[key]?.heal);
        return {cancel: !game.use(id)};
    },
};

export function fightSystem(id, effects) {
    this.battleJournal = null;
    if (this.opponentEntity) {
        this.world.destroy(this.opponentEntity);
    }
    this.opponentEntity = createOpponent(this.world, this.data.enemies[id]);
    this.enemy = opponentView(this.world, this.opponentEntity, this.data.enemies[id]);
    this.enemyId = id;
    this.reward = effects;
    this.turn = 0;
    this.cursor = 0;
    this.message = 'An enemy approaches.';
    this.mode = 'combat';
}

function finishVictory(game) {
    const id = game.enemyId;
    const name = game.enemy.name;
    const progress = game.world.get(game.playerEntity, 'progress');
    progress.defeated[id] = (progress.defeated[id] || 0) + 1;
    game.bus.emit({type: 'victory', id});
    game.say(['Victory!', name + ' retreats.'], () => {
        if (game.battleJournal) {
            game.recordQuestDialogue(game.battleJournal.node, game.battleJournal.map);
            game.battleJournal = null;
        }
        game.effects(game.reward);
        game.world.destroy(game.opponentEntity);
        game.opponentEntity = null;
        game.enemy = null;
        game.enemyId = null;
    });
}

export function combatSystem(action) {
    if (!Object.hasOwn(attacks, action)) {
        return;
    }
    const {guard = false, cancel = false} = attacks[action](this);
    if (cancel) {
        this.message = 'Cannot use medicine.';
        return;
    }
    if (this.world.get(this.opponentEntity, 'health').hp <= 0) {
        finishVictory(this);
        return;
    }
    this.turn++;
    const hit = retaliation(this.world, this.opponentEntity, this.playerEntity, this.turn, guard);
    this.message = (guard ? 'Guarded. ' : '') + 'Took ' + hit + ' damage.';
    if (this.turn % 3 === 2) {
        this.message = 'Heavy blow next! Guard or finish it.';
    }
    if (this.world.get(this.playerEntity, 'health').hp === 0) {
        this.mode = 'defeat';
    }
}

export const combatActions = Object.keys(attacks);
