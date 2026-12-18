import {recordVictory} from './progress-system.js';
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

const attacks = Object.freeze({Attack:true,Guard:true,Medicine:true});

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
    recordVictory(game.world,game.playerEntity,id);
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

export function resolveCombatTurn(world,player,opponent,action,useMedicine=()=>false) {
    const battle = world.get(player,'battle');
    if (!Object.hasOwn(attacks,action)) {
        return 'ignored';
    }
    if (action === 'Medicine' && !useMedicine()) {
        battle.message = 'Cannot use medicine.';
        return 'cancelled';
    }
    if (action === 'Attack') {
        attackEntity(world,player,opponent);
    }
    if (world.get(opponent,'health').hp <= 0) {
        return 'victory';
    }
    const guard = action === 'Guard';
    battle.turn++;
    const hit = retaliation(world,opponent,player,battle.turn,guard);
    battle.message = (guard ? 'Guarded. ' : '') + 'Took ' + hit + ' damage.';
    if (battle.turn % 3 === 2) {
        battle.message = 'Heavy blow next! Guard or finish it.';
    }
    if (world.get(player,'health').hp === 0) {
        world.get(player,'session').mode = 'defeat';
        return 'defeat';
    }
    return 'continue';
}

export function combatSystem(action) {
    if (this.mode !== 'combat' || !this.opponentEntity) {
        return;
    }
    const result = resolveCombatTurn(this.world,this.playerEntity,this.opponentEntity,action,()=>{
        const bag = this.world.get(this.playerEntity,'inventory').bag;
        const id = Object.keys(bag).find(key=>this.count(key)&&this.data.items[key]?.heal);
        return this.use(id);
    });
    if (result === 'victory') {
        finishVictory(this);
    }
}

export const combatActions = Object.keys(attacks);
