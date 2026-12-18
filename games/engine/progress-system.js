import {resolveHint} from './quest-hints.js';
import {matchesCondition} from './interaction-systems.js';

export function questDetails(world,player,data,id) {
    const progress = world.get(player,'progress');
    const status = progress.quests[id] || 'Not started';
    const hint = status === 'complete' ? 'Quest complete.' :
        status === 'Not started' ? 'Not yet discovered.' :
        resolveHint(data.questHints?.[id],when=>matchesCondition(world,player,when)) ||
        'Review the recorded conversations.';
    return {id,name:data.quests[id],status,hint,conversations:progress.questLog[id]||[]};
}

export function enemyRecords(world,player,data) {
    return Object.entries(world.get(player,'progress').defeated)
        .filter(([,count])=>count>0)
        .map(([id,count])=>({id,count,...data.enemies[id]}));
}

export function journalEntry(data,node,map) {
    return {title:node.journalTitle||data.maps[map].name,map,lines:[...node.lines]};
}

export function recordQuestDialogue(world,player,data,node,map,effects=node.effects||[]) {
    const progress = world.get(player,'progress');
    const ids = new Set(effects.filter(effect=>effect.quest).map(effect=>effect.quest));
    for (const id of node.journalQuests||[]) {
        if (Object.hasOwn(progress.quests,id)) {
            ids.add(id);
        }
    }
    for (const id of ids) {
        if (!Object.hasOwn(data.quests,id)) {
            continue;
        }
        const entry = journalEntry(data,node,map);
        const list = progress.questLog[id] ||= [];
        if (!list.some(previous=>JSON.stringify(previous)===JSON.stringify(entry))) {
            list.push(entry);
        }
    }
}

export function recordVictory(world,player,id) {
    const defeated = world.get(player,'progress').defeated;
    defeated[id] = (defeated[id]||0)+1;
}
