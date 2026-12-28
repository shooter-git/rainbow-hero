(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const screens = [...document.querySelectorAll('.screen')];
  const canvas = $('#gameCanvas');
  let ctx = canvas.getContext('2d');
  let W = 1280;
  const H = 720;
  const GROUND = 610;

  const heroHeadImage = new Image();
  heroHeadImage.src = 'assets/hero-head.png';
  heroHeadImage.decoding = 'async';

  const ui = {
    title: $('#titleScreen'),
    levelSelect: $('#levelSelectScreen'),
    game: $('#gameScreen'),
    pause: $('#pauseScreen'),
    complete: $('#completeScreen'),
    gameOver: $('#gameOverScreen'),
    levelName: $('#levelName'),
    crayon: $('#crayonHud'),
    heart: $('#heartHud'),
    fuel: $('#fuelBar'),
    weaponIcon: $('#weaponIcon'),
    weaponName: $('#weaponName'),
    toast: $('#toast'),
    completeTitle: $('#completeTitle'),
    completeStats: $('#completeStats'),
    nextLevel: $('#nextLevelBtn'),
    levelGrid: $('#levelGrid'),
    install: $('#installBtn'),
    sound: $('#soundBtn'),
    settingsModal: $('#settingsModal'),
    settingsOpen: $('#settingsOpenBtn'),
    settingsClose: $('#settingsClose'),
    sfxVolume: $('#sfxVolume'),
    sfxVolumeLabel: $('#sfxVolumeLabel'),
    musicVolume: $('#musicVolume'),
    musicVolumeLabel: $('#musicVolumeLabel'),
    padStatus: $('#padStatus'),
    padBinds: $('#padBinds'),
    padReset: $('#padReset'),
    fuelLabel: $('#fuelLabel'),
    weaponHud: $('#weaponHud'),
    weaponPicker: $('#weaponPicker'),
    weaponPickerGrid: $('#weaponPickerGrid'),
    equipPanel: $('#equipPanel'),
    mobilityChoice: $('#mobilityChoice'),
    powerChoice: $('#powerChoice'),
    weaponChoice: $('#weaponChoice'),
    weaponPreview: $('#weaponPreview'),
    weaponPreviewIcon: $('#weaponPreviewIcon'),
    cheatBtn: $('#cheatBtn'),
    powerBtn: $('#powerBtn'),
    powerStatus: $('#powerStatus'),
    mobilityBtn: $('#mobilityBtn'),
    mobilityBtnLabel: $('#mobilityBtnLabel'),
    mobilityBtnIcon: $('#mobilityBtnIcon'),
    fireBtn: $('#fireBtn'),
    fireBtnLabel: $('#fireBtnLabel'),
  };

  const input = { left:false, right:false, jet:false, jetQueued:false, fire:false, jumpQueued:false };
  const chord = {
    touch: { left:false, right:false, jet:false, fire:false },
    key: { left:false, right:false, jet:false, fire:false },
    pad: { left:false, right:false, jet:false, fire:false },
  };
  const holdState = new Map();
  let releaseMove = () => {};
  function composeInput(){
    const next = composeHeld(chord.touch, chord.key, chord.pad);
    input.left = next.left;
    input.right = next.right;
    input.jet = next.jet;
    input.fire = next.fire;
  }
  function resetHoldInputs(){
    for (const source of [chord.touch, chord.key, chord.pad]) {
      source.left = false;
      source.right = false;
      source.jet = false;
      source.fire = false;
    }
    input.jumpQueued = false;
    input.jetQueued = false;
    composeInput();
    holdState.clear();
    document.querySelectorAll(".touch-btn.active").forEach(el=>{ el.classList.remove("active"); delete el.dataset.pointer; });
    releaseMove();
  }
  const save = loadSave();
  let deferredInstall = null;
  let raf = 0;
  let lastTime = performance.now();
  let toastTimer = 0;
  let gameState = 'splashScreen';
  let weaponPickerOpen = false;

  const COLORS = {
    ink:'#20252b', paper:'#fffdf6', red:'#e84343', orange:'#f18c35', yellow:'#f3d23b',
    green:'#43a95d', blue:'#347ed4', purple:'#8052a8', sky:'#7cd8ff', grass:'#51bf64',
    dark:'#24292f', gray:'#777d84', white:'#ffffff', pink:'#ff6c93', cyan:'#5ce4e7'
  };

  const WEAPONS = [
    {id:'rainbow', name:'Rainbow Blaster', icon:'🌈', cooldown:220},
    {id:'crayon', name:'Crayon Boomerang', icon:'🖍', cooldown:450},
    {id:'bubble', name:'Bubble Wand', icon:'🫧', cooldown:380},
    {id:'star', name:'Star Cannon', icon:'⭐', cooldown:650},
    {id:'confetti', name:'Confetti Cannon', icon:'🎉', cooldown:520},
    {id:'banana', name:'Banana Bazooka', icon:'🍌', cooldown:720},
    {id:'rocket', name:'Doodle Rocket', icon:'🚀', cooldown:760},
    {id:'vortex', name:'Rainbow Vortex', icon:'🌀', cooldown:980},
    {id:'chicken', name:'Chicken Cannon', icon:'🐔', cooldown:680},
    {id:'lightning', name:'Lightning Marker', icon:'⚡', cooldown:540},
    {id:'ducks', name:'Duck Swarm', icon:'🦆', cooldown:880},
    {id:'unicorn', name:'Unicorn Mega Beam', icon:'🦄', cooldown:1150},
    {id:'meteor', name:'Meteor Crayon', icon:'☄️', cooldown:1250},
    {id:'tornado', name:'Scribble Tornado', icon:'🌪️', cooldown:1050},
    {id:'disco', name:'Disco Doom Ball', icon:'🪩', cooldown:1450},
    {id:'firework', name:'Firework Fountain', icon:'🎆', cooldown:860},
    {id:'gumball', name:'Gumball Gatling', icon:'🟣', cooldown:280},
    {id:'melon', name:'Watermelon Splitter', icon:'🍉', cooldown:740},
    {id:'piano', name:'Piano Barrage', icon:'🎹', cooldown:620},
    {id:'yoyo', name:'Hyper Yo-Yo', icon:'🪀', cooldown:480},
    {id:'paint', name:'Paint Splat Lobber', icon:'🎨', cooldown:560},
    {id:'sneaker', name:'Sneaker Kick', icon:'👟', cooldown:460},
    {id:'plane', name:'Paper Plane', icon:'✈️', cooldown:340},
    {id:'pop', name:'Popsicle Pop', icon:'🍭', cooldown:520},
    {id:'horseshoe', name:'Lucky Horseshoe', icon:'🧲', cooldown:640},
    {id:'pizza', name:'Pizza Cutter', icon:'🍕', cooldown:700},
    {id:'glitter', name:'Glitter Bomb', icon:'✨', cooldown:780},
    {id:'feather', name:'Feather Fan', icon:'🪶', cooldown:300},
    {id:'lollipop', name:'Lollipop Lob', icon:'🍬', cooldown:560},
  ];
  const WEAPON_ROLES = {
    rainbow:'Fast straight shots', crayon:'Returns and erases shots', bubble:'Floating stun bubbles', star:'Heavy star burst',
    confetti:'Wide party spread', banana:'Arcing blast', rocket:'Guided explosion', vortex:'Pulls enemies inward',
    chicken:'Bouncing chickens', lightning:'Quick chain zap', ducks:'A roaming flock', unicorn:'Long piercing beam',
    meteor:'Falling impact', tornado:'Lifts enemies', disco:'Pulsing stun', firework:'Explosive shower',
    gumball:'Rapid little shots', melon:'Splits on impact', piano:'Stunning notes', yoyo:'Pulls enemies closer',
    paint:'Lingering paint puddle', sneaker:'Close range kick', plane:'Gliding paper shot', pop:'Freezing treat',
    horseshoe:'Hunts a new target', pizza:'Rolling cutter', glitter:'Stun cloud', feather:'Piercing fan',
    lollipop:'Returns with a heal'
  };
  const RENDERED_WEAPONS = new Set(['rainbow','crayon','bubble','star','rocket','pizza','lollipop','horseshoe']);
  function setWeaponArtIcon(element, weapon){
    const artOn=save.art!==false;
    const state=`${weapon.id}:${artOn}`;
    if(element.dataset.weaponArtId===state)return;
    element.dataset.weaponArtId=state;
    element.textContent=weapon.icon;
    const rendered=artOn&&RENDERED_WEAPONS.has(weapon.id);
    element.classList.toggle('rendered-weapon-icon',rendered);
    element.style.backgroundImage=rendered?`url("assets/blender-art/weapon-${weapon.id}.webp")`:'';
  }

  const MOBILITIES = [
    {id:'trampoline', name:'Trampoline Pack', short:'TRAMP', icon:'🪂'},
    {id:'jetpack', name:'Jet Pack', short:'JET', icon:'🚀'},
    {id:'shoes', name:'Invisible Shoes', short:'SHOES', icon:'👟'},
    {id:'balloon', name:'Balloon Bundle', short:'BALLOON', icon:'🎈'},
    {id:'wings', name:'Paper Wings', short:'WINGS', icon:'🪁'},
    {id:'pogo', name:'Pogo Stick', short:'POGO', icon:'🪃'},
    {id:'skates', name:'Rocket Skates', short:'SKATES', icon:'🛼'},
    {id:'copter', name:'Copter Beanie', short:'COPTER', icon:'🚁'},
    {id:'web', name:'Web Swing', short:'WEB', icon:'🕸️'},
    {id:'soap', name:'Soap Bubble', short:'BUBBLE', icon:'🫧'},
    {id:'flight', name:'Super Flight', short:'FLY', icon:'🦸'},
    {id:'springs', name:'Spring Shoes', short:'SPRNG', icon:'👟'},
    {id:'moonboots', name:'Moon Boots', short:'MOON', icon:'🥾'},
    {id:'hover', name:'Hover Sneakers', short:'HOVR', icon:'👟'},
    {id:'bunny', name:'Bunny Slippers', short:'BUNNY', icon:'🐰'},
    {id:'dash', name:'Rainbow Sneakers', short:'DASH', icon:'🌈'},
    {id:'butterfly', name:'Butterfly Wings', short:'BTFLY', icon:'🦋'},
    {id:'angel', name:'Angel Wings', short:'ANGEL', icon:'🪽'},
    {id:'batwings', name:'Bat Wings', short:'BAT', icon:'🦇'},
    {id:'fairy', name:'Fairy Wings', short:'FAIRY', icon:'🧚'},
    {id:'dragonfly', name:'Dragonfly Wings', short:'DFLY', icon:'🪲'},
  ];
  const POWERS = [
    {id:'none', name:'No Power', short:'NONE', icon:'✨'},
    {id:'ninja', name:'Slicing Ninja', short:'NINJA', icon:'🥷'},
    {id:'mech', name:'Robot Mech Suit', short:'MECH', icon:'🤖'},
    {id:'wizard', name:'Wizard Hat', short:'WIZARD', icon:'🧙'},
    {id:'dragon', name:'Dragon Suit', short:'DRAGON', icon:'🐉'},
    {id:'pirate', name:'Pirate Coat', short:'PIRATE', icon:'🏴‍☠️'},
    {id:'donut', name:'Donut Crew', short:'DONUT', icon:'🍩'},
    {id:'super', name:'Super Kid', short:'SUPER', icon:'🦸'},
    {id:'smash', name:'Smash Suit', short:'SMASH', icon:'💚'},
    {id:'disco', name:'Disco Crown', short:'DISCO', icon:'🪩'},
    {id:'flock', name:'Chicken Pal', short:'FLOCK', icon:'🐔'},
    {id:'knight', name:'Knight Armor', short:'KNIGHT', icon:'🛡️'},
    {id:'chef', name:'Chef Hat', short:'CHEF', icon:'👨‍🍳'},
    {id:'snow', name:'Snow Coat', short:'SNOW', icon:'❄️'},
    {id:'bee', name:'Bee Suit', short:'BEE', icon:'🐝'},
    {id:'phoenix', name:'Phoenix Cloak', short:'PHOENIX', icon:'🔥'},
    {id:'boxer', name:'Boxing Gloves', short:'BOXER', icon:'🥊'},
  ];
  const FULL_HEAD_POWERS = new Set(['ninja','mech','flock','knight']);
  const SUIT_HEAD_COLORS = {
    ninja:['#1b2334','#3a5266'],mech:['#b8c9d8','#66859c'],
    flock:['#fff9e9','#e7cd88'],knight:['#c8d4df','#8196a9']
  };


  const LEVELS = [
    {
      name:'Backyard Breakout', width:4700, bg:'meadow', gravity:0.72,
      intro:'The drawing woke up. Find all six crayons and get home!',
      platforms:[[0,610,920,110],[1060,610,800,110],[1980,610,760,110],[2870,610,900,110],[3890,610,810,110],[420,475,280,28],[1210,430,330,28],[2160,455,320,28],[3030,405,350,28],[4060,455,300,28]],
      crayons:[[510,430],[1330,385],[2260,410],[3170,360],[3630,565],[4250,410]],
      enemies:[['slime',820,565],['hopper',1450,570],['bee',2100,340],['slime',2310,565],['flyer',2650,335],['hopper',3510,570],['turret',4200,555]],
      pickups:[['weapon','crayon',1770,550],['weapon','confetti',3360,520],['fuel',2790,525],['shield',3770,520]],
      hazards:[[930,590,120,20],[1865,590,110,20],[3775,590,110,20]],
      exit:[4580,530],
    },
    {
      name:'Crayon Canyon', width:5600, bg:'canyon', gravity:0.74,
      intro:'Long jumps, paper-plane pests, and your first antigravity tunnel.',
      platforms:[[0,610,650,110],[800,610,580,110],[1530,610,720,110],[2420,610,600,110],[3190,610,760,110],[4110,610,640,110],[4920,610,680,110],[320,470,260,26],[900,410,330,26],[1680,455,310,26],[2570,390,280,26],[3370,440,300,26],[4300,385,300,26],[5080,455,330,26]],
      crayons:[[430,425],[1040,365],[1770,410],[2670,345],[3490,395],[5230,410]],
      enemies:[['flyer',720,300],['slime',1170,565],['crab',1680,568],['hopper',1880,570],['turret',2780,555],['jelly',3100,300],['flyer',3250,285],['eraser',3730,565],['turret',4470,555],['flyer',5030,320]],
      pickups:[['weapon','bubble',2240,540],['weapon','banana',4300,520],['fuel',3950,525],['shield',4780,525]],
      hazards:[[650,590,150,20],[1380,590,150,20],[2250,590,170,20],[3020,590,170,20],[3950,590,160,20],[4750,590,170,20]],
      zones:[['antigrav',2860,120,480,470]],
      exit:[5490,530],
    },
    {
      name:'Moon Playground', width:6100, bg:'moon', gravity:0.42,
      intro:'Low gravity! Pop the trampoline and bounce between tiny moons.',
      platforms:[[0,610,720,110],[890,540,430,50],[1500,470,430,50],[2110,560,520,70],[2830,430,440,50],[3480,540,500,70],[4200,400,480,50],[4870,525,470,65],[5520,610,580,110],[390,445,220,25],[1720,330,260,25],[3690,340,240,25],[5050,360,220,25]],
      crayons:[[480,400],[1080,495],[1820,285],[2300,515],[3780,295],[5100,315]],
      enemies:[['flyer',760,250],['hopper',1100,495],['jelly',1400,280],['flyer',1660,240],['turret',2420,505],['bat',2900,240],['flyer',3190,260],['eraser',3750,495],['flyer',4550,220],['hopper',5140,480]],
      pickups:[['weapon','star',2730,520],['weapon','rocket',4550,345],['weapon','ducks',5200,500],['fuel',3320,300],['shield',4690,345]],
      hazards:[[720,690,170,30],[1320,690,180,30],[1930,690,180,30],[2630,690,200,30],[3270,690,210,30],[3980,690,220,30],[4680,690,190,30],[5340,690,180,30]],
      zones:[['antigrav',1340,80,640,470],['antigrav',4010,80,650,420]],
      exit:[5980,530],
    },
    {
      name:'Notebook Storm', width:6500, bg:'storm', gravity:0.76,
      intro:'Ink rain, moving platforms, and enemies that shoot back.',
      platforms:[[0,610,680,110],[840,610,690,110],[1700,610,610,110],[2490,610,650,110],[3320,610,640,110],[4140,610,720,110],[5050,610,570,110],[5800,610,700,110],[300,455,280,25],[1020,405,300,25],[1900,440,270,25],[2670,390,320,25],[3530,450,300,25],[4390,390,330,25],[5210,440,280,25],[5980,390,300,25]],
      moving:[[700,510,140,22,130,1.2],[1540,470,140,22,140,1.35],[3160,500,150,22,120,1.5],[4860,475,150,22,150,1.25],[5650,475,150,22,130,1.4]],
      crayons:[[420,410],[1150,360],[2010,395],[2810,345],[4510,345],[6120,345]],
      enemies:[['turret',610,555],['flyer',900,300],['bat',1200,280],['eraser',1390,565],['turret',2210,555],['flyer',2960,285],['bomber',3400,568],['eraser',3780,565],['turret',4670,555],['flyer',5400,290],['eraser',6220,565]],
      pickups:[['fuel',2360,520],['shield',3980,515],['weapon','crayon',5620,525],['weapon','vortex',4680,520],['weapon','unicorn',6070,525],['weapon','firework',1180,360]],
      hazards:[[680,590,160,20],[1530,590,170,20],[2310,590,180,20],[3140,590,180,20],[3960,590,180,20],[4860,590,190,20],[5620,590,180,20]],
      exit:[6380,530],
    },
    {
      name:'Neon Doodle City', width:6900, bg:'neon', gravity:0.70,
      intro:'Light three billboards with your shots and rescue four crayons.',
      switches:[['sign',1330,332],['sign',3890,382],['sign',6440,330]],
      platforms:[[0,610,800,110],[970,610,720,110],[1860,610,700,110],[2740,610,720,110],[3650,610,760,110],[4600,610,680,110],[5450,610,610,110],[6230,610,670,110],[440,430,300,25],[1110,365,360,25],[2040,430,330,25],[2930,350,330,25],[3860,415,350,25],[4750,360,330,25],[5580,430,300,25],[6400,365,330,25]],
      moving:[[820,510,150,22,120,1.6],[1690,465,170,22,140,1.7],[3460,480,180,22,140,1.8],[5280,480,170,22,130,1.9]],
      crayons:[[570,385],[1280,320],[2160,385],[3090,305],[4920,315],[6540,320]],
      enemies:[['eraser',720,565],['flyer',1000,260],['roller',1300,575],['turret',1570,555],['eraser',2390,565],['bee',2600,300],['flyer',2810,250],['turret',3350,555],['eraser',4280,565],['flyer',4700,270],['turret',5180,555],['eraser',5900,565],['flyer',6350,250]],
      pickups:[['weapon','bubble',2550,525],['weapon','star',4450,525],['weapon','chicken',5850,525],['weapon','meteor',3320,520],['weapon','tornado',5220,525],['weapon','yoyo',1500,520],['fuel',6080,525],['shield',3500,515]],
      hazards:[[800,590,170,20],[1690,590,170,20],[2560,590,180,20],[3460,590,190,20],[4410,590,190,20],[5280,590,170,20],[6060,590,170,20]],
      zones:[['boost',3670,500,600,110]],
      exit:[6780,530],
    },
    {
      name:'Scribble King’s Castle', width:7600, bg:'castle', gravity:0.73,
      intro:'The Scribble King guards this page. Beat him — the book is not over.',
      platforms:[[0,610,830,110],[1020,610,760,110],[1980,610,760,110],[2920,610,720,110],[3820,610,760,110],[4780,610,730,110],[5700,610,690,110],[6580,610,1020,110],[420,430,300,25],[1180,360,330,25],[2130,430,330,25],[3080,350,320,25],[4020,425,330,25],[4970,360,330,25],[5840,420,300,25]],
      moving:[[850,500,170,22,150,1.5],[1780,485,190,22,150,1.65],[3640,490,180,22,150,1.7],[5510,480,180,22,150,1.7]],
      crayons:[[570,385],[1340,315],[2290,385],[3230,305],[5130,315],[5990,375]],
      enemies:[['turret',760,555],['ghost',1100,460],['eraser',1540,565],['flyer',1900,270],['bat',2300,280],['turret',2640,555],['crab',3200,568],['eraser',3500,565],['flyer',4450,250],['turret',5390,555],['eraser',6150,565]],
      pickups:[['fuel',2780,520],['shield',4620,515],['weapon','star',6410,525],['weapon','lightning',6760,525],['weapon','disco',7050,525],['weapon','gumball',1400,520]],
      hazards:[[830,590,190,20],[1780,590,200,20],[2740,590,180,20],[3640,590,180,20],[4580,590,200,20],[5510,590,190,20],[6390,590,190,20]],
      zones:[['antigrav',4150,120,500,420]],
      boss:['king',7000,490],
      exit:[7480,530],
    },
    {
      name:'Jellyfish Lagoon', width:7600, bg:'ocean', gravity:0.50,
      intro:'Bubble columns, spring docks, and jellies that zap. Float wild!',
      platforms:[[0,610,760,110],[960,610,680,110],[1840,610,700,110],[2740,610,660,110],[3600,610,740,110],[4540,610,680,110],[5420,610,660,110],[6280,610,700,110],[7080,610,520,110],[340,450,280,26],[1100,380,320,26],[2040,430,300,26],[2920,340,300,26],[3860,420,320,26],[4780,350,300,26],[5660,410,300,26],[6520,330,320,26]],
      moving:[[820,490,150,22,120,1.25],[2560,460,160,22,140,1.35],[4380,470,160,22,130,1.45],[6040,450,170,22,150,1.3]],
      lifts:[[1680,420,150,22,90,1.1],[5200,400,160,22,110,1.2]],
      crayons:[[460,405],[1220,335],[2160,385],[3060,295],[4920,305],[6660,285]],
      enemies:[['squid',640,320],['hopper',1180,570],['jelly',1960,300],['flyer',2480,280],['crab',3000,568],['squid',3500,340],['turret',4200,555],['jelly',5100,300],['bomber',5700,568],['bat',6200,260],['squid',6900,300]],
      pickups:[['weapon','firework',2140,540],['weapon','paint',5000,520],['fuel',3720,520],['shield',6100,520]],
      hazards:[[760,590,200,20],[1640,590,200,20],[2540,590,200,20],[3400,590,200,20],[4340,590,200,20],[5220,590,200,20],[6080,590,200,20],[6980,590,100,20]],
      zones:[['antigrav',1860,90,560,500],['updraft',3680,160,260,460],['spring',2920,300,300,50],['spring',6520,290,320,50],['updraft',5600,180,240,440],['current',1020,420,510,190,1],['current',4620,390,520,220,-1]],
      exit:[7460,530],
    },
    {
      name:'Sketchbook Volcano', width:8400, bg:'volcano', gravity:0.78,
      intro:'Lava gaps and thermal updrafts. Bombers overhead — ride the heat!',
      platforms:[[0,610,700,110],[920,610,640,110],[1760,610,680,110],[2640,610,620,110],[3480,610,700,110],[4400,610,660,110],[5280,610,640,110],[6140,610,680,110],[7040,610,620,110],[7860,610,540,110],[280,470,260,26],[1080,400,300,26],[1960,450,280,26],[2860,360,300,26],[3720,430,300,26],[4680,350,280,26],[5560,420,300,26],[6460,340,300,26],[7340,430,280,26]],
      moving:[[760,500,150,22,100,1.5],[2480,480,160,22,120,1.6],[4240,490,160,22,110,1.55],[6880,470,160,22,130,1.5]],
      lifts:[[1560,380,150,22,120,1.35],[5080,360,160,22,140,1.25],[7600,390,150,22,100,1.4]],
      crayons:[[400,425],[1200,355],[2080,405],[3000,315],[4820,305],[6580,295]],
      enemies:[['ember',600,568],['crab',1100,568],['turret',1900,555],['roller',2300,575],['ember',2900,568],['bee',3400,300],['crab',3900,568],['turret',4700,555],['ember',5500,568],['roller',6000,575],['crab',6700,568],['bee',7200,280],['turret',7600,555]],
      pickups:[['weapon','melon',2000,540],['weapon','piano',4700,520],['fuel',3600,520],['shield',6400,520]],
      hazards:[[700,590,220,20],[1560,590,200,20],[2440,590,200,20],[3280,590,200,20],[4180,590,220,20],[5060,590,220,20],[5920,590,220,20],[6820,590,220,20],[7660,590,200,20]],
      zones:[['updraft',700,180,220,440],['updraft',2440,160,200,460],['updraft',4180,170,220,450],['boost',3480,500,520,110],['spring',2860,320,300,50]],
      exit:[8240,530],
    },
    {
      name:'Candy Comet', width:8000, bg:'candy', gravity:0.44,
      intro:'Low gravity, gumball rollers, and springs that yeet you into the sprinkles.',
      platforms:[[0,610,740,110],[940,540,460,50],[1560,470,440,50],[2160,560,520,60],[2860,430,460,50],[3480,540,500,60],[4160,400,480,50],[4820,530,480,60],[5480,420,460,50],[6120,550,520,60],[6820,610,1180,110],[420,450,240,24],[1760,330,260,24],[3660,340,250,24],[5080,300,240,24],[6400,390,260,24]],
      moving:[[1280,500,140,22,90,1.4],[2600,490,150,22,100,1.5],[4600,470,150,22,110,1.55]],
      lifts:[[3880,360,140,22,80,1.3],[5740,340,150,22,90,1.2]],
      crayons:[[520,405],[1100,495],[1880,285],[3000,385],[5200,255],[6540,345]],
      enemies:[['taffy',700,575],['hopper',1200,495],['bee',1600,260],['roller',2000,520],['jelly',2700,280],['hopper',3300,500],['taffy',4000,575],['bee',4500,240],['flyer',5100,250],['taffy',5900,520],['bat',6400,280],['hopper',7100,570]],
      pickups:[['weapon','gumball',2300,500],['weapon','yoyo',4300,340],['weapon','piano',6000,500],['fuel',3600,300],['shield',5000,260]],
      hazards:[[740,690,200,30],[1400,690,160,30],[2020,690,140,30],[2680,690,180,30],[3360,690,120,30],[3980,690,180,30],[4640,690,180,30],[5300,690,180,30],[5940,690,180,30],[6640,690,180,30]],
      zones:[['antigrav',1480,80,700,420],['spring',2860,390,460,50],['spring',5480,380,460,50],['updraft',4160,120,300,300],['sticky',2160,490,520,120],['sticky',6120,480,520,130]],
      exit:[7860,530],
    },
    {
      name:'Haunted Marker Attic', width:8600, bg:'haunted', gravity:0.68,
      intro:'Light three lanterns with your shots to guide the way out.',
      switches:[['lantern',1200,325],['lantern',4700,305],['lantern',7350,375]],
      platforms:[[0,610,720,110],[920,610,660,110],[1780,610,640,110],[2620,610,680,110],[3500,610,660,110],[4360,610,700,110],[5260,610,640,110],[6100,610,680,110],[6980,610,640,110],[7820,610,780,110],[300,440,280,24],[1080,360,300,24],[1980,430,280,24],[2860,340,300,24],[3720,420,300,24],[4580,340,320,24],[5480,420,280,24],[6360,330,300,24],[7240,410,300,24]],
      moving:[[780,490,150,22,130,1.35],[2460,470,160,22,140,1.4],[4200,480,170,22,140,1.5],[6760,460,160,22,150,1.4]],
      lifts:[[1640,400,150,22,110,1.15],[5120,380,160,22,130,1.2],[7600,370,150,22,120,1.25]],
      crayons:[[430,395],[1200,315],[2100,385],[3000,295],[4720,295],[6500,285]],
      enemies:[['ghost',640,470],['bat',1000,280],['eraser',1400,565],['ghost',1900,440],['turret',2300,555],['bat',2800,260],['ghost',3400,480],['eraser',4000,565],['bat',4600,250],['ghost',5200,450],['turret',5800,555],['bomber',6400,568],['ghost',7000,460],['bat',7500,270],['eraser',8000,565]],
      pickups:[['weapon','piano',2100,540],['weapon','paint',4700,520],['weapon','vortex',6600,520],['fuel',3600,520],['shield',6200,520]],
      hazards:[[720,590,200,20],[1580,590,200,20],[2420,590,200,20],[3300,590,200,20],[4160,590,200,20],[5060,590,200,20],[5900,590,200,20],[6780,590,200,20],[7620,590,200,20]],
      zones:[['antigrav',2500,100,480,460],['updraft',4360,150,240,470],['spring',2860,300,300,50]],
      exit:[8460,530],
    },
    {
      name:'Jungle Crayon Rapids', width:9000, bg:'jungle', gravity:0.73,
      intro:'Ring three jungle bells with your shots as the river pushes on.',
      switches:[['bell',1320,335],['bell',4950,320],['bell',7600,385]],
      platforms:[[0,610,780,110],[1000,610,700,110],[1900,610,680,110],[2780,610,720,110],[3700,610,700,110],[4600,610,680,110],[5480,610,720,110],[6400,610,680,110],[7280,610,700,110],[8180,610,820,110],[360,450,300,26],[1180,370,320,26],[2120,440,300,26],[3020,350,320,26],[3940,430,320,26],[4840,350,300,26],[5740,420,320,26],[6640,340,300,26],[7540,420,320,26]],
      moving:[[860,500,160,22,140,1.6],[2620,480,170,22,150,1.7],[4440,490,170,22,140,1.75],[7060,470,170,22,160,1.65]],
      lifts:[[1720,400,160,22,100,1.4],[5300,380,160,22,120,1.3],[8000,390,160,22,110,1.45]],
      crayons:[[480,405],[1320,325],[2260,395],[3160,305],[4980,305],[6780,295]],
      enemies:[['vine',700,320],['crab',1300,568],['flyer',1800,280],['bee',2300,300],['hopper',2600,570],['turret',3400,555],['vine',3900,280],['crab',4300,568],['bomber',5000,568],['bee',5500,300],['eraser',6000,565],['flyer',6500,270],['vine',7100,290],['crab',7600,568],['turret',8100,555]],
      pickups:[['weapon','melon',2200,540],['weapon','firework',4900,520],['weapon','ducks',6800,520],['fuel',3800,520],['shield',7500,520]],
      hazards:[[780,590,220,20],[1700,590,200,20],[2580,590,200,20],[3500,590,200,20],[4400,590,200,20],[5280,590,200,20],[6200,590,200,20],[7080,590,200,20],[7980,590,200,20]],
      zones:[['boost',1900,500,700,110],['boost',4600,500,700,110],['boost',7280,500,600,110],['updraft',3000,140,260,480],['spring',3020,310,320,50]],
      exit:[8860,530],
    },
    {
      name:'Cosmic Crayon Core', width:9600, bg:'cosmos', gravity:0.46,
      intro:'The last page. Six crayons. The Eraser Moon wants the book blank.',
      platforms:[[0,610,860,110],[1080,610,760,110],[2060,610,740,110],[3020,610,760,110],[4000,610,740,110],[4960,610,780,110],[5960,610,720,110],[6900,610,740,110],[7860,610,760,110],[8840,610,760,110],[460,430,300,24],[1280,350,330,24],[2260,420,320,24],[3240,330,320,24],[4220,410,330,24],[5200,320,340,24],[6180,400,300,24],[7160,330,320,24],[8140,400,320,24]],
      moving:[[940,490,170,22,150,1.45],[2860,470,180,22,160,1.55],[4780,480,180,22,150,1.6],[6700,460,180,22,160,1.5],[8600,470,170,22,140,1.4]],
      lifts:[[1880,380,160,22,120,1.2],[5600,360,170,22,140,1.15],[7600,370,160,22,110,1.3]],
      crayons:[[580,385],[1440,305],[2420,375],[3400,285],[5360,275],[8300,355]],
      enemies:[['flyer',800,280],['jelly',1400,300],['turret',1800,555],['ghost',2400,460],['bat',2900,260],['eraser',3500,565],['bee',4000,280],['roller',4500,575],['turret',5300,555],['ghost',5900,450],['bomber',6500,568],['jelly',7100,300],['crab',7600,568],['bat',8200,250]],
      pickups:[['weapon','paint',2300,540],['weapon','unicorn',4300,520],['weapon','meteor',6200,520],['weapon','disco',8000,520],['fuel',3600,520],['shield',7000,520]],
      hazards:[[860,590,220,20],[1840,590,220,20],[2800,590,220,20],[3780,590,220,20],[4740,590,220,20],[5740,590,220,20],[6680,590,220,20],[7640,590,220,20],[8620,590,220,20]],
      zones:[['antigrav',2000,80,640,500],['antigrav',5000,80,620,460],['updraft',4000,140,280,480],['boost',6900,500,700,110],['spring',3240,290,320,50]],
      boss:['moon',9100,420],
      exit:[9480,530],
    },
    {
      name:'Shoe Box Skyway', width:8200, bg:'shoebox', gravity:0.70,
      intro:'Stamp three delivery seals with your shots. Catch the paper gusts!',
      switches:[['stamp',1300,345],['stamp',4000,385],['stamp',6800,315]],
      platforms:[[0,610,780,110],[980,610,700,110],[1880,610,720,110],[2800,610,680,110],[3680,610,740,110],[4620,610,700,110],[5520,610,680,110],[6400,610,700,110],[7300,610,900,110],[360,450,280,26],[1200,380,320,26],[2100,430,300,26],[3000,350,300,26],[3900,420,320,26],[4900,360,300,26],[5800,420,300,26],[6700,350,320,26]],
      moving:[[860,500,150,22,110,1.4],[2580,470,160,22,120,1.5],[5400,480,160,22,130,1.45]],
      lifts:[[4480,390,150,22,100,1.25],[7200,370,150,22,110,1.3]],
      crayons:[[480,405],[1320,335],[2220,385],[3120,305],[5020,315],[6820,305]],
      enemies:[['lace',700,575],['hopper',1400,570],['roller',2100,575],['turret',2500,555],['lace',3200,570],['roller',4000,575],['bee',4600,280],['eraser',5200,565],['lace',6000,575],['turret',6500,555],['hopper',7100,570]],
      pickups:[['weapon','sneaker',1400,520],['weapon','plane',4000,520],['fuel',3100,520],['shield',5900,520]],
      hazards:[[780,590,200,20],[1680,590,200,20],[2600,590,200,20],[3480,590,200,20],[4420,590,200,20],[5320,590,200,20],[6200,590,200,20],[7100,590,200,20]],
      zones:[['spring',1200,340,320,50],['spring',3000,310,300,50],['spring',4900,320,300,50],['boost',3680,500,600,110],['gust',1880,310,520,300,1],['gust',6400,300,510,310,-1]],
      exit:[8020,530],
    },
    {
      name:'Butterfly Glasshouse', width:8600, bg:'garden', gravity:0.66,
      intro:'Flutter up the updrafts. Bees guard the crayon flowers.',
      platforms:[[0,610,760,110],[980,610,680,110],[1860,610,700,110],[2760,610,660,110],[3620,610,720,110],[4540,610,680,110],[5420,610,700,110],[6320,610,660,110],[7180,610,700,110],[8000,610,600,110],[340,440,280,26],[1120,360,320,26],[2040,420,300,26],[2940,330,300,26],[3860,400,320,26],[4760,320,300,26],[5660,400,320,26],[6560,310,300,26],[7460,390,320,26]],
      moving:[[840,490,150,22,100,1.2],[2640,460,160,22,120,1.3],[5280,470,160,22,110,1.35],[7000,450,160,22,120,1.25]],
      lifts:[[1680,400,150,22,90,1.15],[4400,360,150,22,110,1.2],[7800,380,150,22,90,1.2]],
      crayons:[[460,395],[1240,315],[2160,375],[3060,285],[4880,275],[6680,265]],
      enemies:[['bee',640,300],['vine',1100,280],['bee',1800,260],['hopper',2200,570],['bee',2700,280],['flyer',3400,260],['bee',4200,300],['eraser',4800,565],['vine',5400,280],['flyer',6100,270],['bee',6800,290],['hopper',7400,570]],
      pickups:[['weapon','feather',2100,540],['weapon','glitter',4900,520],['weapon','plane',6700,520],['fuel',3600,520],['shield',7400,520]],
      hazards:[[760,590,220,20],[1660,590,200,20],[2560,590,200,20],[3420,590,200,20],[4340,590,200,20],[5220,590,200,20],[6120,590,200,20],[7020,590,160,20],[7880,590,120,20]],
      zones:[['updraft',1120,80,280,500],['updraft',2940,80,260,500],['updraft',4760,70,280,500],['updraft',6560,80,260,480],['spring',3860,360,320,50],['pollen',2040,280,320,300],['pollen',5660,260,320,300]],
      exit:[8440,530],
    },
    {
      name:'Popsicle Peaks', width:8800, bg:'ice', gravity:0.56,
      intro:'Slippery sky and long floats. Freeze the scribbles with a popsicle.',
      platforms:[[0,610,800,110],[1020,540,480,50],[1680,470,440,50],[2300,560,520,60],[3000,430,460,50],[3640,540,500,60],[4320,400,480,50],[4980,530,480,60],[5640,420,460,50],[6280,550,520,60],[6980,610,1820,110],[400,450,240,24],[1860,330,260,24],[3780,340,250,24],[5200,300,240,24],[6520,390,260,24]],
      moving:[[1400,500,140,22,90,1.25],[2800,480,150,22,100,1.35],[4700,470,150,22,110,1.3]],
      lifts:[[4100,360,140,22,80,1.2],[5900,340,150,22,90,1.15]],
      crayons:[[500,405],[1180,495],[1980,285],[3140,385],[5320,255],[6640,345]],
      enemies:[['jelly',700,320],['bat',1200,260],['snowman',1500,500],['jelly',2100,300],['bat',2700,240],['eraser',3400,495],['jelly',4000,280],['bat',4600,230],['flyer',5200,250],['jelly',5900,320],['bat',6500,270],['snowman',7400,570],['turret',8000,555]],
      pickups:[['weapon','pop',2300,500],['weapon','horseshoe',4500,340],['weapon','lollipop',6400,500],['fuel',3700,300],['shield',5200,260]],
      hazards:[[800,690,220,30],[1500,690,180,30],[2120,690,180,30],[2820,690,180,30],[3460,690,180,30],[4140,690,180,30],[4800,690,180,30],[5460,690,180,30],[6100,690,180,30],[6800,690,180,30]],
      zones:[['antigrav',1680,80,620,420],['spring',3000,390,460,50],['spring',5640,380,460,50],['updraft',4320,120,300,300],['slick',1020,490,480,100],['slick',3640,490,500,100],['slick',6980,530,750,80]],
      exit:[8620,530],
    },
    {
      name:'Parade of Pages', width:9400, bg:'parade', gravity:0.73,
      intro:'The book grew a parade. The Wing Wyrm guards the next chapter.',
      platforms:[[0,610,860,110],[1060,610,740,110],[2000,610,720,110],[2920,610,760,110],[3880,610,720,110],[4800,610,760,110],[5760,610,700,110],[6660,610,740,110],[7600,610,720,110],[8520,610,880,110],[420,430,300,24],[1220,350,320,24],[2160,420,300,24],[3120,340,320,24],[4080,410,320,24],[5040,330,340,24],[5960,400,300,24],[6920,340,320,24],[7880,400,320,24]],
      moving:[[920,490,160,22,140,1.5],[2760,470,170,22,150,1.55],[4640,480,170,22,140,1.6],[7440,460,170,22,150,1.5]],
      lifts:[[1840,390,160,22,110,1.2],[5480,360,160,22,130,1.15],[8300,380,160,22,100,1.3]],
      crayons:[[540,385],[1360,305],[2300,375],[3260,295],[5180,285],[8020,355]],
      enemies:[['lace',780,575],['bee',1200,280],['eraser',1700,565],['flyer',2300,270],['taffy',2700,570],['turret',3500,555],['bat',4100,260],['crab',4600,568],['vine',5200,280],['eraser',5800,565],['squid',6400,270],['ember',7000,575],['ghost',7600,460],['snowman',8100,568]],
      pickups:[['weapon','pizza',2200,540],['weapon','glitter',4200,520],['weapon','lollipop',6100,520],['weapon','feather',7800,520],['fuel',3500,520],['shield',6900,520]],
      hazards:[[860,590,200,20],[1800,590,200,20],[2720,590,200,20],[3680,590,200,20],[4600,590,200,20],[5560,590,200,20],[6460,590,200,20],[7400,590,200,20],[8320,590,200,20]],
      zones:[['boost',2000,500,700,110],['boost',4800,500,700,110],['boost',7600,500,640,110],['updraft',3120,140,260,480],['spring',5040,290,340,50]],
      boss:['wyrm',8900,400],
      exit:[9260,530],
    },
    {
      name:'Clockwork Carnival', width:7600, bg:'clockwork', gravity:0.72,
      intro:'Watch the ticking light gates, dodge the swinging bells, and ride the carnival lifts!',
      platforms:[[0,610,800,110],[980,610,760,110],[1920,610,760,110],[2860,610,760,110],[3800,610,760,110],[4740,610,760,110],[5680,610,760,110],[6620,610,980,110],[360,450,280,26],[1160,380,320,26],[2100,430,300,26],[3040,350,320,26],[3980,420,320,26],[4920,350,300,26],[5860,420,320,26],[6800,360,320,26]],
      moving:[[830,490,150,22,120,1.5],[2710,470,150,22,130,1.55],[4590,470,160,22,120,1.6],[6470,470,150,22,130,1.55]],
      lifts:[[1760,380,150,22,90,1.15],[3640,370,150,22,100,1.2],[5520,380,150,22,90,1.25]],
      crayons:[[480,405],[1280,335],[2220,385],[3160,305],[5040,305],[6940,315]],
      enemies:[['gear',720,570],['moth',1200,290],['turret',1610,555],['gear',2300,570],['bee',2700,280],['moth',3400,270],['gear',4150,570],['turret',4600,555],['moth',5250,280],['gear',6100,570],['bat',6900,260]],
      pickups:[['weapon','piano',2500,520],['weapon','horseshoe',5100,520],['fuel',3700,520],['shield',6400,520]],
      hazards:[[800,590,180,20],[1740,590,180,20],[2680,590,180,20],[3620,590,180,20],[4560,590,180,20],[5500,590,180,20],[6440,590,180,20]],
      traps:[['pulse',1500,470,34,140,2100,0],['swing',3420,320,210,2600,0],['pulse',4320,470,34,140,1800,600],['swing',6220,320,210,2300,400]],
      zones:[['boost',980,500,470,110],['spring',3040,310,320,50],['gust',5680,310,500,290,1]],
      exit:[7460,530],
    },
    {
      name:'Crystal Cavern', width:8200, bg:'crystal', gravity:0.62,
      intro:'Glowing crystals and echoing moths! Time the light gates between the caves.',
      platforms:[[0,610,780,110],[980,610,700,110],[1880,610,720,110],[2800,610,680,110],[3680,610,740,110],[4620,610,700,110],[5520,610,680,110],[6400,610,700,110],[7300,610,900,110],[340,450,280,26],[1140,370,300,26],[2060,420,300,26],[2980,340,300,26],[3900,410,320,26],[4840,330,300,26],[5740,410,320,26],[6660,340,300,26],[7520,430,300,26]],
      moving:[[830,500,150,22,110,1.2],[2650,470,150,22,120,1.35],[5350,470,160,22,110,1.4]],
      lifts:[[1720,390,150,22,100,1.2],[4480,370,150,22,110,1.25],[7140,390,150,22,100,1.2]],
      crayons:[[460,405],[1260,325],[2180,375],[3100,295],[4960,285],[6780,295]],
      enemies:[['shard',700,568],['moth',1300,280],['jelly',2100,280],['shard',2460,568],['moth',3200,260],['eraser',4040,565],['shard',4900,568],['jelly',5700,280],['moth',6600,260],['shard',7680,568]],
      pickups:[['weapon','pop',2250,520],['weapon','glitter',4950,520],['fuel',3500,520],['shield',7150,520]],
      hazards:[[780,590,200,20],[1680,590,200,20],[2600,590,200,20],[3480,590,200,20],[4420,590,200,20],[5320,590,200,20],[6200,590,200,20],[7100,590,200,20]],
      traps:[['pulse',1450,470,34,140,2300,400],['pulse',3280,470,34,140,1900,950],['swing',4230,320,210,2700,300],['pulse',5980,470,34,140,2000,200],['swing',7870,320,210,2400,1000]],
      zones:[['antigrav',1880,100,500,440],['updraft',3900,150,270,430],['slick',6400,520,540,90]],
      exit:[8060,530],
    },
    {
      name:'Starfall Observatory', width:9000, bg:'observatory', gravity:0.48,
      intro:'Ride the star winds, cross the light gates, and face the Prism Keeper!',
      platforms:[[0,610,820,110],[1020,610,740,110],[1960,610,740,110],[2900,610,740,110],[3840,610,740,110],[4780,610,740,110],[5720,610,740,110],[6660,610,740,110],[7600,610,1400,110],[400,440,280,25],[1180,360,320,25],[2120,430,300,25],[3060,340,320,25],[4000,420,320,25],[4940,330,320,25],[5880,410,300,25],[6820,330,320,25],[7840,400,320,25]],
      moving:[[870,490,150,22,120,1.4],[2750,470,160,22,130,1.5],[4630,470,160,22,130,1.5],[6510,460,160,22,130,1.5]],
      lifts:[[1820,390,150,22,100,1.2],[3700,370,150,22,110,1.2],[5580,380,150,22,100,1.25]],
      crayons:[[520,395],[1300,315],[2240,385],[3180,295],[5060,285],[6940,285]],
      enemies:[['moth',750,280],['shard',1450,568],['flyer',2200,270],['gear',3350,570],['moth',4100,260],['shard',5100,568],['jelly',6000,260],['gear',7000,570],['moth',7750,260]],
      pickups:[['weapon','unicorn',2400,520],['weapon','meteor',5100,520],['weapon','disco',7200,520],['fuel',3600,520],['shield',7400,520]],
      hazards:[[820,590,200,20],[1760,590,200,20],[2700,590,200,20],[3640,590,200,20],[4580,590,200,20],[5520,590,200,20],[6460,590,200,20],[7400,590,200,20]],
      traps:[['swing',1580,320,210,2500,200],['pulse',3480,470,34,140,1950,300],['swing',5350,320,210,2300,800],['pulse',7220,470,34,140,1850,100]],
      zones:[['antigrav',1960,100,520,440],['updraft',4000,110,280,470],['gust',5720,290,550,310,1],['spring',6820,290,320,50]],
      boss:['prism',8500,430],
      exit:[8860,530],
    }
  ];

  let level = null;
  let player = null;
  let camera = {x:0,y:0};
  let projectiles = [];
  let rainbowTrail = [];
  let enemyShots = [];
  let particles = [];
  let slashes = [];
  let enemies = [];
  let pickups = [];
  let switches = [];
  let movingPlatforms = [];
  let boss = null;
  let currentLevel = 0;
  let elapsed = 0;
  let lastShotAt = 0;
  let levelStartedAt = 0;
  let deathsThisLevel = 0;
  let soundOn = save.sound !== false;
  let audioCtx = null;
  let masterGain = null;
  let sfxGain = null;
  let musicGain = null;
  let settingsReturn = null;
  let padCapture = null;
  let padHeld = new Set();
  let musicTimer = 0;
  let musicStep = 0;
  let musicLevel = -1;
  let noiseBuf = null;
  const MENU_MUSIC_SCREENS = new Set(['titleScreen', 'levelSelectScreen']);
  const MENU_CUE_URLS = {
    splash: 'assets/audio/splash.ogg',
    confirm: 'assets/audio/confirm.ogg',
    tap: 'assets/audio/tap.ogg',
    back: 'assets/audio/back.ogg',
    select: 'assets/audio/select.ogg',
  };
  const menuCues = new Map();
  const menuCueBytes = new Map();
  let menuBed = null;
  let menuBedNode = null;
  let menuBedGain = null;
  let menuBedDuckUntil = 0;
  let menuBedHeld = false;
  let menuBedHasStarted = false;
  let menuMusicWanted = false;
  let menuUnlocked = false;
  let menuAudioReady = false;
  let menuAudioFailed = false;
  let splashLeft = false;
  let shake = 0;
  let splatters = [];

  const MUSIC_THEMES = [
    {name:'Backyard Bop', bpm:132, wave:'triangle', bass:'sine', drums:'pop', lead:[72,76,79,84,79,76,74,76,72,76,81,84,81,79,76,72], harm:[76,79,84,88,84,79,77,79,76,79,84,88,84,83,79,76], low:[48,48,55,53,48,48,55,50]},
    {name:'Canyon Trek', bpm:116, wave:'square', bass:'triangle', drums:'march', lead:[74,77,81,77,72,74,77,72,74,77,81,84,81,79,77,74], harm:[77,81,84,81,77,77,81,76,77,81,84,89,86,84,81,77], low:[50,50,45,45,48,48,43,43]},
    {name:'Moon Waltz', bpm:96, wave:'sine', bass:'triangle', drums:'sparse', lead:[81,84,88,91,88,84,79,84,81,86,88,84,81,79,76,81], harm:[88,91,96,98,96,91,86,91,88,93,96,91,88,84,81,88], low:[45,52,48,45,52,48,45,52]},
    {name:'Ink Storm', bpm:128, wave:'sawtooth', bass:'square', drums:'rock', lead:[76,79,82,79,75,79,82,86,76,82,79,75,74,77,82,79], harm:[82,82,86,86,79,82,89,89,82,89,86,82,79,82,86,82], low:[40,40,47,47,43,43,35,35]},
    {name:'Neon Disco', bpm:144, wave:'square', bass:'sine', drums:'disco', lead:[78,81,85,90,85,81,80,85,78,82,85,90,93,90,85,82], harm:[85,85,90,97,90,85,85,90,85,90,92,97,97,97,90,85], low:[42,49,42,46,42,49,45,42]},
    {name:'Castle March', bpm:108, wave:'triangle', bass:'sawtooth', drums:'march', lead:[70,73,77,73,68,70,73,77,70,75,77,82,77,73,70,68], harm:[77,77,82,82,75,77,82,82,77,82,82,89,82,77,77,75], low:[46,46,41,41,39,39,46,44]},
    {name:'Lagoon Drift', bpm:104, wave:'sine', bass:'triangle', drums:'sparse', lead:[67,71,74,79,74,71,69,71,67,72,74,79,76,74,71,67], harm:[74,74,79,83,79,74,74,79,74,79,81,86,83,79,74,74], low:[43,50,47,43,50,47,43,48]},
    {name:'Lava Stomp', bpm:152, wave:'sawtooth', bass:'square', drums:'rock', lead:[64,68,71,68,63,64,68,71,64,71,75,71,68,66,64,63], harm:[71,71,78,75,68,71,75,78,71,78,82,78,75,71,68,68], low:[40,40,35,35,40,47,43,40]},
    {name:'Candy Bounce', bpm:136, wave:'square', bass:'triangle', drums:'pop', lead:[72,76,79,84,88,84,79,76,74,79,84,88,84,81,79,76], harm:[79,84,84,91,96,91,84,84,81,84,91,96,91,88,84,84], low:[48,55,52,48,55,60,55,48]},
    {name:'Attic Lull', bpm:86, wave:'triangle', bass:'sine', drums:'sparse', lead:[70,73,77,73,68,65,68,73,70,75,77,73,70,68,65,62], harm:[77,77,82,80,75,72,75,80,77,82,84,80,77,75,72,70], low:[46,41,44,39,46,41,37,34]},
    {name:'Jungle Rush', bpm:138, wave:'square', bass:'sawtooth', drums:'disco', lead:[69,72,76,79,76,72,70,72,69,74,76,81,79,76,74,72], harm:[76,76,81,86,81,76,74,76,76,81,83,88,86,81,79,76], low:[45,45,52,50,45,48,43,45]},
    {name:'Cosmic Core', bpm:112, wave:'sawtooth', bass:'triangle', drums:'march', lead:[72,76,79,83,86,83,79,76,72,75,79,84,88,84,79,72], harm:[79,83,86,90,91,90,86,83,79,82,86,91,95,91,86,79], low:[36,43,48,43,36,41,48,36]},
    {name:'Shoe Box Bop', bpm:142, wave:'square', bass:'triangle', drums:'pop', lead:[74,77,81,86,81,77,74,72,74,79,81,86,89,86,81,77], harm:[81,84,89,93,89,84,81,79,81,86,89,93,96,93,89,84], low:[50,50,57,53,50,55,48,50]},
    {name:'Glasshouse Waltz', bpm:108, wave:'sine', bass:'triangle', drums:'sparse', lead:[76,79,83,86,83,79,76,79,74,79,83,88,86,83,79,76], harm:[83,86,90,93,90,86,83,86,81,86,90,95,93,90,86,83], low:[52,59,55,52,55,52,48,52]},
    {name:'Popsicle Glide', bpm:100, wave:'triangle', bass:'sine', drums:'sparse', lead:[72,75,79,82,79,75,72,70,72,76,79,84,82,79,75,72], harm:[79,82,86,89,86,82,79,77,79,84,86,91,89,86,82,79], low:[48,55,51,48,51,48,43,48]},
    {name:'Parade March', bpm:126, wave:'square', bass:'sawtooth', drums:'disco', lead:[69,72,76,81,84,81,76,72,69,74,76,81,84,81,78,74], harm:[76,76,81,88,93,88,81,76,76,81,84,88,93,88,84,81], low:[45,45,52,50,45,48,41,45]},
    {name:'Carnival Cogs', bpm:148, wave:'square', bass:'triangle', drums:'march', lead:[72,76,79,84,83,79,76,72,74,77,81,86,84,81,77,74], harm:[79,84,88,91,88,84,83,79,81,86,89,93,91,89,86,81], low:[48,55,52,55,50,57,53,57]},
    {name:'Crystal Echoes', bpm:94, wave:'sine', bass:'sine', drums:'sparse', lead:[76,79,83,88,83,79,74,79,76,81,83,91,88,83,79,76], harm:[83,88,91,95,91,88,81,86,83,88,91,98,95,91,88,83], low:[40,47,52,47,45,52,57,52]},
    {name:'Starfall Chase', bpm:142, wave:'sawtooth', bass:'triangle', drums:'rock', lead:[69,72,76,81,88,84,81,76,71,74,78,83,90,86,83,78], harm:[76,81,84,88,93,88,84,81,78,83,86,90,95,90,86,83], low:[45,52,48,52,47,54,50,54]}
  ];

  function loadSave(){
    try {
      const data = Object.assign({unlocked:1, sound:true, art:true, sfxVolume:100, musicVolume:100, best:{}, mobility:'trampoline', power:'none', weapons:['rainbow'], cheatWeapon:'rainbow', cheat:false}, JSON.parse(localStorage.getItem('rainbowHeroSave') || '{}'));
      data.weapons = Array.isArray(data.weapons) ? data.weapons.filter(id=>typeof id==='string') : ['rainbow'];
      data.sfxVolume = clampVolume(data.sfxVolume);
      data.musicVolume = clampVolume(data.musicVolume);
      ensurePad(data);
      return data;
    } catch {
      const fresh = {unlocked:1, sound:true, art:true, sfxVolume:100, musicVolume:100, best:{}, mobility:'trampoline', power:'none', weapons:['rainbow'], cheatWeapon:'rainbow', cheat:false};
      ensurePad(fresh);
      return fresh;
    }
  }
  function defaultPad(){ return {jump:0, jet:1, fire:2, power:3, weapon:5}; }
  const PAD_ACTIONS = [
    {id:'jump', label:'Jump'},
    {id:'jet', label:'Mobility'},
    {id:'fire', label:'Fire'},
    {id:'power', label:'Power'},
    {id:'weapon', label:'Swap weapon'}
  ];
  const PAD_BUTTON_NAMES = ['A','B','X','Y','LB','RB','LT','RT','Back','Start','L3','R3','D-Up','D-Down','D-Left','D-Right'];
  function ensurePad(data){
    const src = data.pad && typeof data.pad === 'object' ? data.pad : {};
    const base = defaultPad();
    data.pad = {};
    for (const key of Object.keys(base)) {
      const n = Number(src[key]);
      data.pad[key] = Number.isInteger(n) && n >= 0 && n < 32 ? n : base[key];
    }
  }
  function padButtonName(index){ return PAD_BUTTON_NAMES[index] || `Button ${index}`; }
  function connectedPad(){
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    return [...pads].find(Boolean) || null;
  }
  function clampVolume(n){
    const v = Number(n);
    return Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : 100;
  }
  function writeSave(){
    save.sound = soundOn;
    save.sfxVolume = clampVolume(save.sfxVolume);
    save.musicVolume = clampVolume(save.musicVolume);
    try { localStorage.setItem('rainbowHeroSave', JSON.stringify(save)); } catch {}
  }

  function unlockedMobilityIds(progress=save.unlocked-1){
    if (save.cheat) return MOBILITIES.map(m=>m.id);
    const ids=['trampoline'];
    if (progress>=1) ids.push('jetpack');
    if (progress>=2) ids.push('shoes');
    if (progress>=5) ids.push('balloon');
    if (progress>=7) ids.push('wings');
    if (progress>=11) ids.push('pogo','skates','copter','web','soap','flight');
    if (progress>=12) ids.push('springs','moonboots','hover');
    if (progress>=13) ids.push('bunny','dash','butterfly');
    if (progress>=14) ids.push('angel','batwings','fairy','dragonfly');
    return ids;
  }
  function unlockedPowerIds(progress=save.unlocked-1){
    if (save.cheat) return POWERS.map(p=>p.id);
    const ids=['none'];
    if (progress>=3) ids.push('ninja');
    if (progress>=4) ids.push('mech');
    if (progress>=6) ids.push('wizard');
    if (progress>=8) ids.push('dragon');
    if (progress>=10) ids.push('pirate');
    if (progress>=11) ids.push('donut','super','smash','disco','flock');
    if (progress>=12) ids.push('knight','chef');
    if (progress>=13) ids.push('snow','bee');
    if (progress>=14) ids.push('phoenix','boxer');
    return ids;
  }
  function findById(list,id,fallback){ return list.find(x=>x.id===id) || list.find(x=>x.id===fallback) || list[0]; }
  function currentMobilityDef(){
    const ids=unlockedMobilityIds();
    return findById(MOBILITIES,ids.includes(save.mobility)?save.mobility:ids[0],'trampoline');
  }
  function currentPowerDef(){
    const ids=unlockedPowerIds();
    return findById(POWERS,ids.includes(save.power)?save.power:ids[0],'none');
  }
  function currentCheatWeaponDef(){ return findById(WEAPONS,save.cheatWeapon,'rainbow'); }
  function cycleLoadout(kind, dir){
    const ids = kind==='mobility' ? unlockedMobilityIds() : kind==='power' ? unlockedPowerIds() : WEAPONS.map(w=>w.id);
    const current = kind==='mobility' ? save.mobility : kind==='power' ? save.power : currentCheatWeaponDef().id;
    const i = Math.max(0, ids.indexOf(current));
    const next = ids[(i + dir + ids.length) % ids.length];
    if (kind==='mobility') save.mobility = next;
    else if (kind==='power') save.power = next;
    else save.cheatWeapon = next;
    renderLoadoutUI(); writeSave();
    const name = kind==='mobility' ? currentMobilityDef().name : kind==='power' ? currentPowerDef().name : currentCheatWeaponDef().name;
    toast(`${kind==='mobility'?'Mobility':kind==='power'?'Power':'Weapon'}: ${name}`, 1200);
  }
  function toggleCheatMode(){
    const inRun = !!level && (gameState==='gameScreen' || gameState==='pauseScreen');
    save.cheat = !save.cheat;
    renderLoadoutUI(); buildLevelGrid(); writeSave();
    if(inRun){
      closeSettings();
      if(!save.cheat && currentLevel>=save.unlocked){
        showScreen('titleScreen');
        $('#playBtn').focus();
        toast('Cheats off — return to an unlocked world.', 2200);
      }else{
        startLevel(currentLevel,false);
        $('#pauseBtn').focus();
        toast(save.cheat ? 'Cheats on — level restarted.' : 'Cheats off — level restarted without boosts.', 2200);
      }
    }else{
      toast(save.cheat ? 'Cheat mode ON — everything unlocked!' : 'Cheat mode OFF', 1600);
    }
  }
  function renderLoadoutUI(){
    ui.mobilityChoice.textContent = currentMobilityDef().name;
    ui.powerChoice.textContent = currentPowerDef().name;
    const weapon = currentCheatWeaponDef();
    ui.weaponChoice.textContent = weapon.name;
    ui.weaponPreviewIcon.textContent = weapon.icon;
    if(ui.weaponPreviewIcon.classList) setWeaponArtIcon(ui.weaponPreviewIcon, weapon);
    ui.weaponPreview.setAttribute('aria-label', `${weapon.name} weapon preview`);
    ui.weaponPreview.style.setProperty('--weapon-hue', String((WEAPONS.indexOf(weapon) * 43) % 360));
    const cheatOn = !!save.cheat;
    ui.cheatBtn.textContent = cheatOn ? 'Cheat Mode: On' : 'Cheat Mode: Off';
    ui.cheatBtn.classList.toggle('on', cheatOn);
    ui.cheatBtn.setAttribute('aria-pressed', String(cheatOn));
    const mobilityChoices = unlockedMobilityIds();
    const powerChoices = unlockedPowerIds();
    $('#mobilityRow').hidden = !cheatOn && mobilityChoices.length < 2;
    $('#powerRow').hidden = !cheatOn && powerChoices.length < 2;
    $('#weaponRow').hidden = !cheatOn;
    ui.weaponPreview.hidden = !cheatOn;
    ui.equipPanel.hidden = !cheatOn && mobilityChoices.length < 2 && powerChoices.length < 2;
    $('#mobilityPrev').disabled = $('#mobilityNext').disabled = mobilityChoices.length < 2;
    $('#powerPrev').disabled = $('#powerNext').disabled = powerChoices.length < 2;
    $('#weaponPrev').disabled = $('#weaponNext').disabled = !cheatOn;
    renderLoadoutPreview();
  }

  function renderLoadoutPreview(){
    const preview = $('#loadoutPreview');
    if (!preview) return;
    const previewCtx = preview.getContext('2d');
    const oldCtx = ctx, oldPlayer = player;
    try {
      ctx = previewCtx;
      ctx.clearRect(0,0,preview.width,preview.height);
      ctx.fillStyle='#eaf8ff'; ctx.fillRect(0,0,preview.width,preview.height);
      ctx.strokeStyle='rgba(52,126,212,.13)'; ctx.lineWidth=2;
      for(let y=24;y<preview.height;y+=29){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(preview.width,y);ctx.stroke();}
      ctx.fillStyle='#cae9c9';ctx.fillRect(0,232,preview.width,18);
      player={...makePlayer(),x:64,y:148,onGround:true,mobility:currentMobilityDef().id,power:currentPowerDef().id};
      drawPlayer();
    } finally {
      ctx = oldCtx;
      player = oldPlayer;
    }
  }
  heroHeadImage.addEventListener('load',renderLoadoutPreview);

  function showScreen(id){
    if(id!=='gameScreen') closeWeaponPicker();
    if(id!=='gameScreen') resetHoldInputs();
    screens.forEach(s => s.classList.toggle('active', s.id === id));
    gameState = id;
    if (id === 'gameScreen' && level && soundOn) {
      stopMenuMusic();
      startMusic(currentLevel);
    } else {
      stopMusic();
      if (MENU_MUSIC_SCREENS.has(id)) startMenuMusic();
      else stopMenuMusic();
    }
  }

  function toast(msg, ms=1700){
    clearTimeout(toastTimer);
    ui.toast.textContent = msg;
    ui.toast.classList.add('show');
    toastTimer = setTimeout(() => ui.toast.classList.remove('show'), ms);
  }

  function ensureAudioGraph(){
    if (audioCtx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = .24;
    masterGain.connect(audioCtx.destination);
    sfxGain = audioCtx.createGain();
    sfxGain.connect(masterGain);
    musicGain = audioCtx.createGain();
    musicGain.connect(masterGain);
    applyAudioLevels();
    attachMenuBed();
  }
  function initAudio(){
    if (!soundOn) return;
    ensureAudioGraph();
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(()=>{});
  }
  function applyAudioLevels(){
    const sfx = clampVolume(save.sfxVolume) / 100;
    const music = clampVolume(save.musicVolume) / 100;
    if (sfxGain) sfxGain.gain.value = sfx;
    if (musicGain) musicGain.gain.value = music * 1.6;
  }
  function attachMenuBed(){
    if (!audioCtx || menuBedNode) return;
    try {
      if (!menuBed) {
        menuBed = new Audio('assets/audio/menu-bed.ogg');
        menuBed.loop = true;
        menuBed.preload = 'metadata';
      }
      menuBedNode = audioCtx.createMediaElementSource(menuBed);
      menuBedGain = audioCtx.createGain();
      menuBedGain.gain.value = 0.0001;
      menuBedNode.connect(menuBedGain);
      menuBedGain.connect(musicGain);
    } catch {
      menuBed = null;
      menuBedNode = null;
      menuBedGain = null;
    }
  }
  function applyMenuBedGain(){
    if (!menuBedGain || !audioCtx) return;
    const now = audioCtx.currentTime;
    const audible = soundOn && menuMusicWanted && !menuBedHeld;
    const target = audible ? 0.62 : 0.0001;
    const gain = menuBedGain.gain;
    gain.cancelScheduledValues(now);
    if (!audible || menuBedHeld) {
      gain.setValueAtTime(0.0001, now);
      return;
    }
    if (now < menuBedDuckUntil) {
      gain.setValueAtTime(0.0001, now);
      gain.linearRampToValueAtTime(target, menuBedDuckUntil);
    } else {
      gain.setValueAtTime(target, now);
    }
  }
  function playMenuCue(name, amount=0.8){
    if (!soundOn || !menuUnlocked) return;
    initAudio();
    const buffer = menuCues.get(name);
    if (!audioCtx || !sfxGain || !buffer) return;
    const source = audioCtx.createBufferSource();
    const gain = audioCtx.createGain();
    source.buffer = buffer;
    gain.gain.value = amount;
    source.connect(gain);
    gain.connect(sfxGain);
    source.start();
  }
  function startMenuMusic(){
    if (!menuUnlocked || !soundOn) return;
    menuMusicWanted = true;
    initAudio();
    if (!menuBed || !audioCtx) return;
    if (!menuBedHasStarted) {
      menuBedHasStarted = true;
      try { menuBed.currentTime = 0; } catch {}
      menuBedDuckUntil = audioCtx.currentTime + 0.35;
    }
    applyMenuBedGain();
    const pending = menuBed.play();
    if (pending && pending.catch) pending.catch(()=>{});
  }
  function stopMenuMusic(){
    menuMusicWanted = false;
    if (menuBed && !menuBed.paused) menuBed.pause();
    applyMenuBedGain();
  }
  function primeMenuBed(){
    ensureAudioGraph();
    if (!audioCtx || !menuBed) return;
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(()=>{});
    menuMusicWanted = true;
    menuBedHeld = true;
    menuBedHasStarted = true;
    try { menuBed.currentTime = 0; } catch {}
    applyMenuBedGain();
    const pending = menuBed.play();
    if (pending && pending.catch) pending.catch(()=>{});
  }
  function armSplashButton(){
    const btn = $('#splashStart');
    const status = $('#splashStatus');
    if (!btn || !status) return;
    btn.disabled = false;
    if (menuAudioFailed) {
      btn.textContent = 'Continue';
      status.textContent = 'Menu sound did not load.';
    } else if (!soundOn) {
      btn.textContent = 'Continue';
      status.textContent = 'Sound is off. You can turn it on in Settings.';
    } else {
      btn.textContent = 'Play with sound';
      status.textContent = 'Tap to wake the music.';
    }
  }
  async function decodeMenuCues(){
    if (!audioCtx) return;
    for (const [name, bytes] of menuCueBytes) {
      if (menuCues.has(name)) continue;
      try {
        menuCues.set(name, await audioCtx.decodeAudioData(bytes.slice(0)));
      } catch {}
    }
    menuAudioReady = menuCues.size === menuCueBytes.size && menuCueBytes.size === Object.keys(MENU_CUE_URLS).length;
  }
  function prepareMenuAudio(){
    const entries = Object.entries(MENU_CUE_URLS);
    Promise.all(entries.map(async ([name, url]) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(url);
      menuCueBytes.set(name, await res.arrayBuffer());
    })).then(async () => {
      ensureAudioGraph();
      if (!audioCtx) throw new Error('audio');
      await decodeMenuCues();
    }).catch(() => {
      menuAudioFailed = true;
    }).then(() => {
      armSplashButton();
    });
  }
  function launchFromSplash(){
    if (splashLeft) return;
    splashLeft = true;
    const btn = $('#splashStart');
    if (btn) btn.disabled = true;
    menuUnlocked = true;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const withSound = soundOn && !menuAudioFailed;
    if (withSound) {
      initAudio();
      if (menuCues.has('splash')) playMenuCue('splash', 0.9);
      else decodeMenuCues().then(() => playMenuCue('splash', 0.9));
      primeMenuBed();
    }
    const wait = withSound && !reduce ? 1500 : 280;
    $('#splashScreen')?.classList.add('splash-leaving');
    setTimeout(() => {
      if (withSound) {
        menuBedHeld = false;
        if (audioCtx) menuBedDuckUntil = audioCtx.currentTime + 0.55;
      }
      showScreen('titleScreen');
    }, wait);
  }

  function midiFreq(n){ return 440*Math.pow(2,(n-69)/12); }

  function musicNote(note,dur=.13,type='triangle',vol=.09,octave=0){
    if (!soundOn || !audioCtx || !musicGain || note == null) return;
    const o=audioCtx.createOscillator();
    const g=audioCtx.createGain();
    o.type=type;
    o.frequency.setValueAtTime(midiFreq(note+octave*12),audioCtx.currentTime);
    g.gain.setValueAtTime(.0001,audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(Math.max(.001,vol),audioCtx.currentTime+.012);
    g.gain.exponentialRampToValueAtTime(.0001,audioCtx.currentTime+dur);
    o.connect(g);g.connect(musicGain);o.start();o.stop(audioCtx.currentTime+dur+.03);
  }

  function drum(kind){
    if (!soundOn || !audioCtx || !musicGain) return;
    const now = audioCtx.currentTime;
    if (kind==='kick') {
      const o=audioCtx.createOscillator();
      const g=audioCtx.createGain();
      o.type='sine';
      o.frequency.setValueAtTime(168, now);
      o.frequency.exponentialRampToValueAtTime(46, now+.12);
      g.gain.setValueAtTime(.2, now);
      g.gain.exponentialRampToValueAtTime(.001, now+.14);
      o.connect(g); g.connect(musicGain); o.start(); o.stop(now+.16);
      return;
    }
    if (!noiseBuf) {
      const len = Math.floor(audioCtx.sampleRate * .25);
      noiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i=0;i<len;i++) data[i] = Math.random()*2-1;
    }
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuf;
    const filter = audioCtx.createBiquadFilter();
    const g = audioCtx.createGain();
    filter.type = kind==='snare' ? 'bandpass' : 'highpass';
    filter.frequency.value = kind==='snare' ? 1400 : 5200;
    g.gain.setValueAtTime(kind==='snare' ? .09 : .035, now);
    g.gain.exponentialRampToValueAtTime(.001, now + (kind==='snare' ? .11 : .035));
    src.connect(filter); filter.connect(g); g.connect(musicGain);
    src.start(now); src.stop(now+.16);
  }

  function musicTick(){
    if (!soundOn || gameState!=='gameScreen' || !level || musicLevel!==currentLevel) return;
    const theme=MUSIC_THEMES[currentLevel%MUSIC_THEMES.length];
    const step=musicStep++;
    const lead=theme.lead[step%theme.lead.length];
    const accent = step%4===0;
    musicNote(lead, accent?.22:.12, theme.wave, accent?.062:.04);
    if (theme.harm) musicNote(theme.harm[step%theme.harm.length], .14, 'triangle', accent?.028:.016);
    if (step%2===0) musicNote(theme.low[Math.floor(step/2)%theme.low.length], .24, theme.bass, .055);
    const beat = step % 8;
    const kit = theme.drums || 'pop';
    if (kit==='sparse') {
      if (beat===0) drum('kick');
      if (beat===4) drum('snare');
    } else if (kit==='march') {
      if (beat===0 || beat===4) drum('kick');
      if (beat===2 || beat===6) drum('snare');
    } else if (kit==='disco') {
      if (beat===0 || beat===4) drum(beat===4?'snare':'kick');
      if (beat%2===0) drum('hat');
    } else if (kit==='rock') {
      if (beat===0 || beat===3 || beat===5) drum('kick');
      if (beat===4) drum('snare');
      if (beat===2 || beat===6) drum('hat');
    } else {
      if (beat===0) drum('kick');
      if (beat===4) drum('snare');
      if (beat===2 || beat===6) drum('hat');
    }
  }

  function stopMusic(){
    if(musicTimer){clearInterval(musicTimer);musicTimer=0;}
    musicLevel=-1;musicStep=0;
  }

  function startMusic(levelIndex){
    if(!soundOn)return;
    initAudio();
    if(!audioCtx||!musicGain)return;
    if(musicTimer&&musicLevel===levelIndex)return;
    stopMusic();
    musicLevel=levelIndex;musicStep=0;
    const theme=MUSIC_THEMES[levelIndex%MUSIC_THEMES.length];
    const interval=Math.max(90,(60000/theme.bpm)/2);
    musicTick();
    musicTimer=setInterval(musicTick,interval);
  }

  function beep(freq=440, dur=.08, type='square', vol=.35, slide=0){
    if (!soundOn) return;
    initAudio();
    if (!audioCtx || !sfxGain) return;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, audioCtx.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40,freq+slide), audioCtx.currentTime+dur);
    g.gain.setValueAtTime(vol, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(.001, audioCtx.currentTime+dur);
    o.connect(g); g.connect(sfxGain); o.start(); o.stop(audioCtx.currentTime+dur+.02);
  }

  function buzz(){ beep(95,.11,'sawtooth',.28,-45); }
  function pickupSound(){ beep(650,.06,'square',.22,220); setTimeout(()=>beep(910,.07,'square',.18,180),45); }
  function jumpSound(){ beep(260,.08,'square',.13,160); }
  function trampolineSound(){ beep(190,.05,'square',.10,60); setTimeout(()=>beep(290,.07,'triangle',.12,180),40); }
  function winSound(){ [520,660,780,1040].forEach((f,i)=>setTimeout(()=>beep(f,.12,'triangle',.18,80),i*95)); }
  function crayonSound(){ [523,659,784,1046].forEach((f,i)=>setTimeout(()=>beep(f,.09,'triangle',.16,40), i*55)); }
  function explodeSound(){ beep(90,.16,'sawtooth',.2,220); setTimeout(()=>beep(180,.1,'square',.1,-80),40); }
  function springSound(){ beep(240,.05,'square',.12,80); setTimeout(()=>beep(480,.08,'triangle',.14,220),35); }
  function zapSound(){ beep(880,.07,'square',.1,-500); setTimeout(()=>beep(440,.05,'sine',.06,200),30); }
  function splashSound(){ beep(320,.08,'sine',.12,-180); setTimeout(()=>beep(540,.06,'triangle',.08,80),40); }
  function whooshSound(){ beep(420,.12,'sine',.1,-280); }
  function sparkleSound(){ [880,1174,1568].forEach((f,i)=>setTimeout(()=>beep(f,.07,'sine',.1,60), i*40)); }
  function roarSound(){ beep(90,.2,'sawtooth',.16,70); setTimeout(()=>beep(140,.16,'square',.1,-40),80); }
  function quackSound(){ beep(700,.05,'square',.1,-220); setTimeout(()=>beep(480,.06,'square',.08,40),40); }
  function ghostSound(){ beep(360,.18,'sine',.08,-160); }
  function stingSound(){ [523,659,784,1046,1318].forEach((f,i)=>setTimeout(()=>beep(f,.1,'triangle',.12,30), i*70)); }

  function makePlayer(){
    return {
      x:90,y:GROUND-86,w:52,h:86,vx:0,vy:0,facing:1,onGround:false,health:3,maxHealth:3,
      fuel:100, shield:0, weaponIndex:0, unlocked:new Set(['rainbow',...(save.weapons||[]).filter(id=>WEAPONS.some(w=>w.id===id))]), invuln:0,
      runPhase:0, coyote:0, jumpBuffer:0, fireHeld:false, boostTimer:0, stun:0,
      trampolineTimer:0, trampolineLaunched:false, bounceHeld:false,
      mobility:save.mobility || 'trampoline', power:save.power || 'none', activePower:'none',
      powerTimer:0, powerDuration:0, powerCooldown:0, powerRechargeDuration:0, extraJump:1, invisibleTimer:0,
      slashTimer:0, slashCooldown:0, slashStyle:0, ninjaComboTimer:0, mechTimer:0, mechShotAt:0, wasCloaked:false, cloakLatch:false,
      springLock:false, riding:null, wingFlap:0, grappleT:0, grappleX:0, grappleY:0,
      springShoeTimer:0, springShoeLaunched:false, dashTimer:0, airJumps:0, bunnyHopTimer:0, trailCooldown:0, wasDiving:false, reborn:false,
      checkpointIndex:-1
    };
  }

  function startLevel(index, carry=true){
    closeWeaponPicker();
    resetHoldInputs();
    currentLevel = Math.max(0, Math.min(LEVELS.length-1,index));
    level = JSON.parse(JSON.stringify(LEVELS[currentLevel]));
    level.checkpoints = makeCheckpoints(level);
    level.requiredCrayons = level.switches || level.boss ? 4 : 6;
    const old = player;
    player = makePlayer();
    if (carry && old) {
      player.unlocked = new Set(old.unlocked);
      player.weaponIndex = Math.min(old.weaponIndex, WEAPONS.length-1);
      player.health = Math.max(1, old.health);
    }
    player.mobility = unlockedMobilityIds().includes(save.mobility) ? save.mobility : unlockedMobilityIds()[0];
    player.power = unlockedPowerIds().includes(save.power) ? save.power : unlockedPowerIds()[0];
    player.maxHealth = save.cheat ? 5 : 3;
    player.health = save.cheat ? 5 : player.health;
    if (currentLevel >= 1) player.unlocked.add('crayon');
    if (currentLevel >= 2) player.unlocked.add('bubble');
    if (currentLevel >= 4) player.unlocked.add('star');
    if (currentLevel >= 5) player.unlocked.add('ducks');
    if (currentLevel >= 6) player.unlocked.add('firework');
    if (currentLevel >= 8) player.unlocked.add('piano');
    if (currentLevel >= 10) player.unlocked.add('paint');
    if (currentLevel >= 12) player.unlocked.add('sneaker');
    if (currentLevel >= 13) player.unlocked.add('feather');
    if (currentLevel >= 14) player.unlocked.add('pop');
    if (currentLevel >= 15) player.unlocked.add('pizza');
    if (save.cheat) {
      WEAPONS.forEach(w=>player.unlocked.add(w.id));
      player.weaponIndex = WEAPONS.findIndex(w=>w.id===currentCheatWeaponDef().id);
    }
    camera.x = 0; camera.y = 0;
    projectiles = []; rainbowTrail = []; enemyShots = []; particles = []; slashes = []; splatters = []; shake = 0;
    enemies = level.enemies.map((e,i)=>makeEnemy(e,i));
    pickups = [
      ...level.crayons.map((p,i)=>({type:'crayon',x:p[0],y:p[1],r:16,collected:false,index:i,color:[COLORS.red,COLORS.orange,COLORS.yellow,COLORS.green,COLORS.blue,COLORS.purple][i%6]})),
      ...(level.pickups||[]).map(p=>({type:p[0],value:p[1]||null,x:p[p.length-2],y:p[p.length-1],r:20,collected:false}))
    ];
    switches=(level.switches||[]).map(([kind,x,y])=>({kind,x,y,on:false}));
    movingPlatforms = (level.moving||[]).map((p,i)=>({x:p[0],y:p[1],w:p[2],h:p[3],baseX:p[0],baseY:p[1],range:p[4],speed:p[5],phase:i*1.7,lastX:p[0],lastY:p[1],axis:'x'}));
    (level.lifts||[]).forEach((p,i)=>movingPlatforms.push({x:p[0],y:p[1],w:p[2],h:p[3],baseX:p[0],baseY:p[1],range:p[4],speed:p[5],phase:i*1.4,lastX:p[0],lastY:p[1],axis:'y'}));
    boss = level.boss ? makeBoss(level.boss) : null;
    elapsed = 0; levelStartedAt = performance.now(); deathsThisLevel = 0;
    ui.levelName.textContent = level.name;
    updateHud();
    showScreen('gameScreen');
    toast(save.cheat ? `Cheat mode: ${currentMobilityDef().name}, ${currentPowerDef().name}, all weapons unlocked!` : level.intro, 2600);
    setTimeout(()=>{ if (gameState==='gameScreen' && soundOn) stingSound(); }, 180);
    lastTime = performance.now();
    initAudio();
  }

  function makeCheckpoints(world){
    const ground = world.platforms.filter(p=>p[3]>=50 && p[2]>=260 && p[1]<=610);
    const marks = world.width>7000 ? [.34,.68] : [.52];
    return marks.map(fraction=>{
      const target=world.width*fraction;
      const platform=ground.reduce((best,p)=>Math.abs(p[0]+p[2]/2-target)<Math.abs(best[0]+best[2]/2-target)?p:best,ground[0]);
      return {x:Math.max(platform[0]+90,Math.min(platform[0]+platform[2]-90,target)),y:platform[1]};
    });
  }

  function makeEnemy(def,i){
    const [type,x,y] = def;
    const base = {type,x,y,baseX:x,baseY:y,vx:0,vy:0,alive:true,hp:1,phase:i*1.31,t:0,dir:i%2?1:-1,stun:0,freeze:0,shoot:500+Math.random()*800};
    if (type==='eraser' || type==='crab' || type==='bomber' || type==='snowman' || type==='taffy' || type==='shard') base.hp=3;
    if (type==='turret' || type==='roller' || type==='ghost' || type==='jelly' || type==='squid' || type==='ember' || type==='vine' || type==='lace' || type==='gear' || type==='moth') base.hp=2;
    return base;
  }
  function makeBoss(def){
    const [type,x,y] = def;
    const presets = {
      king:{hp:24, title:'SCRIBBLE KING'},
      moon:{hp:42, title:'ERASER MOON'},
      wyrm:{hp:36, title:'WING WYRM'},
      prism:{hp:40, title:'PRISM KEEPER'}
    };
    const p = presets[type] || presets.king;
    return {type:presets[type]?type:'king', x, y, baseX:x, baseY:y, vx:0, vy:0, hp:p.hp, maxHp:p.hp, alive:true, t:0, dir:-1, shoot:800, phase:0, stun:0, freeze:0, title:p.title, orbHit:0};
  }
  function harmBoss(amount, stun=0){
    if (!boss || !boss.alive) return;
    boss.hp -= amount;
    if (stun) boss.stun = Math.max(boss.stun, stun);
    spawnBurst(boss.x, boss.y, COLORS.yellow, 8);
    if (boss.hp<=0) defeatBoss();
  }
  function defeatBoss(){
    if (!boss || !boss.alive) return;
    boss.alive = false;
    winSound();
    roarSound();
    shake = Math.max(shake, 16);
    toast(`${boss.title} ERASED! Race to the exit!`, 2600);
    spawnBurst(boss.x, boss.y, COLORS.purple, 40);
  }

  function unlockedWeapons(){ return WEAPONS.filter(w=>player.unlocked.has(w.id)); }
  function currentWeapon(){
    const list = unlockedWeapons();
    if (!list.length) return WEAPONS[0];
    player.weaponIndex = ((player.weaponIndex%list.length)+list.length)%list.length;
    return list[player.weaponIndex];
  }

  function currentMobility(){ return findById(MOBILITIES, player?.mobility || save.mobility, 'trampoline'); }
  function currentPower(){ return findById(POWERS, player?.power || save.power, 'none'); }
  function activatePower(){
    if (!player || gameState!=='gameScreen') return;
    if (player.power==='none') { toast('Equip a suit on the title screen!'); return; }
    if (player.activePower!=='none') { toast(`Power active — ${Math.ceil(player.powerTimer/1000)}s left`); return; }
    if (player.powerCooldown>0) { toast(`Power recharging — ${Math.ceil(player.powerCooldown/1000)}s left`); return; }
    if (player.power==='ninja') {
      player.activePower='ninja'; player.powerTimer=14000; player.powerCooldown=18500; player.invuln=Math.max(player.invuln,650); player.vx += player.facing*8.8;
      player.slashCooldown=0;
      toast('NINJA MODE! Fire to slice.', 2100); beep(760,.08,'square',.11,240); setTimeout(()=>beep(980,.06,'triangle',.08,-180),60);
      ninjaSlash();
    } else if (player.power==='mech') {
      player.activePower='mech'; player.powerTimer=18000; player.powerCooldown=23000; player.maxHealth=Math.max(player.maxHealth,6); player.health=Math.max(player.health,6); player.shield=Math.max(player.shield,12000);
      toast('MECH SUIT ONLINE! Fire the cannon. Heavy landings stomp.', 2100); beep(120,.14,'sawtooth',.12,120); setTimeout(()=>beep(160,.16,'square',.08,40),80);
    } else if (player.power==='wizard') {
      player.activePower='wizard'; player.powerTimer=15000; player.powerCooldown=20000; player.invuln=Math.max(player.invuln,500);
      toast('WIZARD HAT! Spark orbs orbit you. Fire a magic bolt.', 2100); sparkleSound();
      spawnBurst(player.x+player.w/2, player.y+20, COLORS.purple, 16);
    } else if (player.power==='dragon') {
      player.activePower='dragon'; player.powerTimer=14000; player.powerCooldown=19000; player.invuln=Math.max(player.invuln,600);
      toast('DRAGON SUIT! Fire to breathe flame. Touch burns scribbles.', 2100); roarSound();
    } else if (player.power==='pirate') {
      player.activePower='pirate'; player.powerTimer=13000; player.powerCooldown=18000; player.invuln=Math.max(player.invuln,280); player.vx = player.facing*13;
      toast('PIRATE COAT! Fire the broadside cannon.', 2100); beep(180,.1,'square',.12,40); whooshSound();
    } else if (player.power==='donut') {
      player.activePower='donut'; player.powerTimer=14000; player.powerCooldown=19000; player.boostTimer=480; player.vx += player.facing*6;
      toast('DONUT CREW! Fling donuts. Coffee wakes you up.', 2100); beep(520,.08,'square',.1,90);
    } else if (player.power==='super') {
      player.activePower='super'; player.powerTimer=14000; player.powerCooldown=18000; player.invuln=Math.max(player.invuln,700); player.vy=-14; player.onGround=false;
      toast('SUPER KID! Leap higher. Fire the eye beams.', 2100); whooshSound();
    } else if (player.power==='smash') {
      player.activePower='smash'; player.powerTimer=13000; player.powerCooldown=19000; player.maxHealth=8; player.health=8; player.invuln=Math.max(player.invuln,500);
      toast('SMASH SUIT! You get huge. Fire to pound the ground.', 2100); roarSound();
    } else if (player.power==='disco') {
      player.activePower='disco'; player.powerTimer=14000; player.powerCooldown=19000; player.invuln=Math.max(player.invuln,240);
      toast('DISCO CROWN! Fire a mirror-ball blast.', 2100); sparkleSound();
    } else if (player.power==='flock') {
      player.activePower='flock'; player.powerTimer=13000; player.powerCooldown=18000;
      toast('CHICKEN SUIT! Fire a little flock.', 2100); beep(360,.08,'square',.1,60);
    } else if (player.power==='knight') {
      player.activePower='knight'; player.powerTimer=14000; player.powerCooldown=19000; player.invuln=Math.max(player.invuln,400);
      player.maxHealth=Math.max(player.maxHealth,4); player.health=Math.min(player.maxHealth, player.health+1); player.shield=Math.max(player.shield,8000);
      toast('KNIGHT ARMOR! Fire the lance. The shield catches a hit.', 2100); beep(220,.1,'square',.12,40);
    } else if (player.power==='chef') {
      player.activePower='chef'; player.powerTimer=14000; player.powerCooldown=18000;
      player.health=Math.min(player.maxHealth, player.health+1);
      toast('CHEF HAT! A warm bite heals you. Toss a splash of soup.', 2100); beep(480,.08,'triangle',.1,80);
    } else if (player.power==='snow') {
      player.activePower='snow'; player.powerTimer=14000; player.powerCooldown=19000; player.invuln=Math.max(player.invuln,360);
      toast('SNOW COAT! Fire snowballs that freeze scribbles.', 2100); beep(880,.08,'sine',.1,200);
    } else if (player.power==='bee') {
      player.activePower='bee'; player.powerTimer=13000; player.powerCooldown=18000; player.vy=Math.min(player.vy,-4); player.onGround=false;
      toast('BEE SUIT! You float. Fire a stinger dash.', 2100); buzz();
    } else if (player.power==='phoenix') {
      player.activePower='phoenix'; player.powerTimer=12000; player.powerCooldown=20000; player.invuln=Math.max(player.invuln,700); player.vy=-12; player.onGround=false;
      toast('PHOENIX CLOAK! Fire feathers of flame. It can save you once.', 2200); roarSound();
    } else if (player.power==='boxer') {
      player.activePower='boxer'; player.powerTimer=13000; player.powerCooldown=17000; player.vx+=player.facing*7;
      toast('BOXING GLOVES! Fire rapid punches.', 2100); beep(160,.06,'square',.12,30);
    }
    player.powerDuration = player.powerTimer;
    player.powerRechargeDuration = Math.max(1, player.powerCooldown - player.powerTimer);
    updateHud();
  }
  function swapWeapon(){
    if (!player || gameState!=='gameScreen') return;
    const list = unlockedWeapons();
    if (list.length<2) { toast('Find another weapon pickup first!'); return; }
    player.weaponIndex = (player.weaponIndex+1)%list.length;
    updateHud(); beep(420,.05,'triangle',.12,120);
    toast(currentWeapon().name);
  }

  function closeWeaponPicker(){
    weaponPickerOpen=false;
    if(ui.weaponPicker) ui.weaponPicker.hidden=true;
    lastTime=performance.now();
  }
  function openWeaponPicker(){
    if(!player || gameState!=='gameScreen') return;
    resetHoldInputs();
    const list=unlockedWeapons();
    ui.weaponPicker.querySelector('p').textContent = save.cheat
      ? 'Choose any weapon.'
      : 'Tap a toy to equip it. Find weapon pickups to add more.';
    ui.weaponPickerGrid.replaceChildren();
    list.forEach((weapon,index)=>{
      const button=document.createElement('button');
      button.type='button';
      button.className='weapon-choice'+(currentWeapon().id===weapon.id?' selected':'');
      button.setAttribute('aria-label',`${weapon.name}: ${WEAPON_ROLES[weapon.id]}`);
      const icon=document.createElement('span'); icon.className='weapon-choice-icon'; setWeaponArtIcon(icon,weapon);
      const words=document.createElement('span');
      const name=document.createElement('strong'); name.textContent=weapon.name;
      const role=document.createElement('small'); role.textContent=WEAPON_ROLES[weapon.id];
      words.append(name,role); button.append(icon,words);
      button.addEventListener('click',()=>{
        player.weaponIndex=index;updateHud();closeWeaponPicker();
        beep(420,.05,'triangle',.12,120);
      });
      ui.weaponPickerGrid.append(button);
    });
    ui.weaponPicker.hidden=false;
    weaponPickerOpen=true;
    ui.weaponPicker.querySelector('.selected')?.focus();
  }

  function ninjaSlash(){
    if (!player || player.activePower!=='ninja' || player.stun>0 || player.slashCooldown>0) return;
    const combo=player.ninjaComboTimer>0?(player.slashStyle+1)%3:0;
    player.slashCooldown=combo===2?320:220;
    player.slashTimer=240;
    player.slashStyle=combo;
    player.ninjaComboTimer=900;
    player.vx+=player.facing*(combo===2?8:5.4);
    player.invuln=Math.max(player.invuln,combo===2?240:160);
    const ox = player.x + player.w/2;
    const oy = player.y + 32;
    slashes.push({x:ox+player.facing*12,y:oy,facing:player.facing,life:700,max:700,style:combo});
    const inArc=(dx,dy)=>{
      const forward=player.facing*dx;
      return combo===0?forward>-8&&forward<160&&Math.abs(dy)<55:
        combo===1?forward>-4&&forward<145&&dy>-105&&dy<38:
        forward>-12&&forward<195&&Math.abs(dy)<82;
    };
    for (const e of enemies) {
      if (!e.alive) continue;
      const dx = e.x - ox;
      const dy = (e.y - 22) - oy;
      if (inArc(dx,dy)) {
        damageEnemy(e,{damage:combo===2?4:2,stun:combo===2?320:220});
        e.x+=player.facing*(combo===2?24:12);
        spawnBurst(e.x,e.y-18,combo===2?COLORS.yellow:COLORS.cyan,combo===2?17:10);
      }
    }
    if (boss && boss.alive) {
      const dx = boss.x - ox;
      const dy = boss.y - oy;
      if(inArc(dx,dy))harmBoss(combo===2?3:1.7,combo===2?240:140);
    }
    enemyShots.forEach(s=>{
      const dx = s.x - ox, dy = s.y - oy;
      if(inArc(dx,dy)){s.life=0;spawnBurst(s.x,s.y,COLORS.cyan,7);}
    });
    for(let i=0;i<3;i++)spawnBurst(ox+player.facing*(46+i*34),oy+(combo===1?18-i*35:combo===2?i%2?20:-20:0),i===2?COLORS.yellow:COLORS.cyan,4);
    shake=Math.max(shake,combo===2?5:2);
    beep(combo===2?500:720,.065,'sawtooth',.11,-340);
    if (navigator.vibrate) navigator.vibrate(combo===2?26:12);
  }

  function mechBlast(){
    if (!player || player.activePower!=='mech' || player.stun>0) return;
    const now = performance.now();
    if (now - player.mechShotAt < 340) return;
    player.mechShotAt = now;
    player.mechTimer = 180;
    const x = player.x + (player.facing>0 ? player.w + 8 : -18);
    const y = player.y + 20;
    projectiles.push({kind:'mech',x,y,vx:player.facing*15,vy:0,r:14,life:64,damage:3,pierce:3,hitSet:new Set()});
    spawnBurst(x,y,COLORS.cyan,7);
    beep(150,.07,'square',.12,-90);
    if (navigator.vibrate) navigator.vibrate(16);
  }

  function mechStomp(){
    const ox = player.x + player.w/2;
    const oy = player.y + player.h - 4;
    slashes.push({x:ox,y:oy,facing:1,life:240,max:240,style:'stomp'});
    for (const e of enemies) {
      if (!e.alive) continue;
      if (Math.hypot(e.x-ox,(e.y-16)-oy) < 118) {
        damageEnemy(e,{damage:2,stun:240});
        spawnBurst(e.x,e.y-12,COLORS.cyan,6);
      }
    }
    if (boss && boss.alive && Math.hypot(boss.x-ox,boss.y-oy) < 140) harmBoss(1.4, 160);
    beep(90,.1,'square',.13,-50);
  }

  function suitReady(cooldown){
    const now = performance.now();
    if (now - lastShotAt < cooldown) return false;
    lastShotAt = now;
    return true;
  }
  function burstFirework(p){
    for (let i=0;i<10;i++){
      const a = i/10*Math.PI*2;
      projectiles.push({kind:'star',x:p.x,y:p.y,vx:Math.cos(a)*7.2,vy:Math.sin(a)*7.2,r:8,life:42,damage:1,pierce:0});
    }
    spawnBurst(p.x,p.y,COLORS.yellow,16);
    explodeSound();
    shake = Math.max(shake, 5);
  }
  function splitMelon(p){
    for (let i=-1;i<=1;i++){
      projectiles.push({kind:'slice',x:p.x,y:p.y,vx:(Math.sign(p.vx)||1)*(7+i*1.4),vy:-4+i*2.2,r:9,life:46,damage:2,pierce:1,gravity:.28});
    }
    splashSound();
    spawnBurst(p.x,p.y,'#ff5b7a',12);
  }
  function spawnPaint(x,y){
    const colors=[COLORS.red,COLORS.orange,COLORS.yellow,COLORS.green,COLORS.blue,COLORS.purple,COLORS.pink];
    splatters.push({x,y,r:54,life:280,max:280,color:colors[Math.floor(Math.random()*colors.length)]});
    splashSound();
    spawnBurst(x,y,COLORS.pink,10);
  }
  function spawnSoup(x,y){
    splatters.push({kind:'soup',x,y,r:62,life:105,max:105,color:'#f4ad52'});
    splashSound();spawnBurst(x,y,COLORS.orange,12);
  }
  function wizardBlast(){
    if (!suitReady(420)) return;
    const x = player.x + player.w/2 + player.facing * 62;
    const y = player.y + 34;
    projectiles.push({kind:'magic',x,y,vx:player.facing*12,vy:-0.4,r:16,life:90,damage:3,pierce:4,homing:true,hitSet:new Set()});
    sparkleSound();
    spawnBurst(x,y,COLORS.purple,8);
  }
  function dragonBreath(){
    if (!suitReady(110)) return;
    player.mechTimer = 200;
    const x = player.x + player.w/2 + player.facing * 22;
    const y = player.y + 16;
    for (let i=-2;i<=2;i++){
      projectiles.push({kind:'flame',x,y,vx:player.facing*(8+Math.random()*3.5),vy:i*1.35+(Math.random()-.5)*1.2,r:13,life:26,damage:1,pierce:3,hitSet:new Set(),color:i%2?COLORS.orange:COLORS.yellow});
    }
    beep(160,.05,'sawtooth',.08,90);
  }
  function pirateBlast(){
    if (!suitReady(460)) return;
    const x = player.x + player.w/2 + player.facing * 26;
    const y = player.y + 48;
    for (let i=-1;i<=1;i++){
      projectiles.push({kind:'cannon',x,y:y+i*6,vx:player.facing*(10.7+Math.abs(i)*.7),vy:-3.8+i*.45,r:12,life:160,damage:3,pierce:0,gravity:.12,blast:78});
    }
    beep(110,.1,'square',.14,-40);
    shake = Math.max(shake, 4);
    player.vx -= player.facing * 1.6;
  }
  function donutToss(){
    if (!suitReady(280)) return;
    const x = player.x + (player.facing>0 ? player.w*.85 : -10);
    const y = player.y + 30;
    const variants=['ring','cruller','jelly','bar'];
    const icings=['#ff79a6','#b46bcb','#9addfc','#ffe48b','#9b5e3c'];
    const count=2+(Math.random()<.35?1:0);
    for(let i=0;i<count;i++){
      const variant=variants[Math.floor(Math.random()*variants.length)];
      projectiles.push({kind:'donut',variant,icing:icings[Math.floor(Math.random()*icings.length)],x,y:y-i*8,
        vx:player.facing*(7.4+Math.random()*3.7),vy:-3.4-Math.random()*3.8,r:12+Math.random()*4,
        life:120+Math.random()*35,damage:2,pierce:1,spin:Math.random()*Math.PI*2,spinSpeed:.12+Math.random()*.2,gravity:.17+Math.random()*.11});
    }
    whooshSound();
  }
  function superBeams(){
    if (!suitReady(240)) return;
    const x = player.x + player.w/2 + player.facing*20;
    const y = player.y + 14;
    projectiles.push({kind:'beam',x,y:y-5,vx:player.facing*20,vy:-.8,r:7,life:24,damage:2,pierce:4});
    projectiles.push({kind:'beam',x,y:y+5,vx:player.facing*20,vy:.8,r:7,life:24,damage:2,pierce:4});
    beep(920,.05,'sawtooth',.07,220);
  }
  function smashPound(fromLand){
    if (!fromLand && !suitReady(420)) return;
    if (!fromLand && !player.onGround) player.vy = Math.max(player.vy, 13);
    const ox = player.x + player.w/2, oy = player.y + player.h - 4;
    slashes.push({x:ox,y:oy,facing:1,life:260,max:260,style:'stomp'});
    for (const e of enemies) {
      if (!e.alive) continue;
      if (Math.hypot(e.x-ox,(e.y-16)-oy) < 150) damageEnemy(e,{damage:3,stun:320});
    }
    if (boss && boss.alive && Math.hypot(boss.x-ox,boss.y-oy) < 170) harmBoss(2, 200);
    shake = Math.max(shake, 8);
    beep(70,.12,'square',.16,-70);
  }
  function discoBurst(){
    if (!suitReady(360)) return;
    const x=player.x+player.w/2,y=player.y+28;
    slashes.push({x,y,facing:1,life:620,max:620,style:'disco'});
    for(const e of enemies)if(e.alive&&Math.hypot(e.x-x,e.y-18-y)<205)damageEnemy(e,{damage:3,stun:540});
    if(boss&&boss.alive&&Math.hypot(boss.x-x,boss.y-y)<235)harmBoss(2,280);
    enemyShots.forEach(s=>{if(Math.hypot(s.x-x,s.y-y)<205)s.life=0;});
    [COLORS.pink,COLORS.cyan,COLORS.yellow,COLORS.purple].forEach(color=>spawnBurst(x+(Math.random()-.5)*70,y+(Math.random()-.5)*50,color,8));
    shake=Math.max(shake,6);sparkleSound();beep(220,.14,'triangle',.1,530);
  }
  function flockToss(){
    if (!suitReady(460)) return;
    [-2.4,0,2.4].forEach((vy,i)=>projectiles.push({kind:'chicken',x:player.x+player.w/2+player.facing*12,y:player.y+28,vx:player.facing*(7+i*.4),vy,r:16,life:170,damage:1,pierce:1,spin:0,flock:true,hitSet:new Set()}));
    beep(380,.07,'square',.1,40);
  }
  function forwardShot(ox, oy){
    return {x:player.x+(player.facing>0?player.w*ox:-10), y:player.y+oy};
  }
  function knightThrust(){
    if (!suitReady(380)) return;
    player.slashTimer=190; player.slashStyle='lance';
    const ox=player.x+player.w/2, oy=player.y+36;
    slashes.push({x:ox, y:oy, facing:player.facing, life:190, max:190, style:'lance'});
    for (const e of enemies) {
      if (!e.alive) continue;
      const forward=player.facing*(e.x-ox), dy=Math.abs(e.y-18-oy);
      if (forward>8 && forward<156 && dy<42){damageEnemy(e,{damage:3,stun:260});e.x+=player.facing*18;}
    }
    if (boss && boss.alive) {
      const forward=player.facing*(boss.x-ox), dy=Math.abs(boss.y-oy);
      if (forward>0 && forward<185 && dy<82) harmBoss(2.1, 180);
    }
    player.vx+=player.facing*2.2;
    beep(180,.07,'square',.12,-40);
  }
  function chefToss(){
    if (!suitReady(420)) return;
    const s=forwardShot(.85, 28);
    projectiles.push({kind:'soup',x:s.x,y:s.y,vx:player.facing*9.2,vy:-5.3,r:15,life:135,damage:2,stun:220,pierce:0,gravity:.24,spin:0});
    whooshSound();
  }
  function snowToss(){
    if (!suitReady(260)) return;
    const s=forwardShot(.8, 30);
    for (let i=-1;i<=1;i++) projectiles.push({kind:'snow',x:s.x,y:s.y,vx:player.facing*(8+Math.abs(i)*.4),vy:-2.2+i*1.3,r:12,life:120,damage:1,freeze:1450,pierce:0,gravity:.16});
    beep(760,.05,'sine',.08,180);
  }
  function beeSting(){
    if (!suitReady(200)) return;
    const s=forwardShot(.9, 34);
    projectiles.push({kind:'sting',x:s.x,y:s.y,vx:player.facing*16,vy:0,r:7,life:26,damage:2,pierce:2,hitSet:new Set()});
    player.vx+=player.facing*5.5;
    buzz();
  }
  function phoenixFire(){
    if (!suitReady(280)) return;
    const s=forwardShot(.85, 26);
    projectiles.push({kind:'phoenix',x:s.x,y:s.y,vx:player.facing*12,vy:-.6,r:16,life:64,damage:3,pierce:4,hitSet:new Set(),blast:72});
    beep(240,.08,'sawtooth',.1,160);
  }
  function boxerPunch(){
    if (!suitReady(220)) return;
    player.slashTimer=150;
    const x=player.x+player.w/2,y=player.y+36;
    slashes.push({x,y,facing:player.facing,life:150,max:150,style:'punch'});
    for(const e of enemies){
      const forward=player.facing*(e.x-x);
      if(e.alive&&forward>4&&forward<135&&Math.abs(e.y-18-y)<53){damageEnemy(e,{damage:3,stun:300});e.x+=player.facing*28;}
    }
    if(boss&&boss.alive&&player.facing*(boss.x-x)>0&&player.facing*(boss.x-x)<165&&Math.abs(boss.y-y)<90)harmBoss(2.4,190);
    player.vx+=player.facing*1.5;
    beep(140,.04,'square',.1,-20);
  }
  function burstGlitter(p){
    splatters.push({kind:'glitter',x:p.x,y:p.y,r:115,life:180,max:180,color:COLORS.pink});
    spawnBurst(p.x,p.y,COLORS.pink,14);
    sparkleSound();
    shake=Math.max(shake,4);
  }
  function fireWeapon(){
    if (!player || player.stun>0) return;
    if (player.activePower==='ninja') { ninjaSlash(); return; }
    if (player.activePower==='mech') { mechBlast(); return; }
    if (player.activePower==='wizard') { wizardBlast(); return; }
    if (player.activePower==='dragon') { dragonBreath(); return; }
    if (player.activePower==='pirate') { pirateBlast(); return; }
    if (player.activePower==='donut') { donutToss(); return; }
    if (player.activePower==='super') { superBeams(); return; }
    if (player.activePower==='smash') { smashPound(); return; }
    if (player.activePower==='disco') { discoBurst(); return; }
    if (player.activePower==='flock') { flockToss(); return; }
    if (player.activePower==='knight') { knightThrust(); return; }
    if (player.activePower==='chef') { chefToss(); return; }
    if (player.activePower==='snow') { snowToss(); return; }
    if (player.activePower==='bee') { beeSting(); return; }
    if (player.activePower==='phoenix') { phoenixFire(); return; }
    if (player.activePower==='boxer') { boxerPunch(); return; }
    const weapon = currentWeapon();
    const now = performance.now();
    if (now-lastShotAt < weapon.cooldown) return;
    lastShotAt = now;
    const x = player.x + (player.facing>0 ? player.w*.8 : -8);
    const y = player.y + 32;
    if (weapon.id==='rainbow') {
      projectiles.push({kind:'rainbow',x,y,vx:player.facing*13,vy:0,r:8,life:90,damage:1,pierce:0});
      beep(520,.05,'square',.12,180);
    } else if (weapon.id==='crayon') {
      projectiles.push({kind:'crayon',x,y,vx:player.facing*10,vy:-1,r:11,life:120,damage:2,pierce:2,originX:player.x,returning:false});
      beep(330,.08,'square',.14,80);
    } else if (weapon.id==='bubble') {
      projectiles.push({kind:'bubble',x,y,vx:player.facing*6.5,vy:-1.7,r:17,life:180,damage:1,pierce:0,stun:150});
      beep(760,.07,'sine',.11,-160);
    } else if (weapon.id==='star') {
      [-.18,0,.18].forEach(a=>projectiles.push({kind:'star',x,y,vx:player.facing*11,vy:a*11,r:10,life:80,damage:2,pierce:0}));
      beep(900,.09,'triangle',.16,-250);
    } else if (weapon.id==='confetti') {
      const colors=[COLORS.red,COLORS.orange,COLORS.yellow,COLORS.green,COLORS.blue,COLORS.purple,COLORS.pink];
      for(let i=0;i<9;i++){const a=(-.34+i*.085)+(Math.random()-.5)*.045;projectiles.push({kind:'confetti',x,y,vx:player.facing*(10.5+Math.random()*3),vy:a*12,r:5,life:48,damage:1,pierce:0,color:colors[i%colors.length],spin:Math.random()*6});}
      beep(760,.055,'square',.10,320);setTimeout(()=>beep(980,.05,'triangle',.08,-220),35);
    } else if (weapon.id==='banana') {
      projectiles.push({kind:'banana',x,y,vx:player.facing*9,vy:-7.2,r:15,life:150,damage:3,pierce:0,gravity:.34,blast:95,spin:0});
      beep(180,.11,'sawtooth',.15,260);
    } else if (weapon.id==='rocket') {
      projectiles.push({kind:'rocket',x,y,vx:player.facing*7,vy:-.5,r:14,life:165,damage:4,pierce:0,homing:true,blast:70,spin:0});
      beep(140,.12,'sawtooth',.13,360);
    } else if (weapon.id==='vortex') {
      projectiles.push({kind:'vortex',x,y,vx:player.facing*4.1,vy:0,r:22,life:115,damage:2,pierce:99,hitSet:new Set(),spin:0});
      beep(280,.18,'sine',.13,-120);setTimeout(()=>beep(190,.18,'triangle',.08,80),80);
    } else if (weapon.id==='chicken') {
      projectiles.push({kind:'chicken',x,y,vx:player.facing*8.5,vy:-6.5,r:17,life:190,damage:2,pierce:5,gravity:.30,bounces:4,hitSet:new Set(),spin:0});
      beep(520,.05,'square',.10,-160);setTimeout(()=>beep(360,.07,'square',.10,80),55);
    } else if (weapon.id==='lightning') {
      projectiles.push({kind:'lightning',x,y,vx:player.facing*22,vy:0,r:12,life:52,damage:3,pierce:6,hitSet:new Set(),phase:Math.random()*6});
      beep(1200,.055,'square',.13,-620);
    } else if (weapon.id==='ducks') {
      for(let i=-2;i<=2;i++) projectiles.push({kind:'duck',x,y:y+i*5,vx:player.facing*(7.4+Math.abs(i)*.3),vy:i*1.15,r:13,life:210,damage:2,pierce:1,homing:true,phase:i*.9,hitSet:new Set()});
      quackSound(); beep(610,.055,'square',.10,-180);
    } else if (weapon.id==='unicorn') {
      projectiles.push({kind:'unicorn',x,y,vx:player.facing*30,vy:0,r:28,life:46,damage:5,pierce:99,hitSet:new Set(),phase:0});
      beep(1040,.10,'triangle',.16,420);setTimeout(()=>beep(1480,.12,'sine',.10,-180),70);
    } else if (weapon.id==='meteor') {
      projectiles.push({kind:'meteor',x,y,vx:player.facing*7.3,vy:-12.5,r:25,life:210,damage:6,pierce:0,gravity:.42,blast:155,spin:0});
      beep(125,.15,'sawtooth',.15,440);
    } else if (weapon.id==='tornado') {
      projectiles.push({kind:'tornado',x,y,vx:player.facing*4.4,vy:-.5,r:34,life:170,damage:2,pierce:99,hitSet:new Set(),spin:0,phase:Math.random()*6});
      beep(240,.16,'sine',.12,-90);setTimeout(()=>beep(180,.14,'triangle',.08,130),80);
    } else if (weapon.id==='disco') {
      projectiles.push({kind:'disco',x,y,vx:player.facing*5.4,vy:-2.2,r:24,life:200,damage:3,pierce:99,hitSet:new Set(),spin:0,pulse:0});
      beep(740,.07,'square',.10,180);setTimeout(()=>beep(980,.06,'triangle',.08,-100),60);
    } else if (weapon.id==='firework') {
      projectiles.push({kind:'firework',x,y,vx:player.facing*2.2,vy:-12.4,r:10,life:130,damage:1,gravity:.16,rose:false});
      beep(520,.08,'square',.12,380);
    } else if (weapon.id==='gumball') {
      for (let i=-2;i<=2;i++) projectiles.push({kind:'gumball',x,y,vx:player.facing*(8+Math.random()*2),vy:-5+i*1.3,r:7,life:130,damage:1,pierce:0,gravity:.38,bounces:5,color:[COLORS.red,COLORS.pink,COLORS.blue,COLORS.green,COLORS.purple][i+2]});
      beep(640,.04,'square',.09,180);
    } else if (weapon.id==='melon') {
      projectiles.push({kind:'melon',x,y,vx:player.facing*9.2,vy:-3.2,r:18,life:70,damage:2,pierce:0,gravity:.16,split:false});
      beep(200,.08,'square',.12,60);
    } else if (weapon.id==='piano') {
      [0,4,7,12].forEach((n,i)=>projectiles.push({kind:'note',x,y:y+(i-1.5)*8,vx:player.facing*(8+i*.35),vy:(i-1.5)*.7,r:11,life:120,damage:2,stun:180,pierce:1,homing:true,note:n,phase:i,hitSet:new Set()}));
      [523,659,784,1046].forEach((f,i)=>setTimeout(()=>beep(f,.06,'triangle',.08,20), i*28));
    } else if (weapon.id==='yoyo') {
      projectiles.push({kind:'yoyo',x,y,vx:player.facing*14,vy:0,r:12,life:78,damage:2,pierce:6,hitSet:new Set(),returning:false,spin:0});
      beep(440,.06,'square',.1,140);
    } else if (weapon.id==='paint') {
      projectiles.push({kind:'paint',x,y,vx:player.facing*8,vy:-6.4,r:14,life:140,damage:1,gravity:.32,color:COLORS.pink});
      splashSound();
    } else if (weapon.id==='sneaker') {
      projectiles.push({kind:'sneaker',x,y,vx:player.facing*9.4,vy:-6.8,r:14,life:160,damage:2,stun:180,pierce:1,gravity:.32,bounces:4,spin:0,hitSet:new Set()});
      beep(220,.06,'square',.1,40);
    } else if (weapon.id==='plane') {
      projectiles.push({kind:'plane',x,y,vx:player.facing*11,vy:-1.2,r:12,life:130,damage:2,pierce:3,hitSet:new Set(),phase:Math.random()*6});
      whooshSound();
    } else if (weapon.id==='pop') {
      projectiles.push({kind:'pop',x,y,vx:player.facing*8.6,vy:-3.4,r:13,life:120,damage:2,freeze:900,pierce:0,gravity:.2,spin:0});
      beep(640,.07,'sine',.1,-80);
    } else if (weapon.id==='horseshoe') {
      projectiles.push({kind:'horseshoe',x,y,vx:player.facing*7.2,vy:-2,r:16,life:150,damage:3,pierce:2,homing:true,spin:0,hitSet:new Set()});
      beep(180,.1,'triangle',.12,60);
    } else if (weapon.id==='pizza') {
      projectiles.push({kind:'pizza',x,y:y+8,vx:player.facing*8,vy:2,r:18,life:170,damage:2,pierce:8,gravity:.4,spin:0,hitSet:new Set()});
      beep(300,.06,'square',.1,20);
    } else if (weapon.id==='glitter') {
      projectiles.push({kind:'glitter',x,y,vx:player.facing*3.2,vy:-11.6,r:12,life:140,damage:1,gravity:.18,rose:false});
      sparkleSound();
    } else if (weapon.id==='feather') {
      for (let i=-2;i<=2;i++) projectiles.push({kind:'feather',x,y:y+i*4,vx:player.facing*(9+Math.abs(i)*.2),vy:i*1.35,r:8,life:90,damage:1,pierce:2,phase:i,hitSet:new Set()});
      whooshSound();
    } else if (weapon.id==='lollipop') {
      projectiles.push({kind:'lollipop',x,y,vx:player.facing*8,vy:-5.5,r:16,life:150,damage:3,pierce:2,gravity:.2,spin:0,returning:false,hitSet:new Set()});
      beep(520,.08,'triangle',.1,90);
    }
    if (navigator.vibrate) navigator.vibrate(8);
  }
  function powerHudState(hero){
    if (!hero || hero.power==='none') return {phase:'empty',seconds:0,progress:0,text:'POWER'};
    if (hero.activePower!=='none' && hero.powerTimer>0) {
      const seconds=Math.ceil(hero.powerTimer/1000);
      return {phase:seconds<=3?'low':'active',seconds,progress:Math.max(0,Math.min(1,hero.powerTimer/Math.max(1,hero.powerDuration))),text:`${seconds}s`};
    }
    if (hero.powerCooldown>0) {
      const seconds=Math.ceil(hero.powerCooldown/1000);
      const progress=1-hero.powerCooldown/Math.max(1,hero.powerRechargeDuration);
      return {phase:'cooling',seconds,progress:Math.max(0,Math.min(1,progress)),text:`${seconds}s`};
    }
    return {phase:'ready',seconds:0,progress:1,text:'READY'};
  }
  function updateHud(){
    if (!player || !level) return;
    const collected = pickups.filter(p=>p.type==='crayon'&&p.collected).length;
    const total = pickups.filter(p=>p.type==='crayon').length;
    const needed=level.requiredCrayons||total;
    const lit=switches.filter(s=>s.on).length;
    ui.crayon.textContent = `🖍 ${Math.min(collected,needed)}/${needed}${switches.length?` ✦ ${lit}/${switches.length}`:''}`;
    ui.heart.textContent = '♥'.repeat(Math.max(0,player.health)) + '♡'.repeat(Math.max(0,player.maxHealth-player.health));
    ui.fuel.style.width = `${Math.max(0,Math.min(100,player.fuel))}%`;
    const mob = currentMobility(); if (ui.fuelLabel) ui.fuelLabel.textContent = mob.short; if (ui.mobilityBtnLabel) ui.mobilityBtnLabel.textContent = mob.short; if (ui.mobilityBtnIcon) ui.mobilityBtnIcon.textContent = mob.icon; if (ui.mobilityBtn) ui.mobilityBtn.setAttribute('aria-label', mob.name);
    const powerState=powerHudState(player);
    ui.powerBtn.dataset.phase=powerState.phase;
    ui.powerBtn.style.setProperty('--power-progress', `${Math.round(powerState.progress*100)}%`);
    ui.powerStatus.textContent=powerState.text;
    const powerName=currentPower().name;
    ui.powerBtn.setAttribute('aria-label', powerState.phase==='empty' ? 'Equip a power on the title screen' : powerState.phase==='ready' ? `${powerName} ready` : powerState.phase==='cooling' ? `${powerName} recharging: ${powerState.seconds} seconds left` : `${powerName} active: ${powerState.seconds} seconds left`);
    const w = currentWeapon();
    const suit = player.activePower;
    const suitLabel = {ninja:'Slicing Ninja', mech:'Mech Cannon', wizard:'Wizard Bolt', dragon:'Dragon Breath', pirate:'Pirate Cannon', donut:'Donut Fling', super:'Eye Beams', smash:'Ground Pound', disco:'Disco Blast', flock:'Chicken Flock', knight:'Lance Thrust', chef:'Soup Splash', snow:'Snowball', bee:'Stinger', phoenix:'Phoenix Fire', boxer:'Big Punch'}[suit];
    const suitFire = {ninja:'SLICE', mech:'BLAST', wizard:'ZAP', dragon:'BREATH', pirate:'BOOM', donut:'TOSS', super:'BEAM', smash:'POUND', disco:'DISCO', flock:'FLOCK', knight:'LANCE', chef:'SOUP', snow:'SNOW', bee:'STING', phoenix:'FLAME', boxer:'PUNCH'}[suit];
    setWeaponArtIcon(ui.weaponIcon, w);
    ui.weaponName.textContent = suitLabel ? `${w.name} • ${suitLabel}` : `${w.name}${suit!=='none' ? ' • '+currentPower().short : ''}`;
    if (ui.fireBtnLabel) ui.fireBtnLabel.textContent = suitFire || 'FIRE';
    if (ui.fireBtn) ui.fireBtn.setAttribute('aria-label', suitLabel || 'Fire weapon');
  }

  function solidRects(){
    const a = level.platforms.map(p=>({x:p[0],y:p[1],w:p[2],h:p[3],moving:false}));
    movingPlatforms.forEach(p=>a.push({x:p.x,y:p.y,w:p.w,h:p.h,moving:true,ref:p}));
    return a;
  }

  function rectsOverlap(a,b){ return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y; }
  function circleRect(cx,cy,r,rect){ const x=Math.max(rect.x,Math.min(cx,rect.x+rect.w)); const y=Math.max(rect.y,Math.min(cy,rect.y+rect.h)); const dx=cx-x,dy=cy-y; return dx*dx+dy*dy<r*r; }
  function playerThreatBox(){
    const bulky=player.activePower==='mech'?8:player.activePower==='smash'?12:0;
    return {x:player.x+7-bulky,y:player.y+8-bulky*2,w:player.w-14+bulky*2,h:player.h-8+bulky*3};
  }

  function resolvePlayer(dt){
    if (player.stun>0) player.stun-=dt;
    if (player.invuln>0) player.invuln-=dt;
    if (player.shield>0) player.shield-=dt;
    if (player.boostTimer>0) player.boostTimer-=dt;
    if (player.powerCooldown>0) player.powerCooldown-=dt;
    if (player.powerTimer>0) {
      player.powerTimer-=dt;
      if (player.powerTimer<=0) {
        player.activePower='none';
        const baseMax = save.cheat ? 5 : 3;
        const bulky = currentPower().id==='mech' || currentPower().id==='smash' || currentPower().id==='knight';
        player.maxHealth = Math.max(baseMax, player.maxHealth>baseMax && bulky ? baseMax : player.maxHealth);
        player.health = Math.min(player.health, player.maxHealth);
      }
    }
    if (player.invisibleTimer>0) player.invisibleTimer-=dt;
    if (player.slashTimer>0) player.slashTimer-=dt;
    if (player.slashCooldown>0) player.slashCooldown-=dt;
    if (player.ninjaComboTimer>0) player.ninjaComboTimer-=dt;
    if (player.mechTimer>0) player.mechTimer-=dt;
    if (player.dashTimer>0) player.dashTimer-=dt;
    if (player.bunnyHopTimer>0) player.bunnyHopTimer-=dt;
    if (player.springShoeTimer>0) player.springShoeTimer-=dt;

    const cloaked = player.mobility==='shoes' && player.invisibleTimer>0;
    const skating = player.mobility==='skates' && input.jet && player.fuel>0 && player.stun<=0;
    const flying = player.mobility==='flight' && input.jet && player.fuel>0 && player.stun<=0;
    const buzzing = player.mobility==='dragonfly' && input.jet && player.fuel>0 && player.stun<=0;
    const dashing = player.mobility==='dash' && player.dashTimer>0;
    const activeZones=(level.zones||[]).filter(z=>player.x+player.w/2>z[1]&&player.x+player.w/2<z[1]+z[3]&&player.y+player.h/2>z[2]&&player.y+player.h/2<z[2]+z[4]);
    const sticky=activeZones.some(z=>z[0]==='sticky');
    const slippery=activeZones.some(z=>z[0]==='slick');
    const speed = (player.boostTimer>0 ? 0.62 : 0.46) + (player.mobility==='shoes' ? (cloaked ? 0.16 : 0.05) : 0) + (player.mobility==='dash' ? 0.08 : 0) + (player.activePower==='ninja' ? 0.11 : 0) + (player.activePower==='boxer' ? 0.08 : 0) - (player.activePower==='mech' ? 0.08 : 0) - (player.activePower==='smash' ? 0.1 : 0) - (player.activePower==='knight' ? 0.05 : 0);
    const max = (player.boostTimer>0 ? 10.5 : 7.3) + (player.mobility==='shoes' ? (cloaked ? 2.4 : 0.8) : 0) + (player.activePower==='ninja' ? 2.6 : 0) + (player.activePower==='boxer' ? 1.4 : 0) - (player.activePower==='mech' ? 1.5 : 0) - (player.activePower==='smash' ? 1.7 : 0) - (player.activePower==='knight' ? 1.1 : 0) - (player.mobility==='moonboots' ? 0.8 : 0) + (skating ? 4.6 : 0) + (flying ? 5.4 : 0) + (buzzing ? 3.8 : 0) + (dashing ? 9.2 : 0);
    if (player.stun<=0) {
      const dir = input.left && !input.right ? -1 : input.right && !input.left ? 1 : 0;
      if (dir) {
        player.vx = reverseVelocity(player.vx, dir, sticky?max*.55:max);
        player.vx += dir * speed * (sticky?.42:1) * dt/16.67;
        player.facing = dir;
      }
    }
    if (!input.left && !input.right) player.vx *= Math.pow(skating ? .93 : slippery ? .975 : sticky ? .62 : .82,dt/16.67);
    player.vx = Math.max(-(sticky?max*.55:max),Math.min(sticky?max*.55:max,player.vx));
    if (Math.abs(player.vx)>.25) player.runPhase += Math.abs(player.vx)*.11*dt/16.67;

    const inAnti = (level.zones||[]).some(z=>z[0]==='antigrav' && player.x>z[1]&&player.x<z[1]+z[3]&&player.y>z[2]&&player.y<z[2]+z[4]);
    let gravity = inAnti ? level.gravity*.22 : level.gravity;
    if (player.mobility==='moonboots') gravity *= 0.62;
    if (player.activePower==='bee' && !player.onGround) gravity *= 0.48;
    const mobility = player.mobility;
    const bouncePressed = (input.jet && !player.bounceHeld) || input.jetQueued;
    input.jetQueued = false;
    player.bounceHeld = input.jet;
    if (mobility==='trampoline') {
      if (bouncePressed && player.onGround && player.fuel>=34 && player.stun<=0 && player.trampolineTimer<=0) {
        player.trampolineTimer = 420;
        player.trampolineLaunched = false;
        player.vx *= 0.55;
        trampolineSound();
      }
      if (player.trampolineTimer>0) {
        player.trampolineTimer = Math.max(0, player.trampolineTimer-dt);
        const prog = 1 - player.trampolineTimer/420;
        if (!player.trampolineLaunched && prog >= 0.34) {
          player.trampolineLaunched = true;
          player.vy = inAnti ? -14.2 : -19.8;
          player.onGround = false;
          player.coyote = 0;
          player.jumpBuffer = 0;
          player.fuel = Math.max(0, player.fuel - 34);
          jumpSound();
          for (let i=0;i<10;i++) spawnParticle(player.x+player.w*.5+(Math.random()-.5)*26, player.y+player.h-2, 'burst', [COLORS.red,COLORS.orange,COLORS.yellow,COLORS.green,COLORS.blue][i%5]);
        }
      }
    } else if (mobility==='jetpack') {
      const jetting = input.jet && player.fuel>0 && player.stun<=0;
      if (jetting) {
        player.vy -= 1.0*dt/16.67;
        player.vy = Math.max(-10.5,player.vy);
        player.fuel = Math.max(0, player.fuel - .64*dt/16.67);
        if (Math.random()<.12) beep(120,.035,'sawtooth',.055,-20);
        if (Math.random()<.55) spawnParticle(player.x+player.w*.5-Math.random()*18+9, player.y+player.h-6, 'flame');
      }
    } else if (mobility==='shoes') {
      if (!input.jet) player.cloakLatch = false;
      if (input.jet && player.fuel<=0) player.cloakLatch = true;
      const wantCloak = input.jet && !player.cloakLatch && player.stun<=0 && player.fuel>0;
      if (wantCloak) {
        const appearing = player.invisibleTimer<=0;
        player.invisibleTimer = Math.max(player.invisibleTimer, 280);
        player.fuel = Math.max(0, player.fuel - .28*dt/16.67);
        if (appearing) {
          beep(940,.08,'sine',.11,360);
          toast('Vanished! Enemies can\'t see you.', 900);
          spawnBurst(player.x+player.w/2, player.y+36, COLORS.cyan, 14);
        } else if (Math.random()<.4) {
          spawnParticle(player.x+player.w/2+(Math.random()-.5)*24, player.y+player.h-4, 'burst', Math.random()<.5?COLORS.cyan:'#fff');
        }
      }
    } else if (mobility==='balloon') {
      const lifting = input.jet && player.fuel>0 && player.stun<=0;
      if (lifting) {
        player.vy -= .78*dt/16.67;
        player.vy = Math.max(inAnti ? -7.2 : -4.8, player.vy);
        player.fuel = Math.max(0, player.fuel - .4*dt/16.67);
        if (Math.random()<.35) spawnParticle(player.x+player.w/2-player.facing*6, player.y-104, 'burst', '#fff');
      }
    } else if (mobility==='wings') {
      const gliding = input.jet && player.stun<=0 && !player.onGround && player.fuel>0;
      player.wingFlap = gliding ? Math.min(1, player.wingFlap+.2) : Math.max(0, player.wingFlap-.15);
      if (gliding) {
        player.fuel = Math.max(0, player.fuel - .34*dt/16.67);
        if (player.vy>0) player.vy *= Math.pow(.82, dt/16.67);
        player.vy -= .22*dt/16.67;
        player.vy = Math.max(-3.4, player.vy);
        player.vx += player.facing * .62 * dt/16.67;
        if (Math.random()<.25) spawnParticle(player.x+(player.facing>0?4:player.w-4), player.y+28, 'burst', '#fff');
      }
    } else if (mobility==='pogo') {
      if (bouncePressed && player.fuel>=14 && player.stun<=0 && player.vy>=-2) {
        player.vy = player.onGround ? -15.5 : -13.2;
        player.onGround=false; player.coyote=0; player.jumpBuffer=0;
        player.fuel = Math.max(0, player.fuel-14);
        springSound();
        spawnBurst(player.x+player.w/2, player.y+player.h-4, COLORS.red, 6);
      }
    } else if (mobility==='skates') {
      if (skating) {
        player.vx += player.facing * 1.35 * dt/16.67;
        player.fuel = Math.max(0, player.fuel - .4*dt/16.67);
        if (player.onGround) player.vy = Math.min(player.vy, 0);
        if (Math.random()<.5) spawnParticle(player.x+(player.facing>0?2:player.w-2), player.y+player.h-4, 'burst', Math.random()<.5?COLORS.orange:COLORS.yellow);
      }
    } else if (mobility==='copter') {
      if (input.jet && player.fuel>0 && player.stun<=0) {
        player.vy -= .85*dt/16.67;
        player.vy = Math.max(-5.2, player.vy);
        player.vx += player.facing * .2 * dt/16.67;
        player.fuel = Math.max(0, player.fuel - .42*dt/16.67);
      }
    } else if (mobility==='web') {
      if (bouncePressed && player.fuel>=16 && player.stun<=0 && player.grappleT<=0) {
        player.grappleX = player.x + player.w/2 + player.facing*180;
        player.grappleY = player.y - 160;
        player.grappleT = 340;
        player.fuel = Math.max(0, player.fuel-16);
        whooshSound();
      }
      if (player.grappleT>0) {
        player.grappleT -= dt;
        const ox = player.x+player.w/2, oy = player.y+16;
        const a = Math.atan2(player.grappleY-oy, player.grappleX-ox);
        player.vx += Math.cos(a)*1.4*dt/16.67;
        player.vy += Math.sin(a)*1.4*dt/16.67;
        player.vy = Math.max(-13, player.vy);
      }
    } else if (mobility==='flight') {
      if (flying) {
        player.vx += player.facing * .95 * dt/16.67;
        player.fuel = Math.max(0, player.fuel - .38*dt/16.67);
        if (Math.random()<.35) spawnParticle(player.x+(player.facing>0?6:player.w-6), player.y+30, 'burst', '#fff');
      }
    } else if (mobility==='springs') {
      if (bouncePressed && player.onGround && player.fuel>=18 && player.stun<=0 && player.springShoeTimer<=0) {
        player.springShoeTimer = 280;
        player.springShoeLaunched = false;
        springSound();
      }
      if (player.springShoeTimer>0 && !player.springShoeLaunched) {
        const prog = 1 - player.springShoeTimer/280;
        if (prog >= 0.4) {
          player.springShoeLaunched = true;
          player.vy = inAnti ? -16.5 : -22.6;
          player.onGround = false;
          player.coyote = 0;
          player.jumpBuffer = 0;
          player.fuel = Math.max(0, player.fuel-18);
          jumpSound();
          spawnBurst(player.x+player.w/2, player.y+player.h-4, COLORS.yellow, 10);
        }
      }
    } else if (mobility==='moonboots') {
      if (bouncePressed && player.fuel>=10 && player.stun<=0) {
        player.vy = Math.min(player.vy, inAnti ? -8.4 : -10.6);
        player.onGround = false;
        player.fuel = Math.max(0, player.fuel-10);
        jumpSound();
        spawnBurst(player.x+player.w/2, player.y+player.h-2, '#d7ffe8', 6);
      }
    } else if (mobility==='hover') {
      if (input.jet && player.fuel>0 && player.stun<=0) {
        const target = player.onGround ? -7.2 : -1.2;
        player.vy += (target - player.vy) * 0.22 * dt/16.67;
        player.onGround = false;
        player.fuel = Math.max(0, player.fuel - .34*dt/16.67);
        if (Math.random()<.45) spawnParticle(player.x+player.w/2+(Math.random()-.5)*20, player.y+player.h+2, 'burst', COLORS.cyan);
      }
    } else if (mobility==='dash') {
      if (bouncePressed && player.fuel>=16 && player.stun<=0 && player.dashTimer<=0) {
        player.dashTimer = 280;
        player.vx = player.facing * 16.8;
        player.fuel = Math.max(0, player.fuel-16);
        whooshSound();
      }
      if (dashing) {
        player.vx = player.facing * Math.max(Math.abs(player.vx), 14.5);
      }
    } else if (mobility==='bunny') {
      if (bouncePressed && player.fuel>=14 && player.stun<=0 && (player.onGround || player.airJumps>0)) {
        const inAir=!player.onGround;
        if(inAir)player.airJumps--;else player.airJumps=2;
        player.vy=inAnti?-11.5:inAir?-13.5:-15.4;
        player.onGround=false;player.coyote=0;player.jumpBuffer=0;
        player.bunnyHopTimer=360;
        player.fuel=Math.max(0,player.fuel-14);
        jumpSound();spawnBurst(player.x+player.w/2,player.y+player.h-2,COLORS.pink,16);
        toast(inAir?`Bunny air hop! ${player.airJumps} left.`:'Bunny leap! Tap again in the air.',1000);
      }
    } else if (mobility==='butterfly') {
      const flutter = input.jet && player.fuel>0 && player.stun<=0 && !player.onGround;
      player.wingFlap = flutter ? Math.min(1, player.wingFlap+.35) : Math.max(0, player.wingFlap-.2);
      if (flutter) {
        player.vy -= 1.15*dt/16.67;
        player.vy = Math.max(-6.4, player.vy);
        player.vx += player.facing * .28 * dt/16.67;
        player.fuel = Math.max(0, player.fuel-.46*dt/16.67);
        if (Math.random()<.4) spawnParticle(player.x+(player.facing>0?2:player.w-2), player.y+24, 'burst', Math.random()<.5?COLORS.pink:COLORS.yellow);
      }
    } else if (mobility==='angel') {
      const rising = input.jet && player.fuel>0 && player.stun<=0;
      player.wingFlap = rising ? 1 : Math.max(0, player.wingFlap-.08);
      if (rising) {
        player.vy -= .45*dt/16.67;
        player.vy = Math.max(-4.2, player.vy);
        player.fuel = Math.max(0, player.fuel-.2*dt/16.67);
        if (Math.random()<.25) spawnParticle(player.x+player.w/2, player.y+20, 'burst', '#fff');
      }
    } else if (mobility==='batwings') {
      const diving = input.jet && !player.onGround && player.fuel>0 && player.stun<=0;
      player.wingFlap = diving ? 0.12 : (player.onGround ? 0.55 : 0.4);
      if (diving) {
        player.wasDiving = true;
        player.vy = Math.min(11.5, player.vy + .9*dt/16.67);
        player.vx += player.facing * 1.1 * dt/16.67;
        player.fuel = Math.max(0, player.fuel-.18*dt/16.67);
      } else {
        if (player.wasDiving) {
          player.wasDiving = false;
          player.vy = Math.min(player.vy, -9.2);
          whooshSound();
        }
        if (!player.onGround && player.vy>2.4) player.vy *= Math.pow(.94, dt/16.67);
      }
    } else if (mobility==='fairy') {
      const hovering = input.jet && player.fuel>0 && player.stun<=0;
      player.wingFlap = hovering ? 1 : 0.25;
      if (hovering) {
        player.vy += (-1.5 - player.vy) * 0.22 * dt/16.67;
        player.vx *= Math.pow(.92, dt/16.67);
        player.onGround = false;
        player.fuel = Math.max(0, player.fuel-.28*dt/16.67);
        if (Math.random()<.55) spawnParticle(player.x+player.w/2+(Math.random()-.5)*30, player.y+10+Math.random()*40, 'burst', Math.random()<.5?'#fff':COLORS.pink);
      }
    } else if (mobility==='dragonfly') {
      player.wingFlap = buzzing ? 1 : 0.2;
      if (buzzing) {
        player.vx += player.facing * 1.2 * dt/16.67;
        player.vy += (-2.1 - player.vy) * 0.14 * dt/16.67;
        player.fuel = Math.max(0, player.fuel-.44*dt/16.67);
        if (Math.random()<.3) spawnParticle(player.x+(player.facing>0?0:player.w), player.y+18, 'burst', COLORS.cyan);
      }
    }
    for(const zone of activeZones){
      if(zone[0]==='current')player.vx+=(zone[5]||1)*.42*dt/16.67;
      if(zone[0]==='gust'){player.vx+=(zone[5]||1)*.42*dt/16.67;player.vy-=.64*dt/16.67;}
      if(zone[0]==='pollen'){player.vy-=.24*dt/16.67;player.fuel=Math.min(100,player.fuel+.22*dt/16.67);}
    }
    player.vy += gravity*dt/16.67;
    if (mobility==='fairy' && input.jet && player.fuel>0 && player.stun<=0) player.vy -= gravity*dt/16.67;
    if (mobility==='hover' && input.jet && player.fuel>0 && player.stun<=0) player.vy -= gravity*.9*dt/16.67;
    if (mobility==='angel' && input.jet && player.fuel>0 && player.stun<=0) player.vy -= gravity*.82*dt/16.67;
    if (mobility==='dragonfly' && buzzing) player.vy -= gravity*.85*dt/16.67;
    if (mobility==='butterfly' && input.jet && !player.onGround && player.fuel>0 && player.stun<=0) player.vy -= gravity*.5*dt/16.67;
    if (player.activePower==='bee' && !player.onGround && player.vy>1.5) player.vy += (1.5-player.vy)*.22*dt/16.67;
    if (player.activePower==='phoenix' && Math.random()<.5) spawnParticle(player.x+player.w*(.3+Math.random()*.4), player.y+player.h-8, 'flame', Math.random()<.5?COLORS.orange:COLORS.yellow);
    if (mobility==='soap') {
      const bubbling = input.jet && player.fuel>0 && player.stun<=0;
      if (bubbling) {
        player.vy -= (gravity + .7) * dt/16.67;
        player.vy = Math.max(-4.6, player.vy);
        player.fuel = Math.max(0, player.fuel - .26*dt/16.67);
      } else if (!player.onGround && player.vy>2.2) {
        player.vy += (2.2 - player.vy) * .12 * dt/16.67;
      }
    } else if (flying) {
      player.vy -= (gravity + .85) * dt/16.67;
      player.vy = Math.max(-9.4, player.vy);
    }
    player.vy = Math.min(player.vy, mobility==='soap' ? 4.2 : 14);
    let inUpdraft = false;
    for (const z of level.zones||[]) {
      if (z[0]==='updraft' && player.x>z[1] && player.x<z[1]+z[3] && player.y>z[2] && player.y<z[2]+z[4]) inUpdraft = true;
    }
    if (inUpdraft) {
      player.vy -= 1.28*dt/16.67;
      player.vy = Math.max(-9.2, player.vy);
      if (Math.random()<.5) spawnParticle(player.x+Math.random()*player.w, player.y+player.h-4, 'burst', 'rgba(255,255,255,.85)');
    }

    if (player.jumpBuffer>0) player.jumpBuffer-=dt;
    if (input.jumpQueued){ player.jumpBuffer=120; input.jumpQueued=false; }
    if (player.onGround) player.coyote=105; else player.coyote=Math.max(0,player.coyote-dt);
    if (player.jumpBuffer>0 && player.coyote>0 && player.stun<=0) {
      player.vy = inAnti ? -9.2 : (player.activePower==='super' ? -16.6 : -12.3);
      player.onGround=false; player.coyote=0; player.jumpBuffer=0; jumpSound();
    } else if (player.jumpBuffer>0 && player.mobility==='shoes' && player.extraJump>0 && player.stun<=0) {
      player.vy = inAnti ? -8.8 : -11.8;
      player.onGround=false; player.extraJump=0; player.jumpBuffer=0; player.invisibleTimer=Math.max(player.invisibleTimer,1100); player.fuel=Math.max(0, player.fuel-18); jumpSound();
      beep(980,.07,'sine',.1,280);
      spawnBurst(player.x+player.w/2, player.y+40, COLORS.cyan, 12);
      toast('Air vanish! Hold Shoes to stay hidden.', 1000);
    } else if (player.jumpBuffer>0 && player.mobility==='bunny' && !player.onGround && player.airJumps>0 && player.stun<=0) {
      player.vy = inAnti ? -9.4 : -12.2;
      player.onGround=false; player.airJumps--; player.jumpBuffer=0; jumpSound();
      spawnBurst(player.x+player.w/2, player.y+player.h-4, COLORS.pink, 8);
    }

    player.x += player.vx*dt/16.67;
    player.x = Math.max(0,Math.min(level.width-player.w,player.x));
    let pr = {x:player.x,y:player.y,w:player.w,h:player.h};
    for (const s of solidRects()) {
      if (!rectsOverlap(pr,s)) continue;
      if (player.vx>0) player.x = s.x-player.w;
      else if (player.vx<0) player.x = s.x+s.w;
      player.vx=0; pr.x=player.x;
    }

    const fallSpeed = player.vy;
    const oldY = player.y;
    player.y += player.vy*dt/16.67;
    player.onGround=false;
    pr = {x:player.x,y:player.y,w:player.w,h:player.h};
    for (const s of solidRects()) {
      if (!rectsOverlap(pr,s)) continue;
      if (player.vy>0 && oldY+player.h <= s.y+15) {
        player.y=s.y-player.h; player.vy=0; player.onGround=true;
        if (s.moving) player.riding = s.ref;
      } else if (player.vy<0 && oldY>=s.y+s.h-12) { player.y=s.y+s.h; player.vy=0; }
      pr.y=player.y;
    }
    if (player.onGround && fallSpeed>7 && player.activePower==='mech') mechStomp();
    if (player.onGround && fallSpeed>7 && player.activePower==='smash') smashPound(true);

    if (player.onGround) {
      if (player.mobility==='shoes') player.extraJump=1;
      if (player.mobility==='bunny') player.airJumps=2;
      const cloaking = player.mobility==='shoes' && player.invisibleTimer>0;
      if (player.trampolineTimer<=0 && !cloaking) player.fuel = Math.min(100,player.fuel + (player.mobility==='jetpack' ? .38 : .30)*dt/16.67);
    }
    if(player.mobility==='dash' && Math.abs(player.vx)>2.5){
      player.trailCooldown-=dt;
      if(player.trailCooldown<=0){
        rainbowTrail.push({x:player.x+player.w/2-player.facing*15,y:player.y+player.h-8,facing:player.facing,life:460,max:460,dash:player.dashTimer>0});
        player.trailCooldown=player.dashTimer>0?18:34;
      }
    }else player.trailCooldown=0;
    if (player.wasCloaked && player.invisibleTimer<=0) {
      player.wasCloaked = false;
      beep(460,.06,'triangle',.08,-160);
      spawnBurst(player.x+player.w/2, player.y+40, '#fff', 10);
    }
    if (player.invisibleTimer>0) player.wasCloaked = true;
    if (player.y>H+180) respawnPlayer();

    for (const h of level.hazards||[]) {
      if (rectsOverlap(playerThreatBox(),{x:h[0],y:h[1],w:h[2],h:h[3]})) hurtPlayer(1,'spikes');
    }
    for (const trap of level.traps||[]) {
      if (trapActive(trap) && rectsOverlap(playerThreatBox(),trapBox(trap))) hurtPlayer(1,'trap');
    }
    let sprung = false;
    const body = {x:player.x+6,y:player.y+8,w:player.w-12,h:player.h-8};
    for (const z of level.zones||[]) {
      const zone = {x:z[1],y:z[2],w:z[3],h:z[4]};
      if (z[0]==='boost' && rectsOverlap(body, zone)) player.boostTimer=180;
      if (z[0]==='spring' && rectsOverlap(body, zone) && player.vy>=-1) {
        sprung = true;
        if (!player.springLock) {
          player.vy = inAnti ? -13.5 : -16.8;
          player.onGround = false;
          player.springLock = true;
          player.coyote = 0;
          springSound();
          spawnBurst(player.x+player.w/2, player.y+player.h, COLORS.yellow, 10);
        }
      }
    }
    if (!sprung) player.springLock = false;
  }

  function respawnPlayer(){
    deathsThisLevel++;
    const mark=level.checkpoints[player.checkpointIndex];
    player.x=mark ? mark.x-player.w/2 : 90;
    player.y=mark ? mark.y-player.h-3 : GROUND-player.h-3;
    player.vx=0;player.vy=0;player.fuel=Math.max(45,player.fuel);hurtPlayer(1,'fall');
  }

  function hurtPlayer(amount,reason){
    if (player.invuln>0 || player.activePower==='ninja') return;
    if (player.shield>0) {
      player.shield=0; player.invuln=900; toast('Shield popped — hero safe!'); beep(180,.12,'triangle',.17,450); return;
    }
    player.health-=amount; player.invuln=1100; player.vy=-8; player.vx=-player.facing*6; buzz();
    if (navigator.vibrate) navigator.vibrate([20,20,35]);
    updateHud();
    if (player.health<=0) {
      if (player.power==='phoenix' && !player.reborn) {
        player.reborn=true; player.health=2; player.maxHealth=Math.max(player.maxHealth,2);
        player.invuln=1600; player.vy=-13; player.vx=0; player.activePower='none'; player.powerTimer=0;
        toast('The phoenix flares! You are back in the doodle.', 1800);
        spawnBurst(player.x+player.w/2, player.y+30, COLORS.orange, 28);
        roarSound();
        updateHud();
        return;
      }
      player.health=0; showScreen('gameOverScreen');
    } else toast(reason==='fall'?'Whoa! Back to the page.':'Ouch!');
  }

  function updateMoving(dt){
    movingPlatforms.forEach(p=>{
      p.lastX=p.x; p.lastY=p.y;
      p.phase += p.speed*.0015*dt;
      if (p.axis==='y') p.y = p.baseY + Math.sin(p.phase)*p.range;
      else p.x = p.baseX + Math.sin(p.phase)*p.range;
    });
    if (player && player.riding) {
      player.x += player.riding.x - player.riding.lastX;
      player.y += player.riding.y - player.riding.lastY;
      player.riding = null;
    }
  }

  function updatePickups(dt){
    pickups.forEach(p=>{
      if (p.collected) return;
      p.bob=(p.bob||0)+dt*.004;
      const px=player.x+player.w/2, py=player.y+player.h/2;
      if (Math.hypot(px-p.x,py-p.y) < p.r+32) {
        p.collected=true; pickupSound();
        if (p.type==='crayon') { toast('Crayon rescued!'); crayonSound(); spawnBurst(p.x,p.y,p.color||COLORS.yellow); }
        if (p.type==='fuel') { player.fuel=100; toast('Fuel refilled!'); }
        if (p.type==='shield') { player.shield=15000; toast('Bubble shield: 15 seconds!'); }
        if (p.type==='weapon') {
          player.unlocked.add(p.value);
          if(!save.cheat){save.weapons=[...new Set([...(save.weapons||[]),p.value])];writeSave();}
          const list=unlockedWeapons(); player.weaponIndex=Math.max(0,list.findIndex(w=>w.id===p.value));
          toast(`${WEAPONS.find(w=>w.id===p.value)?.name || 'Weapon'} unlocked!`,2200);
        }
        updateHud();
      }
    });
  }

  function updateEnemies(dt){
    const hidden = player.invisibleTimer>0;
    enemies.forEach(e=>{
      if (!e.alive) return;
      if(e.stun>0)e.stun-=dt;
      if(e.freeze>0){e.freeze=Math.max(0,e.freeze-dt);return;}
      e.t+=dt;
      const slow=e.stun>0?.25:1;
      if (e.type==='slime') {
        e.x += e.dir*1.4*slow*dt/16.67; if(Math.abs(e.x-e.baseX)>90)e.dir*=-1;
      } else if (e.type==='hopper') {
        e.vy += .72*dt/16.67; e.y += e.vy*dt/16.67;
        const floor=GROUND-40; if(e.y>floor){e.y=floor;e.vy=0;if(e.t%1200<30)e.vy=-10.8;}
        e.x += e.dir*1.2*slow*dt/16.67; if(Math.abs(e.x-e.baseX)>80)e.dir*=-1;
      } else if (e.type==='flyer') {
        e.x=e.baseX+Math.sin(e.t*.0012+e.phase)*100; e.y=e.baseY+Math.sin(e.t*.002+e.phase)*45;
      } else if (e.type==='eraser') {
        const dx=(player.x-e.x); if(!hidden && Math.abs(dx)<520)e.dir=Math.sign(dx)||e.dir;
        e.x += e.dir*((!hidden && Math.abs(dx)<520)?2.7:1.2)*slow*dt/16.67;
        if(Math.abs(e.x-e.baseX)>220)e.x=e.baseX+Math.sign(e.x-e.baseX)*220;
      } else if (e.type==='turret') {
        e.shoot-=dt;
        if(!hidden && e.shoot<=0 && Math.abs(player.x-e.x)<760){
          const a=Math.atan2((player.y+30)-(e.y-10),(player.x+25)-e.x); enemyShots.push({x:e.x,y:e.y-8,vx:Math.cos(a)*5.2,vy:Math.sin(a)*5.2,r:8,life:220}); e.shoot=1100+Math.random()*700; beep(155,.06,'square',.04,30);
        }
      } else if (e.type==='bee') {
        const step=dt/16.67;
        e.shoot-=dt;
        if (e.diveT>0) e.diveT-=dt;
        else if (!hidden && e.shoot<=0 && Math.hypot((player.x+20)-e.x,(player.y+20)-e.y)<360) {
          e.diveA=Math.atan2((player.y+24)-e.baseY,(player.x+20)-e.baseX);
          e.diveT=520;
          e.shoot=2200;
          buzz();
        }
        const swayX=Math.sin(e.t*.001+e.phase)*28;
        const swayY=Math.sin(e.t*.00125+e.phase*1.4)*12;
        let gx=e.baseX+swayX, gy=e.baseY+swayY;
        if (e.diveT>0) {
          const dive=Math.sin((1-e.diveT/520)*Math.PI);
          gx+=Math.cos(e.diveA)*70*dive;
          gy+=Math.sin(e.diveA)*36*dive;
        }
        const follow=.075*slow;
        e.x+=(gx-e.x)*follow*step;
        e.y+=(gy-e.y)*follow*step;
      } else if (e.type==='ghost') {
        const dx=player.x-e.x, dy=(player.y+10)-e.y;
        const step=dt/16.67;
        if (!hidden && Math.hypot(dx,dy)<620) { e.x+=Math.sign(dx)*1.15*slow*step; e.y+=Math.sign(dy)*.75*slow*step; }
        else { e.x+=(e.baseX-e.x)*.02; e.y+=(e.baseY-e.y)*.02; }
        e.y+=Math.sin(e.t*.003)*.15;
        e.shoot-=dt;
        if (!hidden && e.shoot<=0 && Math.abs(dx)<280) { ghostSound(); e.shoot=2200; }
      } else if (e.type==='crab') {
        const step=dt/16.67;
        if (e.charging>0) e.charging-=dt;
        e.x += e.dir*(e.charging>0?3.6:1.25)*slow*step;
        if (Math.abs(e.x-e.baseX)>150) e.dir*=-1;
        e.shoot-=dt;
        if (!hidden && e.shoot<=0 && Math.abs(player.x-e.x)<220) {
          e.dir=Math.sign(player.x-e.x)||e.dir; e.charging=320; e.shoot=1300; beep(140,.06,'square',.06,20);
        }
      } else if (e.type==='roller') {
        const step=dt/16.67;
        e.vy=(e.vy||0)+.85*step; e.y+=e.vy*step;
        if (e.y>e.baseY) { e.y=e.baseY; e.vy=-9.2; }
        e.x+=e.dir*3.3*slow*step; if (Math.abs(e.x-e.baseX)>170) e.dir*=-1;
        e.spin=(e.spin||0)+e.dir*.22*step;
      } else if (e.type==='bat') {
        e.x=e.baseX+Math.sin(e.t*.0026+e.phase)*150; e.y=e.baseY+Math.sin(e.t*.0044+e.phase)*64;
        e.shoot-=dt;
        if (!hidden && e.shoot<=0 && Math.abs(player.x-e.x)<380) {
          e.baseX+=Math.sign(player.x-e.baseX)*48; e.baseY+=Math.sign((player.y+10)-e.baseY)*28; e.shoot=820;
        }
      } else if (e.type==='jelly') {
        e.x=e.baseX+Math.sin(e.t*.0011+e.phase)*70; e.y=e.baseY+Math.sin(e.t*.0017+e.phase)*34;
        e.shoot-=dt;
        if (!hidden && e.shoot<=0 && Math.abs(player.x-e.x)<540) {
          enemyShots.push({x:e.x,y:e.y-16,vx:(player.x-e.x)*.012,vy:-1.5,r:11,life:170,gravity:.09,kind:'zap'});
          e.shoot=1450; zapSound();
        }
      } else if (e.type==='bomber') {
        const step=dt/16.67;
        e.x+=e.dir*1.15*slow*step; if (Math.abs(e.x-e.baseX)>110) e.dir*=-1;
        e.shoot-=dt;
        if (!hidden && e.shoot<=0 && Math.abs(player.x-e.x)<600) {
          const dir=Math.sign(player.x-e.x)||e.dir;
          enemyShots.push({x:e.x,y:e.y-36,vx:dir*3.4,vy:-8.2,r:12,life:190,gravity:.3,kind:'bomb',blast:78});
          e.shoot=1650; beep(200,.07,'sawtooth',.07,50);
        }
      } else if (e.type==='squid') {
        e.x=e.baseX+Math.sin(e.t*.0012+e.phase)*60;
        e.y=e.baseY+Math.sin(e.t*.0019+e.phase)*38;
        e.shoot-=dt;
        if(!hidden && e.shoot<=0 && Math.abs(player.x-e.x)<530){
          const a=Math.atan2(player.y+30-e.y,player.x+25-e.x);
          for(const shift of [-.2,.2])enemyShots.push({x:e.x,y:e.y-18,vx:Math.cos(a+shift)*4.6,vy:Math.sin(a+shift)*4.6,r:11,life:170,kind:'inkcloud'});
          e.shoot=1850;
        }
      } else if (e.type==='ember') {
        e.x+=e.dir*2.1*slow*dt/16.67;
        if(Math.abs(e.x-e.baseX)>125)e.dir*=-1;
        e.y=e.baseY-Math.abs(Math.sin(e.t*.004+e.phase))*30;
        e.shoot-=dt;
        if(!hidden && e.shoot<=0 && Math.abs(player.x-e.x)<430){
          enemyShots.push({x:e.x,y:e.y-34,vx:Math.sign(player.x-e.x)*5.4,vy:-5.6,r:9,life:110,gravity:.22,kind:'ember'});
          e.shoot=1400;
        }
      } else if (e.type==='taffy') {
        const near=!hidden && Math.abs(player.x-e.x)<260;
        e.x+=e.dir*(near?3.8:.85)*slow*dt/16.67;
        if(Math.abs(e.x-e.baseX)>160)e.dir*=-1;
        e.shoot-=dt;
        if(near && e.shoot<=0){
          e.dir=Math.sign(player.x-e.x)||e.dir;
          enemyShots.push({x:e.x,y:e.y-28,vx:e.dir*4.3,vy:-5.2,r:13,life:120,gravity:.22,kind:'syrup'});
          e.shoot=1650;
        }
      } else if (e.type==='vine') {
        e.x=e.baseX+Math.sin(e.t*.0017+e.phase)*45;
        e.y=e.baseY+Math.sin(e.t*.0023+e.phase)*72;
        e.shoot-=dt;
        if(!hidden && e.shoot<=0 && Math.abs(player.x-e.x)<360){
          for(const vx of [-2.4,0,2.4])enemyShots.push({x:e.x,y:e.y+4,vx,vy:4.1,r:8,life:100,gravity:.06,kind:'seed'});
          e.shoot=1850;
        }
      } else if (e.type==='lace') {
        const near=!hidden && Math.abs(player.x-e.x)<230;
        if(near)e.dir=Math.sign(player.x-e.x)||e.dir;
        e.x+=e.dir*(near?4.1:1.6)*slow*dt/16.67;
        if(Math.abs(e.x-e.baseX)>165)e.dir*=-1;
        e.y=e.baseY-Math.abs(Math.sin(e.t*.005))*12;
      } else if (e.type==='snowman') {
        e.shoot-=dt;
        if(!hidden && e.shoot<=0 && Math.abs(player.x-e.x)<630){
          const dir=Math.sign(player.x-e.x)||1;
          enemyShots.push({x:e.x,y:e.y-45,vx:dir*6.1,vy:-7,r:13,life:155,gravity:.24,kind:'snowball'});
          e.shoot=1650;
        }
      } else if (e.type==='gear') {
        const step=dt/16.67;
        e.x+=e.dir*2.3*slow*step;
        if(Math.abs(e.x-e.baseX)>145)e.dir*=-1;
        e.spin=(e.spin||0)+e.dir*.1*step;
        e.shoot-=dt;
        if(!hidden && e.shoot<=0 && Math.abs(player.x-e.x)<430){
          const dir=Math.sign(player.x-e.x)||e.dir;
          enemyShots.push({x:e.x,y:e.y-29,vx:dir*4.7,vy:-5.5,r:10,life:135,gravity:.2,kind:'cog'});
          e.shoot=1750;
        }
      } else if (e.type==='moth') {
        e.x=e.baseX+Math.sin(e.t*.0016+e.phase)*85;
        e.y=e.baseY+Math.sin(e.t*.0021+e.phase)*46;
        e.shoot-=dt;
        if(!hidden && e.shoot<=0 && Math.abs(player.x-e.x)<520){
          const a=Math.atan2(player.y+30-e.y,player.x+25-e.x);
          enemyShots.push({x:e.x,y:e.y-12,vx:Math.cos(a)*4.2,vy:Math.sin(a)*4.2,r:10,life:155,kind:'glow'});
          e.shoot=1650;
        }
      } else if (e.type==='shard') {
        e.shoot-=dt;
        if(!hidden && e.shoot<=0 && Math.abs(player.x-e.x)<580){
          const dir=Math.sign(player.x-e.x)||1;
          for(const vy of [-5.5,-3.3]) enemyShots.push({x:e.x,y:e.y-34,vx:dir*4.4,vy,r:9,life:155,gravity:.09,kind:'crystal'});
          e.shoot=1950;
        }
      }
      if (e.orbHit>0) e.orbHit-=dt;
      if (enemyTouchesPlayer(e)) {
        if (player.activePower==='mech' || player.activePower==='dragon') {
          damageEnemy(e,{damage:player.activePower==='dragon'?2:3, stun:player.activePower==='dragon'?80:0});
          player.invuln = Math.max(player.invuln, 200);
          player.vy = -6;
        } else if (player.activePower==='ninja') {
          player.invuln = Math.max(player.invuln, 200);
          if (player.slashCooldown<=0) ninjaSlash();
        } else if (player.invisibleTimer>0 && player.mobility==='shoes') {
          /* phased past the scribble */
        } else if (player.activePower==='knight' || player.activePower==='bee' || player.activePower==='phoenix' || player.activePower==='boxer') {
          damageEnemy(e,{damage:player.activePower==='phoenix'?2:1, stun:player.activePower==='boxer'?180:60});
          player.invuln=Math.max(player.invuln, 180);
          player.vy=-5;
        } else hurtPlayer(1,'enemy');
      }
    });

    if (boss && boss.alive) {
      if(boss.stun>0)boss.stun-=dt; if(boss.orbHit>0)boss.orbHit-=dt;
      if(boss.freeze>0)boss.freeze=Math.max(0,boss.freeze-dt);
      const frozenBoss=boss.freeze>0, lockedBoss=frozenBoss||boss.stun>0;
      if(!frozenBoss)boss.t+=dt;
      const oldBossX=boss.x, oldBossY=boss.y;
      const dx=player.x-boss.x; boss.dir=Math.sign(dx)||boss.dir;
      const step=dt/16.67;
      if (boss.type==='moon' || boss.type==='prism') {
        boss.x=boss.baseX+Math.sin(boss.t*.00075)*200;
        boss.y=boss.baseY+Math.sin(boss.t*.0014)*48;
        boss.shoot-=dt;
        if (!hidden && !lockedBoss && boss.shoot<=0 && Math.abs(dx)<1300) {
          const n=boss.hp<boss.maxHp*.5?10:8;
          for (let i=0;i<n;i++){
            const a=boss.t*.003+i/n*Math.PI*2;
            enemyShots.push({x:boss.x,y:boss.y,vx:Math.cos(a)*4.1,vy:Math.sin(a)*4.1,r:9,life:250,kind:boss.type==='prism'?'glow':'ink'});
          }
          const a2=Math.atan2((player.y+30)-boss.y,(player.x+25)-boss.x);
          enemyShots.push({x:boss.x,y:boss.y,vx:Math.cos(a2)*6.4,vy:Math.sin(a2)*6.4,r:13,life:260,kind:boss.type==='prism'?'crystal':'ink'});
          boss.shoot=boss.hp<boss.maxHp*.45?900:1280;
          roarSound();
        }
      } else if (boss.type==='wyrm') {
        boss.x=boss.baseX+Math.sin(boss.t*.0009)*240;
        boss.y=boss.baseY+Math.sin(boss.t*.0016)*78;
        boss.shoot-=dt;
        if (!hidden && !lockedBoss && boss.shoot<=0 && Math.abs(dx)<1400) {
          const a2=Math.atan2((player.y+30)-boss.y,(player.x+25)-boss.x);
          for (let i=-2;i<=2;i++) {
            const a=a2+i*.16;
            enemyShots.push({x:boss.x+Math.cos(a)*30,y:boss.y+Math.sin(a)*20,vx:Math.cos(a)*5.6,vy:Math.sin(a)*5.6,r:9,life:240,kind:'ink'});
          }
          boss.shoot=boss.hp<boss.maxHp*.4?780:1100;
          whooshSound();
        }
      } else {
        if(!hidden && !frozenBoss && Math.abs(dx)<850)boss.x+=boss.dir*1.35*step;
        boss.y=boss.baseY+Math.sin(boss.t*.002)*15;
        boss.shoot-=dt;
        if(!hidden && !lockedBoss && boss.shoot<=0 && Math.abs(dx)<1100){
          for(let i=-2;i<=2;i++){const a=Math.atan2((player.y+25)-boss.y,(player.x+25)-boss.x)+i*.11;enemyShots.push({x:boss.x,y:boss.y,vx:Math.cos(a)*5.7,vy:Math.sin(a)*5.7,r:10,life:260});}
          boss.shoot=1000; beep(90,.13,'sawtooth',.08,-25);
        }
      }
      if(frozenBoss){boss.x=oldBossX;boss.y=oldBossY;}
      const reach=boss.type==='moon'||boss.type==='prism'?112:boss.type==='wyrm'?108:78;
      if (!frozenBoss && Math.hypot((player.x+25)-boss.x,(player.y+40)-boss.y)<reach) {
        if (player.activePower==='mech' || player.activePower==='dragon') { harmBoss((player.activePower==='dragon' ? .08 : .12)*step); player.invuln = Math.max(player.invuln, 200); }
        else if (player.activePower==='ninja') { player.invuln = Math.max(player.invuln, 200); if (player.slashCooldown<=0) ninjaSlash(); }
        else if (player.invisibleTimer>0 && player.mobility==='shoes') { /* unseen */ }
        else if (player.activePower==='knight' || player.activePower==='bee' || player.activePower==='phoenix' || player.activePower==='boxer') {
          harmBoss(player.activePower==='phoenix' ? .1 : .06, 40);
          player.invuln = Math.max(player.invuln, 200);
        }
        else hurtPlayer(1,'boss');
      }
    }
  }

  function enemyBox(e){
    const sizes={flyer:[48,42],eraser:[62,52],bee:[46,40],ghost:[52,60],crab:[66,42],roller:[48,48],bat:[52,30],jelly:[50,58],bomber:[52,50],squid:[60,64],ember:[48,48],taffy:[68,48],vine:[56,58],lace:[68,28],snowman:[58,64],gear:[54,54],moth:[56,44],shard:[48,62]};
    const pair=sizes[e.type]||[50,50];
    return {x:e.x-pair[0]/2,y:e.y-pair[1],w:pair[0],h:pair[1]};
  }
  function enemyTouchesPlayer(e){
    const b=enemyBox(e);
    return rectsOverlap(playerThreatBox(),b);
  }

  function damageEnemy(e,p){
    if(!e.alive)return;
    e.hp-=p.damage||1; if(p.stun)e.stun=Math.max(e.stun,p.stun); if(p.freeze)e.freeze=Math.max(e.freeze,p.freeze);
    spawnBurst(e.x,e.y-18,COLORS.yellow,7);
    if(e.hp<=0){e.alive=false;beep(220,.08,'square',.12,-90);spawnBurst(e.x,e.y-15,COLORS.ink,12);}
  }

  function explodeProjectile(p, color=COLORS.orange){
    const radius=p.blast||80;
    spawnBurst(p.x,p.y,color,22);
    for(const e of enemies){if(e.alive&&Math.hypot(p.x-e.x,p.y-(e.y-18))<radius)damageEnemy(e,{damage:p.damage||2});}
    if(boss&&boss.alive&&Math.hypot(p.x-boss.x,p.y-boss.y)<radius+20) harmBoss(p.damage||2);
    p.life=0;
    explodeSound();
    shake=Math.max(shake, p.kind==='meteor'?10:6);
  }

  function updateProjectiles(dt){
    const step=dt/16.67;
    projectiles.forEach(p=>{
      if((p.kind==='crayon' && p.life<65 || p.kind==='yoyo' && p.life<40 || p.kind==='lollipop' && p.life<78) && !p.returning){p.returning=true;}
      if(p.returning){const tx=player.x+player.w/2,ty=player.y+35;const a=Math.atan2(ty-p.y,tx-p.x);const spd=p.kind==='yoyo'?15:11;p.vx=Math.cos(a)*spd;p.vy=Math.sin(a)*spd;}
      if(p.kind==='bubble')p.vy-=.015*step;
      if(p.gravity)p.vy+=p.gravity*step;
      if(p.kind==='vortex'){p.r=Math.min(46,p.r+.18*step);p.spin=(p.spin||0)+.18*step;p.vy=Math.sin(elapsed*.018)*.9;}
      if(p.kind==='confetti')p.spin=(p.spin||0)+.32*step;
      if(p.kind==='banana')p.spin=(p.spin||0)+.16*step;
      if(p.kind==='chicken'){
        p.spin=(p.spin||0)+.08*step;
        if(p.flock){
          const target=enemies.filter(e=>e.alive&&!p.hitSet.has(e)).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];
          if(target){const a=Math.atan2(target.y-18-p.y,target.x-p.x);p.vx=p.vx*.86+Math.cos(a)*9*.14;p.vy=p.vy*.86+Math.sin(a)*9*.14;}
        }
      }
      if(p.kind==='rocket'){
        const targets=enemies.filter(e=>e.alive);if(boss&&boss.alive)targets.push(boss);
        if(targets.length){let target=targets[0],best=Infinity;for(const e of targets){const d=Math.hypot(e.x-p.x,(e.y-20)-p.y);if(d<best){best=d;target=e;}}const a=Math.atan2((target.y-20)-p.y,target.x-p.x);const speed=Math.hypot(p.vx,p.vy)||8;p.vx=p.vx*.88+Math.cos(a)*speed*.12;p.vy=p.vy*.88+Math.sin(a)*speed*.12;}
        p.spin=(p.spin||0)+.18*step;
      }
      if(p.kind==='lightning')p.y+=Math.sin((p.phase||0)+p.life*.8)*1.8;
      if(p.kind==='duck'){
        const targets=enemies.filter(e=>e.alive);if(boss&&boss.alive)targets.push(boss);
        if(targets.length){let target=targets[0],best=Infinity;for(const e of targets){const d=Math.hypot(e.x-p.x,(e.y-20)-p.y);if(d<best){best=d;target=e;}}const a=Math.atan2((target.y-20)-p.y,target.x-p.x);const speed=Math.hypot(p.vx,p.vy)||8;p.vx=p.vx*.92+Math.cos(a)*speed*.08;p.vy=p.vy*.92+Math.sin(a)*speed*.08;}
        p.y+=Math.sin((p.phase||0)+elapsed*.018)*.35;
      }
      if(p.kind==='meteor')p.spin=(p.spin||0)+.22*step;
      if(p.kind==='tornado'){
        p.spin=(p.spin||0)+.22*step;p.y+=Math.sin((p.phase||0)+elapsed*.012)*.9;p.r=Math.min(50,p.r+.12*step);
        for(const e of enemies)if(e.alive&&Math.hypot(e.x-p.x,e.y-18-p.y)<p.r+78){e.y-=2.5*step;e.freeze=Math.max(e.freeze,80);}
      }
      if(p.kind==='vortex'){
        for(const e of enemies)if(e.alive&&Math.hypot(e.x-p.x,e.y-18-p.y)<170){e.x+=(p.x-e.x)*.035*step;e.y+=(p.y-(e.y-18))*.025*step;}
        enemyShots.forEach(s=>{if(Math.hypot(s.x-p.x,s.y-p.y)<p.r+54)s.life=0;});
      }
      if(p.kind==='disco'){
        p.spin=(p.spin||0)+.28*step;p.pulse=(p.pulse||0)+step;
        if(p.pulse>22){
          p.pulse=0;spawnBurst(p.x,p.y,[COLORS.pink,COLORS.cyan,COLORS.yellow,COLORS.purple][Math.floor(Math.random()*4)],8);
          for(const e of enemies)if(e.alive&&Math.hypot(e.x-p.x,e.y-18-p.y)<110)damageEnemy(e,{damage:1,stun:230});
          if(boss&&boss.alive&&Math.hypot(boss.x-p.x,boss.y-p.y)<135)harmBoss(.5,120);
        }
      }
      if(p.kind==='yoyo')p.spin=(p.spin||0)+.35*step;
      if(p.kind==='crayon')p.spin=(p.spin||0)+.2*step;
      if(p.kind==='donut')p.spin=(p.spin||0)+(p.spinSpeed||.18)*step;
      if(p.kind==='firework'){ if(p.vy<0)p.rose=true; if(p.rose&&p.vy>0.35){burstFirework(p);p.life=0;} }
      if(p.kind==='plane'){p.vy=Math.sin((p.phase||0)+elapsed*.02)*2.2;p.vx=(Math.sign(p.vx)||1)*(Math.abs(p.vx)*.985+ .15);}
      if(p.kind==='feather'){p.vy+=Math.sin((p.phase||0)+elapsed*.03)*.18;p.vx*=Math.pow(.992,step);}
      if(p.kind==='sneaker'||p.kind==='pop'||p.kind==='lollipop'||p.kind==='horseshoe'||p.kind==='pizza')p.spin=(p.spin||0)+.2*step;
      if(p.kind==='horseshoe' && p.homing){
        const targets=enemies.filter(e=>e.alive&&!p.hitSet.has(e));if(boss&&boss.alive&&!p.hitBoss)targets.push(boss);
        if(targets.length){let target=targets[0],best=Infinity;for(const e of targets){const d=Math.hypot(e.x-p.x,(e.y-20)-p.y);if(d<best){best=d;target=e;}}const a=Math.atan2((target.y-20)-p.y,target.x-p.x);const speed=Math.hypot(p.vx,p.vy)||8;p.vx=p.vx*.9+Math.cos(a)*speed*.1;p.vy=p.vy*.9+Math.sin(a)*speed*.1;}
      }
      if(p.kind==='glitter'){ if(p.vy<0)p.rose=true; if(p.rose&&p.vy>0.2){burstGlitter(p);p.life=0;} }
      if(p.kind==='phoenix'&&p.life<8){explodeProjectile(p,COLORS.orange);return;}
      if(p.kind==='note' || (p.kind==='magic' && p.homing)){
        const targets=enemies.filter(e=>e.alive&&(!p.hitSet||!p.hitSet.has(e)));if(boss&&boss.alive&&!p.hitBoss)targets.push(boss);
        if(targets.length){let target=targets[0],best=Infinity;for(const e of targets){const d=Math.hypot(e.x-p.x,(e.y-20)-p.y);if(d<best){best=d;target=e;}}const a=Math.atan2((target.y-20)-p.y,target.x-p.x);const speed=Math.hypot(p.vx,p.vy)||8;const pull=p.kind==='magic'?.16:.07;p.vx=p.vx*(1-pull)+Math.cos(a)*speed*pull;p.vy=p.vy*(1-pull)+Math.sin(a)*speed*pull;}
      }
      if(p.kind==='flame')p.r=Math.max(4,p.r-.15*step);
      p.x+=p.vx*step;p.y+=p.vy*step;p.life-=step;
      for(const mark of switches){
        if(!mark.on&&Math.hypot(p.x-mark.x,p.y-mark.y)<p.r+24){
          mark.on=true;spawnBurst(mark.x,mark.y,COLORS.yellow,18);pickupSound();
          toast(`${switches.filter(s=>s.on).length}/${switches.length} page marks lit!`,1300);
          p.life=0;break;
        }
      }
      if(p.life<=0)return;
      if(p.kind==='crayon')enemyShots.forEach(s=>{if(Math.hypot(s.x-p.x,s.y-p.y)<p.r+s.r+6){s.life=0;spawnBurst(s.x,s.y,COLORS.yellow,4);}});

      if(p.kind==='pizza'){
        p.spin=(p.spin||0)+.25*step;
        for(const r of solidRects()){if(p.x>r.x-8&&p.x<r.x+r.w+8&&p.y+p.r>=r.y&&p.y+p.r<=r.y+22){p.y=r.y-p.r;p.vy=0;p.vx=(Math.sign(p.vx)||1)*9;break;}}
      }
      if(((p.kind==='chicken'&&!p.flock)||p.kind==='gumball'||p.kind==='sneaker')&&p.vy>0){
        for(const r of solidRects()){if(p.x>r.x&&p.x<r.x+r.w&&p.y+p.r>=r.y&&p.y+p.r<=r.y+18){p.y=r.y-p.r;p.vy=-Math.max(3.2,Math.abs(p.vy)*.7);p.bounces--;beep(p.kind==='gumball'?520:390,.03,'square',.04,60);if(p.bounces<0)p.life=0;break;}}
      }
      if(p.kind==='paint'&&p.y>GROUND-10){spawnPaint(p.x,GROUND-8);p.life=0;return;}
      if((p.kind==='soup'||p.kind==='pop'||p.kind==='snow')&&p.y>GROUND-8){
        if(p.kind==='soup')spawnSoup(p.x,GROUND-8);else spawnBurst(p.x,p.y,p.kind==='snow'?'#fff':COLORS.cyan,10);
        p.life=0;return;
      }
      if(p.kind==='melon'&&p.life<10){splitMelon(p);p.life=0;return;}
      if((p.kind==='banana'||p.kind==='meteor'||p.kind==='cannon')&&p.y>GROUND-8){explodeProjectile(p,p.kind==='meteor'?COLORS.red:p.kind==='cannon'?COLORS.ink:COLORS.yellow);return;}

      for(const e of enemies){
        if(!e.alive)continue;
        if(p.hitSet&&p.hitSet.has(e))continue;
        if(Math.hypot(p.x-e.x,p.y-(e.y-18))<p.r+30){
          if(p.hitSet)p.hitSet.add(e);
          if(p.kind==='banana'||p.kind==='rocket'||p.kind==='meteor'||p.kind==='cannon'){explodeProjectile(p,p.kind==='banana'?COLORS.yellow:p.kind==='meteor'?COLORS.red:p.kind==='cannon'?COLORS.ink:COLORS.orange);break;}
          if(p.kind==='paint'){spawnPaint(p.x,p.y);p.life=0;break;}
          if(p.kind==='soup'){damageEnemy(e,p);spawnSoup(p.x,p.y);p.life=0;break;}
          if(p.kind==='melon'){damageEnemy(e,p);splitMelon(p);p.life=0;break;}
          damageEnemy(e,p);
          if(p.kind==='yoyo'){e.x+=(player.x+player.w/2-e.x)*.18;e.stun=Math.max(e.stun,160);}
          if(p.kind==='lollipop')p.sugar=true;
          p.pierce--;if(p.pierce<0)p.life=0;
        }
      }
      if(boss&&boss.alive&&p.life>0&&!p.hitBoss&&Math.hypot(p.x-boss.x,p.y-boss.y)<p.r+((boss.type==='moon'||boss.type==='prism')?78:58)){
        p.hitBoss=true;
        if(p.kind==='banana'||p.kind==='rocket'||p.kind==='meteor'||p.kind==='cannon'){explodeProjectile(p,p.kind==='banana'?COLORS.yellow:p.kind==='meteor'?COLORS.red:COLORS.orange);}
        else if(p.kind==='paint'){spawnPaint(boss.x,boss.y);harmBoss(p.damage||1);p.life=0;}
        else if(p.kind==='soup'){harmBoss(p.damage||2,180);spawnSoup(p.x,p.y);p.life=0;}
        else if(p.kind==='melon'){harmBoss(p.damage||2);splitMelon(p);p.life=0;}
        else{harmBoss(p.damage||1, p.stun||0);if(p.freeze)boss.freeze=Math.max(boss.freeze,Math.min(p.freeze,900));if(p.kind==='lollipop')p.sugar=true;p.pierce--;if(p.pierce<0)p.life=0;}
      }
      if(p.returning&&Math.hypot(p.x-(player.x+25),p.y-(player.y+35))<25){
        if(p.kind==='lollipop'&&p.sugar&&player.health<player.maxHealth){player.health++;toast('Lucky lollipop healed a heart!',1200);pickupSound();}
        p.life=0;
      }
    });
    projectiles=projectiles.filter(p=>p.life>0&&p.x>-120&&p.x<level.width+120&&p.y>camera.y-360&&p.y<camera.y+H+420);

    enemyShots.forEach(s=>{
      if(s.gravity)s.vy+=s.gravity*step;
      s.x+=s.vx*step;s.y+=s.vy*step;s.life-=step;
      if(s.kind==='bomb'&&!s.spent&&(s.y>GROUND-8||s.life<=1)){explodeEnemyShot(s);return;}
      if(Math.hypot(s.x-(player.x+26),s.y-(player.y+40))<s.r+22){
        if(!(player.invisibleTimer>0 && player.mobility==='shoes')){
          if(s.kind==='bomb') explodeEnemyShot(s);
          else {
            s.life=0; hurtPlayer(1,'shot');
            if(s.kind==='zap'||s.kind==='syrup'||s.kind==='snowball')player.stun=Math.max(player.stun,s.kind==='syrup'?420:260);
            if(s.kind==='inkcloud')player.fuel=Math.max(0,player.fuel-16);
          }
        } else s.life=0;
      }
    });
    enemyShots=enemyShots.filter(s=>s.life>0);
  }
  function explodeEnemyShot(s){
    if(s.life<=0 && s.spent) return;
    s.spent=true; s.life=0;
    spawnBurst(s.x,s.y,COLORS.orange,14);
    shake=Math.max(shake,6);
    explodeSound();
    if(!(player.invisibleTimer>0 && player.mobility==='shoes') && Math.hypot(s.x-(player.x+26),s.y-(player.y+40))<(s.blast||72)) hurtPlayer(1,'shot');
  }
  function spawnParticle(x,y,kind,color){ particles.push({x,y,vx:(Math.random()-.5)*3,vy:kind==='flame'?2+Math.random()*3:(Math.random()-.5)*4,life:kind==='flame'?24:45,max:kind==='flame'?24:45,kind,color:color||COLORS.orange,r:2+Math.random()*5}); }
  function spawnBurst(x,y,color,n=16){for(let i=0;i<n;i++)spawnParticle(x,y,'burst',color);}
  function updateParticles(dt){particles.forEach(p=>{p.x+=p.vx*dt/16.67;p.y+=p.vy*dt/16.67;if(p.kind==='burst')p.vy+=.12*dt/16.67;p.life-=dt/16.67;});particles=particles.filter(p=>p.life>0);}

  function checkExit(){
    const crayons=pickups.filter(p=>p.type==='crayon');
    const remaining=Math.max(0,(level.requiredCrayons||crayons.length)-crayons.filter(p=>p.collected).length);
    const all=remaining===0;
    const marksDone=switches.every(s=>s.on);
    const bossDone=!boss||!boss.alive;
    const [ex,ey]=level.exit;
    if(Math.hypot((player.x+26)-ex,(player.y+45)-ey)<92){
      if(!all){toast(`${remaining} crayon${remaining===1?'':'s'} still needed!`);return;}
      if(!marksDone){toast(`${switches.filter(s=>!s.on).length} page mark${switches.filter(s=>!s.on).length===1?'':'s'} still dark!`);return;}
      if(!bossDone){toast(`${boss.title} is blocking the exit!`);return;}
      completeLevel();
    }
  }

  function updateCheckpoints(){
    for(let i=player.checkpointIndex+1;i<level.checkpoints.length;i++){
      const mark=level.checkpoints[i];
      if(player.onGround && Math.abs(player.x+player.w/2-mark.x)<90 && Math.abs(player.y+player.h-mark.y)<22){
        player.checkpointIndex=i; toast('Page marked! You will return here after a fall.',1900); pickupSound();
      }
    }
  }

  function completeLevel(){
    winSound();
    const seconds=Math.max(1,Math.round((performance.now()-levelStartedAt)/1000));
    if(!save.cheat){
      save.unlocked=Math.max(save.unlocked,Math.min(LEVELS.length,currentLevel+2));
      const key=String(currentLevel);if(!save.best[key]||seconds<save.best[key])save.best[key]=seconds;writeSave();
    }
    ui.completeTitle.textContent=currentLevel===LEVELS.length-1?'Adventure Complete!':'World Cleared!';
    ui.completeStats.textContent=`${LEVELS[currentLevel].name} • ${seconds}s • ${deathsThisLevel} fall${deathsThisLevel===1?'':'s'}`;
    ui.nextLevel.hidden=currentLevel===LEVELS.length-1;
    buildLevelGrid(); showScreen('completeScreen');
  }

  function updateWizardOrbs(){
    if (!player || player.activePower!=='wizard') return;
    const ox=player.x+player.w/2, oy=player.y+46;
    for (let i=0;i<3;i++){
      const a=elapsed*.007+i*(Math.PI*2/3);
      const x=ox+player.facing*Math.cos(a)*58, y=oy+Math.sin(a)*16;
      for (const e of enemies){
        if (!e.alive || e.orbHit>0) continue;
        if (Math.hypot(x-e.x, y-(e.y-16))<36) { damageEnemy(e,{damage:1,stun:70}); e.orbHit=460; spawnBurst(e.x,e.y-12,COLORS.purple,5); }
      }
      if (boss && boss.alive && boss.orbHit<=0 && Math.hypot(x-boss.x,y-boss.y)<86) { harmBoss(.7,40); boss.orbHit=400; }
    }
  }
  function updateSplatters(dt){
    splatters.forEach(s=>{
      s.life-=dt/16.67; s.tick=(s.tick||0)+1;
      if (s.tick%14===0) {
        for (const e of enemies) if (e.alive && Math.hypot(s.x-e.x, s.y-(e.y-12))<s.r) {
          if(s.kind==='glitter')e.stun=Math.max(e.stun,520);else damageEnemy(e,{damage:1});
        }
        if (boss && boss.alive && Math.hypot(s.x-boss.x, s.y-boss.y)<s.r+24) {
          if(s.kind==='glitter')boss.stun=Math.max(boss.stun,280);else harmBoss(.45);
        }
      }
    });
    splatters=splatters.filter(s=>s.life>0);
  }

  function update(dt){
    if(gameState!=='gameScreen' || weaponPickerOpen)return;
    rainbowTrail.forEach(segment=>segment.life-=dt);
    rainbowTrail=rainbowTrail.filter(segment=>segment.life>0);
    elapsed+=dt; updateMoving(dt); resolvePlayer(dt); updateCheckpoints(); updatePickups(dt); updateWizardOrbs(dt); updateSplatters(dt); updateEnemies(dt); updateProjectiles(dt); updateParticles(dt); checkExit();
    if(input.fire)fireWeapon();
    slashes.forEach(s=>{s.life-=dt;});
    slashes=slashes.filter(s=>s.life>0);
    const target=Math.max(0,Math.min(level.width-W,player.x-W*(W<600?.27:.38)));camera.x += (target-camera.x)*Math.min(1,.08*dt/16.67);
    // Vertical follow only kicks in when the hero climbs above the upper third of the normal view.
    // Ground-level play remains steady, while jetpack/anti-gravity exploration can travel far upward.
    const verticalTarget = Math.min(0, player.y - H*.30);
    camera.y += (verticalTarget-camera.y)*Math.min(1,.095*dt/16.67);
    updateHud();
  }

  function fitCanvas(){
    const view = canvas.getBoundingClientRect();
    if (view.width < 2 || view.height < 2) return;
    // Keep the world's vertical scale while giving portrait screens a real,
    // narrow camera view. CSS must never crop the world canvas.
    W = H * view.width / view.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cover = Math.max(view.width / W, view.height / H);
    const shortSide = Math.min(view.width, view.height);
    const pixelBudget = shortSide >= 700 ? 3840 * 2160 : 1920 * 1080;
    let scale = Math.max(1, cover * dpr);
    scale = Math.min(scale, Math.sqrt(pixelBudget / (W * H)));
    if (scale < 1.08) scale = 1;
    const bw = Math.round(W * scale);
    const bh = Math.round(H * scale);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    ctx.setTransform(bw / W, 0, 0, bh / H, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
  }

  function draw(){
    if(gameState!=='gameScreen')return;
    fitCanvas();
    ctx.clearRect(0,0,W,H);
    const shaking=shake>0.45;
    if(shaking){ctx.save();ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);}
    drawBackground();
    ctx.save();ctx.translate(-camera.x,-camera.y);
    drawZones(); drawPlatforms(); drawHazards(); drawTraps(); drawCheckpoints(); drawSwitches(); drawSplatters(); drawPickups(); drawEnemies(); drawProjectiles(); drawExit(); drawRainbowTrail(); drawSlashes(); drawWebLine(); drawPlayer(); drawParticles();
    ctx.restore();
    drawForeground();
    if(boss&&boss.alive)drawBossBar();
    if(shaking)ctx.restore();
    shake*=0.86; if(shake<0.4)shake=0;
  }

  const SCENES = {
    meadow:{sky:['#e7f9ff','#7cd8ff'], ink:'#3286d6', clouds:.1, hills:[{c:'#c5ecff',y:250,p:.05,amp:22,step:220},{c:'#79c8f4',y:345,p:.14,amp:34,step:170},{c:'#67c56a',y:455,p:.28,amp:24,step:150}], ground:'#9ae67f', groundY:512, groundP:.36, grass:'#3fa85a', props:[{kind:'tree',y:468,p:.46,spacing:260,n:7},{kind:'flower',y:548,p:.62,spacing:140,n:12}], fg:'bush', sun:'#ffe56a'},
    canyon:{sky:['#ffe7c2','#f3b27a'], ink:'#e08a45', clouds:.08, hills:[{c:'#f0b48a',y:280,p:.07,amp:40,step:210},{c:'#d77d56',y:390,p:.16,amp:36,step:160},{c:'#aa5e52',y:490,p:.3,amp:22,step:140}], ground:'#e7b07a', groundY:545, groundP:.38, props:[{kind:'cactus',y:520,p:.48,spacing:280,n:6},{kind:'arch',y:430,p:.22,spacing:420,n:4}], fg:'dust', sun:'#fff1c9'},
    moon:{sky:['#0c1430','#24345f'], stars:110, hills:[{c:'#3d4c6e',y:360,p:.08,amp:28,step:180},{c:'#2c3a58',y:470,p:.2,amp:20,step:140}], ground:'#4e596e', groundY:545, groundP:.32, props:[{kind:'crater',y:560,p:.4,spacing:300,n:6},{kind:'flag',y:500,p:.55,spacing:480,n:3}], fg:'rim', moon:{x:1080,y:120,r:74,p:.04}},
    storm:{sky:['#8ea0b4','#5d6d84'], darkClouds:.2, hills:[{c:'#6d7c72',y:400,p:.12,amp:20,step:160},{c:'#55685a',y:490,p:.26,amp:16,step:140}], ground:'#7f946c', groundY:540, groundP:.34, props:[{kind:'tree',y:500,p:.4,spacing:240,n:7}], fg:'rain', rain:true},
    neon:{sky:['#1a1030','#121426'], stars:40, hills:[{c:'#241838',y:300,p:.08,amp:18,step:120}], ground:'#221c38', groundY:555, groundP:.3, props:[{kind:'tower',y:250,p:.2,spacing:210,n:8},{kind:'sign',y:210,p:.38,spacing:180,n:9}], fg:'neon'},
    castle:{sky:['#6d5b78','#3d3348'], hills:[{c:'#4a3d55',y:340,p:.08,amp:26,step:180},{c:'#332838',y:460,p:.2,amp:18,step:150}], ground:'#6a5560', groundY:540, groundP:.34, props:[{kind:'keep',y:230,p:.16,spacing:280,n:6},{kind:'banner',y:360,p:.36,spacing:200,n:8}], fg:'stone'},
    ocean:{sky:['#d9fbff','#5ec8e8'], ink:'#2f8fbe', clouds:.09, hills:[{c:'#8fd4ef',y:300,p:.06,amp:18,step:200},{c:'#3aa0c8',y:430,p:.16,amp:22,step:90}], ground:'#2f8fbe', groundY:520, groundP:.3, props:[{kind:'island',y:470,p:.24,spacing:360,n:5},{kind:'coral',y:545,p:.5,spacing:200,n:8}], fg:'wave', sun:'#fff6c8'},
    volcano:{sky:['#ffd0a6','#c4553a'], hills:[{c:'#a84832',y:300,p:.08,amp:36,step:200},{c:'#6e2e28',y:430,p:.2,amp:28,step:160}], ground:'#4a2420', groundY:530, groundP:.36, props:[{kind:'cone',y:390,p:.28,spacing:340,n:5},{kind:'ember',y:180,p:.12,spacing:90,n:14}], fg:'lava', sun:'#ffef9a'},
    candy:{sky:['#ffe6f6','#ffb3e0'], clouds:.08, hills:[{c:'#ffd0ef',y:280,p:.07,amp:24,step:140},{c:'#ff8ec8',y:400,p:.18,amp:20,step:110}], ground:'#ff9ed2', groundY:520, groundP:.32, props:[{kind:'cane',y:430,p:.36,spacing:220,n:8},{kind:'swirl',y:250,p:.14,spacing:300,n:5}], fg:'sprinkle', sun:'#fff3a8'},
    haunted:{sky:['#2a2438','#14111c'], stars:50, hills:[{c:'#2a2236',y:340,p:.1,amp:30,step:170},{c:'#1a1524',y:470,p:.22,amp:16,step:140}], ground:'#241c2c', groundY:545, groundP:.3, props:[{kind:'tomb',y:520,p:.42,spacing:200,n:8},{kind:'ghost',y:180,p:.18,spacing:260,n:6}], fg:'fog'},
    jungle:{sky:['#d8ffb0','#7dcf6a'], ink:'#2f8a32', clouds:.1, hills:[{c:'#8fd46a',y:300,p:.08,amp:26,step:160},{c:'#2f8a3a',y:430,p:.2,amp:30,step:130}], ground:'#2c7a34', groundY:515, groundP:.36, props:[{kind:'palm',y:455,p:.4,spacing:230,n:8},{kind:'vine',y:80,p:.55,spacing:160,n:10}], fg:'leaf', sun:'#fff1a8'},
    cosmos:{sky:['#070814','#24143f'], stars:160, hills:[{c:'#1a1030',y:420,p:.06,amp:16,step:200}], ground:'#120c22', groundY:560, groundP:.22, props:[{kind:'planet',y:180,p:.08,spacing:340,n:5},{kind:'ring',y:300,p:.18,spacing:420,n:4},{kind:'comet',y:120,p:.32,spacing:280,n:5}], fg:'stardust', moon:{x:180,y:150,r:46,p:.05,color:'#ffd56a'}},
    shoebox:{sky:['#ffe7c4','#f0b56a'], ink:'#e08a45', clouds:.06, hills:[{c:'#e7c49a',y:340,p:.08,amp:18,step:180},{c:'#d7a56c',y:460,p:.2,amp:16,step:140}], ground:'#c9844a', groundY:530, groundP:.34, props:[{kind:'box',y:470,p:.36,spacing:240,n:7},{kind:'shoe',y:250,p:.16,spacing:280,n:5}], fg:'boxes', sun:'#fff1c2'},
    garden:{sky:['#e9fff2','#8ee0a0'], ink:'#3aaa4e', clouds:.1, hills:[{c:'#c8f5b0',y:280,p:.07,amp:22,step:160},{c:'#67c56a',y:420,p:.18,amp:26,step:130}], ground:'#3fa85a', groundY:515, groundP:.36, grass:'#2f8a3a', props:[{kind:'bloom',y:500,p:.42,spacing:180,n:9},{kind:'flutter',y:180,p:.22,spacing:220,n:7}], fg:'petals', sun:'#fff6b0'},
    ice:{sky:['#f3fbff','#b7e4f7'], clouds:.08, hills:[{c:'#e7f6ff',y:300,p:.08,amp:24,step:170},{c:'#9fd4ee',y:430,p:.2,amp:18,step:140}], ground:'#d7f1fb', groundY:525, groundP:.32, props:[{kind:'icicle',y:160,p:.2,spacing:150,n:8},{kind:'snowman',y:500,p:.46,spacing:320,n:5}], fg:'frost', sun:'#fff'},
    parade:{sky:['#ffe1f2','#ffb15a'], clouds:.08, hills:[{c:'#ffd0a8',y:300,p:.08,amp:20,step:150},{c:'#ff8ec8',y:430,p:.18,amp:18,step:120}], ground:'#f0b45a', groundY:530, groundP:.34, props:[{kind:'balloon',y:220,p:.24,spacing:200,n:8},{kind:'drum',y:500,p:.48,spacing:260,n:6}], fg:'confetti', sun:'#fff3a8'},
    clockwork:{sky:['#fff0cc','#ec9d72'], clouds:.06, hills:[{c:'#d8a77c',y:300,p:.08,amp:24,step:170},{c:'#9b6b64',y:450,p:.2,amp:18,step:150}], ground:'#bd8568', groundY:535, groundP:.34, props:[{kind:'clock',y:280,p:.2,spacing:260,n:7},{kind:'wheel',y:500,p:.43,spacing:250,n:7}], fg:'cogs', sun:'#ffe6a0'},
    crystal:{sky:['#20214b','#695399'], stars:80, hills:[{c:'#3f3976',y:315,p:.08,amp:36,step:150},{c:'#292958',y:455,p:.22,amp:20,step:130}], ground:'#323462', groundY:540, groundP:.32, props:[{kind:'stalactite',y:50,p:.22,spacing:180,n:9},{kind:'gem',y:510,p:.48,spacing:230,n:8}], fg:'glints'},
    observatory:{sky:['#090e32','#594188'], stars:180, hills:[{c:'#251a58',y:350,p:.08,amp:22,step:170},{c:'#38236a',y:470,p:.2,amp:16,step:140}], ground:'#342458', groundY:540, groundP:.32, props:[{kind:'telescope',y:420,p:.34,spacing:360,n:5},{kind:'constellation',y:180,p:.12,spacing:280,n:6}], fg:'stardust', moon:{x:990,y:130,r:55,p:.04,color:'#ffe7c2'}}
  };

  // Transparent Blender renders add depth to the existing moving paper world.
  // Canvas shapes remain visible until each image finishes loading.
  const ART_BACKDROPS = new Set(['meadow','canyon','neon','garden','crystal','observatory']);
  const ART_PROPS = {tree:[-52,-92,104,135],cactus:[-43,-92,86,110],tower:[-46,-192,92,202],gem:[-42,-85,84,95],clock:[-44,-70,88,88],telescope:[-58,-114,116,125]};
  const ART_ENEMIES = {slime:[-37,-57,74,65],bee:[-38,-53,76,67],ghost:[-37,-61,74,69],crab:[-42,-58,84,65],gear:[-35,-62,70,70],shard:[-36,-75,72,80]};
  const artImages = new Map();
  let artPreviewRefresh = 0;
  function artImage(key){
    if(save.art===false)return null;
    if(!artImages.has(key)){
      const img=new Image();
      img.decoding='async';
      img.addEventListener('load',()=>{
        clearTimeout(artPreviewRefresh);
        artPreviewRefresh=setTimeout(()=>{
          levelPreviewCache.clear();
          if(gameState==='levelSelectScreen')buildLevelGrid();
        },100);
      },{once:true});
      img.src=`assets/blender-art/${key}.webp`;
      artImages.set(key,img);
    }
    const img=artImages.get(key);
    return img.complete&&img.naturalWidth>0?img:null;
  }

  function drawBackground(){
    const sc = SCENES[level.bg] || SCENES.meadow;
    const sky = ctx.createLinearGradient(0,0,0,H);
    sky.addColorStop(0, sc.sky[0]); sky.addColorStop(1, sc.sky[1]);
    ctx.fillStyle = sky; ctx.fillRect(0,0,W,H);
    if (sc.stars) drawStarfield(sc.stars, .04);
    if (sc.sun) drawSun(sc.sun, .03);
    if (sc.moon) drawMoonDisc(sc.moon);
    if (sc.ink) scribbleSky(sc.ink, .1);
    if (sc.clouds) drawClouds(camera.x*sc.clouds, false, .35);
    if (sc.darkClouds) drawClouds(camera.x*sc.darkClouds, true, .2);
    (sc.hills||[]).forEach(h=>drawHillLayer(h));
    if(save.art!==false&&ART_BACKDROPS.has(level.bg)){
      const painted=artImage(`backdrop-${level.bg}`);
      if(painted){
        const sourceWidth=Math.min(painted.width,painted.width*W/1280);
        const sourceX=(painted.width-sourceWidth)/2;
        ctx.globalAlpha=.82;
        ctx.drawImage(painted,sourceX,0,sourceWidth,painted.height,0,0,W,H);
        ctx.globalAlpha=1;
      }
    }
    (sc.props||[]).forEach(drawPropLayer);
    const gy = sc.groundY + (-camera.y)*(sc.groundP||.3);
    ctx.fillStyle = sc.ground; ctx.fillRect(0, gy, W, H-gy+80);
    if (sc.grass) scribbleGrass(sc.grass, gy);
    if (sc.rain) drawRain();
    if (level.bg==='storm' && Math.sin(elapsed*.004)>0.985) { ctx.fillStyle='rgba(255,255,255,.16)'; ctx.fillRect(0,0,W,H); }
    if (level.bg==='volcano') drawEmbers();
  }

  function drawForeground(){
    const sc = SCENES[level.bg] || SCENES.meadow;
    if (!sc.fg) return;
    ctx.save();
    const p = 1.22;
    const bob = Math.sin(elapsed*.004)*4;
    if (sc.fg==='bush' || sc.fg==='leaf') {
      for (let i=0;i<9;i++) {
        const x = ((i*180 - camera.x*p)%1620+1620)%1620-90;
        ctx.fillStyle = sc.fg==='leaf' ? '#1f6b28' : '#2f9a45';
        ctx.globalAlpha = .55;
        ctx.beginPath(); ctx.ellipse(x, H-18+bob, 70, 28, 0, 0, Math.PI*2); ctx.fill();
        ctx.globalAlpha = .9; ctx.fillStyle = sc.fg==='leaf' ? '#39a84a' : '#46c85a';
        ctx.beginPath(); ctx.ellipse(x-16, H-30+bob, 28, 16, -.3, 0, Math.PI*2); ctx.ellipse(x+18, H-26+bob, 24, 14, .2, 0, Math.PI*2); ctx.fill();
      }
    } else if (sc.fg==='wave') {
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 4;
      for (let row=0;row<3;row++) {
        ctx.beginPath();
        for (let x=-40;x<W+40;x+=28) {
          const y = H-36-row*16 + Math.sin((x+camera.x*p)*.05+elapsed*.01+row)*8;
          if (x===-40) ctx.moveTo(x,y); else ctx.lineTo(x,y);
        }
        ctx.stroke();
      }
    } else if (sc.fg==='lava') {
      ctx.fillStyle = 'rgba(255,90,30,.35)'; ctx.fillRect(0,H-28,W,28);
      for (let i=0;i<8;i++) {
        const x=((i*170-camera.x*p)%1360+1360)%1360;
        ctx.fillStyle = i%2?'#ffb03a':'#ff4d2a'; ctx.globalAlpha=.7;
        ctx.beginPath(); ctx.ellipse(x,H-16,40,10,0,0,Math.PI*2); ctx.fill();
      }
    } else if (sc.fg==='sprinkle') {
      for (let i=0;i<28;i++) {
        const x=((i*64-camera.x*1.3)%1800+1800)%1800;
        ctx.save(); ctx.translate(x, H-20+(i%4)*6); ctx.rotate(i); ctx.fillStyle=['#ff5c8a','#ffd23b','#5ce1ff','#8d6bff'][i%4]; ctx.fillRect(-7,-2,14,4); ctx.restore();
      }
    } else if (sc.fg==='fog') {
      ctx.fillStyle='rgba(180,180,200,.18)';
      for (let i=0;i<6;i++){const x=((i*240-camera.x*.8+elapsed*.04)%1600+1600)%1600-80; ctx.beginPath(); ctx.ellipse(x,H-40,120,24,0,0,Math.PI*2); ctx.fill();}
    } else if (sc.fg==='neon') {
      for (let i=0;i<16;i++){const x=((i*90-camera.x*1.1)%1440+1440)%1440; ctx.fillStyle=i%2?'#ff4fa3':'#49f0ea'; ctx.globalAlpha=.55; ctx.fillRect(x,H-14,36,4);} ctx.globalAlpha=1;
    } else if (sc.fg==='stone' || sc.fg==='rim' || sc.fg==='dust') {
      ctx.fillStyle = sc.fg==='dust'?'rgba(120,70,40,.25)':sc.fg==='rim'?'rgba(20,24,40,.35)':'rgba(20,16,24,.28)';
      ctx.fillRect(0,H-22,W,22);
    } else if (sc.fg==='boxes') {
      for (let i=0;i<7;i++){const x=((i*190-camera.x*p)%1400+1400)%1400; ctx.fillStyle=i%2?'#e7b56a':'#f6d7a2'; ctx.globalAlpha=.8; ctx.fillRect(x,H-36,54,28); ctx.strokeStyle=COLORS.ink; ctx.strokeRect(x,H-36,54,28);} ctx.globalAlpha=1;
    } else if (sc.fg==='petals') {
      for (let i=0;i<24;i++){const x=((i*70-camera.x*1.1+elapsed*.03)%1800+1800)%1800; ctx.fillStyle=['#ff8ec8','#ffe36a','#fff','#ff5c8a'][i%4]; ctx.globalAlpha=.75; ctx.beginPath(); ctx.ellipse(x,H-24-(i%5)*8,7,4,i,0,Math.PI*2); ctx.fill();} ctx.globalAlpha=1;
    } else if (sc.fg==='frost') {
      ctx.fillStyle='rgba(255,255,255,.45)'; ctx.fillRect(0,H-16,W,16);
      for (let i=0;i<16;i++){const x=((i*90-camera.x*.6)%1600+1600)%1600; ctx.fillStyle='#fff'; ctx.globalAlpha=.7; ctx.beginPath(); ctx.arc(x,H-28-(i%4)*6,3,0,Math.PI*2); ctx.fill();} ctx.globalAlpha=1;
    } else if (sc.fg==='confetti') {
      for (let i=0;i<30;i++){const x=((i*60-camera.x*1.2+elapsed*.05)%1900+1900)%1900; ctx.save(); ctx.translate(x, 40+((i*37+elapsed*.04)% (H-40))); ctx.rotate(i+elapsed*.01); ctx.fillStyle=['#e84343','#f3d23b','#347ed4','#43a95d','#ff6c93'][i%5]; ctx.fillRect(-6,-2,12,4); ctx.restore();}
    } else if (sc.fg==='stardust') {
      for (let i=0;i<20;i++){const x=((i*80-camera.x*1.4)%1600+1600)%1600; ctx.fillStyle=i%3?'#fff':'#9fd0ff'; ctx.globalAlpha=.7; ctx.fillRect(x,H-30-(i%5)*8,3,3);} ctx.globalAlpha=1;
    } else if (sc.fg==='cogs') {
      for(let i=0;i<8;i++){const x=((i*190-camera.x*p)%1520+1520)%1520;ctx.save();ctx.translate(x,H-25);ctx.rotate(elapsed*.0006*(i%2?1:-1));ctx.strokeStyle='rgba(95,55,65,.42)';ctx.lineWidth=8;ctx.beginPath();ctx.arc(0,0,25,0,Math.PI*2);ctx.stroke();for(let t=0;t<8;t++){ctx.rotate(Math.PI/4);ctx.fillStyle='rgba(95,55,65,.42)';ctx.fillRect(-5,-34,10,10);}ctx.restore();}
    } else if (sc.fg==='glints') {
      for(let i=0;i<25;i++){const x=((i*73-camera.x*p)%1825+1825)%1825,y=H-30-(i%4)*12;ctx.strokeStyle=i%2?'#9ef5ff':'#e6a9ff';ctx.globalAlpha=.45+.35*Math.sin(elapsed*.003+i)**2;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-6,y);ctx.lineTo(x+6,y);ctx.moveTo(x,y-6);ctx.lineTo(x,y+6);ctx.stroke();}ctx.globalAlpha=1;
    } else if (sc.fg==='rain') { /* rain is full-screen */ }
    ctx.globalAlpha=1; ctx.restore();
  }

  function drawStarfield(n, p){
    for (let i=0;i<n;i++){
      const sx=((i*97 - camera.x*p)%W+W)%W;
      const sy=((i*53)% (H*.7)) + (-camera.y)*p*.4;
      ctx.fillStyle=i%9===0?'#ffe56a':'#fff';
      ctx.globalAlpha=.2+(i%5)*.12;
      ctx.fillRect(sx,sy,i%6===0?3:2,i%6===0?3:2);
    }
    ctx.globalAlpha=1;
  }
  function drawSun(color, p){
    const x=160-camera.x*p, y=90+(-camera.y)*p;
    ctx.fillStyle=color; ctx.globalAlpha=.9; ctx.beginPath(); ctx.arc(x,y,42,0,Math.PI*2); ctx.fill();
    ctx.globalAlpha=.25; ctx.beginPath(); ctx.arc(x,y,70,0,Math.PI*2); ctx.fill(); ctx.globalAlpha=1;
  }
  function drawMoonDisc(m){
    const x=m.x-camera.x*m.p, y=m.y+(-camera.y)*m.p;
    ctx.fillStyle=m.color||'#e7eef8'; ctx.beginPath(); ctx.arc(x,y,m.r,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='rgba(180,190,210,.45)'; ctx.beginPath(); ctx.arc(x-m.r*.2,y-m.r*.15,m.r*.22,0,Math.PI*2); ctx.arc(x+m.r*.25,y+m.r*.1,m.r*.14,0,Math.PI*2); ctx.fill();
  }
  function drawRain(){
    ctx.strokeStyle='rgba(220,230,240,.35)'; ctx.lineWidth=2;
    for (let i=0;i<48;i++){const sx=(i*67+elapsed*.35)% (W+80)-40; ctx.beginPath(); ctx.moveTo(sx, (i*40)%H); ctx.lineTo(sx-16, ((i*40)%H)+28); ctx.stroke();}
  }
  function drawEmbers(){
    for (let i=0;i<18;i++){
      const x=((i*90-camera.x*.15+Math.sin(elapsed*.002+i)*20)%W+W)%W;
      const y=(H - ((elapsed*.05+i*40)%H));
      ctx.fillStyle=i%2?'#ffb03a':'#ff5a2a'; ctx.globalAlpha=.45; ctx.fillRect(x,y,3,3);
    }
    ctx.globalAlpha=1;
  }
  function drawHillLayer(h){
    const y=h.y+(-camera.y)*h.p;
    const parallax=camera.x*h.p;
    ctx.fillStyle=h.c; ctx.beginPath(); ctx.moveTo(0,H+40);
    for (let x=-120;x<W+200;x+=(h.step||150)) ctx.lineTo(x, y+Math.sin((x+parallax)*.008)*h.amp);
    ctx.lineTo(W,H+40); ctx.closePath(); ctx.fill();
  }
  function drawPropLayer(layer){
    const n=layer.n||6, spacing=layer.spacing||220, span=spacing*n;
    for (let i=0;i<n;i++){
      const x=((i*spacing - camera.x*layer.p)%span+span)%span - 40;
      const y=layer.y+(-camera.y)*layer.p*0.65;
      drawSceneryProp(layer.kind, x, y, i);
    }
  }
  function drawSceneryProp(kind,x,y,i){
    ctx.save(); ctx.translate(x,y);
    if(ART_PROPS[kind]){
      const painted=artImage(`prop-${kind}`);
      if(painted){ctx.drawImage(painted,...ART_PROPS[kind]);ctx.restore();return;}
    }
    if (kind==='tree') {
      ctx.fillStyle='#6b4428'; ctx.fillRect(-6,0,12,36);
      ctx.fillStyle=i%2?'#3aaa4e':'#2f8f3e'; ctx.beginPath(); ctx.arc(0,-8,26,0,Math.PI*2); ctx.fill();
    } else if (kind==='flower') {
      ctx.strokeStyle='#3a8f45'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(0,-16); ctx.stroke();
      ctx.fillStyle=['#ff5c8a','#ffd23b','#8d6bff','#fff'][i%4]; ctx.beginPath(); ctx.arc(0,-18,6,0,Math.PI*2); ctx.fill();
    } else if (kind==='cactus') {
      ctx.fillStyle='#3f9a55'; ctx.fillRect(-8,-40,16,48); ctx.fillRect(-22,-24,16,8); ctx.fillRect(6,-18,16,8);
    } else if (kind==='arch') {
      ctx.strokeStyle='rgba(120,60,40,.55)'; ctx.lineWidth=8; ctx.beginPath(); ctx.arc(0,-20,34,Math.PI,0); ctx.stroke();
    } else if (kind==='crater') {
      ctx.strokeStyle='rgba(220,225,235,.35)'; ctx.lineWidth=3; ctx.beginPath(); ctx.ellipse(0,0,28,10,0,0,Math.PI*2); ctx.stroke();
    } else if (kind==='flag') {
      ctx.strokeStyle='#ddd'; ctx.beginPath(); ctx.moveTo(0,10); ctx.lineTo(0,-40); ctx.stroke();
      ctx.fillStyle=i%2?COLORS.red:COLORS.yellow; ctx.beginPath(); ctx.moveTo(0,-40); ctx.lineTo(28,-30); ctx.lineTo(0,-22); ctx.fill();
    } else if (kind==='tower') {
      const h=160+(i%3)*40; ctx.fillStyle='#1c1730'; ctx.fillRect(-22,0,44,-h);
      ctx.fillStyle=i%2?'#ff4fa3':'#49f0ea'; ctx.globalAlpha=.8; ctx.fillRect(-14,-h+30,28,8); ctx.globalAlpha=1;
    } else if (kind==='sign') {
      ctx.fillStyle=['#ff4fa3','#49f0ea','#ffe14a','#b06bff'][i%4]; ctx.globalAlpha=.75; roundRect(ctx,-30,-18,60,22,6); ctx.fill(); ctx.globalAlpha=1;
    } else if (kind==='keep') {
      ctx.fillStyle='#2a2433'; ctx.fillRect(-28,-90,56,90);
      ctx.beginPath(); ctx.moveTo(-34,-90); ctx.lineTo(-18,-120); ctx.lineTo(-2,-90); ctx.lineTo(14,-120); ctx.lineTo(34,-90); ctx.fill();
    } else if (kind==='banner') {
      ctx.fillStyle=['#d94c4b','#f3d23b','#8052a8'][i%3]; ctx.fillRect(-4,-50,8,50); ctx.beginPath(); ctx.moveTo(4,-50); ctx.lineTo(26,-38); ctx.lineTo(4,-26); ctx.fill();
    } else if (kind==='island') {
      ctx.fillStyle='#e7c27a'; ctx.beginPath(); ctx.ellipse(0,10,50,16,0,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='#3aaa4e'; ctx.beginPath(); ctx.arc(-8,-6,16,0,Math.PI*2); ctx.arc(12,-2,12,0,Math.PI*2); ctx.fill();
    } else if (kind==='coral') {
      ctx.strokeStyle=['#ff6ea8','#ffb03a','#7d5cff'][i%3]; ctx.lineWidth=4; ctx.lineCap='round';
      ctx.beginPath(); ctx.moveTo(0,10); ctx.quadraticCurveTo(-16,-10,-8,-28); ctx.moveTo(0,10); ctx.quadraticCurveTo(8,-8,4,-26); ctx.moveTo(0,10); ctx.quadraticCurveTo(18,-6,16,-24); ctx.stroke();
    } else if (kind==='cone') {
      ctx.fillStyle='#5a2a24'; ctx.beginPath(); ctx.moveTo(-40,20); ctx.lineTo(0,-70); ctx.lineTo(40,20); ctx.fill();
      ctx.fillStyle='#ff5a2a'; ctx.beginPath(); ctx.arc(0,-62,8,0,Math.PI*2); ctx.fill();
    } else if (kind==='ember') {
      ctx.fillStyle=i%2?'#ffb03a':'#ff4d2a'; ctx.globalAlpha=.7; ctx.beginPath(); ctx.arc(0,Math.sin(elapsed*.01+i)*12,3,0,Math.PI*2); ctx.fill(); ctx.globalAlpha=1;
    } else if (kind==='cane') {
      ctx.strokeStyle=i%2?'#fff':'#ff4d6a'; ctx.lineWidth=8; ctx.lineCap='round'; ctx.beginPath(); ctx.arc(0,-20,16,Math.PI,0); ctx.lineTo(16,24); ctx.stroke();
      ctx.strokeStyle=i%2?'#ff4d6a':'#fff'; ctx.lineWidth=3; ctx.stroke();
    } else if (kind==='swirl') {
      ctx.strokeStyle=['#fff','#ff8ec8','#8d6bff'][i%3]; ctx.lineWidth=5; ctx.beginPath(); ctx.arc(0,0,18+ (i%3)*6, .2, 5); ctx.stroke();
    } else if (kind==='tomb') {
      ctx.fillStyle='#cfc6d8'; ctx.beginPath(); ctx.moveTo(-16,16); ctx.lineTo(-16,-10); ctx.arc(0,-10,16,Math.PI,0); ctx.lineTo(16,16); ctx.fill();
    } else if (kind==='ghost') {
      ctx.globalAlpha=.35; ctx.fillStyle='#f4f1ff'; ctx.beginPath(); ctx.arc(0,0,16,Math.PI,0); ctx.lineTo(16,22); ctx.lineTo(8,14); ctx.lineTo(0,22); ctx.lineTo(-8,14); ctx.lineTo(-16,22); ctx.fill(); ctx.globalAlpha=1;
    } else if (kind==='palm') {
      ctx.strokeStyle='#6b4428'; ctx.lineWidth=5; ctx.beginPath(); ctx.moveTo(0,20); ctx.quadraticCurveTo(8,-10,0,-40); ctx.stroke();
      ctx.fillStyle='#1f8a32'; for (let a=-2;a<=2;a++){ctx.beginPath(); ctx.ellipse(a*10,-40,22,7,a*.5,0,Math.PI*2); ctx.fill();}
    } else if (kind==='vine') {
      ctx.strokeStyle='rgba(20,90,30,.55)'; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(0,-40); ctx.quadraticCurveTo(12,0,0,50); ctx.stroke();
    } else if (kind==='planet') {
      const cols=['#ff8ec8','#7ec8ff','#ffe14a','#b08bff','#ff8a5b'];
      ctx.fillStyle=cols[i%cols.length]; ctx.beginPath(); ctx.arc(0,0,16+(i%3)*6,0,Math.PI*2); ctx.fill();
    } else if (kind==='ring') {
      ctx.strokeStyle='rgba(180,210,255,.45)'; ctx.lineWidth=3; ctx.beginPath(); ctx.ellipse(0,0,40,14,.4,0,Math.PI*2); ctx.stroke();
      ctx.fillStyle='#d0dcff'; ctx.beginPath(); ctx.arc(0,0,8,0,Math.PI*2); ctx.fill();
    } else if (kind==='comet') {
      ctx.strokeStyle='rgba(255,255,255,.35)'; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(30,8); ctx.lineTo(0,0); ctx.stroke();
      ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(0,0,4,0,Math.PI*2); ctx.fill();
    } else if (kind==='box') {
      ctx.fillStyle=i%2?'#e7b56a':'#f6d7a2'; ctx.strokeStyle='rgba(32,37,43,.45)'; ctx.lineWidth=3;
      ctx.fillRect(-28,-36,56,40); ctx.strokeRect(-28,-36,56,40);
      ctx.beginPath(); ctx.moveTo(-28,-16); ctx.lineTo(28,-16); ctx.stroke();
    } else if (kind==='shoe') {
      ctx.fillStyle='#fff'; ctx.strokeStyle='rgba(32,37,43,.4)'; ctx.lineWidth=3;
      ctx.beginPath(); ctx.moveTo(-20,8); ctx.quadraticCurveTo(-10,-12,8,-8); ctx.quadraticCurveTo(24,-6,22,8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle='#347ed4'; ctx.fillRect(-8,-2,14,4);
    } else if (kind==='bloom') {
      ctx.strokeStyle='#2f8a3a'; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(0,16); ctx.lineTo(0,-10); ctx.stroke();
      ctx.fillStyle=['#ff5c8a','#ffe36a','#fff','#ff8ec8'][i%4];
      for (let p=0;p<5;p++){ctx.beginPath(); ctx.ellipse(Math.cos(p*1.25)*8, -10+Math.sin(p*1.25)*8, 6, 4, p, 0, Math.PI*2); ctx.fill();}
      ctx.fillStyle=COLORS.yellow; ctx.beginPath(); ctx.arc(0,-10,4,0,Math.PI*2); ctx.fill();
    } else if (kind==='flutter') {
      const wing=Math.sin(elapsed*.01+i)*.5;
      ctx.fillStyle='#ff8ec8'; ctx.beginPath(); ctx.ellipse(-8,-4,10,6,wing,0,Math.PI*2); ctx.ellipse(8,-4,10,6,-wing,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='#20252b'; ctx.fillRect(-2,0,4,8);
    } else if (kind==='icicle') {
      ctx.fillStyle='rgba(210,240,255,.85)'; ctx.beginPath(); ctx.moveTo(-8,0); ctx.lineTo(0,46); ctx.lineTo(8,0); ctx.closePath(); ctx.fill();
    } else if (kind==='snowman') {
      ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(0,8,16,0,Math.PI*2); ctx.arc(0,-14,11,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='#e23b3b'; ctx.fillRect(-10,-28,20,5);
      ctx.fillStyle='#20252b'; ctx.beginPath(); ctx.arc(-4,-16,1.6,0,Math.PI*2); ctx.arc(4,-16,1.6,0,Math.PI*2); ctx.fill();
    } else if (kind==='balloon') {
      ctx.fillStyle=['#e84343','#347ed4','#f3d23b','#43a95d'][i%4]; ctx.beginPath(); ctx.ellipse(0,-10,14,18,0,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle='rgba(32,37,43,.45)'; ctx.beginPath(); ctx.moveTo(0,8); ctx.lineTo(0,28); ctx.stroke();
    } else if (kind==='drum') {
      ctx.fillStyle='#e23b3b'; ctx.strokeStyle='rgba(32,37,43,.5)'; ctx.lineWidth=3;
      ctx.beginPath(); ctx.ellipse(0,0,22,10,0,0,Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.fillStyle='#f3d23b'; ctx.fillRect(-16,0,32,16);
    } else if (kind==='clock') {
      ctx.fillStyle='#f9db99';ctx.strokeStyle='#68465b';ctx.lineWidth=5;ctx.beginPath();ctx.arc(0,-20,29,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(0,-20);ctx.lineTo(Math.sin(elapsed*.0007+i)*17,-20-Math.cos(elapsed*.0007+i)*17);ctx.moveTo(0,-20);ctx.lineTo(-11,-30);ctx.stroke();
    } else if (kind==='wheel') {
      ctx.strokeStyle='#86566a';ctx.lineWidth=7;ctx.beginPath();ctx.arc(0,-20,32,0,Math.PI*2);ctx.stroke();for(let n=0;n<6;n++){const a=n*Math.PI/3+elapsed*.0004;ctx.beginPath();ctx.moveTo(0,-20);ctx.lineTo(Math.cos(a)*31,-20+Math.sin(a)*31);ctx.stroke();}
    } else if (kind==='stalactite') {
      ctx.fillStyle='#72c6e0';ctx.strokeStyle='#d1f6ff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-18,0);ctx.lineTo(0,75+(i%3)*25);ctx.lineTo(18,0);ctx.closePath();ctx.fill();ctx.stroke();
    } else if (kind==='gem') {
      ctx.fillStyle=i%2?'#8be2ff':'#c49eff';ctx.strokeStyle='#daeaff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-20,0);ctx.lineTo(-12,-38);ctx.lineTo(4,-54);ctx.lineTo(22,-25);ctx.lineTo(14,2);ctx.closePath();ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(-12,-38);ctx.lineTo(4,-20);ctx.lineTo(4,-54);ctx.stroke();
    } else if (kind==='telescope') {
      ctx.strokeStyle='#baa4dc';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-55);ctx.moveTo(-25,-70);ctx.lineTo(30,-102);ctx.stroke();ctx.fillStyle='#e8d6a0';ctx.fillRect(25,-108,12,26);
    } else if (kind==='constellation') {
      ctx.strokeStyle='rgba(202,225,255,.6)';ctx.fillStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-30,0);ctx.lineTo(-5,-20);ctx.lineTo(18,-10);ctx.lineTo(32,-35);ctx.stroke();for(const dot of [[-30,0],[-5,-20],[18,-10],[32,-35]]){ctx.beginPath();ctx.arc(dot[0],dot[1],3,0,Math.PI*2);ctx.fill();}
    }
    ctx.restore();
  }
  function scribbleSky(color,alpha){ctx.strokeStyle=color;ctx.globalAlpha=alpha;ctx.lineWidth=8;ctx.lineCap='round';const shift=(-camera.y)*.08;for(let y=45;y<360;y+=48){ctx.beginPath();for(let x=-60;x<W+60;x+=60){const yy=y+shift+Math.sin((x+camera.x*.05)*.03+y)*10;if(x===-60)ctx.moveTo(x,yy);else ctx.lineTo(x,yy);}ctx.stroke();}ctx.globalAlpha=1;}
  function scribbleGrass(color, top=525){ctx.strokeStyle=color;ctx.lineWidth=7;ctx.globalAlpha=.42;for(let y=top;y<H+20;y+=34){ctx.beginPath();for(let x=-30;x<W+40;x+=38){const yy=y+Math.sin((x+camera.x*.08)*.07+y)*8;if(x===-30)ctx.moveTo(x,yy);else ctx.lineTo(x,yy);}ctx.stroke();}ctx.globalAlpha=1;}
  function drawClouds(parallax,dark=false,pyFactor=.2){const yShift=(-camera.y)*pyFactor;for(let i=0;i<8;i++){const x=((i*230-parallax)%1600+1600)%1600-120,y=70+(i%3)*78+yShift;ctx.fillStyle=dark?'rgba(39,53,68,.72)':'rgba(255,255,255,.72)';ctx.beginPath();ctx.arc(x,y,35,0,Math.PI*2);ctx.arc(x+38,y-13,46,0,Math.PI*2);ctx.arc(x+83,y,32,0,Math.PI*2);ctx.fill();}}

  function drawPlatforms(){
    const all=[...level.platforms.map(p=>({x:p[0],y:p[1],w:p[2],h:p[3]})),...movingPlatforms];
    all.forEach((p,i)=>{
      const platColors={moon:'#c5ceda',neon:'#313551',castle:'#6a5a62',ocean:'#f6e3b4',volcano:'#6a4036',candy:'#ffe4f4',haunted:'#4a4158',jungle:'#d7e2a4',cosmos:'#3a4470',shoebox:'#f3e0b8',garden:'#e7ffd4',ice:'#f7fbff',parade:'#ffe4c4',clockwork:'#f1c78b',crystal:'#7b83b7',observatory:'#625e9b'};
      ctx.fillStyle=platColors[level.bg]||'#f2efe5';
      roundRect(ctx,p.x,p.y,p.w,p.h,10);ctx.fill();ctx.strokeStyle=COLORS.ink;ctx.lineWidth=5;ctx.stroke();
      ctx.strokeStyle=i%2?COLORS.blue:COLORS.green;ctx.globalAlpha=.35;ctx.lineWidth=4;for(let xx=p.x+10;xx<p.x+p.w-10;xx+=38){ctx.beginPath();ctx.moveTo(xx,p.y+8);ctx.lineTo(xx+18,p.y+p.h-8);ctx.stroke();}ctx.globalAlpha=1;
      drawPlatformMotif(p,i);
    });
  }
  function drawPlatformMotif(p,i){
    const bg=level.bg, top=p.y, edge=Math.min(p.h,25);
    ctx.save();ctx.beginPath();roundRect(ctx,p.x,p.y,p.w,p.h,10);ctx.clip();
    if(bg==='ocean'){
      ctx.fillStyle='#9f6c43';ctx.fillRect(p.x,top+5,p.w,edge-5);
      ctx.strokeStyle='#f8d9a4';ctx.lineWidth=3;for(let x=p.x+24;x<p.x+p.w;x+=54){ctx.beginPath();ctx.moveTo(x,top+6);ctx.lineTo(x,top+edge);ctx.stroke();}
      ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(p.x+8,top+4);ctx.lineTo(p.x+p.w-8,top+4);ctx.stroke();
    }else if(bg==='volcano'){
      ctx.fillStyle='#38222a';ctx.fillRect(p.x,top,p.w,edge);
      ctx.strokeStyle='#ff7842';ctx.lineWidth=3;for(let x=p.x+26;x<p.x+p.w;x+=78){ctx.beginPath();ctx.moveTo(x,top+edge);ctx.lineTo(x+12,top+8);ctx.lineTo(x+35,top+14);ctx.stroke();}
    }else if(bg==='candy'){
      ctx.fillStyle='#fff8fb';ctx.fillRect(p.x,top,p.w,12);
      ctx.fillStyle=COLORS.pink;for(let x=p.x+20;x<p.x+p.w;x+=60){ctx.beginPath();ctx.arc(x,top+12,7,0,Math.PI*2);ctx.fill();}
    }else if(bg==='shoebox'){
      ctx.fillStyle='#d5a167';ctx.fillRect(p.x,top,p.w,edge);
      ctx.strokeStyle='#8e5d39';ctx.lineWidth=3;ctx.strokeRect(p.x+8,top+7,p.w-16,Math.max(8,p.h-14));
      ctx.fillStyle='#fff4db';for(let x=p.x+35;x<p.x+p.w;x+=110)ctx.fillRect(x,top+5,28,9);
    }else if(bg==='garden'||bg==='jungle'){
      ctx.fillStyle=bg==='garden'?'#6abf61':'#427e39';ctx.fillRect(p.x,top,p.w,12);
      ctx.strokeStyle=bg==='garden'?'#fff2a7':'#bde683';ctx.lineWidth=3;
      for(let x=p.x+22;x<p.x+p.w;x+=58){ctx.beginPath();ctx.moveTo(x,top+10);ctx.quadraticCurveTo(x+15,top+27,x+29,top+7);ctx.stroke();}
    }else if(bg==='ice'){
      ctx.fillStyle='#d9f7ff';ctx.fillRect(p.x,top,p.w,edge);
      ctx.strokeStyle='#fff';ctx.lineWidth=3;for(let x=p.x+20;x<p.x+p.w;x+=70){ctx.beginPath();ctx.moveTo(x,top+5);ctx.lineTo(x+16,top+edge);ctx.lineTo(x+32,top+12);ctx.stroke();}
    }else if(bg==='neon'){
      ctx.strokeStyle=i%2?COLORS.pink:COLORS.cyan;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(p.x+8,top+6);ctx.lineTo(p.x+p.w-8,top+6);ctx.stroke();
    }else if(bg==='moon'||bg==='cosmos'){
      ctx.fillStyle='rgba(255,255,255,.17)';for(let x=p.x+24;x<p.x+p.w;x+=74){ctx.beginPath();ctx.ellipse(x,top+11,10,4,0,0,Math.PI*2);ctx.fill();}
    }else if(bg==='parade'){
      for(let x=p.x+12,j=0;x<p.x+p.w;x+=30,j++){ctx.fillStyle=[COLORS.red,COLORS.yellow,COLORS.blue,COLORS.green][j%4];ctx.beginPath();ctx.moveTo(x,top+3);ctx.lineTo(x+20,top+3);ctx.lineTo(x+10,top+18);ctx.fill();}
    }else if(bg==='clockwork'){
      ctx.strokeStyle='#8d5a56';ctx.lineWidth=3;for(let x=p.x+25;x<p.x+p.w;x+=65){ctx.beginPath();ctx.arc(x,top+12,8,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#c27c58';ctx.beginPath();ctx.arc(x,top+12,2,0,Math.PI*2);ctx.fill();}
    }else if(bg==='crystal'||bg==='observatory'){
      ctx.fillStyle=bg==='crystal'?'#a4e2f5':'#e2c6ff';for(let x=p.x+18;x<p.x+p.w;x+=64){ctx.beginPath();ctx.moveTo(x,top+20);ctx.lineTo(x+12,top+3);ctx.lineTo(x+24,top+20);ctx.fill();}
    }
    ctx.restore();
  }
  function drawHazards(){
    const lava=level.bg==='volcano', ink=level.bg==='ocean'||level.bg==='cosmos';
    for(const h of level.hazards||[]){
      if(level.bg==='ocean'||level.bg==='volcano'||level.bg==='candy'||level.bg==='jungle'||level.bg==='ice'){
        const fill=level.bg==='ocean'?'#268fbd':level.bg==='volcano'?'#ff6330':level.bg==='candy'?'#e758a7':level.bg==='jungle'?'#326da0':'#a0d7ed';
        ctx.fillStyle=fill;ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;
        ctx.beginPath();ctx.moveTo(h[0],h[1]+h[3]);ctx.lineTo(h[0],h[1]+8);
        for(let x=h[0];x<h[0]+h[2];x+=18)ctx.quadraticCurveTo(x+9,h[1]-3+Math.sin(elapsed*.01+x)*3,x+18,h[1]+8);
        ctx.lineTo(h[0]+h[2],h[1]+h[3]);ctx.closePath();ctx.fill();ctx.stroke();
        continue;
      }
      ctx.fillStyle=lava?'#ff5a24':ink?'#1d3348':'#d9d9d9'; ctx.strokeStyle=lava?'#7a1c10':COLORS.ink; ctx.lineWidth=3;
      for(let x=h[0];x<h[0]+h[2];x+=24){ctx.beginPath();ctx.moveTo(x,h[1]+h[3]);ctx.lineTo(x+12,h[1]);ctx.lineTo(x+24,h[1]+h[3]);ctx.closePath();ctx.fill();ctx.stroke();}
      if(lava){ctx.fillStyle='rgba(255,180,40,.45)';ctx.fillRect(h[0],h[1]+h[3]-6,h[2],8);}
    }
  }
  function trapActive(trap){
    return trap[0]==='swing' || ((elapsed+trap[6])%trap[5])<trap[5]*.52;
  }
  function trapBox(trap){
    if(trap[0]==='pulse') return {x:trap[1],y:trap[2],w:trap[3],h:trap[4]};
    const angle=Math.sin((elapsed+trap[5])*Math.PI*2/trap[4])*.9;
    return {x:trap[1]+Math.sin(angle)*trap[3]-26,y:trap[2]+Math.cos(angle)*trap[3]-26,w:52,h:52};
  }
  function drawTraps(){
    for(const trap of level.traps||[]){
      const active=trapActive(trap);
      ctx.save();
      if(trap[0]==='pulse'){
        const [,,y,w,h]=trap,x=trap[1];
        ctx.fillStyle='#35374c';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=4;
        roundRect(ctx,x-7,y-16,w+14,20,6);ctx.fill();ctx.stroke();
        roundRect(ctx,x-7,y+h-4,w+14,20,6);ctx.fill();ctx.stroke();
        ctx.fillStyle=active?'rgba(255,96,177,.48)':'rgba(147,234,255,.2)';ctx.fillRect(x,y,w,h);
        ctx.strokeStyle=active?'#ff62ae':'#83def3';ctx.lineWidth=active?7:3;ctx.setLineDash(active?[]:[8,9]);
        ctx.beginPath();ctx.moveTo(x+w/2,y+3);ctx.lineTo(x+w/2,y+h-3);ctx.stroke();ctx.setLineDash([]);
        ctx.fillStyle=active?'#ff90ca':'#9ceaff';ctx.beginPath();ctx.arc(x+w/2,y-9,5,0,Math.PI*2);ctx.fill();
      }else{
        const box=trapBox(trap),cx=box.x+box.w/2,cy=box.y+box.h/2;
        ctx.strokeStyle='#b4a4c5';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(trap[1],trap[2]);ctx.lineTo(cx,cy);ctx.stroke();
        ctx.fillStyle='#e9a35e';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=4;ctx.beginPath();ctx.arc(cx,cy,25,0,Math.PI*2);ctx.fill();ctx.stroke();
        ctx.fillStyle='#fff0bb';ctx.beginPath();ctx.arc(cx-7,cy-7,7,0,Math.PI*2);ctx.fill();
      }
      ctx.restore();
    }
  }
  function drawCheckpoints(){
    (level.checkpoints||[]).forEach((mark,i)=>{
      const reached=player.checkpointIndex>=i;
      ctx.save();ctx.translate(mark.x,mark.y);
      ctx.strokeStyle=COLORS.ink;ctx.lineWidth=4;ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(0,-4);ctx.lineTo(0,-96);ctx.stroke();
      ctx.fillStyle=reached?COLORS.green:COLORS.yellow;
      ctx.beginPath();ctx.moveTo(2,-94);ctx.quadraticCurveTo(24,-104,46,-91);ctx.lineTo(46,-62);ctx.quadraticCurveTo(24,-74,2,-65);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle=COLORS.ink;ctx.font='900 24px system-ui';ctx.textAlign='center';
      ctx.fillText(reached?'✓':'★',25,-72);ctx.textAlign='left';
      ctx.restore();
    });
  }
  function drawSwitches(){
    const symbols={sign:'✦',lantern:'✧',bell:'♪',stamp:'S'};
    for(const mark of switches){
      const pulse=1+Math.sin(elapsed*.008+mark.x)*.06;
      ctx.save();ctx.translate(mark.x,mark.y);ctx.scale(pulse,pulse);
      ctx.fillStyle=mark.on?'#ffe36a':'#f7f2e4';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=4;
      if(mark.kind==='lantern'){ctx.beginPath();ctx.moveTo(-17,-24);ctx.lineTo(17,-24);ctx.lineTo(20,20);ctx.lineTo(-20,20);ctx.closePath();}
      else if(mark.kind==='bell'){ctx.beginPath();ctx.arc(0,0,25,Math.PI,0);ctx.lineTo(22,22);ctx.lineTo(-22,22);ctx.closePath();}
      else roundRect(ctx,-27,-27,54,54,9);
      ctx.fill();ctx.stroke();
      ctx.fillStyle=mark.on?COLORS.orange:'#8c9095';ctx.font='900 27px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(mark.on?'✓':symbols[mark.kind],0,1);ctx.textAlign='left';ctx.textBaseline='alphabetic';
      if(mark.on){ctx.strokeStyle='rgba(255,211,53,.6)';ctx.lineWidth=5;ctx.beginPath();ctx.arc(0,0,36,0,Math.PI*2);ctx.stroke();}
      ctx.restore();
    }
  }
  function drawSplatters(){
    for (const s of splatters) {
      if(s.kind==='glitter'){
        ctx.save();ctx.globalAlpha=Math.max(.08,s.life/s.max)*.72;
        for(let i=0;i<16;i++){const a=i*Math.PI/8+elapsed*.004;const radius=s.r*(.28+(i%4)*.19);ctx.fillStyle=[COLORS.pink,COLORS.yellow,COLORS.cyan,'#fff'][i%4];starPath(ctx,s.x+Math.cos(a)*radius,s.y+Math.sin(a)*radius,4,7,3);ctx.fill();}
        ctx.restore();continue;
      }
      ctx.save(); ctx.globalAlpha=Math.max(.15,s.life/s.max)*.8; ctx.fillStyle=s.color; ctx.beginPath(); ctx.ellipse(s.x,s.y,s.r,s.r*.42,0,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='#fff'; ctx.globalAlpha*=.35; ctx.beginPath(); ctx.ellipse(s.x-8,s.y-2,s.r*.3,s.r*.12,0,0,Math.PI*2); ctx.fill(); ctx.restore();
    }
  }
  function drawZones(){for(const z of level.zones||[]){
    if(z[0]==='antigrav'){ctx.fillStyle='rgba(95,225,241,.11)';ctx.fillRect(z[1],z[2],z[3],z[4]);ctx.strokeStyle='rgba(95,225,241,.36)';ctx.lineWidth=4;ctx.setLineDash([14,12]);ctx.strokeRect(z[1],z[2],z[3],z[4]);ctx.setLineDash([]);ctx.fillStyle='rgba(255,255,255,.7)';ctx.font='900 22px system-ui';ctx.fillText('ANTI-GRAVITY',z[1]+18,z[2]+32);}
    if(z[0]==='boost'){ctx.fillStyle='rgba(255,92,168,.12)';ctx.fillRect(z[1],z[2],z[3],z[4]);ctx.strokeStyle='rgba(255,92,168,.5)';ctx.lineWidth=5;for(let x=z[1]+20;x<z[1]+z[3];x+=70){ctx.beginPath();ctx.moveTo(x,z[2]+z[4]/2);ctx.lineTo(x+35,z[2]+20);ctx.lineTo(x+35,z[2]+z[4]-20);ctx.closePath();ctx.stroke();}}
    if(z[0]==='updraft'){ctx.fillStyle='rgba(255,255,255,.08)';ctx.fillRect(z[1],z[2],z[3],z[4]);ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=4;const drift=(elapsed*.12)%40;for(let y=z[2]+20+drift;y<z[2]+z[4];y+=40){ctx.beginPath();ctx.moveTo(z[1]+z[3]/2-16,y);ctx.lineTo(z[1]+z[3]/2,y-18);ctx.lineTo(z[1]+z[3]/2+16,y);ctx.stroke();}}
    if(z[0]==='spring'){ctx.strokeStyle=COLORS.yellow;ctx.lineWidth=4;ctx.beginPath();const x=z[1]+z[3]/2,top=z[2]+8;ctx.moveTo(x-16,z[2]+z[4]);for(let i=0;i<4;i++){ctx.lineTo(x+(i%2?16:-16), z[2]+z[4]-i*8);}ctx.lineTo(x,top);ctx.stroke();ctx.fillStyle=COLORS.red;ctx.beginPath();ctx.arc(x,top,7,0,Math.PI*2);ctx.fill();}
    if(['current','sticky','gust','pollen','slick'].includes(z[0])){
      const colors={current:'#54c9e8',sticky:'#ed78bd',gust:'#ffe7a9',pollen:'#ffe56a',slick:'#c5f2ff'};
      ctx.save();ctx.fillStyle=colors[z[0]];ctx.globalAlpha=.18;ctx.fillRect(z[1],z[2],z[3],z[4]);ctx.globalAlpha=.65;ctx.strokeStyle=colors[z[0]];ctx.lineWidth=4;ctx.strokeRect(z[1]+2,z[2]+2,z[3]-4,z[4]-4);
      ctx.font='900 18px system-ui';ctx.fillStyle=z[0]==='sticky'?'#a33271':'#24506c';ctx.fillText(({current:'CURRENT',sticky:'STICKY SYRUP',gust:'PAPER GUST',pollen:'POLLEN',slick:'SLIPPERY ICE'})[z[0]],z[1]+12,z[2]+27);
      for(let x=z[1]+35;x<z[1]+z[3];x+=62){ctx.beginPath();ctx.fillStyle=colors[z[0]];ctx.arc(x,z[2]+z[4]-23,7+Math.sin(elapsed*.01+x)*2,0,Math.PI*2);ctx.fill();}
      ctx.restore();
    }
  }}

  function drawPickups(){
    pickups.forEach(p=>{if(p.collected)return;const y=p.y+Math.sin((elapsed*.005)+(p.x*.01))*7;ctx.save();ctx.translate(p.x,y);
      if(p.type==='crayon'){ctx.rotate(-.12);ctx.fillStyle=p.color;roundRect(ctx,-8,-25,16,38,4);ctx.fill();ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.stroke();ctx.beginPath();ctx.moveTo(-8,-25);ctx.lineTo(0,-39);ctx.lineTo(8,-25);ctx.closePath();ctx.fill();ctx.stroke();}
      else if(p.type==='fuel'){ctx.fillStyle=COLORS.orange;roundRect(ctx,-18,-24,36,48,8);ctx.fill();ctx.strokeStyle=COLORS.ink;ctx.lineWidth=4;ctx.stroke();ctx.fillStyle='#fff';ctx.font='900 20px system-ui';ctx.fillText('T',-6,8);}
      else if(p.type==='shield'){ctx.strokeStyle=COLORS.cyan;ctx.lineWidth=6;ctx.globalAlpha=.8;ctx.beginPath();ctx.arc(0,0,25,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=.25;ctx.fillStyle=COLORS.cyan;ctx.fill();ctx.globalAlpha=1;}
      else if(p.type==='weapon'){
        const w=WEAPONS.find(w=>w.id===p.value);
        ctx.fillStyle=p.value==='crayon'?'#ffe36a':'#fff';
        roundRect(ctx,-26,-26,52,52,14);ctx.fill();ctx.strokeStyle=COLORS.ink;ctx.lineWidth=4;ctx.stroke();
        const painted=RENDERED_WEAPONS.has(p.value)&&artImage(`weapon-${p.value}`);
        if(painted)ctx.drawImage(painted,-23,-23,46,46);
        else if(p.value==='crayon'){ctx.save();ctx.scale(.7,.7);drawCrayonBoomerang();ctx.restore();}
        else {ctx.font='30px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(w?.icon||'✦',0,2);ctx.textAlign='left';ctx.textBaseline='alphabetic';}
      }
      ctx.restore();
    });
  }

  function drawEnemies(){
    enemies.forEach(e=>{if(!e.alive)return;ctx.save();ctx.translate(e.x,e.y);
      const renderedEnemy=ART_ENEMIES[e.type]&&artImage(`enemy-${e.type}`);
      if(renderedEnemy){ctx.drawImage(renderedEnemy,...ART_ENEMIES[e.type]);}
      else if(e.type==='slime'){ctx.fillStyle='#33383f';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-30,0);ctx.quadraticCurveTo(-38,-42,0,-48);ctx.quadraticCurveTo(40,-43,30,0);ctx.closePath();ctx.fill();ctx.stroke();drawEyes(-10,-20,10,-20,4);}
      else if(e.type==='hopper'){ctx.fillStyle='#4c3658';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,-25,28,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(-16,-2);ctx.lineTo(-24,15);ctx.moveTo(16,-2);ctx.lineTo(24,15);ctx.stroke();drawEyes(-9,-30,10,-30,4);}
      else if(e.type==='flyer'){ctx.fillStyle='#d9d9df';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-37,-10);ctx.lineTo(36,-28);ctx.lineTo(9,8);ctx.lineTo(-3,-8);ctx.closePath();ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(-3,-8);ctx.lineTo(25,-13);ctx.stroke();}
      else if(e.type==='turret'){ctx.fillStyle='#727981';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=5;roundRect(ctx,-28,-48,56,48,8);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(0,-48);ctx.lineTo(player.x>e.x?38:-38,-68);ctx.stroke();ctx.fillStyle=COLORS.red;ctx.beginPath();ctx.arc(0,-26,7,0,Math.PI*2);ctx.fill();}
      else if(e.type==='eraser'){ctx.fillStyle='#f29aab';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=5;roundRect(ctx,-34,-52,68,52,10);ctx.fill();ctx.stroke();ctx.fillStyle='#f2e6d9';ctx.fillRect(-34,-14,68,14);ctx.fillStyle=COLORS.ink;ctx.fillRect(-20,-38,8,8);ctx.fillRect(12,-38,8,8);}
      else if(e.type==='bee'){const wing=Math.sin(elapsed*.04)*.4;ctx.fillStyle='rgba(200,230,255,.7)';ctx.beginPath();ctx.ellipse(-8,-28,10,6,wing,0,Math.PI*2);ctx.ellipse(10,-28,10,6,-wing,0,Math.PI*2);ctx.fill();ctx.fillStyle=COLORS.yellow;ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(0,-16,16,18,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.strokeStyle='#20252b';ctx.beginPath();ctx.moveTo(-10,-20);ctx.lineTo(10,-12);ctx.moveTo(-10,-12);ctx.lineTo(10,-4);ctx.stroke();ctx.fillStyle=COLORS.ink;ctx.beginPath();ctx.moveTo(0,-2);ctx.lineTo(-4,8);ctx.lineTo(4,8);ctx.fill();drawEyes(-6,-20,6,-20,2);}
      else if(e.type==='ghost'){ctx.globalAlpha=.82;ctx.fillStyle='#f7f4ff';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,-28,22,Math.PI,0);ctx.lineTo(22,-4);ctx.lineTo(12,4);ctx.lineTo(4,-6);ctx.lineTo(-4,4);ctx.lineTo(-12,-6);ctx.lineTo(-22,-4);ctx.closePath();ctx.fill();ctx.stroke();ctx.globalAlpha=1;drawEyes(-8,-30,8,-30,3);}
      else if(e.type==='crab'){ctx.fillStyle='#e25b4a';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=4;ctx.beginPath();ctx.ellipse(0,-16,28,16,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(-20,-16);ctx.lineTo(-36,-28);ctx.lineTo(-24,-8);ctx.moveTo(20,-16);ctx.lineTo(36,-28);ctx.lineTo(24,-8);ctx.stroke();ctx.strokeStyle=COLORS.ink;ctx.beginPath();ctx.moveTo(-8,-28);ctx.lineTo(-8,-40);ctx.moveTo(8,-28);ctx.lineTo(8,-40);ctx.stroke();drawEyes(-8,-42,8,-42,3);}
      else if(e.type==='roller'){ctx.rotate(e.spin||0);ctx.fillStyle='#5b6470';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,-18,20,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.strokeStyle=COLORS.yellow;ctx.beginPath();ctx.arc(0,-18,8,0,Math.PI*1.4);ctx.stroke();}
      else if(e.type==='bat'){const flap=Math.sin(elapsed*.03+e.phase)*8;ctx.fillStyle='#2c2438';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-8,-16);ctx.lineTo(-28,-28+flap);ctx.lineTo(-16,-8);ctx.lineTo(0,-18);ctx.lineTo(16,-8);ctx.lineTo(28,-28-flap);ctx.lineTo(8,-16);ctx.closePath();ctx.fill();ctx.stroke();drawEyes(-4,-18,5,-18,2);}
      else if(e.type==='jelly'){ctx.globalAlpha=.85;ctx.fillStyle='#7cf0e4';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,-28,22,Math.PI,0);ctx.lineTo(20,-8);ctx.quadraticCurveTo(0,-2,-20,-8);ctx.closePath();ctx.fill();ctx.stroke();ctx.strokeStyle='rgba(32,37,43,.7)';for(let i=-2;i<=2;i++){ctx.beginPath();ctx.moveTo(i*8,-8);ctx.quadraticCurveTo(i*8+4,6,i*8,-2+Math.sin(elapsed*.01+i)*8);ctx.stroke();}ctx.globalAlpha=1;drawEyes(-7,-30,7,-30,3);}
      else if(e.type==='bomber'){ctx.fillStyle='#2a2e34';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,-22,20,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.strokeStyle=COLORS.orange;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(6,-40);ctx.quadraticCurveTo(16,-52,8,-58);ctx.stroke();ctx.fillStyle=COLORS.yellow;ctx.beginPath();ctx.arc(8,-58,4,0,Math.PI*2);ctx.fill();drawEyes(-6,-24,6,-24,2);ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-10,-4);ctx.lineTo(-16,6);ctx.moveTo(10,-4);ctx.lineTo(16,6);ctx.stroke();}
      else if(e.type==='squid'){ctx.fillStyle='#8a66bf';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-27,-30);ctx.quadraticCurveTo(-22,-62,0,-64);ctx.quadraticCurveTo(24,-62,28,-30);ctx.quadraticCurveTo(18,-16,-27,-30);ctx.closePath();ctx.fill();ctx.stroke();ctx.strokeStyle='#58417d';ctx.lineWidth=5;for(let i=-2;i<=2;i++){ctx.beginPath();ctx.moveTo(i*9,-24);ctx.quadraticCurveTo(i*12+Math.sin(elapsed*.02+i)*8,0,i*11,7);ctx.stroke();}drawEyes(-9,-42,9,-42,3);}
      else if(e.type==='ember'){ctx.fillStyle=COLORS.orange;ctx.strokeStyle=COLORS.ink;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-19,-5);ctx.quadraticCurveTo(-30,-25,-10,-39);ctx.lineTo(-4,-56);ctx.lineTo(7,-39);ctx.quadraticCurveTo(31,-18,19,-4);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle=COLORS.yellow;ctx.beginPath();ctx.moveTo(-9,-4);ctx.quadraticCurveTo(-16,-25,1,-37);ctx.quadraticCurveTo(16,-20,10,-4);ctx.closePath();ctx.fill();drawEyes(-7,-20,7,-20,2);}
      else if(e.type==='taffy'){ctx.fillStyle='#ff8ac6';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=4;roundRect(ctx,-28,-42,56,38,16);ctx.fill();ctx.stroke();ctx.fillStyle='#f8d7eb';for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(side*24,-35);ctx.lineTo(side*40,-46);ctx.lineTo(side*39,-2);ctx.lineTo(side*24,-11);ctx.closePath();ctx.fill();ctx.stroke();}ctx.strokeStyle='#fff';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-18,-18);ctx.lineTo(18,-31);ctx.stroke();drawEyes(-8,-25,8,-25,2);}
      else if(e.type==='vine'){ctx.strokeStyle='#316c35';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(0,-140);ctx.quadraticCurveTo(26,-100,0,-53);ctx.stroke();ctx.fillStyle='#5fbf61';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(0,-28,24,27,0,0,Math.PI*2);ctx.fill();ctx.stroke();for(const side of [-1,1]){ctx.fillStyle='#3c9a4a';ctx.beginPath();ctx.ellipse(side*23,-60,18,8,side*.5,0,Math.PI*2);ctx.fill();ctx.stroke();}drawEyes(-8,-28,8,-28,2);}
      else if(e.type==='lace'){ctx.strokeStyle='#425990';ctx.lineWidth=12;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-34,-13);ctx.bezierCurveTo(-20,-38,-5,4,9,-25);ctx.quadraticCurveTo(24,-42,34,-13);ctx.stroke();ctx.strokeStyle=COLORS.ink;ctx.lineWidth=2;ctx.stroke();ctx.fillStyle=COLORS.yellow;for(const side of [-1,1]){roundRect(ctx,side*33-5,-19,10,15,3);ctx.fill();ctx.stroke();}drawEyes(-8,-23,8,-23,2);}
      else if(e.type==='snowman'){ctx.fillStyle='#f7fdff';ctx.strokeStyle='#40647b';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,-20,23,0,Math.PI*2);ctx.arc(0,-52,17,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle=COLORS.blue;roundRect(ctx,-20,-43,40,8,3);ctx.fill();ctx.fillStyle=COLORS.orange;ctx.beginPath();ctx.moveTo(0,-52);ctx.lineTo(24,-47);ctx.lineTo(0,-46);ctx.fill();drawEyes(-7,-56,7,-56,2);}
      else if(e.type==='gear'){ctx.save();ctx.translate(0,-27);ctx.rotate(e.spin||0);ctx.fillStyle='#cc855a';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;for(let n=0;n<10;n++){ctx.rotate(Math.PI/5);ctx.fillRect(-5,-29,10,12);}ctx.beginPath();ctx.arc(0,0,23,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#f8da9b';ctx.beginPath();ctx.arc(0,0,11,0,Math.PI*2);ctx.fill();ctx.restore();drawEyes(-8,-29,8,-29,2);}
      else if(e.type==='moth'){const flap=Math.sin(elapsed*.025+e.phase)*.55;ctx.fillStyle='rgba(255,232,180,.85)';ctx.strokeStyle='#604b7a';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(-15,-22,18,12,flap,0,Math.PI*2);ctx.ellipse(15,-22,18,12,-flap,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#8b71a3';ctx.beginPath();ctx.ellipse(0,-18,9,22,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.strokeStyle='#604b7a';ctx.beginPath();ctx.moveTo(-3,-37);ctx.lineTo(-10,-48);ctx.moveTo(3,-37);ctx.lineTo(10,-48);ctx.stroke();drawEyes(-4,-24,5,-24,2);}
      else if(e.type==='shard'){ctx.fillStyle='#8be4f7';ctx.strokeStyle='#344670';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-22,-3);ctx.lineTo(-14,-42);ctx.lineTo(0,-68);ctx.lineTo(20,-38);ctx.lineTo(25,-3);ctx.closePath();ctx.fill();ctx.stroke();ctx.strokeStyle='#e7fbff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,-68);ctx.lineTo(2,-15);ctx.lineTo(20,-38);ctx.stroke();drawEyes(-8,-26,9,-26,2);}
      if(e.stun>0){ctx.strokeStyle=COLORS.cyan;ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,-32,42,0,Math.PI*2);ctx.stroke();}
      if(e.freeze>0){ctx.fillStyle='rgba(171,236,255,.33)';ctx.strokeStyle='#d9f8ff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-36,-5);ctx.lineTo(-42,-41);ctx.lineTo(-17,-64);ctx.lineTo(20,-61);ctx.lineTo(43,-35);ctx.lineTo(34,2);ctx.closePath();ctx.fill();ctx.stroke();}
      ctx.restore();
    });
    if(boss&&boss.alive)drawBoss();
  }

  function drawEyes(x1,y1,x2,y2,r){ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x1,y1,r+3,0,Math.PI*2);ctx.arc(x2,y2,r+3,0,Math.PI*2);ctx.fill();ctx.fillStyle='#15191d';ctx.beginPath();ctx.arc(x1+1,y1+1,r,0,Math.PI*2);ctx.arc(x2+1,y2+1,r,0,Math.PI*2);ctx.fill();}
  function drawBoss(){
    ctx.save(); ctx.translate(boss.x,boss.y);
    if (boss.type==='prism') {
      ctx.save();ctx.rotate(elapsed*.00045);ctx.strokeStyle='rgba(196,230,255,.65)';ctx.lineWidth=7;ctx.beginPath();ctx.ellipse(0,0,120,50,0,0,Math.PI*2);ctx.stroke();ctx.restore();
      ctx.fillStyle='#a8dcf5';ctx.strokeStyle='#25375e';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(0,-84);ctx.lineTo(74,-12);ctx.lineTo(45,77);ctx.lineTo(-45,77);ctx.lineTo(-74,-12);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.strokeStyle='#eefbff';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(0,-84);ctx.lineTo(0,75);ctx.moveTo(-74,-12);ctx.lineTo(0,14);ctx.lineTo(74,-12);ctx.stroke();
      ctx.fillStyle='#554890';ctx.beginPath();ctx.arc(0,-12,30,0,Math.PI*2);ctx.fill();drawEyes(-13,-16,13,-16,6);
    } else if (boss.type==='moon') {
      ctx.strokeStyle='rgba(255,120,160,.45)'; ctx.lineWidth=6; ctx.beginPath(); ctx.ellipse(0,0,120,36,elapsed*.002,0,Math.PI*2); ctx.stroke();
      ctx.fillStyle='#f4b7c8'; ctx.strokeStyle='#1a1218'; ctx.lineWidth=8; ctx.beginPath(); ctx.arc(0,0,78,0,Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.fillStyle='#fff6f8'; ctx.beginPath(); ctx.arc(-20,-16,16,0,Math.PI*2); ctx.arc(24,10,10,0,Math.PI*2); ctx.fill();
      drawEyes(-24,-8,26,-4,8);
      ctx.strokeStyle='#1a1218'; ctx.lineWidth=6; ctx.beginPath(); ctx.arc(0,24,26,.2,Math.PI-.2); ctx.stroke();
      ctx.fillStyle='#ff5d73'; ctx.font='900 18px system-ui'; ctx.textAlign='center'; ctx.fillText('ERASE',0,6); ctx.textAlign='left';
    } else if (boss.type==='wyrm') {
      const flap=Math.sin(elapsed*.02)*0.4;
      ctx.strokeStyle='rgba(255,140,60,.35)'; ctx.lineWidth=5;
      ctx.beginPath(); ctx.ellipse(-10,-6,70,24,flap*.2,0,Math.PI*2); ctx.stroke();
      ctx.fillStyle='#e23b3b'; ctx.strokeStyle=COLORS.ink; ctx.lineWidth=5;
      for (let i=0;i<5;i++){ctx.beginPath(); ctx.ellipse(-i*28, Math.sin(elapsed*.01+i)*.6, 22-i, 16-i, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke();}
      ctx.save(); ctx.translate(18,-8); ctx.rotate(-.6-flap);
      ctx.fillStyle=COLORS.orange;
      ctx.beginPath(); ctx.moveTo(0,0); ctx.quadraticCurveTo(30,-40,70,-10); ctx.quadraticCurveTo(36,-4,0,12); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      ctx.save(); ctx.translate(18,-8); ctx.scale(1,-1); ctx.rotate(-.6-flap);
      ctx.fillStyle=COLORS.yellow;
      ctx.beginPath(); ctx.moveTo(0,0); ctx.quadraticCurveTo(30,-40,70,-10); ctx.quadraticCurveTo(36,-4,0,12); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      drawEyes(8,-16,26,-14,5);
      ctx.fillStyle=COLORS.yellow; ctx.beginPath(); ctx.moveTo(30,-8); ctx.lineTo(48,-4); ctx.lineTo(30,0); ctx.closePath(); ctx.fill();
      ctx.fillStyle='#f3e2c0'; ctx.beginPath(); ctx.moveTo(4,-28); ctx.lineTo(-2,-48); ctx.lineTo(12,-26); ctx.fill();
    } else {
      ctx.fillStyle='#24272e'; ctx.strokeStyle='#11151a'; ctx.lineWidth=8; ctx.beginPath();
      for(let i=0;i<14;i++){const a=i/14*Math.PI*2,r=i%2?70:90;const x=Math.cos(a)*r,y=Math.sin(a)*r;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
      ctx.closePath(); ctx.fill(); ctx.stroke(); drawEyes(-28,-24,30,-24,9);
      ctx.strokeStyle='#fff'; ctx.lineWidth=6; ctx.beginPath(); ctx.arc(0,30,30,Math.PI*1.1,Math.PI*1.9); ctx.stroke();
    }
    if(boss.freeze>0){ctx.strokeStyle='#d9f8ff';ctx.lineWidth=9;ctx.beginPath();ctx.arc(0,0,96,0,Math.PI*2);ctx.stroke();}
    ctx.restore();
  }

  function drawCrayonBoomerang(){
    ctx.save();
    ctx.rotate(-.35);
    ctx.strokeStyle=COLORS.ink; ctx.lineWidth=3; ctx.lineJoin='round'; ctx.lineCap='round';
    ctx.fillStyle='#e23b3b';
    ctx.beginPath();
    ctx.moveTo(-36,-6);
    ctx.quadraticCurveTo(-18,6,-2,16);
    ctx.quadraticCurveTo(6,22,12,14);
    ctx.quadraticCurveTo(22,4,34,-18);
    ctx.quadraticCurveTo(24,-8,16,-2);
    ctx.quadraticCurveTo(8,6,2,8);
    ctx.quadraticCurveTo(-8,10,-16,2);
    ctx.quadraticCurveTo(-28,-4,-36,-6);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle='#fff4c8';
    ctx.beginPath();
    ctx.moveTo(10,8); ctx.quadraticCurveTo(18,0,24,-8); ctx.quadraticCurveTo(16,2,8,4); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawProjectiles(){
    for(const p of projectiles){
      ctx.save();ctx.translate(p.x,p.y);
      if(p.kind==='rainbow'){['#e84343','#f18c35','#f3d23b','#43a95d','#347ed4'].forEach((c,i)=>{ctx.strokeStyle=c;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-24,i*3-6);ctx.lineTo(18,i*3-6);ctx.stroke();});}
      else if(p.kind==='mech'){ctx.scale(Math.sign(p.vx)||1,1);ctx.fillStyle=COLORS.cyan;ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(0,0,22,10,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#fff';ctx.beginPath();ctx.ellipse(-5,0,8,4,0,0,Math.PI*2);ctx.fill();}
      else if(p.kind==='crayon'){ctx.rotate(Math.atan2(p.vy,p.vx)+(p.spin||0));ctx.scale(.8,.8);drawCrayonBoomerang();}
      else if(p.kind==='donut'){ctx.rotate(p.spin||0);drawDonut(p);}
      else if(p.kind==='beam'){ctx.rotate(Math.atan2(p.vy,p.vx));ctx.fillStyle='#ff5a4a';ctx.fillRect(0,-4,36,8);ctx.fillStyle='#ffe36a';ctx.fillRect(6,-2,22,4);}
      else if(p.kind==='bubble'){ctx.fillStyle='rgba(92,228,231,.2)';ctx.strokeStyle=COLORS.cyan;ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,p.r,0,Math.PI*2);ctx.fill();ctx.stroke();}
      else if(p.kind==='star'){ctx.fillStyle=COLORS.yellow;ctx.strokeStyle=COLORS.ink;ctx.lineWidth=2;starPath(ctx,0,0,5,p.r,p.r*.45);ctx.fill();ctx.stroke();}
      else if(p.kind==='confetti'){ctx.rotate(p.spin||0);ctx.fillStyle=p.color||COLORS.pink;ctx.strokeStyle=COLORS.ink;ctx.lineWidth=1.5;ctx.fillRect(-5,-3,10,6);ctx.strokeRect(-5,-3,10,6);}
      else if(p.kind==='banana'){ctx.rotate(p.spin||0);ctx.strokeStyle=COLORS.ink;ctx.lineWidth=4;ctx.fillStyle=COLORS.yellow;ctx.beginPath();ctx.arc(0,0,17,.15*Math.PI,1.25*Math.PI);ctx.arc(5,-1,10,1.2*Math.PI,.18*Math.PI,true);ctx.closePath();ctx.fill();ctx.stroke();}
      else if(p.kind==='rocket'){const a=Math.atan2(p.vy,p.vx);ctx.rotate(a);ctx.fillStyle='#fff';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(18,0);ctx.lineTo(-9,-10);ctx.lineTo(-4,0);ctx.lineTo(-9,10);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle=COLORS.orange;ctx.beginPath();ctx.moveTo(-8,-5);ctx.lineTo(-24,0);ctx.lineTo(-8,5);ctx.closePath();ctx.fill();}
      else if(p.kind==='vortex'){ctx.rotate(p.spin||0);for(let i=0;i<4;i++){ctx.strokeStyle=[COLORS.red,COLORS.yellow,COLORS.green,COLORS.blue][i];ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,0,Math.max(6,p.r-i*6),i*.8,Math.PI*1.55+i*.8);ctx.stroke();}}
      else if(p.kind==='chicken'){ctx.rotate(Math.sin(p.spin||0)*.2);ctx.fillStyle='#fff';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(0,0,16,12,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.beginPath();ctx.arc(11,-10,8,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle=COLORS.red;ctx.beginPath();ctx.arc(10,-19,4,0,Math.PI*2);ctx.fill();ctx.fillStyle=COLORS.orange;ctx.beginPath();ctx.moveTo(18,-10);ctx.lineTo(27,-7);ctx.lineTo(18,-4);ctx.closePath();ctx.fill();}
      else if(p.kind==='lightning'){ctx.strokeStyle=COLORS.yellow;ctx.lineWidth=5;ctx.lineCap='round';ctx.shadowColor=COLORS.yellow;ctx.shadowBlur=8;ctx.beginPath();ctx.moveTo(-22,0);ctx.lineTo(-10,-9);ctx.lineTo(-1,7);ctx.lineTo(8,-8);ctx.lineTo(22,0);ctx.stroke();ctx.shadowBlur=0;}
      else if(p.kind==='duck'){ctx.rotate(Math.sin(elapsed*.02+(p.phase||0))*.16);ctx.fillStyle='#f8df49';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=2.5;ctx.beginPath();ctx.ellipse(0,1,15,10,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.beginPath();ctx.arc(10,-7,7,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle=COLORS.orange;ctx.beginPath();ctx.moveTo(17,-7);ctx.lineTo(25,-4);ctx.lineTo(17,-1);ctx.closePath();ctx.fill();}
      else if(p.kind==='unicorn'){const dir=Math.sign(p.vx)||1;ctx.scale(dir,1);ctx.globalAlpha=.92;['#e84343','#f18c35','#f3d23b','#43a95d','#347ed4','#8052a8'].forEach((c,i)=>{ctx.strokeStyle=c;ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(-90,i*7-17);ctx.lineTo(65,i*7-17);ctx.stroke();});ctx.fillStyle='#fff';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.beginPath();ctx.arc(70,0,15,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle=COLORS.purple;ctx.beginPath();ctx.moveTo(71,-14);ctx.lineTo(82,-34);ctx.lineTo(86,-10);ctx.closePath();ctx.fill();ctx.globalAlpha=1;}
      else if(p.kind==='meteor'){ctx.rotate(p.spin||0);ctx.fillStyle=COLORS.red;ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,p.r,0,Math.PI*2);ctx.fill();ctx.stroke();for(let i=0;i<6;i++){ctx.strokeStyle=[COLORS.orange,COLORS.yellow][i%2];ctx.lineWidth=5-i*.45;ctx.beginPath();ctx.moveTo(-p.vx*2-i*7,-p.vy*1.3+i*2);ctx.lineTo(-p.vx*5-i*12,-p.vy*2.2+i*3);ctx.stroke();}}
      else if(p.kind==='tornado'){ctx.rotate((p.spin||0)*.18);for(let i=0;i<5;i++){ctx.strokeStyle=[COLORS.ink,COLORS.blue,COLORS.purple,COLORS.cyan,COLORS.ink][i];ctx.lineWidth=4;ctx.beginPath();ctx.ellipse(0,i*7-16,p.r-i*5,9+i*2,0,0,Math.PI*2);ctx.stroke();}}
      else if(p.kind==='disco'){ctx.rotate(p.spin||0);ctx.fillStyle='#dfe7f3';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,p.r,0,Math.PI*2);ctx.fill();ctx.stroke();for(let yy=-12;yy<=12;yy+=8){for(let xx=-12;xx<=12;xx+=8){if(xx*xx+yy*yy<p.r*p.r*.72){ctx.fillStyle=[COLORS.pink,COLORS.cyan,COLORS.yellow,COLORS.purple][((xx+yy)/8+20)%4|0];ctx.fillRect(xx-2,yy-2,4,4);}}}ctx.globalAlpha=.32;for(let i=0;i<6;i++){ctx.strokeStyle=[COLORS.pink,COLORS.cyan,COLORS.yellow,COLORS.purple][i%4];ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(i*Math.PI/3)*75,Math.sin(i*Math.PI/3)*75);ctx.stroke();}ctx.globalAlpha=1;}
      else if(p.kind==='firework'){ctx.fillStyle=COLORS.red;ctx.strokeStyle=COLORS.ink;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(7,8);ctx.lineTo(-7,8);ctx.closePath();ctx.fill();ctx.stroke();ctx.strokeStyle=COLORS.orange;ctx.beginPath();ctx.moveTo(0,8);ctx.lineTo(0,18);ctx.stroke();}
      else if(p.kind==='gumball'){ctx.fillStyle=p.color||COLORS.pink;ctx.strokeStyle=COLORS.ink;ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,p.r,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='rgba(255,255,255,.7)';ctx.beginPath();ctx.arc(-2,-2,2,0,Math.PI*2);ctx.fill();}
      else if(p.kind==='melon'){ctx.fillStyle='#3aaa4e';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,p.r,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.strokeStyle='#ff5b7a';ctx.beginPath();ctx.moveTo(-8,-4);ctx.lineTo(8,4);ctx.moveTo(-4,6);ctx.lineTo(6,-6);ctx.stroke();}
      else if(p.kind==='slice'){ctx.rotate(Math.atan2(p.vy,p.vx));ctx.fillStyle='#ff5b7a';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-8,0);ctx.lineTo(8,-5);ctx.lineTo(8,5);ctx.closePath();ctx.fill();ctx.stroke();}
      else if(p.kind==='note'){ctx.fillStyle=COLORS.ink;ctx.font='900 22px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(['♩','♪','♫','♬'][(p.phase||0)%4],0,0);ctx.textAlign='left';ctx.textBaseline='alphabetic';}
      else if(p.kind==='yoyo'){ctx.rotate(p.spin||0);ctx.fillStyle=COLORS.red;ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,p.r,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.strokeStyle=COLORS.yellow;ctx.beginPath();ctx.arc(0,0,5,0,Math.PI*2);ctx.stroke();ctx.strokeStyle=COLORS.ink;ctx.beginPath();ctx.moveTo(-p.r,0);ctx.lineTo(-p.r-16,0);ctx.stroke();}
      else if(p.kind==='paint'){ctx.fillStyle=p.color||COLORS.pink;ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(0,0,14,10,.4,0,Math.PI*2);ctx.fill();ctx.stroke();}
      else if(p.kind==='magic'){ctx.rotate(elapsed*.02);ctx.fillStyle='#d7b3ff';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=2;starPath(ctx,0,0,5,p.r,p.r*.4);ctx.fill();ctx.stroke();ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(0,0,3,0,Math.PI*2);ctx.fill();}
      else if(p.kind==='flame'){ctx.fillStyle=p.color||COLORS.orange;ctx.beginPath();ctx.ellipse(0,0,p.r,p.r*.6,Math.atan2(p.vy,p.vx),0,Math.PI*2);ctx.fill();ctx.fillStyle=COLORS.yellow;ctx.beginPath();ctx.ellipse(-2,0,p.r*.45,p.r*.3,0,0,Math.PI*2);ctx.fill();}
      else if(p.kind==='cannon'){ctx.fillStyle='#2c3138';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,p.r,0,Math.PI*2);ctx.fill();ctx.stroke();}
      else if(p.kind==='sneaker'){ctx.rotate((p.spin||0)*.4);drawSideSneaker(0,0,1.05,'#f7f4ee','#347ed4');}
      else if(p.kind==='plane'){ctx.rotate(Math.atan2(p.vy,p.vx));drawPaperPlane();}
      else if(p.kind==='pop'){ctx.rotate((p.spin||0)*.15);drawPopsicle();}
      else if(p.kind==='horseshoe'){ctx.rotate((p.spin||0)*.5);drawHorseshoe();}
      else if(p.kind==='pizza'){ctx.rotate(p.spin||0);drawPizzaWheel();}
      else if(p.kind==='glitter'){ctx.fillStyle=COLORS.pink;ctx.strokeStyle=COLORS.ink;ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,10,0,Math.PI*2);ctx.fill();ctx.stroke();for(let i=0;i<6;i++){ctx.fillStyle=[COLORS.yellow,COLORS.cyan,'#fff',COLORS.purple][i%4];ctx.beginPath();ctx.arc(Math.cos(i)*14,Math.sin(i)*14,2.2,0,Math.PI*2);ctx.fill();}}
      else if(p.kind==='feather'){ctx.rotate(Math.atan2(p.vy,p.vx));drawOneFeather('#fff', COLORS.cyan);}
      else if(p.kind==='lollipop'){ctx.rotate(p.spin||0);drawLollipopHead();}
      else if(p.kind==='soup'){ctx.rotate((p.spin||0)*.25);ctx.fillStyle='#f8f6ed';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(0,4,17,9,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#f4ad52';ctx.beginPath();ctx.ellipse(0,0,14,6,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle=COLORS.green;for(const dot of [[-5,-1],[4,2]]){ctx.beginPath();ctx.arc(dot[0],dot[1],2,0,Math.PI*2);ctx.fill();}ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-5,-10);ctx.quadraticCurveTo(-9,-17,-5,-22);ctx.moveTo(4,-10);ctx.quadraticCurveTo(1,-17,5,-22);ctx.stroke();}
      else if(p.kind==='snow'){ctx.fillStyle='#fff';ctx.strokeStyle='#9fd0ea';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,p.r,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.strokeStyle='#d7f3ff';ctx.beginPath();ctx.moveTo(-6,0);ctx.lineTo(6,0);ctx.moveTo(0,-6);ctx.lineTo(0,6);ctx.stroke();}
      else if(p.kind==='sting'){ctx.rotate(Math.atan2(p.vy,p.vx));ctx.fillStyle=COLORS.yellow;ctx.strokeStyle=COLORS.ink;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(12,0);ctx.lineTo(-8,-5);ctx.lineTo(-8,5);ctx.closePath();ctx.fill();ctx.stroke();}
      else if(p.kind==='phoenix'){ctx.rotate(Math.atan2(p.vy,p.vx));ctx.fillStyle=COLORS.orange;ctx.beginPath();ctx.ellipse(0,0,22,10,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=COLORS.yellow;ctx.beginPath();ctx.ellipse(-2,0,10,5,0,0,Math.PI*2);ctx.fill();drawOneFeather('#ffe36a', COLORS.orange);}
      else if(p.kind==='glove'){ctx.rotate(Math.atan2(p.vy,p.vx));ctx.fillStyle='#e23b3b';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(0,0,14,11,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#f3d23b';ctx.fillRect(-4,-3,8,6);}
      else if(p.kind==='spark'){ctx.fillStyle=p.color||'#fff';ctx.beginPath();ctx.arc(0,0,p.r,0,Math.PI*2);ctx.fill();}
      ctx.restore();
    }
    for(const s of enemyShots){
      ctx.fillStyle=s.kind==='bomb'?'#2a2e34':s.kind==='zap'?COLORS.cyan:s.kind==='ink'?'#1a1c22':s.kind==='inkcloud'?COLORS.purple:s.kind==='ember'?COLORS.orange:s.kind==='syrup'?COLORS.pink:s.kind==='seed'?COLORS.green:s.kind==='snowball'?'#f7fdff':s.kind==='cog'?'#d6a067':s.kind==='glow'?'#ffe58b':s.kind==='crystal'?'#8be4f7':COLORS.purple;
      ctx.strokeStyle=s.kind==='zap'?COLORS.yellow:COLORS.ink; ctx.lineWidth=2;
      ctx.beginPath(); ctx.arc(s.x,s.y,s.r,0,Math.PI*2); ctx.fill(); ctx.stroke();
      if(s.kind==='bomb'){ctx.fillStyle=COLORS.orange;ctx.beginPath();ctx.arc(s.x+4,s.y-s.r,3,0,Math.PI*2);ctx.fill();}
    }
  }

  function drawExit(){
    const [x,y]=level.exit;const unlocked=pickups.filter(p=>p.type==='crayon'&&p.collected).length>=(level.requiredCrayons||6)&&switches.every(s=>s.on)&&(!boss||!boss.alive);ctx.save();ctx.translate(x,y);if(unlocked){ctx.fillStyle=`rgba(243,210,59,${.17+.08*Math.sin(elapsed*.01)})`;ctx.beginPath();ctx.arc(0,0,82,0,Math.PI*2);ctx.fill();}
    ctx.fillStyle=currentLevel===LEVELS.length-1?'#745a81':'#d94c4b';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=6;roundRect(ctx,-44,-58,88,88,8);ctx.fill();ctx.stroke();ctx.fillStyle='#fff';roundRect(ctx,-15,-18,30,48,4);ctx.fill();ctx.stroke();ctx.fillStyle=COLORS.ink;ctx.font='900 17px system-ui';ctx.textAlign='center';ctx.fillText(unlocked?'GO!':'LOCKED',0,-76);ctx.textAlign='left';ctx.restore();
  }

  function drawPlayer(){
    const x=player.x+player.w/2,y=player.y;ctx.save();ctx.translate(x,y);ctx.scale(player.facing,1);
    if (player.activePower==='mech') ctx.scale(1.22,1.22);
    if (player.activePower==='smash') ctx.scale(1.34,1.34);
    let pogoLift = 0;
    if (player.mobility==='pogo') {
      pogoLift = player.onGround ? 26 : 0;
      if (pogoLift) ctx.translate(0, -pogoLift);
    }
    const running=Math.abs(player.vx)>.6&&player.onGround, tramp=player.trampolineTimer>0, air=!player.onGround;
    let swing=0,leg=0,bob=0;
    if(tramp){
      const prog = 1 - player.trampolineTimer/420;
      if(!player.trampolineLaunched){ swing=-.14; leg=.18; bob = Math.sin(Math.min(1,prog/.34)*Math.PI)*5; }
      else { swing=-.52; leg=.24; bob=-6; }
    }else if(air){swing=-.38;leg=.4;}else if(running){swing=Math.sin(player.runPhase)*.72;leg=Math.sin(player.runPhase)*.62;bob=Math.abs(Math.sin(player.runPhase))*3;}
    const cloaked = player.mobility==='shoes' && player.invisibleTimer>0;
    if(player.invuln>0&&Math.floor(player.invuln/80)%2===0)ctx.globalAlpha=.42;
    if(cloaked) ctx.globalAlpha *= .12;
    if(player.shield>0){ctx.strokeStyle='rgba(92,228,231,.85)';ctx.lineWidth=6;ctx.beginPath();ctx.arc(0,38,58,0,Math.PI*2);ctx.stroke();}
    if(player.mobility==='wings') drawPaperWings(air);
    if(player.mobility==='butterfly'||player.mobility==='angel'||player.mobility==='batwings'||player.mobility==='fairy'||player.mobility==='dragonfly') drawWingSet(player.mobility);
    if(player.power==='dragon') { drawDragonWings(air); drawDragonTail(); }
    if(player.power==='wizard') drawWizardCape();
    if(player.power==='super' || player.mobility==='flight') drawSuperCape(air);
    if(player.power==='flock') drawChickenTail();
    if(player.power==='bee') drawBeeWings();
    if(player.power==='phoenix') drawPhoenixCloakBack();
    if(player.mobility==='balloon') drawBalloonRig();
    drawMobility();

    if(player.power==='ninja') { drawNinja(bob, leg); drawHead(bob); if(player.activePower==='ninja') drawSuitHeadCover('ninja',bob); drawPowerHeadFrame('ninja',bob); }
    else if(player.power==='mech') { drawMech(bob, leg); drawHead(bob); if(player.activePower==='mech') drawSuitHeadCover('mech',bob); drawPowerHeadFrame('mech',bob); }
    else {
      drawLimb(-13,56,-18,78,-leg); drawLimb(13,56,18,78,leg);
      ctx.fillStyle=player.power==='smash'?'#6fbf4a':'#fff';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=4;roundRect(ctx,-23,18,46,42,10);ctx.fill();ctx.stroke();
      const stripes=[COLORS.red,COLORS.orange,COLORS.yellow,COLORS.green,COLORS.blue];stripes.forEach((c,i)=>{ctx.strokeStyle=c;ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(-20,25+i*7);ctx.lineTo(20,25+i*7);ctx.stroke();});
      if (player.power==='pirate') drawPirateCoat();
      drawArm(-20,27,-40,47,swing);drawArm(20,27,40,45,-swing);
      drawHead(bob);
      if(FULL_HEAD_POWERS.has(player.power) && player.activePower===player.power) drawSuitHeadCover(player.power,bob);
      if (player.power==='wizard') { drawWizardHat(bob); drawWizardWand(swing); }
      if (player.power==='dragon') { drawDragonHorns(bob); if(player.activePower==='dragon') drawDragonFlame(bob); }
      if (player.power==='pirate') { drawPirateHat(bob); drawParrot(); }
    }
    drawWornGear(bob);
    if (player.mobility==='pogo') drawPogo(player.onGround ? 86 + pogoLift : 118);
    if (player.mobility==='skates') drawSkates();
    if (player.mobility==='shoes') drawMagicShoes(cloaked);
    if (player.mobility==='springs'||player.mobility==='moonboots'||player.mobility==='hover'||player.mobility==='bunny'||player.mobility==='dash') drawShoePair(player.mobility);
    if (player.mobility==='balloon') drawBalloonEnvelope();
    if (player.activePower==='wizard') drawWizardOrbs();
    ctx.restore();
  }

  function drawPowerHeadFrame(kind,bob){
    ctx.save(); ctx.translate(0,bob); ctx.lineCap='round';
    if(kind==='ninja'){
      ctx.strokeStyle='#d94c4b'; ctx.lineWidth=7;
      ctx.beginPath(); ctx.moveTo(-34,-53); ctx.quadraticCurveTo(0,-68,34,-53); ctx.stroke();
      ctx.fillStyle='#d94c4b'; ctx.beginPath(); ctx.moveTo(32,-54); ctx.lineTo(52,-48); ctx.lineTo(36,-43); ctx.closePath(); ctx.fill();
    }else{
      ctx.strokeStyle='#7b96ad'; ctx.lineWidth=7;
      ctx.beginPath(); ctx.arc(0,-27,51,Math.PI*.68,Math.PI*1.32); ctx.stroke();
      ctx.fillStyle=COLORS.cyan; ctx.strokeStyle=COLORS.ink; ctx.lineWidth=2;
      for(const side of [-1,1]){roundRect(ctx,side*47-5,-35,10,28,4);ctx.fill();ctx.stroke();}
    }
    ctx.restore();
  }

  function drawPaperWings(air){
    const gliding = !player.onGround && player.wingFlap>0.08;
    const pose = player.onGround ? 0.2 : (gliding ? 0.05 : 0.28);
    const flap = Math.sin(elapsed*(gliding?0.045:0.016)) * (gliding ? 0.34 : 0.04);
    const reach = player.onGround ? 0.85 : (gliding ? 1.25 : 0.95);
    ctx.save();
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(0, 24);
      ctx.scale(side, 1);
      ctx.translate(16, 0);
      ctx.rotate(-pose - flap);
      ctx.scale(reach, reach);
      ctx.fillStyle = '#fffdf8';
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(2, -2);
      ctx.quadraticCurveTo(28, -28, 58, -18);
      ctx.quadraticCurveTo(78, -14, 96, -2);
      ctx.quadraticCurveTo(88, 6, 74, 4);
      ctx.quadraticCurveTo(86, 12, 70, 16);
      ctx.quadraticCurveTo(58, 8, 50, 18);
      ctx.quadraticCurveTo(36, 10, 28, 16);
      ctx.quadraticCurveTo(18, 6, 2, 8);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#d7e7f4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(10, 2); ctx.lineTo(84, -2);
      ctx.moveTo(16, -4); ctx.quadraticCurveTo(40, -16, 70, -8);
      ctx.moveTo(22, 8); ctx.quadraticCurveTo(46, 4, 64, 10);
      ctx.stroke();
      ctx.strokeStyle = COLORS.cyan;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(90, -4); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function balloonPose(){
    const lift = input.jet && player.fuel>0 && player.stun<=0;
    const bob = Math.sin(elapsed*(lift?0.01:0.006))* (lift?4:7);
    const lean = Math.max(-0.35, Math.min(0.35, -player.vx*0.03));
    return { lift, bob, lean, y: (lift ? -142 : -124) + bob };
  }
  function drawBalloonRig(){
    const b = balloonPose();
    const knotY = b.y + 34;
    ctx.save();
    ctx.strokeStyle = '#6b4428';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6, knotY);
    if (b.lift) ctx.lineTo(-14, 36);
    else ctx.quadraticCurveTo(-28, 0, -14, 36);
    ctx.stroke();
    ctx.fillStyle = '#8d6a43';
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    roundRect(ctx,-24,30,14,16,3); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#5c4632';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(-14, 36, 3, 0, Math.PI*2); ctx.stroke();
    ctx.restore();
  }
  function drawBalloonEnvelope(){
    const b = balloonPose();
    ctx.save();
    ctx.translate(-6, b.y);
    ctx.rotate(b.lean);
    ctx.scale(1, b.lift ? 1.08 : 1);
    ctx.fillStyle = '#ff4f6a';
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0,0,22,28,0,0,Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.ellipse(-7,-8,6,10,-0.4,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = '#ff4f6a';
    ctx.beginPath(); ctx.moveTo(-4,26); ctx.lineTo(0,34); ctx.lineTo(4,26); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6b4428';
    ctx.fillRect(-2,33,4,5);
    ctx.restore();
  }

  function drawDragonWings(air){
    const breathing = player.mechTimer>0;
    const pose = player.onGround && !breathing ? 0.55 : (breathing ? 0.18 : (air ? 0.28 : 0.48));
    const flap = Math.sin(elapsed*(breathing||air?0.05:0.018)) * (breathing ? 0.28 : (air ? 0.14 : 0.04));
    ctx.save();
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(-8, 42);
      ctx.scale(side, 1);
      ctx.rotate(-pose - flap);
      ctx.fillStyle = 'rgba(205,66,48,.96)';
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(2, 7);
      ctx.lineTo(26, -72);
      ctx.lineTo(58, -46);
      ctx.lineTo(91, -58);
      ctx.lineTo(118, -5);
      ctx.quadraticCurveTo(94, 6, 83, -8);
      ctx.quadraticCurveTo(67, 19, 57, 2);
      ctx.quadraticCurveTo(39, 24, 26, 10);
      ctx.lineTo(2, 16);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle='rgba(255,179,77,.5)';ctx.beginPath();ctx.moveTo(10,8);ctx.lineTo(27,-62);ctx.lineTo(58,-39);ctx.lineTo(91,-48);ctx.lineTo(105,-8);ctx.quadraticCurveTo(75,5,58,7);ctx.closePath();ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(4, 8); ctx.lineTo(26, -72);
      ctx.moveTo(4, 8); ctx.lineTo(58, -46);
      ctx.moveTo(4, 8); ctx.lineTo(91, -58);
      ctx.moveTo(4, 8); ctx.lineTo(118, -5);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  function drawDragonTail(){
    const wag = Math.sin(elapsed*0.012 + player.runPhase)*8;
    ctx.save();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-16, 48);
    ctx.quadraticCurveTo(-46, 42, -58, 67+wag*.35);
    ctx.quadraticCurveTo(-66, 79+wag*.4, -86, 72+wag);
    ctx.stroke();
    ctx.strokeStyle = '#d4533e';ctx.lineWidth=10;
    ctx.stroke();
    ctx.fillStyle = '#e66f42';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;
    ctx.beginPath();
    ctx.moveTo(-83,69+wag);ctx.lineTo(-109,59+wag);ctx.lineTo(-99,83+wag);ctx.lineTo(-77,78+wag);ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle='#ffe08a';for(let i=0;i<3;i++){const x=-35-i*16,y=48+i*9+wag*i*.08;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-7,y-16);ctx.lineTo(x+4,y-3);ctx.closePath();ctx.fill();ctx.stroke();}
    ctx.restore();
  }
  function drawDragonHorns(bob){
    ctx.save(); ctx.translate(0, bob);
    ctx.fillStyle = '#f3e2c0';
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.5;
    const horn = (x,y,tx,ty) => {
      ctx.beginPath();
      ctx.moveTo(x-5, y+6);
      ctx.quadraticCurveTo(x-2, y-8, tx, ty);
      ctx.quadraticCurveTo(tx+7, ty+10, x+6, y+5);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    };
    horn(-20, -50, -36, -98);
    horn(18, -48, 38, -102);
    ctx.restore();
  }
  function drawDragonFlame(bob){
    if (player.mechTimer<=0) return;
    ctx.save();
    ctx.translate(16, 14+bob);
    ctx.globalAlpha = Math.min(1, player.mechTimer/90);
    const flick = 0.75+Math.random()*0.45;
    ctx.fillStyle = COLORS.orange;
    ctx.beginPath();
    ctx.moveTo(0,-5);
    ctx.quadraticCurveTo(18*flick, -3, 30*flick, 1);
    ctx.quadraticCurveTo(16*flick, 7, 0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.yellow;
    ctx.beginPath(); ctx.ellipse(10, 1, 8, 3.2, 0.1, 0, Math.PI*2); ctx.fill();
    ctx.restore();
  }

  function drawWizardCape(){
    const trail = Math.sin(elapsed*0.01)*6 + Math.min(14, Math.abs(player.vx)*1.4);
    ctx.save();
    ctx.fillStyle = '#6846a4';
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-4, 20);
    ctx.quadraticCurveTo(-34, 28, -28-trail*0.35, 62);
    ctx.quadraticCurveTo(-8, 74, 2, 56);
    ctx.quadraticCurveTo(-12, 40, 8, 22);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = COLORS.yellow;
    for (const [sx,sy] of [[-16,40],[-22,54],[-10,58]]) {
      starPath(ctx, sx-trail*0.08, sy, 5, 3.2, 1.4); ctx.fill();
    }
    ctx.restore();
  }
  function drawWizardHat(bob){
    ctx.save(); ctx.translate(0, bob);
    ctx.fillStyle = '#5c3d91';
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, -50, 48, 11, -0.04, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-20, -52);
    ctx.quadraticCurveTo(-10, -88, 3, -122);
    ctx.quadraticCurveTo(16, -86, 22, -50);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3c2768';
    ctx.fillRect(-18, -62, 36, 8);
    ctx.strokeRect(-18, -62, 36, 8);
    ctx.fillStyle = COLORS.yellow;
    starPath(ctx, 2, -104, 5, 6, 2.4); ctx.fill();
    starPath(ctx, 8, -78, 5, 4, 1.6); ctx.fill();
    ctx.fillStyle = '#f3d23b';
    ctx.fillRect(-3, -60, 10, 5);
    ctx.restore();
  }
  function drawWizardWand(swing){
    ctx.save();
    ctx.translate(20, 27);
    ctx.rotate(-swing);
    ctx.translate(20, 18);
    ctx.rotate(-1.15);
    ctx.strokeStyle = '#6b4428';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, -26); ctx.stroke();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = COLORS.yellow;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.5;
    starPath(ctx, 0, -32, 5, 7, 3); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function drawWizardOrbs(){
    for (let i=0;i<3;i++) {
      const a = elapsed*.007 + i*(Math.PI*2/3);
      ctx.save();
      ctx.translate(Math.cos(a)*58, 46+Math.sin(a)*16);
      ctx.fillStyle = [COLORS.purple, COLORS.cyan, COLORS.yellow][i];
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      starPath(ctx,0,0,5,8,3.4); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  function drawPirateCoat(){
    ctx.save();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 3;
    ctx.fillStyle = '#243044';
    const panel = (x, front) => {
      ctx.beginPath();
      ctx.moveTo(x, 28);
      ctx.lineTo(x+(front?20:-20), 24);
      ctx.lineTo(x+(front?22:-22), 58);
      ctx.lineTo(x+(front?4:-4), 64);
      ctx.lineTo(x, 48);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    };
    panel(-6, false);
    panel(6, true);
    ctx.fillStyle = '#c0392b';
    ctx.beginPath(); ctx.moveTo(-2, 30); ctx.lineTo(-14, 26); ctx.lineTo(-6, 44); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(4, 30); ctx.lineTo(16, 28); ctx.lineTo(8, 46); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6b4428';
    ctx.fillRect(-22, 52, 44, 6); ctx.strokeRect(-22, 52, 44, 6);
    ctx.fillStyle = '#f3d23b';
    ctx.beginPath(); ctx.arc(-10, 42, 2.2, 0, Math.PI*2); ctx.arc(10, 44, 2.2, 0, Math.PI*2); ctx.fill();
    ctx.fillRect(-4, 50, 8, 9);
    ctx.restore();
  }
  function drawPirateHat(bob){
    ctx.save(); ctx.translate(0, bob);
    ctx.fillStyle = '#1b2430';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=4;
    ctx.beginPath();
    ctx.moveTo(-49,-64);ctx.quadraticCurveTo(-44,-91,-24,-84);
    ctx.quadraticCurveTo(0,-99,24,-84);ctx.quadraticCurveTo(44,-91,49,-64);
    ctx.quadraticCurveTo(29,-70,19,-62);ctx.quadraticCurveTo(0,-71,-19,-62);
    ctx.quadraticCurveTo(-29,-70,-49,-64);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle='#f7e4b5';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-45,-67);ctx.quadraticCurveTo(-21,-71,0,-67);ctx.quadraticCurveTo(21,-71,45,-67);ctx.stroke();
    ctx.fillStyle='#c0392b';roundRect(ctx,-25,-73,50,7,3);ctx.fill();
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(0,-81,5,0,Math.PI*2);ctx.fill();ctx.fillRect(-6,-78,12,4);
    ctx.fillStyle=COLORS.ink;ctx.beginPath();ctx.arc(-2,-81,1,0,Math.PI*2);ctx.arc(2,-81,1,0,Math.PI*2);ctx.fill();
    ctx.restore();
  }
  function drawParrot(){
    const hop = Math.sin(elapsed*0.014)*1.6;
    const wing = Math.sin(elapsed*0.02)*0.35;
    ctx.save();
    ctx.translate(36, 44+hop);
    ctx.fillStyle = '#e23b3b';
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 2, 11, 8, 0.15, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(8, -6, 6, 5, 0.2, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f3d23b';
    ctx.beginPath(); ctx.moveTo(12,-7); ctx.lineTo(22,-4); ctx.lineTo(12,-2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = COLORS.ink;
    ctx.beginPath(); ctx.arc(9,-8,1.3,0,Math.PI*2); ctx.fill();
    ctx.save();
    ctx.translate(-2, 0); ctx.rotate(-0.5+wing);
    ctx.fillStyle = '#2f6fe0';
    ctx.beginPath(); ctx.ellipse(0,0,10,4,0,0,Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f3d23b';
    ctx.beginPath(); ctx.ellipse(-2,0,5,2.2,0,0,Math.PI*2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#6b4428';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-2,6); ctx.lineTo(-4,11); ctx.moveTo(2,6); ctx.lineTo(3,11); ctx.stroke();
    ctx.restore();
  }

  function drawMagicShoes(cloaked){
    ctx.save();
    ctx.globalAlpha = cloaked ? 1 : 0.95;
    for (const sx of [-18, 8]) {
      ctx.save();
      ctx.translate(sx, 74);
      if (cloaked) {
        ctx.fillStyle = 'rgba(92,228,231,.28)';
        ctx.beginPath(); ctx.ellipse(2, 2, 24, 14, 0, 0, Math.PI*2); ctx.fill();
      }
      drawSideSneaker(0, 0, 1, cloaked ? '#e9fdff' : '#f7f1e4', cloaked ? COLORS.cyan : '#7d6bff');
      ctx.restore();
    }
    if (cloaked) {
      ctx.globalAlpha = .7;
      ctx.strokeStyle = COLORS.cyan;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 7]);
      ctx.lineDashOffset = -elapsed * .08;
      ctx.beginPath(); ctx.ellipse(0, 24, 36, 54, 0, 0, Math.PI*2); ctx.stroke();
      ctx.setLineDash([]);
      for (let i=0;i<6;i++) {
        const a = elapsed*.01 + i*1.05;
        ctx.globalAlpha = .35 + .45*Math.abs(Math.sin(elapsed*.02+i));
        ctx.fillStyle = i%2 ? '#fff' : COLORS.cyan;
        ctx.beginPath();
        ctx.arc(Math.cos(a)*28, 16+Math.sin(a*1.6)*30, 2.4, 0, Math.PI*2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawNinja(bob, leg){
    const slashing = player.slashTimer>0;
    const t = slashing ? 1 - player.slashTimer/240 : 0;
    const style = player.slashStyle;
    const swordRot = !slashing ? -.5 : style===2 ? .85 - t*2.5 : style===1 ? -2.7 + t*2.3 : -2.3 + t*3.05;
    ctx.save();
    ctx.translate(0, bob);
    const scarf = Math.sin(elapsed*.012)*7;
    ctx.fillStyle = '#d94c4b'; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-6,6); ctx.quadraticCurveTo(-34,16+scarf,-46,34); ctx.quadraticCurveTo(-24,24,-4,16); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-2,10); ctx.quadraticCurveTo(-20,38-scarf,-14,56); ctx.quadraticCurveTo(-6,32,4,18); ctx.closePath(); ctx.fill(); ctx.stroke();
    drawWrappedLeg(-12, 56, slashing ? -.2 : -leg*.55);
    drawWrappedLeg(10, 56, slashing ? .5 : leg*.4);
    ctx.fillStyle = '#1a1f2e'; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 4;
    roundRect(ctx,-22,14,44,46,10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2c3348'; ctx.beginPath(); ctx.moveTo(-22,20); ctx.lineTo(6,14); ctx.lineTo(8,46); ctx.lineTo(-22,38); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d94c4b'; ctx.fillRect(-22,40,44,8); ctx.strokeRect(-22,40,44,8);
    ctx.strokeStyle = '#1a1f2e'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-16,26); ctx.lineTo(-32,42); ctx.stroke();
    ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#141824'; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(0,-16,30,34,0,0,Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-28,-6); ctx.quadraticCurveTo(-32,16,-16,22); ctx.lineTo(16,22); ctx.quadraticCurveTo(32,16,28,-6); ctx.quadraticCurveTo(0,6,-28,-6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0e121a'; ctx.beginPath(); ctx.ellipse(2,-6,16,14,0,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = COLORS.cyan;
    ctx.beginPath(); ctx.moveTo(-14,-10); ctx.lineTo(-2,-12); ctx.lineTo(-3,-4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(2,-11); ctx.lineTo(15,-7); ctx.lineTo(13,-1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(-9,-10,3,2); ctx.fillRect(6,-9,3,2);
    ctx.strokeStyle = '#d94c4b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-18,-28); ctx.quadraticCurveTo(2,-36,20,-26); ctx.stroke();
    ctx.save();
    ctx.translate(16,30); ctx.rotate(swordRot);
    ctx.strokeStyle = '#1a1f2e'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(-16,-2); ctx.lineTo(0,0); ctx.stroke();
    ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = '#6b4a32'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0,6); ctx.lineTo(0,22); ctx.stroke();
    ctx.strokeStyle = '#e7d3b0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-3,11); ctx.lineTo(3,13); ctx.moveTo(-3,16); ctx.lineTo(3,18); ctx.stroke();
    ctx.strokeStyle = '#f3d23b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-9,5); ctx.lineTo(9,5); ctx.stroke();
    ctx.fillStyle = '#f4f7fb'; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-3.5,5); ctx.lineTo(-1.5,-54); ctx.lineTo(1,-60); ctx.lineTo(3.5,5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#9eb0c4'; ctx.beginPath(); ctx.moveTo(1,4); ctx.lineTo(0,-50); ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  function drawWrappedLeg(x,y,rot){
    ctx.save(); ctx.translate(x,y); ctx.rotate(rot);
    ctx.strokeStyle = '#1a1f2e'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(0,22); ctx.stroke();
    ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#10131c'; ctx.lineWidth = 3;
    roundRect(ctx,-7,18,18,8,3); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawMech(bob, leg){
    const blasting = player.mechTimer>0;
    const blastT = blasting ? 1 - player.mechTimer/180 : 0;
    ctx.save();
    ctx.translate((blasting ? 3 : 0), bob);
    ctx.fillStyle = '#8ea0b3'; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 4;
    roundRect(ctx,-16,10,14,26,4); ctx.fill(); ctx.stroke();
    drawMechLeg(-16, 50, leg*.4);
    drawMechLeg(10, 50, -leg*.4);
    ctx.fillStyle = '#d5dee8';
    roundRect(ctx,-32,4,64,52,14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b7c6d6';
    roundRect(ctx,-20,12,40,28,8); ctx.fill(); ctx.stroke();
    [COLORS.red,COLORS.orange,COLORS.yellow,COLORS.green,COLORS.blue].forEach((c,i)=>{ ctx.fillStyle=c; ctx.fillRect(-14,16+i*4,28,3); });
    ctx.fillStyle = COLORS.cyan; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0,28,blasting?7:5,0,Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c5d0dc';
    roundRect(ctx,-46,8,20,16,6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e7eef5';
    ctx.beginPath(); ctx.ellipse(0,-18,32,28,0,0,Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c9d5e2';
    roundRect(ctx,-34,-10,14,16,5); ctx.fill(); ctx.stroke();
    roundRect(ctx,20,-10,14,16,5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1b2430';
    roundRect(ctx,-22,-30,44,16,8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = COLORS.cyan;
    roundRect(ctx,-18,-26,36,8,4); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(-12,-25,8,3);
    ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-14,-42); ctx.lineTo(-20,-56); ctx.moveTo(14,-42); ctx.lineTo(20,-56); ctx.stroke();
    ctx.fillStyle = COLORS.cyan; ctx.beginPath(); ctx.arc(-20,-56,3.5,0,Math.PI*2); ctx.arc(20,-56,3.5,0,Math.PI*2); ctx.fill();
    ctx.save();
    ctx.translate(26+ (blasting ? (1-blastT)*12 : 0), 16);
    ctx.fillStyle = '#c5d0dc'; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 4;
    roundRect(ctx,-6,-8,26,16,6); ctx.fill(); ctx.stroke();
    roundRect(ctx,14,-6,24,13,4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3e4854'; ctx.beginPath(); ctx.arc(38,0,5,0,Math.PI*2); ctx.fill(); ctx.stroke();
    if (blasting && blastT<.5) {
      ctx.globalAlpha = 1-blastT*2; ctx.fillStyle = COLORS.cyan;
      ctx.beginPath(); ctx.moveTo(42,0); ctx.lineTo(64,-8); ctx.lineTo(64,8); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#4d5968'; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 3;
    roundRect(ctx,-44,32,16,14,4); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawMechLeg(x,y,rot){
    ctx.save(); ctx.translate(x,y); ctx.rotate(rot*.35);
    ctx.fillStyle = '#c5d0dc'; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 4;
    roundRect(ctx,-8,0,16,20,5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8ea0b3';
    roundRect(ctx,-9,14,18,10,3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3e4854';
    roundRect(ctx,-12,22,26,8,3); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawSlashes(){
    for (const s of slashes) {
      const t = 1 - s.life/s.max;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.globalAlpha = typeof s.style==='number' ? Math.min(1,(1-t)*2.4) : Math.max(0,1-t);
      ctx.lineCap = 'round';
      if (s.style==='stomp') {
        ctx.strokeStyle = COLORS.cyan; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.ellipse(0,0,18+t*96,8+t*24,0,0,Math.PI*2); ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
      } else if (s.style==='disco') {
        const colors=[COLORS.pink,COLORS.cyan,COLORS.yellow,COLORS.purple,COLORS.green,COLORS.blue];
        const reach=35+Math.min(1,t*2.2)*200;
        for(let i=0;i<12;i++){
          const a=i*Math.PI/6+elapsed*.0025;
          ctx.fillStyle=colors[i%6];ctx.globalAlpha=Math.max(0,(1-t)*.22);
          ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,reach,a-.095,a+.095);ctx.closePath();ctx.fill();
          ctx.globalAlpha=Math.max(0,(1-t)*.85);ctx.strokeStyle=colors[i%6];ctx.lineWidth=5;
          ctx.beginPath();ctx.moveTo(Math.cos(a)*28,Math.sin(a)*28);ctx.lineTo(Math.cos(a)*reach,Math.sin(a)*reach);ctx.stroke();
          ctx.fillStyle='#fff';starPath(ctx,Math.cos(a)*reach,Math.sin(a)*reach,5,8,3);ctx.fill();
        }
        for(let ring=0;ring<3;ring++){
          ctx.globalAlpha=Math.max(0,(1-t)*(1-ring*.2));ctx.strokeStyle=ring===1?COLORS.yellow:ring===2?COLORS.cyan:'#fff';ctx.lineWidth=ring===0?7:3;
          ctx.beginPath();ctx.arc(0,0,Math.max(1,reach-ring*24),0,Math.PI*2);ctx.stroke();
        }
        ctx.globalAlpha=Math.max(0,1-t);ctx.fillStyle='#f6f8ff';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,25,0,Math.PI*2);ctx.fill();ctx.stroke();
        for(let yy=-16;yy<=16;yy+=10)for(let xx=-16;xx<=16;xx+=10)if(xx*xx+yy*yy<390){ctx.fillStyle=colors[(Math.abs(xx+yy)/10+Math.floor(elapsed*.01))%6|0];ctx.fillRect(xx-3,yy-3,7,7);}
      } else if(s.style==='lance'){
        ctx.scale(s.facing,1);
        const extension=42+Math.sin(Math.min(1,t*2)*Math.PI/2)*100;
        ctx.strokeStyle='#d3e2eb';ctx.lineWidth=11;ctx.beginPath();ctx.moveTo(18,0);ctx.lineTo(extension,0);ctx.stroke();
        ctx.strokeStyle=COLORS.ink;ctx.lineWidth=2.5;ctx.stroke();
        ctx.fillStyle='#f7fbff';ctx.strokeStyle=COLORS.ink;ctx.beginPath();ctx.moveTo(extension+27,0);ctx.lineTo(extension-2,-11);ctx.lineTo(extension+1,11);ctx.closePath();ctx.fill();ctx.stroke();
        ctx.strokeStyle=COLORS.red;ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(37,-13);ctx.lineTo(37,13);ctx.stroke();
      } else if(s.style==='punch'){
        ctx.scale(s.facing,1);
        const reach=38+Math.sin(Math.min(1,t*2)*Math.PI/2)*86;
        ctx.strokeStyle=COLORS.ink;ctx.lineWidth=17;ctx.beginPath();ctx.moveTo(20,0);ctx.lineTo(reach-12,0);ctx.stroke();
        ctx.strokeStyle='#fff';ctx.lineWidth=10;ctx.stroke();
        ctx.save();ctx.translate(reach,0);drawBigBoxingGlove(1.1);ctx.restore();
        ctx.strokeStyle=COLORS.yellow;ctx.lineWidth=3;for(const dy of [-25,0,25]){ctx.beginPath();ctx.moveTo(reach+25,dy);ctx.lineTo(reach+40,dy);ctx.stroke();}
      } else {
        ctx.scale(s.facing,1);
        ctx.scale(.83+t*.3,.83+t*.3);ctx.lineJoin='round';ctx.shadowColor=s.style===2?COLORS.yellow:COLORS.cyan;ctx.shadowBlur=18;
        ctx.fillStyle=s.style===2?'#ffe66d':'#77e9f8';ctx.strokeStyle='#fff';ctx.lineWidth=4;
        ctx.beginPath();
        if(s.style===0){ctx.moveTo(1,42);ctx.quadraticCurveTo(63,-63,160,-37);ctx.quadraticCurveTo(105,-23,54,17);ctx.closePath();}
        else if(s.style===1){ctx.moveTo(9,51);ctx.quadraticCurveTo(85,36,132,-105);ctx.quadraticCurveTo(128,-31,47,28);ctx.closePath();}
        else{ctx.moveTo(2,-53);ctx.quadraticCurveTo(111,-91,180,62);ctx.quadraticCurveTo(103,-24,37,-10);ctx.closePath();}
        ctx.fill();ctx.stroke();
        if(s.style===2){ctx.beginPath();ctx.moveTo(5,48);ctx.quadraticCurveTo(106,39,169,-82);ctx.quadraticCurveTo(116,-8,49,2);ctx.closePath();ctx.fill();ctx.stroke();}
        ctx.shadowBlur=0;ctx.strokeStyle=COLORS.ink;ctx.lineWidth=1.7;
        ctx.beginPath();ctx.moveTo(17,s.style===1?42:10);ctx.quadraticCurveTo(93,s.style===1?-10:s.style===2?-2:-47,s.style===1?127:165,s.style===1?-87:s.style===2?54:-35);ctx.stroke();
        for(let i=0;i<4;i++){const x=55+i*28,y=s.style===1?18-i*30:s.style===2?(i%2?24:-25):-32+i*5;ctx.fillStyle=i%2?COLORS.yellow:'#fff';starPath(ctx,x,y,4,5+i,2);ctx.fill();}
      }
      ctx.restore();
    }
  }

  function drawRainbowTrail(){
    const colors=[COLORS.red,COLORS.orange,COLORS.yellow,COLORS.green,COLORS.blue,COLORS.purple];
    ctx.save();ctx.lineCap='round';
    for(const segment of rainbowTrail){
      ctx.globalAlpha=Math.pow(segment.life/segment.max,1.3)*.82;
      for(let i=0;i<colors.length;i++){
        const y=segment.y-10+i*3.4;
        ctx.strokeStyle=colors[i];ctx.lineWidth=3.5;
        ctx.beginPath();ctx.moveTo(segment.x,y);ctx.lineTo(segment.x-segment.facing*(segment.dash?66:36),y+Math.sin((1-segment.life/segment.max)*Math.PI)*3);ctx.stroke();
      }
    }
    ctx.restore();
  }
  function drawDonut(p){
    const r=p.r,variant=p.variant||'ring';
    ctx.fillStyle='#e7b56a'; ctx.strokeStyle=COLORS.ink; ctx.lineWidth=3;
    ctx.beginPath();
    if(variant==='bar')roundRect(ctx,-r*1.3,-r*.65,r*2.6,r*1.3,r*.5);
    else if(variant==='cruller'){
      for(let i=0;i<12;i++){const a=i*Math.PI/6,rr=r*(i%2?.88:1.06);i?ctx.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):ctx.moveTo(Math.cos(a)*rr,Math.sin(a)*rr);}ctx.closePath();
    }else ctx.arc(0,0,r,0,Math.PI*2);
    if(variant==='ring'||variant==='cruller')ctx.arc(0,0,r*.34,0,Math.PI*2,true);
    ctx.fill('evenodd');ctx.stroke();
    ctx.fillStyle=p.icing||'#ff79a6';
    if(variant==='bar'){roundRect(ctx,-r*1.05,-r*.45,r*2.1,r*.6,r*.3);ctx.fill();}
    else{ctx.beginPath();ctx.arc(0,0,r*.78,Math.PI,Math.PI*2);ctx.arc(0,0,r*.4,Math.PI*2,Math.PI,true);ctx.closePath();ctx.fill();}
    if(variant==='jelly'){ctx.fillStyle=COLORS.red;ctx.beginPath();ctx.arc(0,0,r*.26,0,Math.PI*2);ctx.fill();}
    const bits=['#ff5c8a','#5ac765','#7eb6ff','#ffe36a','#fff'];
    for (let i=0;i<7;i++){ ctx.fillStyle=bits[i%bits.length]; ctx.beginPath(); ctx.arc(Math.cos(i*1.1)*r*.63, Math.sin(i*1.1)*r*.63, 1.8, 0, Math.PI*2); ctx.fill(); }
  }
  function drawWebLine(){
    if (!player || player.mobility!=='web' || player.grappleT<=0) return;
    ctx.save();
    ctx.strokeStyle='#f7fbff'; ctx.lineWidth=3;
    ctx.beginPath(); ctx.moveTo(player.x+player.w/2+player.facing*18, player.y+34); ctx.lineTo(player.grappleX, player.grappleY); ctx.stroke();
    ctx.strokeStyle='rgba(32,37,43,.45)'; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(player.x+player.w/2+player.facing*14, player.y+40); ctx.lineTo(player.grappleX, player.grappleY); ctx.stroke();
    ctx.restore();
  }
  function drawSuperCape(air){
    const boosting = player.mobility==='flight' && input.jet && player.fuel>0 && player.stun<=0;
    const streaming = boosting || air;
    const flap = Math.sin(elapsed * (streaming ? 0.022 : 0.008));
    ctx.save();
    ctx.translate(-4, 24);
    ctx.fillStyle='#e23b3b'; ctx.strokeStyle=COLORS.ink; ctx.lineWidth=4; ctx.lineJoin='round';
    ctx.beginPath();
    if (streaming) {
      const tail = boosting ? -88 : -64;
      const lift = boosting ? -16 : 6;
      const wave = flap * (boosting ? 18 : 12);
      ctx.moveTo(6,-6);
      ctx.lineTo(4,14);
      ctx.bezierCurveTo(-24, 8+wave*.4, tail*.55, lift+wave, tail, lift+wave*1.3);
      ctx.bezierCurveTo(tail*.62, lift+26-wave, -18, 30+wave*.5, 2, 18);
      ctx.closePath();
    } else {
      const sway = flap * 7;
      ctx.moveTo(6,-8);
      ctx.quadraticCurveTo(-22+sway, 18, -14+sway, 54);
      ctx.quadraticCurveTo(-2, 34, 4, 46);
      ctx.quadraticCurveTo(2, 12, 6, -8);
      ctx.closePath();
    }
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function drawPogo(tipY){
    const pegY = 76, handleY = 40;
    ctx.save();
    ctx.lineJoin='round'; ctx.lineCap='round';
    ctx.strokeStyle=COLORS.ink; ctx.lineWidth=3; ctx.fillStyle='#d94c4b';
    roundRect(ctx,-5,handleY,10,pegY-handleY+6,3); ctx.fill(); ctx.stroke();
    ctx.fillStyle='#2b3137';
    roundRect(ctx,-18,handleY-7,14,9,3); ctx.fill(); ctx.stroke();
    roundRect(ctx,4,handleY-7,14,9,3); ctx.fill(); ctx.stroke();
    ctx.fillStyle='#f3d23b';
    roundRect(ctx,-20,pegY-3,14,8,2); ctx.fill(); ctx.stroke();
    roundRect(ctx,6,pegY-3,14,8,2); ctx.fill(); ctx.stroke();
    const top = pegY+8, bot = Math.max(top+12, tipY-8), coils = 5;
    ctx.strokeStyle='#8b939c'; ctx.lineWidth=3;
    for (let i=0;i<coils;i++){
      const y = top + (bot-top) * (i+.5) / coils;
      const fat = Math.max(2.2, (bot-top)/coils*.42);
      ctx.beginPath(); ctx.ellipse(0,y,8,fat,0,0,Math.PI*2); ctx.stroke();
    }
    ctx.strokeStyle='#d94c4b'; ctx.lineWidth=3;
    ctx.beginPath(); ctx.moveTo(0,pegY+4); ctx.lineTo(0,tipY-5); ctx.stroke();
    ctx.fillStyle='#20252b';
    ctx.beginPath(); ctx.ellipse(0,tipY-3,7,5,0,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle=COLORS.ink; ctx.lineWidth=2; ctx.stroke();
    ctx.restore();
  }
  function drawSkates(){
    const boosting = input.jet && player.fuel>0 && player.stun<=0;
    const spin = player.runPhase || 0;
    for (const side of [-1,1]) {
      ctx.save();
      ctx.translate(side*16, 68);
      ctx.strokeStyle=COLORS.ink; ctx.lineWidth=3; ctx.lineJoin='round';
      ctx.fillStyle='#ff4d5a';
      ctx.beginPath();
      ctx.moveTo(-6,-14); ctx.lineTo(4,-14);
      ctx.quadraticCurveTo(8,-14,8,-8);
      ctx.lineTo(20,-4);
      ctx.quadraticCurveTo(26,-2,24,4);
      ctx.lineTo(-8,6);
      ctx.quadraticCurveTo(-14,4,-12,-4);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(16,-4);ctx.quadraticCurveTo(28,-3,24,4);ctx.lineTo(17,5);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle='#fff';
      ctx.fillRect(-2,-12,6,10); ctx.strokeRect(-2,-12,6,10);
      ctx.fillStyle='#2b3137';
      roundRect(ctx,-12,5,36,5,2); ctx.fill();
      for (const wx of [-2,12]) {
        ctx.fillStyle='#15191d';
        ctx.beginPath(); ctx.arc(wx,12,4.4,0,Math.PI*2); ctx.fill();
        ctx.strokeStyle='#f3d23b'; ctx.lineWidth=2;
        ctx.beginPath(); ctx.arc(wx,12,2.3,spin,spin+Math.PI*1.15); ctx.stroke();
      }
      ctx.strokeStyle=COLORS.ink; ctx.lineWidth=3;
      ctx.fillStyle='#8d96a0';
      roundRect(ctx,-22,-1,12,10,3); ctx.fill(); ctx.stroke();
      ctx.fillStyle='#3a4148';
      ctx.beginPath(); ctx.ellipse(-22,4,3.6,4.2,0,0,Math.PI*2); ctx.fill();
      if (boosting) {
        const len = 18+Math.random()*16;
        ctx.fillStyle=COLORS.orange;
        ctx.beginPath();
        ctx.moveTo(-22,1);
        ctx.quadraticCurveTo(-30-len*.25,-1,-24-len,4);
        ctx.quadraticCurveTo(-30-len*.25,9,-22,7);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle=COLORS.yellow;
        ctx.beginPath();
        ctx.moveTo(-22,2.5);
        ctx.quadraticCurveTo(-26-len*.15,4,-18-len*.5,4);
        ctx.quadraticCurveTo(-26-len*.15,6,-22,5.5);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
  }
  function drawCopterHat(bob){
    const spinning = input.jet && player.fuel>0 && player.stun<=0;
    ctx.save();
    ctx.translate(0, bob);
    ctx.lineJoin='round';
    ctx.fillStyle='#397fe2'; ctx.strokeStyle=COLORS.ink; ctx.lineWidth=3;
    ctx.beginPath();
    ctx.moveTo(-28,-60);
    ctx.quadraticCurveTo(-30,-94,0,-98);
    ctx.quadraticCurveTo(30,-94,28,-60);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle='rgba(255,255,255,.55)'; ctx.lineWidth=2;
    for (const x of [-14,0,14]) {
      ctx.beginPath();
      ctx.moveTo(x,-62);
      ctx.quadraticCurveTo(x*.45,-82,x*.12,-94);
      ctx.stroke();
    }
    ctx.fillStyle='#2a62c4'; ctx.strokeStyle=COLORS.ink; ctx.lineWidth=3;
    ctx.beginPath(); ctx.ellipse(0,-60,32,8,0,0,Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle='#d5dbe2';
    roundRect(ctx,-2.5,-114,5,18,1); ctx.fill(); ctx.stroke();
    ctx.translate(0,-116);
    ctx.rotate(elapsed*(spinning?.055:.003));
    ctx.fillStyle='#f3d23b';
    const blade=()=>{
      ctx.beginPath();
      ctx.moveTo(6,-4.5);
      ctx.quadraticCurveTo(24,-9,40,-2);
      ctx.quadraticCurveTo(43,1,38,4);
      ctx.quadraticCurveTo(22,7,6,4);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    };
    blade();
    ctx.rotate(Math.PI);
    blade();
    ctx.fillStyle='#e23b3b';
    ctx.beginPath(); ctx.arc(0,0,6,0,Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function drawSoapBubble(){
    const rx = 66+Math.sin(elapsed*.008)*5;
    const ry = 96+Math.cos(elapsed*.006)*4;
    ctx.save();
    ctx.translate(0, 10);
    ctx.fillStyle='rgba(214,242,255,.3)';
    ctx.beginPath(); ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2); ctx.fill();
    const g = ctx.createLinearGradient(-rx,-ry,rx,ry);
    g.addColorStop(0,'#ff7eb3'); g.addColorStop(.28,'#ffe36a'); g.addColorStop(.55,'#7dffb3'); g.addColorStop(.78,'#7ecbff'); g.addColorStop(1,'#d7b0ff');
    ctx.strokeStyle=g; ctx.lineWidth=7; ctx.globalAlpha=.9;
    ctx.beginPath(); ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2); ctx.stroke();
    ctx.globalAlpha=.95; ctx.strokeStyle='rgba(255,255,255,.95)'; ctx.lineWidth=4;
    ctx.beginPath(); ctx.ellipse(-22,-40,20,10,-.45,Math.PI*1.05,Math.PI*1.85); ctx.stroke();
    const a=elapsed*.005;
    ctx.globalAlpha=.8; ctx.fillStyle='rgba(255,255,255,.45)'; ctx.strokeStyle='#c6ecff'; ctx.lineWidth=3;
    ctx.beginPath(); ctx.arc(Math.cos(a)*(rx+14), Math.sin(a*1.3)*ry*.7, 11, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(Math.cos(a+2)*(rx*.55), Math.sin(a*1.7+1)*ry*.4, 6, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function drawChickenTail(){
    ctx.save();
    ctx.translate(-8, 36);
    ctx.fillStyle='#fff'; ctx.strokeStyle=COLORS.ink; ctx.lineWidth=3;
    [[-28,-6],[-34,8],[-26,16]].forEach((p,i)=>{
      ctx.beginPath();
      ctx.moveTo(0,4);
      ctx.quadraticCurveTo(p[0]*.5, p[1]-10, p[0], p[1]);
      ctx.quadraticCurveTo(p[0]+8, p[1]+6, -4, 10);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    });
    ctx.restore();
  }
  function drawChickenSuit(bob){
    ctx.save();
    ctx.fillStyle='#fff9e9'; ctx.strokeStyle=COLORS.ink; ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(-24,26);ctx.quadraticCurveTo(-35,37,-29,61);ctx.quadraticCurveTo(0,83,29,61);ctx.quadraticCurveTo(35,37,24,26);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#f7dc6a';ctx.beginPath();ctx.ellipse(0,54,16,16,0,0,Math.PI*2);ctx.fill();
    const wing=(side)=>{
      ctx.save(); ctx.translate(side*24, 35); ctx.scale(side,1);
      ctx.fillStyle='#fffdf5';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;
      ctx.beginPath();
      ctx.moveTo(0,-7);ctx.quadraticCurveTo(25,-7,32,14);
      ctx.quadraticCurveTo(31,29,21,34);ctx.quadraticCurveTo(15,28,12,31);
      ctx.quadraticCurveTo(5,20,0,17);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.strokeStyle='#d6c5a3';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(9,2);ctx.quadraticCurveTo(17,11,21,24);ctx.stroke();
      ctx.restore();
    };
    wing(-1); wing(1);
    ctx.fillStyle='#f3bd37';roundRect(ctx,-18,74,16,9,4);ctx.fill();ctx.stroke();roundRect(ctx,2,74,16,9,4);ctx.fill();ctx.stroke();
    ctx.strokeStyle=COLORS.ink; ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(-14,83);ctx.lineTo(-19,89);ctx.moveTo(-7,83);ctx.lineTo(-7,89);ctx.moveTo(7,83);ctx.lineTo(5,89);ctx.moveTo(15,83);ctx.lineTo(19,89);ctx.stroke();
    ctx.restore();
    ctx.save(); ctx.translate(0, bob);
    ctx.fillStyle='#e23b3b'; ctx.strokeStyle=COLORS.ink; ctx.lineWidth=3;
    ctx.beginPath();
    ctx.moveTo(-13,-69);
    ctx.quadraticCurveTo(-19,-89,-7,-77);
    ctx.quadraticCurveTo(-4,-96,4,-78);
    ctx.quadraticCurveTo(14,-90,15,-70);
    ctx.quadraticCurveTo(2,-75,-13,-69);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.save(); ctx.translate(48, 58);
    ctx.fillStyle='#fff'; ctx.strokeStyle=COLORS.ink; ctx.lineWidth=2;
    ctx.beginPath(); ctx.ellipse(0,0,11,8,0,0,Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(8,-7,5,0,Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle='#e23b3b'; ctx.beginPath(); ctx.arc(8,-12,2.6,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='#f3d23b'; ctx.beginPath(); ctx.moveTo(12,-7); ctx.lineTo(20,-5); ctx.lineTo(12,-3); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function drawWornGear(bob){
    if (player.mobility==='copter') drawCopterHat(bob);
    if (player.mobility==='web') {
      ctx.fillStyle='#d94c4b'; ctx.strokeStyle=COLORS.ink; ctx.lineWidth=2;
      ctx.beginPath(); ctx.arc(-36, 44, 6, 0, Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.fillStyle='#397fe2'; ctx.beginPath(); ctx.arc(36, 44, 6, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    }
    if (player.mobility==='soap') drawSoapBubble();
    if (player.power==='donut') {
      ctx.fillStyle='#f28c28'; ctx.strokeStyle=COLORS.ink; ctx.lineWidth=3;
      ctx.beginPath(); ctx.moveTo(-22,36); ctx.lineTo(-28,58); ctx.lineTo(28,58); ctx.lineTo(22,36); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.translate(0, bob);
      ctx.fillStyle='#ff7eb3';
      ctx.beginPath(); ctx.ellipse(0, -50, 34, 11, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-30,-50); ctx.quadraticCurveTo(-18,-78,0,-76); ctx.quadraticCurveTo(18,-78,30,-50); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      ctx.fillStyle='#fff'; roundRect(ctx, 22, 30, 14, 16, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle='#6b4428'; ctx.fillRect(24, 33, 10, 6);
    }
    if (player.power==='super') {
      ctx.fillStyle='#f3d23b'; ctx.strokeStyle=COLORS.ink; ctx.lineWidth=2;
      ctx.beginPath(); ctx.moveTo(0,30); ctx.lineTo(4,38); ctx.lineTo(12,38); ctx.lineTo(6,43); ctx.lineTo(8,52); ctx.lineTo(0,46); ctx.lineTo(-8,52); ctx.lineTo(-6,43); ctx.lineTo(-12,38); ctx.lineTo(-4,38); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    if (player.power==='disco') drawDiscoCrown(bob);
    if (player.power==='flock') drawChickenSuit(bob);
    if (player.power==='knight') drawKnightGear(bob);
    if (player.power==='chef') drawChefGear(bob);
    if (player.power==='snow') drawSnowGear(bob);
    if (player.power==='bee') drawBeeGear(bob);
    if (player.power==='phoenix') drawPhoenixGear(bob);
    if (player.power==='boxer') drawBoxerGear(bob);
  }
  function drawDiscoCrown(bob){
    ctx.save();ctx.translate(0,bob);ctx.lineJoin='round';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;
    ctx.fillStyle='#f6d45b';ctx.beginPath();ctx.moveTo(-39,-65);ctx.lineTo(-35,-95);ctx.lineTo(-21,-79);ctx.lineTo(-16,-109);ctx.lineTo(0,-85);ctx.lineTo(16,-109);ctx.lineTo(21,-79);ctx.lineTo(35,-95);ctx.lineTo(39,-65);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#9b74cf';roundRect(ctx,-40,-69,80,14,6);ctx.fill();ctx.stroke();
    for(const [x,y,c] of [[-30,-62,COLORS.cyan],[-15,-62,COLORS.pink],[0,-62,COLORS.yellow],[15,-62,COLORS.green],[30,-62,COLORS.blue]]){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fill();ctx.stroke();}
    ctx.fillStyle='#f4f8ff';ctx.beginPath();ctx.arc(0,-94,19,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.save();ctx.beginPath();ctx.arc(0,-94,18,0,Math.PI*2);ctx.clip();
    for(let row=0;row<5;row++)for(let col=0;col<5;col++){ctx.fillStyle=[COLORS.pink,COLORS.cyan,COLORS.yellow,COLORS.purple,'#fff'][(row+col+Math.floor(elapsed*.004))%5];ctx.fillRect(-18+col*8,-112+row*8,7,7);}
    ctx.restore();
    if(player.activePower==='disco'){
      ctx.strokeStyle='rgba(255,255,255,.82)';ctx.lineWidth=2;for(let i=0;i<4;i++){const a=elapsed*.008+i*Math.PI/2;ctx.beginPath();ctx.moveTo(Math.cos(a)*22,-94+Math.sin(a)*22);ctx.lineTo(Math.cos(a)*32,-94+Math.sin(a)*32);ctx.stroke();}
    }
    ctx.restore();
  }
  function drawMobility(){
    if (player.mobility==='jetpack') { ctx.fillStyle='#737b84';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=4;roundRect(ctx,-34,22,14,38,5);ctx.fill();ctx.stroke();roundRect(ctx,20,22,14,38,5);ctx.fill();ctx.stroke(); if(input.jet&&player.fuel>0&&player.stun<=0){for(const xx of [-27,27]){ctx.fillStyle=COLORS.orange;ctx.beginPath();ctx.moveTo(xx-7,60);ctx.quadraticCurveTo(xx,86+Math.random()*12,xx+7,60);ctx.closePath();ctx.fill();ctx.fillStyle=COLORS.yellow;ctx.beginPath();ctx.moveTo(xx-3,60);ctx.quadraticCurveTo(xx,76+Math.random()*8,xx+3,60);ctx.closePath();ctx.fill();}} return; }
    if (player.mobility==='pogo' || player.mobility==='skates' || player.mobility==='shoes' || player.mobility==='balloon' || player.mobility==='wings' || player.mobility==='copter' || player.mobility==='web' || player.mobility==='soap' || player.mobility==='flight' || player.mobility==='springs' || player.mobility==='moonboots' || player.mobility==='hover' || player.mobility==='bunny' || player.mobility==='dash' || player.mobility==='butterfly' || player.mobility==='angel' || player.mobility==='batwings' || player.mobility==='fairy' || player.mobility==='dragonfly') return;
    if (player.trampolineTimer<=0) return;
    const prog = 1 - player.trampolineTimer/420;
    let scaleX=.2, scaleY=.2, squash=1, rise=0, alpha=1;
    if (prog < .24) {
      const t = prog/.24;
      scaleX = .25 + .9*t;
      scaleY = .18 + .82*t;
    } else if (prog < .42) {
      const t = (prog-.24)/.18;
      scaleX = 1.15;
      scaleY = 1;
      squash = 1 - .25*Math.sin(t*Math.PI);
    } else {
      const t = Math.min(1,(prog-.42)/.58);
      scaleX = 1.1 - .14*t;
      scaleY = 1;
      squash = 1 + .18*Math.sin(t*Math.PI*1.25);
      rise = -10*t;
      alpha = 1 - .82*t;
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(0,89+rise);
    ctx.scale(scaleX, scaleY*squash);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 4;
    roundRect(ctx,-28,-7,56,14,6); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = COLORS.red; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-21,0); ctx.lineTo(21,0); ctx.stroke();
    ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 4; ctx.lineCap='round';
    ctx.beginPath();
    ctx.moveTo(-20,7); ctx.lineTo(-27,20);
    ctx.moveTo(-8,7); ctx.lineTo(-14,18);
    ctx.moveTo(8,7); ctx.lineTo(14,18);
    ctx.moveTo(20,7); ctx.lineTo(27,20);
    ctx.stroke();
    ctx.restore();
  }
  function drawLimb(x1,y1,x2,y2,rot){ctx.save();ctx.translate(x1,y1);ctx.rotate(rot);ctx.strokeStyle=COLORS.ink;ctx.lineWidth=6;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(x2-x1,y2-y1);ctx.lineTo(x2-x1+(x1<0?-12:12),y2-y1+1);ctx.stroke();ctx.restore();}
  function drawArm(x1,y1,x2,y2,rot){ctx.save();ctx.translate(x1,y1);ctx.rotate(rot);ctx.strokeStyle=COLORS.ink;ctx.lineWidth=6;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(x2-x1,y2-y1);ctx.stroke();ctx.restore();}
  function drawHead(bob){
    ctx.save();ctx.translate(0,bob);
    if(heroHeadImage.complete&&heroHeadImage.naturalWidth){
      const dw=104;
      const dh=dw*(heroHeadImage.naturalHeight/heroHeadImage.naturalWidth);
      ctx.save();
      ctx.scale(-1,1);
      ctx.drawImage(heroHeadImage,-dw/2,-dh+30,dw,dh);
      ctx.restore();
    }else{
      ctx.fillStyle='#f5ead9';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=5;ctx.beginPath();ctx.ellipse(0,-17,43,45,0,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.fillStyle=COLORS.yellow;ctx.beginPath();ctx.moveTo(-43,-28);ctx.quadraticCurveTo(-44,-69,-16,-71);ctx.quadraticCurveTo(-8,-92,9,-84);ctx.quadraticCurveTo(27,-91,42,-64);ctx.quadraticCurveTo(53,-48,48,-24);ctx.lineTo(33,-41);ctx.lineTo(18,-59);ctx.lineTo(2,-64);ctx.lineTo(-16,-58);ctx.lineTo(-30,-41);ctx.closePath();ctx.fill(); ctx.strokeStyle=COLORS.yellow; ctx.lineWidth=6; ctx.beginPath(); ctx.moveTo(-20,-59); ctx.lineTo(-18,-87); ctx.moveTo(1,-64); ctx.lineTo(4,-90); ctx.moveTo(20,-59); ctx.lineTo(30,-82); ctx.stroke();
      ctx.strokeStyle=COLORS.blue;ctx.lineWidth=5;for(const ex of [-18,18]){ctx.beginPath();ctx.ellipse(ex,-15,17,22,0,0,Math.PI*2);ctx.stroke();}
      ctx.beginPath();ctx.moveTo(-1,-16);ctx.lineTo(3,-16);ctx.stroke();
      ctx.fillStyle='#fff';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=4;for(const ex of [-18,18]){ctx.beginPath();ctx.ellipse(ex,-15,12,17,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle=COLORS.blue;ctx.beginPath();ctx.ellipse(ex,-11,7,11,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff';}
      ctx.strokeStyle=COLORS.ink;ctx.lineWidth=5;ctx.beginPath();ctx.arc(1,5,17,.05,Math.PI-.35);ctx.stroke();ctx.fillStyle=COLORS.red;ctx.beginPath();ctx.ellipse(12,19,8,15,-.45,0,Math.PI*2);ctx.fill();ctx.stroke();
    }
    ctx.restore();
  }

  function drawSuitHeadCover(kind,bob){
    const colors=SUIT_HEAD_COLORS[kind];
    if(!FULL_HEAD_POWERS.has(kind) || player.activePower!==kind || !colors)return;
    ctx.save();ctx.translate(0,bob);ctx.lineJoin='round';ctx.lineWidth=4;ctx.strokeStyle=COLORS.ink;
    ctx.fillStyle=colors[0];
    ctx.beginPath();ctx.ellipse(0,-23,56,59,0,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle=colors[1];ctx.beginPath();ctx.moveTo(-49,-54);ctx.quadraticCurveTo(0,-90,49,-54);ctx.quadraticCurveTo(26,-66,0,-62);ctx.quadraticCurveTo(-26,-66,-49,-54);ctx.closePath();ctx.fill();
    if(kind==='ninja'||kind==='mech'||kind==='knight'){
      ctx.fillStyle='#202b3c';ctx.lineWidth=3;
      roundRect(ctx,-38,-34,76,27,11);ctx.fill();ctx.stroke();
      ctx.fillStyle=COLORS.cyan;
      for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(side*5,-25);ctx.lineTo(side*31,-25);ctx.lineTo(side*26,-18);ctx.lineTo(side*7,-18);ctx.closePath();ctx.fill();}
    }else{
      ctx.fillStyle='#fff';ctx.lineWidth=2.5;
      for(const side of [-1,1]){ctx.beginPath();ctx.ellipse(side*19,-22,13,16,0,0,Math.PI*2);ctx.fill();ctx.stroke();}
      ctx.fillStyle='#242a31';
      for(const side of [-1,1]){ctx.beginPath();ctx.ellipse(side*19+3,-19,5,8,0,0,Math.PI*2);ctx.fill();}
    }
    ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;
    if(kind==='flock'){
      ctx.fillStyle=COLORS.yellow;ctx.beginPath();ctx.moveTo(0,-9);ctx.lineTo(27,-1);ctx.lineTo(0,7);ctx.closePath();ctx.fill();ctx.stroke();
    }
    ctx.restore();
  }

  function drawSideSneaker(x, y, scale, upper, accent){
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.4;
    ctx.fillStyle = '#2b3138';
    ctx.beginPath();ctx.moveTo(-17,4);ctx.lineTo(18,4);ctx.quadraticCurveTo(30,3,29,9);ctx.quadraticCurveTo(27,13,19,13);ctx.lineTo(-15,12);ctx.quadraticCurveTo(-19,11,-17,4);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(-13, 7, 36, 2.2);
    ctx.fillStyle = upper;
    ctx.beginPath();
    ctx.moveTo(-14, 5);
    ctx.quadraticCurveTo(-16, -4, -8, -9);
    ctx.quadraticCurveTo(2, -13, 12, -8);
    ctx.quadraticCurveTo(25, -6, 27, 1);
    ctx.quadraticCurveTo(30, 5, 20, 6);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(6, -7);
    ctx.quadraticCurveTo(16, -12, 22, 0);
    ctx.lineTo(9, 4);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-6, -4); ctx.lineTo(2, -2);
    ctx.moveTo(-5, -1); ctx.lineTo(3, 1);
    ctx.moveTo(-4, 2); ctx.lineTo(4, 3);
    ctx.stroke();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-10, -2); ctx.quadraticCurveTo(-2, -6, 4, -3); ctx.stroke();
    ctx.fillStyle='#fff';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=1.3;
    ctx.beginPath();ctx.moveTo(19,-4);ctx.quadraticCurveTo(28,-4,28,3);ctx.quadraticCurveTo(24,7,19,5);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle=accent;ctx.beginPath();ctx.moveTo(-13,-3);ctx.lineTo(-11,-6);ctx.lineTo(-9,1);ctx.closePath();ctx.fill();
    ctx.restore();
  }
  function drawShoePair(kind){
    const charging = kind==='springs' && player.springShoeTimer>0 && !player.springShoeLaunched;
    const lift = charging ? 10 : 0;
    const styles = {
      springs:['#f6f3ea','#e23b3b'],
      moonboots:['#eef3f8','#3dce86'],
      hover:['#24303c','#5ce4e7'],
      bunny:['#ffd6e6','#ff4f86'],
      dash:['#fffdf8','#20252b']
    };
    const pair = styles[kind] || ['#fff','#347ed4'];
    for (const sx of [-18, 8]) {
      ctx.save();
      ctx.translate(sx, 74 - lift);
      if (kind==='springs') {
        ctx.strokeStyle = '#9aa3ad';
        ctx.lineWidth = 2.4;
        const coils = charging ? 2 : 4;
        for (let i=0;i<coils;i++) {
          ctx.beginPath();
          ctx.ellipse(2, 12 + i*(charging?7:4.5), 8, charging?3.4:2.2, 0, 0, Math.PI*2);
          ctx.stroke();
        }
      }
      if (kind==='hover') {
        const hot = input.jet && player.fuel>0 && player.stun<=0;
        ctx.fillStyle = hot ? 'rgba(92,228,231,.55)' : 'rgba(92,228,231,.22)';
        ctx.beginPath(); ctx.ellipse(2, hot?18:14, hot?18:12, hot?6:4, 0, 0, Math.PI*2); ctx.fill();
      }
      if (kind==='moonboots') ctx.scale(1.05, 1.28);
      drawSideSneaker(0, 0, 1, pair[0], pair[1]);
      if (kind==='bunny') {
        ctx.fillStyle = '#fff'; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(8, -18, 4, 9, .25, 0, Math.PI*2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(15, -16, 3.6, 8, -.2, 0, Math.PI*2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ff4f86';
        ctx.beginPath(); ctx.arc(8, -18, 1.5, 0, Math.PI*2); ctx.arc(15, -16, 1.5, 0, Math.PI*2); ctx.fill();
      }
      if (kind==='dash') {
        [COLORS.red,COLORS.orange,COLORS.yellow,COLORS.green,COLORS.blue,COLORS.purple].forEach((c,i)=>{
          ctx.strokeStyle = c; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(-10, -4+i*1.6); ctx.lineTo(8, -5+i*1.6); ctx.stroke();
        });
      }
      if (kind==='moonboots') {
        ctx.fillStyle = '#b7ffd8'; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(-1, -2, 5, 3.4, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
  }
  function drawPaperPlane(){
    ctx.fillStyle = '#fff'; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(22,0); ctx.lineTo(-16,-12); ctx.lineTo(-6,0); ctx.lineTo(-16,12); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = COLORS.blue; ctx.beginPath(); ctx.moveTo(16,0); ctx.lineTo(-8,0); ctx.stroke();
    ctx.strokeStyle = '#d5e6f5'; ctx.beginPath(); ctx.moveTo(4,-1); ctx.lineTo(-12,-8); ctx.moveTo(4,1); ctx.lineTo(-12,8); ctx.stroke();
  }
  function drawPopsicle(){
    ctx.fillStyle = '#ff5c8a'; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.5;
    roundRect(ctx,-8,-16,16,24,6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7ecbff'; ctx.fillRect(-8,-4,16,6);
    ctx.fillStyle = '#ffe36a'; ctx.fillRect(-8,2,16,5);
    ctx.fillStyle = '#f3e2c4'; ctx.fillRect(-2,8,4,12); ctx.strokeRect(-2,8,4,12);
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(-3,-10,3,4,0,0,Math.PI*2); ctx.fill();
  }
  function drawHorseshoe(){
    ctx.strokeStyle = '#d7dde4'; ctx.fillStyle = '#c5ced8'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0,2,12,Math.PI*1.15,Math.PI*1.85,true); ctx.stroke();
    ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = COLORS.red;
    ctx.beginPath(); ctx.arc(-8,10,2.2,0,Math.PI*2); ctx.arc(8,10,2.2,0,Math.PI*2); ctx.fill();
  }
  function drawPizzaWheel(){
    ctx.fillStyle = '#f0c14a'; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0,0,16,0,Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e23b3b';
    for (let i=0;i<5;i++){const a=i*1.25; ctx.beginPath(); ctx.arc(Math.cos(a)*6, Math.sin(a)*6, 2.3, 0, Math.PI*2); ctx.fill();}
    ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-4,-4); ctx.lineTo(7,6); ctx.moveTo(5,-6); ctx.lineTo(-6,5); ctx.stroke();
  }
  function drawOneFeather(fill, vein){
    ctx.fillStyle = fill; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-16,0);
    ctx.quadraticCurveTo(-4,-10,16,-2);
    ctx.quadraticCurveTo(6,0,16,2);
    ctx.quadraticCurveTo(-4,10,-16,0);
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = vein; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-14,0); ctx.lineTo(14,0); ctx.stroke();
  }
  function drawLollipopHead(){
    ctx.strokeStyle = '#f3e2c4'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0,6); ctx.lineTo(0,20); ctx.stroke();
    const cols = [COLORS.red, COLORS.pink, '#fff', COLORS.yellow];
    for (let i=3;i>=0;i--) { ctx.fillStyle = cols[i%4]; ctx.beginPath(); ctx.arc(0,0,5+i*3,0,Math.PI*2); ctx.fill(); }
    ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0,0,14,0,Math.PI*2); ctx.stroke();
  }
  function drawWingSet(kind){
    const active = player.wingFlap > 0.35 || (input.jet && player.fuel>0);
    const speed = kind==='dragonfly' && active ? 0.28 : kind==='fairy' ? 0.09 : kind==='butterfly' ? 0.06 : 0.03;
    const flap = Math.sin(elapsed*speed) * (active ? 0.55 : 0.12);
    if (kind==='butterfly') drawButterflyWings(flap);
    else if (kind==='angel') drawAngelWings(flap);
    else if (kind==='batwings') drawBatWings(flap);
    else if (kind==='fairy') drawFairyWings(flap);
    else if (kind==='dragonfly') drawDragonflyWings(flap, active);
  }
  function drawButterflyWings(flap){
    const spots = [[COLORS.yellow, COLORS.red],[COLORS.cyan, COLORS.purple]];
    for (const side of [-1,1]) {
      ctx.save();
      ctx.translate(0, 22);
      ctx.scale(side, 1);
      ctx.rotate(-0.15 - flap);
      ctx.fillStyle = side<0 ? '#ff8ec8' : '#7ecbff';
      ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(42, -18, 36, 24, -0.4, 0, Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = side<0 ? '#ffe36a' : '#d7b0ff';
      ctx.beginPath(); ctx.ellipse(34, 16, 26, 18, 0.3, 0, Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = spots[side<0?0:1][0];
      ctx.beginPath(); ctx.arc(48, -20, 7, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = spots[side<0?0:1][1];
      ctx.beginPath(); ctx.arc(30, 14, 5, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = 'rgba(32,37,43,.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(8,-4); ctx.quadraticCurveTo(30,-28,62,-16); ctx.moveTo(8,6); ctx.quadraticCurveTo(28,20,52,16); ctx.stroke();
      ctx.restore();
    }
  }
  function drawAngelWings(flap){
    for (const side of [-1,1]) {
      ctx.save();
      ctx.translate(0, 32);
      ctx.scale(side, 1);
      ctx.rotate(-.12-flap*.28);
      ctx.fillStyle='#fffdf5';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.lineJoin='round';
      ctx.beginPath();ctx.moveTo(4,7);ctx.quadraticCurveTo(22,-49,58,-77);
      ctx.quadraticCurveTo(82,-97,107,-83);ctx.quadraticCurveTo(114,-75,104,-58);
      ctx.quadraticCurveTo(110,-46,96,-35);ctx.quadraticCurveTo(99,-21,79,-15);
      ctx.quadraticCurveTo(74,0,56,2);ctx.quadraticCurveTo(40,17,22,13);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle='#fff';
      for(let i=0;i<5;i++){
        const x=32+i*15,y=-51+i*8;
        ctx.beginPath();ctx.moveTo(13+i*9,3);ctx.quadraticCurveTo(x-4,y-21,x+11,y-11);
        ctx.quadraticCurveTo(x+21,y+1,x+2,y+15);ctx.quadraticCurveTo(x-9,y+13,13+i*9,3);
        ctx.fill();ctx.stroke();
      }
      ctx.strokeStyle='#e8d68f';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(8,7);ctx.quadraticCurveTo(44,-62,99,-78);ctx.stroke();
      ctx.restore();
    }
  }
  function drawBatWings(flap){
    const fold = player.wingFlap<0.2 ? .08 : 0;
    for (const side of [-1,1]) {
      ctx.save();
      ctx.translate(0, 30);
      ctx.scale(side, 1);
      ctx.rotate(-.1-flap*.5+fold);
      ctx.fillStyle = '#46305d'; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 3; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(4, 8);
      ctx.lineTo(31, -78);
      ctx.lineTo(48, -45);
      ctx.lineTo(79, -69);
      ctx.lineTo(88, -35);
      ctx.lineTo(119, -39);
      ctx.lineTo(105, 1);
      ctx.quadraticCurveTo(92, -9, 82, 10);
      ctx.quadraticCurveTo(66, -4, 54, 16);
      ctx.quadraticCurveTo(34, 1, 21, 18);
      ctx.quadraticCurveTo(12, 10, 4, 14);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle='rgba(162,113,181,.25)';ctx.beginPath();ctx.moveTo(9,8);ctx.lineTo(31,-68);ctx.lineTo(78,-58);ctx.lineTo(108,-30);ctx.quadraticCurveTo(73,8,24,12);ctx.closePath();ctx.fill();
      ctx.strokeStyle = '#1a1224'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(6, 8); ctx.lineTo(31, -78);
      ctx.moveTo(6, 8); ctx.lineTo(79, -69);
      ctx.moveTo(6, 8); ctx.lineTo(119, -39);
      ctx.stroke();
      ctx.restore();
    }
  }
  function drawFairyWings(flap){
    for (const side of [-1,1]) {
      ctx.save();
      ctx.translate(0, 18);
      ctx.scale(side, 1);
      ctx.rotate(flap*0.8);
      ctx.globalAlpha = .72;
      const g = ctx.createLinearGradient(0,-30,70,30);
      g.addColorStop(0,'#fff'); g.addColorStop(.4,'#ffb3e0'); g.addColorStop(1,'#b9f3ff');
      ctx.fillStyle = g; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(28, -10, 24, 14, -0.5, 0, Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(22, 12, 18, 10, 0.4, 0, Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.globalAlpha = .9; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(36+Math.sin(elapsed*.02)*2, -12, 2, 0, Math.PI*2); ctx.fill();
      ctx.restore();
    }
  }
  function drawDragonflyWings(flap, active){
    ctx.save();
    ctx.globalAlpha = active ? .55 : .8;
    for (const side of [-1,1]) {
      for (const layer of [0,1]) {
        ctx.save();
        ctx.translate(0, 16+layer*10);
        ctx.scale(side, 1);
        ctx.rotate((layer?0.15:-0.45) + flap*(layer?-1:1));
        ctx.strokeStyle = layer ? '#7dffb3' : '#7ecbff';
        ctx.fillStyle = layer ? 'rgba(125,255,179,.35)' : 'rgba(126,203,255,.35)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(48, 0, 46, 10, -0.15, 0, Math.PI*2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.7)';
        ctx.beginPath(); ctx.moveTo(10,0); ctx.lineTo(80,-2); ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }
  function drawKnightGear(bob){
    ctx.save();
    ctx.fillStyle='#d8e1e9';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;
    roundRect(ctx,-27,22,54,40,10);ctx.fill();ctx.stroke();
    ctx.fillStyle='#a8bac9';roundRect(ctx,-9,24,18,32,5);ctx.fill();ctx.stroke();
    ctx.fillStyle=COLORS.red;ctx.fillRect(-26,50,52,7);
    for(const side of [-1,1]){ctx.fillStyle='#edf3f8';ctx.beginPath();ctx.ellipse(side*27,30,13,11,0,0,Math.PI*2);ctx.fill();ctx.stroke();}
    ctx.save();ctx.translate(0,bob);
    ctx.fillStyle='#c5d0dc';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(-44,-55);ctx.quadraticCurveTo(-37,-90,0,-91);ctx.quadraticCurveTo(37,-90,44,-55);ctx.lineTo(36,-47);ctx.quadraticCurveTo(0,-76,-36,-47);ctx.closePath();ctx.fill();ctx.stroke();
    for(const side of [-1,1]){
      ctx.fillStyle='#adbcc9';ctx.beginPath();ctx.moveTo(side*39,-53);ctx.lineTo(side*52,-49);ctx.lineTo(side*49,0);ctx.lineTo(side*32,9);ctx.lineTo(side*28,-8);ctx.lineTo(side*39,-18);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.strokeStyle='#edf3f8';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(side*44,-42);ctx.lineTo(side*40,-3);ctx.stroke();ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;
    }
    ctx.fillStyle=COLORS.red;ctx.beginPath();ctx.moveTo(-5,-84);ctx.quadraticCurveTo(0,-105,8,-101);ctx.lineTo(5,-82);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.restore();
    ctx.save();ctx.translate(-42,39);ctx.fillStyle='#a8bac9';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;
    ctx.beginPath();ctx.ellipse(0,0,20,25,0,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.strokeStyle=COLORS.red;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-11,0);ctx.lineTo(11,0);ctx.moveTo(0,-13);ctx.lineTo(0,13);ctx.stroke();ctx.restore();
    const extended=player.activePower==='knight'&&player.slashTimer>0;
    ctx.strokeStyle=COLORS.ink;ctx.lineWidth=10;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(18,36);ctx.lineTo(extended?117:76,33);ctx.stroke();
    ctx.strokeStyle='#d8e2eb';ctx.lineWidth=6;ctx.stroke();
    ctx.fillStyle='#eef6fa';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(extended?147:104,32);ctx.lineTo(extended?112:71,23);ctx.lineTo(extended?113:72,42);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle=COLORS.red;roundRect(ctx,25,25,8,22,3);ctx.fill();ctx.stroke();
    ctx.restore();
  }
  function drawChefGear(bob){
    ctx.save();
    ctx.fillStyle = '#fff'; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-24,24); ctx.lineTo(-28,62); ctx.lineTo(28,62); ctx.lineTo(24,24); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e23b3b'; ctx.fillRect(-24,48,48,6);
    ctx.save(); ctx.translate(0, bob);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(-28,-68); ctx.lineTo(28,-68); ctx.lineTo(25,-78); ctx.lineTo(-25,-78); ctx.closePath(); ctx.fill(); ctx.stroke();
    for(const x of [-16,0,16]){ctx.beginPath();ctx.ellipse(x,-86,13,14,0,0,Math.PI*2);ctx.fill();ctx.stroke();}
    ctx.fillStyle='#fff';ctx.fillRect(-23,-79,46,12);ctx.strokeRect(-23,-79,46,12);
    ctx.restore();
    ctx.restore();
  }
  function drawSnowGear(bob){
    ctx.save();
    ctx.fillStyle = '#f4fbff'; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 3;
    roundRect(ctx,-26,22,52,42,10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7ecbff'; ctx.fillRect(-26,40,52,8);
    ctx.fillStyle = COLORS.red;
    for (const sx of [-16,16]) { ctx.beginPath(); ctx.arc(sx, 70, 6, 0, Math.PI*2); ctx.fill(); ctx.stroke(); }
    ctx.save(); ctx.translate(0, bob);
    ctx.fillStyle = '#e23b3b';
    ctx.beginPath(); ctx.moveTo(-31,-69);ctx.quadraticCurveTo(-24,-89,0,-91);ctx.quadraticCurveTo(24,-89,31,-69);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#fff';roundRect(ctx,-31,-75,62,12,6);ctx.fill();ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(25,-88,6,0,Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#d94c4b';
    ctx.beginPath(); ctx.moveTo(-8,28); ctx.quadraticCurveTo(-30,40,-24,58); ctx.quadraticCurveTo(-10,46,-2,36); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function drawBeeWings(){
    const buzz=Math.sin(elapsed*(input.jet ? .05 : .02))*.13;
    ctx.save();ctx.lineWidth=2.5;ctx.strokeStyle='#829bb3';
    for(const side of [-1,1]){
      ctx.save();ctx.translate(side*20,27);ctx.rotate(side*buzz);
      ctx.fillStyle='rgba(220,240,255,.8)';
      ctx.beginPath();ctx.ellipse(side*24,-18,30,14,-side*.38,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.beginPath();ctx.ellipse(side*27,3,25,11,side*.22,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(0,-6);ctx.lineTo(side*48,-28);ctx.moveTo(0,2);ctx.lineTo(side*46,5);ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  function drawBeeGear(bob){
    ctx.save();
    ctx.fillStyle = COLORS.yellow; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 3;
    roundRect(ctx,-24,20,48,40,12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#20252b';
    ctx.fillRect(-24,28,48,6); ctx.fillRect(-24,42,48,6);
    ctx.save(); ctx.translate(0, bob);
    ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;ctx.lineCap='round';
    for(const side of [-1,1]){
      ctx.beginPath();ctx.moveTo(side*21,-69);ctx.quadraticCurveTo(side*25,-91,side*42,-104);ctx.stroke();
      ctx.fillStyle='#20252b';ctx.beginPath();ctx.arc(side*21,-69,4,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=COLORS.yellow;ctx.beginPath();ctx.arc(side*42,-104,6,0,Math.PI*2);ctx.fill();ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  }
  function drawPhoenixCloakBack(){
    const sway=Math.sin(elapsed*.012)*5;
    ctx.save();ctx.fillStyle='#c73b38';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(-24,22);ctx.quadraticCurveTo(-41,49,-38,91);ctx.quadraticCurveTo(-21,77,-12+sway,104);ctx.quadraticCurveTo(0,82,8+sway,106);ctx.quadraticCurveTo(25,75,39,91);ctx.quadraticCurveTo(38,46,24,22);ctx.closePath();ctx.fill();ctx.stroke();
    for(const side of [-1,1]){ctx.fillStyle=COLORS.orange;ctx.beginPath();ctx.moveTo(side*17,49);ctx.quadraticCurveTo(side*41,61,side*22,93);ctx.quadraticCurveTo(side*24,72,side*8,61);ctx.closePath();ctx.fill();}
    ctx.restore();
  }
  function drawPhoenixGear(bob){
    ctx.save();ctx.fillStyle=COLORS.orange;ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(-30,25);ctx.quadraticCurveTo(0,11,30,25);ctx.lineTo(19,43);ctx.quadraticCurveTo(0,31,-19,43);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.save();ctx.translate(0,bob);ctx.fillStyle='#e95739';
    ctx.beginPath();ctx.moveTo(-28,-69);ctx.quadraticCurveTo(0,-78,28,-69);ctx.lineTo(23,-62);ctx.quadraticCurveTo(0,-69,-23,-62);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle=COLORS.yellow;ctx.beginPath();ctx.moveTo(-5,-70);ctx.quadraticCurveTo(-7,-89,1,-95);ctx.quadraticCurveTo(10,-83,6,-69);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.restore();ctx.restore();
  }
  function drawBigBoxingGlove(scale=1){
    ctx.save();ctx.scale(scale,scale);ctx.fillStyle='#e23b3b';ctx.strokeStyle=COLORS.ink;ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(-12,11);ctx.quadraticCurveTo(-22,0,-17,-13);ctx.quadraticCurveTo(-12,-25,5,-25);ctx.quadraticCurveTo(22,-25,25,-9);ctx.quadraticCurveTo(29,3,17,11);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.ellipse(-15,-3,9,10,-.35,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle='#fff';roundRect(ctx,-12,10,29,9,3);ctx.fill();ctx.stroke();
    ctx.restore();
  }
  function drawBoxerGear(bob){
    ctx.save();
    ctx.fillStyle = '#fff'; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 3;
    ctx.save(); ctx.translate(0, bob);
    ctx.beginPath();ctx.moveTo(-30,-69);ctx.quadraticCurveTo(0,-76,30,-69);ctx.lineTo(28,-62);ctx.quadraticCurveTo(0,-68,-28,-62);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.restore();
    for (const side of [-1,1]) {
      ctx.save();
      ctx.translate(side*(34+(side>0&&player.slashTimer>0?10:0)),39);
      drawBigBoxingGlove(.72);
      ctx.restore();
    }
    ctx.restore();
  }
  function drawParticles(){for(const p of particles){ctx.globalAlpha=Math.max(0,p.life/p.max);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;}
  function drawBossBar(){const w=Math.min(430,W-24),x=(W-w)/2,y=W<600?170:118;ctx.fillStyle='rgba(17,22,28,.76)';roundRect(ctx,x,y,w,24,12);ctx.fill();ctx.fillStyle=boss.type==='prism'?'#8be4f7':boss.type==='moon'?'#ff8ab0':boss.type==='wyrm'?'#ffb03a':'#ff5d73';roundRect(ctx,x+4,y+4,Math.max(0,(w-8)*(boss.hp/boss.maxHp)),16,8);ctx.fill();ctx.fillStyle='rgba(17,22,28,.82)';roundRect(ctx,W/2-82,y-29,164,20,9);ctx.fill();ctx.fillStyle='#fff';ctx.font='900 14px system-ui';ctx.textAlign='center';ctx.fillText(boss.title,W/2,y-14);ctx.textAlign='left';}

  function roundRect(c,x,y,w,h,r){r=Math.min(r,w/2,h/2);c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
  function starPath(c,x,y,n,outer,inner){c.beginPath();for(let i=0;i<n*2;i++){const a=-Math.PI/2+i*Math.PI/n,r=i%2?inner:outer,xx=x+Math.cos(a)*r,yy=y+Math.sin(a)*r;i?c.lineTo(xx,yy):c.moveTo(xx,yy);}c.closePath();}

  function loop(t){
    const dt=Math.min(33,Math.max(0,t-lastTime));lastTime=t;
    if(gameState==='gameScreen'){pollGamepad();update(dt);draw();}
    else if (ui.settingsModal && !ui.settingsModal.hidden) pollPadSettings();
    raf=requestAnimationFrame(loop);
  }

  const levelPreviewCache = new Map();
  function levelPreview(world, index){
    if(levelPreviewCache.has(index))return levelPreviewCache.get(index);
    const preview=document.createElement('canvas');
    preview.width=320;preview.height=180;
    const previewCtx=preview.getContext('2d');
    if(!previewCtx)return '';
    const old={ctx,W,level,camera,elapsed,movingPlatforms,pickups,enemies,boss,player};
    try{
      ctx=previewCtx;ctx.scale(.25,.25);
      W=1280;level=world;camera={x:0,y:0};elapsed=0;movingPlatforms=[];boss=null;player={x:0};
      const firstCrayon=world.crayons[0];
      pickups=firstCrayon?[{type:'crayon',x:firstCrayon[0],y:firstCrayon[1],color:COLORS.red,collected:false}]:[];
      enemies=(world.enemies||[]).filter(e=>e[1]<1200).slice(0,2).map(makeEnemy);
      drawBackground();
      ctx.save();ctx.translate(-camera.x,-camera.y);
      drawPlatforms();drawHazards();drawTraps();drawPickups();drawEnemies();
      ctx.restore();
      drawForeground();
      const image=preview.toDataURL('image/webp',.82);
      levelPreviewCache.set(index,image);
      return image;
    }finally{
      ({ctx,W,level,camera,elapsed,movingPlatforms,pickups,enemies,boss,player}=old);
    }
  }

  function buildLevelGrid(){
    ui.levelGrid.innerHTML='';
    LEVELS.forEach((l,i)=>{
      const open = save.cheat || i < save.unlocked;
      const b=document.createElement('button');b.className='level-card'+(!open?' locked':'');b.disabled=!open;
      const best=save.best[String(i)]?`Best: ${save.best[String(i)]}s`:'Not cleared yet';
      b.innerHTML=`<span class="level-preview"><img src="${levelPreview(l,i)}" alt="" decoding="async" />${open?'':'<span class="level-preview-lock" aria-hidden="true">🔒</span>'}</span><span class="level-card-copy"><span class="num">${i+1}</span><strong>${l.name}</strong><small>${open?best:'🔒 Clear the previous world'}</small></span>`;
      b.addEventListener('click',()=>startLevel(i,false));ui.levelGrid.appendChild(b);
    });
  }

  function composeHeld(touch, key, pad) {
    return {
      left: !!(touch.left || key.left || pad.left),
      right: !!(touch.right || key.right || pad.right),
      jet: !!(touch.jet || key.jet || pad.jet),
      fire: !!(touch.fire || key.fire || pad.fire),
    };
  }

  function reverseVelocity(vx, dir, max) {
    const cap = Math.max(0, max);
    if (dir < 0 && vx > 0) return -Math.min(vx, cap);
    if (dir > 0 && vx < 0) return Math.min(-vx, cap);
    return vx;
  }

  function steerDirection(dx) {
    const dead = 6;
    if (dx < -dead) return -1;
    if (dx > dead) return 1;
    return 0;
  }

  function steerFromPoint(clientX, clientY, rect, previous) {
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    const cx = width / 2;
    const cy = height / 2;
    const dx = clientX - rect.left - cx;
    const dy = clientY - rect.top - cy;
    const radius = Math.min(width, height) / 2;
    const travel = radius * 0.42;
    const dist = Math.hypot(dx, dy);
    const scale = dist > travel ? travel / dist : 1;
    const outside = dist > radius + 16;
    const dir = outside && Math.abs(dx) <= 6 && previous !== 0
      ? previous
      : steerDirection(dx);
    return {
      dir,
      nubX: cx + dx * scale,
      nubY: cy + dy * scale,
      latched: outside && dir !== 0,
    };
  }

  function bindMoveZone(zone, nub) {
    let pointerId = null;
    let dir = 0;
    // iOS WebKit can show its long-press loupe even with user-select disabled.
    // Cancel the native touch gesture only on the movement control.
    zone.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
    const release = (id) => {
      if (pointerId === null) return;
      if (id != null && id !== pointerId) return;
      pointerId = null;
      dir = 0;
      chord.touch.left = false;
      chord.touch.right = false;
      composeInput();
      zone.classList.remove('holding', 'dir-left', 'dir-right', 'latched');
      zone.style.removeProperty('--nub-x');
      zone.style.removeProperty('--nub-y');
    };
    const place = (event) => {
      if (event.pointerId !== pointerId) return;
      const next = steerFromPoint(event.clientX, event.clientY, zone.getBoundingClientRect(), dir);
      dir = next.dir;
      chord.touch.left = dir < 0;
      chord.touch.right = dir > 0;
      composeInput();
      zone.classList.add('holding');
      zone.classList.toggle('dir-left', dir < 0);
      zone.classList.toggle('dir-right', dir > 0);
      zone.classList.toggle('latched', next.latched);
      zone.style.setProperty('--nub-x', `${next.nubX}px`);
      zone.style.setProperty('--nub-y', `${next.nubY}px`);
    };
    zone.addEventListener('pointerdown', (event) => {
      if (pointerId !== null || event.button !== 0) return;
      event.preventDefault();
      initAudio();
      pointerId = event.pointerId;
      dir = 0;
      try { zone.setPointerCapture(event.pointerId); } catch {}
      place(event);
    }, { passive: false });
    zone.addEventListener('pointermove', place, { passive: true });
    document.addEventListener('pointermove', place, { passive: true });
    document.addEventListener('pointerup', (event) => release(event.pointerId), { passive: true });
    document.addEventListener('pointercancel', (event) => release(event.pointerId), { passive: true });
    releaseMove = () => release();
  }

  function setHoldButton(el,key){
    const clear = (pointerId=null) => {
      const activeId = holdState.get(key);
      if (pointerId === null || activeId === pointerId || activeId == null) {
        holdState.delete(key);
        chord.touch[key] = false;
        composeInput();
        el.classList.remove('active');
      }
    };
    const down = e => {
      e.preventDefault();
      initAudio();
      holdState.set(key, e.pointerId);
      chord.touch[key] = true;
      if(key==='jet')input.jetQueued=true;
      composeInput();
      el.classList.add('active');
      try { el.setPointerCapture?.(e.pointerId); } catch {}
    };
    const up = e => {
      e.preventDefault();
      clear(e.pointerId);
      try { if (el.hasPointerCapture?.(e.pointerId)) el.releasePointerCapture(e.pointerId); } catch {}
    };
    el.addEventListener('pointerdown',down,{passive:false});
    el.addEventListener('pointerup',up,{passive:false});
    el.addEventListener('pointercancel',up,{passive:false});
    document.addEventListener('pointerup',e=>clear(e.pointerId),{passive:true});
    document.addEventListener('pointercancel',e=>clear(e.pointerId),{passive:true});
  }

  document.querySelectorAll('[data-hold]').forEach(el=>setHoldButton(el,el.dataset.hold));
  {
    const moveZone = $('#moveZone');
    const moveNub = $('#moveNub');
    if (moveZone && moveNub) bindMoveZone(moveZone, moveNub);
  }
  function setTapButton(el, onPress){
    const release = (id) => {
      const active = el.dataset.pointer;
      if (!active) return;
      if (id != null && String(id) !== active) return;
      delete el.dataset.pointer;
      el.classList.remove('active');
      try { if (el.hasPointerCapture?.(id)) el.releasePointerCapture(id); } catch {}
    };
    el.addEventListener('pointerdown', (event) => {
      if (el.dataset.pointer || event.button !== 0) return;
      event.preventDefault();
      initAudio();
      el.dataset.pointer = String(event.pointerId);
      onPress();
      el.classList.add('active');
      try { el.setPointerCapture(event.pointerId); } catch {}
    }, {passive:false});
    el.addEventListener('pointerup', (event) => release(event.pointerId), {passive:false});
    el.addEventListener('pointercancel', (event) => release(event.pointerId), {passive:false});
    document.addEventListener('pointerup', (event) => release(event.pointerId), {passive:true});
    document.addEventListener('pointercancel', (event) => release(event.pointerId), {passive:true});
  }
  document.querySelectorAll('[data-action="jump"]').forEach(el=>setTapButton(el, ()=>{ input.jumpQueued = true; }));
  document.querySelectorAll('[data-action="special"]').forEach(el=>setTapButton(el, ()=>{ activatePower(); }));

  addEventListener('blur', resetHoldInputs);
  addEventListener('pagehide', resetHoldInputs);
  addEventListener('orientationchange', resetHoldInputs);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) resetHoldInputs(); });
  document.addEventListener('touchcancel', (event) => {
    if (event.touches.length === 0) resetHoldInputs();
  }, {passive:true});

  addEventListener('keydown',e=>{
    if(['ArrowLeft','ArrowRight','ArrowUp',' ','KeyA','KeyD','KeyW','KeyJ','KeyX','KeyQ','KeyE','Escape'].includes(e.code))e.preventDefault();
    if(weaponPickerOpen){
      if(e.code==='Escape') closeWeaponPicker();
      return;
    }
    if(e.code==='ArrowLeft'||e.code==='KeyA')chord.key.left=true;
    if(e.code==='ArrowRight'||e.code==='KeyD')chord.key.right=true;
    if(e.code==='ArrowUp'||e.code==='KeyW'||e.code==='Space')input.jumpQueued=true;
    if(e.code==='KeyJ'){
      if(!chord.key.jet)input.jetQueued=true;
      chord.key.jet=true;
    }
    if(e.code==='KeyX')chord.key.fire=true;
    composeInput();
    if(e.code==='KeyQ')swapWeapon();
    if(e.code==='KeyE')activatePower();
    if(e.code==='Escape' && ui.settingsModal && !ui.settingsModal.hidden){ closeSettings(); return; }
    if(e.code==='Escape'&&gameState==='gameScreen')pauseGame();
    initAudio();
  },{passive:false});
  addEventListener('keyup',e=>{
    if(e.code==='ArrowLeft'||e.code==='KeyA')chord.key.left=false;
    if(e.code==='ArrowRight'||e.code==='KeyD')chord.key.right=false;
    if(e.code==='KeyJ')chord.key.jet=false;
    if(e.code==='KeyX')chord.key.fire=false;
    composeInput();
  });

  function padPressed(pad, index){ return !!pad.buttons[index]?.pressed; }
  function pollGamepad(){
    const p = connectedPad();
    if (!p) {
      if (chord.pad.left || chord.pad.right || chord.pad.jet || chord.pad.fire) {
        chord.pad.left = false;
        chord.pad.right = false;
        chord.pad.jet = false;
        chord.pad.fire = false;
        composeInput();
      }
      return;
    }
    const bind = save.pad;
    chord.pad.left = p.axes[0] < -.25 || padPressed(p, 14);
    chord.pad.right = p.axes[0] > .25 || padPressed(p, 15);
    chord.pad.jet = padPressed(p, bind.jet);
    chord.pad.fire = padPressed(p, bind.fire);
    composeInput();
    if (padPressed(p, bind.jump) && !pollGamepad.jumpLock) { input.jumpQueued = true; pollGamepad.jumpLock = true; }
    if (!padPressed(p, bind.jump)) pollGamepad.jumpLock = false;
    if (padPressed(p, bind.power) && !pollGamepad.swapLock) { activatePower(); pollGamepad.swapLock = true; }
    if (!padPressed(p, bind.power)) pollGamepad.swapLock = false;
    if (padPressed(p, bind.weapon) && !pollGamepad.weaponLock) { swapWeapon(); pollGamepad.weaponLock = true; }
    if (!padPressed(p, bind.weapon)) pollGamepad.weaponLock = false;
  }
  function assignPadButton(action, button){
    const previous = save.pad[action];
    for (const key of Object.keys(save.pad)) {
      if (key !== action && save.pad[key] === button) save.pad[key] = previous;
    }
    save.pad[action] = button;
  }
  function renderPadUI(){
    const pad = connectedPad();
    const name = pad ? (pad.id || 'Controller') : '';
    ui.padStatus.textContent = pad ? `${name} connected` : 'No controller connected';
    ui.padBinds.replaceChildren();
    for (const action of PAD_ACTIONS) {
      const row = document.createElement('div');
      row.className = 'pad-row';
      const label = document.createElement('span');
      label.textContent = action.label;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pad-bind';
      const listening = padCapture === action.id;
      btn.textContent = listening ? 'Press…' : padButtonName(save.pad[action.id]);
      btn.classList.toggle('listening', listening);
      btn.setAttribute('aria-pressed', String(listening));
      btn.setAttribute('aria-label', `${action.label} button`);
      btn.addEventListener('click', () => armPadCapture(action.id));
      row.append(label, btn);
      ui.padBinds.append(row);
    }
  }
  function armPadCapture(action){
    if (padCapture === action) { padCapture = null; padHeld.clear(); renderPadUI(); return; }
    padCapture = action;
    padHeld = new Set();
    const pad = connectedPad();
    if (pad) pad.buttons.forEach((button, index) => { if (button?.pressed) padHeld.add(index); });
    renderPadUI();
  }
  function pollPadSettings(){
    const pad = connectedPad();
    const status = pad ? `${pad.id || 'Controller'} connected` : 'No controller connected';
    if (ui.padStatus.textContent !== status) ui.padStatus.textContent = status;
    if (!pad || !padCapture) return;
    for (let i = 0; i < pad.buttons.length; i++) {
      const down = !!pad.buttons[i]?.pressed;
      if (down && !padHeld.has(i)) {
        assignPadButton(padCapture, i);
        padCapture = null;
        padHeld.clear();
        renderPadUI();
        writeSave();
        if (soundOn) { initAudio(); beep(680, .05, 'triangle', .1, 60); }
        return;
      }
      if (!down) padHeld.delete(i);
    }
  }

  function pauseGame(){ if(gameState!=='gameScreen')return;showScreen('pauseScreen'); }
  function resumeGame(){showScreen('gameScreen');lastTime=performance.now();}

  $('#mobilityPrev').addEventListener('click',()=>cycleLoadout('mobility',-1));
  $('#mobilityNext').addEventListener('click',()=>cycleLoadout('mobility',1));
  $('#powerPrev').addEventListener('click',()=>cycleLoadout('power',-1));
  $('#powerNext').addEventListener('click',()=>cycleLoadout('power',1));
  $('#weaponPrev').addEventListener('click',()=>cycleLoadout('weapon',-1));
  $('#weaponNext').addEventListener('click',()=>cycleLoadout('weapon',1));
  $('#cheatBtn').addEventListener('click',toggleCheatMode);
  ui.weaponHud?.addEventListener('click',openWeaponPicker);
  $('#weaponPickerClose')?.addEventListener('click',closeWeaponPicker);
  ui.weaponPicker?.addEventListener('click',event=>{if(event.target===ui.weaponPicker)closeWeaponPicker();});
  $('#playBtn').addEventListener('click',()=>startLevel(save.cheat ? 0 : Math.min(save.unlocked-1,LEVELS.length-1),false));
  $('#levelSelectBtn').addEventListener('click',()=>{buildLevelGrid();showScreen('levelSelectScreen');});
  document.querySelectorAll('[data-back="title"]').forEach(b=>b.addEventListener('click',()=>showScreen('titleScreen')));
  $('#pauseBtn').addEventListener('click',pauseGame);$('#resumeBtn').addEventListener('click',resumeGame);
  $('#restartLevelBtn').addEventListener('click',()=>startLevel(currentLevel,false));
  $('#pauseLevelsBtn').addEventListener('click',()=>{buildLevelGrid();showScreen('levelSelectScreen');});
  $('#pauseTitleBtn').addEventListener('click',()=>showScreen('titleScreen'));
  $('#retryBtn').addEventListener('click',()=>startLevel(currentLevel,false));
  $('#gameOverLevelsBtn').addEventListener('click',()=>{buildLevelGrid();showScreen('levelSelectScreen');});
  $('#completeLevelsBtn').addEventListener('click',()=>{buildLevelGrid();showScreen('levelSelectScreen');});
  ui.nextLevel.addEventListener('click',()=>startLevel(Math.min(currentLevel+1,LEVELS.length-1),true));

  function renderSettingsUI(){
    ui.sound.textContent = soundOn ? 'Sound: On' : 'Sound: Off';
    ui.sound.classList.toggle('on', soundOn);
    ui.sound.setAttribute('aria-pressed', String(soundOn));
    const artButton=$('#artBtn');
    artButton.textContent=save.art===false?'Blender Art: Off':'Blender Art: On';
    artButton.setAttribute('aria-pressed',String(save.art!==false));
    ui.sfxVolume.value = String(save.sfxVolume);
    ui.sfxVolumeLabel.textContent = `${save.sfxVolume}%`;
    ui.musicVolume.value = String(save.musicVolume);
    ui.musicVolumeLabel.textContent = `${save.musicVolume}%`;
    renderPadUI();
  }
  function openSettings(from){
    settingsReturn = from || ui.settingsOpen;
    renderSettingsUI();
    ui.settingsModal.hidden = false;
    ui.settingsClose.focus();
  }
  function closeSettings(){
    if (ui.settingsModal.hidden) return;
    padCapture = null;
    padHeld.clear();
    writeSave();
    ui.settingsModal.hidden = true;
    (settingsReturn || ui.settingsOpen).focus();
  }
  function setVolume(kind, raw, preview){
    const value = clampVolume(raw);
    if (kind === 'sfx') save.sfxVolume = value;
    else save.musicVolume = value;
    applyAudioLevels();
    if (kind === 'sfx') ui.sfxVolumeLabel.textContent = `${value}%`;
    else ui.musicVolumeLabel.textContent = `${value}%`;
    if (!preview || !soundOn) return;
    initAudio();
    if (kind === 'sfx') {
      if (menuUnlocked && menuCues.has('tap')) playMenuCue('tap', 0.75);
      else beep(620, .05, 'triangle', .12, 40);
    } else if (!menuBed || menuBed.paused) musicNote(76, .1, 'triangle', .08);
  }
  $('#soundBtn').addEventListener('click',()=>{
    soundOn=!soundOn;
    renderSettingsUI();
    writeSave();
    if(soundOn){
      initAudio();
      if (menuUnlocked && menuCues.has('confirm')) playMenuCue('confirm', 0.8);
      else beep(520,.08,'triangle',.15,120);
      if(gameState==='gameScreen') startMusic(currentLevel);
      else if (MENU_MUSIC_SCREENS.has(gameState)) startMenuMusic();
    } else {
      stopMusic();
      stopMenuMusic();
    }
  });
  $('#artBtn').addEventListener('click',()=>{
    save.art=save.art===false;
    renderSettingsUI();
    renderLoadoutUI();
    if(player)updateHud();
    levelPreviewCache.clear();
    buildLevelGrid();
    writeSave();
  });
  ui.sfxVolume.addEventListener('input',()=>setVolume('sfx', ui.sfxVolume.value, false));
  ui.musicVolume.addEventListener('input',()=>setVolume('music', ui.musicVolume.value, false));
  ui.sfxVolume.addEventListener('change',()=>{ setVolume('sfx', ui.sfxVolume.value, true); writeSave(); });
  ui.musicVolume.addEventListener('change',()=>{ setVolume('music', ui.musicVolume.value, true); writeSave(); });
  $('#settingsOpenBtn').addEventListener('click',()=>openSettings(ui.settingsOpen));
  $('#pauseSettingsBtn').addEventListener('click',()=>openSettings($('#pauseSettingsBtn')));
  document.querySelectorAll('[data-close-settings]').forEach(el=>el.addEventListener('click',closeSettings));
  ui.padReset.addEventListener('click',()=>{
    save.pad = defaultPad();
    padCapture = null;
    padHeld.clear();
    renderPadUI();
    writeSave();
  });
  addEventListener('gamepadconnected', ()=>{ if (!ui.settingsModal.hidden) renderPadUI(); });
  addEventListener('gamepaddisconnected', ()=>{ if (!ui.settingsModal.hidden) renderPadUI(); });
  renderSettingsUI();
  renderLoadoutUI();

  const fullscreenBtn=$('#fullscreenBtn');
  const isStandalone=()=>window.matchMedia?.('(display-mode: standalone)').matches||window.navigator.standalone===true;
  const fullscreenElement=()=>document.fullscreenElement||document.webkitFullscreenElement||null;
  function syncFullscreenLabel(){
    if(isStandalone()) fullscreenBtn.textContent='App Mode ✓';
    else if(fullscreenElement()) fullscreenBtn.textContent='Exit Full Screen';
    else fullscreenBtn.textContent='Full Screen';
  }
  fullscreenBtn.addEventListener('click',async()=>{
    initAudio();
    if(isStandalone()){toast('Already running in app-style full screen.');syncFullscreenLabel();return;}
    const request=document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen;
    const exit=document.exitFullscreen||document.webkitExitFullscreen;
    try{
      if(fullscreenElement()){if(exit)await exit.call(document);}
      else if(request){
        await request.call(document.documentElement);
        try{await screen.orientation?.lock?.('landscape');}catch{}
      }else{
        document.body.classList.toggle('immersive-fallback');
        const on=document.body.classList.contains('immersive-fallback');
        toast(on?'Immersive layout enabled. iPhone Safari does not allow true webpage full screen; Add to Home Screen for the real app-style view.':'Immersive layout off.',3200);
      }
    }catch{toast('This browser blocked full screen. On iPhone, Add to Home Screen gives the full app-style view.',3000);}
    syncFullscreenLabel();
  });
  document.addEventListener('fullscreenchange',syncFullscreenLabel);
  document.addEventListener('webkitfullscreenchange',syncFullscreenLabel);
  syncFullscreenLabel();

  addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;ui.install.hidden=false;});
  ui.install.addEventListener('click',async()=>{if(!deferredInstall)return;deferredInstall.prompt();await deferredInstall.userChoice;deferredInstall=null;ui.install.hidden=true;});
  addEventListener('appinstalled',()=>{ui.install.hidden=true;toast('Rainbow Hero installed!');});

  if('serviceWorker' in navigator) addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
  addEventListener('visibilitychange',()=>{if(document.hidden&&gameState==='gameScreen')pauseGame();});
  addEventListener('contextmenu',e=>{if(e.target.closest('.game-wrap'))e.preventDefault();});
  addEventListener('selectstart',e=>{if(e.target.closest?.('.game-wrap'))e.preventDefault();},{passive:false});
  addEventListener('dragstart',e=>{if(e.target.closest?.('.game-wrap'))e.preventDefault();},{passive:false});
  addEventListener('gesturestart',e=>{if(e.target.closest?.('.game-wrap'))e.preventDefault();},{passive:false});
  document.querySelector('.game-wrap')?.addEventListener?.('touchmove',e=>{if(e.touches.length>1)e.preventDefault();},{passive:false});

  renderLoadoutUI(); buildLevelGrid();
  $('#app').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button || button.disabled || button.id === 'splashStart' || button.id === 'soundBtn') return;
    if (button.closest('#gameWrap') && button.id !== 'pauseBtn') return;
    if (!menuUnlocked || !soundOn) return;
    const cue = button.classList.contains('back-btn') || button.dataset.back
      ? 'back'
      : button.classList.contains('level-card')
        ? 'select'
        : button.classList.contains('primary-btn')
          ? 'confirm'
          : 'tap';
    playMenuCue(cue, cue === 'confirm' ? 0.8 : 0.7);
  });
  $('#splashStart').addEventListener('click', launchFromSplash);
  prepareMenuAudio();
  raf=requestAnimationFrame(loop);
})();
