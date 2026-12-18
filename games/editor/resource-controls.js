import {createElement as el} from './ui.js';
export function group(parent,title,description) {
    const section=el('section',parent,undefined,'resource-form-group');
    el('h4',section,title);
    if(description) el('p',section,description,'map-muted');
    return section;
}
export function control(parent,label,value,save,{type='text',min,max,step,options}={}) {
    const row=el('label',parent,undefined,'resource-control');
    el('span',row,label);
    const input=el(options?'select':'input',row);
    if(options) for(const [id,name] of options) el('option',input,name).value=id;
    else {
        input.type=type;
        if(min!==undefined) input.min=min;
        if(max!==undefined) input.max=max;
        if(step!==undefined) input.step=step;
        input.required=type!=='checkbox';
    }
    if(type==='checkbox') input.checked=Boolean(value);
    else input.value=value??'';
    input.onchange=()=>{
        input.setCustomValidity('');
        if(!input.checkValidity()){input.reportValidity();return;}
        const next=type==='checkbox'?input.checked:type==='number'?input.valueAsNumber:input.value.trim();
        if(type==='text'&&!options&&!next){input.setCustomValidity('Enter a value');input.reportValidity();return;}
        save(next);
    };
    return input;
}
export const number=(parent,label,value,save,min=0,step=1)=>control(parent,label,value,save,{type:'number',min,step});
export function multiline(parent,label,value,save){const row=el('label',parent,undefined,'resource-control');el('span',row,label);const area=el('textarea',row);area.rows=4;area.value=value;area.onchange=()=>save(area.value);return area;}
