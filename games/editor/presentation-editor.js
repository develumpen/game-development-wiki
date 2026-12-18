import {group,control,multiline} from './resource-controls.js';
export function presentationEditor({parent,project,commit}){
    const p=project.presentation;
    const screens=group(parent,'Game screens');
    multiline(screens,'Opening message',p.intro.join('\n'),v=>commit(()=>p.intro=v.split('\n')));
    for(const [key,label] of [['ending','Victory heading'],['endingText','Victory message'],['defeat','Defeat heading'],['defeatText','Defeat message']])control(screens,label,p[key],v=>commit(()=>p[key]=v));
    const palette=group(parent,'Color palette','The engine uses sixteen indexed colors.');
    p.palette.forEach((color,i)=>control(palette,'Color '+(i+1),color,v=>commit(()=>p.palette[i]=v),{type:'color'}));
}
