import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../game.js',import.meta.url),'utf8');
const styles=readFileSync(new URL('../styles.css',import.meta.url),'utf8');
const html=readFileSync(new URL('../classic.html',import.meta.url),'utf8');
const manifest=JSON.parse(readFileSync(new URL('../manifest.webmanifest',import.meta.url),'utf8'));

function literal(name,open,close){
  const marker=`const ${name} = ${open}`;
  const start=source.indexOf(marker);
  assert.ok(start>=0,`missing ${name}`);
  const from=start+`const ${name} = `.length;
  let depth=0;
  for(let i=from;i<source.length;i++){
    if(source[i]===open) depth++;
    else if(source[i]===close && --depth===0) return Function(`return ${source.slice(from,i+1)}`)();
  }
  throw new Error(`unterminated ${name}`);
}

const worlds=literal('LEVELS','[',']');
const weapons=literal('WEAPONS','[',']');
const roles=literal('WEAPON_ROLES','{','}');
const suitHeadColors=literal('SUIT_HEAD_COLORS','{','}');

function gameFunction(name,context){
  const start=source.indexOf(`function ${name}(`);
  assert.ok(start>=0,`missing ${name}`);
  const open=source.indexOf('{',start);
  let depth=0;
  for(let i=open;i<source.length;i++){
    if(source[i]==='{')depth++;
    else if(source[i]==='}' && --depth===0){
      return runInNewContext(`(${source.slice(start,i+1)})`,context);
    }
  }
  throw new Error(`unterminated ${name}`);
}

function checkpoints(world){
  const ground=world.platforms.filter(p=>p[3]>=50&&p[2]>=260&&p[1]<=610);
  const marks=world.width>7000?[.34,.68]:[.52];
  return marks.map(fraction=>{
    const target=world.width*fraction;
    const p=ground.reduce((best,item)=>Math.abs(item[0]+item[2]/2-target)<Math.abs(best[0]+best[2]/2-target)?item:best,ground[0]);
    return {x:Math.max(p[0]+90,Math.min(p[0]+p[2]-90,target)),y:p[1]};
  });
}

test('each checkpoint lands inside safe, broad ground',()=>{
  for(const world of worlds){
    assert.ok(checkpoints(world).length>=1,world.name);
    for(const mark of checkpoints(world)){
      assert.ok(world.platforms.some(p=>p[3]>=50&&mark.y===p[1]&&mark.x>=p[0]+90&&mark.x<=p[0]+p[2]-90),`${world.name}: checkpoint must be on ground`);
      assert.ok(!(world.hazards||[]).some(h=>mark.x>=h[0]-38&&mark.x<=h[0]+h[2]+38&&mark.y-86<h[1]+h[3]&&mark.y>h[1]),`${world.name}: checkpoint overlaps a hazard`);
    }
  }
});

test('shootable page marks have a reachable perch',()=>{
  const marked=worlds.filter(w=>w.switches?.length);
  assert.equal(marked.length,4);
  for(const world of marked){
    assert.equal(world.switches.length,3,world.name);
    assert.ok(world.crayons.length>=4,world.name);
    for(const [,x,y] of world.switches){
      assert.ok(x>100&&x<world.width-100,`${world.name}: mark within world`);
      assert.ok(world.platforms.some(p=>x>=p[0]+12&&x<=p[0]+p[2]-12&&y<p[1]&&p[1]-y<=90),`${world.name}: mark needs a nearby platform`);
    }
  }
});

test('every level card includes its own visible world preview, including locked worlds',()=>{
  const cards=[];
  const save={cheat:false,unlocked:1,best:{}};
  const ui={levelGrid:{innerHTML:'',appendChild:card=>cards.push(card)}};
  const document={createElement:()=>({className:'',disabled:false,innerHTML:'',addEventListener:()=>{}})};
  const build=gameFunction('buildLevelGrid',{ui,save,LEVELS:worlds,document,levelPreview:(world,index)=>`data:image/webp;base64,world${index}`,
    startLevel:()=>{}});
  build();
  assert.equal(cards.length,worlds.length);
  for(let i=0;i<cards.length;i++){
    assert.match(cards[i].innerHTML,new RegExp(`src="data:image/webp;base64,world${i}"`));
    assert.match(cards[i].innerHTML,/<img [^>]*alt=""/);
    assert.ok(cards[i].innerHTML.includes(worlds[i].name));
    assert.equal(cards[i].disabled,i>0);
  }
  assert.match(cards[1].innerHTML,/level-preview-lock/);
  save.cheat=true;cards.length=0;build();
  assert.ok(cards.every(card=>!card.disabled));
  assert.ok(cards.every(card=>!card.innerHTML.includes('level-preview-lock')));
});

