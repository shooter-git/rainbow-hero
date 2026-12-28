import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../game.js',import.meta.url),'utf8');

function literal(name,open,close){
  const token=`const ${name} = ${open}`;
  const start=source.indexOf(token);
  assert.ok(start>=0,`missing ${name}`);
  let depth=0;
  const from=start+`const ${name} = `.length;
  for(let i=from;i<source.length;i++){
    if(source[i]===open)depth++;
    else if(source[i]===close && --depth===0)return Function(`return ${source.slice(from,i+1)}`)();
  }
  throw new Error(`unterminated ${name}`);
}

function gameFunction(name,context){
  const start=source.indexOf(`function ${name}(`);
  assert.ok(start>=0,`missing ${name}`);
  const open=source.indexOf('{',start);
  let depth=0;
  for(let i=open;i<source.length;i++){
    if(source[i]==='{')depth++;
    else if(source[i]==='}' && --depth===0)return runInNewContext(`(${source.slice(start,i+1)})`,context);
  }
  throw new Error(`unterminated ${name}`);
}

const worlds=literal('LEVELS','[',']');
const music=literal('MUSIC_THEMES','[',']');
const scenes=literal('SCENES','{','}');
const newNames=['Clockwork Carnival','Crystal Cavern','Starfall Observatory'];

test('three new worlds have unique scenery, music, enemies, and reachable crayon paths',()=>{
  assert.equal(worlds.length,19);
  assert.equal(music.length,worlds.length);
  const themes=new Set();
  const foes=new Set();
  for(const name of newNames){
    const index=worlds.findIndex(w=>w.name===name);
    assert.ok(index>=16,name);
    const world=worlds[index];
    assert.ok(scenes[world.bg],`${name}: scenery`);
    assert.ok(music[index].lead.length>=16,`${name}: music`);
    assert.equal(world.crayons.length,6,`${name}: crayons`);
    assert.ok(world.platforms.some(p=>world.exit[0]>=p[0]&&world.exit[0]<=p[0]+p[2]),`${name}: grounded exit`);
    for(const [x,y] of world.crayons){
      assert.ok(world.platforms.some(p=>x>=p[0]&&x<=p[0]+p[2]&&y<p[1]&&p[1]-y<160),`${name}: crayon at ${x} needs a perch`);
    }
    for(const [type] of world.enemies)foes.add(type);
    themes.add(world.bg);
    assert.ok(world.traps.length>=4,`${name}: traps`);
  }
  assert.equal(themes.size,3);
  for(const type of ['gear','moth','shard']){
    assert.ok(foes.has(type),type);
    assert.ok(source.includes(`e.type==='${type}'`),`${type}: AI and drawing`);
  }
  assert.equal(worlds.at(-1).boss[0],'prism');
});

test('light gates cycle off and swinging bells move through their collision path',()=>{
  const context={elapsed:0,Math};
  const active=gameFunction('trapActive',context);
  const box=gameFunction('trapBox',context);
  const gate=worlds[16].traps.find(t=>t[0]==='pulse');
  assert.equal(active(gate),true);
  context.elapsed=gate[5]*.7;
  assert.equal(active(gate),false);
  assert.equal(box(gate).h,gate[4]);
  const bell=worlds[16].traps.find(t=>t[0]==='swing');
  context.elapsed=0;
  const first=box(bell);
  context.elapsed=bell[4]/4;
  const second=box(bell);
  assert.notEqual(first.x,second.x);
  assert.equal(active(bell),true);
});
