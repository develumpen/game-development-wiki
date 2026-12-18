import {itemEditor} from './item-editor.js';
import {enemyEditor} from './enemy-editor.js';
import {questEditor} from './quest-editor.js?v=quest-hints-2';
import {playerEditor} from './player-editor.js';
import {characterEditor} from './character-editor.js';
import {tilesetEditor} from './tileset-editor.js';
export const editors = new Map([
    ['Items',itemEditor],['Enemies',enemyEditor],['Quests',questEditor],
    ['Player & settings',playerEditor],['Characters',characterEditor],['Objects',characterEditor],['Tilesets',tilesetEditor]
]);
export function resourceEditor(context){
    const editor=editors.get(context.kind);
    if(!editor)throw Error('No editor for '+context.kind);
    editor(context);
}