test('weapon chooser explains every toy with a distinct role',()=>{
  assert.equal(weapons.length,29);
  const descriptions=weapons.map(w=>roles[w.id]);
  assert.ok(descriptions.every(Boolean));
  assert.equal(new Set(descriptions).size,weapons.length);
});

test('installed game and canvas accept portrait as well as landscape',()=>{
  assert.equal(manifest.orientation,'any');
  assert.match(styles,/\.game-wrap canvas\{object-fit:fill\}/);
  assert.match(source,/W = H \* view\.width \/ view\.height/);
});

test('exit waits for the configured crayons, marks, and boss',()=>{
  const player={x:100,y:100};
  const level={requiredCrayons:4,exit:[126,145]};
  const pickups=Array.from({length:6},(_,i)=>({type:'crayon',collected:i<4}));
  const switches=Array.from({length:3},()=>({on:true}));
  let wins=0;
  const messages=[];
  const context={player,level,pickups,switches,boss:null,completeLevel:()=>wins++,toast:message=>messages.push(message)};
  const checkExit=gameFunction('checkExit',context);
  checkExit();assert.equal(wins,1);
  switches[1].on=false;checkExit();assert.equal(wins,1);assert.match(messages.at(-1),/page mark/);
  switches[1].on=true;context.boss={alive:true,title:'Boss'};checkExit();assert.equal(wins,1);assert.match(messages.at(-1),/Boss/);
  context.boss=null;pickups[0].collected=false;checkExit();assert.equal(wins,1);assert.match(messages.at(-1),/crayon/);
});

test('snow freezes enemies and large costumes use matching threat boxes',()=>{
  const enemy={x:200,y:300,hp:3,alive:true,stun:0,freeze:0};
  gameFunction('damageEnemy',{spawnBurst:()=>{},COLORS:{yellow:'#ff0'},beep:()=>{}})(enemy,{damage:1,freeze:1450});
  assert.equal(enemy.hp,2);
  assert.equal(enemy.freeze,1450);
  const player={x:100,y:200,w:52,h:86,activePower:'none'};
  const threat=gameFunction('playerThreatBox',{player});
  const normal=threat();
  player.activePower='mech';const mech=threat();
  player.activePower='smash';const smash=threat();
  assert.ok(mech.w>normal.w&&mech.h>normal.h);
  assert.ok(smash.w>mech.w&&smash.h>mech.h);
});

test('checkpoint activates once and respawns the hero at its flag',()=>{
  const player={x:274,y:521,w:52,h:86,onGround:true,checkpointIndex:-1};
  const level={checkpoints:[{x:300,y:610}]};
  let notices=0;
  const update=gameFunction('updateCheckpoints',{player,level,toast:()=>notices++,pickupSound:()=>{}});
  update();update();
  assert.equal(player.checkpointIndex,0);
  assert.equal(notices,1);
  player.x=1200;player.y=900;
  const context={player,level,deathsThisLevel:0,hurtPlayer:()=>{}};
  gameFunction('respawnPlayer',context)();
  assert.equal(player.x,274);
  assert.equal(player.y,521);
  assert.equal(context.deathsThisLevel,1);
});

test('knight lance and boxer glove strike enemies only in the facing lane',()=>{
  for(const [name,style] of [['knightThrust','lance'],['boxerPunch','punch']]){
    const player={x:100,y:200,w:52,facing:1,vx:0,slashTimer:0};
    const ahead={x:205,y:254,alive:true};
    const behind={x:70,y:254,alive:true};
    const above={x:205,y:80,alive:true};
    const hits=[];const slashes=[];
    const context={player,enemies:[ahead,behind,above],slashes,boss:null,suitReady:()=>true,
      damageEnemy:(enemy,hit)=>hits.push([enemy,hit]),beep:()=>{}};
    gameFunction(name,context)();
    assert.equal(hits.length,1,name);
    assert.equal(hits[0][0],ahead,name);
    assert.ok(hits[0][1].damage>=3,name);
    assert.equal(slashes[0].style,style);
    assert.ok(ahead.x>205,'hit visibly knocks the enemy back');
  }
});

