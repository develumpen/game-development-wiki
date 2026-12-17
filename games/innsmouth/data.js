/* Original scenario; map and event records are independent of the engine. */
(function(){
const event=(x,y,sprite,nodes,when)=>({x,y,sprite,nodes,when});
const node=(lines,effects=[],when={},enemy)=>({lines,effects,when,enemy});
const flag=flag=>({flag}), quest=(quest,status)=>({quest,status});
const gate=(x,y,map,tx,ty,when)=>({x,y,pass:true,to:{map,x:tx,y:ty},when,sprite:'door'});
const fight=(x,y,id,name,reward=[])=>event(x,y,id,[node([name,'You must go no further.'],[flag(id+x+y),...reward],{},id)],{not:id+x+y});
const map=(name,rows,events)=>({name,tiles:rows.split('|'),events});
globalThis.Innsmouth={
title:'The Bells of Innsmouth',hp:32,attack:6,moveSpeed:3,spawn:{map:'town',x:2,y:9},bag:{tonic:3},solid:['#','~','T','H'],
items:{tonic:{name:'Medicine',heal:18},ledger:{name:'Harbor ledger'},key:{name:'Iron key'},letter:{name:'Research notes'}},
quests:{missing:'Find the missing researcher',bells:'Silence the midnight bell'},
enemies:{cult:{name:'Cultist',hp:18,attack:3},fish:{name:'Reef walker',hp:24,attack:4},keeper:{name:'Bell keeper',hp:30,attack:4}},
maps:{
town:map('Innsmouth square','################|#HHH....HHH....#|#HHH....HHH....#|#..............#|#..TT.....TT...#|#..............#|#HHH....HHH....#|#HHH....HHH....#|#..............#|#..............#|################',[
event(2,8,'ward',[node(['MRS. WARD','Dr. Ellis vanished last night.','He was tracing shipments to the old fishery.','Find the harbor ledger. The docks lie east.'],[quest('missing','active'),flag('brief')],{not:'brief'}),node(['The east road leads to the docks.','Bring back the ledger.'],[],{not:'ledgerFound'}),node(['You found the ledger!','Ellis is held beneath the chapel.','Take this key. Stop their midnight bell.'],[flag('chapel'),quest('missing','Rescue Ellis'),quest('bells','active'),{item:'key'},{item:'tonic',n:2},{heal:32}],{not:'chapel'}),node(['The chapel is north of the docks.','Do not let the bell ring.'])]),
event(7,3,'npc',[node(['FISHERMAN','The sea has been still for days.','Yet something walks beneath the pier.'])]),
event(12,8,'crate',[node(['A discarded medical kit.'],[{item:'tonic'},flag('townKit')])],{not:'townKit'}),
gate(14,5,'docks',2,5,{flag:'brief'})]),
docks:map('Harbor','################|#~~~~~~~~~~~~~~#|#..............#|#..##...##.....#|#..##...##.....#|#..............#|#..##...##.....#|#..##...##.....#|#..............#|#..............#|################',[
gate(1,5,'town',13,5),gate(14,2,'chapel',2,8,{flag:'chapel'}),gate(14,8,'fishery',2,8),
fight(6,5,'cult','A dock watchman blocks the way.'),fight(11,8,'fish','A shape rises from the brine.'),
event(5,2,'sailor',[node(['OLD SAILOR','The fishery is at the southeast pier.','The chapel stands at the northeast end.','Keep medicine close.'])]),
event(10,2,'crate',[node(['A bottle of medicine.'],[{item:'tonic'},flag('dockKit')])],{not:'dockKit'})]),
fishery:map('Abandoned fishery','################|#..............#|#..#####.......#|#......#.......#|#......#..###..#|#.........#....#|#..####...#....#|#..............#|#..............#|#..............#|################',[
gate(1,8,'docks',13,8),fight(5,8,'cult','A robed guard steps forward.'),fight(12,3,'fish','A reef walker bares its teeth.'),
event(13,1,'crate',[node(['A guard has the key to this chest.'],[],{not:'cult58'}),node(['The ledger lists human cargo.','Ellis has been taken to the chapel.','Return to Mrs. Ward in the square.'],[{item:'ledger'},flag('ledgerFound')])],{not:'ledgerFound'}),
event(2,1,'crate',[node(['A medicine bottle lies in the dust.'],[{item:'tonic'},flag('fishKit')])],{not:'fishKit'})]),
chapel:map('Chapel undercroft','################|#..............#|#..##....##....#|#..##....##....#|#..............#|#..##....##....#|#..##....##....#|#..............#|#..............#|#..............#|################',[
gate(1,8,'docks',13,2),fight(5,7,'cult','An initiate whispers a warning.'),fight(9,4,'fish','A pale guardian emerges.'),fight(12,2,'keeper','The bell keeper raises his staff.',[flag('keeperDown')]),
event(3,1,'ellis',[node(['ELLIS','You found me! The bell calls the reef walkers.','Defeat the keeper, then cut the bell rope.','Here are my notes.'],[{item:'letter'},flag('rescued'),quest('missing','complete'),{heal:32}])],{not:'rescued'}),
event(13,1,'bell',[node(['The rope falls silent.','Ellis escapes with the evidence.','Dawn breaks over Innsmouth.'],[quest('bells','complete'),{end:true}],{flag:'rescued'}),node(['Ellis is still trapped. Find him first.'])],{flag:'keeperDown'}),
event(2,5,'crate',[node(['A sealed medical kit.'],[{item:'tonic',n:2},flag('chapelKit')])],{not:'chapelKit'})])
}};
})();
