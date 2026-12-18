export function countSystem(id){return this.state.bag[id]||0;}
export function giveSystem(id,n=1){const before=this.count(id);this.state.bag[id]=Math.max(0,before+n);if(before!==this.count(id))this.bus.emit({type:'inventory',id,count:this.count(id)});}
export function useSystem(id){const item=this.data.items[id];if(!item?.heal||!this.count(id)||this.state.hp===this.state.maxHp)return false;this.give(id,-1);this.effects([{heal:item.heal}]);return true;}