test('chef cooks soup, pirate cannonballs travel farther, and donuts vary in shape',()=>{
  const player={x:100,y:200,w:52,facing:1,vx:0};
  const projectiles=[];
  const common={player,projectiles,suitReady:()=>true,whooshSound:()=>{},beep:()=>{},shake:0};
  gameFunction('chefToss',{...common,forwardShot:gameFunction('forwardShot',{player})})();
  assert.equal(projectiles.at(-1).kind,'soup');
  gameFunction('pirateBlast',common)();
  const balls=projectiles.filter(p=>p.kind==='cannon');
  assert.equal(balls.length,3);
  assert.ok(balls.every(p=>Math.abs(p.vx)>=10.7&&p.life>=160));
  let index=0;
  const picks=[0,.27,.55,.8,.1,.4,.7,.95];
  const mockMath=Object.create(Math);
  mockMath.random=()=>picks[index++%picks.length];
  for(let i=0;i<12;i++)gameFunction('donutToss',{...common,Math:mockMath})();
  const donuts=projectiles.filter(p=>p.kind==='donut');
  assert.ok(donuts.length>=24);
  assert.ok(new Set(donuts.map(p=>p.variant)).size>=3);
  assert.ok(new Set(donuts.map(p=>p.icing)).size>=3);
  assert.ok(donuts.some(p=>p.spinSpeed!==donuts[0].spinSpeed));
});

test('the supplied hero head stays a separate original asset',()=>{
  assert.match(source,/assets\/hero-head\.png/);
  assert.match(html,/<img src="assets\/hero-head\.png"/);
});

test('the drawn face remains visible until one of the four full-head powers activates',()=>{
  const player={x:0,y:0,w:52,facing:1,mobility:'none',power:'ninja',activePower:'none',
    vx:0,onGround:true,trampolineTimer:0,invuln:0,shield:0,invisibleTimer:0};
  const calls=[];
  const ctx=new Proxy({globalAlpha:1},{get:(target,key)=>key in target?target[key]:()=>{},set:(target,key,value)=>(target[key]=value,true)});
  const noop=()=>{};
  const context={player,ctx,COLORS:{ink:'#000',red:'#f00',orange:'#f90',yellow:'#ff0',green:'#0f0',blue:'#00f'},
    FULL_HEAD_POWERS:new Set(['ninja','mech','flock','knight']),
    drawMobility:noop,drawNinja:noop,drawMech:noop,drawPowerHeadFrame:noop,drawChickenTail:noop,
    drawBeeWings:()=>calls.push('wings'),
    drawLimb:noop,drawArm:noop,roundRect:noop,drawWornGear:noop,
    drawHead:()=>calls.push('face'),drawSuitHeadCover:()=>calls.push('mask')};
  const drawPlayer=gameFunction('drawPlayer',context);
  for(const kind of ['ninja','mech','flock','knight','chef','bee']){
    player.power=kind;
    for(const active of ['none',kind]){
      player.activePower=active;calls.length=0;drawPlayer();
      const expected=kind==='bee'?['wings','face']:active===kind&&kind!=='chef'?['face','mask']:['face'];
      assert.deepEqual(calls,expected,`${kind}, active: ${active}`);
    }
  }
  assert.deepEqual(Object.keys(suitHeadColors).sort(),['flock','knight','mech','ninja']);
});

