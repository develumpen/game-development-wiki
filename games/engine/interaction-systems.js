import {restoreHealth, itemCount, changeInventory} from './inventory-systems.js';
import {Component,interactionOf} from './scene-ecs.js';
import {positionOf} from './collision-system.js';

export function matchesCondition(world, player, condition = {}) {
    const {flags} = world.get(player, 'progress');
    return (!condition.flag || !!flags[condition.flag]) &&
        (!condition.not || !flags[condition.not]) &&
        (!condition.item || itemCount(world, player, condition.item) > 0);
}

export function applyEffects(world, player, effects = [], notify = () => {}) {
    const progress = world.get(player, 'progress');
    let ended = false;
    for (const effect of effects) {
        if (effect.item) {
            const {before, count} = changeInventory(world, player, effect.item, effect.n ?? 1);
            if (before !== count) {
                notify({type: 'inventory', id: effect.item, count});
            }
        }
        if (effect.flag) {
            progress.flags[effect.flag] = true;
        }
        if (effect.quest) {
            progress.quests[effect.quest] = effect.status;
            notify({type: 'quest', id: effect.quest, status: effect.status});
        }
        if (effect.heal) {
            restoreHealth(world, player, effect.heal);
        }
        if (effect.end) {
            ended = true;
        }
    }
    return {ended};
}

export function activeEvents(world, player) {
    const map = world.get(player, Component.position).map;
    return [...world.query(Component.position, Component.event)].filter(id => {
        const position = world.get(id, Component.position);
        const event = interactionOf(world,id);
        return position.mapId === map && matchesCondition(world, player, event.when);
    });
}

export function findInteraction(world, player, active) {
    const position = positionOf(world, player);
    const {facing} = world.get(player, 'locomotion');
    let nearest = null;
    let distance = 1.65;
    for (const id of active) {
        if (interactionOf(world,id).pass) {
            continue;
        }
        const target = positionOf(world, id);
        const dx = target.x - position.x;
        const dy = target.y - position.y;
        const length = Math.hypot(dx, dy);
        if (length < distance && dx * facing[0] + dy * facing[1] > 0.15) {
            nearest = id;
            distance = length;
        }
    }
    return nearest;
}

export function selectDialogue(world, player, entity) {
    return world.get(entity, Component.dialogue)?.find(node =>
        matchesCondition(world, player, node.when));
}

export function eligibleSystem(condition = {}) {
    return matchesCondition(this.world, this.playerEntity, condition);
}

export function effectsSystem(list = []) {
    const result = applyEffects(this.world, this.playerEntity, list, event => this.bus.emit(event));
    if (result.ended) {
        this.mode = 'end';
    }
}

export function nearbyEventSystem() {
    const id = nearbyEntitySystem.call(this);
    return id === null ? undefined : this.world.get(id, Component.event).event;
}

export function nearbyEntitySystem() {
    return findInteraction(this.world,this.playerEntity,activeEvents(this.world,this.playerEntity));
}

export function interactSystem(event) {
    return interactEntitySystem.call(this,event?.entityId);
}

export function interactEntitySystem(id) {
    if (id == null) {
        return;
    }
    const interaction = interactionOf(this.world,id);
    if (interaction.to) {
        Object.assign(this.world.get(this.playerEntity,Component.position),interaction.to);
        return;
    }
    const node = selectDialogue(this.world, this.playerEntity, id);
    if (!node) {
        return;
    }
    this.say(node.lines, () => {
        if (node.enemy) {
            this.fight(node.enemy, node.effects);
            this.battleJournal = {node, map: this.state.map};
        } else if (node.choices) {
            this.choices = node.choices;
            this.choiceJournal = {node, map: this.state.map};
            this.recordQuestDialogue(node, this.state.map, []);
            this.cursor = 0;
            this.mode = 'choice';
        } else {
            this.recordQuestDialogue(node, this.state.map);
            this.effects(node.effects);
        }
    });
}
