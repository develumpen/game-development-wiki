import {cellLine} from './map-model.js';
import {blockedTile} from '../engine/world.js';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const isField=target=>target.closest('input,textarea,select,button,[contenteditable],dialog');
export function bindMapInput({canvas,viewport,editor,expand,coordLabel,w,h,size,state,m,p,draw,activate,applyCells,endStroke,quick,setTool,undoEdit,redoEdit}) {
  function point(e){
    const r=canvas.getBoundingClientRect();
    const x=Math.floor((e.clientX-r.left)*w/r.width),y=Math.floor((e.clientY-r.top)*h/r.height);
    return x>=0&&y>=0&&x<w&&y<h?[x,y]:null;
  }
  function updateHover(pos){
    state.hover=pos;coordLabel.textContent=pos?'X '+pos[0]+' · Y '+pos[1]:'—';draw();
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0&&e.button!==1)return;
    e.preventDefault();canvas.focus({preventScroll:true});
    if(state.tool==='pan'||e.button===1){state.stroke={pan:true,x:e.clientX,y:e.clientY,left:viewport.scrollLeft,top:viewport.scrollTop};canvas.setPointerCapture(e.pointerId);return;}
    updateHover(point(e));
    if(state.tool==='moveCollision'&&state.hover&&!state.collisionSource&&blockedTile(m,p.tilesets,...state.hover)){
      state.collisionSource=state.hover;state.collisionDrag={source:state.hover,target:state.hover,id:e.pointerId};canvas.setPointerCapture(e.pointerId);draw();return;
    }
    activate(state.hover);
    if(state.stroke)canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(state.collisionDrag?.id===e.pointerId){state.collisionDrag.target=point(e);draw();return;}
    if(state.stroke?.pan){viewport.scrollLeft=state.stroke.left+state.stroke.x-e.clientX;viewport.scrollTop=state.stroke.top+state.stroke.y-e.clientY;return;}
    const pos=point(e);
    if(!pos){if(state.stroke&&!state.rectangle)state.stroke.last=null;return;}
    updateHover(pos);
    if(state.stroke&&!state.rectangle){applyCells(state.stroke.last?cellLine(state.stroke.last,pos):[pos]);state.stroke.last=pos;}
  };
  canvas.onpointerup=e=>{
    if(state.collisionDrag?.id===e.pointerId){
      const {source}=state.collisionDrag,target=point(e);state.collisionDrag=null;
      if(target&&!same(source,target)){activate(target);state.collisionSource=null;}
      else if(!target)state.collisionSource=null;
      draw();return;
    }
    endStroke();
  };
  canvas.onpointercancel=()=>{state.stroke=null;state.rectangle=null;state.collisionDrag=null;state.collisionSource=null;draw();};
  canvas.onlostpointercapture=()=>{state.stroke=null;state.rectangle=null;if(state.collisionDrag){state.collisionDrag=null;state.collisionSource=null;}draw();};
  canvas.onpointerleave=()=>{if(!state.stroke)updateHover(null);};
  canvas.oncontextmenu=e=>{e.preventDefault();const pos=point(e);if(pos)quick(...pos);};
  canvas.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();const [x,y]=state.hover||[0,0];
      updateHover([Math.max(0,Math.min(w-1,x+(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0))),Math.max(0,Math.min(h-1,y+(e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0)))]);
      viewport.scrollLeft=Math.max(0,Math.min(state.hover[0]*size*state.zoom,Math.max(viewport.scrollLeft,(state.hover[0]+1)*size*state.zoom-viewport.clientWidth)));
      viewport.scrollTop=Math.max(0,Math.min(state.hover[1]*size*state.zoom,Math.max(viewport.scrollTop,(state.hover[1]+1)*size*state.zoom-viewport.clientHeight)));
    }else if(e.key==='Enter'||e.key===' '){e.preventDefault();activate(state.hover||[0,0]);endStroke();}
  };
  editor.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&editor.classList.contains('map-expanded')&&!e.target.closest('dialog')){expand.click();return;}
    if(isField(e.target))return;
    const key=e.key.toLowerCase();
    if((e.ctrlKey||e.metaKey)&&key==='z'){e.preventDefault();e.shiftKey?redoEdit():undoEdit();return;}
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    const shortcut={b:'brush',e:'erase',g:'fill',r:'rect',i:'pick',v:'select',h:'pan',m:'moveCollision'}[key];
    if(shortcut){e.preventDefault();setTool(shortcut);}
  });

}
