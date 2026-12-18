// Explicit authoring category, with compatibility for legacy Willowbrook events.
export function eventKind(event){
    if(event.pass)return 'exit';
    if(event.kind==='object'||event.kind==='character')return event.kind;
    if(!event.sprite)return 'object';
    return /^chest$/i.test(event.sprite)?'object':'character';
}
