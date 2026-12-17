/* Original scenario; map and event records are independent of the engine. */
(function(){
const event=(x,y,sprite,nodes,when)=>({x,y,sprite,nodes,when});
const node=(lines,effects=[],when={},enemy,journalTitle,journalQuests)=>({lines,effects,when,enemy,journalTitle,journalQuests});
const flag=flag=>({flag}), quest=(quest,status)=>({quest,status});
const gate=(x,y,map,tx,ty,when)=>({x,y,pass:true,to:{map,x:tx,y:ty},when,sprite:'door'});
const fight=(x,y,id,name,reward=[])=>event(x,y,id,[node([name,'You must go no further.'],[flag(id+x+y),...reward],{},id)],{not:id+x+y});
const map=(name,rows,events)=>({name,tiles:rows.split('|'),events});
const room=(name,w,h,walls,events)=>({name,tiles:Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>x===0||y===0||x===w-1||y===h-1||walls.some(([a,b,c,d])=>x>=a&&x<=c&&y>=b&&y<=d)?'#':'.').join('')),events});
globalThis.Innsmouth={
title:'The Bells of Innsmouth',hp:32,attack:6,moveSpeed:3,spawn:{map:'town',x:2,y:9},bag:{tonic:3},solid:['#','~','T','H'],
items:{tonic:{name:'Medicine',heal:18},ledger:{name:'Harbor ledger'},key:{name:'Iron key'},letter:{name:'Research notes'},manifest:{name:'Cargo manifest'},clapper:{name:'Bell clapper'}},
worldLayout:{town:{x:30,y:82,label:'Square'},docks:{x:105,y:82,label:'Harbor'},chapel:{x:105,y:46,label:'Chapel'},crypt:{x:185,y:46,label:'Crypt'},fishery:{x:105,y:118,label:'Fishery'},warehouse:{x:185,y:118,label:'Warehouse'}},
quests:{missing:'Find the missing researcher',bells:'Silence the midnight bell'},
questHints:{
 missing:[
 {when:{flag:'chapel'},text:'Enter the chapel from the northeast harbor exit. Search its northwest corner for Ellis.'},
 {when:{flag:'ledgerFound'},text:'Return the harbor ledger to Mrs. Ward in Innsmouth square.'},
 {when:{flag:'manifestFound'},text:'Return to the chest in the northeast fishery. Defeat its robed guard if needed.'},
 {when:{flag:'cult58'},text:'The fishery chest needs a cargo manifest. Search the warehouse through the southeast exit. Look for a clue to the strongbox code.'},
 {text:'Leave the square to the east. The fishery is at the southeast harbor exit. Defeat its guard and inspect the northeast chest.'}],
 bells:[
 {when:{flag:'clapperFound'},text:'Return to the chapel bell in the northeast corner. Defeat the bell keeper if he still stands.'},
 {when:{flag:'rescued'},text:'Enter the crypt through the southeast chapel exit. Find the clapper in the northeast and defeat its guardian.'},
 {text:'Enter the chapel from the northeast harbor exit. Find Ellis in the northwest before investigating the bell.'}]
},
enemies:{cult:{name:'Cultist',hp:18,attack:3},fish:{name:'Reef walker',hp:24,attack:4},keeper:{name:'Bell keeper',hp:30,attack:4}},
maps:{
town:map('Innsmouth square','################|#HHH....HHH....#|#HHH....HHH....#|#..............#|#..TT.....TT...#|#..............#|#HHH....HHH....#|#HHH....HHH....#|#..............#|#..............#|################',[
event(2,8,'ward',[node(['MRS. WARD','Dr. Ellis vanished last night.','He rented the room above my shop.','Every night he heard a bell from the sea.','He was tracing shipments to the old fishery.','Find the harbor ledger. The docks lie east.','Avoid the watchmen. They serve no law.'],[quest('missing','active'),flag('brief')],{not:'brief'},undefined,'Mrs. Ward - missing researcher'),node(['The east road leads to the docks.','Bring back the ledger.'],[],{not:'ledgerFound'}),node(['You found the ledger!','Ellis is held beneath the chapel.','Take this key. Stop their midnight bell.'],[flag('chapel'),quest('missing','Rescue Ellis'),quest('bells','active'),{item:'key'},{item:'tonic',n:2},{heal:32}],{not:'chapel'},undefined,'Mrs. Ward - chapel key'),node(['The chapel is north of the docks.','Do not let the bell ring.'])]),
event(7,3,'npc',[node(['FISHERMAN','The sea has been still for days.','Yet something walks beneath the pier.','The dockmen call their cargo SALT.','Remember that word if you find a locked strongbox.'],[],{},undefined,'Fisherman - cargo code',['missing'])]),
event(12,8,'crate',[node(['A discarded medical kit.'],[{item:'tonic'},flag('townKit')])],{not:'townKit'}),
gate(14,5,'docks',2,5,{flag:'brief'})]),
docks:map('Harbor','################|#~~~~~~~~~~~~~~#|#..............#|#..##...##.....#|#..##...##.....#|#..............#|#..##...##.....#|#..##...##.....#|#..............#|#..............#|################',[
gate(1,5,'town',13,5),gate(14,2,'chapel',2,8,{flag:'chapel'}),gate(14,8,'fishery',2,8),
fight(6,5,'cult','A dock watchman blocks the way.'),fight(11,8,'fish','A shape rises from the brine.'),
event(5,2,'sailor',[node(['OLD SAILOR','The fishery is at the southeast pier.','The chapel stands at the northeast end.','Keep medicine close.'],[],{},undefined,'Old sailor - directions',['missing'])]),
event(10,2,'crate',[node(['A bottle of medicine.'],[{item:'tonic'},flag('dockKit')])],{not:'dockKit'})]),
fishery:map('Abandoned fishery','################|#..............#|#..#####.......#|#......#.......#|#......#..###..#|#.........#....#|#..####...#....#|#..............#|#..............#|#..............#|################',[
gate(1,8,'docks',13,8),gate(14,9,'warehouse',2,13),fight(5,8,'cult','A robed guard steps forward.'),fight(12,3,'fish','A reef walker bares its teeth.'),
event(13,1,'crate',[node(['A guard has the key to this chest.'],[],{not:'cult58'}),node(['The chest has an empty manifest slot.','Search the warehouse to the southeast.'],[],{not:'manifestFound'},undefined,'Fishery chest - manifest',['missing']),node(['The ledger lists human cargo.','Ellis has been taken to the chapel.','Return to Mrs. Ward in the square.'],[{item:'ledger'},flag('ledgerFound')],{},undefined,'Harbor ledger',['missing'])],{not:'ledgerFound'}),
event(2,1,'crate',[node(['A medicine bottle lies in the dust.'],[{item:'tonic'},flag('fishKit')])],{not:'fishKit'})]),
chapel:map('Chapel undercroft','################|#..............#|#..##....##....#|#..##....##....#|#..............#|#..##....##....#|#..##....##....#|#..............#|#..............#|#..............#|################',[
gate(1,8,'docks',13,2),gate(14,8,'crypt',2,13,{flag:'rescued'}),fight(5,7,'cult','An initiate whispers a warning.'),fight(9,4,'fish','A pale guardian emerges.'),fight(12,2,'keeper','The bell keeper raises his staff.',[flag('keeperDown')]),
event(3,1,'ellis',[node(['ELLIS','You found me! The bell calls the reef walkers.','They took its clapper into the crypt.','The passage is at the southeast end.','Recover the clapper and defeat the keeper.','Destroy the ritual mechanism before midnight.','Here are my notes and medicine.'],[{item:'letter'},flag('rescued'),quest('missing','complete'),{item:'tonic',n:2},{heal:32}],{},undefined,'Dr. Ellis - the ritual',['bells'])],{not:'rescued'}),
event(13,1,'bell',[node(['The bell is still bound to its clapper.','Retrieve it from the crypt.'],[],{not:'clapperFound'}),node(['The rope falls silent.','Ellis escapes with the evidence.','Dawn breaks over Innsmouth.'],[quest('bells','complete'),{end:true}],{flag:'rescued'},undefined,'The midnight bell'),node(['Ellis is still trapped. Find him first.'])],{flag:'keeperDown'}),
event(2,5,'crate',[node(['A sealed medical kit.'],[{item:'tonic',n:2},flag('chapelKit')])],{not:'chapelKit'})]),
warehouse:room('Harbor warehouse',24,15,[[4,2,4,11],[8,3,12,3],[8,5,8,12],[12,7,16,7],[17,2,17,10],[20,10,20,12]],[
gate(1,13,'fishery',13,9),
event(3,12,'sailor',[node(['A frightened porter hides behind a crate.','The strongbox belongs to the midnight crew.','Their cargo code is written somewhere in town.','If you forget, their manifest mentions salt.'],[],{},undefined,'Warehouse porter',['missing'])]),
fight(6,8,'cult','A smuggler reaches for his knife.'),
event(10,10,'crate',[node(['A torn label: SALT.','The letters have been circled in red.'],[flag('codeHint')],{},undefined,'Cargo label',['missing'])]),
fight(15,5,'fish','A reef walker guards the inner storage room.'),
event(21,2,'crate',[{lines:['A locked strongbox. Three words are engraved.','Which is the cargo code?'],journalTitle:'Warehouse strongbox',journalQuests:['missing'],choices:[{label:'SALT',effects:[flag('manifestFound'),{item:'manifest'}],lines:['The lock clicks.','You take the cargo manifest.','Return to the chest in the fishery.']},{label:'FOG',lines:['The lock refuses to turn.']},{label:'TIDE',lines:['The lock refuses to turn.']}]}],{not:'manifestFound'}),
event(10,13,'crate',[node(['A medical satchel.'],[{item:'tonic',n:2},flag('warehouseKit')])],{not:'warehouseKit'})]),
crypt:room('Flooded crypt',24,15,[[4,2,4,10],[8,4,13,4],[8,6,8,12],[12,8,16,8],[18,2,18,11]],[
gate(1,13,'chapel',13,8),
event(3,11,'crate',[node(['Ellis scratched a warning into the wood.','The guardians strike hardest every third turn.','Guard when the enemy prepares a heavy blow.'])]),
fight(6,7,'fish','Something crawls out of a burial niche.'),
fight(11,11,'cult','A chanting acolyte blocks the corridor.'),
event(14,2,'crate',[node(['A copper inscription: THE SEA REMEMBERS.','The ritual binds the bell to an ancient clapper.'])]),
fight(21,5,'keeper','A crypt guardian protects the clapper.'),
event(21,2,'bell',[node(['The guardian is still watching.'],[],{not:'keeper215'}),node(['You prise the clapper free.','The distant ringing stops for a moment.','Return to the chapel bell.'],[flag('clapperFound'),{item:'clapper'}],{},undefined,'Crypt - recovered clapper',['bells'])],{not:'clapperFound'}),
event(10,13,'crate',[node(['A dry bag of medicine.'],[{item:'tonic',n:2},flag('cryptKit')])],{not:'cryptKit'})])
}};
})();
