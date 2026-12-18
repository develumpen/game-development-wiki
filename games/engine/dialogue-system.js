export function beginDialogue(world,player,lines) {
    world.get(player,'conversation').lines = [...lines];
    world.get(player,'session').mode = 'dialog';
}

export function advanceDialogue(world,player) {
    const conversation = world.get(player,'conversation');
    conversation.lines.shift();
    if (conversation.lines.length) {
        return false;
    }
    world.get(player,'session').mode = 'world';
    return true;
}

export function chooseDialogue(world,player) {
    const session = world.get(player,'session');
    const conversation = world.get(player,'conversation');
    const choice = conversation.choices[session.cursor];
    if (!choice) {
        return null;
    }
    const journal = conversation.choiceJournal;
    conversation.choiceJournal = null;
    session.mode = 'world';
    return {choice,journal};
}

export function applyDialogueChoice(game) {
    const result = chooseDialogue(game.world,game.playerEntity);
    if (!result) {
        return;
    }
    const {choice,journal} = result;
    if (journal) {
        const {node,map} = journal;
        game.recordQuestDialogue({
            ...node,
            lines:[...node.lines,'Chosen: '+choice.label,...(choice.lines||[])]
        },map,choice.effects||[]);
    }
    game.effects(choice.effects);
    if (choice.lines) {
        game.say(choice.lines);
    }
}
