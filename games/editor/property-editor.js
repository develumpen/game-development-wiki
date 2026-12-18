export function createPropertyEditor({el,button,checkpoint,change}) {
function field(parent,label,value,assign){const l=el('label',label,parent),i=el('input',undefined,l);i.type=typeof value==='number'?'number':typeof value==='boolean'?'checkbox':'text';if(i.type==='checkbox')i.checked=value;else i.value=value??'';i.onchange=()=>{checkpoint();assign(i.type==='checkbox'?i.checked:i.type==='number'?Number(i.value):i.value);};return i;}
function inspect(parent,obj,depth=0,keys=null){for(const k of keys ? keys.filter(key=>Object.hasOwn(obj,key)) : Object.keys(obj)){const val=obj[k],row=el('div',undefined,parent);row.className='editor-field';if(val&&typeof val==='object'){const d=el('details',undefined,row);d.open=false;el('summary',k,d);inspect(d,val,depth+1);}else field(row,k,val,v=>obj[k]=v);button(row,'Remove',()=>change(()=>Array.isArray(obj)?obj.splice(Number(k),1):delete obj[k]));}
 if(!keys)button(parent,'Add field / entry',()=>{const k=Array.isArray(obj)?obj.length:prompt('Property name');if(k===null||['__proto__','constructor','prototype'].includes(k))return;const raw=prompt('JSON value','{}');if(raw!==null)change(()=>obj[k]=JSON.parse(raw));});}
function json(parent,value,assign){const d=el('details',undefined,parent);el('summary','Advanced JSON',d);const area=el('textarea',undefined,d);area.value=JSON.stringify(value,null,2);area.rows=16;button(d,'Apply JSON',()=>{const next=JSON.parse(area.value);change(()=>assign(next));});}
function asset(parent,assign){const i=el('input',undefined,parent);i.type='file';i.accept='image/png';i.onchange=()=>{const reader=new FileReader();reader.onload=()=>change(()=>assign(reader.result));reader.readAsDataURL(i.files[0]);};}

return {field,inspect,json,asset};
}