test('switching cheats during a run restarts with the chosen rules',()=>{
  const save={cheat:true,unlocked:1,mobility:'bee',power:'bee'};
  const events=[];
  const context={save,level:{},gameState:'pauseScreen',currentLevel:0,
    unlockedMobilityIds:()=>save.cheat?['trampoline','bee']:['trampoline'],
    unlockedPowerIds:()=>save.cheat?['none','bee']:['none'],
    renderLoadoutUI:()=>{},buildLevelGrid:()=>{},writeSave:()=>{},closeSettings:()=>events.push('close'),
    startLevel:(index,carry)=>events.push(['restart',index,carry]),
    showScreen:id=>events.push(['screen',id]),$:(selector)=>({focus:()=>events.push(['focus',selector])}),toast:()=>{}};
  const toggle=gameFunction('toggleCheatMode',context);
  toggle();
  assert.equal(save.cheat,false);
  assert.equal(save.mobility,'bee');
  assert.equal(save.power,'bee');
  assert.ok(events.some(e=>Array.isArray(e)&&e[0]==='restart'&&e[1]===0&&e[2]===false));
  events.length=0;toggle();
  assert.equal(save.cheat,true);
  assert.ok(events.some(e=>Array.isArray(e)&&e[0]==='restart'));
  context.currentLevel=5;events.length=0;toggle();
  assert.equal(save.cheat,false);
  assert.ok(events.some(e=>Array.isArray(e)&&e[0]==='screen'&&e[1]==='titleScreen'));
  assert.ok(!events.some(e=>Array.isArray(e)&&e[0]==='restart'));
});

test('Cheat Mode Off hides locked gear without forgetting the selected Bee Suit',()=>{
  const save={cheat:false,unlocked:1,mobility:'dash',power:'bee'};
  const mobilities=[{id:'trampoline',name:'Trampoline Pack'},{id:'dash',name:'Rainbow Sneakers'}];
  const powers=[{id:'none',name:'No Power'},{id:'bee',name:'Bee Suit'}];
  const findById=gameFunction('findById',{});
  const context={save,MOBILITIES:mobilities,POWERS:powers,findById,
    unlockedMobilityIds:()=>save.cheat||save.unlocked>=2?['trampoline','dash']:['trampoline'],
    unlockedPowerIds:()=>save.cheat||save.unlocked>=15?['none','bee']:['none']};
  const mobility=gameFunction('currentMobilityDef',context);
  const power=gameFunction('currentPowerDef',context);
  assert.equal(mobility().id,'trampoline');
  assert.equal(power().id,'none');
  save.cheat=true;
  assert.equal(mobility().id,'dash');
  assert.equal(power().id,'bee');
  const elements=Object.fromEntries(['#mobilityRow','#powerRow','#weaponRow','#mobilityPrev','#mobilityNext','#powerPrev','#powerNext','#weaponPrev','#weaponNext'].map(key=>[key,{hidden:false,disabled:false}]));
  const previewStyles={};
  const ui={mobilityChoice:{textContent:''},powerChoice:{textContent:''},weaponChoice:{textContent:''},
    weaponPreviewIcon:{textContent:''},weaponPreview:{hidden:false,setAttribute:()=>{},style:{setProperty:(key,value)=>previewStyles[key]=value}},
    cheatBtn:{textContent:'',classList:{toggle:()=>{}},setAttribute:()=>{}},equipPanel:{hidden:false}};
  const render=gameFunction('renderLoadoutUI',{...context,ui,WEAPONS:weapons,currentMobilityDef:mobility,currentPowerDef:power,
    currentCheatWeaponDef:()=>weapons[0],$:selector=>elements[selector],renderLoadoutPreview:()=>{}});
  render();assert.equal(ui.equipPanel.hidden,false);
  assert.equal(elements['#weaponRow'].hidden,false);
  assert.equal(ui.weaponPreview.hidden,false);
  assert.equal(ui.weaponPreviewIcon.textContent,weapons[0].icon);
  assert.equal(previewStyles['--weapon-hue'],'0');
  save.cheat=false;render();
  assert.equal(ui.equipPanel.hidden,true);
  assert.equal(elements['#weaponRow'].hidden,true);
  assert.equal(ui.weaponPreview.hidden,true);
  assert.equal(ui.mobilityChoice.textContent,'Trampoline Pack');
  assert.equal(ui.powerChoice.textContent,'No Power');
  save.unlocked=2;render();
  assert.equal(ui.equipPanel.hidden,false);
  assert.equal(elements['#mobilityRow'].hidden,false);
  assert.equal(elements['#powerRow'].hidden,true);
  assert.equal(ui.mobilityChoice.textContent,'Rainbow Sneakers');
  save.unlocked=15;render();
  assert.equal(elements['#powerRow'].hidden,false);
  assert.equal(ui.powerChoice.textContent,'Bee Suit');
});

