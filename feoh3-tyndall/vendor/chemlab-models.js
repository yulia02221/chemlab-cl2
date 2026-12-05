/* 由 tools/port-chemlab.mjs 自动生成：ChemLab 器材模型（经典脚本版） */
(function () {
  "use strict";
  var THREE = window.THREE;
  if (!THREE) { console.error("ChemLab: 需要先加载 three"); return; }

var __m = (function () {
/* ===== glassware.js ===== */


// Profiles are in decimetres. The measurement mark, vessel cavity and liquid renderer
// share the same dimensions; variants scale in three dimensions with nominal capacity.
const glassCatalog = {};
const glassProfiles = {};
const designs = new Map();
const glass = '硼硅玻璃', ceramic = '釉面瓷', vessel = '反应容器', measure = '量取器材', storage = '储存容器', split = '分离器材', gas = '气体器材';
const g = {
  beaker: [[0,.32],[.025,.35],[.8,.355],[.91,.368]],
  conical: [[0,.30],[.025,.40],[.13,.412],[.24,.395],[.86,.194],[1.02,.135],[1.30,.135],[1.34,.146]],
  tube: [[.10,.002],[.11,.041],[.14,.069],[.185,.085],[1.52,.086],[1.54,.089]],
  cylinder: [[.08,.135],[.105,.142],[2.02,.145],[2.08,.153]],
  metric: [[0,.18],[.03,.27],[.15,.325],[.34,.319],[.54,.267],[.705,.164],[.79,.074],[.83,.058],[1.51,.058],[1.54,.067]],
  round: [[.10,.015],[.12,.127],[.17,.235],[.26,.335],[.36,.393],[.50,.414],[.63,.397],[.74,.34],[.85,.242],[.93,.137],[1.24,.137],[1.28,.155]],
  flat: [[0,.215],[.02,.26],[.11,.34],[.24,.39],[.4,.402],[.56,.369],[.70,.279],[.82,.135],[1.20,.135],[1.23,.15]],
  pear: [[.46,.02],[.50,.046],[.68,.105],[.87,.185],[1.1,.284],[1.23,.308],[1.39,.284],[1.52,.205],[1.61,.114],[1.70,.105],[1.74,.12]],
  cylindricalFunnel: [[.46,.022],[.52,.06],[.62,.192],[1.52,.20],[1.60,.158],[1.68,.082],[1.77,.085]],
  jar: [[0,.245],[.035,.268],[.90,.27],[.94,.256],[.975,.20],[1.03,.2],[1.045,.213]],
  narrow: [[0,.24],[.034,.275],[.69,.277],[.78,.234],[.86,.119],[1.045,.117],[1.06,.126]],
  wide: [[0,.245],[.03,.275],[.70,.279],[.77,.244],[.81,.194],[.98,.194],[1.0,.208]],
  weighing: [[0,.26],[.02,.29],[.32,.29],[.35,.295]],
  dish: [[0,.119],[.02,.158],[.06,.25],[.12,.32],[.19,.36],[.23,.38]],
  crucible: [[0,.115],[.016,.127],[.10,.155],[.27,.187],[.34,.203]],
  trough: [[0,.67],[.04,.72],[.58,.79],[.61,.80]],
  glassCup: [[0,.13],[.028,.148],[.20,.16],[.56,.237],[.70,.26]],
  evaporativeCup: [[0,.20],[.028,.225],[.80,.23],[.84,.235]],
  pipette: [[.04,.01],[.32,.032],[.93,.036],[1.02,.09],[1.10,.12],[1.72,.12],[1.80,.09],[1.9,.037],[2.7,.036]],
  straightPipette: [[.04,.01],[.31,.042],[2.92,.043],[2.94,.045]],
  burette: [[.62,.052],[.665,.079],[5.80,.081],[5.84,.086]],
};
function integral(profile) {
  return profile.slice(1).reduce((v,[y,r],i)=>{
    const [y0,r0]=profile[i];
    return v+Math.PI*(y-y0)*(r*r+r*r0+r0*r0)/3;
  },0);
}
// Adjust the radius at fixed height to put nominal volume at the calibration height.
function calibrated(shape, capacity, target, thickness, floor) {
  const p = g[shape], top=p.at(-1)[0], mark=target??(floor+.88*(top-floor));
  function innerAt(k) {
    const points=[];
    for(let i=1;i<p.length;i++){
      const [a,r]=p[i-1],[b,s]=p[i];
      const lo=Math.max(floor,a), hi=Math.min(mark,b);
      if(hi<=lo)continue;
      const inside=y=>Math.max(.001,(r+(s-r)*(y-a)/(b-a))*k-thickness);
      if(!points.length)points.push([lo,inside(lo)]);
      points.push([hi,inside(hi)]);
    }
    return integral(points);
  }
  let lo=.12,hi=6;
  for(let i=0;i<30;i++){const k=(lo+hi)/2;if(innerAt(k)<capacity/1000)lo=k;else hi=k;}
  return p.map(([y,r])=>[y,r*(lo+hi)/2]);
}
function series(id,name,category,shape,base,sizes,description,opts={}) {
  const sodaLime=['acidBurette','baseBurette','suctionFlask','graduatedCylinder','gasJar','narrowBottle','amberNarrowBottle','wideBottle','amberWideBottle','droppingBottle','amberDropBottle','outletBottle','ptfeBurette'].includes(id);
  const material=opts.material||(sodaLime?'钠钙玻璃':glass), floor=opts.floor??g[shape][0][0]+.015;
  const thickness=opts.thickness??.007, profile=calibrated(shape,base,opts.mark,thickness,floor);
  for(const size of sizes){
    const scale=Math.cbrt(size/base);
    const key=id+size, height=profile.at(-1)[0]*scale, radius=Math.max(...profile.map(p=>p[1]))*scale;
    const detail=opts.detail||id, operation=opts.operation||'pour';
    const nameText=opts.labels?.[size]||size+' mL';
    glassCatalog[key]={family:id, name:name+'（'+nameText+'）', category, capacity:size, material, description,
      spec:nameText, aliases:opts.aliases||name, operation, radius:Math.max(radius*(opts.radiusFactor??1.07), radius+((opts.spout||0)+(opts.rim??.01))*scale, (opts.extraRadius||.01)*scale),
      height:height+(opts.extraHeight??.02)*scale};
    glassProfiles[key]={capacity:size, thickness:thickness*scale,floor:floor*scale,rim:(opts.rim??.01)*scale,
      spout:(opts.spout||0)*scale,profile:profile.map(([y,r])=>[y*scale,r*scale]),angle:2.5,
      opaque:material===ceramic?0xf2eee2:undefined, amber:opts.amber, polymer:/聚乙烯|聚丙烯/.test(material),
      ticks:opts.graduated?[(opts.graduated===true?size/10:size/opts.graduated),size/5]:undefined,
      singleMark:opts.singleMark, reversed:opts.reversed, stripped:opts.stripped, kind:shape, label:opts.label||name, family:id,material};
    designs.set(key,{detail,scale,material,profile:glassProfiles[key].profile});
  }
}
series('lowBeaker','低型烧杯',vessel,'beaker',250,[5,10,25,50,100,150,200,500,1000,2000],'有导流嘴和参考刻度，适合混合或转移水溶液。',{graduated:true,spout:.055});
series('highBeaker','高型烧杯',vessel,'evaporativeCup',100,[100,250,500],'直壁较高，口部带有导流嘴。',{graduated:true,spout:.043});
series('conicalFlask','锥形瓶',vessel,'conical',250,[50,100,150,200,500],'锥肩和窄颈留出旋摇空间，瓶身刻度用于估量。',{graduated:true});
series('flatFlask','平底烧瓶',vessel,'flat',250,[100,150,250,500,1000],'球状瓶身和短颈，底部加工出可放平的支承面。');
series('roundFlask','圆底烧瓶',vessel,'round',250,[50,100,150,250,500,1000],'球形底部配支承圈，放置时由底座承托。',{detail:'roundSupport'});
series('distillFlask','蒸馏烧瓶',split,'round',250,[100,125,250,500],'瓶颈上部设斜向支管，和导出端构成不同通道。',{radiusFactor:2.25});
series('threeNeck','三颈烧瓶',vessel,'round',250,[100,250,500],'一个主颈和两个倾斜侧颈，可分别容纳配件。',{radiusFactor:1.6,aliases:'三口烧瓶 三颈烧瓶'});
series('twoNeck','双颈烧瓶',vessel,'round',250,[100,250],'中央直颈和一支斜颈通向同一球形容腔。',{radiusFactor:1.6});
series('suctionFlask','抽滤瓶',split,'conical',250,[125,250,500,1000],'锥形厚壁瓶的瓶肩设水平侧支管。',{thickness:.017,radiusFactor:1.55,aliases:'吸滤瓶 过滤瓶 抽滤瓶'});
series('volumetricFlask','容量瓶',measure,'metric',100,[25,50,100,250,500,1000],'在规定温度下，凹液面最低点与颈上的单标线相切时达到标称容量。',{mark:1.22,singleMark:true,extraRadius:.52});
series('graduatedCylinder','量筒',measure,'cylinder',100,[5,10,20,25,50,250,500,1000],'细长筒身配六角底座，平视液面读取体积。',{graduated:50,extraRadius:.32,spout:.033});
series('graduatedCup','量杯',measure,'glassCup',100,[10,20,50,100,250,500],'带底足，锥形杯壁随高度扩宽，相邻等体积标线间距不等。',{graduated:true,extraRadius:.54,spout:.048});
series('acidBurette','酸式滴定管',measure,'burette',25,[10,25,50],'下端玻璃旋塞控制流量，刻度自上而下增大，排出体积取两次读数之差。',{mark:5.48,graduated:100,extraRadius:.46,detail:'glassValve',operation:'valve',reversed:true});
series('baseBurette','碱式滴定管',measure,'burette',25,[10,25,50],'下端为橡胶软管、玻璃珠和尖嘴，读数方向自上而下。',{mark:5.48,graduated:100,extraRadius:.46,detail:'rubberValve',operation:'valve',reversed:true});
series('transferPipette','单标线吸量管',measure,'pipette',10,[1,2,5,10,20,25,50],'中部膨大，定容标线位于上部细管；用于转移指定体积的液体。',{mark:2.37,singleMark:true,operation:'pipette',extraRadius:.28,aliases:'移液管 大肚吸管 单标线吸量管'});
series('graduatedPipette','分度吸量管',measure,'straightPipette',10,[1,2,5,10,25],'长直管带分度线和锥形管尖，用于量取不同体积。',{mark:2.62,graduated:50,reversed:true,operation:'pipette',extraRadius:.28,aliases:'分度移液管 刻度吸管'});
series('separator','梨形分液漏斗',split,'pear',100,[50,60,100,125,250,500],'梨形漏斗下端的旋塞可控制流出，配独立支架。',{operation:'valve',extraRadius:.56});
series('cylSeparator','筒形分液漏斗',split,'cylindricalFunnel',100,[50,100,250],'直筒储液部下接旋塞和滴液管，主要用于控制加液。',{operation:'valve',extraRadius:.56,aliases:'圆筒形分液漏斗 滴液漏斗'});
series('constantFunnel','恒压滴液漏斗',split,'cylindricalFunnel',100,[60,100,250],'旁通的回气管与漏斗上部相连，使两侧压力可以平衡。',{operation:'valve',extraRadius:.62});
series('testTube','试管',vessel,'tube',20,[3,5,10,15,30,40,50,75],'圆底薄壁玻璃管，配承托架，可观察少量液体。',{extraRadius:.25});
series('sideTube','具支试管',vessel,'tube',20,[15,20,30],'靠近试管口处有侧支管，便于连接导管。',{extraRadius:.52,aliases:'口部具支试管 支管试管 带支试管'});
series('colorTube','比色管',measure,'tube',25,[10,25,50],'同规格管用于相同光程下比较颜色；放置时使液面与标线相齐。',{mark:1.28,singleMark:true,extraRadius:.32});
series('graduatedTube','具塞刻度试管',measure,'tube',20,[10,20,25,50],'管壁有分度线，上端磨口可配塞。',{graduated:true,extraRadius:.29});
series('gasJar','集气瓶',gas,'jar',250,[125,250,500],'直身宽口瓶配磨砂玻璃片，可容纳气体或用水量取容积。',{extraRadius:.59});
series('narrowBottle','细口瓶',storage,'narrow',125,[30,60,125,250,500,1000,2500,3000],'透明窄口玻璃瓶用于储存液体，配磨口塞。',{extraRadius:.48});
series('amberNarrowBottle','棕色细口瓶',storage,'narrow',125,[60,125,250,500,1000,2500],'琥珀色玻璃可减少光照，窄口便于盛放液体。',{amber:true,extraRadius:.48});
series('wideBottle','广口瓶',storage,'wide',125,[30,60,125,250,500,1000],'开口较大，方便取放，配磨口玻璃塞。',{extraRadius:.54});
series('amberWideBottle','棕色广口瓶',storage,'wide',125,[60,125,250,500],'棕色广口玻璃瓶配磨口塞。',{amber:true,extraRadius:.54});
series('plasticBottle','塑料试剂瓶',storage,'wide',250,[100,250,500,1000],'半透明塑料瓶配螺旋盖，瓶口有螺纹。',{material:'聚乙烯',extraRadius:.76});
series('washBottle','塑料洗瓶','辅助器材','narrow',250,[125,250,500],'聚乙烯软瓶配向下弯曲的尖嘴，挤压瓶身时液体由尖嘴流出。',{material:'聚乙烯',operation:'squeeze',radiusFactor:2.35,extraHeight:.18});
series('glassWashBottle','玻璃洗瓶','辅助器材','conical',250,[250,500],'双管瓶塞分别连通短进气管和长出液管。',{operation:'squeeze',radiusFactor:2.35,extraHeight:.23});
series('droppingBottle','无色滴瓶',storage,'narrow',60,[30,60,125],'配胶头滴管和磨口瓶颈，用于分次取用少量试剂。',{operation:'pipette',extraRadius:.51,extraHeight:.29});
series('amberDropBottle','棕色滴瓶',storage,'narrow',60,[30,60,125],'避光的棕色瓶配胶头和滴管。',{amber:true,operation:'pipette',extraRadius:.51,extraHeight:.29});
series('weighBottle','称量瓶',storage,'weighing',25,[15,25,50],'低矮薄壁玻璃瓶与窄边磨口盖相配。',{extraRadius:.64});
series('evapDish','瓷蒸发皿','加热器材','dish',60,[30,60,100,150],'浅弧形釉面瓷皿，边缘导流口便于转移液体。',{material:ceramic,spout:.043});
series('crucible','瓷坩埚','加热器材','crucible',30,[10,15,20,25,30,50],'口大底小的耐热瓷杯，配可单独放置的坩埚盖。',{material:ceramic,extraRadius:.51,extraHeight:.15});
series('glassTrough','水槽',gas,'trough',1000,[500,1000,2000,3000],'敞口厚壁槽，可盛水并容纳其他器件。',{thickness:.024,aliases:'圆水槽 圆形水槽 玻璃水槽'});
series('crystalDish','结晶皿',vessel,'weighing',100,[60,100,250],'平底圆筒形敞口玻璃皿，口面较宽。');
series('petriDish','培养皿',vessel,'weighing',50,[30,50,100],'扁平圆形玻璃皿，配略大于皿口的浅盖。',{extraRadius:.64,extraHeight:.17,aliases:'玻璃培养皿 平皿'});
series('combCylinder','燃烧匙用集气筒',gas,'jar',250,[250],'筒口平整，便于覆盖玻璃片或插入附件。',{extraRadius:.52});

g.centrifuge = [[.08,.004],[.35,.084],[.39,.091],[1.14,.091],[1.16,.096]];
g.squeezePipette = [[.05,.006],[.23,.026],[.78,.026],[.91,.059],[.99,.086],[1.21,.091],[1.30,.059],[1.33,.009]];
g.syringe = [[.15,.014],[.23,.019],[.25,.088],[.28,.096],[1.28,.096],[1.30,.103]];
series('centrifugeTube','离心管',split,'centrifuge',15,[2,5,10,15,50],'锥底使沉降物集中在尖端；管架支撑细小底部。',{material:'聚丙烯',graduated:true,extraRadius:.29});
series('outletBottle','下口瓶',storage,'narrow',500,[250,500,1000,5000],'瓶身下部设带阀侧出口，上口用于加液或通气。',{operation:'valve',radiusFactor:1.65});
series('gasWash','洗气瓶',gas,'narrow',250,[125,250,500],'双管穿过瓶塞，长管通到底部，短管止于液面以上。',{extraHeight:.17,radiusFactor:1.4});
series('liquidSealJar','液封除毒气集气瓶',gas,'jar',250,[250,500],'瓶口的环槽和罩边构成液封，顶端有独立导出口。',{extraHeight:.29});
for (const size of [500,1000,2000,4000]) {
  const scale=Math.cbrt(size/4000), width=2.5*scale, depth=1.8*scale, height=scale, thickness=.025*scale;
  const insideWidth=width-2*thickness, insideDepth=depth-2*thickness;
  const key='plasticTrough'+size;
  glassCatalog[key]={family:'plasticTrough',name:'透明塑料水槽（'+size+' mL）',category:gas,capacity:size,material:'透明聚碳酸酯',
    description:'长方形透明敞口槽。可以从侧面观察液位，放入器皿时要留出其排开水的空间。',
    spec:[width,depth,height].map(v=>Math.round(v*100)).join(' × ')+' mm',aliases:'塑料水槽 矩形水槽',operation:'pour',
    radius:Math.hypot(width,depth)*.5+.012*scale,height:height+.012*scale};
  const equivalentRadius=Math.sqrt(insideWidth*insideDepth/Math.PI)+thickness;
  glassProfiles[key]={capacity:size,thickness,floor:thickness,rim:.009*scale,angle:2.5,kind:'trough',family:'plasticTrough',
    rect:{width:insideWidth,depth:insideDepth},profile:[[0,equivalentRadius],[height,equivalentRadius]]};
  designs.set(key,{detail:'plasticTrough',scale,material:'聚碳酸酯',profile:glassProfiles[key].profile});
}
series('plasticPipette','塑料多用滴管',measure,'squeezePipette',3,[1,2,3,4,5],'软质一体成形，挤压上方贮液囊后松开可吸取少量液体。',{material:'聚乙烯',operation:'pipette',extraRadius:.23});
series('syringe','注射器',measure,'syringe',10,[1,2,5,10,20,50,100],'筒壁带刻度，推杆前端的密封活塞随吸取或推出的体积移动。',{material:'聚丙烯',graduated:20,operation:'syringe',extraRadius:.29,extraHeight:1.19});
for(const key of ['centrifugeTube10','syringe50']) {
  glassCatalog[key].material=designs.get(key).material=glass;
  glassProfiles[key].polymer=false;
}
g.longRound = g.round.map(([y,r])=>[y+(y>.94?.71:0),r]);
g.longFlat = g.flat.map(([y,r])=>[y+(y>.85?.74:0),r]);
g.kjeldahl = [[.10,.015],[.13,.138],[.23,.243],[.39,.285],[.51,.279],[.70,.207],[.91,.113],[1.04,.083],[2.43,.083],[2.46,.094]];
g.coneSeparator = [[.46,.021],[.53,.038],[1.27,.29],[1.39,.302],[1.49,.268],[1.59,.119],[1.65,.104],[1.74,.109]];
g.ballSeparator = [[.46,.021],[.58,.051],[.72,.17],[.87,.242],[1.04,.277],[1.20,.239],[1.34,.15],[1.4,.078],[1.55,.081]];
g.iodineFlask = [...g.conical.slice(0,-2),[1.22,.140],[1.23,.218],[1.31,.228],[1.33,.232]];
series('longRound','长颈圆底烧瓶',vessel,'longRound',250,[250],'球形瓶身上方拉制出长直颈，随附软木底托。',{detail:'roundSupport',aliases:'烧瓶 长颈圆底烧瓶'});
series('longFlat','长颈平底烧瓶',vessel,'longFlat',250,[250],'长颈连接球形瓶身，瓶底有平整支承面。',{aliases:'烧瓶 长颈平底烧瓶'});
series('kjeldahl','凯氏烧瓶',vessel,'kjeldahl',500,[500],'长直细颈与梨形瓶身平滑连接，圆底由软木圈承托。',{detail:'roundSupport',aliases:'烧瓶 凯氏长颈烧瓶 定氮烧瓶'});
series('ptfeBurette','聚四氟乙烯活塞滴定管',measure,'burette',25,[25],'玻璃分度管下配白色锥形聚四氟乙烯旋芯。零刻度在上端，两次读数差为排出量。',{detail:'ptfeValve',mark:5.48,graduated:100,reversed:true,operation:'valve',extraRadius:.46,aliases:'滴定管 四氟活塞滴定管'});
series('coneSeparator','锥形分液漏斗',split,'coneSeparator',100,[50,100],'上部宽、下部逐渐收成圆锥形，出口设玻璃旋塞。',{detail:'separator',operation:'valve',extraRadius:.57});
series('ballSeparator','球形分液漏斗',split,'ballSeparator',50,[50],'近球形贮液腔上连塞口，下接玻璃旋塞和出液柄。',{detail:'separator',operation:'valve',extraRadius:.53});
series('iodineFlask','碘量瓶',vessel,'iodineFlask',250,[100,250],'瓶口的环形凹槽包围磨口塞，与窄颈锥形瓶身相连。',{extraRadius:.77,aliases:'具塞碘量瓶 碘瓶'});
series('dispenser','定量加液器',measure,'narrow',250,[250],'瓶口固定带冲程刻度的往复活塞，进液管伸入储液瓶，出口经侧边弯管导出。',{operation:'squeeze',radiusFactor:2.0,extraHeight:1.03,aliases:'加液器 瓶口分液器 定量出液器'});
series('groundTube','磨口试管',vessel,'tube',20,[10,20,50],'入口为磨砂锥口，配与之吻合的玻璃塞。',{extraRadius:.34});

// Dimensioned glassware is sold by diameter and length. Derive its usable,
// whole-millilitre capacity from the cavity instead of treating a diameter as mL.
function dimensioned(key,name,family,shape,diameter,length,category,description,options={}) {
  const {nominal,material=glass,extraRadius=.01,detail=family,operation='pour'}=options;
  const source=g[shape], rscale=diameter/200/Math.max(...source.map(v=>v[1]));
  const bottom=source[0][0]>.001?.075:0, yscale=(length/100)/(source.at(-1)[0]-source[0][0]);
  const profile=source.map(([y,r])=>[bottom+(y-source[0][0])*yscale,r*rscale]);
  const thickness=Math.min(.018,diameter/100*.055),floor=bottom+thickness,top=profile.at(-1)[0],r=diameter/200;
  const level=profile.findIndex(([y])=>y>floor), [a,ra]=profile[level-1],[b,rb]=profile[level];
  const inside=[[floor,ra+(rb-ra)*(floor-a)/(b-a)],...profile.slice(level)].map(([y,x])=>[y,Math.max(.001,x-thickness)]);
  const capacity=nominal??Math.max(1,Math.floor(integral(inside)*910));
  const spec=options.spec??'Φ'+diameter+' × '+length+' mm';
  glassCatalog[key]={name:name+'（'+spec+'）',family,category,capacity,material,description,spec,aliases:options.aliases||name,operation,
    radius:Math.max(r+.033,extraRadius),height:top+.022};
  glassProfiles[key]={capacity,thickness,floor,profile,rim:Math.min(.01,r*.045),angle:2.5,kind:shape,label:name,family,
    spout:options.spout,opaque:material===ceramic?0xf2eee2:undefined};
  designs.set(key,{detail,scale:1,profile,material});
}
for (const [diam,len] of [[12,70],[12,75],[15,150],[18,180],[20,180],[20,200],[32,200],[40,200]]) {
  dimensioned('tube'+diam+'x'+len,'试管','testTube','tube',diam,len,vessel,'管底封闭呈圆弧，两侧管壁平行，试管架托住管身。',{extraRadius:Math.max(.18,diam/200+.09)});
}
for(const [diam,len] of [[18,150],[20,200],[25,200]]) {
  dimensioned('sideTube'+diam+'x'+len,'口部具支试管','sideTube','tube',diam,len,vessel,'近口侧壁连通一根小口径斜向支管。',{extraRadius:diam/200+.32});
}
for(const len of [100,150])dimensioned('bareDropper'+len,'直形滴管','bareDropper','straightPipette',8,len,measure,'直通玻璃细管的尖嘴渐细，上端卷口可安装吸球。',{operation:'pipette',extraRadius:.23});
for(const [d,h] of [[210,110],[270,140]]) {
  dimensioned('trough'+d+'x'+h,'玻璃圆水槽','glassTrough','trough',d,h,gas,'敞口厚壁圆槽，小口径规格适合少量用水，大口径槽留出较大的观测空间。');
}
for(const d of [80,90])dimensioned('crystalDishDia'+d,'结晶皿','crystalDish','weighing',d,42,vessel,'直壁、平底、敞口，便于观察结晶过程。',{spec:'直径 '+d+' mm'});
dimensioned('weigh25x40','称量瓶','weighBottle','weighing',25,40,storage,'高型筒状瓶壁配磨口玻璃盖。',{extraRadius:.33});
for(const [d,h,nominal] of [[61,28,35],[100,35,undefined],[120,40,undefined],[124,42,250]]){
  dimensioned('evapDia'+d,'蒸发皿','evapDish','dish',d,h,'加热器材','浅弧瓷皿的杯嘴由皿口向外引出，内外均具釉面。',{nominal,material:ceramic,spout:.028,spec:(nominal?nominal+' mL · ':'')+'直径 '+d+' mm',extraRadius:d/200+.042});
}

function part(id,name,category,material,spec,radius,height,description,aliases='',control) {
  glassCatalog[id]={family:id,name,category,material,spec,radius,height,description,capacity:0,operation:'inspect',aliases,...(control && {control})};
  designs.set(id,{detail:id,scale:1,material});
}
const lidControl={label:'器盖',on:'打开盖子',off:'合上盖子'};
const valveControl={label:'旋塞',on:'打开旋塞',off:'关闭旋塞'};
part('straightCondenser','直形冷凝管',split,glass,'300 mm · 直通水套',.54,3.13,'内直管外包冷却夹套，两个斜支管各通夹套一端。','冷凝器 冷凝管 李比希冷凝器');
part('bulbCondenser','球形冷凝管',split,glass,'300 mm · 串珠式水套',.54,3.13,'内管形成一串连通的球泡，两端与外层冷却夹套分别密封。','回流冷凝器 冷凝管');
part('coilCondenser','蛇形冷凝管',split,glass,'300 mm · 螺旋水套',.54,3.13,'螺旋管在玻璃外套中盘绕，形成较长的换热通路。','蛇形冷凝器 冷凝管');
part('buchner','布氏漏斗',split,ceramic,'80 mm · 多孔平板',.63,1.15,'平底瓷筒内设多孔筛板，下接收缩的漏斗和排液柄。','布赫纳漏斗 抽滤漏斗');
part('safetyFunnel','安全漏斗',gas,glass,'双球长颈式',.42,2.15,'球形扩张部与弯曲长柄构成液封，顶部为敞口漏斗。','长颈安全漏斗');
part('longFunnel','直形安全漏斗',gas,glass,'颈长 300 mm',.42,3.44,'小漏斗碗下接细长直柄，用于将液体引入狭口容器。','长柄漏斗 长颈漏斗 安全漏斗');
part('watchGlass','表面皿',vessel,glass,'直径 90 mm',.46,.092,'浅弧形薄玻璃片，可覆盖烧杯或承托少量样品。','表面玻璃');
part('desiccator','干燥器',storage,'厚壁玻璃、釉面瓷','150 mm · 带瓷隔板',1.04,1.92,'下室和上部样品室由多孔瓷板分隔，穹形盖边缘为磨砂接合面。','干燥皿',lidControl);
part('kipp','气体发生器',gas,glass,'250 mL · 三球式',.65,2.65,'上部球形贮液器的长导管连至底部，中部球室设侧口和旋塞。','启普发生器 启普气体发生器',valveControl);
part('hardTube','硬质玻璃管',gas,glass,'两端开口',1.10,.21,'厚壁直管两端开口，可观察管内试样。','硬质直管');
part('singleDryer','球形干燥管',gas,glass,'145 mm · 单球直式',.88,.30,'中部储料球与两侧较细的接管相通。','干燥管 单球管');
part('uDryer','具支 U 形干燥管',gas,glass,'Φ15 × 150 mm',.51,1.54,'两支平行管以圆弧相连，顶部各有塞口和导气支管。','干燥管 U形管 U型干燥管');
part('dryingTower','干燥塔',gas,glass,'250 mL · 立式具塞',.48,1.67,'宽筒内的支承筛片隔开填料床和下部气室，上下各设接管。','气体干燥塔');
part('cuvette','比色皿',measure,'光学玻璃','10 mm 光程',.105,.46,'方形池的两对平行面形成固定光程，开口位于顶部。','样品池 石英比色皿');
part('iodineTube','碘升华凝华管','演示装置',glass,'密封双端',.43,1.51,'透明密封管的上下部可供观察，端部熔封，底部配承托圈。','碘升华管');
part('equilibriumBulbs','二氧化氮球','演示装置',glass,'连通双球',.92,.62,'两个熔封玻璃球经短管连通，可比较双球的气相颜色。','平衡球 化学平衡球');
part('hoffmann','水电解演示器','演示装置','硼硅玻璃、金属','霍夫曼三管式',.70,2.28,'两支带分度的外管与中间贮液管底部相通，外管有上旋塞与下电极。','霍夫曼电解器 霍夫曼伏特计',valveControl);
part('waterElectrolyzer','水电解实验器','演示装置','透明塑料、石墨','学生双管式',.65,1.34,'透明槽中有两支倒置收集管，下方各有独立电极与接线柱。','电解水实验器');
part('reactionTile','反应板',vessel,ceramic,'六孔',.71,.103,'釉面瓷板上的独立凹穴便于并排观察微量样品。','白瓷点滴板 点滴板');
part('wellPlate','井穴板',vessel,'透明聚苯乙烯','24 孔',.77,.18,'四行六列独立小孔，用于并排放置微量样品。','孔板 微型井穴板');
part('cobaltGlass','钴玻璃片','辅助器材','钴蓝玻璃','方片',.45,.025,'深蓝色滤光片可用于观察火焰颜色。','蓝色钴玻璃');
part('glassValve','玻璃活塞',gas,glass,'单通道磨口',.49,.23,'锥形磨口旋芯位于带两端接管的套筒内，旋转手柄改变通路方向。','玻璃旋塞 两通活塞',valveControl);
part('gasReservoir','储气装置',gas,'玻璃、橡胶','水封式',.75,1.53,'集气筒与外部水封槽配合，顶端旋塞连接导气口。','储气瓶 贮气装置',valveControl);
part('distillHead','蒸馏头',split,glass,'三向磨口',.47,.99,'上部温度计插口、下磨口和倾斜导出支管汇合。','三通蒸馏接头');
part('stillColumn','分馏柱',split,glass,'刺形',.40,2.09,'柱壁内部向内凹入的交错触点形成更多气液接触表面。','刺形分馏柱 韦氏分馏柱');
for(const dia of [60,75,90]) {
  const r=dia/200, stemRadius=.031,stemHeight=.46,coneHeight=(r-stemRadius)/Math.tan(Math.PI/6);
  const id='shortFunnel'+dia;
  part(id,'短颈玻璃漏斗（'+dia+' mm）',split,glass,'口径 '+dia+' mm',r+.18,stemHeight+coneHeight+.08,'滤碗夹角为 60°，短柄末端为斜口，铁圈从碗底托住漏斗。','漏斗 短颈漏斗');
  glassCatalog[id].family='shortFunnel';glassCatalog[id].operation='funnel';
  glassCatalog[id].mountProfile={stemHeight:stemHeight+.025,coneHeight,coneRadius:r,stemRadius};
}
for(const d of [60,100]){
  const key='watchGlass'+d;part(key,'表面皿（'+d+' mm）',vessel,glass,'直径 '+d+' mm',d/200+.015,d/90*.094,'薄玻璃片呈浅弧形，可盖在容器口。','表面玻璃');
  glassCatalog[key].family='watchGlass';designs.set(key,{detail:'watchGlass',scale:d/90,material:glass});
}
for(const [d,h] of [[15,150],[20,250]]){
  const key='hardTube'+d+'x'+h;part(key,'硬质玻璃管（Φ'+d+' × '+h+' mm）',gas,glass,'Φ'+d+' × '+h+' mm',h/200+.025,d/100+.03,'耐热厚壁管，两端开口并卷边磨光。','硬质玻璃管');
  glassCatalog[key].family='hardTube';
}
part('plainU15','U 形干燥管（Φ15 × 150 mm）',gas,glass,'无支管',.43,1.55,'两根平行直管底部连成圆弧，管口同高。','简单U形管 简单U型管 U形干燥管');
part('plainU20','U 形干燥管（Φ20 × 200 mm）',gas,glass,'无支管',.48,2.05,'较大直径和高度的无支管 U 形干燥管。','U形管 干燥管');
part('doubleU','双 U 形管',gas,glass,'连续双弯',.60,1.46,'相邻的两个 U 形弯部经中央回弯连成一条通路。','双U管 双U形管');
part('doubleBulbU','双球 U 形管',gas,glass,'双球膨大部',.50,1.57,'U 形玻璃管的双臂各有一处球形扩张。','双球U形管 双球U管');
part('threeWayValve','三通玻璃活塞',gas,glass,'T 形三路',.50,.34,'第三支管与直通管垂直，中央旋芯有 T 形通道和旋转手柄。','玻璃活塞 三路活塞',valveControl);
part('groundPlate','毛玻璃片','辅助器材','单面磨砂玻璃','方形磨砂盖片',.50,.032,'一面磨砂、边缘磨圆的盖片可覆盖集气瓶口。','毛玻璃片 磨砂玻璃片 集气瓶盖板');
part('smallJoint','小咀磨口接头',gas,glass,'磨口转小咀',.30,.50,'下部为标准锥形磨口，上部收缩成带防脱凸棱的小口径接嘴。','小嘴磨口接头 导气接头');
part('singleValveJoint','单可控接头',gas,glass,'单旋塞',.43,.91,'一个锥形磨口连接一根带独立旋塞的接管。','单可控接头 单控接头',valveControl);
part('doubleValveJoint','双可控接头',gas,glass,'双旋塞',.54,.91,'两支导管连接同一个磨口座，每支导管都有一只旋塞。','双可控接头 双控接头',valveControl);
part('wellPlate9','井穴板（9 孔）',vessel,'透明聚苯乙烯','9 孔 · 0.7 mL/孔',.49,.18,'九个独立小井排成三行，每井容纳 0.7 mL，适合并列观察微量样品。','9孔井穴板 微型反应板');
part('wellPlate6','井穴板（6 孔，双导气塞）',vessel,'透明塑料、橡胶','6 孔 · 5 mL/孔',.75,.74,'六个 5 mL 小井配有可取下的井穴塞，每个塞上有两根导气管。','6孔井穴板 双导气井穴塞 微型反应板',lidControl);
for(const key of ['wellPlate9','wellPlate6'])glassCatalog[key].family='wellPlate';
for(const key of ['plainU15','plainU20'])glassCatalog[key].family='plainU';
glassCatalog.uDryer.aliases+=' 具支U形管 具支U型管 U形具支干燥管';

// Glass sleeves have an inner wall and an annular cut face. Clear coats, rough
// ground joints, glazed porcelain and dark rubber reflect the room differently.
function workshop(root) {
  const palette = {
    clear:[0xb4d9d6,.12,0,.26], edge:[0x9fbfbe,.18,0,.60], ground:[0xc1d3c9,.62,0,.68],
    amber:[0x91501e,.18,0,.78], porcelain:[0xf0eee1,.18,0,1], rubber:[0x373d3c,.85,0,1],
    steel:[0x91a3a2,.28,.76,1], base:[0x475a5c,.55,.18,1], cork:[0xad8053,.87,0,1],
    polymer:[0xe6eeee,.4,0,.73], blue:[0x326878,.42,.06,1], red:[0x9c4c41,.48,.04,1],
    cobalt:[0x173492,.14,0,.87], gas:[0xa46541,.95,0,.20], ink:[0x385d72,.43,0,1],
  };
  const mats = new Map();
  function mat(key) {
    if(!mats.has(key)){
      const [color,roughness,metalness,opacity]=palette[key];
      mats.set(key,new THREE.MeshStandardMaterial({color,roughness,metalness,opacity,transparent:opacity<1,
        depthWrite:opacity===1,side:THREE.DoubleSide,forceSinglePass:true}));
    }
    return mats.get(key);
  }
  function mesh(geometry,key,p=root,x=0,y=0,z=0) {
    const material=mat(key), o=new THREE.Mesh(geometry,material);
    o.position.set(x,y,z);
    o.castShadow=!material.transparent; o.receiveShadow=!material.transparent;
    if(material.transparent) o.renderOrder=key==='edge'||key==='ground'?4:3;
    p.add(o);return o;
  }
  function group(p=root,x=0,y=0,z=0) {
    const o=new THREE.Group();p.add(o);o.position.set(x,y,z);return o;
  }
  function cylinder(x,y,z,rt,rb,h,key,p=root,n=32) {
    return mesh(new THREE.CylinderGeometry(rt,rb,h,n),key,p,x,y,z);
  }
  function box(x,y,z,w,h,d,key,p=root) {
    return mesh(new THREE.BoxGeometry(w,h,d),key,p,x,y,z);
  }
  function bulb(x,y,z,rx,ry,rz,key,p=root) {
    const o=mesh(new THREE.SphereGeometry(1,32,20),key,p,x,y,z);o.scale.set(rx,ry,rz);return o;
  }
  function turn(points,key,p=root,x=0,y=0,z=0) {
    return mesh(new THREE.LatheGeometry(points.map(([h,r])=>new THREE.Vector2(r,h)),48),key,p,x,y,z);
  }
  function shell(points,key='clear',p=root,x=0,y=0,z=0,wall=.010) {
    return turn([...points,...[...points].reverse().map(([h,r])=>[h,Math.max(.001,r-wall)]),points[0]],key,p,x,y,z);
  }
  function ring(x,y,z,r,t,key,p=root) {
    const o=mesh(new THREE.TorusGeometry(r,t,8,48),key,p,x,y,z);o.rotation.x=Math.PI/2;return o;
  }
  function connect(a,b,ra,rb,key='clear',p=root,hollow=true) {
    const v1=new THREE.Vector3(...a),v2=new THREE.Vector3(...b),axis=v2.clone().sub(v1);
    const len=axis.length(), q=group(p,...a);
    q.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize());
    if(hollow) shell([[0,ra],[len,rb]],key,q,0,0,0,Math.min(.012,ra*.22,rb*.22));
    else cylinder(0,len/2,0,rb,ra,len,key,q);
    return q;
  }
  function bend(points,r,key='clear',p=root) {
    const curve=new THREE.CatmullRomCurve3(points.map(v=>new THREE.Vector3(...v)),false,'centripetal');
    return mesh(new THREE.TubeGeometry(curve,Math.max(24,points.length*4),r,12,false),key,p);
  }
  function foot(p,r=.27) {
    cylinder(0,.027,0,r*.94,r,.054,'base',p);
    cylinder(0,.057,0,r*.86,r*.94,.015,'base',p);
  }
  function rack(p,r,h,x=.18) {
    foot(p,Math.max(x+.033,r*1.34));
    connect([-x,.056,0],[-x,h,0],.015,.015,'steel',p,false);
    connect([-x,h,0],[-r,h,0],.015,.015,'steel',p,false);
    ring(0,h,0,r+.007,.014,'base',p);
  }
  function valve(x,y,z,p,rootObject,ptfe=false) {
    const body=group(p,x,y,z);
    connect([-.132,0,0],[.12,0,0],.054,.047,'ground',body);
    const lever=group(body,.13,0,0);
    if(ptfe)connect([-.125,0,0],[.12,0,0],.037,.029,'porcelain',body,false);
    cylinder(0,0,0,.018,.018,.18,ptfe?'porcelain':'blue',lever,16);
    bulb(0,.082,0,.035,.026,.026,ptfe?'porcelain':'blue',lever);
    if(rootObject) {
      const previous=rootObject.userData.setControl;
      rootObject.userData.setControl=enabled=>{previous?.(enabled);lever.rotation.x=enabled?Math.PI/2:0;};
    }
  }
  return {group,cylinder,box,bulb,turn,shell,ring,connect,bend,foot,rack,valve,mesh};
}

function benchAccessory(root,s) {
  const p=new THREE.Group();
  p.scale.setScalar(s);p.userData.stationary=p.userData.staysOnBench=true;root.add(p);return p;
}

function vesselDetails(root, design, item, m, body) {
  const {scale,detail}=design, id=item.family, p=design.profile.map(([y,r])=>[y/scale,r/scale]);
  const [h,mouth]=p.at(-1), radius=Math.max(...p.map(v=>v[1]));
  const {cylinder,box,bulb,ring,connect,bend,shell,group,rack,valve}=m;
  const accessory=()=>benchAccessory(root,scale);
  const sideStopper=(color='ground')=>{
    const a=accessory(), x=radius+mouth*.84+.014;
    cylinder(x,.018,0,mouth*.82,mouth*.86,.034,color,a);
    cylinder(x,.068,0,mouth*.55,mouth*.65,.073,color,a);
  };
  const tubeRack=()=>rack(accessory(),p[Math.floor(p.length/2)][1],h*.56,Math.max(.14,radius+.044));
  const capGroup=(x,y,z)=>group(body,x,y,z);
  if(id==='plasticTrough') {
    const w=2.5,d=1.8,t=.025;
    box(0,t/2,0,w,t,d,'clear',body);
    for(const side of [-1,1]) {
      box(side*(w-t)/2,.502,0,t,.996,d,'clear',body);
      box(0,.502,side*(d-t)/2,w-t*2,.996,t,'clear',body);
      box(side*(w-t)/2,.992,0,t+.01,.026,d,'edge',body);
      box(0,.992,side*(d-t)/2,w-t*2,.026,t+.01,'edge',body);
    }
  }else if (['roundSupport','distillFlask','threeNeck','twoNeck'].includes(detail)) {
    const stand=accessory();
    shell([[.006,radius*.60],[.043,radius*.63],[.172,radius*.56],[.172,radius*.49],[.006,radius*.49]],'cork',stand);
    if(detail==='distillFlask') connect([mouth*.7,h*.88,0],[radius*1.78,h*.68,0],.045,.032,'clear',body);
    if(detail==='threeNeck'||detail==='twoNeck') for(const side of (detail==='threeNeck'?[-1,1]:[1])) {
      const end=[side*radius*1.18,h*.91,0];
      connect([side*radius*.54,h*.61,0],end,mouth*.72,mouth*.66,'clear',body);
      connect([end[0]-.027*side,end[1]-.05,0],end,mouth*.76,mouth*.79,'ground',body);
    }
  } else if (id==='suctionFlask'||id==='sideTube'||id==='outletBottle') {
    if(id==='sideTube') tubeRack();
    const y=id==='outletBottle'?h*.15:id==='suctionFlask'?h*.71:h*.86;
    const attachRadius=id==='suctionFlask'?radius*.46:radius*.95, x=radius+(id==='sideTube'?.28:.16);
    connect([attachRadius*.83,y,0],[x,y+.045,0],.04,.031,'clear',body);
    for(const shift of [0,.034]) bulb(x-.014-shift,y+.043,0,.025,.043,.043,'edge',body);
    if(id==='outletBottle') valve(x-.075,y+.023,0,body);
  } else if(id==='graduatedCylinder'||id==='graduatedCup') {
    cylinder(0,.029,0,radius*1.48,radius*1.65,.058,id==='graduatedCup'?'clear':'blue',body,id==='graduatedCup'?40:6);
    cylinder(0,.074,0,p[0][1]*1.06,radius*1.25,.054,id==='graduatedCup'?'clear':'blue',body);
  } else if(['glassValve','rubberValve','ptfeValve'].includes(detail)) {
    const a=accessory();rack(a,radius,h*.51,.265);
    if(detail!=='rubberValve'){
      connect([0,.38,0],[0,.63,0],.033,p[0][1],'clear',body);
      valve(0,.47,0,body,root,detail==='ptfeValve');
    }else{
      cylinder(0,.49,0,.044,.039,.26,'rubber',body);
      bulb(0,.466,0,.049,.064,.049,'rubber',body);
    }
    connect([0,.09,0],[0,.38,0],.008,.026,'clear',body);
  } else if(['separator','constantFunnel','cylSeparator'].includes(detail)) {
    const a=accessory();rack(a,radius*.90,h*.65,radius+.09);
    connect([0,.07,0],[0,.46,0],.010,.034,'clear',body);valve(0,.37,0,body,root);
    sideStopper();
    if(id==='constantFunnel') bend([[radius*.52,.55,0],[radius+.085,.61,0],[radius+.085,1.43,0],[radius*.62,1.55,0]],.027,'clear',body);
  } else if(['testTube','colorTube','graduatedTube','groundTube','centrifugeTube','transferPipette','graduatedPipette','plasticPipette','bareDropper'].includes(id)) {
    if(id==='plasticPipette') rack(accessory(),p[3][1],p[3][0],.14);
    else if(id==='transferPipette') rack(accessory(),p[3][1],p[3][0],.17);
    else tubeRack();
    if(['graduatedTube','colorTube','groundTube'].includes(id)) {
      sideStopper();
      if(id==='groundTube')shell([[h-.12,mouth*.93],[h,mouth*1.01]],'ground',body);
    }
    if(id==='centrifugeTube'&&item.material!==glass) {
      const a=accessory(); cylinder(.165,.044,.07,mouth*1.07,mouth*1.08,.088,'blue',a);
    }
  } else if(['volumetricFlask','wideBottle','amberWideBottle','narrowBottle','amberNarrowBottle','plasticBottle','iodineFlask'].includes(id)) {
    sideStopper(id==='plasticBottle'?'blue':id.startsWith('amber')?'amber':'ground');
    if(id==='plasticBottle')for(let i=0;i<3;i++)ring(0,h-.03-i*.025,0,mouth*.99,.009,'polymer',body);
  } else if(['gasJar','combCylinder','weighBottle','petriDish','crucible'].includes(id)) {
    const a=accessory();
    const coverRadius=id==='crucible'?mouth*1.04:mouth*1.025;
    // Lean large covers against the vessel so the mouth stays accessible.
    const cover=group(a,radius+coverRadius*.26+.018,coverRadius*.98,0);
    cover.rotation.z=-1.36;
    if(id==='gasJar'||id==='combCylinder') box(0,0,0,coverRadius*1.88,.02,coverRadius*1.88,'ground',cover);
    else if(id==='crucible') {
      bulb(0,0,0,coverRadius,.035,coverRadius,'porcelain',cover);
      bulb(0,.053,0,.041,.033,.041,'porcelain',cover);
    }else{
      cylinder(0,0,0,coverRadius,coverRadius,.015,'clear',cover);
      shell([[0,coverRadius],[.065,coverRadius]],'clear',cover);
    }
  } else if(['washBottle','glassWashBottle','gasWash','liquidSealJar'].includes(id)) {
    cylinder(0,h+.004,0,mouth*1.04,mouth*.93,.057,id==='washBottle'?'blue':'rubber',body);
    if(id==='liquidSealJar') {
      shell([[h-.08,mouth*.9],[h-.08,radius*1.04],[h+.12,radius*1.04]],'clear',body);
      shell([[h+.015,radius*.96],[h+.15,radius*.96],[h+.19,mouth*.6]],'clear',body);
      connect([0,h+.16,0],[0,h+.27,0],.034,.031,'clear',body);
    }else{
      const long=id==='gasWash'?-.055:.035, hose=id==='washBottle'?'polymer':'clear';
      bend([[long,.09,0],[long,h-.11,0],[long,h+.08,0],[long+(id==='gasWash'?-.18:.14),h+.14,0],
        [long+(id==='gasWash'?-.24:radius*1.55),h+(id==='gasWash'?.11:.01),0]],.023,hose,body);
      if(id!=='washBottle') bend([[-long,h-.10,.025],[-long,h+.08,.025],[-long+(id==='gasWash'?.19:-.21),h+.13,.025]],.024,'clear',body);
    }
  } else if(id==='droppingBottle'||id==='amberDropBottle') {
    const a=accessory(), x=radius+.075;
    const drop=group(a,x,.045,0);drop.rotation.z=-.09;
    connect([0,0,0],[0,h*.78,0],.008,.026,'clear',drop);
    cylinder(0,h*.79,0,mouth*.72,mouth*.79,.085,'ground',drop);
    bulb(0,h*.91,0,.069,.136,.069,'rubber',drop);
  } else if(id==='dispenser'){
    cylinder(0,h+.035,0,mouth*1.15,mouth*1.15,.09,'blue',body);
    connect([0,.06,0],[0,h+.09,0],.027,.026,'clear',body);
    shell([[h+.08,.083],[h+.16,.105],[h+.72,.105],[h+.77,.097]],'clear',body);
    for(let i=0;i<10;i++)box(.025,h+.20+i*.051,.102,i%2===0?.082:.048,.006,.004,'ink',body);
    cylinder(0,h+.57,0,.094,.094,.07,'rubber',body);
    cylinder(0,h+.75,0,.034,.034,.30,'steel',body);
    cylinder(0,h+.93,0,.145,.12,.08,'blue',body);
    bend([[.081,h+.16,0],[.30,h+.32,0],[.42,h+.33,0],[.58,h+.18,0],[.58,h+.06,0]],.026,'polymer',body);
  } else if(id==='syringe'){
    rack(accessory(),radius,.54,Math.max(.16,radius+.035));
    const groundGlass=item.material===glass;
    box(0,h-.015,0,radius*3.3,.036,radius*.85,groundGlass?'clear':'polymer',body);
    const piston=capGroup(0,p[2][0],0);
    cylinder(0,.023,0,radius*.88,radius*.88,.045,groundGlass?'ground':'rubber',piston);
    if(groundGlass)cylinder(0,.51,0,radius*.64,radius*.67,.97,'ground',piston);
    else{
      box(0,.51,0,radius*1.27,.97,.018,'polymer',piston);
      box(0,.51,0,.018,.97,radius*1.27,'polymer',piston);
    }
    cylinder(0,1.02,0,radius*1.22,radius*1.27,.047,groundGlass?'clear':'polymer',piston);
    root.userData.setPlunger=y=>{piston.position.y=Math.max(p[2][0],y/scale);};
  }
}

function holedPlate(m,parent,outline,holes,y,depth,key) {
  const shape=new THREE.Shape();
  if(typeof outline==='number')shape.absarc(0,0,outline,0,Math.PI*2,false);
  else {
    const [w,d]=outline;
    shape.moveTo(-w/2,-d/2);shape.lineTo(w/2,-d/2);shape.lineTo(w/2,d/2);shape.lineTo(-w/2,d/2);shape.closePath();
  }
  for(const [x,z,r] of holes) {
    const hole=new THREE.Path();hole.absarc(x,-z,r,0,Math.PI*2,true);shape.holes.push(hole);
  }
  const geometry=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:12});
  const plate=m.mesh(geometry,key,parent,0,y,0);
  plate.rotation.x=-Math.PI/2;return plate;
}

function specialty(root,id,m,b) {
  const {group,cylinder,box,bulb,turn,shell,ring,connect,bend,foot,rack,valve}=m;
  const pipe=(a,c,ra,rb=ra,key='clear',p=b)=>connect(a,c,ra,rb,key,p);
  const envelope=(points,p=b)=>shell(points,'clear',p);
  const seated=(y,r=.30)=>rack(b,r,y,r+.09);
  if(id.startsWith('shortFunnel')) {
    const {stemHeight,stemRadius,coneHeight,coneRadius}=glassCatalog[id].mountProfile;
    const top=stemHeight+coneHeight;
    const geo=shell([[.026,stemRadius],[stemHeight,stemRadius],[top,coneRadius]],'clear',b,0,0,0,.007);
    const pos=geo.geometry.attributes.position;
    for(let i=0;i<pos.count;i++)if(pos.getY(i)<.031)pos.setY(i,.035+pos.getZ(i)*.93);
    pos.needsUpdate=true;geo.geometry.computeVertexNormals();
    ring(0,top,0,coneRadius,.007,'edge',b);
    const holder=benchAccessory(root,1),ringY=stemHeight+coneHeight*.55,ringR=stemRadius+(coneRadius-stemRadius)*.55;
    rack(holder,ringR,ringY,coneRadius+.043);
  }else if(['groundPlate','smallJoint','singleValveJoint','doubleValveJoint'].includes(id)){
    if(id==='groundPlate')box(0,.014,0,.69,.028,.63,'ground',b);
    else {
      const small=id==='smallJoint';
      rack(b,.091,.246,small?.18:.21);
      shell([[.068,.059],[.25,.088]],'ground',b);
      shell([[.245,.087],[.29,.092],[.333,.062],[.36,.043]],'clear',b);
      if(small){
        pipe([0,.35,0],[0,.48,0],.042,.031);
        for(let i=0;i<3;i++)ring(0,.39+i*.032,0,.039-i*.003,.007,'edge',b);
      }else{
        for(const side of id==='singleValveJoint'?[1]:[-1,1]){
          const x=id==='singleValveJoint'?0:.20*side;
          bend([[0,.34,0],[x*.72,.42,0],[x,.51,0],[x,.78,0]],.031,'clear',b);
          valve(x,.63,0,b,root);
          pipe([x,.77,0],[x,.89,0],.031,.023);
        }
      }
    }
  }else if(['straightCondenser','bulbCondenser','coilCondenser'].includes(id)){
    b.scale.y=3/(2.65-.1);
    rack(b,.166,1.28,.31);
    envelope([[.10,.056],[.32,.074],[.45,.081],[.54,.145],[.59,.167],[2.22,.167],[2.28,.145],[2.34,.075],[2.44,.075],[2.63,.094]]);
    if(id==='straightCondenser') pipe([0,.45,0],[0,2.35,0],.053);
    if(id==='bulbCondenser') {
      const beads=[[.45,.051]];
      for(let j=0;j<6;j++) {
        const start=.54+j*.281;
        for(let k=0;k<=10;k++)beads.push([start+k*.0281,.044+.073*Math.sin(Math.PI*k/10)**.8]);
      }
      beads.push([2.34,.052]);envelope(beads);
    }
    if(id==='coilCondenser'){
      const spiral=[[0,.45,0]];
      for(let i=0;i<=104;i++){
        const a=i*Math.PI/8;spiral.push([.085*Math.cos(a),.58+i*.0155,.085*Math.sin(a)]);
      }
      spiral.push([0,2.34,0]);bend(spiral,.022,'clear',b);
    }
    for(const [side,y] of [[1,.61],[-1,2.16]]) {
      pipe([side*.147,y,0],[side*.37,y+.13,0],.037,.029);
      bulb(side*.342,y+.111,0,.033,.044,.042,'edge',b);
    }
    shell([[2.44,.075],[2.63,.094],[2.65,.099]],'ground',b);
  }else if(id==='buchner'){
    b.scale.x=b.scale.z=.4/.344;
    rack(b,.212,.55,.38);
    shell([[.075,.034],[.40,.045],[.51,.133],[.59,.306],[.65,.335],[1.10,.335],[1.12,.344]],'porcelain',b,0,0,0,.026);
    const holes=[];
    for(let row=-3;row<=3;row++)for(let col=-3;col<=3;col++){
      const x=col*.067+(Math.abs(row)%2)*.033,z=row*.061;
      if(Math.hypot(x,z)<.25)holes.push([x,z,.014]);
    }
    holedPlate(m,b,.313,holes,.648,.025,'porcelain');
  }else if(id==='safetyFunnel'||id==='longFunnel'){
    const safe=id==='safetyFunnel';rack(b,.043,.75,.25);
    if(safe){
      bend([[0,.08,0],[0,.48,0],[-.09,.57,0],[-.16,.54,0],[-.20,.61,0],[-.20,1.05,0]],.027,'clear',b);
      bulb(-.20,1.19,0,.10,.15,.10,'clear',b);
      bend([[-.20,1.31,0],[-.18,1.40,0],[0,1.49,0],[0,1.60,0]],.031,'clear',b);
      envelope([[1.56,.032],[1.65,.047],[1.72,.104],[1.84,.137],[1.91,.107],[2.08,.197],[2.105,.206]]);
    }else envelope([[.07,.021],[3.07,.026],[3.13,.053],[3.39,.193],[3.41,.20]]);
  }else if(id==='watchGlass'){
    shell([[.010,.002],[.012,.047],[.014,.11],[.021,.20],[.031,.28],[.049,.36],[.075,.45]],'clear',b,0,0,0,.011);
    ring(0,.075,0,.447,.006,'edge',b);
  }else if(id==='desiccator'){
    turn([[.005,0],[.005,.43],[.040,.46],[.087,.47],[.43,.52],[.61,.72],[.67,.74],[.87,.74],[.88,.81],[.94,.81],[.94,.72],[.87,.71],[.68,.71],[.60,.69],[.44,.49],[.056,.43],[.056,0]],'clear',b);
    const holes=[[0,0,.042]];
    for(const [n,r] of [[8,.21],[14,.42],[20,.58]])for(let j=0;j<n;j++)holes.push([r*Math.cos(j*2*Math.PI/n),r*Math.sin(j*2*Math.PI/n),.039]);
    holedPlate(m,b,.675,holes,.635,.037,'porcelain');
    ring(0,.931,0,.761,.034,'ground',b);
    const lid=group(b,0,.95,0);
    shell([[0,.80],[.043,.80],[.054,.716],[.16,.67],[.27,.58],[.37,.40],[.43,.17],[.435,.052]],'clear',lid);
    cylinder(0,.475,0,.059,.075,.10,'ground',lid);
    bulb(0,.537,0,.108,.067,.108,'clear',lid);
    root.userData.setControl=open=>{lid.position.y=open?1.25:.95;lid.rotation.z=open?-.27:0;};
  }else if(id==='kipp'){
    envelope([[.014,.36],[.048,.41],[.18,.43],[.35,.40],[.48,.30],[.55,.19],[.57,.14],[.70,.125],[.78,.26],[.90,.36],[1.10,.39],[1.23,.34],[1.35,.24],[1.42,.098],[1.58,.096]]);
    envelope([[.115,.027],[1.55,.040],[1.62,.085],[1.67,.19],[1.79,.30],[1.96,.34],[2.10,.30],[2.22,.20],[2.29,.083],[2.41,.085],[2.45,.112]]);
    pipe([.34,1.05,0],[.55,1.17,0],.047,.032);valve(.47,1.13,0,b,root);
    pipe([-.30,.27,0],[-.51,.29,0],.056,.045);cylinder(-.49,.29,0,.05,.05,.065,'rubber',b).rotation.z=Math.PI/2;
  }else if(id.startsWith('hardTube')||id==='singleDryer'){
    const drying=id==='singleDryer', exact=id.match(/^hardTube(\d+)x(\d+)$/);
    const length=exact?Number(exact[2])/100:drying?1.45:2.14, radius=exact?Number(exact[1])/200:drying?.117:.087, y=radius+.012;
    const tube=group(b,-length/2,y,0);tube.rotation.z=-Math.PI/2;
    const points=drying?[[0,.036],[.25,.037],[.41,.07],[.54,.111],[.76,radius],[.98,.111],[1.14,.07],[1.31,.037],[length,.036]]:[[0,radius],[length,radius]];
    shell(points,'clear',tube,0,0,0,drying?.009:.015);
    for(const [h,r] of [points[0],points.at(-1)])ring(0,h,0,r-.003,.005,'edge',tube);
    for(const x of [-length*.28,length*.28])box(x,.012,.00,.061,.024,radius*1.8,'cork',b);
  }else if(['plainU15','plainU20','doubleU','doubleBulbU'].includes(id)){
    const big=id==='plainU20', tall=big?2:1.5, rad=big?.100:.075;
    const middle=id==='doubleU', off=middle?.42:.21, h=middle?1.41:tall;
    rack(b,rad,.66,.18);
    const arc=(x0,x1,start,end)=>[[x0,start,0],[x0,.34,0],[x0+(x1-x0)*.08,.18,0],
      [(x0+x1)/2,rad+.022,0],[x1-(x1-x0)*.08,.18,0],[x1,.34,0],[x1,end,0]];
    let path;
    if(middle){
      path=[...arc(-off,-.08,h,1.11),[0,1.23,0],[.08,1.11,0],...arc(.08,off,1.11,h).slice(1)];
    }else path=arc(-off,off,h,h);
    bend(path,rad,'clear',b);
    for(const x of [-off,off]) {
      ring(x,h,0,rad,.009,'edge',b);
      if(id==='doubleBulbU')bulb(x,.85,0,.135,.182,.135,'clear',b);
    }
  }else if(id==='uDryer'){
    b.scale.y=1.5/1.11;
    rack(b,.09,.61,.18);
    const u=group(b,-.19,.015,0);
    bend([[0,1.03,0],[0,.37,0],[.016,.21,0],[.074,.112,0],[.19,.085,0],[.306,.112,0],[.364,.21,0],[.38,.37,0],[.38,1.03,0]],.073,'clear',u);
    for(const [x,d] of [[0,-1],[.38,1]]){
      shell([[.91,.075],[1.07,.084]],'ground',u,x);
      cylinder(x,1.076,0,.077,.071,.066,'rubber',u);
      pipe([x+d*.05,.85,0],[x+d*.24,.92,0],.030,.025,'clear',u);
    }
  }else if(id==='dryingTower'){
    envelope([[.011,.28],[.032,.32],[.066,.31],[.10,.27],[.20,.265],[.25,.31],[1.27,.31],[1.35,.23],[1.40,.16],[1.51,.157]]);
    cylinder(0,1.52,0,.158,.146,.077,'ground',b);
    bulb(0,1.60,0,.081,.052,.081,'clear',b);
    for(const [side,h] of [[1,.17],[-1,1.26]])pipe([side*.24,h,0],[side*.43,h+.028,0],.037,.029);
    const holes=[];
    for(let j=0;j<8;j++)holes.push([Math.sin(j*Math.PI/4)*.16,Math.cos(j*Math.PI/4)*.16,.023]);
    holedPlate(m,b,.28,holes,.27,.022,'porcelain');
  }else if(id==='cuvette'){
    const size=.122, wall=.009;
    box(0,.009,0,size,.018,size,'clear',b);
    for(const side of [-1,1]){
      box(side*(size-wall)/2,.225,0,wall,.44,size,'ground',b);
      box(0,.225,side*(size-wall)/2,size-wall*2,.44,wall,'clear',b);
    }
  }else if(id==='iodineTube'){
    foot(b,.256);
    turn([[.064,.006],[.094,.09],[.16,.13],[.23,.141],[1.16,.141],[1.25,.121],[1.31,.055],[1.41,.030],[1.46,.003]],'clear',b);
    for(let i=0;i<8;i++){
      const a=i*2.4,r=.02+.012*(i%4);
      const grain=box(r*Math.cos(a),.137+i%3*.012,r*Math.sin(a),.027,.016,.038,'rubber',b);grain.rotation.y=a;
    }
  }else if(id==='equilibriumBulbs'){
    pipe([-.38,.30,0],[.38,.30,0],.042);
    for(const side of [-1,1]){
      const x=side*.53;bulb(x,.30,0,.265,.248,.25,'clear',b);bulb(x,.30,0,.243,.227,.232,'gas',b);
      ring(x,.092,0,.138,.022,'cork',b);cylinder(x,.036,0,.171,.177,.071,'cork',b);
      pipe([side*.767,.325,0],[side*.835,.337,0],.029,.005);
    }
  }else if(id==='hoffmann'||id==='waterElectrolyzer'){
    const teacher=id==='hoffmann', off=teacher?.35:.24, top=teacher?1.88:1.22;
    box(0,.072,0,teacher?1.07:.89,.144,.54,'base',b);
    if(teacher){
      bend([[-off,.55,0],[-off,.36,0],[-.26,.29,0],[0,.27,0],[.26,.29,0],[off,.36,0],[off,.55,0]],.060,'clear',b);
      envelope([[.27,.060],[1.77,.055],[1.83,.116],[1.94,.194],[2.09,.182],[2.18,.111],[2.24,.112]]);
      connect([0,.13,-.18],[0,1.48,-.18],.024,.024,'steel',b,false);
      box(0,1.43,-.10,.84,.034,.11,'blue',b);
    }else{
      shell([[.14,.32],[.19,.36],[.67,.36],[.72,.38]],'clear',b,0,0,0,.018);
      cylinder(0,.16,0,.32,.32,.029,'polymer',b);
    }
    for(const s of [-1,1]){
      const x=s*off;
      shell([[teacher?.42:.235,.058],[.56,.074],[top-.08,.074],[top-.04,.063],[top,.032]],'clear',b,x);
      for(let i=0;i<=16;i++){
        const y=.59+i*(top-.71)/16;
        box(x,y,.072,i%4===0?.057:.028,.006,.004,'ink',b);
      }
      if(teacher){pipe([x,top,0],[x,top+.22,0],.024,.016);valve(x,top+.067,0,b,root);}
      else bulb(x,top-.011,0,.036,.031,.036,'clear',b);
      cylinder(x,.277,0,.018,.018,.25,'rubber',b);
      cylinder(x,.20,.185,.044,.053,.12,s===1?'red':'rubber',b);
      bend([[x,.23,0],[x+s*.072,.16,.05],[x+s*.075,.16,.16],[x,.20,.18]],.013,s===1?'red':'rubber',b);
    }
  }else if(id==='reactionTile'||id.startsWith('wellPlate')){
    const ceramicTile=id==='reactionTile', nine=id==='wellPlate9', six=id==='wellPlate6';
    const rows=ceramicTile||six?2:nine?3:4, cols=ceramicTile||six||nine?3:6;
    const pitch=ceramicTile?.33:six?.33:nine?.19:.196, designRadius=ceramicTile?.116:six?.131:nine?.076:.074,holes=[];
    const y=ceramicTile?.063:six?.320:nine?.100:.139,depth=ceramicTile?.025:.023,material=ceramicTile?'porcelain':'clear';
    const profile=[[.009,.001],[.012,.35],[.026,.71],[ceramicTile?.049:.043,.89],[y+depth,1]];
    const r=six||nine?Math.sqrt((six?.005:.0007)/integral(profile)):designRadius;
    const plugs=group(b);
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const x=(i-(cols-1)/2)*pitch,z=(j-(rows-1)/2)*pitch;
      holes.push([x,z,r]);
      turn(profile.map(([height,radius])=>[height,radius*r]),material,b,x,0,z);
      if(six){
        cylinder(x,y+.031,z,r*.94,r*.85,.075,'rubber',plugs);
        for(const side of [-1,1]){
          bend([[x+side*.046,y-.013,z],[x+side*.046,y+.111,z],[x+side*.072,y+.144,z],[x+side*.115,y+.155,z]],.016,'clear',plugs);
        }
      }
    }
    holedPlate(m,b,[cols*pitch+.045,rows*pitch+.045],holes,y,depth,material);
    for(const side of [-1,1]){
      box(0,y/2,side*(rows*pitch+.025)/2,cols*pitch+.045,y,.020,material,b);
      box(side*(cols*pitch+.025)/2,y/2,0,.020,y,rows*pitch+.045,material,b);
    }
    if(six)root.userData.setControl=open=>{plugs.position.y=open?.21:0;};
  }else if(id==='cobaltGlass'){
    box(0,.012,0,.66,.024,.45,'cobalt',b);
  }else if(id==='glassValve'||id==='threeWayValve'){
    const mount=group(b,0,.083,0);
    pipe([-.445,0,0],[-.052,0,0],.036,.042,'clear',mount);
    pipe([.052,0,0],[.445,0,0],.042,.036,'clear',mount);
    const core=group(mount);core.rotation.y=Math.PI/2;valve(0,0,0,core,root);
    if(id==='threeWayValve')pipe([0,0,.035],[0,.09,.31],.042,.031,'clear',mount);
    for(const x of [-.25,.25])box(x,.023,0,.09,.046,.11,'cork',b);
  }else if(id==='gasReservoir'){
    envelope([[.002,.37],[.035,.402],[.66,.402],[.71,.417]]);
    envelope([[.078,.337],[1.04,.337],[1.115,.311],[1.18,.242],[1.22,.102],[1.25,.037]]);
    pipe([0,1.245,0],[0,1.47,0],.033,.025);valve(0,1.37,0,b,root);
    for(let i=0;i<9;i++)box(0,.38+i*.075,.336,i%2?.057:.09,.007,.004,'ink',b);
  }else if(id==='distillHead'||id==='stillColumn'){
    const column=id==='stillColumn', h=column?2.02:.93;
    seated(h*.48,.074);
    envelope([[.071,.053],[.23,.069],[.28,.071],[h-.23,.073],[h-.19,.082],[h,.103]]);
    shell([[.071,.055],[.23,.071]],'ground',b);
    shell([[h-.18,.083],[h,.104]],'ground',b);
    if(column){
      for(let i=0;i<11;i++){
        const a=i*2.4,y=.40+i*.11,c=Math.cos(a),s=Math.sin(a);
        connect([c*.068,y,s*.068],[c*.009,y+.033,s*.009],.021,.002,'clear',b);
      }
    }else{
      pipe([.05,.64,0],[.32,.41,0],.046,.042);
      pipe([.30,.433,0],[.405,.330,0],.054,.044,'ground');
    }
  }else throw new Error('缺少专用器材模型 '+id);
}

function buildGlassDetails(type,root) {
  const d=designs.get(type);
  if(!d) throw new Error('未知玻璃器材 '+type);
  const m=workshop(root),body=m.group();body.scale.setScalar(d.scale);
  if(d.profile) vesselDetails(root,d,glassCatalog[type],m,body);
  else specialty(root,d.detail,m,body);
  return root;
}


  return {
    glassCatalog: glassCatalog,
    glassProfiles: glassProfiles,
    buildGlassDetails: buildGlassDetails
  };
})();
  var glassCatalog = __m.glassCatalog;
  var glassProfiles = __m.glassProfiles;
  var buildGlassDetails = __m.buildGlassDetails;

var __m = (function () {
/* ===== bench-components.js ===== */
// Individual fittings and materials listed inside the standard classroom kits.
const jaw = { label: '夹口', on: '张开', off: '合拢' };
const lid = { label: '灯帽', on: '取下', off: '盖好' };
const light = { label: '开关', on: '打开', off: '关闭' };
const components = {
  支撑夹持: [
    [
      'doubleJawPliers',
      '双嘴钳',
      '钢、橡胶',
      '长钳口',
      0.88,
      0.14,
      '钳柄带护套，双钳口绕中轴张合。',
      '双嘴夹钳',
      jaw,
    ],
    [
      'fourJawClamp',
      '四爪万用夹',
      '镀铬钢、软垫',
      '四爪',
      1.01,
      0.29,
      '两个分叉夹臂各有一对带衬垫指爪。',
      '四爪万能夹',
      jaw,
    ],
    [
      'tripleRings',
      '铁三环',
      '钢',
      '三种环径',
      0.91,
      0.1,
      '三只带柄的铁环分大、中、小，可观察承托口径。',
      '铁圈组',
    ],
    [
      'femaleRod',
      '支撑杆（螺纹孔）',
      '不锈钢',
      '内螺纹连接端',
      1.01,
      0.12,
      '杆端带内螺纹孔，用于接入配套外螺纹杆。',
      '内螺纹支撑杆',
    ],
    [
      'maleRod',
      '支撑杆（螺纹头）',
      '不锈钢',
      '外螺纹连接端',
      1.01,
      0.12,
      '一端收细加工成螺柱，与内螺纹端配合。',
      '外螺纹支撑杆',
    ],
    ['supportFoot', '支座', '铸铁', '单立杆孔', 0.88, 0.24, '厚底板内设置螺纹座，承托组合支架。', '支架底座'],
  ],
  加热器材: [
    [
      'metalSpiritLamp',
      '金属酒精灯',
      '不锈钢、棉芯',
      '带灯帽',
      0.43,
      0.78,
      '金属储液壶口设灯芯座，灯帽罩住棉芯。',
      '不锈钢酒精灯',
      lid,
    ],
    [
      'alcoholLamp250',
      '酒精灯（250 mL，单头）',
      '玻璃、陶瓷、棉芯',
      '250 mL · 单头',
      0.54,
      1.21,
      '玻璃储液壶配一个陶瓷灯芯座和灯帽。',
      '单头酒精灯',
      lid,
    ],
    [
      'twinAlcoholLamp',
      '酒精灯（250 mL，双头）',
      '玻璃、陶瓷、棉芯',
      '250 mL · 双头',
      0.62,
      1.15,
      '壶肩上有两个独立的陶瓷灯芯座和灯帽。',
      '双头酒精灯',
      lid,
    ],
    ['windScreen', '挡风板', '铝合金', '三折式', 0.83, 0.92, '左右侧板通过合页与中央挡板相连。', '三折挡风板'],
  ],
  取样制备: [
    [
      'steelScale',
      '钢尺',
      '不锈钢',
      '150 mm',
      0.79,
      0.033,
      '薄钢尺一边刻有毫米线，末端开有悬挂孔。',
      '钢直尺、钢板尺',
    ],
    [
      'utilityKnife',
      '美工刀',
      '钢、塑料',
      '推钮式',
      0.74,
      0.12,
      '折断式直刃沿刀槽伸出，手柄背面设推钮。',
      '裁纸刀',
      { label: '刀片', on: '伸出', off: '收回' },
    ],
    ['stainlessSheet', '不锈钢片', '不锈钢', '片材', 0.61, 0.029, '薄板表面有细密拉丝纹。', '不锈钢板'],
    ['brassStrip', '黄铜条', '黄铜', '条形试样', 0.62, 0.047, '金黄色合金条，表面带磨纹。', '黄铜片'],
    ['ironStrip', '铁条', '铁', '长条试样', 0.66, 0.07, '暗灰色矩形截面铁条。', '铁试样'],
    [
      'duraluminSheet',
      '硬铝片',
      '硬铝合金',
      '片材',
      0.58,
      0.036,
      '银灰色硬铝合金片，用于材料比较。',
      '硬铝合金片',
    ],
    ['woodenBoard', '木板', '木材', '板材', 0.91, 0.095, '木板切面保留木纹，可作为操作垫板。', '实验木板'],
    ['fishingLine', '钓鱼线', '尼龙', '绕线盘', 0.42, 0.19, '透明单丝绕在双侧挡盘之间。', '尼龙线'],
    ['solderWire', '焊锡', '焊料合金', '线轴装', 0.41, 0.31, '细焊料丝绕在带挡边的卷轴上。', '焊锡丝'],
  ],
  电极材料: [
    [
      'aluminiumElectrode',
      '铝电极',
      '铝',
      '条形片',
      0.59,
      0.045,
      '轻质银白色电极片，上部有导线连接孔。',
      '铝电极板、铝片',
    ],
    ['magnesiumElectrode', '镁电极', '镁', '条形片', 0.59, 0.045, '银白色镁片留有接线孔。', '镁电极板、镁片'],
    ['tinElectrode', '锡电极', '锡', '条形片', 0.59, 0.045, '柔软的浅灰色锡片带接线孔。', '锡电极板、锡片'],
    [
      'batteryCell',
      '干电池',
      '金属、绝缘包膜',
      '1.5 V 圆柱电池',
      0.34,
      0.71,
      '一端带凸起正极，另一端为平底负极。',
      '电池、干电池单体',
    ],
    [
      'knifeSwitch',
      '单刀开关',
      '黄铜、绝缘底座',
      '单刀单掷',
      0.73,
      0.38,
      '铰接闸刀落入另一端的弹性触点，接线柱位于底座两侧。',
      '闸刀开关',
      { label: '闸刀', on: '闭合', off: '断开' },
    ],
    [
      'testLead',
      '实验导线',
      '铜、绝缘护套',
      '双端鳄鱼夹',
      1.03,
      0.14,
      '绝缘线两端压接弹簧夹。',
      '导线、连接导线、带夹导线',
    ],
    [
      'lampHolder',
      '带底座小灯泡',
      '玻璃、黄铜、酚醛树脂',
      '螺口灯座',
      0.59,
      0.72,
      '小白炽灯泡旋入螺纹灯座，两侧各有一个接线柱。',
      '带底座小电珠、灯座',
    ],
    [
      'miniBulb',
      '小电珠',
      '玻璃、黄铜',
      '微型螺口',
      0.22,
      0.43,
      '透明泡壳内的灯丝连接到两根支杆，底部为螺纹灯头。',
      '电灯泡、电珠、小灯泡',
    ],
    [
      'photodiode',
      '光电二极管',
      '半导体、环氧树脂',
      '双引脚',
      0.34,
      0.36,
      '感光芯片封装在带透镜的树脂管体内，引出两根金属脚。',
      '光敏二极管',
    ],
  ],
  连接配件: [
    [
      'stopperBranch',
      '口塞型具支接头',
      '橡胶、玻璃',
      '锥塞侧管式',
      0.37,
      0.49,
      '中空接头穿过锥形塞，侧支管形成另一开口。',
      '口塞型具支管接头',
    ],
    [
      'screwBranch',
      '螺口塞具支接头',
      '聚丙烯、玻璃',
      '螺口侧管式',
      0.38,
      0.51,
      '带旋纹的盖体固定主接头，支管在盖体上方与主管连接。',
      '螺口具支接头',
    ],
    [
      'perforatedCollar',
      '多孔塑料圈',
      '聚丙烯',
      '穿孔圆环',
      0.37,
      0.081,
      '多个小孔分布于圆环中空边缘。',
      '多孔圈',
    ],
    [
      'screwCap',
      '螺口塑料盖',
      '聚丙烯',
      '带内螺纹',
      0.29,
      0.2,
      '筒状瓶盖开口内带螺纹，外壁有竖向防滑筋。',
      '螺纹塑料盖',
    ],
  ],
  清洗收纳: [
    [
      'clearStoreBox',
      '透明包装盒',
      '聚丙烯',
      '翻盖式',
      0.85,
      0.4,
      '透明盒体内有分隔，盖板沿后缘翻开。',
      '透明收纳盒',
      { label: '盒盖', on: '打开', off: '合上' },
    ],
    [
      'flashlight',
      '强光手电筒',
      '铝合金、玻璃',
      '聚光式',
      0.67,
      0.22,
      '筒身前部的反光杯包围光源，灯头有透明盖片。',
      '聚光小手电筒、聚光手电筒',
      light,
    ],
    [
      'laserPointer',
      '激光手电筒',
      '金属、光学玻璃',
      '笔形',
      0.71,
      0.115,
      '笔形外壳上有按键，前端设小口径出光窗。',
      '激光指示笔',
      light,
    ],
  ],
};

function buildComponent(w, id, root) {
  const { box, ell, cyl, bar, hoop, path, plate, sheet, lathe, withGroup, tray } = w;
  const steel = '#99a7a6',
    brass = '#be955c',
    grey = '#394849',
    copper = '#b37856',
    cork = '#ab865e',
    ivory = '#e5e3d5',
    teal = '#42837b',
    red = '#b44d3f',
    glass = '#c5e5e4';
  function ringAcrossX(x, y, z, r, t, color) {
    return hoop(x, y, z, r, t, color, 'x');
  }
  function helix(x, r, len, pitch, color) {
    const turns = len / pitch;
    path(
      Array.from({ length: Math.ceil(turns * 16) + 1 }, (_, i) => {
        const f = i / Math.ceil(turns * 16),
          a = 2 * Math.PI * f * turns;
        return [x + len * f, 0.075 + r * Math.cos(a), r * Math.sin(a)];
      }),
      0.005,
      color,
    );
  }
  function miniatureBulb(y) {
    cyl(0, y + 0.09, 0, 0.097, 0.16, brass);
    for (let i = 0; i < 4; i++) hoop(0, y + 0.036 + i * 0.033, 0, 0.096, 0.009, steel);
    cyl(0, y + 0.01, 0, 0.054, 0.019, grey);
    lathe(
      0,
      y,
      0,
      [
        [0.075, 0.165],
        [0.089, 0.2],
        [0.13, 0.236],
        [0.15, 0.31],
        [0.14, 0.37],
        [0.095, 0.419],
        [0, 0.438],
      ],
      glass,
      true,
    );
    for (const s of [-1, 1]) bar([s * 0.029, y + 0.16, 0], [s * 0.04, y + 0.323, 0], 0.005, steel);
    path(
      Array.from({ length: 15 }, (_, i) => [
        -0.04 + (i * 0.08) / 14,
        y + 0.32 + 0.008 * Math.sin(i * Math.PI * 0.6),
        0,
      ]),
      0.003,
      grey,
    );
  }
  if (id === 'doubleJawPliers' || id === 'fourJawClamp') {
    const four = id === 'fourJawClamp';
    if (four) bar([-0.76, 0.1, 0], [-0.055, 0.1, 0], 0.047, steel);
    const jaws = [];
    for (const s of [-1, 1]) {
      const jaw = withGroup(0, 0.096, 0, () => {
        if (four) {
          for (const y of [-0.073, 0.073]) {
            path(
              [
                [0, 0, 0],
                [0.16, y * 0.7, s * 0.1],
                [0.31, y, s * 0.17],
                [0.43, y, s * 0.14],
                [0.5, y, s * 0.1],
              ],
              0.031,
              steel,
            );
            bar([0.4, y, s * 0.15], [0.504, y, s * 0.096], 0.041, cork);
          }
        } else {
          path(
            [
              [-0.59, 0, s * 0.128],
              [-0.33, 0, s * 0.096],
              [-0.12, 0, s * 0.042],
              [0.04, 0, -s * 0.018],
            ],
            0.039,
            steel,
          );
          bar([-0.62, 0, s * 0.13], [-0.21, 0, s * 0.067], 0.059, teal, 0.047);
          sheet(
            [
              [0.009, 0],
              [0.19, -s * 0.062],
              [0.49, -s * 0.044],
              [0.51, -s * 0.019],
              [0.049, 0],
            ],
            0.045,
            -0.02,
            steel,
          );
        }
      });
      jaws.push([s, jaw]);
    }
    cyl(0, 0.103, 0, 0.065, 0.13, steel);
    root.userData.setControl = (on) =>
      jaws.forEach(([s, jaw]) => (jaw.rotation.y = (on ? 0.19 : 0) * s * (four ? -1 : 1)));
    return;
  }
  if (id === 'tripleRings') {
    for (const [i, r] of [0.16, 0.22, 0.29].entries()) {
      const z = [-0.45, -0.06, 0.49][i],
        x = [-0.15, 0.02, 0.13][i];
      hoop(x, 0.035, z, r, 0.023, steel);
      bar([x - r, 0.035, z], [-0.75, 0.035, z], 0.023, steel);
    }
    return;
  }
  if (id === 'maleRod' || id === 'femaleRod') {
    const male = id === 'maleRod';
    const body = lathe(
      0,
      0.075,
      0,
      [
        [0.073, -0.68],
        [0.073, 0.53],
        [male ? 0.038 : 0.045, 0.53],
        [male ? 0.038 : 0.045, male ? 0.68 : 0.32],
      ],
      steel,
    );
    body.rotation.z = -Math.PI / 2;
    if (male) helix(0.53, 0.04, 0.15, 0.026, grey);
    else {
      helix(0.43, 0.045, 0.093, 0.018, grey);
      ringAcrossX(0.532, 0.075, 0, 0.059, 0.012, steel);
    }
    return;
  }
  if (id === 'supportFoot') {
    const oct = [
      [-0.51, -0.32],
      [0.51, -0.32],
      [0.58, -0.24],
      [0.58, 0.24],
      [0.5, 0.32],
      [-0.5, 0.32],
      [-0.58, 0.23],
      [-0.58, -0.23],
    ];
    sheet(oct, 0.1, 0.025, grey, [[-0.27, 0, 0.055]]);
    lathe(
      -0.27,
      0.124,
      0,
      [
        [0.109, 0],
        [0.089, 0.067],
        [0.055, 0.067],
        [0.055, 0],
      ],
      grey,
    );
    for (const s of [-1, 1]) for (const z of [-0.22, 0.22]) cyl(s * 0.47, 0.015, z, 0.041, 0.03, '#354244');
    return;
  }
  if (['metalSpiritLamp', 'alcoholLamp250', 'twinAlcoholLamp'].includes(id)) {
    const twin = id === 'twinAlcoholLamp',
      metal = id === 'metalSpiritLamp',
      color = metal ? steel : glass;
    const body = lathe(
      0,
      0,
      0,
      [
        [0, 0.014],
        [0.28, 0.014],
        [0.34, 0.061],
        [0.37, 0.18],
        [0.37, 0.32],
        [0.32, 0.4],
        [0.22, 0.44],
        [0.09, 0.475],
        [0.08, 0.5],
        [0.063, 0.5],
        [0.068, 0.48],
        [0.22, 0.423],
        [0.305, 0.382],
        [0.344, 0.29],
        [0.34, 0.11],
        [0.26, 0.04],
        [0, 0.04],
      ],
      color,
      !metal,
    );
    if (twin) body.scale.x = 1.25;
    const caps = [];
    for (const s of twin ? [-1, 1] : [0]) {
      const x = s * 0.19,
        y = twin ? 0.426 : 0.475;
      cyl(x, y + 0.025, 0, 0.096, 0.072, ivory, 0.077);
      bar([x, y + 0.052, 0], [x + 0.009, y + 0.127, 0], 0.029, cork);
      const cap = lathe(
        x,
        y + 0.046,
        0,
        [
          [0.12, 0],
          [0.12, 0.04],
          [0.095, 0.18],
          [0.045, 0.223],
          [0, 0.223],
        ],
        color,
        !metal,
      );
      caps.push([cap, x, y]);
    }
    root.userData.setControl = (on) =>
      caps.forEach(([cap, x, y], i) =>
        cap.position.set(on ? (i ? -0.54 : 0.54) : x, on ? 0.01 : y + 0.046, 0.0),
      );
    return;
  }
  if (id === 'windScreen') {
    box(0, 0.42, -0.22, 0.79, 0.84, 0.022, steel);
    for (const s of [-1, 1]) {
      const panel = withGroup(s * 0.395, 0, -0.22, () => box(s * 0.211, 0.42, 0, 0.42, 0.84, 0.022, steel));
      panel.rotation.y = -s * 1.15;
      for (const y of [0.2, 0.64]) cyl(s * 0.395, y, -0.22, 0.024, 0.15, grey);
    }
    return;
  }
  if (id === 'steelScale') {
    plate(0, 0, 1.48, 0.18, 0.017, 0, steel, [[0.666, 0, 0.027]]);
    for (let i = 0; i <= 75; i++) {
      const d = i % 5 === 0 ? 0.082 : 0.037;
      box(-0.7 + i * 0.0178, 0.019, -0.084 + d / 2, 0.004, 0.002, d, grey);
    }
    return;
  }
  if (id === 'utilityKnife') {
    sheet(
      [
        [-0.58, -0.085],
        [0.28, -0.085],
        [0.44, -0.042],
        [0.41, 0.059],
        [-0.5, 0.088],
        [-0.6, 0.047],
      ],
      0.1,
      0,
      '#c5a455',
    );
    box(-0.055, 0.105, 0.01, 0.51, 0.016, 0.038, grey);
    const blade = withGroup(0, 0.025, 0, () =>
      sheet(
        [
          [0.12, -0.047],
          [0.4, -0.047],
          [0.46, 0.012],
          [0.39, 0.053],
          [0.11, 0.053],
        ],
        0.021,
        0,
        steel,
      ),
    );
    const slide = box(-0.12, 0.127, 0.014, 0.15, 0.035, 0.083, grey);
    root.userData.setControl = (on) => {
      blade.position.x = on ? 0.23 : 0;
      slide.position.x = on ? 0.12 : -0.12;
    };
    return;
  }
  const plateColors = {
    stainlessSheet: steel,
    brassStrip: brass,
    ironStrip: grey,
    duraluminSheet: '#b8c3c6',
    aluminiumElectrode: '#adbcc1',
    magnesiumElectrode: '#bcc4be',
    tinElectrode: '#a7ada9',
  };
  if (plateColors[id]) {
    const electrode = id.endsWith('Electrode'),
      long = id.endsWith('Strip') || electrode,
      W = long ? 1.12 : 0.88,
      D = long ? 0.205 : 0.56;
    plate(
      0,
      0,
      W,
      D,
      id === 'ironStrip' ? 0.065 : 0.027,
      0,
      plateColors[id],
      electrode ? [[-0.48, 0, 0.033]] : [],
    );
    if (!electrode)
      for (let i = 0; i < 4; i++)
        bar([W * 0.31, 0.029, -0.065 + i * 0.03], [W * 0.43, 0.029, -0.055 + i * 0.029], 0.0025, '#bdc7c0');
    return;
  }
  if (id === 'woodenBoard') {
    box(0, 0.054, 0, 1.42, 0.108, 0.77, '#b88759');
    for (let i = 0; i < 7; i++)
      path(
        [
          [-0.69, 0.108, -0.3 + i * 0.098],
          [-0.28, 0.109, -0.29 + i * 0.1],
          [0.2, 0.11, -0.31 + i * 0.102],
          [0.69, 0.109, -0.298 + i * 0.099],
        ],
        0.003,
        '#a5774d',
      );
    return;
  }
  if (id === 'fishingLine' || id === 'solderWire') {
    const solder = id === 'solderWire';
    cyl(0, 0.105, 0, 0.13, 0.2, solder ? grey : ivory);
    for (const y of [0.02, 0.192])
      lathe(
        0,
        y,
        0,
        [
          [0.058, 0],
          [0.215, 0],
          [0.215, 0.017],
          [0.058, 0.017],
          [0.058, 0],
        ],
        solder ? teal : '#aa966f',
      );
    const pts = Array.from({ length: 141 }, (_, i) => {
      const a = (i * 2 * Math.PI) / 15;
      return [0.166 * Math.cos(a), 0.045 + (0.136 * i) / 140, 0.166 * Math.sin(a)];
    });
    path(pts, solder ? 0.0095 : 0.006, solder ? steel : '#bad6d1', !solder);
    return;
  }

  if (id === 'batteryCell') {
    cyl(0, 0.245, 0, 0.145, 0.48, grey);
    cyl(0, 0.426, 0, 0.148, 0.115, copper);
    for (const y of [0.011, 0.481]) cyl(0, y, 0, 0.145, 0.02, steel);
    cyl(0, 0.498, 0, 0.048, 0.025, steel);
    box(0, 0.439, 0.147, 0.046, 0.009, 0.006, ivory);
    box(0, 0.439, 0.149, 0.009, 0.046, 0.006, ivory);
    return;
  }
  if (id === 'knifeSwitch') {
    box(0, 0.052, 0, 1, 0.1, 0.42, grey);
    for (const s of [-1, 1]) {
      box(s * 0.29, 0.12, 0, 0.19, 0.07, 0.2, brass);
      for (const k of [-1, 1]) box(s * 0.29, 0.185, k * 0.046, 0.105, 0.13, 0.018, brass);
      cyl(s * 0.41, 0.122, 0, 0.049, 0.069, s < 0 ? red : grey);
    }
    const knife = withGroup(-0.29, 0.193, 0, () => {
      box(0.29, 0, 0, 0.59, 0.053, 0.071, brass);
      box(0.66, 0.018, 0, 0.2, 0.083, 0.101, teal);
    });
    const pin = cyl(-0.29, 0.193, 0, 0.034, 0.14, steel);
    pin.rotation.x = Math.PI / 2;
    root.userData.setControl = (on) => (knife.rotation.z = on ? 0 : 0.49);
    return;
  }
  if (id === 'testLead') {
    for (const s of [-1, 1]) {
      const z = 0.073 * s;
      path(
        [
          [s * 0.66, 0.06, z],
          [s * 0.55, 0.05, z + 0.19],
          [s * 0.35, 0.05, z + 0.2],
          [s * 0.2, 0.05, z],
          [0, 0.05, 0],
        ],
        0.019,
        s === 1 ? red : grey,
      );
      bar([s * 0.61, 0.06, z], [s * 0.78, 0.06, z - 0.07], 0.045, s === 1 ? red : grey);
      for (const k of [-1, 1])
        bar(
          [s * 0.77, 0.061 + k * 0.016, z - 0.07],
          [s * 0.9, 0.064 + k * 0.005, z - 0.1],
          0.015,
          steel,
          0.007,
        );
    }
    return;
  }
  if (id === 'lampHolder' || id === 'miniBulb') {
    const holder = id === 'lampHolder';
    let y = 0;
    if (holder) {
      box(0, 0.047, 0, 0.72, 0.094, 0.45, grey);
      lathe(
        0,
        0.09,
        0,
        [
          [0.2, 0],
          [0.2, 0.029],
          [0.135, 0.049],
          [0.128, 0.135],
          [0.105, 0.139],
        ],
        ivory,
      );
      y = 0.136;
      for (const s of [-1, 1]) {
        cyl(s * 0.265, 0.13, 0, 0.049, 0.098, brass);
        hoop(s * 0.265, 0.153, 0, 0.048, 0.012, grey);
      }
    }
    miniatureBulb(y);
    return;
  }
  if (id === 'photodiode') {
    for (const [z, l] of [
      [-0.049, 0.42],
      [0.049, 0.32],
    ])
      bar([-0.06, 0.061, z], [-l, 0.061, z], 0.009, steel);
    const shell = lathe(
      -0.07,
      0.063,
      0,
      [
        [0.08, 0],
        [0.08, 0.027],
        [0.067, 0.035],
        [0.067, 0.13],
        [0.061, 0.16],
        [0.041, 0.183],
        [0, 0.196],
      ],
      '#76887f',
      true,
    );
    shell.rotation.z = -Math.PI / 2;
    box(0.027, 0.064, 0, 0.043, 0.046, 0.077, '#463d48');
    return;
  }
  if (id === 'stopperBranch' || id === 'screwBranch') {
    const screw = id === 'screwBranch';
    lathe(
      0,
      0,
      0,
      screw
        ? [
            [0.17, 0],
            [0.17, 0.15],
            [0.041, 0.15],
            [0.041, 0.13],
            [0.148, 0.13],
            [0.148, 0],
          ]
        : [
            [0.112, 0],
            [0.15, 0.174],
            [0.04, 0.174],
            [0.04, 0],
          ],
      screw ? teal : grey,
    );
    if (screw)
      for (let j = 0; j < 16; j++) {
        const a = (j * Math.PI) / 8;
        cyl(0.167 * Math.cos(a), 0.068, 0.167 * Math.sin(a), 0.009, 0.116, teal);
      }
    lathe(
      0,
      0.02,
      0,
      [
        [0.041, 0],
        [0.041, 0.37],
        [0.031, 0.37],
        [0.031, 0],
      ],
      glass,
      true,
    );
    path(
      [
        [0, 0.249, 0],
        [0.07, 0.259, 0],
        [0.135, 0.291, 0],
        [0.229, 0.32, 0],
      ],
      0.028,
      glass,
      true,
    );
    hoop(0, 0.39, 0, 0.036, 0.006, glass);
    ringAcrossX(0.229, 0.32, 0, 0.026, 0.005, glass);
    return;
  }
  if (id === 'perforatedCollar') {
    const points = Array.from({ length: 60 }, (_, i) => [
      0.29 * Math.cos((i * Math.PI) / 30),
      0.29 * Math.sin((i * Math.PI) / 30),
    ]);
    const holes = [
      [0, 0, 0.15],
      ...Array.from({ length: 8 }, (_, i) => [
        0.219 * Math.cos((i * Math.PI) / 4),
        0.219 * Math.sin((i * Math.PI) / 4),
        0.029,
      ]),
    ];
    sheet(points, 0.063, 0, ivory, holes);
    return;
  }
  if (id === 'screwCap') {
    lathe(
      0,
      0,
      0,
      [
        [0.22, 0],
        [0.22, 0.16],
        [0.2, 0.17],
        [0, 0.17],
        [0, 0.15],
        [0.198, 0.15],
        [0.198, 0],
      ],
      teal,
    );
    for (let i = 0; i < 20; i++) {
      const a = (i * Math.PI) / 10;
      cyl(0.215 * Math.cos(a), 0.077, 0.215 * Math.sin(a), 0.009, 0.124, teal);
    }
    path(
      Array.from({ length: 65 }, (_, i) => {
        const a = (i * Math.PI) / 14;
        return [0.192 * Math.cos(a), 0.022 + i * 0.00165, 0.192 * Math.sin(a)];
      }),
      0.007,
      ivory,
    );
    return;
  }
  if (id === 'clearStoreBox') {
    box(0, 0.019, 0, 0.98, 0.038, 0.6, glass, true);
    for (const s of [-1, 1]) {
      box(s * 0.478, 0.17, 0, 0.027, 0.33, 0.6, glass, true);
      box(0, 0.17, s * 0.288, 0.97, 0.33, 0.025, glass, true);
    }
    box(0, 0.14, 0, 0.018, 0.25, 0.561, glass, true);
    const top = withGroup(0, 0.335, -0.29, () => {
      box(0, 0.013, 0.29, 1, 0.027, 0.608, glass, true);
      for (const s of [-1, 1]) box(s * 0.29, -0.02, 0.6, 0.13, 0.059, 0.027, teal);
    });
    root.userData.setControl = (on) => (top.rotation.x = on ? -1.77 : 0);
    return;
  }
  if (id === 'flashlight' || id === 'laserPointer') {
    const pen = id === 'laserPointer',
      r = pen ? 0.045 : 0.09;
    bar([-0.54, r, 0], [0.31, r, 0], r, pen ? steel : grey);
    bar([0.28, r, 0], [0.47, r, 0], r, pen ? grey : steel, pen ? r : 0.157);
    for (let i = 0; i < 5; i++) ringAcrossX(-0.48 + i * 0.052, r, 0, r + 0.001, 0.006, pen ? grey : teal);
    if (pen) {
      bar([-0.42, r + 0.043, 0], [-0.17, r + 0.05, 0], 0.008, steel);
      cyl(0.017, r * 2 + 0.008, 0, 0.028, 0.016, red);
    } else {
      bar([0.47, r, 0], [0.5, r, 0], 0.157, grey);
      ringAcrossX(0.506, r, 0, 0.14, 0.014, steel);
      box(0.03, r * 2, 0, 0.12, 0.027, 0.081, teal);
    }
    const size = pen ? 0.018 : 0.123,
      lens = ell(pen ? 0.478 : 0.503, r, 0, 0.009, size, size, '#c4d7d0');
    const lit = ell(pen ? 0.478 : 0.503, r, 0, 0.009, size, size, pen ? '#ff554e' : '#fff0bc');
    lit.material.emissive.set(pen ? '#b74238' : '#b09759');
    root.userData.setControl = (on) => {
      lit.visible = on;
      lens.visible = !on;
    };
    return;
  }
  throw new Error('未知的实验箱组件 ' + id);
}

  return {
    components: components,
    buildComponent: buildComponent
  };
})();
  var components = __m.components;
  var buildComponent = __m.buildComponent;

var __m = (function () {
/* ===== bench-tool-models.js ===== */



const metal = '#99a7a6',
  brass = '#be955c',
  iron = '#394849',
  wood = '#be8959',
  cork = '#ab865e',
  ivory = '#e5e3d5',
  rubber = '#3e484a',
  blue = '#6e99aa',
  teal = '#42837b',
  red = '#b44d3f',
  glass = '#c5e5e4',
  copper = '#b37856';

function workshop(group) {
  const cache = new Map();
  let parent = group;
  function mat(color, clear = false) {
    const key = color + clear;
    if (!cache.has(key))
      cache.set(
        key,
        new THREE.MeshStandardMaterial({
          color,
          roughness: clear ? 0.17 : color === metal || color === brass ? 0.31 : 0.54,
          metalness: [metal, brass, iron, copper].includes(color) ? 0.6 : 0.05,
          transparent: clear,
          opacity: clear ? 0.38 : 1,
          depthWrite: !clear,
          side: THREE.DoubleSide,
        }),
      );
    return cache.get(key);
  }
  function mesh(g, c, x = 0, y = 0, z = 0, clear = false) {
    const m = new THREE.Mesh(g, mat(c, clear));
    m.position.set(x, y, z);
    m.castShadow = !clear;
    m.receiveShadow = !clear;
    parent.add(m);
    return m;
  }
  const box = (x, y, z, w, h, d, c, clear = false) => mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z, clear);
  function ell(x, y, z, rx, ry, rz, c, clear = false) {
    const m = mesh(new THREE.SphereGeometry(1, 24, 16), c, x, y, z, clear);
    m.scale.set(rx, ry, rz);
    return m;
  }
  const cyl = (x, y, z, r, h, c, rt = r, clear = false) =>
    mesh(new THREE.CylinderGeometry(rt, r, h, 32), c, x, y, z, clear);
  function bar(a, b, r, c, rt = r) {
    const p = new THREE.Vector3(...a),
      q = new THREE.Vector3(...b),
      v = q.clone().sub(p);
    const m = mesh(new THREE.CylinderGeometry(rt, r, v.length(), 14), c);
    m.position.copy(p.addScaledVector(v, 0.5));
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
    return m;
  }
  function path(points, r, c, clear = false) {
    const v = points.map((p) => new THREE.Vector3(...p));
    return mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v), Math.max(12, points.length * 5), r, 10, false),
      c,
      0,
      0,
      0,
      clear,
    );
  }
  function hoop(x, y, z, r, t, c, axis = 'y') {
    const m = mesh(new THREE.TorusGeometry(r, t, 12, 48), c, x, y, z);
    if (axis === 'y') m.rotation.x = Math.PI / 2;
    else if (axis === 'x') m.rotation.y = Math.PI / 2;
    return m;
  }
  function lathe(x, y, z, profile, c, clear = false, start = 0, angle = Math.PI * 2) {
    return mesh(
      new THREE.LatheGeometry(
        profile.map(([r, h]) => new THREE.Vector2(r, h)),
        48,
        start,
        angle,
      ),
      c,
      x,
      y,
      z,
      clear,
    );
  }
  function sheet(points, thickness, y, color, holes = []) {
    const shape = new THREE.Shape();
    points.forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
    shape.closePath();
    for (const [x, z, r] of holes) {
      const h = new THREE.Path();
      h.absarc(x, -z, r, 0, Math.PI * 2, true);
      shape.holes.push(h);
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 14 });
    geo.rotateX(-Math.PI / 2);
    return mesh(geo, color, 0, y, 0);
  }
  const plate = (x, z, w, d, h, y, c, holes = []) =>
    sheet(
      [
        [x - w / 2, z - d / 2],
        [x + w / 2, z - d / 2],
        [x + w / 2, z + d / 2],
        [x - w / 2, z + d / 2],
      ],
      h,
      y,
      c,
      holes,
    );
  function withGroup(x, y, z, fn) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    const old = parent;
    parent = g;
    fn();
    parent = old;
    return g;
  }
  function tray(x, y, z, w, d, h, c) {
    box(x, y + 0.025, z, w, 0.05, d, c);
    for (const s of [-1, 1]) {
      box(x + s * (w / 2 - 0.024), y + h / 2, z, 0.048, h, d, c);
      box(x, y + h / 2, z + s * (d / 2 - 0.024), w, h, 0.048, c);
    }
  }
  function leg(x, z, h) {
    bar([x, 0, z], [x, h, z], 0.042, metal);
  }
  function knob(x, y, z, c = iron) {
    const m = cyl(x, y, z, 0.083, 0.065, c);
    m.rotation.x = Math.PI / 2;
    return m;
  }
  return { box, ell, cyl, bar, path, hoop, lathe, sheet, plate, withGroup, tray, leg, knob };
}

function heat(w, type, root) {
  const { box, ell, cyl, bar, path, hoop, lathe, withGroup, knob } = w;
  if (type === 'alcohol') {
    lathe(
      0,
      0,
      0,
      [
        [0, 0],
        [0.32, 0],
        [0.38, 0.1],
        [0.42, 0.29],
        [0.4, 0.39],
        [0.32, 0.48],
        [0.19, 0.54],
        [0.13, 0.61],
        [0.13, 0.68],
        [0.1, 0.68],
        [0.1, 0.61],
        [0.28, 0.47],
        [0.38, 0.35],
        [0.37, 0.14],
        [0.29, 0.05],
        [0, 0.05],
      ],
      glass,
      true,
    );
    cyl(0, 0.67, 0, 0.14, 0.12, ivory, 0.1);
    bar([0, 0.72, 0], [0.015, 0.85, 0], 0.046, cork);
    const cap = lathe(
      0,
      0.67,
      0,
      [
        [0.16, 0],
        [0.16, 0.07],
        [0.135, 0.27],
        [0.055, 0.32],
        [0, 0.32],
      ],
      glass,
      true,
    );
    root.userData.setControl = (v) => {
      cap.position.set(v ? 0.55 : 0, v ? 0.01 : 0.67, 0);
    };
    return;
  }
  if (type === 'torch') {
    lathe(
      0,
      0,
      0,
      [
        [0.3, 0],
        [0.34, 0.06],
        [0.34, 0.7],
        [0.26, 0.78],
        [0.1, 0.8],
      ],
      brass,
    );
    cyl(0, 0.88, 0, 0.09, 0.24, metal);
    path(
      [
        [0, 0.91, 0],
        [0.08, 1.04, 0],
        [0.32, 1.08, 0],
      ],
      0.07,
      brass,
    );
    bar([0.24, 1.08, 0], [0.56, 1.19, 0], 0.135, iron, 0.15);
    hoop(-0.19, 0.86, 0.03, 0.103, 0.021, red, 'z');
    cyl(-0.22, 0.8, 0, 0.055, 0.12, brass);
    return;
  }
  if (type === 'bunsen') {
    cyl(0, 0.045, 0, 0.33, 0.09, iron, 0.28);
    cyl(0, 0.22, 0, 0.125, 0.29, brass);
    lathe(
      0,
      0.33,
      0,
      [
        [0.104, 0],
        [0.104, 1.0],
        [0.08, 1],
        [0.08, 0],
      ],
      metal,
    );
    for (const side of [-1, 1]) ell(side * 0.103, 0.46, 0, 0.008, 0.073, 0.032, iron);
    bar([0.05, 0.21, 0], [0.4, 0.16, 0.04], 0.051, brass, 0.038);
    return;
  }
  if (type === 'stirBar') {
    ell(0, 0.08, 0, 0.34, 0.08, 0.08, ivory);
    hoop(0, 0.08, 0, 0.081, 0.013, ivory, 'x');
    return;
  }
  const bath = type === 'bath',
    mantle = type === 'mantle',
    stir = type === 'stir';
  const h = bath ? 0.69 : 0.33;
  if (bath || mantle) {
    w.tray(0, 0, 0, 1.15, 1.02, h, bath ? metal : ivory);
    w.plate(0, 0, 1.15, 1.02, 0.028, h - 0.028, bath ? metal : ivory, [[0, 0, 0.45]]);
  } else box(0, h / 2, 0, 1.15, h, 1.02, ivory);
  if (bath || mantle) {
    lathe(
      0,
      h,
      0,
      [
        [0.5, 0],
        [0.51, 0.05],
        [0.44, 0.07],
        [0.37, 0.06],
        [0.34, 0],
        [0.28, -0.14],
        [0.1, -0.21],
      ],
      bath ? metal : cork,
    );
    if (bath) for (const r of [0.3, 0.36, 0.42]) hoop(0, h + 0.06, 0, r, 0.025, metal);
  } else {
    cyl(0, h + 0.04, 0, 0.47, 0.085, stir ? ivory : iron);
    if (!stir) for (const r of [0.13, 0.23, 0.33, 0.43]) hoop(0, h + 0.09, 0, r, 0.009, metal);
  }
  box(0, h * 0.45, 0.517, 1.01, h * 0.65, 0.024, teal);
  knob(-0.32, h * 0.46, 0.56);
  knob(stir ? 0.28 : 0.3, h * 0.46, 0.56);
  const led = ell(0.09, h * 0.46, 0.536, 0.028, 0.028, 0.011, rubber);
  const lit = ell(0.09, h * 0.46, 0.536, 0.028, 0.028, 0.011, '#9af09e');
  lit.material.emissive.set('#639448');
  root.userData.setControl = (v) => {
    led.visible = !v;
    lit.visible = v;
  };
}
function stands(w, type, root) {
  const { box, bar, hoop, ell, cyl, plate, path, withGroup, knob } = w;
  if (type === 'tripod') {
    hoop(0, 1.457, 0, 0.418, 0.043, iron);
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * Math.PI) / 3;
      const ex = 0.56 * Math.cos(a),
        ez = 0.56 * Math.sin(a);
      bar([0.418 * Math.cos(a), 1.457, 0.418 * Math.sin(a)], [ex, 0.01, ez], 0.032, iron);
      ell(ex, 0.017, ez, 0.034, 0.017, 0.034, iron);
    }
    return;
  }
  if (type === 'lift') {
    box(0, 0.05, 0, 1, 0.1, 1, metal);
    const top = box(0, 0.46, 0, 1, 0.08, 1, metal);
    const rodLength = 0.78;
    const links = [],
      pins = [];
    for (const z of [-0.31, 0.31]) {
      for (const tier of [0, 1]) {
        for (const direction of [-1, 1]) {
          const link = bar([0, 0, 0], [0, rodLength, 0], 0.024, metal);
          links.push({ link, z, tier, direction });
        }
        pins.push({ pin: ell(0, 0, z, 0.041, 0.041, 0.041, iron), tier });
      }
    }
    bar([0, 0.15, 0], [0.62, 0.15, 0], 0.023, iron);
    knob(0.65, 0.15, 0);
    root.userData.setControl = (raised) => {
      const surface = raised ? 1.5 : 0.5;
      top.position.y = surface - 0.04;
      const tierHeight = (surface - 0.08 - 0.1) / 2;
      const span = Math.sqrt(rodLength ** 2 - tierHeight ** 2);
      for (const { link, tier, z, direction } of links) {
        link.position.set(0, 0.1 + (tier + 0.5) * tierHeight, z);
        link.rotation.z = -direction * Math.atan2(span, tierHeight);
      }
      for (const { pin, tier } of pins) pin.position.y = 0.1 + (tier + 0.5) * tierHeight;
    };
    return;
  }
  const burette = type === 'burette';
  box(0, 0.065, 0, 1.35, 0.13, 0.95, burette ? ivory : iron);
  bar([-0.45, 0.08, -0.2], [-0.45, 3.25, -0.2], 0.042, metal);
  const clamp = withGroup(-0.45, 1.75, -0.2, () => {
    box(0, 0, 0, 0.16, 0.16, 0.16, iron);
    bar([0, 0, 0], [0.49, 0, 0], 0.038, metal);
    for (const sign of [-1, 1]) {
      path(
        [
          [0.4, 0, 0],
          [0.51, 0, 0.085 * sign],
          [0.65, 0, 0.09 * sign],
          [0.71, 0, 0.045 * sign],
        ],
        0.034,
        burette ? teal : metal,
      );
      if (burette)
        path(
          [
            [0, 0, 0],
            [-0.15, 0, 0.09 * sign],
            [-0.27, 0, 0.08 * sign],
            [-0.31, 0, 0.04 * sign],
          ],
          0.032,
          teal,
        );
    }
  });
  if (!burette) {
    bar([-0.45, 1.2, -0.2], [0.11, 1.2, -0.2], 0.031, metal);
    hoop(0.31, 1.2, -0.2, 0.24, 0.026, iron);
  }
  root.userData.setControl = (v) => {
    clamp.position.y = v ? 2.54 : 1.75;
  };
}
function meshPad(w, type) {
  const { box, cyl, bar } = w;
  if (type === 'triangle') {
    const pts = [
      [-0.45, 0, -0.24],
      [0.45, 0, -0.24],
      [0, 0, 0.45],
    ];
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % 3];
      bar(a, b, 0.013, metal);
      const p = a.map((n, j) => n * 0.9 + b[j] * 0.1),
        q = a.map((n, j) => n * 0.1 + b[j] * 0.9);
      bar(p, q, 0.052, ivory);
    });
    return;
  }
  if (type === 'mat') {
    box(0, 0, 0, 1.1, 0.045, 0.95, '#bfc1a8');
    for (let i = -8; i <= 8; i++) box(i * 0.057, 0.024, 0, 0.008, 0.003, 0.89, '#a9ad9a');
    return;
  }
  for (let i = -8; i <= 8; i++) {
    bar([i * 0.06, 0.0064, -0.5], [i * 0.06, 0.0064, 0.5], 0.0064, metal);
    bar([-0.5, 0.0156, i * 0.06], [0.5, 0.0156, i * 0.06], 0.0064, metal);
  }
  cyl(0, 0.021, 0, 0.31, 0.017, ivory);
}

function racks(w, type) {
  const { box, bar, hoop, cyl, plate, sheet, tray } = w;
  if (type.startsWith('eight')) {
    const hole = Number(type.slice(5)) / 200,
      pitch = 2 * hole + 0.085;
    const width = 4 * pitch + 0.13,
      depth = 2 * pitch + 0.07,
      height = 1.05;
    const holes = Array.from({ length: 8 }, (_, i) => [
      ((i % 4) - 1.5) * pitch,
      (Math.floor(i / 4) - 0.5) * pitch,
      hole,
    ]);
    box(0, 0.039, 0, width, 0.078, depth, wood);
    for (const side of [-1, 1]) box(side * (width / 2 - 0.026), height / 2, 0, 0.052, height, depth, wood);
    plate(0, 0, width, depth, 0.066, height - 0.066, wood, holes);
    plate(0, 0, width - 0.05, depth, 0.046, height * 0.53, wood, holes);
    return;
  }
  if (type === 'dry') {
    tray(0, 0, 0, 1.37, 0.76, 0.08, ivory);
    box(0, 0.67, -0.3, 1.25, 1.3, 0.056, blue);
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 5; i++) {
        const x = (i - 2) * 0.235,
          y = 0.22 + row * 0.36;
        bar([x, y, -0.27], [x, y + 0.18, 0.1], 0.026, ivory);
      }
    return;
  }
  if (type === 'pipette') {
    const points = Array.from({ length: 48 }, (_, i) => [
      0.53 * Math.cos((i * Math.PI) / 24),
      0.53 * Math.sin((i * Math.PI) / 24),
    ]);
    const holes = Array.from({ length: 12 }, (_, i) => [
      0.396 * Math.cos((i * Math.PI) / 6),
      0.396 * Math.sin((i * Math.PI) / 6),
      0.056,
    ]);
    cyl(0, 0.06, 0, 0.54, 0.12, teal);
    bar([0, 0.1, 0], [0, 1.45, 0], 0.055, metal);
    for (const y of [0.5, 1.32]) sheet(points, 0.055, y, ivory, holes);
    return;
  }
  const funnel = type === 'funnel',
    n = funnel ? 2 : 6,
    H = funnel ? 1.28 : 0.78;
  box(0, 0.045, 0, 1.45, 0.09, 0.49, wood);
  for (const x of [-0.67, 0.67]) box(x, H / 2, 0, 0.07, H, 0.4, wood);
  const holes = Array.from({ length: n }, (_, i) => [
    (i - (n - 1) / 2) * (funnel ? 0.61 : 0.2),
    0,
    funnel ? 0.19 : 0.08,
  ]);
  plate(0, 0, 1.46, 0.49, 0.07, H - 0.055, wood, holes);
  if (!funnel) plate(0, 0, 1.44, 0.42, 0.048, 0.47, wood, holes);
}
function grips(w, type, root) {
  const { box, bar, hoop, ell, cyl, lathe, path, withGroup } = w;
  if (type === 'ring') {
    hoop(0.21, 0.05, 0, 0.27, 0.03, metal);
    bar([-0.71, 0.05, 0], [-0.05, 0.05, 0], 0.028, metal);
    return;
  }
  if (type === 'corkRing') {
    lathe(
      0,
      0,
      0,
      [
        [0.45, 0],
        [0.47, 0.14],
        [0.44, 0.17],
        [0.28, 0.17],
        [0.25, 0],
        [0.45, 0],
      ],
      cork,
    );
    return;
  }
  if (type === 'boss') {
    box(0, 0.105, 0, 0.43, 0.21, 0.24, iron);
    box(0, 0.215, 0, 0.15, 0.12, 0.33, iron);
    for (const s of [-1, 1]) {
      bar([s * 0.13, 0.14, 0], [s * 0.31, 0.14, 0], 0.024, metal);
      bar([s * 0.3, 0.14, -0.088], [s * 0.3, 0.14, 0.088], 0.032, metal);
    }
    return;
  }
  if (type === 'screw') {
    path(
      [
        [-0.23, 0.038, 0],
        [0.19, 0.038, 0],
        [0.22, 0.08, 0],
        [0.22, 0.3, 0],
        [-0.13, 0.3, 0],
      ],
      0.028,
      brass,
    );
    cyl(0, 0.32, 0, 0.019, 0.25, metal);
    bar([-0.1, 0.44, 0], [0.1, 0.44, 0], 0.022, metal);
    const jaw = box(0, 0.17, 0, 0.31, 0.036, 0.11, metal);
    root.userData.setControl = (v) => (jaw.position.y = v ? 0.24 : 0.12);
    return;
  }
  if (type === 'spring') {
    path(
      [
        [-0.24, 0.042, -0.09],
        [0.2, 0.042, -0.09],
        [0.24, 0.05, -0.01],
        [0.2, 0.06, 0.09],
        [-0.15, 0.06, 0.09],
        [-0.18, 0.12, 0.06],
        [-0.11, 0.2, 0],
      ],
      0.022,
      metal,
    );
    const arm = withGroup(0.2, 0.08, 0, () => bar([0, 0, 0], [-0.42, 0.04, 0], 0.023, metal));
    root.userData.setControl = (v) => (arm.rotation.z = v ? -0.25 : 0);
    return;
  }
  if (type === 'butterfly') {
    box(0, 0.047, 0, 0.22, 0.08, 0.22, iron);
    for (const s of [-1, 1]) bar([0, 0.07, 0], [s * 0.49, 0.07, 0], 0.035, metal);
  }
  if (type === 'prong') {
    bar([-0.87, 0.055, 0], [0.17, 0.055, 0], 0.04, metal);
    cyl(0.05, 0.07, 0, 0.09, 0.085, iron);
  }
  if (type === 'wood') hoop(-0.22, 0.085, 0, 0.065, 0.02, metal, 'z');
  const arms = [];
  const sides = type === 'butterfly' ? [-1, 1] : [1];
  for (const side of sides)
    for (const sign of [-1, 1]) {
      const pivot = withGroup(
        type === 'wood' ? -0.17 : type === 'tweezer' ? -0.6 : type === 'butterfly' ? 0.46 * side : 0,
        0.063,
        0,
        () => {
          const end = (x, z) => [side * x, 0, sign * z];
          if (type === 'wood') {
            bar(end(-0.5, 0.03), end(0.12, 0.036), 0.065, wood);
            box(0.24, 0, 0.053 * sign, 0.47, 0.12, 0.085, wood);
            box(0.49, 0, 0.038 * sign, 0.09, 0.11, 0.055, wood);
          }
          if (type === 'tweezer') {
            path([end(0, 0.003), end(0.29, 0.061), end(0.72, 0.071), end(0.98, 0.035)], 0.027, metal);
            bar(end(0.96, 0.036), end(1.14, 0.012), 0.025, metal, 0.008);
          }
          if (type === 'prong') {
            for (const y of sign < 0 ? [-0.063, 0.063] : [0]) {
              path(
                [
                  end(0, 0.008),
                  [side * 0.21, y, sign * 0.14],
                  [side * 0.42, y, sign * 0.17],
                  [side * 0.54, y, sign * 0.11],
                ],
                0.035,
                metal,
              );
              bar([side * 0.44, y, sign * 0.164], [side * 0.55, y, sign * 0.104], 0.043, cork);
            }
          }
          if (type === 'butterfly') {
            path([end(-0.05, 0.007), end(0.09, 0.115), end(0.24, 0.117), end(0.3, 0.062)], 0.034, teal);
          }
          if (type === 'tongs' || type === 'beaker') {
            path(
              [
                end(-0.74, 0.22),
                end(-0.33, 0.115),
                end(0, 0),
                end(0.25, 0.085),
                end(0.42, type === 'tongs' ? 0.12 : 0.24),
                end(0.61, type === 'tongs' ? 0.035 : 0.13),
              ],
              0.029,
              metal,
            );
            if (type === 'beaker') path([end(0.27, 0.095), end(0.43, 0.24), end(0.62, 0.14)], 0.052, teal);
            hoop(-0.77, 0, sign * 0.22, 0.123, 0.022, metal);
          }
        },
      );
      arms.push([pivot, sign * side]);
    }
  if (type === 'tongs' || type === 'beaker') cyl(0, 0.085, 0, 0.057, 0.064, metal);
  root.userData.setControl = (v) => {
    for (const [arm, dir] of arms) arm.rotation.y = (v ? -0.24 : 0) * dir;
  };
}
function fittings(w, type) {
  const { bar, ell, cyl, hoop, lathe, plate, sheet, path } = w;
  if (['straight', 'bend', 'double', 'tee', 'y', 'adapter', 'hose'].includes(type)) {
    const branches = {
      straight: [
        [
          [-0.8, 0.045, 0],
          [0.8, 0.045, 0],
        ],
      ],
      bend: [
        [
          [-0.57, 0.045, -0.24],
          [0.15, 0.045, -0.24],
          [0.26, 0.045, -0.15],
          [0.26, 0.045, 0.42],
        ],
      ],
      double: [
        [
          [-0.77, 0.045, -0.22],
          [-0.2, 0.045, -0.22],
          [-0.1, 0.045, -0.15],
          [0.1, 0.045, 0.18],
          [0.19, 0.045, 0.22],
          [0.78, 0.045, 0.22],
        ],
      ],
      tee: [
        [
          [-0.42, 0.05, 0],
          [0.42, 0.05, 0],
        ],
        [
          [0, 0.05, 0],
          [0, 0.05, 0.39],
        ],
      ],
      y: [
        [
          [0, 0.045, -0.46],
          [0, 0.045, -0.02],
          [0.08, 0.045, 0.06],
          [0.32, 0.045, 0.3],
        ],
        [
          [0, 0.045, -0.02],
          [-0.31, 0.045, 0.3],
        ],
      ],
      adapter: [
        [
          [-0.44, 0.075, -0.19],
          [-0.1, 0.075, -0.19],
          [0.02, 0.075, -0.15],
          [0.35, 0.075, 0.21],
        ],
      ],
      hose: [
        Array.from({ length: 49 }, (_, i) => {
          const a = (i / 48) * 2 * Math.PI * 1.55,
            r = 0.24 + i * 0.007;
          return [r * Math.cos(a), 0.063 + i * 0.0007, r * Math.sin(a)];
        }),
      ],
    };
    const R = type === 'hose' ? 0.057 : 0.036;
    for (const pts of branches[type]) {
      const vecs = pts.map((p) => new THREE.Vector3(...p));
      // Model open ends with thin lips aligned perpendicular to each tube axis.
      path(pts, R, type === 'hose' ? rubber : glass, type !== 'hose');
      for (const [i, j] of [
        [0, 1],
        [pts.length - 1, pts.length - 2],
      ]) {
        const lip = hoop(...pts[i], R * 0.88, R * 0.16, type === 'hose' ? rubber : '#99b8b2', 'z');
        lip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), vecs[i].clone().sub(vecs[j]).normalize());
      }
    }
    if (type === 'adapter') bar([-0.47, 0.075, -0.19], [-0.2, 0.075, -0.19], 0.082, ivory, 0.052);
    return;
  }
  if (['plug', 'oneHole', 'twoHole', 'cork', 'glassPlug'].includes(type)) {
    const c = type === 'cork' ? cork : type === 'glassPlug' ? '#a8c6c4' : rubber,
      R = 0.2;
    const points = Array.from({ length: 48 }, (_, i) => [
      R * Math.cos((i * Math.PI) / 24),
      R * Math.sin((i * Math.PI) / 24),
    ]);
    const holes =
      type === 'oneHole'
        ? [[0, 0, 0.05]]
        : type === 'twoHole'
          ? [
              [-0.075, 0, 0.044],
              [0.075, 0, 0.044],
            ]
          : [];
    const body = sheet(points, 0.24, 0, c, holes);
    const pos = body.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const scale = 0.77 + (0.23 * pos.getY(i)) / 0.24;
      pos.setXYZ(i, pos.getX(i) * scale, pos.getY(i), pos.getZ(i) * scale);
    }
    body.geometry.computeVertexNormals();
    if (type === 'glassPlug') {
      cyl(0, 0.28, 0, 0.075, 0.1, glass);
      ell(0, 0.35, 0, 0.16, 0.064, 0.1, glass, true);
    }
    return;
  }
  if (type === 'connector') {
    bar([-0.25, 0.06, 0], [0.25, 0.06, 0], 0.035, ivory);
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++)
        bar([s * (0.06 + 0.05 * i), 0.06, 0], [s * (0.1 + 0.05 * i), 0.06, 0], 0.055, ivory, 0.037);
    return;
  }
  if (type === 'borer') {
    for (let i = 0; i < 5; i++) {
      const r = 0.038 + i * 0.012,
        x = (i - 2) * 0.16;
      lathe(
        x,
        0,
        0,
        [
          [r, 0],
          [r, 0.47 + i * 0.046],
          [r - 0.012, 0.47 + i * 0.046],
          [r - 0.012, 0],
        ],
        metal,
      );
      bar([x - 0.095, 0.51 + i * 0.046, 0], [x + 0.095, 0.51 + i * 0.046, 0], 0.028, brass);
    }
    return;
  }
  if (type === 'bulb') {
    ell(-0.1, 0.23, 0, 0.31, 0.235, 0.235, red);
    bar([0.065, 0.25, 0], [0.46, 0.28, 0], 0.13, red, 0.026);
    return;
  }
  if (type === 'filler') {
    ell(0, 0.44, 0, 0.23, 0.26, 0.23, red);
    bar([0, 0.05, 0], [0, 0.77, 0], 0.066, red);
    bar([0, 0.22, 0], [0.22, 0.25, 0], 0.054, red);
    for (const [x, y] of [
      [0, 0.75],
      [0, 0.14],
      [0.22, 0.24],
    ])
      ell(x, y, 0, 0.083, 0.076, 0.079, red);
    return;
  }
}

function preparation(w, v) {
  const { box, bar, hoop, cyl, lathe, ell, path, tray, plate, sheet } = w;
  switch (v) {
    case 'spoon':
    case 'combust': {
      const burn = v === 'combust';
      bar([-0.72, 0.11, 0], [0.32, 0.11, 0], 0.027, metal);
      if (burn)
        lathe(
          0.43,
          0.025,
          0,
          [
            [0, 0],
            [0.09, 0],
            [0.13, 0.03],
            [0.15, 0.14],
            [0.13, 0.14],
            [0.1, 0.045],
            [0, 0.033],
          ],
          iron,
        );
      else {
        const bowl = lathe(
          0.43,
          0.02,
          0,
          [
            [0, 0],
            [0.08, 0.012],
            [0.11, 0.045],
            [0.115, 0.062],
            [0.1, 0.061],
            [0.05, 0.022],
            [0, 0.018],
          ],
          metal,
        );
        bowl.scale.x = 1.65;
        box(-0.63, 0.11, 0, 0.32, 0.022, 0.084, metal);
      }
      break;
    }
    case 'knife':
      sheet(
        [
          [-0.03, -0.055],
          [0.57, -0.055],
          [0.67, -0.015],
          [0.46, 0.076],
          [-0.03, 0.072],
        ],
        0.021,
        0.045,
        metal,
      );
      box(-0.31, 0.064, 0, 0.56, 0.095, 0.16, wood);
      for (const x of [-0.49, -0.15]) cyl(x, 0.115, 0, 0.027, 0.01, metal);
      break;
    case 'scissors':
      for (const s of [-1, 1]) {
        hoop(-0.43, 0.045, s * 0.141, 0.132, 0.022, metal);
        bar([-0.39, 0.04, s * 0.14], [0, 0.055, 0], 0.032, metal);
        sheet(
          [
            [0, 0],
            [0.63, s * 0.15],
            [0.51, s * 0.156],
            [-0.02, s * 0.064],
          ],
          0.023,
          0.055,
          metal,
        );
      }
      cyl(0, 0.083, 0, 0.045, 0.018, brass);
      break;
    case 'file': {
      bar([-0.74, 0.092, 0], [-0.25, 0.092, 0], 0.08, wood, 0.055);
      bar([-0.29, 0.091, 0], [0.75, 0.091, 0], 0.055, iron, 0.026);
      for (let i = 0; i < 15; i++)
        bar([-0.2 + i * 0.059, 0.135, 0], [-0.18 + i * 0.059, 0.117, 0.032], 0.005, metal);
      break;
    }
    case 'cutter':
      path(
        [
          [-0.25, 0.1, -0.21],
          [0.12, 0.1, -0.21],
          [0.27, 0.1, -0.14],
          [0.27, 0.1, 0.15],
          [0.14, 0.1, 0.2],
          [-0.22, 0.1, 0.2],
        ],
        0.052,
        iron,
      );
      for (const z of [-0.16, 0.16]) cyl(-0.1, 0.1, z, 0.069, 0.11, metal);
      bar([0.16, 0.1, 0], [0.32, 0.1, 0], 0.033, metal);
      break;
    case 'mortar':
      lathe(
        -0.055,
        0,
        0,
        [
          [0, 0],
          [0.24, 0],
          [0.28, 0.055],
          [0.33, 0.09],
          [0.42, 0.21],
          [0.465, 0.38],
          [0.46, 0.43],
          [0.417, 0.433],
          [0.405, 0.36],
          [0.32, 0.2],
          [0.2, 0.14],
          [0, 0.12],
        ],
        ivory,
      );
      ell(0.18, 0.23, 0, 0.092, 0.1, 0.096, ivory);
      bar([0.18, 0.24, 0], [0.58, 0.54, 0.11], 0.083, ivory, 0.059);
      break;
    case 'filter':
      for (let i = 0; i < 4; i++) cyl(i * 0.004, 0.003 + i * 0.006, 0, 0.38, 0.005, i % 2 ? ivory : '#f1f0df');
      break;
    case 'weighpaper':
      box(0, 0.01, 0, 0.63, 0.011, 0.51, '#e1d7b3');
      bar([-0.31, 0.017, -0.25], [0.31, 0.017, 0.25], 0.004, '#cabb98');
      break;
    case 'boat': {
      const lower = sheet(
        [
          [-0.31, -0.15],
          [0.24, -0.15],
          [0.38, 0],
          [0.24, 0.15],
          [-0.31, 0.15],
        ],
        0.115,
        0.005,
        ivory,
      );
      const pos = lower.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let k = 0.75 + (0.25 * pos.getY(i)) / 0.12;
        pos.setXYZ(i, pos.getX(i) * k, pos.getY(i), pos.getZ(i) * k);
      }
      lower.geometry.computeVertexNormals();
      sheet(
        [
          [-0.29, -0.13],
          [0.23, -0.13],
          [0.35, 0],
          [0.23, 0.13],
          [-0.29, 0.13],
        ],
        0.003,
        0.121,
        '#d3d4c8',
      );
      break;
    }
    case 'sandpaper':
      box(0, 0.014, 0, 1.03, 0.025, 0.55, '#986a4a');
      for (let i = 0; i < 49; i++) {
        let x = ((i * 31) % 51) / 51 - 0.5,
          z = (((i * 17) % 47) / 47 - 0.5) * 0.5;
        ell(x, 0.028, z, 0.008, 0.004, 0.007, '#baa083');
      }
      break;
    case 'bag':
      ell(0, 0.11, 0, 0.6, 0.11, 0.4, '#aeb8b4');
      for (const z of [-0.39, 0.39]) box(0, 0.06, z, 1.14, 0.011, 0.023, metal);
      bar([0.47, 0.08, 0], [0.73, 0.08, 0], 0.051, ivory);
      cyl(0.64, 0.123, 0, 0.048, 0.068, teal);
      break;
    case 'disk': {
      const circle = Array.from({ length: 48 }, (_, i) => [
        0.31 * Math.cos((i * Math.PI) / 24),
        0.31 * Math.sin((i * Math.PI) / 24),
      ]);
      const holes = [[0, 0, 0.043]];
      for (let i = 0; i < 8; i++)
        holes.push([0.19 * Math.cos((i * Math.PI) / 4), 0.19 * Math.sin((i * Math.PI) / 4), 0.041]);
      sheet(circle, 0.046, 0, ivory, holes);
      break;
    }
    case 'cotton':
      for (let i = 0; i < 14; i++) {
        const a = i * 2.39,
          r = 0.21 * Math.sqrt(i / 15);
        ell(
          r * Math.cos(a),
          0.1 + 0.022 * Math.sin(3 * a),
          r * Math.sin(a),
          0.15,
          0.107,
          0.13,
          i % 2 ? '#e8e7d9' : '#d5d4c9',
        );
      }
      break;
    case 'litmus':
    case 'ph':
    case 'paperStrip': {
      const c = v === 'ph' ? '#acbc83' : v === 'litmus' ? '#bead9f' : '#c2b680';
      box(-0.14, 0.019, 0, 0.57, 0.038, 0.42, c);
      if (v === 'ph') {
        ['#b16057', '#ca8b56', '#c6b850', '#8ba857', '#528c73', '#577da1', '#625a8f'].forEach((col, i) =>
          box(-0.378 + i * 0.078, 0.04, -0.07, 0.065, 0.006, 0.15, col),
        );
      }
      for (let i = 0; i < 3; i++)
        box(
          0.18,
          0.007 + i * 0.008,
          -0.13 + i * 0.1,
          0.55,
          0.009,
          0.057,
          v === 'litmus' ? (i === 1 ? '#7b82b4' : '#b56e7d') : '#dec78d',
        );
      break;
    }
    case 'wick':
      for (let i = 0; i < 4; i++) {
        const pts = Array.from({ length: 18 }, (_, j) => [
          -0.36 + j * 0.043,
          0.028 + 0.012 * Math.cos(j + i * 1.57),
          0.012 * Math.sin(j + i * 1.57),
        ]);
        path(pts, 0.014, ivory);
      }
      break;
    case 'matches':
      box(-0.13, 0.068, 0, 0.44, 0.13, 0.3, '#caae7f');
      box(-0.13, 0.135, 0, 0.37, 0.007, 0.245, '#ac573c');
      box(-0.13, 0.071, 0.151, 0.42, 0.06, 0.005, '#774f39');
      for (let i = 0; i < 3; i++) {
        bar([0.12, 0.027, -0.12 + i * 0.09], [0.43, 0.027, -0.07 + i * 0.09], 0.014, wood);
        ell(0.43, 0.026, -0.07 + i * 0.09, 0.028, 0.024, 0.024, red);
      }
      break;
    case 'splint':
      for (let i = 0; i < 6; i++)
        box((i % 2) * 0.04, 0.02, -0.16 + i * 0.063, 0.95, 0.042, 0.041, i % 2 ? '#d6b788' : wood);
      break;
    case 'candle':
      cyl(0, 0.29, 0, 0.146, 0.55, ivory);
      ell(0, 0.56, 0, 0.146, 0.015, 0.145, '#d3ceb6');
      bar([0, 0.56, 0], [0.018, 0.64, 0], 0.014, rubber);
      break;
    case 'magnet':
      box(-0.24, 0.06, 0, 0.48, 0.12, 0.19, red);
      box(0.24, 0.06, 0, 0.48, 0.12, 0.19, blue);
      break;
    default:
      throw new Error('Unknown preparation design ' + v);
  }
}
function cleaning(w, v) {
  const { box, cyl, hoop, path, bar, tray, lathe, ell } = w;
  if (['tube', 'flask', 'burette'].includes(v)) {
    const thin = v === 'burette',
      round = v === 'flask',
      length = thin ? 2.4 : 1.64;
    const left = -length / 2;
    bar([left, 0.1, 0], [length / 2, 0.1, 0], thin ? 0.01 : 0.015, metal);
    hoop(left, 0.1, 0, 0.034, 0.009, metal);
    const G = new THREE.BufferGeometry(),
      p = [];
    for (let j = 0; j < 22; j++)
      for (let k = 0; k < 14; k++) {
        const x = length * (0.015 + (j / 21) * 0.46),
          a = (k * Math.PI) / 7 + j * 0.52,
          r = (thin ? 0.04 : round ? 0.19 : 0.103) * (0.42 + 0.58 * Math.sin((j / 21) * Math.PI) ** 0.55);
        p.push(x, 0.1, 0, x + 0.012, 0.1 + r * Math.sin(a), r * Math.cos(a));
      }
    G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    const lines = new THREE.LineSegments(
      G,
      new THREE.LineBasicMaterial({ color: thin ? '#a6a78e' : '#b2a36b' }),
    );
    const attachment = box(0, 0, 0, 0.001, 0.001, 0.001, metal);
    attachment.add(lines);
    return;
  }
  if (v === 'tray' || v === 'basin') {
    tray(0, 0, 0, 1.32, 0.85, v === 'basin' ? 0.42 : 0.14, v === 'basin' ? blue : ivory);
    return;
  }
  if (v === 'stockRack') {
    for (let i = 0; i < 3; i++) {
      box(0, 0.08 + i * 0.14, -i * 0.22, 1.47, 0.1, 0.28, teal);
      box(0, 0.17 + i * 0.14, -i * 0.22 + 0.12, 1.47, 0.1, 0.025, metal);
    }
    for (const s of [-1, 1]) box(s * 0.7, 0.23, -0.2, 0.04, 0.44, 0.66, metal);
    return;
  }
  if (v === 'bucket') {
    lathe(
      0,
      0,
      0,
      [
        [0, 0],
        [0.35, 0],
        [0.47, 0.7],
        [0.47, 0.75],
        [0.44, 0.75],
        [0.32, 0.05],
        [0, 0.05],
      ],
      blue,
    );
    path(
      [
        [-0.44, 0.6, 0],
        [-0.4, 0.94, 0],
        [0, 1.1, 0],
        [0.4, 0.94, 0],
        [0.44, 0.6, 0],
      ],
      0.021,
      metal,
    );
    return;
  }
  if (v === 'waste') {
    box(0, 0.43, 0, 0.9, 0.86, 0.61, '#dbcda4');
    cyl(0.23, 0.905, 0, 0.14, 0.12, rubber);
    path(
      [
        [-0.37, 0.8, 0],
        [-0.34, 1.02, 0],
        [-0.13, 1.04, 0],
        [-0.07, 0.84, 0],
      ],
      0.06,
      '#c9bd9b',
    );
    box(0, 0.46, 0.313, 0.55, 0.31, 0.012, ivory);
    box(0, 0.53, 0.323, 0.48, 0.06, 0.006, '#c19846');
    return;
  }
  if (v === 'sponge') {
    box(0, 0.075, 0, 0.76, 0.15, 0.42, '#d9be5f');
    box(0, 0.17, 0, 0.76, 0.04, 0.42, '#527865');
    for (let i = 0; i < 15; i++)
      ell(-0.34 + (i % 5) * 0.15, 0.05 + 0.041 * Math.floor(i / 5), 0.212, 0.019, 0.013, 0.005, '#b49e4b');
    return;
  }
  if (v === 'sampleBag') {
    const m = box(0, 0.012, 0, 0.77, 0.017, 0.65, glass);
    m.material.transparent = true;
    m.material.opacity = 0.5;
    for (const z of [-0.3, -0.275]) box(0, 0.023, z, 0.74, 0.006, 0.013, red);
    return;
  }
  if (v === 'labels') {
    box(0, 0.018, 0, 0.86, 0.03, 0.51, '#b7c0b0');
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++) box(-0.265 + i * 0.265, 0.036, -0.12 + j * 0.24, 0.25, 0.005, 0.2, ivory);
    return;
  }
  if (v === 'cloth' || v === 'towels') {
    const n = v === 'cloth' ? 3 : 7;
    for (let i = 0; i < n; i++)
      box(
        i * 0.006,
        0.009 + i * 0.012,
        0,
        0.9,
        0.014,
        0.55,
        v === 'cloth' ? (i % 2 ? '#91aa9b' : '#a1b8a7') : ivory,
      );
    if (v === 'cloth') for (let i = 0; i < 3; i++) box(-0.3 + i * 0.025, 0.044, 0, 0.01, 0.004, 0.55, teal);
    return;
  }
  throw new Error('Unknown cleaning design ' + v);
}
function electrodes(w, v, root) {
  const { box, bar, hoop, path, plate, ell } = w;
  if (['copper', 'zinc', 'iron'].includes(v)) {
    plate(0, 0, 1.03, 0.24, 0.038, 0, v === 'copper' ? copper : v === 'iron' ? '#657376' : '#a8b1b5', [
      [-0.42, 0, 0.029],
    ]);
    return;
  }
  if (v === 'graphite') {
    bar([-0.59, 0.045, 0], [0.59, 0.045, 0], 0.045, '#40474a');
    return;
  }
  if (v === 'platinum' || v === 'nichrome') {
    const platinum = v === 'platinum';
    bar([-0.62, 0.04, 0], [-0.04, 0.04, 0], platinum ? 0.045 : 0.027, metal);
    const wire = w.withGroup(0, 0, 0, () => {
      bar([-0.055, 0.04, 0], [0.46, 0.04, 0], 0.009, platinum ? metal : iron);
      hoop(0.5, 0.042, 0, 0.044, 0.009, metal);
    });
    if (platinum) {
      bar([-0.17, 0.04, 0], [-0.043, 0.04, 0], 0.048, brass, 0.024);
      for (const x of [-0.148, -0.122, -0.096]) hoop(x, 0.04, 0, 0.039, 0.006, brass, 'x');
      root.userData.setControl = (on) => {
        wire.position.x = on ? 0.1 : 0;
        wire.position.z = on ? 0.08 : 0;
      };
    }
    return;
  }
  if (v === 'coil' || v === 'ribbon') {
    const pts = Array.from({ length: 100 }, (_, i) => {
      const a = i * 0.2,
        r = 0.13 + 0.00185 * i;
      return [r * Math.cos(a), 0.046 + 0.00025 * i, r * Math.sin(a)];
    });
    if (v === 'coil') path(pts, 0.015, copper);
    else
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1],
          b = pts[i];
        const strip = box(
          (a[0] + b[0]) / 2,
          0.06,
          (a[2] + b[2]) / 2,
          Math.hypot(b[0] - a[0], b[2] - a[2]) + 0.002,
          0.089,
          0.008,
          metal,
        );
        strip.rotation.y = -Math.atan2(b[2] - a[2], b[0] - a[0]);
      }
    return;
  }
  if (v === 'wool') {
    for (let j = 0; j < 16; j++) {
      const a = j * 2.4,
        pts = Array.from({ length: 25 }, (_, i) => {
          const t = i * 0.31,
            r = 0.1 + 0.085 * Math.sin(i * 0.9 + j);
          return [
            0.2 * Math.cos(a) + r * Math.cos(t),
            0.11 + 0.064 * Math.cos(2 * t + j),
            0.16 * Math.sin(a) + r * Math.sin(t),
          ];
        });
      path(pts, 0.006, metal);
    }
    return;
  }
  if (v === 'bridge') {
    const points = [
      [-0.25, 0.05, 0],
      [-0.25, 0.36, 0],
      [-0.17, 0.53, 0],
      [0.17, 0.53, 0],
      [0.25, 0.36, 0],
      [0.25, 0.05, 0],
    ];
    path(points, 0.052, glass, true);
    path(points, 0.034, '#a8c5b9');
    for (const x of [-0.25, 0.25]) hoop(x, 0.048, 0, 0.045, 0.009, glass);
    return;
  }
  throw new Error('Unknown electrode design ' + v);
}

function safety(w, v, root) {
  const { box, bar, ell, cyl, hoop, path, lathe, withGroup, plate, sheet, tray } = w;
  const green = '#44856f',
    yellow = '#e2b753',
    fabric = '#f3f0e5',
    navy = '#456274';
  function pane(x, y, z, width, height, depth) {
    const wind = box(x, y, z, width, height, depth, glass, true);

    wind.material.opacity = 0.28;
    wind.material.depthWrite = false;
    wind.castShadow = false;
    return wind;
  }
  function lens(x, y, z, rx, ry) {
    ell(x, y, z, rx, ry, 0.103, glass, true);
    const frame = hoop(x, y, z, 1, 0.068, teal, 'z');
    frame.scale.set(rx, ry, 0.79);
  }
  if (v === 'goggles') {
    for (const s of [-1, 1]) {
      lens(s * 0.253, 0.2, 0.16, 0.25, 0.185);
      path(
        [
          [s * 0.465, 0.235, 0.15],
          [s * 0.51, 0.22, 0.07],
          [s * 0.5, 0.19, -0.16],
        ],
        0.047,
        teal,
      );
    }
    path(
      [
        [-0.5, 0.19, -0.15],
        [-0.43, 0.14, -0.34],
        [0, 0.12, -0.44],
        [0.43, 0.14, -0.34],
        [0.5, 0.19, -0.15],
      ],
      0.035,
      rubber,
    );
    path(
      [
        [-0.09, 0.24, 0.19],
        [0, 0.283, 0.21],
        [0.09, 0.24, 0.19],
      ],
      0.031,
      teal,
    );
    return;
  }
  if (v === 'shield') {
    const strap = hoop(0, 1.03, 0, 0.35, 0.042, navy);
    strap.scale.y = 1.16;
    const visor = withGroup(0, 1.02, 0, () => {
      lathe(
        0,
        0,
        0,
        [
          [0.32, -0.91],
          [0.43, -0.83],
          [0.49, -0.55],
          [0.48, 0.01],
          [0.46, 0.05],
        ],
        glass,
        true,
        -1.51,
        3.02,
      );

      path(
        Array.from({ length: 13 }, (_, i) => {
          const a = (i / 12 - 0.5) * 3;
          return [0.47 * Math.sin(a), 0.037, 0.47 * Math.cos(a)];
        }),
        0.051,
        navy,
      );
    });
    for (const s of [-1, 1]) ell(s * 0.445, 1.05, 0.022, 0.058, 0.058, 0.065, metal);
    root.userData.setControl = (on) => (visor.rotation.x = on ? -1.36 : 0);
    return;
  }
  if (v === 'mitt' || v === 'gloves') {
    const mitt = v === 'mitt',
      c = mitt ? '#ccb588' : '#72a6b0';
    for (const s of [-1, 1]) {
      const x = 0.32 * s;
      box(x, 0.04, -0.36, 0.31, 0.067, 0.32, c);
      ell(x, 0.057, -0.084, 0.209, 0.067, 0.283, c);
      if (mitt) {
        ell(x + s * 0.022, 0.058, 0.18, 0.19, 0.071, 0.28, c);
      } else {
        [0.22, 0.29, 0.27, 0.2].forEach((len, i) => {
          const q = x + s * (i - 1.5) * 0.097;
          const end = [q + s * (i - 1.5) * 0.027, 0.049, 0.12 + len];
          bar([q, 0.05, 0.085], end, 0.045, c, 0.036);
          ell(...end, 0.035, 0.04, 0.043, c);
        });
      }
      const thumb = [x - s * 0.27, 0.05, 0.12];
      bar([x - s * 0.1, 0.05, -0.12], thumb, mitt ? 0.085 : 0.066, c, mitt ? 0.07 : 0.043);
      ell(...thumb, mitt ? 0.069 : 0.045, 0.048, 0.062, c);
      for (let k = 0; k < 4; k++)
        box(x, 0.078, -0.49 + k * 0.039, 0.295, 0.008, 0.008, mitt ? '#ae9872' : '#6596a1');
    }
    return;
  }
  if (v === 'coat' || v === 'apron') {
    const coat = v === 'coat',
      c = coat ? fabric : '#597875';
    const points = coat
      ? [
          [-0.42, -0.67],
          [0.42, -0.67],
          [0.44, 0.26],
          [0.32, 0.47],
          [0.13, 0.57],
          [-0.13, 0.57],
          [-0.32, 0.47],
          [-0.44, 0.26],
        ]
      : [
          [-0.45, -0.6],
          [0.45, -0.6],
          [0.43, 0.09],
          [0.25, 0.32],
          [0.2, 0.53],
          [-0.2, 0.53],
          [-0.25, 0.32],
          [-0.43, 0.09],
        ];
    sheet(points, 0.05, 0.03, c);
    if (coat) {
      for (const s of [-1, 1]) {
        sheet(
          [
            [s * 0.3, 0.45],
            [s * 0.47, 0.35],
            [s * 0.61, -0.22],
            [s * 0.46, -0.34],
            [s * 0.33, 0.008],
          ],
          0.047,
          0.032,
          c,
        );
        sheet(
          [
            [0, 0.22],
            [s * 0.17, 0.54],
            [s * 0.29, 0.43],
            [s * 0.17, 0.36],
            [s * 0.23, 0.3],
          ],
          0.025,
          0.088,
          '#d2d6ce',
        );
        box(s * 0.26, 0.091, -0.28, 0.17, 0.019, 0.14, '#dce0d7');
      }
      for (let i = 0; i < 4; i++) cyl(0.038, 0.097, 0.11 - i * 0.16, 0.018, 0.014, ivory);
    } else {
      path(
        [
          [-0.15, 0.063, 0.51],
          [-0.16, 0.06, 0.74],
          [0, 0.06, 0.83],
          [0.16, 0.06, 0.74],
          [0.15, 0.063, 0.51],
        ],
        0.018,
        c,
      );
      for (const s of [-1, 1])
        path(
          [
            [s * 0.42, 0.06, 0.08],
            [s * 0.52, 0.05, 0.04],
            [s * 0.66, 0.046, 0.13],
            [s * 0.76, 0.045, 0.09],
          ],
          0.02,
          c,
        );
    }
    return;
  }
  if (v === 'mask') {
    ell(0, 0.067, 0, 0.4, 0.077, 0.21, '#9fc5cb');
    for (const s of [-1, 1])
      path(
        [
          [s * 0.29, 0.056, -0.12],
          [s * 0.48, 0.041, -0.16],
          [s * 0.59, 0.039, -0.01],
          [s * 0.49, 0.039, 0.16],
          [s * 0.29, 0.056, 0.12],
        ],
        0.012,
        fabric,
      );
    for (let i = -1; i <= 1; i++)
      path(
        [
          [-0.31, 0.094, i * 0.067],
          [-0.19, 0.124, i * 0.069],
          [0, 0.138, i * 0.067],
          [0.19, 0.124, i * 0.069],
          [0.31, 0.094, i * 0.067],
        ],
        0.011,
        '#80a8b0',
      );
    return;
  }
  if (v === 'firstAid' || v === 'sand') {
    const kit = v === 'firstAid',
      W = kit ? 1.2 : 1.43,
      D = kit ? 0.62 : 0.77,
      H = kit ? 0.43 : 0.62,
      c = kit ? ivory : red;
    tray(0, 0, 0, W, D, H, c);
    if (kit) {
      box(0, H * 0.5, 0, 0.033, H * 0.91, D - 0.055, metal);
      box(-W * 0.25, H * 0.5, 0, W * 0.46, H * 0.91, 0.036, metal);
      box(0, H * 0.53, D / 2 + 0.002, 0.22, 0.056, 0.019, green);
      box(0, H * 0.53, D / 2 + 0.005, 0.058, 0.22, 0.019, green);
    } else box(0, H * 0.65, 0, W - 0.09, 0.1, D - 0.09, '#c4ad79');
    const lid = withGroup(0, H, -D / 2, () => {
      box(0, 0.022, D / 2, W + 0.035, 0.056, D + 0.028, c);
      path(
        [
          [-0.15, 0.046, D * 0.48],
          [-0.14, 0.136, D * 0.48],
          [0.14, 0.136, D * 0.48],
          [0.15, 0.046, D * 0.48],
        ],
        0.023,
        kit ? green : iron,
      );
      if (kit) for (const s of [-1, 1]) box(s * W * 0.32, -0.005, D, 0.09, 0.1, 0.023, green);
    });
    root.userData.setControl = (on) => (lid.rotation.x = on ? -1.7 : 0);
    return;
  }
  if (v === 'extinguisher') {
    lathe(
      0,
      0,
      0,
      [
        [0, 0.01],
        [0.2, 0.01],
        [0.246, 0.07],
        [0.255, 0.19],
        [0.255, 0.9],
        [0.23, 1.01],
        [0.15, 1.09],
        [0.067, 1.11],
      ],
      red,
    );
    cyl(0, 1.15, 0, 0.067, 0.12, brass);
    for (const [y, dy] of [
      [1.18, 0],
      [1.22, 0.11],
    ])
      bar([-0.035, y, 0], [0.29, y + dy, 0], 0.033, iron, 0.019);
    const gauge = cyl(-0.1, 1.19, 0.079, 0.077, 0.037, ivory);
    gauge.rotation.x = Math.PI / 2;
    bar([-0.1, 1.19, 0.101], [-0.073, 1.22, 0.101], 0.006, iron);
    path(
      [
        [-0.02, 1.16, 0],
        [-0.27, 1.16, 0],
        [-0.34, 0.95, 0.005],
        [-0.31, 0.61, 0.006],
      ],
      0.029,
      rubber,
    );
    bar([-0.31, 0.69, 0], [-0.33, 0.38, 0], 0.044, iron, 0.071);
    box(0, 0.62, 0.246, 0.185, 0.31, 0.017, ivory);
    return;
  }
  if (v === 'blanket') {
    box(0, 0.38, 0, 0.69, 0.76, 0.21, red);
    box(0, 0.45, 0.109, 0.45, 0.21, 0.008, ivory);
    for (const s of [-1, 1]) {
      box(s * 0.16, 0.055, 0.12, 0.057, 0.2, 0.035, iron);
      cyl(s * 0.23, 0.77, 0, 0.035, 0.029, metal);
    }
    return;
  }
  if (v === 'eyewash' || v === 'shower') {
    const shower = v === 'shower',
      stem = shower ? 1.03 : 0.82;
    cyl(0, 0.038, -0.13, 0.26, 0.076, metal);
    bar([0, 0.05, -0.13], [0, shower ? 2.39 : 0.79, -0.13], 0.052, shower ? green : metal);
    bar([0, stem - 0.22, -0.13], [0, stem - 0.22, 0.12], 0.041, metal);
    lathe(
      0,
      stem - 0.24,
      0.12,
      [
        [0.042, 0],
        [0.14, 0.04],
        [0.26, 0.12],
        [0.32, 0.22],
        [0.3, 0.22],
        [0.24, 0.14],
        [0.1, 0.055],
      ],
      metal,
    );
    for (const s of [-1, 1]) {
      path(
        [
          [0, stem - 0.14, 0.12],
          [s * 0.17, stem - 0.05, 0.12],
          [s * 0.182, stem + 0.04, 0.12],
        ],
        0.022,
        metal,
      );
      ell(s * 0.178, stem + 0.045, 0.12, 0.048, 0.034, 0.048, green);
    }
    if (shower) {
      path(
        [
          [0, 2.24, -0.13],
          [0, 2.44, -0.13],
          [0, 2.5, 0.044],
          [0, 2.5, 0.28],
          [0, 2.44, 0.34],
        ],
        0.052,
        green,
      );
      lathe(
        0,
        2.25,
        0.34,
        [
          [0.21, 0],
          [0.21, 0.042],
          [0.08, 0.15],
          [0.04, 0.19],
        ],
        green,
      );
      bar([0.085, 2.39, -0.12], [0.32, 2.36, -0.12], 0.018, metal);
      bar([0.31, 2.36, -0.12], [0.31, 1.32, -0.12], 0.012, metal);
      hoop(0.31, 1.24, -0.12, 0.066, 0.014, metal, 'z');
    }
    return;
  }
  if (v === 'eyeBottle') {
    lathe(
      0,
      0,
      0,
      [
        [0, 0],
        [0.19, 0],
        [0.2, 0.05],
        [0.2, 0.6],
        [0.17, 0.68],
        [0.089, 0.72],
        [0.089, 0.78],
      ],
      ivory,
    );
    cyl(0, 0.78, 0, 0.107, 0.1, green);
    lathe(
      0,
      0.82,
      0,
      [
        [0.045, 0],
        [0.054, 0.05],
        [0.15, 0.14],
        [0.16, 0.17],
        [0.138, 0.169],
        [0.045, 0.07],
      ],
      green,
    );
    box(0, 0.38, 0.2, 0.135, 0.044, 0.016, green);
    box(0, 0.38, 0.201, 0.043, 0.135, 0.016, green);
    return;
  }
  if (v === 'hood' || v === 'cabinet') {
    const hood = v === 'hood',
      W = 1.4,
      H = hood ? 1.62 : 1.78,
      D = hood ? 0.7 : 0.58,
      c = hood ? ivory : '#b7c5c0';
    box(0, 0.065, 0, W, 0.13, D, c);
    box(0, H / 2, -D / 2 + 0.022, W, H, 0.045, c);
    for (const s of [-1, 1]) box(s * (W / 2 - 0.022), H / 2, 0, 0.044, H, D, c);
    box(0, H - 0.033, 0, W, 0.066, D, c);
    if (hood) {
      box(0, 0.34, 0, W, 0.068, D, iron);
      box(0, 0.21, D / 2, W, 0.23, 0.039, c);
      box(0, H - 0.15, D / 2, W, 0.29, 0.046, c);
      for (let i = 0; i < 5; i++) box(0, 0.51 + i * 0.15, -D / 2 + 0.049, W * 0.75, 0.02, 0.03, rubber);
      const sash = withGroup(0, 0.42, D / 2, () => {
        pane(0, 0.42, 0, W - 0.1, 0.8, 0.024);
        for (const s of [-1, 1]) box(s * (W / 2 - 0.055), 0.41, 0, 0.023, 0.81, 0.034, metal);
        box(0, 0.015, 0, W - 0.09, 0.042, 0.056, iron);
      });
      cyl(0, H + 0.064, 0, 0.16, 0.15, metal);
      root.userData.setControl = (on) => (sash.position.y = on ? 0.84 : 0.42);
    } else {
      [0.44, 0.86, 1.28].forEach((y) => box(0, y, 0, W - 0.055, 0.045, D - 0.04, c));
      const doors = [];
      for (const s of [-1, 1]) {
        const door = withGroup(s * (W / 2 - 0.036), 0, D / 2 + 0.019, () => {
          const x = -s * W * 0.237;
          pane(x, H * 0.6, 0, W * 0.42, H * 0.69, 0.026);
          for (const xx of [-W * 0.207, W * 0.207]) box(x + xx, H / 2, 0, 0.042, H - 0.095, 0.04, c);
          box(x, H * 0.134, 0, W * 0.443, H * 0.205, 0.045, c);
          box(x, H - 0.065, 0, W * 0.44, 0.056, 0.042, c);
          box(-s * W * 0.397, H * 0.47, 0.039, 0.028, 0.14, 0.034, iron);
        });
        doors.push([door, s]);
      }
      root.userData.setControl = (on) => doors.forEach(([door, s]) => (door.rotation.y = on ? s * 1.32 : 0));
    }
    return;
  }
  if (v === 'arm') {
    cyl(0, 0.042, 0, 0.21, 0.084, metal);
    const pts = [
      [0, 0.07, 0],
      [0, 1.12, 0],
      [0.49, 1.56, 0],
      [0.8, 1.24, 0],
    ];
    for (let n = 1; n < pts.length; n++) bar(pts[n - 1], pts[n], 0.07, ivory);
    for (const p of pts.slice(1)) ell(...p, 0.101, 0.101, 0.101, teal);
    lathe(
      0.8,
      1.0,
      0,
      [
        [0.22, 0],
        [0.22, 0.029],
        [0.075, 0.2],
        [0.065, 0.24],
      ],
      blue,
    );
    return;
  }
  if (v === 'sharps') {
    box(0, 0.35, 0, 0.83, 0.69, 0.53, yellow);
    plate(0, 0, 0.86, 0.55, 0.058, 0.69, red, [[0.11, 0, 0.107]]);
    box(-0.12, 0.756, 0, 0.36, 0.035, 0.29, red);
    box(0, 0.4, 0.266, 0.41, 0.22, 0.018, ivory);
    return;
  }
  if (v === 'screen') {
    pane(0, 0.63, 0, 1.29, 1.19, 0.028);
    for (const s of [-1, 1]) {
      box(s * 0.655, 0.64, 0, 0.032, 1.25, 0.042, metal);
      box(s * 0.51, 0.025, 0, 0.1, 0.05, 0.42, iron);
    }
    box(0, 0.078, 0, 1.33, 0.042, 0.046, metal);
    return;
  }
  throw new Error('未知的安全器材外形 ' + v);
}

// Dimensions of the supports in their unscaled modelling coordinates. The ring is measured
// at its wire centreline. On a rectangular platform the shorter half-edge limits a beaker.
const supportShapes = {
  tripod: { extent: 0.6, top: 1.5, contactRadius: 0.418 },
  gauze: { extent: Math.hypot(0.5, 0.5), top: 0.0295, contactRadius: 0.5 },
  lift: { extent: 0.75, top: 0.5, raisedTop: 1.5, contactRadius: 0.5 },
};
function benchSurface(variant, entry) {
  const shape = supportShapes[variant];
  const scale = Math.min(entry.radius / shape.extent, entry.height / (shape.raisedTop ?? shape.top));
  return {
    scale,
    lower: shape.top * scale,
    raised: (shape.raisedTop ?? shape.top) * scale,
    radius: shape.contactRadius * scale,
  };
}

function makeBenchTool(root, family, variant, entry) {
  const group = new THREE.Group();
  const w = workshop(group);
  const builders = {
    lamp: heat,
    heater: heat,
    bar: heat,
    stand: stands,
    mesh: meshPad,
    sheet: meshPad,
    rack: racks,
    grip: grips,
    connector: fittings,
    prep: preparation,
    clean: cleaning,
    electrode: electrodes,
    component: buildComponent,
    safety,
  };
  const builder = builders[family];
  if (!builder) throw new Error('未知的器材类别 ' + family);
  builder(w, family === 'bar' ? 'stirBar' : variant, root);
  if (!group.children.length) throw new Error('器材缺少外形 ' + entry.name);
  if (root.userData.setControl) root.userData.setControl(false);
  if (Object.hasOwn(supportShapes, variant)) {
    const surface = benchSurface(variant, entry);
    group.scale.setScalar(surface.scale);
    root.userData.supportHeight = surface.lower;
    if (variant === 'lift') {
      const move = root.userData.setControl;
      root.userData.setControl = (on) => {
        move(on);
        root.userData.supportHeight = on ? surface.raised : surface.lower;
      };
    }
    root.add(group);
    return;
  }
  group.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(group, true);
  const center = bounds.getCenter(new THREE.Vector3());
  const point = new THREE.Vector3();
  let radius = 0;
  group.traverse((obj) => {
    if (!obj.isMesh) return;
    const coords = obj.geometry.getAttribute('position');
    for (let i = 0; i < coords.count; i++) {
      point.fromBufferAttribute(coords, i).applyMatrix4(obj.matrixWorld);
      radius = Math.max(radius, Math.hypot(point.x - center.x, point.z - center.z));
    }
  });
  const factor = Math.min(entry.height / (bounds.max.y - bounds.min.y), entry.radius / radius);
  group.scale.setScalar(factor);
  group.position.set(-center.x * factor, -bounds.min.y * factor, -center.z * factor);
  root.add(group);
}

  return {
    benchSurface: benchSurface,
    makeBenchTool: makeBenchTool
  };
})();
  var benchSurface = __m.benchSurface;
  var makeBenchTool = __m.makeBenchTool;

var __m = (function () {
/* ===== bench-tools.js ===== */



// Sizes are radial bench clearance and height, in decimetres. Large fixed equipment
// is explicitly identified as a scale model in the cabinet and inspector.
const toolCatalog = {};
const designs = new Map();
const open = { label: '夹口', on: '张开', off: '合拢' };
const lid = { label: '盖子', on: '打开', off: '盖好' };
const power = { label: '面板开关', on: '开启', off: '关闭' };
const rise = { label: '位置', on: '升高', off: '降低' };
let category;
function tool(id, name, family, variant, material, spec, radius, height, description, aliases = '', control) {
  toolCatalog[id] = { name, category, material, spec, radius, height, capacity: 0, description, aliases: aliases.split('、').filter(Boolean), ...(control && { control }) };
  designs.set(id, {family, variant});
}
category='加热器材';
tool('alcoholLamp','酒精灯','lamp','alcohol','玻璃、陶瓷、棉芯','150 mL',.44,1.04,'玻璃灯壶配灯芯管和灯帽，可观察灯芯与壶体的相对位置。','玻璃酒精灯',lid);
tool('alcoholTorch','酒精喷灯','lamp','torch','金属、陶瓷','座式',.61,1.55,'储液罐、支管与喷口构成座式喷灯，手轮控制阀门。','坐式酒精喷灯、酒精灯改进型');
tool('bunsenBurner','本生灯','lamp','bunsen','镀铬钢、铸铁','可调进气口',.47,1.48,'竖直燃烧管下设进气孔，侧管为气源接口。','煤气灯、气体燃烧器');
tool('ceramicHeater','电加热器','heater','plate','陶瓷、搪瓷钢','封闭电热盘',.94,.52,'以电热盘承托耐热器皿。可操作面板开关，观察通电指示。','电热板、电炉、电加热板、封闭式电炉',power);
tool('heatingMantle','电热套','heater','mantle','绝热纤维、搪瓷钢','250 mL',.82,.76,'半球形加热腔贴合圆底烧瓶，前部旋钮调节输入功率。','恒温电热套、调温电热套',power);
tool('waterBath','水浴锅','heater','bath','不锈钢、搪瓷钢','单孔恒温',1.24,1.11,'器皿经开孔放入水浴槽，套圈适配不同器皿直径。','恒温水浴锅、电热恒温水浴锅',power);
tool('magneticStirrer','磁力搅拌器','heater','stir','金属、陶瓷','台式双旋钮',.95,.49,'平面下方的旋转磁场驱动容器内的磁子；面板设调速和加热旋钮。','磁力加热搅拌器、加热磁力搅拌器',power);
tool('stirBar','磁力搅拌子','bar','stir','聚四氟乙烯、磁芯','橄榄形',.23,.09,'包覆惰性材料的磁子置于器皿底部，由外部磁场带动。','磁子、转子');
tool('tripod','三脚架','stand','tripod','钢','环内径 75 mm · 高 150 mm',.82,1.50,'环形架面支撑加热网，向外分开的三脚提供稳定支点。','铁三脚架');
tool('wireGauze','陶土网','mesh','gauze','金属丝、陶瓷纤维','125 mm × 125 mm',.89,.036875,'金属网中央的耐热层分散热量，承托平底器皿。','陶瓷网、石棉网、隔热网、加热网');
tool('clayTriangle','泥三角','mesh','triangle','耐火陶管、铁丝','三棱支撑',.62,.08,'三根瓷管套在铁丝上构成三角托架，支撑坩埚。','陶土三角、瓷三角');
tool('heatMat','隔热垫','sheet','mat','陶瓷纤维','耐热方垫',.83,.045,'放置热器皿时隔开台面，纤维面有细密的交织纹理。','耐热垫、石棉板');
category='支撑夹持';
tool('retortStand','铁架台','stand','retort','铸铁、镀铬钢','立杆带铁夹与铁圈',1.05,4.8,'厚重底座支撑竖直杆；十字夹固定铁圈和万能夹，可升降上部夹具。','方座支架、铁支架、通用支架',rise);
tool('buretteStand','滴定台','stand','burette','花岗石、镀铬钢','白色底板',1.03,4.5,'白色底板为观察颜色提供背景，竖杆和蝴蝶夹用于固定滴定管。','大理石滴定台、滴定架',rise);
tool('liftJack','升降台','stand','lift','铝合金、不锈钢','100 × 100 mm · 升降 50–150 mm',.99,1.50,'上下两块平台由交叉支撑连接，旋钮推动平台升降。','实验升降台、升降支架',rise);
tool('testRack','试管架','rack','tube','木、金属','六孔',1.06,1.05,'上层孔板定位试管，中层扶正，底板承重。','多孔试管架、试管台');
for(const bore of [21,25,35]){
  tool('testRack'+bore,'试管架（8 孔，孔径 '+bore+' mm）','rack','eight'+bore,'木','8 孔 · 孔径 '+bore+' mm',1.3,1.05,'两排各四孔，上层与中层孔位对正，底板承托试管。','试管架、八孔试管架');
}
tool('funnelRack','漏斗架','rack','funnel','木','双孔',1.1,1.6,'双孔架板承托漏斗锥面，下部留有放置接收器皿的空间。','漏斗支架');
tool('pipetteRack','移液管架','rack','pipette','聚丙烯','竖式圆盘',.77,2.15,'两层错径圆盘定位玻璃移液管，底座收集少量残液。','吸管架、圆盘吸管架');
tool('dryingRack','干燥架','rack','dry','塑料、金属','斜置沥水杆',1.1,1.8,'向上倾斜的杆承托清洗后的玻璃器皿，下方托盘接水。','晾干架、沥水架、试管干燥架');
tool('tubeHolder','试管夹','grip','wood','硬木、钢簧','长柄木夹',.91,.17,'手持长柄，以弹簧夹口夹持试管近管口的一段。','木制试管夹、试管夹子',open);
tool('universalClamp','万能夹','grip','prong','镀镍钢、软木','三爪',.92,.29,'软垫包覆的夹爪由螺杆调整开度，尾杆连接于铁架台。','铁夹、烧瓶夹、冷凝管夹、三爪夹、多用夹',open);
tool('buretteClamp','滴定管夹','grip','butterfly','铝合金、橡胶','双蝴蝶夹',.95,.20,'两端弹簧夹爪夹持滴定管，中部连接竖杆。','蝴蝶夹、滴定夹',open);
tool('bosshead','十字夹','grip','boss','铸铝、钢','双孔夹头',.40,.28,'两组垂直夹槽分别容纳立杆和夹具，通过翼形螺丝固定。','双顶丝、夹头、铁架台夹头、万向夹头');
tool('supportRing','铁圈','grip','ring','镀镍钢','带柄圆环',.89,.105,'铁圈连接横杆，可承托漏斗或加热网。','铁环、支撑环、漏斗圈');
tool('crucibleTongs','坩埚钳','grip','tongs','不锈钢','弯头环柄',1.22,.11,'内弯钳口夹持坩埚，长手柄使手部远离器皿。','坩埚夹',open);
tool('beakerTongs','烧杯夹','grip','beaker','不锈钢、硅胶','弧形防滑夹',1.2,.14,'包覆软垫的两片大弧面抱住烧杯侧壁。','烧杯钳',open);
tool('forceps','镊子','grip','tweezer','不锈钢','平尖镊',.66,.10,'弹性双臂末端为细尖夹面，便于夹取细小固体。','尖头镊子、平头镊子',open);
tool('springClip','弹簧夹','grip','spring','弹簧钢丝','止水夹',.27,.19,'弯折钢丝通过弹性压合软管，可控制通流。','止水夹、莫尔夹、皮管夹、止水皮管夹',open);
tool('screwClip','螺旋夹','grip','screw','镀镍黄铜','螺杆止管',.31,.27,'旋转螺杆使压板与软管接触，控制管路开度。','螺旋止水夹、霍夫曼夹、螺旋皮管夹',open);
tool('corkRing','烧瓶座','grip','corkRing','软木','环形',.53,.19,'中空软木环为圆底烧瓶提供承托面。','软木圈、圆底烧瓶托');
category='连接配件';
for(const [id,name,v,mat,spec,r,h,desc,alias] of [
 ['deliveryTube','直玻璃导管','straight','玻璃','直通',.88,.065,'透明中空直管形成可见通路。','直管、玻璃管、导气管'],
 ['bentTube','弯玻璃导管','bend','玻璃','直角弯管',.73,.075,'直角弯管用于改变相邻器件间的管路走向。','弯管、导管、直角导管、玻璃弯管'],
 ['doubleBend','双弯导管','double','玻璃','双弯',.83,.08,'两处弯折形成高低不同的接口。','双弯管、双折管'],
 ['teeTube','三通管','tee','玻璃','T 形',.48,.075,'一个侧支与主管相通，具有三个接口。','T形管、玻璃三通、三通连接管'],
 ['yTube','Y形管','y','玻璃','双支管',.54,.085,'两个斜支与直管汇合。','Y形导管、叉形管'],
 ['elbowAdapter','牛角管','adapter','玻璃','弯形接液',.56,.12,'一端为较宽的连接口，较细的弯管引向接收瓶。','尾接管、接引管、接液管'],
 ['rubberHose','橡胶管','hose','橡胶','软质盘管',.72,.12,'柔性管卷成疏松的圈，两端可与相应口径的接头连接。','胶皮管、乳胶管、硅胶管、连接管'],
 ['rubberStopper','橡胶塞','plug','橡胶','实心',.18,.27,'截锥形表面压紧瓶口或管口。','胶塞、橡皮塞'],
 ['oneHoleStopper','单孔橡胶塞','oneHole','橡胶','单孔',.19,.28,'中心贯穿孔用于插入一根匹配的玻璃管。','单孔塞、带孔胶塞'],
 ['twoHoleStopper','双孔橡胶塞','twoHole','橡胶','双孔',.23,.31,'两个独立贯穿孔可分别容纳进出管。','双孔塞、双孔胶塞'],
 ['corkStopper','软木塞','cork','软木','实心',.20,.30,'细孔软木制成截锥形塞。','木塞'],
 ['glassStopper','玻璃塞','glassPlug','磨砂玻璃','磨口',.18,.35,'上部握柄连接下部磨口锥面。','磨口塞、磨砂玻璃塞'],
 ['tubeConnector','导管接头','connector','聚丙烯','双端倒钩',.25,.09,'锯齿形接嘴用于连接口径匹配的软管。','连接头、宝塔接头'],
 ['corkBorer','打孔器','borer','镀镍钢','多径套管',.55,.81,'带柄薄壁套管按不同直径配套放置。','塞钻、软木塞打孔器'],
 ['rubberBulb','洗耳球','bulb','橡胶','手挤气囊',.52,.54,'柔性球囊与细长气嘴连为一体，可用作移液吸球。','吸耳球、吸球、橡皮球、吹气球'],
 ['pipetteFiller','安全吸液球','filler','橡胶','三阀式',.39,.82,'气囊配三个独立阀位，分别控制排气、吸液和放液。','三阀吸球、移液管助吸器']
])tool(id,name,'connector',v,mat,spec,r,h,desc,alias);
category='取样制备';
for(const [id,name,v,mat,spec,r,h,desc,alias] of [
 ['spatula','药匙','spoon','不锈钢','双头',.74,.08,'一端为匙槽，另一端为扁平刮片，取用固体试样。','药勺、药铲、微型药匙'],
 ['combustionSpoon','燃烧匙','combust','金属','长柄小杯',.94,.18,'长杆末端连接小容量金属杯。','燃烧勺'],
 ['labKnife','小刀','knife','不锈钢、木','短刃',.68,.12,'短刃与铆接手柄组成实验室材料修整工具。','解剖刀、实验小刀'],
 ['labScissors','剪刀','scissors','不锈钢','圆柄',.75,.11,'两片刃体绕中心铆钉交错转动。','实验剪刀、手术剪刀'],
 ['glassFile','三角锉','file','工具钢、木','三棱',.82,.16,'三棱锉面上有连续细齿。','锉刀、锉'],
 ['glassCutter','玻璃管切割器','cutter','工具钢','滚轮式',.43,.20,'小型机架结合切割轮与管槽。','玻璃刀、玻璃管切割刀'],
 ['mortar','研钵和研杵','mortar','瓷','外径 90 mm',.65,.59,'厚壁瓷钵的粗糙内壁与圆头研杵配合，研细固体样品。','研钵、乳钵、研杵、瓷研钵'],
 ['filterPaper','滤纸','filter','纤维素','圆形',.42,.035,'圆形滤纸叠放，折叠后可贴合玻璃漏斗内壁。','定性滤纸、定量滤纸、层析滤纸'],
 ['weighingPaper','称量纸','weighpaper','纸','方形',.45,.035,'折痕形成对角线，便于转移少量干燥粉末。','硫酸纸、称量用纸'],
 ['weighingBoat','称量舟','boat','聚苯乙烯','方舟形',.46,.16,'浅盘具有斜壁和尖角，便于转移称量物。','称量皿、称量盘'],
 ['sandpaper','砂纸','sandpaper','磨料、纸','细目',.65,.027,'细粒磨料覆盖在纸基表面，用于清洁金属表层。','砂布、金相砂纸'],
 ['gasBag','集气袋','bag','复合膜','带阀',.84,.28,'柔性袋体带边缘封口和小型接口。','气体采样袋、储气袋'],
 ['porousPlate','多孔隔板','disk','陶瓷','穿孔圆盘',.33,.05,'孔眼允许流体通过，支承适当尺寸的固体。','多孔塑料板、带孔隔板'],
 ['cottonWool','脱脂棉','cotton','棉纤维','棉团',.39,.26,'纤维束聚集为可取用的小棉团。','棉花、药棉、玻璃棉'],
 ['litmusPaper','石蕊试纸','litmus','浸渍纸','红、蓝两色',.43,.045,'两种底色的指示试纸配套收纳。','红色石蕊试纸、蓝色石蕊试纸'],
 ['phPaper','pH试纸','ph','指示纸','比色条',.55,.06,'指示纸配有渐变色比色卡，用于定性或粗略估测酸碱度。','广泛pH试纸、精密pH试纸'],
 ['testPaper','指示试纸','paperStrip','浸渍纸','条状',.44,.045,'条形试纸置于避光纸套中。','淀粉碘化钾试纸、品红试纸、乙酸铅试纸'],
 ['wick','灯芯','wick','棉线','编织棉条',.40,.06,'编织棉芯依靠毛细作用吸取灯壶内液体。','酒精灯灯芯、棉线'],
 ['matches','火柴','matches','纸盒、木','盒装',.36,.14,'纸盒套内排列细木梗，侧面设擦面。','木条、火柴盒'],
 ['splints','小木条','splint','木','束装',.61,.10,'长条形木棒平铺成束。','竹签、木片、木炭条'],
 ['candle','蜡烛','candle','石蜡、棉芯','带烛芯',.18,.72,'柱形蜡体包覆一根中央棉芯。','石蜡烛'],
 ['magnet','条形磁铁','magnet','永磁材料','双色磁极',.58,.16,'两个磁极位于条形磁体两端。','磁铁、条形磁钢']
])tool(id,name,'prep',v,mat,spec,r,h,desc,alias);
category='清洗收纳';
for(const [id,name,v,mat,spec,r,h,desc,alias] of [
 ['tubeBrush','试管刷','tube','尼龙、钢丝','圆头',1.04,.23,'放射状刷毛围绕绞合钢丝排列。','玻璃仪器刷、毛刷'],
 ['bottleBrush','烧瓶刷','flask','尼龙、钢丝','扇形',1.14,.44,'弯曲刷体可接触烧瓶的弧形内壁。','瓶刷、锥形瓶刷'],
 ['buretteBrush','滴定管刷','burette','尼龙、钢丝','长杆细径',1.40,.12,'长柔性轴端带一段细密刷毛。','吸管刷、长管刷'],
 ['labTray','仪器托盘','tray','聚丙烯','浅边长方形',1.13,.16,'浅缘托盘用于暂放和搬运器材。','塑料托盘、实验盘、试剂瓶托盘'],
 ['reagentRack','试剂瓶架','stockRack','喷涂钢、聚丙烯','阶梯式',1.15,1.08,'阶梯与挡边用于分排存放试剂瓶。','试剂架、药品架'],
 ['bucket','塑料桶','bucket','聚丙烯、钢丝','带提手',.71,1.18,'桶身配有弧形提手。','水桶、塑料提桶'],
 ['wasteCan','废液桶','waste','高密度聚乙烯','密闭桶',.76,1.18,'宽肩桶带旋盖和识别标签，供分类收集实验废液。','废液缸、废液回收桶、废液处理桶'],
 ['washBasin','清洗盆','basin','聚丙烯','方形深盆',1.21,.53,'圆角盆内可放置待洗器皿。','盛液盆、塑料水槽、洗涤盆'],
 ['cloth','抹布','cloth','棉织物','折叠',.78,.09,'织物叠放供擦拭台面。','毛巾、擦布'],
 ['sponge','清洁海绵','sponge','泡沫、纤维','双层',.52,.19,'柔性泡沫上覆纤维清洁层。','海绵刷'],
 ['sampleBag','样品袋','sampleBag','聚乙烯','封口袋',.55,.035,'柔性样品袋带压合式封口。','自封袋'],
 ['labels','标签纸','labels','纸','空白标签',.53,.034,'模切纸签用于标记容器、样品和日期。','不干胶标签、试剂标签'],
 ['paperTowels','吸水纸','towels','纸浆','叠装',.69,.12,'多层吸水纸叠放，便于擦干外壁。','擦镜纸、滤水纸']
])tool(id,name,'clean',v,mat,spec,r,h,desc,alias);
category='电极材料';
for(const [id,name,v,mat,spec,r,h,desc,alias] of [
 ['copperElectrode','铜电极','copper','铜','条形片',.59,.045,'导电铜片具有红棕色金属表面。','铜片、铜电极板'],
 ['zincElectrode','锌电极','zinc','锌','条形片',.59,.045,'灰色金属片可与对电极构成电化学装置。','锌片、锌电极板'],
 ['ironElectrode','铁电极','iron','铁','条形片',.59,.045,'灰色铁片上端预留导线连接区域。','铁片、铁电极板'],
 ['graphiteElectrode','石墨电极','graphite','石墨','圆棒',.63,.09,'黑色石墨棒提供导电表面。','碳棒、石墨棒、石墨碳棒'],
 ['platinumWire','铂丝','platinum','铂、不锈钢','可拆金属柄',.74,.07,'金属手柄通过夹头固定可拆下的铂丝，丝端弯成小环。','铂丝环、焰色反应丝、铂丝棒'],
 ['inoculationWire','镍铬丝','nichrome','镍铬合金','环状丝',.59,.06,'细合金丝末端弯折成小环。','焰色反应器、焰色反应棒'],
 ['copperWire','铜丝','coil','铜','盘绕线',.43,.11,'细铜丝卷绕成圈，两端裸露。','金属丝、铜导线'],
 ['magnesiumStrip','镁条','ribbon','镁','卷带',.41,.12,'薄金属带卷起，留下可取用的一端。','镁带'],
 ['steelWool','钢丝绒','wool','低碳钢','细丝团',.42,.21,'细钢丝组成疏松的团状结构。','铁丝绒、细铁丝'],
 ['saltBridge','盐桥','bridge','玻璃、凝胶','U 形',.40,.62,'U 形玻璃管内装电解质凝胶，连接两侧溶液。','凝胶盐桥']
])tool(id,name,'electrode',v,mat,spec,r,h,desc,alias);
category='安全防护';
for(const [id,name,v,mat,spec,r,h,desc,alias,control] of [
 ['goggles','护目镜','goggles','聚碳酸酯、弹性带','包覆式',.87,.39,'一体式透明镜片与侧面护罩遮挡飞溅。','防护眼镜、实验防护镜'],
 ['faceShield','防护面罩','shield','透明聚碳酸酯','翻转式护屏',1.02,1.56,'头箍固定弧面透明屏，护屏可抬起。','防护面屏、面屏', {label:'护屏',on:'抬起',off:'放下'}],
 ['labGloves','防护手套','gloves','丁腈橡胶','掌型一双',1.08,.12,'左右手套分别展开放置。','耐酸碱手套、橡胶手套、一次性手套'],
 ['heatGloves','隔热手套','mitt','耐热纤维','耐热连指型',1.08,.18,'加厚手套具有长腕部与耐热隔层。','耐高温手套、防热手套'],
 ['labCoat','实验服','coat','棉混纺','折叠展示',1.30,.20,'实验服折叠平放，可辨认衣领、纽扣和口袋。','工作服、防护服、白大褂'],
 ['apron','防护围裙','apron','耐化学品涂层织物','折叠展示',1.14,.10,'围裙带挂颈环及腰部绑带。','橡胶围裙、耐酸碱围裙'],
 ['mask','防护口罩','mask','无纺布','带耳绳',.69,.18,'褶皱面体与两侧弹力耳带形成口鼻覆盖物。','防尘口罩、口罩'],
 ['firstAid','急救箱','firstAid','ABS、金属','手提式',1.04,.71,'急救箱带分隔储物格和提手，翻盖可开启。','实验室急救箱、医药箱、急救药箱',lid],
 ['extinguisher','灭火器','extinguisher','涂漆钢瓶、橡胶','手提式缩比模型',.57,2.31,'储压瓶顶有压把和压力表，侧面固定喷管。','干粉灭火器、二氧化碳灭火器'],
 ['fireBlanket','灭火毯','blanket','玻璃纤维、织物袋','袋装',.78,1.04,'阻燃毯收在带拉带的醒目收纳袋中。','防火毯'],
 ['fireSand','消防沙箱','sand','喷涂钢、砂','台面缩比模型',1.22,.76,'带盖箱体内存放消防用砂。','沙箱、砂箱、灭火砂箱、灭火沙箱',lid],
 ['eyewash','洗眼器','eyewash','不锈钢、橡胶','台式双喷头',1.04,1.76,'洗眼盆上方的两个软帽喷头朝向使用者。','紧急洗眼器、应急洗眼器'],
 ['eyewashBottle','洗眼瓶','eyeBottle','聚乙烯','眼杯式',.41,1.30,'挤压瓶上装有贴合眼眶的冲洗杯。','便携洗眼器'],
 ['safetyShower','紧急喷淋器','shower','不锈钢、涂钢','缩比结构模型',1.08,3.25,'高位冲淋喷头下设拉杆，下层有洗眼盆。','紧急冲淋装置、紧急喷淋洗眼器、安全淋浴器'],
 ['fumeHood','通风橱','hood','钢、玻璃','缩比结构模型',1.40,2.25,'工作腔设透明升降窗、后部挡板和上部排风通道。','通风柜、排毒柜、通风装置',rise],
 ['chemicalCabinet','药品柜','cabinet','涂层钢、玻璃','缩比结构模型',1.28,2.32,'分层搁板与柜门构成实验室储藏空间。','试剂柜、危险化学品柜、危险药品柜、易燃品储存柜',lid],
 ['fumeArm','万向吸风罩','arm','耐蚀塑料','缩比结构模型',.97,2.14,'多关节支臂末端设有钟形集气罩。','万向抽气罩、局部排风罩'],
 ['sharpsBox','碎玻璃收集盒','sharps','塑料','硬质容器',.68,.87,'硬质容器带小口盖，收集破损玻璃器材。','利器盒、废玻璃收集桶'],
 ['safetyScreen','防护屏','screen','聚碳酸酯、金属','台式透明挡板',1.16,1.7,'透明立板配双底脚，在观察区与装置之间形成屏障。','实验防护屏、防爆挡板、防护罩']
])tool(id,name,'safety',v,mat,spec,r,h,desc,alias,control);

for(const [group, rows] of Object.entries(components)){
  category=group;
  for(const [id,name,material,spec,radius,height,description,aliases,control] of rows){
    tool(id,name,'component',id,material,spec,radius,height,description,aliases,control);
  }
}
toolCatalog.phPaper.operation = 'phPaper';
toolCatalog.platinumWire.control={label:'夹头',on:'拆开',off:'装好'};

function buildTool(type,root) {
  const entry = designs.get(type);
  if (!entry) throw new Error('未知实验器材 '+type);
  makeBenchTool(root,entry.family,entry.variant,toolCatalog[type]);
  return root;
}


  return {
    toolCatalog: toolCatalog,
    buildTool: buildTool
  };
})();
  var toolCatalog = __m.toolCatalog;
  var buildTool = __m.buildTool;

var __m = (function () {
/* ===== meter-shapes.js ===== */


// Per-instrument materials let the workbench dispose of an individual model independently.
function workshop(root) {
  const palette = new Map();
  function mat(color, metal = 0, alpha = 1) {
    const key = [color, metal, alpha].join(':');
    if (!palette.has(key))
      palette.set(
        key,
        new THREE.MeshStandardMaterial({
          color,
          metalness: metal,
          roughness: metal ? 0.32 : 0.48,
          transparent: alpha < 1,
          opacity: alpha,
          depthWrite: alpha === 1,
          side: alpha < 1 ? THREE.DoubleSide : THREE.FrontSide,
        }),
      );
    return palette.get(key);
  }
  function part(geo, color, x, y, z, metal = 0, alpha = 1) {
    const mesh = new THREE.Mesh(geo, typeof color === 'object' ? color : mat(color, metal, alpha));
    mesh.position.set(x, y, z);
    mesh.castShadow = alpha === 1;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  }
  const box = (x, y, z, w, h, d, c, m = 0, a = 1) => part(new THREE.BoxGeometry(w, h, d), c, x, y, z, m, a);
  const cyl = (x, y, z, rt, rb, h, c, m = 0, a = 1, n = 32) =>
    part(new THREE.CylinderGeometry(rt, rb, h, n), c, x, y, z, m, a);
  const ball = (x, y, z, r, c, m = 0) => part(new THREE.SphereGeometry(r, 18, 12), c, x, y, z, m);
  function bar(a, b, r, c, m = 0) {
    const from = new THREE.Vector3(...a),
      to = new THREE.Vector3(...b),
      delta = to.sub(from);
    const length = delta.length();
    const mid = from.addScaledVector(delta, 0.5);
    const piece = cyl(mid.x, mid.y, mid.z, r, r, length, c, m, 1, 12);
    piece.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    return piece;
  }
  function wire(points, r, c) {
    return part(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))),
        22,
        r,
        7,
        false,
      ),
      c,
      0,
      0,
      0,
    );
  }
  function panel(x, y, z, w, h, draw, tilt = 0) {
    let texture, ctx;
    const material = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(48, Math.min(512, Math.round((1024 * w) / h)));
      canvas.height = Math.max(64, Math.min(1024, Math.round((canvas.width * h) / w)));
      ctx = canvas.getContext('2d');
      texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      material.map = texture;
    }
    const plane = part(new THREE.PlaneGeometry(w, h), material, x, y, z);
    plane.rotation.x = tilt;
    const paint = (value) => {
      if (ctx) {
        draw(ctx, ctx.canvas.width, ctx.canvas.height, value);
        texture.needsUpdate = true;
      }
    };
    paint(null);
    return paint;
  }
  function display(x, y, z, w, h, unit = '', initial = '—', tilt = 0) {
    const paint = panel(
      x,
      y,
      z,
      w,
      h,
      (ctx, W, H, value) => {
        ctx.fillStyle = '#adc3ac';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#253c38';
        ctx.font = 'bold ' + Math.round(H * 0.64) + 'px Consolas, monospace';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        ctx.fillText(value === null ? initial : String(value), W * 0.5, H * 0.49, W * 0.88);
        if (unit) {
          ctx.font = Math.round(H * 0.15) + 'px sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText(unit, W * 0.96, H * 0.88);
        }
      },
      tilt,
    );
    root.userData.setReading = paint;
    return paint;
  }
  function label(x, y, z, w, h, text, background = '#deded0', ink = '#203b3a', tilt = 0) {
    return panel(
      x,
      y,
      z,
      w,
      h,
      (ctx, W, H) => {
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, W, H);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = ink;
        ctx.font = 'bold ' + Math.round(H * 0.65) + 'px Arial, "Microsoft YaHei", sans-serif';
        ctx.fillText(text, W * 0.5, H * 0.52, W * 0.94);
      },
      tilt,
    );
  }
  return { root, mat, part, box, cyl, ball, bar, wire, panel, display, label };
}

const steel = '#a6b4b2',
  ink = '#2a3e3f',
  enamel = '#cfddd4',
  teal = '#216d6a',
  red = '#b54936',
  brass = '#a98443',
  glass = '#c4ebe7';
function fitModel(root, outer) {
  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(root);
  const center = bounds.getCenter(new THREE.Vector3());
  // Preserve relative dimensions of every component and leave the floor at zero.
  const size = bounds.getSize(new THREE.Vector3());
  const s = Math.min((outer.radius * 1.96) / Math.hypot(size.x, size.z), outer.height / size.y);
  const wrapper = new THREE.Group();
  wrapper.add(...[...root.children]);
  wrapper.position.set(-center.x * s, -bounds.min.y * s, -center.z * s);
  wrapper.scale.setScalar(s);
  root.add(wrapper);
}

  return {
    workshop: workshop,
    steel: steel,
    fitModel: fitModel
  };
})();
  var workshop = __m.workshop;
  var steel = __m.steel;
  var fitModel = __m.fitModel;

var __m = (function () {
/* ===== meter-instruments.js ===== */


function feet(w, width, depth) {
  for (const x of [-1, 1])
    for (const z of [-1, 1]) w.cyl((x * width) / 2, 0.035, (z * depth) / 2, 0.038, 0.05, 0.07, ink);
}
function button(w, x, y, z, r, c) {
  return w.bar([x, y, z], [x, y, z + 0.045], r, c, 0.2);
}
function vessel(w, x, z, r = 0.19, h = 0.54) {
  w.cyl(x, h / 2 + 0.1, z, r, r * 0.92, h, glass, 0, 0.23);
  w.cyl(x, 0.2, z, r * 0.87, r * 0.86, 0.17, '#7caeb4', 0, 0.34);
}
function scale(w, sub, e) {
  if (sub === 'weights') {
    w.box(0, 0.12, 0, 1.36, 0.24, 0.78, '#987450');
    w.box(0, 0.245, 0, 1.29, 0.025, 0.71, '#365946');
    for (let i = 0; i < 6; i++) {
      const r = 0.125 - i * 0.014,
        x = -0.48 + i * 0.19;
      w.cyl(x, 0.26 + r * 0.7, 0, r, r, r * 1.4, brass, 0.8);
      w.cyl(x, 0.26 + r * 1.72, 0, r * 0.46, r * 0.51, r * 0.64, brass, 0.74);
    }
    return;
  }
  feet(w, 1, 0.5);
  if (sub === 'beam') {
    w.box(0, 0.11, 0, 1.55, 0.13, 0.56, teal);
    w.box(0, 0.36, 0, 0.12, 0.41, 0.22, teal);
    w.bar([-0.62, 0.58, 0], [0.62, 0.58, 0], 0.041, steel, 0.8);
    for (const x of [-0.57, 0.57]) {
      w.cyl(x, 0.637, 0, 0.04, 0.06, 0.12, steel, 0.8);
      w.cyl(x, 0.727, 0, 0.31, 0.2, 0.066, steel, 0.85);
    }
    w.box(0, 0.31, 0.19, 0.93, 0.09, 0.035, '#e8e0c9');
    const highCapacity = e.measurement.max === 500;
    const riderMax = highCapacity ? 10 : 5;
    const ticks = Math.round(riderMax / e.measurement.step);
    for (let i = 0; i <= ticks; i++)
      w.box(-0.42 + (i * 0.84) / ticks, 0.3, 0.212, 0.005, i % 5 === 0 ? 0.067 : 0.033, 0.007, ink);
    w.label(0, 0.17, 0.289, 0.62, 0.055, e.spec);
    const rider = w.box(-0.42, 0.33, 0.22, 0.048, 0.1, 0.039, brass, 0.65);
    w.bar([0, 0.56, 0.1], [0, 0.41, 0.15], 0.009, ink);
    const weights = (highCapacity ? [200, 200, 50, 20, 20, 10] : [50, 20, 20, 5, 5]).map((grams, i) => {
      const x = 0.57 + ((i % 3) - 1) * 0.117,
        z = i < 3 ? -0.07 : 0.082,
        r = 0.042 + Math.cbrt(grams) * 0.01;
      const body = w.cyl(x, 0.761 + r * 0.7, z, r, r, r * 1.4, brass, 0.75),
        knob = w.cyl(x, 0.761 + r * 1.66, z, r * 0.46, r * 0.5, r * 0.54, brass, 0.76);
      body.visible = knob.visible = false;
      return { grams, body, knob };
    });
    w.root.userData.setReading = (text) => {
      let mass = Number.parseFloat(String(text).match(/[\d.]+/)?.[0] ?? 0);
      for (const { grams, body, knob } of weights) {
        body.visible = knob.visible = mass >= grams;
        if (body.visible) mass -= grams;
      }
      rider.position.x = -0.42 + (0.84 * Math.min(riderMax, mass)) / riderMax;
    };
    return;
  }
  w.box(0, 0.22, 0, 1.03, 0.34, 0.78, enamel);
  if (e.measurement.max === 1000) w.box(0, 0.425, -0.08, 0.88, 0.078, 0.6, steel, 0.82);
  else w.cyl(0, 0.425, -0.08, 0.38, 0.34, 0.078, steel, 0.83);
  w.display(-0.11, 0.25, 0.395, 0.51, 0.17, 'g', (0).toFixed(-Math.log10(e.measurement.step)));
  w.label(0, 0.085, 0.395, 0.69, 0.055, e.spec);
  for (const x of [0.26, 0.38]) button(w, x, 0.24, 0.404, 0.038, teal);
  if (sub === 'shield') {
    for (const x of [-0.4, 0.4]) for (const z of [-0.345, 0.26]) w.box(x, 0.75, z, 0.03, 0.69, 0.03, steel);
    for (const x of [-0.4, 0.4]) w.box(x, 0.75, -0.045, 0.013, 0.63, 0.61, glass, 0, 0.19);
    w.box(0, 0.75, -0.34, 0.8, 0.63, 0.015, glass, 0, 0.19);
    w.box(0, 1.1, -0.047, 0.87, 0.06, 0.71, teal);
  }
}
function hand(w, sub, e) {
  if (sub === 'hydrometer') {
    const { min, max, step } = e.measurement;
    // Stand keeps the fragile, rounded bottom clear of the bench.
    const wide = max > 1 ? 0.12 : 0.155;
    w.box(0, 0.035, 0, 0.53, 0.07, 0.39, '#937657');
    w.bar([-0.18, 0.07, -0.1], [-0.18, 0.81, -0.1], 0.027, brass, 0.66);
    w.bar([-0.18, 0.79, -0.1], [0.05, 0.79, -0.035], 0.023, brass, 0.66);
    w.cyl(0.05, 0.79, 0, 0.067, 0.067, 0.047, '#b39a72');
    w.cyl(0.05, 1.22, 0, 0.042, 0.042, 0.88, glass, 0, 0.36);
    w.cyl(0.05, 0.72, 0, 0.042, wide, 0.18, glass, 0, 0.33);
    w.cyl(0.05, 0.485, 0, wide, wide, 0.29, glass, 0, 0.33);
    w.cyl(0.05, 0.266, 0, wide, wide * 0.52, 0.15, glass, 0, 0.33);
    w.cyl(0.05, 0.22, 0, wide * 0.71, wide * 0.46, 0.095, '#555652');
    for (let j = 0; j < 8; j++)
      w.ball(
        0.05 + Math.cos(j) * wide * 0.5,
        0.27 + Math.floor(j / 4) * 0.018,
        Math.sin(j) * wide * 0.46,
        0.022,
        steel,
        0.68,
      );
    w.panel(0.05, 1.23, 0.039, 0.06, 0.78, (ctx, W, H) => {
      ctx.fillStyle = '#f1ecd4';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = ink;
      ctx.font = 'bold ' + Math.round(W * 0.31) + 'px Arial';
      ctx.textBaseline = 'middle';
      const count = Math.round((max - min) / step);
      for (let i = 0; i <= count; i++) {
        const value = min + i * step;
        const y = H * (0.035 + (0.93 * (1 / min - 1 / value)) / (1 / min - 1 / max));
        ctx.fillRect(0, y, W * (i % 5 === 0 ? 0.39 : 0.22), H * 0.0019);
        if (i % 10 === 0) ctx.fillText(value.toFixed(1), W * 0.41, y, W * 0.58);
      }
    });
    w.label(0, 0.072, 0.132, 0.4, 0.084, e.name, '#daceaa', ink, -Math.PI / 2);
    return;
  }
  if (sub === 'red' || sub === 'mercury') {
    const { min, max } = e.measurement;
    w.cyl(0, 1.06, 0, 0.041, 0.041, 1.96, glass, 0, 0.42);
    const color = sub === 'red' ? red : '#9da1a3';
    const column = w.cyl(0, 0.6, 0.004, 0.012, 0.012, 1, color);
    const bulb = w.ball(0, 0.076, 0, 0.052, color);
    bulb.scale.y = 1.48;
    w.box(0.066, 1.06, -0.03, 0.102, 1.94, 0.027, '#e6e4cf');
    w.panel(0.07, 1.03, 0.002, 0.123, 1.78, (ctx, W, H) => {
      ctx.fillStyle = '#e6e4cf';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = ink;
      ctx.font = 'bold ' + Math.round(W * 0.24) + 'px Arial';
      ctx.textBaseline = 'middle';
      for (let n = min; n <= max; n++) {
        const y = (H * (0.03 + ((max - n) * 1.72) / (max - min))) / 1.78;
        const long = n % 10 === 0;
        ctx.fillRect(0, y, W * (long ? 0.39 : n % 5 === 0 ? 0.28 : 0.15), H * 0.0013);
        if (long) ctx.fillText(String(n), W * 0.43, y, W * 0.55);
      }
    });
    w.root.userData.setReading = (text) => {
      const degrees = Number.parseFloat(String(text));
      const top =
        0.17 +
        Math.max(0, Math.min(max - min, (Number.isFinite(degrees) ? degrees : 25) - min)) *
          (1.72 / (max - min));
      column.scale.y = top - 0.08;
      column.position.y = (top + 0.08) / 2;
    };
    w.root.userData.setReading(25);
    if (sub === 'mercury' && max === 200) {
      // The 200 °C model is supplied with a protective sleeve.
      w.cyl(-0.095, 0.91, -0.035, 0.047, 0.05, 1.79, '#546b71', 0.35);
      w.cyl(-0.095, 1.83, -0.035, 0.052, 0.052, 0.058, ink);
    }
    return;
  }
  if (sub === 'ruler' || sub === 'caliper') {
    w.box(0, 0.032, 0, 2.14, 0.06, 0.22, sub === 'ruler' ? '#ceba88' : steel, 0.4);
    for (let i = 0; i <= 40; i++)
      w.box(-1 + i * 0.05, 0.065, 0.07, i % 5 === 0 ? 0.014 : 0.008, 0.008, i % 5 === 0 ? 0.078 : 0.044, ink);
    if (sub === 'caliper') {
      for (const x of [-0.84, -0.32]) {
        w.box(x, 0.045, 0.22, 0.071, 0.076, 0.39, steel, 0.64);
        w.box(x, 0.045, -0.16, 0.047, 0.074, 0.22, steel, 0.64);
      }
      w.box(-0.27, 0.073, 0.07, 0.35, 0.08, 0.15, steel, 0.6);
      for (let i = 0; i <= 10; i++)
        w.box(-0.42 + i * 0.026, 0.117, 0.045, 0.006, 0.006, i % 5 === 0 ? 0.08 : 0.046, ink);
      w.cyl(-0.3, 0.11, -0.112, 0.034, 0.034, 0.063, brass, 0.6);
    }
    return;
  }
  if (sub === 'watch') {
    w.cyl(0, 0.1, 0, 0.39, 0.35, 0.19, ink);
    w.display(0, 0.202, 0, 0.55, 0.21, 's', '0.00', -Math.PI / 2);
    for (const x of [-0.22, 0.22]) w.cyl(x, 0.122, -0.29, 0.055, 0.055, 0.16, red);
    w.wire(
      [
        [-0.14, 0.07, 0.31],
        [-0.24, 0.03, 0.51],
        [0, 0.025, 0.77],
        [0.26, 0.03, 0.52],
        [0.14, 0.07, 0.31],
      ],
      0.014,
      ink,
    );
    return;
  }
  if (sub === 'thermometer') {
    w.box(0, 0.125, -0.15, 0.28, 0.2, 0.59, teal);
    w.display(0, 0.228, -0.14, 0.22, 0.22, '°C', '—', -Math.PI / 2);
    w.bar([0, 0.12, 0.125], [0, 0.12, 1.12], 0.02, steel, 0.9);
    return;
  }
  w.box(0, 0.12, 0, 0.59, 0.23, 0.86, '#ca9b3d');
  w.display(0, 0.242, -0.21, 0.44, 0.16, '', 'OL', -Math.PI / 2);
  w.cyl(0, 0.266, 0.07, 0.129, 0.14, 0.055, ink);
  w.box(0, 0.309, 0.07, 0.043, 0.033, 0.17, steel);
  for (const [x, c] of [
    [-0.14, ink],
    [0.14, red],
  ]) {
    w.wire(
      [
        [x, 0.13, 0.4],
        [x * 2, 0.03, 0.63],
        [x * 2.6, 0.04, 0.87],
      ],
      0.015,
      c,
    );
    w.bar([x * 2.6, 0.04, 0.87], [x * 2.9, 0.04, 1.11], 0.037, c);
    w.bar([x * 2.9, 0.04, 1.11], [x * 3, 0.04, 1.21], 0.01, steel);
  }
}
function dial(w, symbol) {
  w.panel(0, 0.56, 0.231, 0.69, 0.42, (c, W, H) => {
    c.fillStyle = '#fbf4df';
    c.fillRect(0, 0, W, H);
    c.strokeStyle = '#35403a';
    c.lineWidth = 2;
    const cx = W / 2,
      cy = H * 0.94,
      r = H * 0.76;
    for (let i = 0; i <= 30; i++) {
      const a = Math.PI * (1.18 + (0.64 * i) / 30),
        k = i % 5 === 0 ? 0.87 : 0.94;
      c.beginPath();
      c.moveTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
      c.lineTo(cx + k * r * Math.cos(a), cy + k * r * Math.sin(a));
      c.stroke();
    }
    c.fillStyle = '#344038';
    c.textAlign = 'center';
    c.font = 'bold 35px sans-serif';
    c.fillText(symbol, cx, H * 0.79);
    const angle = symbol === 'G' ? 1.5 * Math.PI : 1.18 * Math.PI;
    c.strokeStyle = '#ac4234';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(cx + r * 0.98 * Math.cos(angle), cy + r * 0.98 * Math.sin(angle));
    c.stroke();
  });
}
function electric(w, sub, e) {
  if (['A', 'V', 'G', 'A/V'].includes(sub)) {
    w.box(0, 0.47, 0, 0.87, 0.83, 0.45, ink);
    dial(w, sub);
    if (sub === 'G' || sub === 'A')
      w.label(0, 0.32, 0.23, 0.65, 0.055, sub === 'G' ? '−300   0   +300 µA' : '0–0.6 A     0–3 A');
    for (const [i, c] of [
      [-1, ink],
      [0, brass],
      [1, red],
    ])
      button(w, i * 0.21, 0.18, 0.236, 0.05, c);
    return;
  }
  w.box(0, 0.38, 0, 1.2, 0.66, 0.76, enamel);
  feet(w, 0.96, 0.57);
  const large = sub === 'large';
  w.display(-0.18, 0.51, 0.385, 0.57, 0.19, 'V', large ? '0.0' : '0');
  button(w, 0.31, 0.49, 0.39, 0.1, ink);
  w.label(0, 0.682, 0.06, 0.99, 0.15, e.spec, enamel, ink, -Math.PI / 2);
  if (large) button(w, 0.31, 0.25, 0.39, 0.085, ink);
  for (const [i, c] of [
    [-1, ink],
    [0, red],
    [1, brass],
  ])
    button(w, -0.26 + 0.17 * i, 0.22, 0.39, 0.051, c);
}
function interfaceUnit(w, sub) {
  w.box(0, 0.33, 0, 1.0, 0.55, 0.44, enamel);
  w.display(-0.08, 0.37, 0.225, 0.67, 0.29, sub === 'air' ? 'AIR' : 'DATA', '—');
  button(w, 0.38, 0.35, 0.23, 0.045, teal);
  if (sub === 'logger')
    for (let i = 0; i < 4; i++) w.box(-0.33 + i * 0.21, 0.615, 0, 0.135, 0.025, 0.07, ink);
  if (sub === 'screen') {
    w.box(0, 0.16, -0.25, 0.18, 0.24, 0.08, steel, 0.6);
    w.box(0, 0.025, -0.13, 0.49, 0.05, 0.5, ink);
  }
  if (sub === 'air') for (let i = 0; i < 6; i++) w.box(0.5, 0.22 + i * 0.048, -0.06, 0.012, 0.011, 0.25, ink);
}
const probeColors = {
  temp: '#b4bdb8',
  hot: '#bd7751',
  ph: '#458c90',
  conduct: '#577e80',
  o2: '#7198ad',
  co2: '#5c6774',
  do: '#5e7d8e',
  dco2: '#556d7c',
  orp: '#aaa7a0',
  so2: '#d2ad48',
  rh: '#b6b69f',
};
function sensor(w, sub, e) {
  w.box(-0.3, 0.13, -0.06, 0.6, 0.24, 0.52, teal);
  w.label(-0.3, 0.254, -0.055, 0.5, 0.19, e.name, enamel, ink, -Math.PI / 2);
  w.label(-0.3, 0.254, 0.116, 0.54, 0.108, e.spec, enamel, ink, -Math.PI / 2);
  w.box(-0.3, 0.13, -0.329, 0.235, 0.09, 0.033, ink);
  if (['haze', 'color'].includes(sub)) {
    w.box(0.36, 0.27, 0.12, 0.44, 0.52, 0.42, ink);
    if (sub === 'haze') {
      w.cyl(0.36, 0.55, 0.12, 0.102, 0.102, 0.045, ink);
      w.cyl(0.36, 0.625, 0.12, 0.082, 0.082, 0.14, glass, 0, 0.46);
      w.cyl(0.36, 0.71, 0.12, 0.089, 0.089, 0.046, teal);
    } else {
      w.box(0.36, 0.57, 0.12, 0.12, 0.2, 0.12, glass, 0, 0.4);
      const lid = w.box(0.36, 0.66, -0.065, 0.39, 0.035, 0.3, enamel);
      lid.rotation.x = -1.28;
    }
  } else if (sub === 'pressure') {
    w.cyl(0.23, 0.14, 0, 0.135, 0.155, 0.24, steel, 0.65);
    w.bar([0.23, 0.22, 0.02], [0.23, 0.29, 0.34], 0.035, brass, 0.5);
    w.wire(
      [
        [0.23, 0.29, 0.34],
        [0.4, 0.14, 0.51],
        [0.52, 0.04, 0.7],
      ],
      0.028,
      glass,
    );
  } else if (sub === 'current') {
    for (const [x, c] of [
      [-0.44, ink],
      [-0.17, red],
    ]) {
      w.bar([x, 0.13, 0.19], [x, 0.13, 0.29], 0.057, c);
      w.bar([x, 0.13, 0.27], [x, 0.13, 0.297], 0.025, brass, 0.7);
      w.bar([x, 0.13, 0.294], [x, 0.13, 0.3], 0.014, ink);
    }
  } else if (sub === 'voltage') {
    for (const [i, c] of [
      [-1, ink],
      [1, red],
    ]) {
      w.wire(
        [
          [-0.21 + i * 0.13, 0.155, 0.18],
          [0.1 + i * 0.14, 0.04, 0.5],
          [0.44 + i * 0.2, 0.045, 0.6],
        ],
        0.018,
        c,
      );
      w.bar([0.44 + i * 0.2, 0.045, 0.6], [0.51 + i * 0.21, 0.045, 0.85], 0.037, c);
      w.bar([0.51 + i * 0.21, 0.045, 0.85], [0.54 + i * 0.22, 0.045, 0.95], 0.013, steel);
    }
  } else {
    const x = 0.29;
    const gas = ['o2', 'co2', 'so2', 'rh'].includes(sub),
      r = gas ? 0.095 : 0.055;
    w.wire(
      [
        [-0.01, 0.15, -0.02],
        [0.05, 0.043, -0.29],
        [0.41, 0.045, -0.32],
        [x, 0.1, -0.12],
      ],
      0.016,
      ink,
    );
    w.bar([x, 0.09, -0.12], [x, 0.09, 0.21], r * 1.3, probeColors[sub] ?? ink);
    const narrow = sub === 'temp' || sub === 'hot';
    w.bar(
      [x, 0.09, 0.21],
      [x, 0.09, gas ? 0.52 : 0.87],
      narrow ? r * 0.38 : r,
      gas ? enamel : sub === 'ph' ? glass : steel,
      gas ? 0 : 0.65,
    );
    if (gas)
      for (let i = 0; i < 4; i++)
        w.bar([x - r * 0.72, 0.104 + i * 0.022, 0.515], [x + r * 0.72, 0.104 + i * 0.022, 0.515], 0.006, ink);
    else if (sub === 'ph') w.ball(x, 0.09, 0.87, 0.048, glass);
    else if (sub === 'conduct')
      for (const off of [-0.028, 0.028]) w.bar([x + off, 0.09, 0.86], [x + off, 0.09, 0.93], 0.009, ink);
    if (sub === 'do' || sub === 'dco2') {
      w.bar([x, 0.09, 0.76], [x, 0.09, 0.91], sub === 'do' ? 0.073 : 0.062, ink);
      w.bar([x, 0.09, 0.909], [x, 0.09, 0.915], 0.044, sub === 'do' ? '#adb9b6' : '#d9d2bc');
    }
    if (sub === 'orp') w.bar([x, 0.09, 0.864], [x, 0.09, 0.921], 0.015, steel, 0.87);
    if (sub === 'hot') w.ball(x, 0.09, 0.875, 0.024, brass, 0.72);
    if (sub === 'rh') for (const y of [0.09, 0.115, 0.14]) w.box(x, y, 0.403, 0.17, 0.008, 0.16, ink);
    if (sub === 'co2') w.box(x, 0.1, 0.355, 0.23, 0.18, 0.28, '#647881');
    if (sub === 'so2') w.bar([x, 0.09, 0.496], [x, 0.09, 0.534], 0.113, brass, 0.65);
  }
}
function analyzer(w, sub, e) {
  if (sub === 'penPh') {
    w.box(0, 0.55, 0, 0.24, 0.65, 0.17, teal);
    w.display(0, 0.64, 0.088, 0.19, 0.15, 'pH');
    button(w, 0, 0.46, 0.09, 0.035, ink);
    w.cyl(0, 0.157, 0, 0.056, 0.052, 0.2, glass, 0, 0.6);
    w.ball(0, 0.065, 0, 0.044, glass);
    for (const x of [-0.068, 0.068]) w.box(x, 0.129, 0, 0.017, 0.188, 0.085, teal);
    return;
  }
  if (['ph', 'conduct'].includes(sub)) {
    w.box(-0.2, 0.17, 0, 0.83, 0.31, 0.69, enamel);
    w.display(-0.23, 0.333, -0.04, 0.54, 0.242, sub === 'ph' ? 'pH' : 'mS/cm', '—', -Math.PI / 2);
    w.cyl(0.42, 0.66, -0.17, 0.025, 0.025, 1.22, steel, 0.8);
    w.cyl(0.42, 0.06, -0.17, 0.17, 0.2, 0.1, ink);
    w.bar([0.42, 1.09, -0.17], [0.42, 1.09, 0.22], 0.032, teal);
    w.cyl(0.42, 0.79, 0.22, 0.052, 0.044, 0.65, ink);
    if (sub === 'ph') w.ball(0.42, 0.456, 0.22, 0.044, glass);
    else for (const x of [0.397, 0.443]) w.cyl(x, 0.426, 0.22, 0.012, 0.012, 0.089, steel, 0.65);
    w.wire(
      [
        [0.42, 1.1, 0.22],
        [0.38, 1.26, -0.12],
        [0.13, 0.56, -0.3],
        [-0.13, 0.32, -0.29],
      ],
      0.019,
      ink,
    );
    return;
  }
  if (['tds', 'gas', 'air', 'do'].includes(sub)) {
    const pen = sub === 'tds',
      width = pen ? 0.23 : 0.49;
    w.box(0, 0.37, 0, width, 0.7, 0.2, sub === 'gas' ? '#d39e43' : teal);
    w.display(0, 0.47, 0.106, width * 0.78, 0.16, sub.toUpperCase());
    button(w, 0, 0.25, 0.107, 0.041, ink);
    if (pen) {
      for (const x of [-0.052, 0.052]) w.bar([x, 0.025, 0], [x, -0.095, 0], 0.016, steel);
    } else if (sub === 'do') {
      w.wire(
        [
          [0, 0.71, 0],
          [0.17, 0.84, -0.04],
          [0.3, 0.5, 0.09],
        ],
        0.016,
        ink,
      );
      w.cyl(0.3, 0.3, 0.09, 0.041, 0.055, 0.42, steel);
    } else for (let i = 0; i < 5; i++) w.box(-0.15 + i * 0.075, 0.645, 0.105, 0.025, 0.071, 0.007, ink);
    return;
  }
  if (sub === 'hplc') {
    for (let i = 0; i < 4; i++) {
      w.box(0, 0.17 + i * 0.28, 0, 0.96, 0.255, 0.64, enamel);
      w.display(-0.16, 0.19 + i * 0.28, 0.325, 0.35, 0.11, '', '—');
      button(w, 0.29, 0.19 + i * 0.28, 0.332, 0.039, teal);
    }
    for (const x of [-0.27, 0, 0.27]) {
      w.cyl(x, 1.28, -0.04, 0.106, 0.106, 0.28, glass, 0, 0.34);
      w.cyl(x, 1.45, -0.04, 0.071, 0.071, 0.065, teal);
      w.wire(
        [
          [x, 1.48, -0.04],
          [x + 0.06, 1.52, 0.26],
          [x + 0.12, 1.04, 0.345],
        ],
        0.009,
        steel,
      );
    }
    return;
  }
  w.box(0, 0.37, 0, 1.4, 0.63, 0.85, enamel);
  feet(w, 1.12, 0.62);
  w.display(0.34, 0.45, 0.43, 0.52, 0.18, '', '—');
  button(w, 0.51, 0.22, 0.436, 0.051, teal);
  if (sub === 'uv') {
    w.box(-0.3, 0.714, 0, 0.59, 0.059, 0.61, ink);
    w.box(-0.3, 0.753, 0.16, 0.29, 0.034, 0.07, steel);
  }
  if (sub === 'ir') {
    w.cyl(-0.3, 0.71, 0, 0.21, 0.21, 0.075, steel, 0.75);
    w.bar([-0.48, 0.69, -0.12], [-0.48, 1.01, -0.12], 0.045, ink);
    w.bar([-0.48, 1.01, -0.12], [-0.29, 1.01, 0], 0.038, ink);
    w.cyl(-0.29, 0.94, 0, 0.035, 0.04, 0.16, steel);
  }
  if (sub === 'aa') {
    w.box(-0.28, 0.72, 0, 0.55, 0.07, 0.6, ink);
    for (const x of [-0.54, -0.02]) w.box(x, 1.01, -0.18, 0.055, 0.62, 0.08, steel);
    w.box(-0.28, 1.33, -0.05, 0.65, 0.09, 0.46, ink);
    w.cyl(-0.28, 1.48, -0.08, 0.075, 0.13, 0.22, steel);
  }
  if (sub === 'gc') {
    w.box(-0.29, 0.37, 0.438, 0.63, 0.46, 0.038, ink);
    w.box(-0.29, 0.37, 0.465, 0.54, 0.36, 0.024, enamel);
    for (const x of [-0.42, -0.16]) w.cyl(x, 0.78, 0, 0.052, 0.079, 0.18, steel, 0.6);
  }
  if (sub === 'cod' || sub === 'soil') {
    for (let i = 0; i < 6; i++)
      w.cyl(-0.49 + (i % 3) * 0.17, 0.71, Math.floor(i / 3) * 0.18 - 0.12, 0.056, 0.056, 0.02, ink);
    w.box(-0.3, 0.96, -0.29, 0.61, 0.5, 0.035, sub === 'soil' ? '#6b8451' : teal);
  }
}
function demo(w, sub, e) {
  w.box(0, 0.07, 0, 1.45, 0.14, 0.81, ink);
  if (sub === 'car') {
    for (const x of [-0.5, 0.5])
      for (const z of [-0.38, 0.38]) w.bar([x, 0.09, z - 0.045], [x, 0.09, z + 0.045], 0.19, ink);
  }
  if (['fuel', 'car'].includes(sub)) {
    for (let i = 0; i < 8; i++)
      w.box(-0.19 + i * 0.05, 0.386, 0, 0.035, 0.4, 0.36, i % 2 === 0 ? steel : teal);
    for (const x of [-0.23, 0.215]) {
      w.box(x, 0.38, 0, 0.053, 0.48, 0.43, ink);
      w.cyl(x, 0.662, 0, 0.034, 0.034, 0.11, brass);
    }
  } else if (sub === 'calorimeter') {
    w.cyl(0, 0.43, 0, 0.3, 0.31, 0.57, steel, 0.5);
    w.cyl(0, 0.736, 0, 0.32, 0.32, 0.054, ink);
    w.cyl(-0.085, 0.966, 0, 0.017, 0.017, 0.48, glass);
    w.bar([0.1, 0.73, 0.01], [0.1, 1.07, 0.01], 0.013, steel);
  } else if (sub === 'cell') {
    for (const [x, c] of [
      [-0.32, '#ae7050'],
      [0.32, steel],
    ]) {
      vessel(w, x, 0);
      w.box(x, 0.53, 0, 0.095, 0.61, 0.037, c, 0.64);
    }
    w.wire(
      [
        [-0.25, 0.36, 0.08],
        [-0.24, 0.78, 0.08],
        [0.24, 0.78, 0.08],
        [0.25, 0.36, 0.08],
      ],
      0.035,
      glass,
    );
  } else if (sub === 'counter') {
    w.cyl(-0.34, 0.83, 0, 0.027, 0.027, 1.41, steel);
    w.bar([-0.34, 0.92, 0], [0.19, 0.92, 0], 0.032, steel);
    w.box(0.19, 0.9, 0, 0.27, 0.1, 0.18, teal);
    vessel(w, 0.19, 0.03, 0.16, 0.28);
  } else if (sub === 'gap') {
    for (const x of [-0.21, 0.21]) w.cyl(x, 0.66, 0, 0.15, 0.15, 1.03, glass, 0, 0.28);
    w.box(0, 0.62, 0, 0.085, 0.06, 0.29, teal);
    for (let i = 0; i < 7; i++)
      w.ball(-0.21 + Math.cos(i) * 0.08, 0.23 + i * 0.077, Math.sin(i) * 0.08, 0.057, i % 2 ? teal : brass);
  } else if (sub === 'light') {
    w.box(-0.3, 0.45, 0, 0.58, 0.58, 0.49, teal);
    w.bar([-0.02, 0.45, 0], [0.15, 0.45, 0], 0.093, steel);
    vessel(w, 0.31, 0, 0.074, 0.63);
  } else if (sub === 'discharge') {
    w.cyl(0, 0.47, 0, 0.35, 0.35, 0.59, glass, 0, 0.22);
    w.cyl(0, 0.79, 0, 0.36, 0.36, 0.062, teal);
    for (const x of [-0.18, 0.18]) w.bar([x, 0.17, 0], [x * 0.23, 0.5, 0], 0.019, steel);
  } else {
    const mini = sub === 'microconduct';
    vessel(w, -0.17, 0, mini ? 0.105 : 0.21, mini ? 0.2 : 0.43);
    for (const x of [-0.22, -0.12]) w.bar([x, 0.22, 0], [x, 0.64, 0], 0.018, steel);
    w.box(0.36, 0.34, -0.06, 0.37, 0.41, 0.26, enamel);
    w.display(0.36, 0.39, 0.077, 0.27, 0.13, 'mS/cm');
    w.ball(0.36, 0.59, -0.05, 0.041, '#9bcb60');
  }
  w.label(0, 0.074, 0.411, 1.1, 0.082, e.name, '#e6e5d5');
}
const builders = { scale, hand, electric, interface: interfaceUnit, sensor, analyzer, demo };
function buildInstrument(w, design, entry) {
  builders[design.shape](w, design.sub, entry);
}

  return {
    buildInstrument: buildInstrument
  };
})();
  var buildInstrument = __m.buildInstrument;

var __m = (function () {
/* ===== meter-models.js ===== */


const atom = {
  carbon: '#48606a',
  hydrogen: '#e4e7e2',
  oxygen: '#bb5148',
  chloride: '#78a165',
  sodium: '#9984ac',
};
function distance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}
function network(w, nodes, edges, radius = 0.07, color = atom.carbon) {
  for (const [a, b] of edges) w.bar(nodes[a], nodes[b], radius * 0.32, steel, 0.36);
  nodes.forEach((p, i) => w.ball(...p, radius, typeof color === 'function' ? color(i) : color));
}
function pairsAt(nodes, length, tolerance = 0.006) {
  const edges = [];
  for (let i = 0; i < nodes.length; i++)
    for (let j = i + 1; j < nodes.length; j++)
      if (Math.abs(distance(nodes[i], nodes[j]) - length) < tolerance) edges.push([i, j]);
  return edges;
}
function molecule(w, type) {
  const h = 1 / Math.sqrt(3),
    tetra = [
      [h, h, h],
      [h, -h, -h],
      [-h, h, -h],
      [-h, -h, h],
    ];
  const dirs =
    type === 'water'
      ? [
          [Math.sin(0.912), Math.cos(0.912), 0],
          [-Math.sin(0.912), Math.cos(0.912), 0],
        ]
      : type === 'vsepr'
        ? [
            [0, 1, 0],
            [0, -1, 0],
            [1, 0, 0],
            [-0.5, 0, 0.866],
            [-0.5, 0, -0.866],
          ]
        : tetra;
  const center = [0, 0.9, 0];
  w.ball(...center, type === 'space' ? 0.48 : 0.17, type === 'water' ? atom.oxygen : atom.carbon);
  for (const dir of dirs) {
    const p = dir.map((v, i) => v * (type === 'space' ? 0.5 : 0.65) + center[i]);
    w.bar(center, p, 0.041, steel);
    w.ball(...p, type === 'space' ? 0.36 : 0.13, type === 'vsepr' ? teal : atom.hydrogen);
  }
}
function orbital(w, type) {
  const y = 0.72;
  const lobe = (x, cy, z, dir, size, color) => {
    const m = w.ball(x, cy, z, 0.27, color);
    m.scale.set(0.74, size, 0.74);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize());
  };
  if (type === 'hybrid') {
    for (const v of [
      [1, 1, 1],
      [1, -1, -1],
      [-1, 1, -1],
      [-1, -1, 1],
    ]) {
      const dir = new THREE.Vector3(...v).normalize();
      lobe(0.33 * dir.x, y + 0.33 * dir.y, 0.33 * dir.z, v, 1.4, teal);
      w.ball(-0.07 * dir.x, y - 0.07 * dir.y, -0.07 * dir.z, 0.089, '#b3c9c7');
    }
  } else if (type === 'overlap') {
    for (const x of [-0.42, 0.42]) {
      lobe(x * 0.48, y, 0, [1, 0, 0], 1.02, teal);
      lobe(x * 1.55, y, 0, [1, 0, 0], 1.07, red);
      w.ball(x, y, 0, 0.057, ink);
    }
  } else {
    lobe(0, y + 0.28, 0, [0, 1, 0], 1.12, teal);
    lobe(0, y - 0.28, 0, [0, 1, 0], 1.12, red);
    w.ball(0, y, 0, 0.061, ink);
  }
}
function fullerene(w) {
  const phi = (1 + Math.sqrt(5)) / 2,
    nodes = [];
  for (const a of [-1, 1]) for (const b of [-phi, phi]) nodes.push([0, a, b], [a, b, 0], [b, 0, a]);
  const edges = pairsAt(nodes, 2),
    trunc = [];
  for (const [i, j] of edges)
    for (const [a, b] of [
      [i, j],
      [j, i],
    ])
      trunc.push(nodes[a].map((v, k) => (2 * v + nodes[b][k]) * 0.162));
  network(w, trunc, pairsAt(trunc, 0.324), 0.063);
}
function hexGrid(w, type) {
  const wrap = type === 'nanotube',
    layers = type === 'graphite' ? 2 : 1,
    side = 0.19,
    pitch = Math.sqrt(3) * side;
  for (let k = 0; k < layers; k++) {
    const points = new Map(),
      edges = new Set();
    function node(x, z) {
      // Wrap an integer number of honeycomb periods around a cylindrical surface.
      if (wrap) x = ((x % (pitch * 4)) + pitch * 4) % (pitch * 4);
      const key = Math.round(x * 1e5) + ',' + Math.round(z * 1e5);
      if (!points.has(key)) {
        const p = wrap
          ? [
              0.34 * Math.cos((2 * Math.PI * x) / (pitch * 4)),
              z,
              0.34 * Math.sin((2 * Math.PI * x) / (pitch * 4)),
            ]
          : [x + k * 0.08, k * 0.25, z];
        points.set(key, { id: points.size, p });
      }
      return points.get(key).id;
    }
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < (wrap ? 4 : 3); col++) {
        const ring = [];
        for (let j = 0; j < 6; j++) {
          const theta = Math.PI / 6 + (j * Math.PI) / 3;
          ring.push(
            node(
              (col + 0.5 * (row % 2)) * pitch + side * Math.cos(theta),
              row * 1.5 * side + side * Math.sin(theta),
            ),
          );
        }
        for (let j = 0; j < 6; j++) edges.add([ring[j], ring[(j + 1) % 6]].sort((a, b) => a - b).join(','));
      }
    network(
      w,
      [...points.values()].map((v) => v.p),
      [...edges].map((s) => s.split(',').map(Number)),
      0.044,
    );
  }
}
function lattice(w, type) {
  const p = [],
    step = 0.43;
  if (type === 'salt') {
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) p.push([i * step, j * step, k * step]);
    network(w, p, pairsAt(p, step), 0.13, (i) => (i % 2 ? atom.chloride : atom.sodium));
    return;
  }
  if (type === 'diamond') {
    const points = new Map(),
      cell = 0.68;
    for (let x = 0; x < 2; x++)
      for (let y = 0; y < 2; y++)
        for (let z = 0; z < 2; z++)
          for (const f of [
            [0, 0, 0],
            [0, 0.5, 0.5],
            [0.5, 0, 0.5],
            [0.5, 0.5, 0],
          ])
            for (const d of [0, 0.25]) {
              const v = [f[0] + x + d, f[1] + y + d, f[2] + z + d];
              if (v.some((c) => c > 1.5)) continue;
              points.set(
                v.join(','),
                v.map((c) => c * cell),
              );
            }
    const nodes = [...points.values()];
    network(w, nodes, pairsAt(nodes, (Math.sqrt(3) * cell) / 4), 0.057);
    return;
  }
  for (const x of [0, 1]) for (const y of [0, 1]) for (const z of [0, 1]) p.push([x, y, z]);
  p.push([0.5, 0.5, 0], [0.5, 0.5, 1], [0, 0.5, 0.5], [1, 0.5, 0.5], [0.5, 0, 0.5], [0.5, 1, 0.5]);
  if (type === 'fcc') {
    network(w, p, pairsAt(p, Math.SQRT1_2), 0.18, brass);
    return;
  }
  for (const [x, y, z] of p) {
    const d = [x === 0.5 ? 1 : -1, y === 0.5 ? 1 : -1, z === 0.5 ? 1 : -1],
      a = [x, y, z];
    for (const sign of [-1, 1]) {
      const b = a.map((v, i) => v + sign * 0.105 * d[i]);
      w.bar(a, b, 0.023, steel);
      w.ball(...b, 0.069, atom.oxygen);
    }
    w.ball(...a, 0.072, atom.carbon);
  }
}
const tableRows = [
  ['H', ...Array(16).fill(''), 'He'],
  ['Li', 'Be', ...Array(10).fill(''), 'B', 'C', 'N', 'O', 'F', 'Ne'],
  ['Na', 'Mg', ...Array(10).fill(''), 'Al', 'Si', 'P', 'S', 'Cl', 'Ar'],
  'K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr'.split(' '),
  'Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe'.split(' '),
  'Cs Ba La Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn'.split(' '),
  'Fr Ra Ac Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' '),
  ['', '', '', ...'Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu'.split(' ')],
  ['', '', '', ...'Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr'.split(' ')],
];
function table(w) {
  w.box(0, 0.76, 0, 2.12, 1.34, 0.041, ink);
  for (const x of [-0.78, 0.78]) {
    w.box(x, 0.08, 0, 0.044, 0.16, 0.04, steel);
    w.box(x, 0.025, 0, 0.2, 0.05, 0.32, steel);
  }
  w.panel(0, 0.76, 0.024, 2.05, 1.28, (c, W, H) => {
    c.fillStyle = '#eeeedd';
    c.fillRect(0, 0, W, H);
    const dx = W / 18,
      dy = H / 9;
    c.font = 'bold ' + Math.round(dx * 0.58) + 'px Arial';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    tableRows.forEach((r, y) =>
      r.forEach((s, x) => {
        if (!s) return;
        c.fillStyle = y > 6 ? '#d7c9af' : x < 2 ? '#c4d9c8' : x < 12 ? '#e3d6ac' : '#c4d2dd';
        c.fillRect(x * dx + 1, y * dy + 1, dx - 2, dy - 2);
        c.fillStyle = '#263b38';
        c.fillText(s, (x + 0.5) * dx, (y + 0.5) * dy);
      }),
    );
  });
}
function plant(w, type) {
  w.box(0, 0.065, 0, 1.35, 0.13, 0.72, '#555d59');
  const colors = { blast: '#816856', roaster: '#9a694e', contact: '#577770', ammonia: '#657686' },
    c = colors[type];
  if (type === 'blast') {
    w.cyl(-0.12, 0.39, 0, 0.34, 0.24, 0.52, c, 0.42);
    w.cyl(-0.12, 0.81, 0, 0.32, 0.34, 0.34, c, 0.42);
    w.cyl(-0.12, 1.24, 0, 0.16, 0.32, 0.54, c, 0.45);
    w.cyl(-0.12, 1.56, 0, 0.12, 0.16, 0.1, ink);
    for (const x of [-0.46, 0.22])
      w.wire(
        [
          [x, 0.19, 0.14],
          [x, 0.47, 0.14],
          [x * 0.6, 0.55, 0.04],
        ],
        0.041,
        steel,
      );
  } else {
    const narrow = type === 'ammonia';
    const radius = narrow ? 0.195 : 0.29;
    w.cyl(-0.17, 0.85, 0, radius, radius, 1.32, c, 0.5);
    w.cyl(-0.17, 1.57, 0, radius * 0.4, radius, 0.13, c, 0.55);
    for (let i = 0; i < (narrow ? 6 : 4); i++) {
      const y = 0.3 + i * (narrow ? 0.216 : 0.315);
      w.cyl(-0.17, y, 0, radius * 1.05, radius * 1.05, 0.026, steel, 0.64);
      w.box(-0.17, y + 0.062, radius * 0.99, 0.14, 0.07, 0.014, brass);
    }
    if (type === 'roaster') {
      w.cyl(0.4, 0.91, 0, 0.165, 0.035, 0.35, c);
      w.cyl(0.4, 1.21, 0, 0.165, 0.165, 0.26, c);
    } else {
      w.cyl(0.4, 0.78, 0, 0.108, 0.108, 0.71, steel, 0.6);
    }
    w.wire(
      [
        [-0.17, 1.66, 0],
        [-0.17, 1.74, -0.05],
        [0.4, 1.66, -0.05],
        [0.4, 1.12, 0],
      ],
      0.043,
      steel,
    );
  }
}
const samples = {
  crystal: [
    ['石英', '#d9d7c6'],
    ['方解石', '#e4d0aa'],
    ['明矾', '#b8d5d9'],
  ],
  amorphous: [
    ['玻璃', '#a9c9bf'],
    ['松香', '#b68d44'],
    ['沥青', '#383a38'],
  ],
  ore: [
    ['黄铁矿', '#a49153'],
    ['赤铁矿', '#80615e'],
    ['磁铁矿', '#565c60'],
  ],
  rock: [
    ['石英', '#d8d7c6'],
    ['方解石', '#dcd1ae'],
    ['石膏', '#d6d4c9'],
  ],
  metals: [
    ['铜矿石', '#5b7e65'],
    ['铜', '#af7555'],
    ['黄铜', '#b29a5d'],
  ],
  inorganic: [
    ['玻璃', '#a6c4c0'],
    ['陶瓷', '#d7d2ba'],
    ['碳化硅', '#5a6263'],
  ],
  polymer: [
    ['纤维', '#d6d8ce'],
    ['颗粒', '#8ba59c'],
    ['薄膜', '#d6d2a7'],
  ],
  advanced: [
    ['复合板', '#4e5a58'],
    ['泡沫铝', '#a7aea9'],
    ['陶瓷件', '#e6dac3'],
  ],
  fractions: [
    ['轻质馏分', '#e3c77d'],
    ['中间馏分', '#c29451'],
    ['重质馏分', '#87623b'],
  ],
};
function specimen(w, type) {
  w.box(0, 0.07, 0, 1.63, 0.14, 0.76, '#886f55');
  w.box(0, 0.15, 0, 1.56, 0.025, 0.7, '#445c53');
  for (const x of [-0.26, 0.26]) w.box(x, 0.205, 0, 0.022, 0.1, 0.7, '#b1a487');
  samples[type].forEach(([name, c], i) => {
    const x = (i - 1) * 0.52;
    if (type === 'fractions') {
      w.cyl(x, 0.33, 0, 0.105, 0.108, 0.32, glass, 0, 0.25);
      w.cyl(x, 0.278, 0, 0.099, 0.099, 0.203, c, 0, 0.9);
      w.cyl(x, 0.507, 0, 0.076, 0.076, 0.065, ink);
    } else if (
      type === 'crystal' ||
      type === 'ore' ||
      type === 'rock' ||
      type === 'amorphous' ||
      (type === 'metals' && i === 0)
    ) {
      const geo =
        type === 'crystal'
          ? new THREE.CylinderGeometry(0.038, 0.147, 0.32, 6)
          : i === 0 && type === 'ore'
            ? new THREE.BoxGeometry(0.214, 0.227, 0.218)
            : new THREE.DodecahedronGeometry(0.165, 0);
      const piece = w.part(geo, c, x, 0.32, 0, type === 'ore' ? 0.48 : 0.04);
      piece.rotation.y = 0.32 + i * 0.65;
      piece.rotation.z = 0.11 * i;
      if (type === 'crystal') w.cyl(x + 0.1, 0.29, 0.045, 0.026, 0.068, 0.22, c, 0, 1, 6);
    } else if (type === 'polymer' && i === 0) {
      for (let j = 0; j < 7; j++)
        w.bar([x - 0.14, 0.2 + j * 0.008, -0.14], [x + 0.12, 0.2 + j * 0.008, 0.13], 0.009, c);
    } else if (type === 'polymer' && i === 1) {
      for (let j = 0; j < 8; j++)
        w.ball(x + Math.sin(j * 4) * 0.1, 0.21 + (j % 3) * 0.026, Math.cos(j * 2) * 0.11, 0.043, c);
    } else {
      for (let j = 0; j < (i === 2 ? 3 : 1); j++)
        w.box(x + j * 0.012, 0.195 + j * 0.038, 0, 0.27, 0.042, 0.29, c, type === 'metals' ? 0.7 : 0.15);
    }
    w.label(x, 0.168, 0.257, 0.4, 0.095, name, '#eee8d7', ink, -Math.PI / 2);
  });
}
function buildTeachingModel(w, design) {
  const { shape, sub } = design;
  if (shape === 'plant') return plant(w, sub);
  if (shape === 'specimen') return specimen(w, sub);
  if (sub === 'periodic') return table(w);
  if (sub === 'c60') return fullerene(w);
  if (['nanotube', 'graphene', 'graphite'].includes(sub)) return hexGrid(w, sub);
  if (['fcc', 'salt', 'diamond', 'dryice'].includes(sub)) return lattice(w, sub);
  if (['orbital', 'overlap', 'hybrid'].includes(sub)) return orbital(w, sub);
  return molecule(w, sub);
}

  return {
    buildTeachingModel: buildTeachingModel
  };
})();
  var buildTeachingModel = __m.buildTeachingModel;

var __m = (function () {
/* ===== meters.js ===== */




const meterCatalog = {};
const designs = new Map();
function entries(category, shape, spec, rows, radius = 1, height = 1, material = '金属 / 工程塑料') {
  for (const [id, name, sub, description, aliases = [], operation, range] of rows) {
    meterCatalog[id] = {
      name,
      category,
      spec: range ?? spec,
      material,
      description,
      aliases,
      capacity: 0,
      radius,
      height,
      operation: operation ?? 'inspect',
    };
    designs.set(id, { shape, sub });
  }
}
entries(
  '称量器材',
  'scale',
  '天平',
  [
    [
      'beamBalance',
      '托盘天平',
      'beam',
      '等臂横梁连接左右托盘，游码沿标尺移动。',
      ['机械天平'],
      'mass',
      '双盘 / 游码',
    ],
    [
      'digitalBalance',
      '电子天平',
      'digital',
      '圆形秤盘下方的传感器将负载转换为质量读数。',
      [],
      'mass',
      '敞盘式',
    ],
    [
      'analyticalBalance',
      '分析天平',
      'shield',
      '玻璃防风罩围住小秤盘，可减少空气流动对称量的影响。',
      ['电子分析天平'],
      'mass',
      '带防风罩',
    ],
    ['balanceWeights', '成套砝码', 'weights', '不同标称质量的砝码按尺寸存放于盒内。', ['砝码盒']],
  ],
  1.06,
  1.06,
);
entries(
  '测量器材',
  'hand',
  '手持式',
  [
    [
      'thermoRed',
      '红液温度计',
      'red',
      '可从细管中有色液柱的顶端读取温度。',
      ['酒精温度计'],
      'temperature',
      '玻璃液柱',
    ],
    [
      'thermoHg',
      '水银温度计',
      'mercury',
      '玻璃泡连通毛细管，银色液柱与温度标尺平行。',
      [],
      'temperature',
      '玻璃液柱',
    ],
    [
      'thermoDigital',
      '数字温度计',
      'thermometer',
      '探针连接数字显示表头。',
      ['数字测温计'],
      'temperature',
      '探针式',
    ],
    ['stopwatch', '电子秒表', 'watch', '按钮控制计时，显示屏显示经过的秒数。', ['秒表'], 'timer'],
    ['ruler', '直尺', 'ruler', '刻度自零点等距排列，可观察毫米分度。', ['刻度尺']],
    ['vernier', '游标卡尺', 'caliper', '滑动游标靠近固定量爪，主尺与游标共同读数。', []],
    [
      'multimeter',
      '多用电表',
      'multimeter',
      '旋转选择盘和带绝缘护套的红黑表笔用于切换测量功能。',
      ['万用表'],
    ],
  ],
  0.84,
  1.36,
);
entries(
  '电学仪器',
  'electric',
  '演示式',
  [
    ['ammeter', '直流电流表', 'A', '表盘以安培标记，接线柱在外壳下方。', ['电流表']],
    ['voltmeter', '直流电压表', 'V', '刻度盘配多个量程接线柱。', ['电压表']],
    ['galvanometer', '灵敏电流计', 'G', '表针零位在中央，两侧可观察相反方向的偏转。', []],
    ['demoMeter', '演示电流电压表', 'A/V', '大刻度弧和指针便于展示电学读数。', []],
    ['studentPower', '学生电源', 'small', '接线端子配档位旋钮，提供教学低压电源。', []],
    ['teachingPower', '教学电源', 'large', '两个调节旋钮及交直流接线端区位于面板。', []],
  ],
  1.03,
  1,
);
entries(
  '传感与采集',
  'interface',
  '数字接口',
  [
    ['collector', '数据采集器', 'logger', '多个传感器插口连接到带显示屏的数据记录器。', ['数字实验采集器']],
    ['displayModule', '数据显示模块', 'screen', '支脚将波形与读数面板支起。', []],
    ['labMonitor', '室内环境监测系统', 'air', '通风孔附近的传感元件与多参数显示屏连接。', []],
  ],
  0.96,
  1.02,
);
entries(
  '传感与采集',
  'sensor',
  '接口式探头',
  [
    ['tempSensor', '温度传感器', 'temp', '不锈钢探杆通过导线连接接口模块。', [], 'temperature'],
    ['hotSensor', '高温传感器', 'hot', '耐热外壳保护长热电偶测量端。', [], 'temperature'],
    ['conductSensor', '电导率传感器', 'conduct', '探头下端的电极间液体参与电导测量。', [], 'conductivity'],
    ['o2Sensor', '氧气传感器', 'o2', '带透气端面的气体探头连接信号调理模块。', []],
    ['co2Sensor', '二氧化碳传感器', 'co2', '带光学气室和扩散孔的探头用来检测二氧化碳。', []],
    ['pressureSensor', '相对压强传感器', 'pressure', '软管接头将气体引至压力芯片。', ['气体压强传感器']],
    ['hazeSensor', '浑浊度传感器', 'haze', '避光测量槽将样品置于发光端和接收端之间。', []],
    ['rhSensor', '相对湿度传感器', 'rh', '通气栅格保护感湿元件。', []],
    ['doSensor', '溶解氧传感器', 'do', '浸入式探头底端的膜帽接触水样。', []],
    ['dco2Sensor', '溶解二氧化碳传感器', 'dco2', '圆柱探头配膜端和电缆。', []],
    ['pHSensor', 'pH传感器', 'ph', '玻璃敏感膜位于电极底端。', ['pH 传感器'], 'ph'],
    ['colorSensor', '色度传感器', 'color', '透光比色槽与遮光盖限定光程。', []],
    ['voltageSensor', '电压传感器', 'voltage', '两个绝缘测试夹连接电压测量模块。', []],
    ['currentSensor', '电流传感器', 'current', '接口模块具有电流输入和输出接线柱。', []],
    ['orpSensor', '氧化还原传感器', 'orp', '金属指示电极与参比系统构成探头。', []],
    ['so2Sensor', '二氧化硫传感器', 'so2', '带扩散网的电化学感测头接收气样。', []],
  ],
  0.82,
  1.1,
);
entries(
  '检测与分析',
  'analyzer',
  '教学仪器模型',
  [
    ['pHMeter', 'pH计', 'ph', '电极夹持臂固定复合电极，表头显示选中水样的 pH。', ['酸度计', 'pH 计'], 'ph'],
    ['conductMeter', '电导率仪', 'conduct', '测量电极连接台式电导率表。', [], 'conductivity'],
    ['oxygenMeter', '溶解氧测定仪', 'do', '手持仪连接带膜盖的溶解氧探头。', []],
    ['tdsMeter', '总溶解固体检测仪', 'tds', '笔式检测仪的金属电极位于底部保护套中。', ['TDS仪']],
    ['codMeter', '化学需氧量测定仪', 'cod', '带盖消解位与比色读数区布置在机身上。', ['COD测定仪']],
    ['soilAnalyzer', '土壤成分分析仪', 'soil', '便携分析箱内配置比色槽、样品位和读数面板。', []],
    ['airAnalyzer', '空气质量检测仪', 'air', '通风孔与多参数显示窗安装于便携外壳上。', []],
    ['gasDetector', '手持气体检测仪', 'gas', '扩散式进气孔与报警灯位于仪器上部。', []],
    ['uvSpect', '紫外可见分光光度计', 'uv', '带盖样品室固定比色皿，另一侧为操作与显示面板。', ['分光光度计']],
    ['irSpect', '红外光谱仪', 'ir', '光学仓旁设样品台与压头，可观察外部结构。', []],
    ['aaSpect', '原子吸收光谱仪', 'aa', '可观察光源舱、样品区和排气罩的相对位置。', []],
    ['gc', '气相色谱仪', 'gc', '前开式柱箱上设进样口和检测器接口。', []],
    ['hplc', '液相色谱仪', 'hplc', '储液瓶、输液泵、色谱柱和检测模块沿机身分层布置。', []],
  ],
  1.2,
  1.47,
);
entries(
  '实验演示装置',
  'demo',
  '教学装置',
  [
    ['dischargeDemo', '放电反应实验仪', 'discharge', '透明观察罩内可见相对的电极和绝缘支座。', []],
    ['heatMeter', '中和热测定仪', 'calorimeter', '带盖保温杯通过杯盖上的孔安放温度计与搅拌杆。', ['量热计']],
    ['galvanic', '原电池实验器', 'cell', '双液槽设电极、盐桥和接线端。', []],
    ['fuelCell', '氢燃料电池实验器', 'fuel', '层叠电极板由端板固定，外侧有接线柱。', []],
    ['fuelCar', '燃料电池电动小车', 'car', '车轮、驱动电机和燃料电池堆装在同一底盘上。', []],
    ['conductDemo', '溶液导电演示器', 'conduct', '双电极和指示灯装在带接线端的底座上。', [], 'conductivity'],
    [
      'microConduct',
      '微型溶液导电实验器',
      'microconduct',
      '小样品槽内设成对电极，端部有指示灯。',
      [],
      'conductivity',
    ],
    ['photoDemo', '光化学实验演示器', 'light', '光源与透明样品管分置于遮光外壳内。', []],
    ['titrationSensor', '滴定实验装置', 'counter', '支撑臂承托光电滴数计，落滴路径通过传感器开口。', []],
    ['particleGap', '分子间隔演示器', 'gap', '两个透明刻度腔和可移除的隔板用于课堂观察。', []],
  ],
  1.2,
  1.5,
);
entries(
  '结构模型',
  'structure',
  '教学结构模型',
  [
    [
      'teacherMol',
      '教师用分子结构模型',
      'methane',
      '中心碳原子与四个氢原子呈正四面体排布。',
      ['分子结构模型'],
    ],
    [
      'studentMol',
      '学生用分子结构模型',
      'water',
      '两根化学键在氧原子处成角，展示水分子的折线结构。',
      ['球棍模型'],
    ],
    ['atomOrbital', '原子轨道模型', 'orbital', '两瓣相反相位的叶片表示一个 p 轨道。', []],
    ['overlap', '轨道重叠方式模型', 'overlap', '相邻原子的轨道沿核间轴相接，表示轴向重叠。', []],
    ['spaceFill', '分子空间结构模型', 'space', '球面相互交叠，展示甲烷比例模型的外形。', ['比例模型']],
    ['hybrid', '原子杂化轨道模型', 'hybrid', '四个较大的波瓣沿正四面体方向排布。', []],
    ['vsepr', '价层电子对互斥模型', 'vsepr', '五个电子域沿三角双锥的轴向和赤道方向分布。', []],
    ['metalCrystal', '金属晶体结构模型', 'fcc', '用面心立方晶胞表示一种金属原子堆积。', []],
    ['ionicCrystal', '氯化钠晶体结构模型', 'salt', '两种离子在三个垂直方向交替排列。', ['离子晶体结构模型']],
    ['diamondCrystal', '金刚石结构模型', 'diamond', '四配位碳原子延伸成三维共价网络。', ['共价晶体结构模型']],
    ['molCrystal', '分子晶体结构模型', 'dryice', '线形二氧化碳分子按晶格位置排列。', []],
    [
      'graphiteCrystal',
      '石墨结构模型',
      'graphite',
      '六角网层沿垂直方向堆叠，层内以连杆表现共价键。',
      ['混合型晶体结构模型'],
    ],
    ['graphene', '石墨烯结构模型', 'graphene', '单层碳原子组成六元环蜂窝网。', []],
    ['carbonTube', '碳纳米管结构模型', 'nanotube', '六角蜂窝网卷成圆筒。', []],
    ['fullerene', '碳-60结构模型', 'c60', '六十个碳位点组成截角二十面体笼状结构。', ['C60结构模型']],
    ['periodic', '元素周期表', 'periodic', '按周期与族排列元素符号，镧系与锕系另列在下方。', []],
  ],
  1.08,
  1.64,
  '教学模型用树脂 / 金属',
);
entries(
  '工业教学模型',
  'plant',
  '教学缩比模型',
  [
    ['blastFurnace', '炼铁高炉模型', 'blast', '分段炉身带炉顶装料口与炉缸一侧的风口。', []],
    ['roaster', '沸腾焙烧炉模型', 'roaster', '筒状炉体配气体分布区和分离器。', []],
    ['contactTower', '硫酸接触室模型', 'contact', '层状催化床沿塔体高度排布，侧面有换热管线。', []],
    ['ammoniaTower', '氨合成塔模型', 'ammonia', '细长压力壳和内部床层形成剖面模型。', []],
  ],
  1.12,
  1.84,
  '树脂 / 涂层金属',
);
entries(
  '材料与标本',
  'specimen',
  '分格标本盒',
  [
    ['crystalSpec', '晶体标本', 'crystal', '晶棱和平整晶面显示各标本的外形特征。', []],
    ['amorphous', '非晶体标本', 'amorphous', '玻璃、松香等样品呈不规则断口。', []],
    ['oreSpec', '金属矿物标本', 'ore', '分格陈列黄铁矿、赤铁矿和磁铁矿外观模型。', []],
    ['rockSpec', '非金属矿物标本', 'rock', '分格对比石英、方解石和石膏。', []],
    [
      'metalSamples',
      '金属矿物、金属及合金标本',
      'metals',
      '矿样与金属、合金片并列，以便对比光泽和表面。',
      [],
    ],
    ['inorganic', '无机材料标本', 'inorganic', '分格展示玻璃、陶瓷等无机材料。', ['新型无机非金属材料标本']],
    [
      'polymer',
      '有机高分子材料标本',
      'polymer',
      '纤维束、颗粒和薄膜展示不同高分子制品形态。',
      ['合成有机高分子材料标本'],
    ],
    ['advanced', '新型材料标本', 'advanced', '展示复合材料、泡沫金属与陶瓷件的外观。', []],
    ['fractions', '原油常见馏分标本', 'fractions', '封装样品由浅至深排列，便于观察外观。', []],
  ],
  1.14,
  0.76,
  '木盒 / 教学标本',
);

// Keep existing IDs for saved benches. Same-family models share geometry but carry
// the instrument's own scale, printed nameplate and school-level specification.
function variant(id, source, changes, sub = designs.get(source).sub) {
  meterCatalog[id] = { ...meterCatalog[source], ...changes };
  designs.set(id, { ...designs.get(source), sub });
}
function range(id, min, max, step, unit, grade) {
  meterCatalog[id].measurement = { min, max, step, unit };
  meterCatalog[id].spec = `${min}～${max} ${unit} · 分度 ${step} ${unit}`;
  if (grade) meterCatalog[id].grades = [grade];
}
entries(
  '测量器材',
  'hand',
  '玻璃浮计',
  [
    [
      'heavyHydrometer',
      '比重计',
      'hydrometer',
      '重液用浮计，细柄下端连通加重的玻璃浮泡。示例型号适用于密度等于或高于水的液体。',
      ['密度计', '重液密度计', '浮计'],
      'density',
    ],
    [
      'lightHydrometer',
      '比轻计',
      'hydrometer',
      '轻液用浮计，压载珠使浮计直立。示例型号的标尺覆盖密度等于或低于水的液体。',
      ['密度计', '轻液密度计', '浮计'],
      'density',
    ],
  ],
  0.7,
  1.82,
  '玻璃 / 金属压载珠',
);
range('heavyHydrometer', 1, 1.5, 0.01, 'g/mL');
range('lightHydrometer', 0.7, 1, 0.01, 'g/mL');
variant('beamBalance500', 'beamBalance', { radius: 1.16, height: 1.12 });
variant('digitalBalance1000', 'digitalBalance', { radius: 1.13 });
variant('thermoHgSenior', 'thermoHg', {});
variant(
  'penPH',
  'pHMeter',
  {
    name: '笔式 pH 计',
    aliases: ['pH计', '酸度计'],
    description: '手持笔式表头与玻璃复合电极连为一体，显示水样的 pH。',
  },
  'penPh',
);
meterCatalog.pHMeter.name = '台式 pH 计';
meterCatalog.pHMeter.aliases = ['台式酸度计'];
meterCatalog.analyticalBalance.aliases.push('电子天平');
range('beamBalance', 0, 100, 0.1, 'g');
range('beamBalance500', 0, 500, 0.5, 'g');
range('digitalBalance', 0, 200, 0.01, 'g');
range('digitalBalance1000', 0, 1000, 0.1, 'g');
range('analyticalBalance', 0, 100, 0.0001, 'g');
range('thermoRed', 0, 100, 1, '°C');
range('thermoHg', 0, 200, 1, '°C', '初中');
range('thermoHgSenior', -30, 100, 1, '°C', '高中');
range('thermoDigital', -30, 200, 0.1, '°C');
range('pHMeter', 0, 14, 0.01, 'pH');
range('penPH', 0, 14, 0.1, 'pH');
range('pHSensor', 0, 14, 0.01, 'pH');
range('hotSensor', 0, 1200, 1, '°C', '初中');
meterCatalog.stopwatch.spec = '分辨力 0.01 s';

// Both standards specify a digital acquisition system. Several probes have
// different ranges and resolution even when the catalog codes are shared.
for (const [source, junior, unit, seniorRange, juniorRange] of [
  ['tempSensor', 'tempSensorJunior', '°C', [-50, 200, 0.1], [-25, 125, 0.1]],
  ['o2Sensor', 'o2SensorJunior', '%', [0, 100, 0.1], [0, 27, 0.01]],
  ['rhSensor', 'rhSensorJunior', '%', [0, 100, 0.1], [0, 95, 0.1]],
  ['hazeSensor', 'hazeSensorJunior', 'NTU', [0, 400, 0.25], [0, 200, 0.25]],
  ['doSensor', 'doSensorJunior', 'mg/L', [0, 20, 0.01], [0, 15, 0.01]],
  ['dco2Sensor', 'dco2SensorJunior', 'mg/L', [4.4, 1800, 0.1], [4.4, 440, 0.1]],
]) {
  variant(junior, source, {});
  range(source, ...seniorRange, unit, '高中');
  range(junior, ...juniorRange, unit, '初中');
}
variant('absolutePressure', 'pressureSensor', { name: '气体压强传感器', aliases: ['气体绝对压强传感器'] });
meterCatalog.pressureSensor.aliases = ['相对压力传感器'];
range('absolutePressure', 0, 200, 0.1, 'kPa', '初中');
range('pressureSensor', -20, 20, 0.01, 'kPa', '高中');
variant('co2SensorJunior', 'co2Sensor', {});
range('co2Sensor', 0, 100000, 3, 'mL/m³', '高中');
range('co2SensorJunior', 0, 100000, 30, 'mL/m³', '初中');
meterCatalog.co2SensorJunior.spec = '0～10000 / 100000 mL/m³ · 分辨力 3 / 30 mL/m³';
meterCatalog.co2SensorJunior.measurement.ranges = [
  { max: 10000, step: 3 },
  { max: 100000, step: 30 },
];
range('conductSensor', 0, 20, 0.01, 'mS/cm');
meterCatalog.conductSensor.measurement.ranges = [
  { max: 0.2, step: 0.0001 },
  { max: 2, step: 0.001 },
  { max: 20, step: 0.01 },
];
meterCatalog.conductSensor.spec = '0～200 / 2000 / 20000 µS/cm · 三挡';
range('colorSensor', 0, 100, 0.1, '%');
meterCatalog.colorSensor.spec += ' · 六波长透光率';
range('orpSensor', -500, 1200, 1, 'mV');
range('so2Sensor', 0, 20, 0.01, 'mL/m³');
meterCatalog.voltageSensor.spec = '±2 / ±20 V · 分辨力 1 / 10 mV';
meterCatalog.currentSensor.spec = '±0.2 / ±2 A · 分辨力 1 / 10 mA';
meterCatalog.ammeter.spec = '0～0.6 / 3 A · 2.5 级';
meterCatalog.galvanometer.spec = '−300～+300 µA · 中央零位';
meterCatalog.demoMeter.spec = '2.5 级 · 演示式';
meterCatalog.multimeter.spec = '直流及电阻 2.5 级 · 交流电压 5 级';
variant('studentPowerJunior', 'studentPower', {
  grades: ['初中'],
  spec: '直流 1.5～9 V · 每挡 1.5 V · 1.5 A',
});
variant('teachingPowerJunior', 'teachingPower', {
  grades: ['初中'],
  spec: '交流 2～12 V / 5 A · 直流 1.5～12 V / 2 A',
});
Object.assign(meterCatalog.studentPower, { grades: ['高中'], spec: '直流 2～16 V · 每挡 2 V · 2 A' });
Object.assign(meterCatalog.teachingPower, {
  grades: ['高中'],
  spec: '直流 2～6 V / 12 A、8～12 V / 4 A、14～24 V / 3 A',
});

function buildMeter(type, root) {
  const e = meterCatalog[type],
    design = designs.get(type);
  if (!e) throw new Error('未知教学仪器 ' + type);
  const w = workshop(root);
  if (['structure', 'plant', 'specimen'].includes(design.shape)) buildTeachingModel(w, design, e);
  else buildInstrument(w, design, e);
  fitModel(root, e);
  return root;
}

  return {
    meterCatalog: meterCatalog,
    buildMeter: buildMeter
  };
})();
  var meterCatalog = __m.meterCatalog;
  var buildMeter = __m.buildMeter;

var __m = (function () {
/* ===== kits.js ===== */


// Each kit is a reusable selection of equipment. Taking a component places its normal independent model.
const sets=[
 ['intro','走进化学实验室实验箱','走进化学实验室实验箱',['beaker','cylinder','pipette','tube','tubeHolder','alcoholLamp']],
 ['air','空气净化实验箱','空气净化实验箱',['funnel','filterPaper','deliveryTube','rubberHose','flask']],
 ['supply','化学实验材料盒','初中化学实验材料 高中化学实验材料',[
   'labKnife', 'cottonWool', 'woodenBoard', 'matches', 'candle', 'solderWire', 'graphiteElectrode', 'testLead', 'knifeSwitch', 'miniBulb', 'flashlight', 'batteryCell', 'sandpaper', 'copperElectrode', 'zincElectrode', 'magnesiumElectrode', 'ironElectrode', 'tinElectrode', 'brassStrip', 'duraluminSheet'
 ]],
 ['basic','搭建与加热配套仪器箱','高中化学搭建实验装置及加热配套仪器箱',[
   'stainlessSheet', 'shortFunnel75', 'goggles', 'crucibleTongs', 'steelScale', 'matches', 'labScissors', 'metalSpiritLamp', 'alcoholTorch', 'utilityKnife', 'clayTriangle', 'rubberLatex', 'liftJack', 'wireGauze', 'doubleJawPliers', 'fourJawClamp', 'plasticTrough1000', 'tripleRings', 'femaleRod', 'maleRod', 'supportFoot'
 ]],
 ['weigh','称量与试管配套仪器箱','高中化学称量类实验及试管配套常用仪器箱',[
   'beamBalance', 'balanceWeights', 'digitalBalance', 'cylinder', 'dispenser250', 'spatula', 'forceps', 'mortar', 'pipette', 'testRack21', 'tubeHolder', 'tubeBrush'
 ]],
 ['metal','金属及合金实验箱','合金、金属单质及其化合物实验箱',[
   'rod', 'platinumWire', 'deliveryTube', 'plainU15', 'tube', 'tube32x200', 'groundTube20', 'hardTube15x150', 'smallJoint', 'watchGlass', 'beaker', 'flask', 'evapDish60', 'shortFunnel75', 'batteryCell', 'graphiteElectrode', 'brassStrip', 'ironStrip', 'knifeSwitch', 'lampHolder', 'testLead', 'laserPointer', 'crucible30', 'cobaltGlass'
 ]],
 ['gas','气体实验器材箱','常见气体的实验室制取及性质实验箱',[
   'tube32x200', 'groundTube20', 'hardTube15x150', 'syringe10', 'singleDryer', 'rod', 'deliveryTube', 'flashlight', 'thermoRed', 'smallJoint', 'stopperBranch', 'tube', 'screwBranch', 'gasWash250', 'litmusPaper', 'roundFlask250', 'beaker', 'rubberStopper', 'groundPlate', 'gasJar250', 'separator100', 'glassStopper', 'shortFunnel75'
 ]],
 ['nonmetal','非金属实验箱','非金属单质及其化合物实验箱',[
   'tube', 'singleDryer', 'smallJoint', 'deliveryTube', 'rod', 'groundTube20', 'tube32x200', 'longFunnel', 'clearStoreBox', 'phPaper', 'springClip', 'perforatedCollar', 'litmusPaper', 'doubleBulb', 'syringe10', 'hardTube15x150', 'beaker', 'rubberStopper', 'doubleU', 'singleValveJoint', 'doubleValveJoint', 'gasWash250', 'screwCap', 'watchGlass'
 ]],
 ['organic','有机化合物实验箱','有机化合物实验箱',[
   'hardTube20x250', 'thermoRed', 'copperWire', 'doubleBulbU', 'deliveryTube', 'rod', 'tube', 'tube32x200', 'groundTube20', 'singleValveJoint', 'doubleValveJoint', 'screwBranch', 'screwCap', 'stopperBranch', 'evapDish60', 'rubberStopper', 'beaker', 'roundFlask250', 'smallJoint', 'stopwatch', 'fishingLine', 'phPaper', 'laserPointer', 'litmusPaper', 'petriDish50', 'plainU15', 'glassStopper', 'separator100', 'shortFunnel75'
 ]],
 ['separate','分离与提纯实验箱','物质的分离、提纯和检验实验箱',[
   'elbowAdapter', 'tube', 'deliveryTube', 'rod', 'heavyHydrometer', 'lightHydrometer', 'thermoRed', 'distillHead', 'stillColumn', 'screwCap', 'groundTube20', 'roundFlask250', 'doubleBulbU', 'flask', 'beaker', 'straightCondenser', 'rubberLatex', 'singleValveJoint', 'doubleValveJoint'
 ]],
 ['electric','电化学实验箱','能量转化、电解质及其导电性实验箱',[
   'thermoDigital', 'thermoRed', 'rod', 'heatMeter', 'deliveryTube', 'perforatedCollar', 'phPaper', 'tube', 'tube32x200', 'sideTube20', 'hardTube15x150', 'uDryer', 'screwBranch', 'screwCap', 'windScreen', 'glassStopper', 'beaker', 'rubberStopper', 'watchGlass', 'groundPlate', 'graphiteElectrode', 'ironElectrode', 'copperElectrode', 'zincElectrode', 'testLead', 'knifeSwitch', 'photodiode', 'stopwatch', 'roundFlask250', 'batteryCell'
 ]],
 ['standard','定量配制实验箱','标准液的配制定量实验箱',[
   'phPaper', 'ptfeBurette25', 'volumetricFlask100', 'thermoRed', 'deliveryTube', 'rod', 'colorTube25', 'cuvette', 'beaker', 'iodineFlask100', 'shortFunnel75', 'rubberStopper', 'flask', 'pHMeter', 'buretteClamp'
 ]],
 ['water','水处理实验箱','水处理实验箱',['beaker','funnel','filterPaper','rod','pHMeter']],
 ['daily','身边的化学物质实验箱','身边的化学物质实验箱',['tube','beaker','pipette','cylinder','testRack']],
 ['matter','物质构成探究箱','物质构成的奥秘实验箱',['cylinder','tube','pipette','beaker','studentMol']],
 ['society','化学与社会发展实验箱','化学与社会发展实验箱',['gasJar250','beaker','rod','flask']],
 ['enquiry','科学探究实验箱','科学探究的基本方法实验箱',['thermoRed','stopwatch','beaker','tube','cylinder']],
 ['change','物质化学变化实验箱','物质的化学变化实验箱',['beaker','tube','flask','pipette','thermoRed']],
 ['micro','微型气体仪器盒','气体实验微型装置',['sideTube15','wellPlate','syringe5','rubberStopper']],
 ['seal','密封实验套件','密封实验套件',['rubberStopper','bentTube','flask','syringe5']],
];
const kitCatalog=Object.fromEntries(sets.map(([key,name,alias,parts])=>['kit_'+key,{name,category:'组合器材箱',aliases:[alias],material:'工程塑料 / 泡棉',description:'打开分格盒，可以从中取出器材，单独放到台面上使用。',spec:'分格器材箱',parts,capacity:0,radius:.94,height:.85,control:{label:'箱盖',on:'打开箱盖',off:'合上箱盖'}}]));
function buildKit(type,root,createInstrument){
 const kit=kitCatalog[type], shell='#315e55', foam='#30403c', metal='#93a79b';
 const body=workshop(root), lid=new THREE.Group();
 body.box(0,.1,0,1.55,.2,.9,shell);
 body.box(0,.198,0,1.48,.035,.83,foam);
 for(const x of [-.75,.75])body.box(x,.22,0,.048,.08,.9,shell);
 for(const z of [-.43,.43])body.box(0,.22,z,1.55,.08,.04,shell);
 for(const x of [-.54,.54])body.box(x,.24,.46,.13,.1,.034,metal,.65);
 body.wire([[-.22,.17,.46],[-.19,.17,.56],[.19,.17,.56],[.22,.17,.46]],.021,foam);
 lid.position.set(0,.31,-.45);root.add(lid);
 const cover=workshop(lid);
 cover.box(0,0,.45,1.57,.085,.91,shell);
 cover.box(0,-.05,.45,1.48,.018,.81,foam);
 cover.label(0,.044,.45,1.08,.21,kit.name,'#e4e7d7','#27433d',-Math.PI/2);
 const tray=new THREE.Group();root.add(tray);
 root.userData.setControl=open=>{
   lid.rotation.x=open?-1.52:0;
   tray.visible=open;
   if(!open||tray.children.length)return;
   const columns=Math.max(3,Math.ceil(Math.sqrt(kit.parts.length*1.7)));
   const rows=Math.ceil(kit.parts.length/columns);
   const width=1.42/columns,depth=.77/rows;
   kit.parts.forEach((id,i)=>{
     const sample=createInstrument(id);
     for(const stand of sample.children.filter(p=>p.userData.stationary))stand.visible=false;
     sample.rotation.z=Math.PI/2;
     const bounds=new THREE.Box3().setFromObject(sample);
     const size=bounds.getSize(new THREE.Vector3()), center=bounds.getCenter(new THREE.Vector3());
     const scale=Math.min(.92*width/size.x,.23/size.y,.90*depth/size.z);
     sample.scale.setScalar(scale);
     sample.position.set((i%columns-(columns-1)/2)*width-center.x*scale,.22-bounds.min.y*scale,(Math.floor(i/columns)-(rows-1)/2)*depth-center.z*scale);
     tray.add(sample);
   });
 };
 return root;
}

  return {
    kitCatalog: kitCatalog,
    buildKit: buildKit
  };
})();
  var kitCatalog = __m.kitCatalog;
  var buildKit = __m.buildKit;

var __m = (function () {
/* ===== supplement.js ===== */


const rows={
 '维护工具':[['slotted','一字螺丝刀'],['cross','十字螺丝刀'],['pliers','钢丝钳'],['hammer','羊角锤','钢锤'],['boreBoard','打孔夹板'],['scraper','打孔器刮刀'],['drill','电动钻孔器'],['opener','玻璃瓶盖开启器']],
 '实验室设备':[['dryer','列管式烘干器'],['oven','烘干箱'],['still','蒸馏水机','蒸馏水器'],['pump','循环水泵'],['centrifuge','电动离心机'],['cart','仪器车'],['basket','实验用品提篮'],['colorRack','比色管架'],['dropRack','多用滴管架']],
 '安全防护':[['acidGloves','耐酸手套'],['latexGloves','一次性乳胶手套'],['respirator','防毒口罩'],['absorbent','吸附棉'],['wasteSort','废液分类回收桶'],['wasteUnit','化学实验废水预处理装置','化学实验废水处理装置'],['hazCabinet','危险化学品储存柜']],
 '连接配件':[['gasHolder','储气装置（金属气柜）','储气装置'],['jarLatch','集气瓶挂扣器'],['doubleBulb','二连球'],['gasBurner','储气式本生灯'],['rubberLatex','乳胶管']]
};
const extraCatalog={};
for(const [category,items] of Object.entries(rows))for(const [id,name,alias] of items){
 const small=category==='维护工具'&&id!=='drill'||['jarLatch','doubleBulb','rubberLatex','acidGloves','latexGloves','absorbent'].includes(id);
 extraCatalog[id]={name,category,spec:small?'手持型':'桌上结构模型',aliases:alias?[alias]:[],description:name+'可放上台面，旋转观察部件结构。',material:({维护工具:'工具钢 / 木或塑料',安全防护:'耐腐蚀材料',实验室设备:'金属 / 工程塑料',连接配件:'实验室耗材'}[category]),capacity:0,radius:small?.76:1.05,height:small?.32:1.35};
}
function buildExtra(id,root){
 const {box,cyl,ball,bar,wire,part,label}=workshop(root),wood='#b99768',cream='#eee2be';
 const pipe=(p,r=.035,c=steel)=>wire(p,r,c);
 const ring=(x,y,z,r,c=steel)=>{let m=part(new THREE.TorusGeometry(r,.027,8,30),c,x,y,z,.55);m.rotation.x=Math.PI/2;return m;};
 const face=(x,y,z,r,c)=>{const a=cyl(x,y,z,r,r,.055,c);a.rotation.x=Math.PI/2;};
 if(['slotted','cross','scraper'].includes(id)){
  bar([-.8,.1,0],[-.16,.1,0],.103,teal);bar([-.17,.1,0],[.53,.1,0],.033,steel,.8);box(.57,.1,0,.15,.014,.06,steel,.8);
  if(id==='cross')box(.57,.1,0,.15,.06,.014,steel,.8);if(id==='scraper')pipe([[.38,.1,0],[.51,.1,-.12],[.62,.1,-.15],[.73,.1,-.09]],.039);
 }else if(['pliers','opener','jarLatch'].includes(id)){
  for(const s of [-1,1]){pipe([[-.61,.08,s*.19],[-.32,.08,s*.12],[.05,.08,0],[.23,.08,-s*.11],[.48,.08,-s*(id==='pliers'?.035:.16)]],.051);bar([-.65,.08,s*.2],[-.15,.08,s*.075],.067,teal);}cyl(.04,.13,0,.08,.08,.025,steel,.8);
 }else if(id==='hammer'){bar([-.7,.09,0],[.42,.09,0],.065,wood);box(.41,.11,0,.22,.18,.43,ink);for(const s of [-1,1])pipe([[.42+s*.045,.12,.17],[.39+s*.06,.10,.29],[.32+s*.067,.05,.36]],.035,steel);}
 else if(id==='boreBoard'){box(0,.04,0,.98,.08,.58,wood);box(0,.16,0,.98,.08,.58,wood);for(const x of [-.39,.39]){cyl(x,.13,0,.029,.029,.26,steel);box(x,.26,0,.20,.03,.048,ink);}for(let i=0;i<4;i++)cyl(i*.12-.2,.204,0,.029,.029,.01,ink);}
 else if(id==='drill'){box(0,.06,0,.8,.12,.7,ink);cyl(0,.64,-.24,.055,.055,1.17,steel,.7);box(0,1.16,.04,.37,.3,.65,teal);cyl(0,.90,.23,.09,.06,.17,ink);cyl(0,.70,.23,.021,.011,.24,steel);box(0,.30,.16,.53,.05,.44,steel);bar([.18,1.12,0],[.45,.94,.1],.025,steel);}
 else if(['dropRack','colorRack','dryer'].includes(id)){
  box(0,.07,0,1,.14,.53,id==='dryer'?teal:cream);
  for(let i=0;i<6;i++){const x=((i%3)-1)*.28,z=(Math.floor(i/3)-.5)*.26;if(id==='dryer'){cyl(x,.43,z,.037,.055,.60,steel,.7);cyl(x,.739,z,.020,.020,.016,ink);}else{ring(x,.5,z,id==='colorRack'?.10:.07,cream);ring(x,.28,z,.083,cream);}}
  if(id!=='dryer'){for(const x of [-.48,.48])box(x,.29,0,.05,.5,.50,wood);for(const y of [.28,.50])for(const z of [-.23,0,.23])box(0,y,z,.96,.028,.036,wood);}
 }else if(id==='oven'||id==='hazCabinet'){const c=id==='oven'?enamel:'#c6a14c';box(0,.66,0,1.12,1.32,.74,c);
  if(id==='oven'){box(-.12,.72,.38,.78,.94,.035,ink);box(-.12,.72,.406,.65,.75,.021,'#667c7b');for(let y=.46;y<1;y+=.15)box(-.12,y,.424,.58,.012,.012,steel);face(.43,.60,.395,.066,ink);label(.42,.88,.39,.17,.085,'TEMP');}
  else for(const s of [-1,1]){box(s*.27,.68,.39,.52,1.23,.04,c);box(s*.069,.65,.425,.035,.25,.043,ink);for(let j=0;j<4;j++)box(s*.28,1.08+j*.04,.42,.29,.012,.01,ink);}
 }else if(['still','wasteUnit','pump'].includes(id)){box(0,.09,0,1.28,.18,.65,teal);
  if(id==='pump'){box(-.14,.4,0,.84,.48,.52,enamel);cyl(-.15,.66,0,.19,.19,.045,ink);for(const z of [-.13,.13])bar([.28,.34,z],[.57,.34,z],.055,brass,.6);}
  else{for(const [i,x] of [-.36,.29].entries()){const r=i?.19:.25;cyl(x,.62,0,r,r,.85,id==='still'?steel:'#9ab7ac',.44,id==='still'?1:.48);for(const y of [.21,1.04])cyl(x,y,0,r+.015,r+.015,.04,steel);if(id==='wasteUnit')cyl(x,.34,0,r*.82,r*.82,.21,i?ink:'#aca384');}pipe([[-.36,1.06,0],[-.36,1.23,0],[.30,1.23,0],[.30,1.06,0]]);pipe([[.29,.32,0],[.46,.32,.12],[.58,.25,.18]]);}
 }else if(id==='centrifuge'){cyl(0,.28,0,.49,.43,.55,enamel);cyl(0,.566,0,.40,.40,.04,ink);cyl(0,.594,0,.32,.33,.035,steel);for(let i=0;i<6;i++)cyl(.21*Math.cos(i*Math.PI/3),.618,.21*Math.sin(i*Math.PI/3),.062,.062,.02,ink);const cover=cyl(0,.93,-.34,.45,.45,.065,teal);cover.rotation.x=-1.20;face(.17,.25,.43,.065,ink);}
 else if(id==='cart'||id==='basket'){for(const y of (id==='cart'?[.18,.92]:[.07]))box(0,y,0,1.12,.055,.65,steel,.4);
  for(const x of [-.52,.52])for(const z of [-.29,.29]){bar([x,.08,z],[x,id==='cart'?1:.51,z],.031,steel);if(id==='cart')face(x,.065,z,.068,ink);}
  if(id==='cart')pipe([[-.55,.92,-.30],[-.62,1.12,-.30],[-.62,1.12,.30],[-.55,.92,.30]]);
  else{for(let y=.12;y<.51;y+=.095)pipe([[-.52,y,-.29],[.52,y,-.29],[.52,y,.29],[-.52,y,.29],[-.52,y,-.29]],.013,teal);pipe([[-.50,.48,0],[-.31,.78,0],[.31,.78,0],[.50,.48,0]],.027,ink);}
 }else if(id==='acidGloves'||id==='latexGloves'){const c=id==='acidGloves'?'#985c43':'#a5c4c1';for(const s of [-1,1]){const palm=ball(s*.28,.07,0,.19,c);palm.scale.set(1,.32,1.26);box(s*.28,.06,-.24,.26,.08,id==='acidGloves'?.37:.19,c);for(let n=0;n<4;n++){let x=s*(.15+n*.076);bar([x,.07,.12],[x+s*(n-1.5)*.014,.07,.35+Math.sin(n)*.07],.042,c);}bar([s*.16,.07,0],[s*.055,.07,.165],.05,c);}}
 else if(id==='respirator'){const m=ball(0,.23,0,.24,teal);m.scale.set(1,.97,.67);for(const x of [-.22,.22]){face(x,.19,.13,.138,ink);face(x,.19,.17,.11,'#ad9963');}pipe([[-.21,.22,0],[-.27,.24,-.20],[0,.28,-.36],[.27,.24,-.2],[.21,.22,0]],.019,ink);}
 else if(id==='absorbent'){for(let i=0;i<5;i++)box(i*.009,.021+i*.033,0,.71,.028,.42,cream);}
 else if(id==='wasteSort'){for(const [i,x] of [-.30,.30].entries()){box(x,.36,0,.48,.71,.44,i?teal:'#97694f');box(x,.74,0,.51,.06,.47,ink);label(x,.44,.225,.33,.15,i?'无机废液':'有机废液');}}
 else if(id==='gasHolder'){cyl(0,.32,0,.38,.39,.62,enamel);cyl(0,.78,0,.33,.34,.49,steel,.6);for(const x of [-.41,.41])bar([x,0,0],[x,1.08,0],.026,ink);pipe([[0,1.04,0],[0,1.16,0],[.36,1.16,0]],.029,brass);}
 else if(id==='gasBurner'){cyl(0,.26,0,.24,.26,.50,'#51778a');cyl(0,.54,0,.11,.17,.10,brass);cyl(0,.78,0,.067,.085,.4,steel);face(.11,.54,.09,.07,ink);}
 else if(id==='doubleBulb'){for(const x of [-.28,.29]){const m=ball(x,.14,0,.15,ink);m.scale.x=1.4;}bar([-.66,.14,0],[.66,.14,0],.027,teal);}
 else if(id==='rubberLatex')pipe([[-.56,.05,0],[-.42,.05,.20],[0,.05,.25],[.34,.05,-.11],[.55,.05,-.2]],.044,cream);
 fitModel(root,extraCatalog[id]);return root;
}

  return {
    extraCatalog: extraCatalog,
    buildExtra: buildExtra
  };
})();
  var extraCatalog = __m.extraCatalog;
  var buildExtra = __m.buildExtra;

var __m = (function () {
/* ===== classroom.js ===== */


// Teaching equipment is displayed as tabletop scale models alongside the full-size apparatus.
const designs = {
  vrHeadset:['虚拟现实交互一体机','vr','虚拟现实交互教学系统、虚拟现实交互一体机教学系统'],
  vrNotebook:['虚拟现实交互笔记本系统','notebook','虚拟现实交互笔记本教学系统'],
  hologram:['全息交互展示台','holo','全息交互教学系统'],
  elementCards:['元素学习卡','cards','元素符号卡'],
  projector: ['液晶投影机','projector','投影机、投影仪'],
  screenRoll: ['投影银幕','screen','银幕、幕布'],
  whiteboard: ['电子白板','board','交互式白板'],
  smartDisplay: ['触控一体机','monitor','教学一体机、多媒体一体机'],
  smartBoard: ['数字黑板','board','互联黑板、智慧黑板'],
  documentCamera: ['视频展示台','visualizer','实物展台、实物投影仪'],
  demoSystem: ['教师演示系统','demo','实验演示台、教师演示台'],
  camcorder: ['数码摄像机','camcorder','摄像机、录像机'],
  camera: ['数码照相机','camera','照相机、数码相机'],
  desktop: ['教学计算机','desktop','计算机、台式机'],
  tablet: ['移动终端','tablet','平板电脑'],
  switchBoard: ['千兆交换机','switch','交换机'],
  wifi: ['无线路由器','router','无线接入点'],
  ptz: ['教学跟踪摄像机','ptz','教师跟踪摄像机、学生跟踪摄像机'],
  mic: ['拾音器','mic','吊装麦克风、话筒'],
  audioMixer: ['音频处理主机','mixer','调音台、音频处理器'],
  speaker: ['音箱','speaker','扬声器'],
  recorder: ['录播主机','recorder','教学录播主机'],
  controller: ['中控主机','controller','集中控制器'],
  presenter: ['翻页笔','pen','演示器'],
  voice: ['录音笔','voice','手持录音机'],
  storageDrive: ['移动存储器','drive','移动硬盘、U盘'],
};
const info={projector:'机身正面有投影镜头，侧面设散热格栅。',screen:'卷轴和下沿配重杆将幕布张平。',board:'教学板面配边框与下沿笔槽。',monitor:'屏幕和扬声器集成于带底座的触控显示面板。',visualizer:'悬臂镜头朝下，观察放在底板上的器材。',demo:'台面配展示臂和监看屏，可对准实验操作区域。',camcorder:'侧置取景屏和前镜筒用于录制实验。',camera:'镜头、取景器和手柄组成拍摄机身。',desktop:'主机连接显示器，配键盘和鼠标。',tablet:'手持触控屏可查看实验资料。',switch:'多排网口用于连接教室设备。',router:'带无线天线与有线接口。',ptz:'镜头固定在可转动的云台支架内。',mic:'网罩内的拾音头将声音转为电信号。',mixer:'旋钮和滑杆用于调节不同音频通道。',speaker:'面板内置高音及低音扬声单元。',recorder:'机架式机箱带录制控制键和监看屏。',controller:'接口集中安装在控制机箱上。',pen:'按键用于切换演示页面。',voice:'机身顶部的拾音孔配合显示屏记录声音。',drive:'存储模块通过接口传输记录文件。'};
const classroomCatalog=Object.fromEntries(Object.entries(designs).map(([id,[name,kind,aliases]])=>[id,{
  name,aliases:aliases.split('、'),category:'教学与记录设备',material:'金属 / 工程塑料',capacity:0,spec:'教学外观模型',description:info[kind],radius:1.03,height:1.45,operation:'inspect'
}]));
Object.assign(classroomCatalog.elementCards,{description:'翻动卡片查看元素符号与原子序数。',control:{label:'卡片',on:'翻到下一张',off:'翻回上一张'}});
classroomCatalog.vrHeadset.description='目镜、头戴固定带及手持控制器配合呈现空间图像。';
classroomCatalog.vrNotebook.description='便携计算机与立体显示终端用于课堂空间模型观察。';
classroomCatalog.hologram.description='斜置透明反射面将底部显示图像投射到观察空间内。';
function buildClassroom(id,root){
  const kind=designs[id][1], dark=0x243239, silver=0xb6c0b9, black=0x132025, accent=0x629683;
  const mats=new Map();
  function part(geometry,x,y,z,color){if(!mats.has(color))mats.set(color,new THREE.MeshStandardMaterial({color,roughness:.43,metalness:color===silver?.55:.18}));const m=new THREE.Mesh(geometry,mats.get(color));m.position.set(x,y,z);root.add(m);return m;}
  const box=(x,y,z,w,h,d,c)=>part(new THREE.BoxGeometry(w,h,d),x,y,z,c);
  const disc=(x,y,z,r,h,c,front=false)=>{const m=part(new THREE.CylinderGeometry(r,r,h,32),x,y,z,c);if(front)m.rotation.x=Math.PI/2;return m;};
  const panel=(x,y,z,w,h,c)=>{box(x,y,z,w,h,.055,dark);box(x,y,z+.032,w-.06,h-.06,.008,c);};
  const lens=(x,y,z,r)=>{disc(x,y,z,r,.15,black,true);disc(x,y,z+.084,r*.79,.025,0x497382,true);disc(x-.02,y+.02,z+.101,r*.35,.009,0x284252,true);};
  const vent=(x,y,z,n)=>{for(let i=0;i<n;i++)box(x+.071*i,y,z,.026,.13,.012,black);};
  if(kind==='cards'){
    for(let i=0;i<6;i++)box(i*.007,.012+i*.016,-i*.009,.81,.012,.57,0xd5e0cd);
    const faces=['C','O'].map((symbol,i)=>{const canvas=document.createElement('canvas');canvas.width=256;canvas.height=180;const ctx=canvas.getContext('2d');ctx.fillStyle=i?'#cbe0de':'#dce8ba';ctx.fillRect(0,0,256,180);ctx.fillStyle='#234137';ctx.font='26px sans-serif';ctx.fillText(i?'8':'6',15,33);ctx.font='bold 83px sans-serif';ctx.fillText(symbol,94,120);const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;const face=new THREE.Mesh(new THREE.PlaneGeometry(.81,.57),new THREE.MeshStandardMaterial({map}));face.rotation.x=-Math.PI/2;face.position.set(.04,.109,-.05);root.add(face);face.visible=!i;return face;});root.userData.setControl=flag=>{faces[0].visible=!flag;faces[1].visible=flag;};
  }else if(kind==='vr'){
    box(0,.28,0,.78,.43,.36,black);for(const x of [-.2,.2])lens(x,.28,.18,.13);
    const band=part(new THREE.TorusGeometry(.34,.037,10,40),0,.32,-.19,dark);band.rotation.x=Math.PI/2;
    for(const x of [-.57,.57]){box(x,.09,.16,.089,.11,.27,dark);const loop=part(new THREE.TorusGeometry(.10,.023,8,26),x,.14,.10,silver);loop.rotation.y=.3;}
  }else if(kind==='notebook'){box(0,.031,0,1.24,.062,.76,silver);panel(0,.44,-.34,1.2,.77,0x486d72);for(let i=0;i<10;i++)box(-.49+i*.11,.067,-.05,.077,.01,.24,dark);}
  else if(kind==='holo'){box(0,.09,0,.96,.18,.80,dark);const mat=new THREE.MeshPhysicalMaterial({color:0xa6d6d1,transparent:true,opacity:.35,side:THREE.DoubleSide});const pyramid=new THREE.Mesh(new THREE.ConeGeometry(.55,.62,4,1,true),mat);pyramid.rotation.z=Math.PI;pyramid.rotation.y=Math.PI*.25;pyramid.position.y=.50;root.add(pyramid);box(0,.84,0,.97,.06,.81,black);}
  else if(['board','screen','monitor'].includes(kind)){
    const c=id==='smartBoard'?0x354e43:kind==='monitor'?0x4f7680:0xe6e7da;
    panel(0,.82,0,1.67,.91,c);box(0,.34,.04,1.69,.045,.09,silver);box(0,1.3,0,1.74,.09,.10,dark);
    for(const x of [-.55,.55]){box(x,.17,0,.04,.34,.05,silver);box(x,.024,0,.24,.048,.33,dark);}
  }else if(['visualizer','demo'].includes(kind)){
    box(0,.06,0,1.22,.12,.91,silver);disc(-.48,.53,-.28,.043,.97,dark);box(-.18,.98,-.28,.65,.06,.07,silver);
    box(.13,.91,-.28,.18,.13,.18,dark);disc(.13,.82,-.28,.067,.055,black);if(kind==='demo')panel(.39,.44,-.34,.66,.43,0x426265);
  }else if(['camera','camcorder','ptz','projector'].includes(kind)){
    if(kind==='ptz'){disc(0,.08,0,.33,.16,dark);for(const x of [-.28,.28])box(x,.32,0,.08,.48,.19,silver);disc(0,.45,0,.24,.44,dark,true);lens(0,.45,.24,.15);}
    else{const proj=kind==='projector',vid=kind==='camcorder';const h=proj?.35:.48,d=vid?.83:.43;box(0,h/2,0,proj?1.26:.78,h,d,proj?silver:dark);lens(proj?-.37:-.07,h*.55,d*.5+.05,proj?.14:.20);if(proj)vent(.1,.18,.22,7);else if(vid){panel(-.49,.32,-.07,.38,.26,0x58777b);box(0,.52,-.12,.34,.075,.18,black);}else{box(-.26,.5,-.04,.22,.08,.16,black);box(.33,.22,.08,.16,.39,.38,black);}}
  }else if(['desktop','tablet'].includes(kind)){
    if(kind==='tablet'){const m=box(0,.1,0,.91,.075,.64,dark);box(0,.143,0,.82,.01,.54,0x557b7f);m.rotation.y=0;}
    else{panel(-.19,.66,-.18,.95,.60,0x547579);box(-.19,.21,-.18,.075,.36,.09,silver);box(-.19,.03,-.18,.38,.06,.24,dark);box(.51,.38,-.08,.30,.76,.46,dark);vent(.40,.55,.16,3);box(-.15,.038,.31,.83,.076,.25,dark);for(let i=0;i<9;i++)box(-.49+i*.082,.08,.30,.057,.012,.13,silver);}
  }else if(['switch','router','mixer','controller','recorder'].includes(kind)){
    const w=1.21;box(0,.16,0,w,.32,.61,kind==='router'?silver:dark);
    if(kind==='router')for(const x of [-.47,.47])disc(x,.45,-.22,.028,.55,dark);
    if(kind==='mixer'){for(let i=0;i<6;i++){box(-.46+i*.18,.323,-.05,.018,.01,.32,black);box(-.46+i*.18,.35,(i%3)*.07-.1,.10,.046,.05,silver);disc(-.46+i*.18,.35,.19,.043,.058,accent);}}
    else if(kind==='recorder'){panel(-.25,.17,.31,.39,.18,0x607c78);for(let i=0;i<3;i++)disc(.15+i*.13,.16,.324,.04,.039,silver,true);}
    else for(let i=0;i<8;i++){box(-.49+.14*i,.15,.31,.11,.087,.022,black);box(-.49+.14*i,.22,.325,.025,.016,.005,accent);}
  }else if(kind==='speaker'){box(0,.48,0,.57,.96,.42,dark);for(const [y,r] of [[.32,.20],[.73,.095]]){disc(0,y,.22,r,.034,black,true);disc(0,y,.245,r*.42,.043,0x4b5858,true);}}
  else if(kind==='mic'){disc(0,.06,0,.27,.12,dark);disc(0,.37,0,.032,.62,silver);const m=part(new THREE.SphereGeometry(.13,24,16),0,.79,0,0x5f6e70);m.scale.y=1.5;}
  else{const drive=kind==='drive';box(0,.063,0,drive?.46:.22,.126,drive?.60:.77,dark);if(drive)box(0,.07,-.37,.20,.065,.14,silver);else{for(let i=0;i<3;i++)disc(0,.13,.16-i*.12,.044,.018,silver);if(kind==='voice')box(0,.13,-.19,.15,.012,.15,accent);}}
  return root;
}

  return {
    classroomCatalog: classroomCatalog,
    buildClassroom: buildClassroom
  };
})();
  var classroomCatalog = __m.classroomCatalog;
  var buildClassroom = __m.buildClassroom;

var __m = (function () {
/* ===== equipment.js ===== */






const equipmentCatalog = { ...toolCatalog, ...meterCatalog, ...classroomCatalog, ...kitCatalog, ...extraCatalog };
function buildEquipment(type,root,createInstrument) {
  if (Object.hasOwn(toolCatalog,type)) return buildTool(type,root);
  if (Object.hasOwn(meterCatalog,type)) return buildMeter(type,root);
  if (Object.hasOwn(kitCatalog,type)) return buildKit(type,root,createInstrument);
  if (Object.hasOwn(extraCatalog,type)) return buildExtra(type,root);
  return buildClassroom(type,root);
}

  return {
    equipmentCatalog: equipmentCatalog,
    buildEquipment: buildEquipment
  };
})();
  var equipmentCatalog = __m.equipmentCatalog;
  var buildEquipment = __m.buildEquipment;

var __m = (function () {
/* ===== instruments.js ===== */




// One world unit is 100 mm. Each profile lists [height, outer radius] from the foot to the mouth.
const vessels = {
  beaker: {
    capacity: 250,
    thickness: 0.008,
    floor: 0.025,
    spout: 0.063,
    rim: 0.012,
    profile: [
      [0, 0.305],
      [0.012, 0.33],
      [0.035, 0.344],
      [0.1, 0.35],
      [0.83, 0.354],
      [0.9, 0.358],
      [0.93, 0.362],
    ],
    ticks: [25, 50],
    angle: 2.65,
    name: 'LOW FORM',
  },
  flask: {
    capacity: 250,
    thickness: 0.009,
    floor: 0.027,
    rim: 0.021,
    profile: [
      [0, 0.325],
      [0.013, 0.38],
      [0.042, 0.405],
      [0.096, 0.416],
      [0.17, 0.413],
      [0.3, 0.389],
      [0.49, 0.34],
      [0.72, 0.265],
      [0.94, 0.186],
      [1.0, 0.16],
      [1.05, 0.148],
      [1.31, 0.149],
      [1.36, 0.16],
    ],
    ticks: [50, 50],
    angle: 2.7,
    name: 'ERLENMEYER',
  },
  cylinder: {
    capacity: 100,
    thickness: 0.007,
    floor: 0.174,
    spout: 0.042,
    rim: 0.008,
    profile: [
      [0.13, 0.11],
      [0.145, 0.132],
      [0.164, 0.145],
      [0.22, 0.146],
      [1.99, 0.146],
      [2.04, 0.148],
      [2.08, 0.153],
    ],
    ticks: [1, 10],
    angle: 2.7,
    name: '20 °C',
  },
  tube: {
    capacity: 20,
    thickness: 0.005,
    floor: 0.155,
    rim: 0.008,
    profile: [
      [0.145, 0.002],
      [0.154, 0.033],
      [0.17, 0.054],
      [0.195, 0.071],
      [0.219, 0.079],
      [0.241, 0.082],
      [1.44, 0.083],
      [1.471, 0.086],
    ],
    angle: 1.85,
    name: 'BORO 3.3',
  },
  pipette: {
    capacity: 3,
    thickness: 0.0038,
    floor: 0.162,
    rim: 0.004,
    profile: [
      [0.16, 0.014],
      [0.182, 0.016],
      [0.36, 0.028],
      [0.465, 0.038],
      [0.5, 0.047],
      [0.545, 0.055],
      [0.77, 0.055],
      [0.81, 0.044],
      [0.845, 0.034],
      [1.08, 0.033],
      [1.105, 0.041],
    ],
    angle: 2.2,
    name: '3 mL',
  },
  bottle: {
    capacity: 125,
    thickness: 0.012,
    floor: 0.034,
    rim: 0.011,
    profile: [
      [0, 0.23],
      [0.014, 0.264],
      [0.042, 0.276],
      [0.075, 0.282],
      [0.625, 0.282],
      [0.705, 0.271],
      [0.765, 0.244],
      [0.812, 0.2],
      [0.845, 0.146],
      [0.867, 0.119],
      [0.9, 0.116],
      [1.01, 0.118],
    ],
    angle: 2.55,
    name: 'REAGENT',
  },
};

const instrumentBounds = {
  ...glassCatalog,
  ...equipmentCatalog,
  beaker: { radius: 0.395, height: 0.96 },
  flask: { radius: 0.424, height: 1.386 },
  cylinder: { radius: 0.294, height: 2.105 },
  tube: { radius: 0.24, height: 1.482 },
  pipette: { radius: 0.25, height: 1.405 },
  bottle: { radius: 0.585, height: 1.034 },
  rod: { radius: 0.86, height: 0.106 },
  funnel: { radius: 0.65, height: 1.177 },
};

const TAU = 2 * Math.PI;
const radialSegments = 64;

function solid(color, roughness = 0.43, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function mesh(parent, geo, material, order = 0) {
  const part = new THREE.Mesh(geo, material);
  part.castShadow = !material.transparent;
  part.receiveShadow = !material.transparent;
  part.renderOrder = order;
  parent.add(part);
  return part;
}

function cylinder(parent, rt, rb, h, y, mat, segments = 40) {
  const part = mesh(parent, new THREE.CylinderGeometry(rt, rb, h, segments), mat);
  part.position.y = y;
  return part;
}

function radiusAt(profile, y) {
  for (let i = 1; i < profile.length; i++) {
    const [a, r] = profile[i - 1],
      [b, s] = profile[i];
    if (y <= b) return THREE.MathUtils.lerp(r, s, THREE.MathUtils.clamp((y - a) / (b - a), 0, 1));
  }
  return profile.at(-1)[1];
}

// Piecewise conical frusta keep graduations, fill heights and the rendered silhouette in agreement.
function cavity(spec) {
  const levels = [[spec.floor, radiusAt(spec.profile, spec.floor)]];
  levels.push(...spec.profile.filter(([h]) => h > spec.floor));
  return levels.map(([height, radius]) => [height, Math.max(0.001, radius - spec.thickness)]);
}

function volume(r1, r2, h) {
  return (Math.PI * h * (r1 * r1 + r1 * r2 + r2 * r2)) / 3;
}

function heightForMl(profile, ml) {
  let left = ml / 1000;
  for (let i = 1; i < profile.length; i++) {
    const [a, r] = profile[i - 1],
      [b, s] = profile[i];
    const span = b - a,
      full = volume(r, s, span);
    if (left <= full) {
      let lo = 0,
        hi = 1;
      for (let j = 0; j < 17; j++) {
        const x = (lo + hi) / 2;
        if (volume(r, r + (s - r) * x, span * x) < left) lo = x;
        else hi = x;
      }
      return a + (span * (lo + hi)) / 2;
    }
    left -= full;
  }
  return profile.at(-1)[0];
}

function lathe(profile, segments = radialSegments) {
  return new THREE.LatheGeometry(
    profile.map(([h, r]) => new THREE.Vector2(r, h)),
    segments,
  );
}

function spoutShape(spec, angle, y) {
  if (!spec.spout) return 0;
  const t = (y - spec.profile.at(-1)[0] + 0.115) / 0.115;
  const delta = Math.atan2(Math.sin(angle + 1.03), Math.cos(angle + 1.03));
  return (
    spec.spout * Math.exp((-delta * delta) / 0.081) * Math.pow(THREE.MathUtils.clamp(t, 0, 1), 2.35)
  );
}

function modifySpout(geometry, spec) {
  if (!spec.spout) return geometry;
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const a = Math.atan2(x, z),
      d = spoutShape(spec, a, y);
    pos.setXYZ(i, x + d * Math.sin(a), y + d * 0.16, z + d * Math.cos(a));
  }
  geometry.computeVertexNormals();
  return geometry;
}

function loop(parent, radius, y, tubeRadius, material, order = 0, spec = null) {
  const vertices = [];
  for (let i = 0; i < 64; i++) {
    const a = (TAU * i) / 64,
      d = spec ? spoutShape(spec, a, y) : 0;
    vertices.push(
      new THREE.Vector3(Math.sin(a) * (radius + d), y + d * 0.16, Math.cos(a) * (radius + d)),
    );
  }
  const path = new THREE.CatmullRomCurve3(vertices, true);
  return mesh(parent, new THREE.TubeGeometry(path, 64, tubeRadius, 8, true), material, order);
}

function glassMaterial(tint = '#d5eeeb', opacity = 0.22) {
  return new THREE.MeshPhysicalMaterial({
    color: tint,
    roughness: 0.1,
    metalness: 0.055,
    envMapIntensity: 1.6,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
    ior: 1.47,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.FrontSide,
  });
}

// Angle-dependent edge attenuation keeps a clear vessel visible against a bright tiled wall.
function opticalEdge(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `
    float rimAngle = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.5);
    outgoingLight = mix(outgoingLight, vec3(.043, .092, .094), .7 * rimAngle);
    diffuseColor.a = min(1.0, diffuseColor.a + rimAngle * .54);
    #include <opaque_fragment>
  `,
  );
}

function glassBody(parent, spec, inside, type) {
  const bottom = spec.profile[0][0],
    top = spec.profile.at(-1);
  const amber = type === 'bottle' || spec.amber;
  const mat = spec.opaque ? solid(spec.opaque, .22) : glassMaterial(amber ? '#834b22' : spec.polymer ? '#e7eeee' : '#a5c6c3', amber ? .6 : spec.polymer ? .49 : .14);
  if (!amber && !spec.opaque && !spec.polymer) mat.onBeforeCompile = opticalEdge;
  // The inner profile folds back down from the lip to form the visible mouth and the thick foot.
  const outline = [[bottom, 0], ...spec.profile, ...inside.slice().reverse(), [spec.floor, 0]];
  const body = mesh(parent, modifySpout(lathe(outline), spec), mat, 3);
  body.name = 'glass';
  if (spec.opaque || spec.polymer) {
    loop(parent, top[1] - spec.thickness * .35, top[0], spec.rim, mat, 4, spec);
    return;
  }
  const edge = glassMaterial(amber ? '#d59a54' : '#cde2df', amber ? 0.82 : 0.57);
  loop(parent, top[1] - spec.thickness * 0.35, top[0], spec.rim, edge, 4, spec);
  const edgeTint = new THREE.MeshBasicMaterial({
    color: amber ? '#76491e' : '#527674',
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  loop(parent, top[1] - 0.001, top[0] - spec.rim * 0.64, spec.rim * 0.25, edgeTint, 4, spec);
  if (type !== 'tube' && type !== 'pipette') {
    const y = bottom + 0.017;
    loop(parent, radiusAt(spec.profile, y) - 0.002, y, Math.min(0.009, spec.thickness), edge, 3);
  }
  // Narrow studio reflections follow the actual outer profile instead of flat painted outlines.
  const highlight = new THREE.MeshBasicMaterial({
    color: '#f4fffd',
    transparent: true,
    opacity: amber ? 0.24 : 0.3,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const [a, width] of [
    [-0.78, 0.034],
    [1.12, 0.018],
  ]) {
    const strip = surfaceStrip(spec.profile, a, width, 0.0011, 0.045, 0.085);
    mesh(parent, strip, highlight, 4);
  }
}

function surfaceStrip(profile, center, angle, offset, trimBase = 0, trimTop = 0) {
  const bottom = profile[0][0] + trimBase,
    top = profile.at(-1)[0] - trimTop;
  const levels = [bottom, ...profile.map(([y]) => y).filter((y) => y > bottom && y < top), top];
  const vertices = [],
    uv = [],
    indices = [];
  const segments = Math.max(2, Math.ceil(angle * 14));
  for (let j = 0; j < levels.length; j++) {
    const y = levels[j],
      r = radiusAt(profile, y) + offset;
    for (let i = 0; i <= segments; i++) {
      const f = i / segments,
        a = center + (f - 0.5) * angle;
      vertices.push(Math.sin(a) * r, y, Math.cos(a) * r);
      uv.push(f, (y - bottom) / (top - bottom));
      if (i < segments && j < levels.length - 1) {
        const n = j * (segments + 1) + i;
        indices.push(n, n + 1, n + segments + 1, n + 1, n + segments + 2, n + segments + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function marking(parent, spec, inside, type) {
  if (typeof document === 'undefined') return;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d');
  const base = spec.profile[0][0],
    max = spec.profile.at(-1)[0],
    py = (y) => 1024 * (1 - (y - base) / (max - base));
  let tone = type === 'cylinder' || type === 'pipette' || type === 'tube' ? '#275477' : '#355063';
  if (spec.ticks) {
    ctx.shadowColor = 'rgba(242,249,248,.85)';
    ctx.shadowBlur = 2;
    ctx.shadowOffsetX = 0.7;
  }
  const line = (x, y, end, w = 4) => {
    ctx.strokeStyle = tone;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(end, y);
    ctx.stroke();
  };
  const textAt = (text, x, y, size, weight = 600) => {
    ctx.font = weight + ' ' + size + 'px Arial, sans-serif';
    ctx.fillStyle = tone;
    ctx.fillText(text, x, y);
  };
  if (spec.ticks) {
    const [step, major] = spec.ticks;
    const fine = type === 'cylinder' || ['cylinder','straightPipette','burette','syringe'].includes(spec.kind);
    const count = Math.round(spec.capacity / step);
    for (let i = spec.reversed ? 0 : 1; i <= count; i++) {
      const ml = i * step;
      const y = py(heightForMl(inside, ml));
      const reading = Number((spec.reversed ? spec.capacity - ml : ml).toFixed(3));
      const isMajor = Math.abs(reading / major - Math.round(reading / major)) < 1e-6;
      if (fine) {
        line(60, y, isMajor ? 245 : ml % 5 === 0 ? 193 : 140, isMajor ? 2.4 : 1.3);
        if (isMajor) textAt(String(reading), 264, y + 6, 21);
      } else {
        line(61, y, isMajor ? 157 : 120, isMajor ? 4 : 3);
        if (isMajor) textAt(String(reading), 168, y + 10, 32);
      }
    }
    if (fine) textAt('mL', 260, py(heightForMl(inside, spec.capacity)) - 15, 23);
    else {
      textAt('CL', 313, py(max * 0.55), 72, 750);
      line(310, py(max * 0.55) + 14, 445, 4);
      textAt(spec.capacity + ' mL', 309, py(max * 0.55) + 59, 37);
      const stock = spec.polymer ? (spec.material==='聚丙烯'?'PP':'PE') : spec.material==='钠钙玻璃'?'GLASS':'BORO 3.3';
      textAt(stock, 309, py(max * 0.55) + 89, 22);
    }
  } else if (spec.singleMark) {
    const calibration = heightForMl(inside, spec.capacity);
    const ink = solid('#31577a', .45);
    loop(parent, radiusAt(spec.profile,calibration) + .0006, calibration, Math.min(.004, max * .0015), ink, 5);
    textAt(spec.capacity + ' mL', 82, py(base + (max-base)*.49), 56);
  } else if (spec.family) {
    textAt(spec.capacity + ' mL', 82, py(base + (max-base)*.48), 55);
  } else if (type === 'bottle') {
    const y = py(0.57),
      h = py(0.21) - y;
    ctx.fillStyle = '#ebe8d8';
    ctx.fillRect(53, y, 410, h);
    ctx.fillStyle = '#345755';
    ctx.fillRect(53, y, 410, 44);
    tone = '#f3f2de';
    textAt('C H E M L A B', 76, y + 31, 25);
    tone = '#243934';
    textAt('Reagent', 77, y + 133, 71, 630);
    textAt('125 mL', 80, y + 199, 48);
    line(79, y + 229, 424, 2);
    textAt('BOROSILICATE  /  3.3', 80, y + 277, 24, 550);
  } else if (type === 'tube') {
    textAt('CL', 160, py(1.24), 67);
  } else {
    textAt('3 mL', 104, py(0.735), 85);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  mesh(parent, surfaceStrip(spec.profile, 0.12, spec.angle, 0.0017), mat, 5);
}

function rack(parent, type) {
  const isTube = type === 'tube',
    hole = isTube ? 0.093 : 0.066;
  const base = solid('#a26a40', 0.52),
    top = solid('#bf8c58', 0.47),
    metal = solid('#a4b1b0', 0.33, 0.72);
  cylinder(parent, 0.216, 0.225, 0.052, 0.031, base, 48);
  cylinder(parent, 0.21, 0.214, 0.015, 0.064, top);
  const socket = solid('#494844', 0.64);
  cylinder(parent, hole * 0.68, hole * 0.9, isTube ? 0.061 : 0.069, 0.102, socket);
  for (const x of [-0.153, 0.153]) {
    const post = cylinder(parent, 0.014, 0.017, 0.355, 0.243, metal, 12);
    post.position.x = x;
  }
  // An actual opening lets the test tube or pipette pass through the wooden collar.
  const shape = new THREE.Shape();
  shape.absellipse(0, 0, 0.208, 0.127, 0, TAU, false, 0);
  const cutout = new THREE.Path();
  cutout.absarc(0, 0, hole, 0, TAU, true);
  shape.holes.push(cutout);
  const plate = mesh(
    parent,
    new THREE.ExtrudeGeometry(shape, {
      depth: 0.033,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.006,
      bevelThickness: 0.004,
      curveSegments: 32,
    }),
    top,
  );
  plate.rotation.x = -Math.PI / 2;
  plate.position.y = 0.397;
}

function addCap(parent, spec) {
  const ribMat = solid('#314f61', 0.4, 0.06);
  const cap = new THREE.Group();
  cap.userData.stationary = true;
  cap.userData.staysOnBench = true;
  parent.add(cap);
  cap.position.set(0.403, 0.005, 0.021);
  cylinder(cap, 0.141, 0.128, 0.023, 0.013, ribMat);
  const ribs = 120,
    coords = [],
    indices = [];
  for (const h of [0.019, 0.134, 0.149]) {
    for (let i = 0; i < ribs; i++) {
      const angle = (TAU * i) / ribs,
        radius = 0.137 + (i % 2 === 0 ? 0.008 : 0) - (h > 0.14 ? 0.007 : 0);
      coords.push(Math.sin(angle) * radius, h, Math.cos(angle) * radius);
    }
  }
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < ribs; i++) {
      const a = j * ribs + i,
        b = j * ribs + ((i + 1) % ribs);
      indices.push(a, b, a + ribs, b, b + ribs, a + ribs);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  mesh(cap, g, ribMat);
  const liner = solid('#bfcbc4', 0.66);
  cylinder(cap, 0.119, 0.119, 0.016, 0.028, liner);
  const wall = lathe([
    [0.149, 0.134],
    [0.149, 0.123],
    [0.035, 0.119],
  ]);
  mesh(cap, wall, ribMat);
  const threads = glassMaterial('#d09a56', 0.75);
  const helix = [];
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * TAU * 2.2;
    helix.push(new THREE.Vector3(0.12 * Math.sin(a), 0.91 + (i / 96) * 0.083, 0.12 * Math.cos(a)));
  }
  mesh(
    parent,
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helix), 96, 0.0075, 6, false),
    threads,
    4,
  );
}

function rod(parent) {
  const mat = glassMaterial('#badbd7', 0.65);
  mat.onBeforeCompile = opticalEdge;
  const body = mesh(parent, new THREE.CapsuleGeometry(0.023, 1.6, 8, 24), mat, 3);
  body.rotation.z = Math.PI / 2;
  body.position.y = 0.074;
  for (const x of [-0.5, 0.5]) {
    const pad = mesh(parent, new THREE.BoxGeometry(0.09, 0.049, 0.13), solid('#65736f', 0.65));
    pad.userData.stationary = true;
    pad.userData.staysOnBench = true;
    pad.position.set(x, 0.026, 0);
  }
  const glint = new THREE.MeshBasicMaterial({
    color: '#edfff8',
    transparent: true,
    opacity: 0.69,
    depthWrite: false,
  });
  const stripe = mesh(parent, new THREE.CylinderGeometry(0.0027, 0.0027, 1.52, 8), glint, 4);
  stripe.rotation.z = Math.PI / 2;
  stripe.position.set(0, 0.091, 0.013);
}

function funnel(parent) {
  const outer = [
    [0.022, 0.028],
    [0.6, 0.028],
    [0.63, 0.031],
    [0.655, 0.041],
    [1.15, 0.328],
    [1.165, 0.331],
  ];
  const inner = outer.map(([y, r]) => [y, r - 0.0055]);
  const profile = [...outer, ...inner.reverse(), outer[0]];
  const shell = lathe(profile);
  const positions = shell.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    if (positions.getY(i) < 0.03) positions.setY(i, 0.022 + positions.getZ(i) * 0.58);
  }
  shell.computeVertexNormals();
  const glass = glassMaterial('#a5c6c3', 0.17);
  glass.onBeforeCompile = opticalEdge;
  mesh(parent, shell, glass, 3).name = 'glass';
  const rim = glassMaterial('#b4d4d2', 0.62);
  loop(parent, 0.329, 1.165, 0.008, rim, 4);
  const glint = new THREE.MeshBasicMaterial({
    color: '#e7fffb',
    opacity: 0.34,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  mesh(parent, surfaceStrip(outer, -0.87, 0.037, 0.0007, 0.055, 0.038), glint, 4);

  // The iron ring and its stand stay on the bench when the student mounts the funnel on a vessel.
  const stand = new THREE.Group();
  parent.add(stand);
  stand.userData.stationary = true;
  stand.userData.staysOnBench = true;
  const enamel = solid('#394948', 0.49, 0.32),
    steel = solid('#899697', 0.28, 0.79),
    black = solid('#2a3334', 0.57, 0.04);
  const base = mesh(stand, new THREE.BoxGeometry(0.41, 0.047, 0.51), enamel);
  base.position.set(-0.365, 0.027, 0);
  const shaft = cylinder(stand, 0.018, 0.018, 1.07, 0.577, steel, 24);
  shaft.position.x = -0.45;
  const collar = cylinder(stand, 0.048, 0.048, 0.095, 0.905, enamel, 20);
  collar.position.x = -0.45;
  const connector = mesh(stand, new THREE.CylinderGeometry(0.014, 0.014, 0.263, 16), steel);
  connector.rotation.z = Math.PI / 2;
  connector.position.set(-0.32, 0.908, 0);
  const thumbscrew = cylinder(stand, 0.033, 0.033, 0.065, 0, black, 12);
  thumbscrew.rotation.x = Math.PI / 2;
  thumbscrew.position.set(-0.45, 0.902, 0.068);
  loop(stand, 0.202, 0.908, 0.015, enamel);
}

function disposeInstrument(root) {
  const geometries = new Set(),
    materials = new Set(),
    textures = new Set();
  const fill = root.userData.fill;
  if (fill?.tiltData) {
    for (const g of [fill.tiltData.body, fill.tiltData.cap, fill.savedBody, fill.savedSurface]) {
      if (g) geometries.add(g);
    }
  }
  root.traverse((part) => {
    if (part.geometry) geometries.add(part.geometry);
    if (part.material) {
      const group = Array.isArray(part.material) ? part.material : [part.material];
      for (const material of group) {
        materials.add(material);
        if (material.map) textures.add(material.map);
      }
    }
  });
  for (const resource of [...geometries, ...textures, ...materials]) resource.dispose();
}

function createInstrument(type) {
  const root = new THREE.Group();
  root.name = type;
  root.userData.dispose = () => disposeInstrument(root);
  if (Object.hasOwn(equipmentCatalog,type)) {
    buildEquipment(type,root,createInstrument);
    return root;
  }
  if (Object.hasOwn(glassCatalog,type)) {
    buildGlassDetails(type,root);
    if (!glassProfiles[type]) return root;
  }
  if (type === 'rod') {
    rod(root);
    return root;
  }
  if (type === 'funnel') {
    funnel(root);
    return root;
  }
  const spec = glassProfiles[type] || vessels[type];
  if (!spec) throw new Error('Unknown instrument: ' + type);
  const inside = cavity(spec);
  if (type === 'tube' || type === 'pipette') {
    const holder = new THREE.Group();
    holder.userData.stationary = true;
    holder.userData.staysOnBench = true;
    root.add(holder);
    rack(holder, type);
  }
  if (type === 'cylinder') {
    const base = solid('#456570', 0.45, 0.03);
    cylinder(root, 0.257, 0.291, 0.047, 0.024, base, 6);
    cylinder(root, 0.248, 0.257, 0.025, 0.06, base, 6);
    cylinder(root, 0.148, 0.174, 0.097, 0.115, base);
  }
  if (type === 'pipette') {
    const rubber = solid('#414745', 0.8);
    const bulb = [
      [1.064, 0.037],
      [1.075, 0.057],
      [1.105, 0.06],
      [1.128, 0.047],
      [1.16, 0.055],
      [1.19, 0.074],
      [1.24, 0.086],
      [1.31, 0.083],
      [1.36, 0.06],
      [1.382, 0.032],
      [1.388, 0],
    ];
    mesh(root, lathe(bulb), rubber);
    loop(root, 0.053, 1.095, 0.006, rubber);
  }
  if (type === 'bottle') addCap(root, spec);
  if (!spec.rect) {
    glassBody(root, spec, inside, type);
    marking(root, spec, inside, type);
  }
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: '#9cc5c5',
    roughness: 0.21,
    metalness: 0,
    ior: 1.333,
    transparent: true,
    depthWrite: false,
    opacity: 0.7,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  const clipPlane = { value: new THREE.Vector4(0, 1, 0, 100) };
  bodyMat.onBeforeCompile = (shader) => {
    shader.uniforms.liquidPlane = clipPlane;
    shader.vertexShader =
      'varying vec3 liquidPosition;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n liquidPosition=position;',
      );
    shader.fragmentShader =
      'varying vec3 liquidPosition;\nuniform vec4 liquidPlane;\n' +
      shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\n if(dot(liquidPosition, liquidPlane.xyz)>liquidPlane.w) discard;',
      );
  };
  const fluid = mesh(root, new THREE.BufferGeometry(), bodyMat, 2);
  fluid.visible = false;
  const topMat = new THREE.MeshPhysicalMaterial({
    color: '#c1dce0',
    roughness: 0.11,
    clearcoat: 1,
    metalness: 0.1,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
  });
  const surface = mesh(root, new THREE.BufferGeometry(), topMat, 2);
  surface.visible = false;
  root.userData.fill = { inside, spec, fluid, surface, clipPlane, ml: -1 };
  return root;
}

function updateLiquid(group, fraction, color = '#b6d4de') {
  const fill = group.userData.fill;
  if (!fill) return;
  const { inside, spec, fluid, surface } = fill;
  const ml = THREE.MathUtils.clamp(Number(fraction) || 0, 0, 1) * spec.capacity;
  if (group.userData.setPlunger) group.userData.setPlunger(heightForMl(inside,ml));
  restoreUpright(fill);
  fluid.visible = surface.visible = ml > 0.000001;
  if (!fluid.visible) {
    fill.ml = 0;
    return;
  }
  fluid.material.color.set(color);
  const clearFactor = Math.min(fluid.material.color.r, fluid.material.color.g, fluid.material.color.b);
  fluid.material.color.lerp(new THREE.Color('#779c9e'), clearFactor * 0.8);
  fluid.material.opacity = THREE.MathUtils.lerp(0.52, 0.14, clearFactor);
  surface.material.color.copy(fluid.material.color);
  surface.material.opacity = THREE.MathUtils.lerp(0.48, 0.24, clearFactor);
  if (Math.abs(fill.ml - ml) < 0.000001) return;
  fill.ml = ml;
  if (spec.rect) {
    const {width,depth}=spec.rect, level=spec.floor+ml/(1000*width*depth);
    fluid.geometry.dispose();
    fluid.geometry=new THREE.BoxGeometry(width,level-spec.floor,depth).translate(0,(level+spec.floor)/2,0);
    surface.geometry.dispose();
    surface.geometry=new THREE.PlaneGeometry(width,depth).rotateX(-Math.PI/2).translate(0,level,0);
    return;
  }
  const top = heightForMl(inside, ml);
  const wallRadius = Math.max(0.001, radiusAt(inside, top) - 0.0008);
  const dip = Math.min(0.008, wallRadius * 0.064, (top - inside[0][0]) * 0.24);
  const sides = [
    [inside[0][0], 0],
    ...inside.filter(([y]) => y < top).map(([y, r]) => [y, Math.max(0.001, r - 0.0008)]),
    [top, wallRadius],
  ];
  fluid.geometry.dispose();
  fluid.geometry = lathe(sides);
  const meniscus = [
    [top, wallRadius],
    [top - dip * 0.65, wallRadius * 0.982],
    [top - dip * 0.97, wallRadius * 0.94],
    [top - dip, wallRadius * 0.8],
    [top - dip, 0],
  ];
  surface.geometry.dispose();
  surface.geometry = lathe(meniscus);
}

function restoreUpright(fill) {
  if (!fill.savedBody) return;
  fill.fluid.geometry = fill.savedBody;
  fill.surface.geometry = fill.savedSurface;
  fill.savedBody = fill.savedSurface = null;
  fill.clipPlane.value.set(0, 1, 0, 100);
}

// Fraction of a horizontal disk lying on the wet side of the gravity plane.
function diskFraction(t) {
  if (t <= -1) return 0;
  if (t >= 1) return 1;
  return (Math.acos(-t) + t * Math.sqrt(1 - t * t)) / Math.PI;
}

// Split each frustum at both wall tangencies. Even a shallow puddle in a wide
// beaker then contributes to the volume integral before any midpoint is wet.
function sliceSegments(profile, ny, horizontal, offset, visit) {
  for (let i = 1; i < profile.length; i++) {
    const [a, r] = profile[i - 1],
      [b, s] = profile[i],
      cuts = [0, 1];
    for (const side of [-1, 1]) {
      const lo = ny * a + side * horizontal * r,
        hi = ny * b + side * horizontal * s;
      if ((offset - lo) * (offset - hi) < 0) cuts.push((offset - lo) / (hi - lo));
    }
    cuts.sort((x, y) => x - y);
    for (let j = 1; j < cuts.length; j++) {
      const f = cuts[j - 1],
        g = cuts[j];
      visit(a + (b - a) * f, r + (s - r) * f, a + (b - a) * g, r + (s - r) * g);
    }
  }
}

function submergedVolume(profile, ny, horizontal, offset) {
  let total = 0;
  sliceSegments(profile, ny, horizontal, offset, (a, r, b, s) => {
    const midY = (a + b) * 0.5,
      midR = (r + s) * 0.5;
    const t = (offset - ny * midY) / (horizontal * midR);
    if (t >= 1) {
      total += volume(r, s, b - a);
      return;
    }
    if (t <= -1) return;
    // Four-point Gauss–Legendre quadrature on the partially submerged interval.
    for (const [node, weight] of quadrature) {
      const y = midY + (b - a) * 0.5 * node,
        radius = midR + (s - r) * 0.5 * node;
      total +=
        weight *
        (b - a) *
        0.5 *
        Math.PI *
        radius *
        radius *
        diskFraction((offset - ny * y) / (horizontal * radius));
    }
  });
  return total;
}

const quadrature = [
  [-0.86113631, 0.34785485],
  [-0.33998104, 0.65214515],
  [0.33998104, 0.65214515],
  [0.86113631, 0.34785485],
];

function pourAngleForVolume(group, fraction, direction) {
  const fill = group.userData.fill;
  if (!fill) return 0;
  if(fill.spec.rect) {
    const {width,depth}=fill.spec.rect;
    const dx=direction?.x??1,dz=direction?.z??0;
    const top=fill.inside.at(-1)[0], extent=(Math.abs(dx)*width+Math.abs(dz)*depth)*.5;
    const target=THREE.MathUtils.clamp(fraction,0,1)*fill.spec.capacity/1000;
    let lo=0,hi=Math.PI;
    for(let i=0;i<17;i++){
      const a=(lo+hi)/2, cs=Math.cos(a), sn=Math.sin(a);
      const volume=boxVolumeBelow(fill,new THREE.Vector3(dx*sn,cs,dz*sn),top*cs-extent*sn);
      if(volume>target) lo=a;else hi=a;
    }
    return (lo+hi)/2;
  }
  const data = (fill.tiltData ??= tiltData(fill));
  const profile = data.contour,
    [top, mouth] = profile.at(-1);
  const wanted = (THREE.MathUtils.clamp(fraction, 0, 1) * fill.spec.capacity) / 1000;
  let lo = 0,
    hi = Math.PI;
  for (let i = 0; i < 13; i++) {
    const angle = (lo + hi) * 0.5,
      cs = Math.cos(angle),
      sn = Math.sin(angle);
    const retained = submergedVolume(profile, cs, sn, top * cs - mouth * sn);
    if (retained > wanted) lo = angle;
    else hi = angle;
  }
  return (lo + hi) * 0.5;
}

function tiltData(fill) {
  const contour = fill.inside.map(([y, r]) => [y, Math.max(0.0005, r - 0.0008)]);
  const body = lathe([[contour[0][0], 0], ...contour]);
  const cap = new THREE.BufferGeometry();
  // Each of the three possible intervals per frustum uses up to 13 chord pairs.
  const maxVertices = contour.length * 3 * 13 * 2;
  for (const attribute of ['normal', 'position']) {
    cap.setAttribute(
      attribute,
      new THREE.BufferAttribute(new Float32Array(maxVertices * 3), 3).setUsage(THREE.DynamicDrawUsage),
    );
  }
  cap.setIndex(
    new THREE.BufferAttribute(new Uint16Array(maxVertices * 3), 1).setUsage(THREE.DynamicDrawUsage),
  );
  cap.setDrawRange(0, 0);
  body.computeBoundingSphere();
  cap.boundingSphere = body.boundingSphere.clone();
  return { body, cap, contour, previousUp: new THREE.Vector3() };
}

// localUp is the normalized world vertical transformed by the inverse vessel rotation.
function updateTiltedLiquid(group, localUp) {
  const fill = group.userData.fill;
  if (!fill?.fluid.visible) return;
  const { x: nx, y: ny, z: nz } = localUp;
  const h = Math.hypot(nx, nz);
  if (h < 0.008 && ny > 0) {
    restoreUpright(fill);
    return;
  }
  // A mouth-down dropper keeps its fluid in a bulb under pressure. Pour only
  // uses free-surface geometry on open vessels, at angles below a full inversion.
  if (h < 0.000001) return;
  if (fill.spec.rect) {
    tiltBox(fill, localUp);
    return;
  }
  const data = (fill.tiltData ??= tiltData(fill));
  if (fill.savedBody && data.previousUp.dot(localUp) > 0.99997) return;
  data.previousUp.copy(localUp);
  if (!fill.savedBody) {
    fill.savedBody = fill.fluid.geometry;
    fill.savedSurface = fill.surface.geometry;
    fill.fluid.geometry = data.body;
    fill.surface.geometry = data.cap;
  }
  let low = Infinity,
    high = -Infinity;
  for (const [y, r] of data.contour) {
    low = Math.min(low, ny * y - h * r);
    high = Math.max(high, ny * y + h * r);
  }
  for (let i = 0; i < 19; i++) {
    const middle = (high + low) * 0.5;
    if (submergedVolume(data.contour, ny, h, middle) < fill.ml / 1000) low = middle;
    else high = middle;
  }
  const offset = (high + low) * 0.5;
  fill.clipPlane.value.set(nx, ny, nz, offset);
  const cap = data.cap,
    pos = cap.attributes.position,
    normals = cap.attributes.normal,
    index = cap.index.array;
  const ux = nx / h,
    uz = nz / h;
  let vertices = 0,
    indices = 0;
  sliceSegments(data.contour, ny, h, offset, (a, r, b, s) => {
    const distance = offset - ny * (a + b) * 0.5;
    if (Math.abs(distance) >= h * (r + s) * 0.5 || b - a < 1e-9) return;
    for (let j = 0; j <= 12; j++) {
      // Cosine spacing resolves the rounded ends where a chord touches the wall.
      const f = 0.5 - 0.5 * Math.cos((Math.PI * j) / 12);
      const y = a + (b - a) * f,
        radius = r + (s - r) * f;
      const along = (offset - ny * y) / h,
        across = Math.sqrt(Math.max(0, radius * radius - along * along));
      for (const side of [-1, 1]) {
        pos.setXYZ(vertices, ux * along - side * uz * across, y, uz * along + side * ux * across);
        normals.setXYZ(vertices, nx, ny, nz);
        vertices++;
      }
      if (j > 0) {
        const a0 = vertices - 4,
          b0 = vertices - 2;
        index[indices++] = a0;
        index[indices++] = b0;
        index[indices++] = a0 + 1;
        index[indices++] = a0 + 1;
        index[indices++] = b0;
        index[indices++] = b0 + 1;
      }
    }
  });
  pos.needsUpdate = normals.needsUpdate = cap.index.needsUpdate = true;
  cap.setDrawRange(0, indices);
}

// The projection of a uniform rectangular volume is a sum of three independent
// uniform intervals. Inclusion/exclusion gives its exact fraction under a plane.
function boxVolumeBelow(fill,n,offset) {
  const {width,depth}=fill.spec.rect, floor=fill.spec.floor, top=fill.inside.at(-1)[0], height=top-floor;
  const lengths=[Math.abs(n.x)*width,Math.abs(n.y)*height,Math.abs(n.z)*depth].filter(x=>x>1e-6);
  const total=lengths.reduce((a,b)=>a+b,0);
  const t=offset-(floor+height*.5)*n.y+total*.5;
  const lower=Math.min(t,total-t), dim=lengths.length;
  let sum=0;
  if(lower>0)for(let mask=0;mask<(1<<dim);mask++){
    let rem=lower,sgn=1;
    for(let j=0;j<dim;j++)if(mask & (1<<j)){rem-=lengths[j];sgn=-sgn;}
    sum+=sgn*Math.max(0,rem)**dim;
  }
  const ratio=THREE.MathUtils.clamp(sum/(lengths.reduce((a,b)=>a*b,1)*[1,1,2,6][dim]),0,1);
  return width*depth*height*(t<=total/2?ratio:1-ratio);
}
function tiltBox(fill,n) {
  const {width,depth}=fill.spec.rect, floor=fill.spec.floor,top=fill.inside.at(-1)[0];
  if(!fill.tiltData){
    const vertices=[];
    for(const x of [-width/2,width/2])for(const y of [floor,top])for(const z of [-depth/2,depth/2])vertices.push(new THREE.Vector3(x,y,z));
    const cap=new THREE.BufferGeometry();
    for(const attr of ['position','normal'])cap.setAttribute(attr,new THREE.BufferAttribute(new Float32Array(36),3).setUsage(THREE.DynamicDrawUsage));
    const body=new THREE.BoxGeometry(width,top-floor,depth).translate(0,(top+floor)/2,0);
    body.computeBoundingSphere();cap.boundingSphere=body.boundingSphere.clone();
    fill.tiltData={body,cap,vertices};
  }
  const {body,cap,vertices}=fill.tiltData;
  if(!fill.savedBody){
    fill.savedBody=fill.fluid.geometry;fill.savedSurface=fill.surface.geometry;
    fill.fluid.geometry=body;fill.surface.geometry=cap;
  }
  const projections=vertices.map(v=>v.dot(n));
  let lo=Math.min(...projections),hi=Math.max(...projections);
  for(let i=0;i<24;i++){
    const mid=(lo+hi)/2;
    if(boxVolumeBelow(fill,n,mid)<fill.ml/1000)lo=mid;else hi=mid;
  }
  const d=(lo+hi)/2, points=[];
  fill.clipPlane.value.set(n.x,n.y,n.z,d);
  for(let i=0;i<8;i++)for(const bit of [1,2,4]){
    const j=i^bit;if(j<=i)continue;
    const a=projections[i]-d,b=projections[j]-d;
    if(a*b>0||Math.abs(a-b)<1e-10)continue;
    const p=vertices[i].clone().lerp(vertices[j],a/(a-b));
    if(!points.some(q=>q.distanceToSquared(p)<1e-14))points.push(p);
  }
  const centre=new THREE.Vector3();for(const p of points)centre.add(p);centre.divideScalar(points.length||1);
  const tangent=new THREE.Vector3(1,0,0);
  if(Math.abs(tangent.dot(n))>.9)tangent.set(0,0,1);
  tangent.cross(n).normalize();
  const normalCross=new THREE.Vector3().crossVectors(n,tangent);
  const phase=p=>Math.atan2(p.dot(normalCross)-centre.dot(normalCross),p.dot(tangent)-centre.dot(tangent));
  points.sort((a,b)=>phase(a)-phase(b));
  const pos=cap.attributes.position, normals=cap.attributes.normal;
  let k=0;
  for(let i=1;i+1<points.length;i++)for(const p of [points[0],points[i],points[i+1]]){
    pos.setXYZ(k,p.x,p.y,p.z);normals.setXYZ(k,n.x,n.y,n.z);k++;
  }
  pos.needsUpdate=normals.needsUpdate=true;cap.setDrawRange(0,k);
}

  return {
    instrumentBounds: instrumentBounds,
    createInstrument: createInstrument,
    updateLiquid: updateLiquid,
    pourAngleForVolume: pourAngleForVolume,
    updateTiltedLiquid: updateTiltedLiquid
  };
})();
  var instrumentBounds = __m.instrumentBounds;
  var createInstrument = __m.createInstrument;
  var updateLiquid = __m.updateLiquid;
  var pourAngleForVolume = __m.pourAngleForVolume;
  var updateTiltedLiquid = __m.updateTiltedLiquid;

  window.ChemLab = {
    THREE: THREE,
    createInstrument: createInstrument,
    updateLiquid: updateLiquid,
    updateTiltedLiquid: updateTiltedLiquid,
    instrumentBounds: instrumentBounds,
    pourAngleForVolume: pourAngleForVolume
  };
})();