test('the weapon preview sits beside the character art and selectors stay in the second grid column',()=>{
  assert.match(html,/class="loadout-previews">\s*<canvas id="loadoutPreview"[\s\S]*?<div id="weaponPreview"/);
  assert.match(styles,/\.loadout-previews\{[^}]*grid-row:1 \/ span 3/);
  assert.match(styles,/\.equip-row\{grid-column:2\}/);
  assert.match(styles,/#titleScreen \.title-card\{max-height:calc\(100dvh - 16px\);overflow-y:auto/);
});

test('power control counts down, warns in the last three seconds, and shows recharge',()=>{
  const state=gameFunction('powerHudState',{});
  const hero={power:'ninja',activePower:'none',powerTimer:0,powerDuration:14000,powerCooldown:0,powerRechargeDuration:4500};
  assert.deepEqual({...state(hero)},{phase:'ready',seconds:0,progress:1,text:'READY'});
  hero.activePower='ninja';hero.powerTimer=14000;hero.powerCooldown=18500;
  assert.deepEqual({...state(hero)},{phase:'active',seconds:14,progress:1,text:'14s'});
  hero.powerTimer=2500;hero.powerCooldown=7000;
  assert.equal(state(hero).phase,'low');
  assert.equal(state(hero).text,'3s');
  hero.activePower='none';hero.powerTimer=0;hero.powerCooldown=4500;
  assert.deepEqual({...state(hero)},{phase:'cooling',seconds:5,progress:0,text:'5s'});
  hero.powerCooldown=2250;
  assert.equal(state(hero).progress,.5);
  hero.powerCooldown=0;
  assert.equal(state(hero).phase,'ready');
  hero.power='none';
  assert.equal(state(hero).phase,'empty');
  assert.match(html,/id="powerBtn"[^>]*data-action="special"/);
  assert.match(styles,/#powerBtn\[data-phase="low"\]/);
});

test('cheat weapon selection includes every weapon and equips the chosen one at level start',()=>{
  const save={cheat:true,unlocked:1,mobility:'trampoline',power:'none',weapons:['rainbow'],cheatWeapon:'rainbow'};
  const findById=gameFunction('findById',{});
  const currentCheatWeaponDef=gameFunction('currentCheatWeaponDef',{save,WEAPONS:weapons,findById});
  let writes=0;
  const cycle=gameFunction('cycleLoadout',{save,WEAPONS:weapons,currentCheatWeaponDef,
    renderLoadoutUI:()=>{},writeSave:()=>writes++,toast:()=>{}});
  cycle('weapon',-1);
  assert.equal(save.cheatWeapon,weapons.at(-1).id);
  assert.equal(writes,1);

  const context={save,WEAPONS:weapons,LEVELS:[{name:'Test',crayons:[],pickups:[],enemies:[],platforms:[]}],
    currentLevel:0,level:null,player:null,camera:{x:0,y:0},ui:{levelName:{textContent:''}},
    closeWeaponPicker:()=>{},resetHoldInputs:()=>{},makeCheckpoints:()=>[],
    makePlayer:()=>({unlocked:new Set(['rainbow']),weaponIndex:0,health:3}),
    unlockedMobilityIds:()=>['trampoline'],unlockedPowerIds:()=>['none'],
    currentCheatWeaponDef,makeEnemy:()=>{},makeBoss:()=>{},updateHud:()=>{},
    showScreen:()=>{},toast:()=>{},setTimeout:()=>{},performance:{now:()=>0},initAudio:()=>{},
    currentMobilityDef:()=>({name:'Trampoline Pack'}),currentPowerDef:()=>({name:'No Power'}),
    COLORS:{red:'#f00',orange:'#f90',yellow:'#ff0',green:'#0f0',blue:'#00f',purple:'#f0f'}};
  const start=gameFunction('startLevel',context);
  start(0,false);
  assert.equal(context.player.unlocked.size,weapons.length);
  assert.equal(weapons[context.player.weaponIndex].id,save.cheatWeapon);

  save.cheat=false;
  start(0,false);
  assert.equal(weapons[context.player.weaponIndex].id,'rainbow');
  assert.deepEqual([...context.player.unlocked],['rainbow']);
  assert.equal(save.cheatWeapon,weapons.at(-1).id);
});

test('cheat runs do not save world clears or weapon pickups',()=>{
  const save={cheat:true,unlocked:1,best:{},weapons:['rainbow']};
  const ui={completeTitle:{textContent:''},completeStats:{textContent:''},nextLevel:{hidden:false}};
  let writes=0;
  const complete=gameFunction('completeLevel',{save,ui,currentLevel:0,LEVELS:[{name:'Backyard Breakout'},{}],
    levelStartedAt:0,deathsThisLevel:0,performance:{now:()=>10000},winSound:()=>{},writeSave:()=>writes++,
    buildLevelGrid:()=>{},showScreen:()=>{}});
  complete();
  assert.equal(save.unlocked,1);
  assert.deepEqual(save.best,{});
  assert.equal(writes,0);
  save.cheat=false;complete();
  assert.equal(save.unlocked,2);
  assert.equal(writes,1);
  const player={x:74,y:57,w:52,h:86,unlocked:new Set(['rainbow']),weaponIndex:0};
  const pickups=[{type:'weapon',value:'crayon',x:100,y:100,r:20,collected:false}];
  const context={save,player,pickups,WEAPONS:[{id:'rainbow',name:'Rainbow'},{id:'crayon',name:'Crayon'}],
    pickupSound:()=>{},writeSave:()=>writes++,toast:()=>{},updateHud:()=>{},
    unlockedWeapons:()=>context.WEAPONS.filter(w=>player.unlocked.has(w.id))};
  const update=gameFunction('updatePickups',context);
  save.cheat=true;update(16);
  assert.deepEqual(save.weapons,['rainbow']);
  assert.equal(writes,1);
  assert.ok(player.unlocked.has('crayon'));
  save.cheat=false;pickups[0].collected=false;update(16);
  assert.ok(save.weapons.includes('crayon'));
  assert.equal(writes,2);
});

test('Ninja slashes advance through three distinct hit lanes',()=>{
  const player={activePower:'ninja',stun:0,slashCooldown:0,slashTimer:0,slashStyle:0,ninjaComboTimer:0,
    x:100,y:200,w:52,facing:1,vx:0,invuln:0};
  const slashes=[];const hits=[];
  const context={player,enemies:[],slashes,boss:null,enemyShots:[],shake:0,
    COLORS:{cyan:'#0ff',yellow:'#ff0'},damageEnemy:(e,hit)=>hits.push(hit),spawnBurst:()=>{},beep:()=>{},
    setTimeout:()=>{},navigator:{}};
  const slash=gameFunction('ninjaSlash',context);
  for(const [enemy,style,damage] of [
    [{x:260,y:254,alive:true},0,2],
    [{x:220,y:160,alive:true},1,2],
    [{x:305,y:254,alive:true},2,4]
  ]){
    context.enemies=[enemy];player.slashCooldown=0;
    slash();
    assert.equal(player.slashStyle,style);
    assert.equal(slashes.at(-1).style,style);
    assert.equal(hits.at(-1).damage,damage);
  }
  assert.equal(hits.length,3);
  assert.ok(slashes.every(s=>s.max>=500),'blade trails remain readable after the hit');
});

test('Disco blast reaches nearby enemies and clears shots in its ring',()=>{
  const player={x:100,y:200,w:52};
  const enemy={x:315,y:250,alive:true};
  const shot={x:320,y:228,life:100};
  const slashes=[];const hits=[];
  const context={player,enemies:[enemy],boss:null,enemyShots:[shot],slashes,shake:0,
    suitReady:()=>true,damageEnemy:(e,hit)=>hits.push(hit),spawnBurst:()=>{},sparkleSound:()=>{},beep:()=>{},
    COLORS:{pink:'#f0f',cyan:'#0ff',yellow:'#ff0',purple:'#a0f'}};
  gameFunction('discoBurst',context)();
  assert.equal(hits.length,1);
  assert.equal(hits[0].damage,3);
  assert.equal(shot.life,0);
  assert.equal(slashes[0].style,'disco');
  assert.ok(slashes[0].max>=600);
});
