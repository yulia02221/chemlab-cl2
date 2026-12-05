/* ui.js — 数据面板、状态条、器材说明卡 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  /* 三点式说明：① 名称 ② 在本实验中的作用 ③ 注意事项 */
  var INFO = {
    stand: {
      name: "铁架台",
      spec: "铸铁底座 22×14 cm · 镀铬立杆 56 cm · 铁圈 + 铁夹",
      role: [
        "铁圈托住石棉网，石棉网上放圆底烧瓶，酒精灯从下方加热。",
        "铁夹夹住瓶颈，把烧瓶固定在加热位置，防止受热时滑动。",
        "整套发生装置的重心落在底座上，保证加热时稳定。"
      ],
      warn: [
        "铁圈高度要调好，使酒精灯外焰正好烧到石棉网。",
        "夹持玻璃必须垫橡胶衬垫，不能直接用铁夹夹紧。",
        "加热前先确认烧瓶外壁干燥。"
      ]
    },
    flask: {
      name: "圆底烧瓶",
      spec: "250 mL · 硼硅玻璃 3.3 · 圆底受热均匀",
      role: [
        "发生装置的反应容器，装入二氧化锰和浓盐酸。",
        "圆底受热面积大、均匀，加热时不易炸裂。",
        "瓶口向上，利于气体从导管导出。"
      ],
      warn: [
        "加热时必须垫石棉网，不能直接用火焰烧瓶底。",
        "瓶内液体不超过容积的 2/3。",
        "瓶外壁有水珠时不能加热。"
      ]
    },
    sep: {
      name: "分液漏斗",
      spec: "125 mL · 梨形 · 聚四氟乙烯活塞 · 玻璃塞",
      role: [
        "盛放浓盐酸，通过活塞控制加酸速率。",
        "使反应速率可控，避免产气过猛。",
        "活塞关闭时装置与外界隔绝，是检漏的关键部件。"
      ],
      warn: [
        "检漏时必须先关闭活塞，否则装置不密闭。",
        "加酸后要盖好玻璃塞，防止盐酸挥发。",
        "实验结束必须先熄灯、再关活塞，顺序不能反。"
      ]
    },
    lamp: {
      name: "酒精灯",
      spec: "250 mL · 玻璃灯壶 · 棉灯芯 · 陶瓷灯芯管",
      role: [
        "提供反应所需的温度。二氧化锰与浓盐酸在常温下反应很慢，需要加热。",
        "外焰温度最高，用外焰加热石棉网。",
        "同时用于气密性检查：微热烧瓶使瓶内气体膨胀。"
      ],
      warn: [
        "灯内酒精不超过 2/3，也不能少于 1/4。",
        "绝对禁止向燃着的酒精灯里添加酒精。",
        "熄灭时用灯帽盖灭，不能用嘴吹。"
      ]
    },
    lampCap: {
      name: "酒精灯帽",
      spec: "玻璃质 · 磨口盖",
      role: [
        "盖灭火焰，隔绝空气。",
        "防止灯内酒精挥发。",
        "用完后盖好灯帽，灯芯不易结焦。"
      ],
      warn: [
        "盖灭后要再提起一次再盖上，防止形成负压吸住。",
        "不能用水浇灭酒精灯。"
      ]
    },
    stopper: {
      name: "双孔橡胶塞",
      spec: "6 号 · 上窄下宽锥形 · 双孔",
      role: [
        "把烧瓶口封死，保证发生装置气密。",
        "两个孔分别固定分液漏斗和导气管。",
        "锥形结构使塞入越深越紧，不易漏气。"
      ],
      warn: [
        "塞紧即可，不要过度用力，避免压裂瓶口。",
        "使用前检查是否老化开裂。",
        "塞子与瓶口之间不能有缝隙。"
      ]
    },
    delivery: {
      name: "导气管",
      spec: "外径 6 mm 玻璃管 · 弯成直角 · 穿过橡胶塞",
      role: [
        "把烧瓶中生成的氯气引出，送往洗气瓶。",
        "上端穿过橡胶塞，下端接橡胶管。",
        "是整条气路的起点。"
      ],
      warn: [
        "插入橡胶塞前用水润湿，避免折断。",
        "接口处要插紧，不能漏气。",
        "不能贴住瓶壁。"
      ]
    },
    wash1: {
      name: "洗气瓶①（饱和食盐水）",
      spec: "125 mL · 广口瓶 + 双孔塞 · 长进短出",
      role: [
        "装饱和食盐水，除去氯气中混有的氯化氢。",
        "氯化氢极易溶于水，而氯气在饱和食盐水中溶解度很小。",
        "长导管进、短导管出，气体与液体充分接触。"
      ],
      warn: [
        "进气必须走长导管（伸入液面以下），出气走短导管。",
        "装反了气体就不经液体，除杂失效。",
        "液面要高于长导管末端。"
      ]
    },
    wash2: {
      name: "洗气瓶②（浓硫酸）",
      spec: "125 mL · 广口瓶 + 双孔塞 · 长进短出",
      role: [
        "装浓硫酸，干燥氯气，除去水蒸气。",
        "干燥的氯气才能使干燥的有色布条不褪色。",
        "放在除 HCl 之后，避免重新带入水汽。"
      ],
      warn: [
        "浓硫酸有强腐蚀性，取用要小心。",
        "必须放在饱和食盐水之后，否则氯气又变湿。",
        "不能与除杂顺序颠倒。"
      ]
    },
    collect: {
      name: "集气瓶",
      spec: "250 mL · 广口瓶 + 双孔塞 · 向上排空气法",
      role: [
        "用向上排空气法收集氯气。氯气密度约为空气的 2.5 倍。",
        "长导管进、短导管出，空气从短管被排出。",
        "瓶后放一张白纸，便于观察黄绿色气体充满的程度。"
      ],
      warn: [
        "导管必须伸到瓶底附近，否则排不净空气。",
        "收集时瓶口向上，不能倒置。",
        "验满要在短导管出口处放湿润的淀粉-KI 试纸。"
      ]
    },
    prop: {
      name: "性质验证瓶",
      spec: "250 mL · 广口瓶 + 双孔塞 · 内悬四条试纸与布条",
      role: [
        "验证氯气的性质：干燥布条不褪色、湿润布条褪色。",
        "湿润的淀粉-KI 试纸变蓝，说明氯气有强氧化性。",
        "湿润的蓝色石蕊试纸先变红后褪色，说明氯水呈酸性且有漂白性。"
      ],
      warn: [
        "干燥与湿润的布条必须同时放入，才能形成对照。",
        "布条要悬在瓶内，不能贴住瓶壁。",
        "试纸要保持湿润，干试纸不变色。"
      ]
    },
    beaker: {
      name: "烧杯（尾气吸收）",
      spec: "250 mL · 盛 2 mol/L NaOH 溶液 200 mL",
      role: [
        "盛氢氧化钠溶液，吸收多余的氯气，防止污染空气。",
        "反应：Cl₂ + 2NaOH → NaCl + NaClO + H₂O。",
        "倒扣漏斗的边缘浸在液面下，形成液封。"
      ],
      warn: [
        "氯气有毒，绝不能直接排入空气。",
        "NaOH 溶液要足量，吸收液变黄绿说明已接近饱和。",
        "吸收液用后要妥善处理。"
      ]
    },
    funnel: {
      name: "倒扣漏斗",
      spec: "玻璃漏斗 · 口径 66 mm · 倒扣在吸收液中",
      role: [
        "把尾气导入 NaOH 溶液，增大气体与液体的接触面积。",
        "漏斗边缘浸入液面以下，气体先充满漏斗再逸出。",
        "本身即为防倒吸装置：即使产生负压，液体也只会升到漏斗颈，不会倒吸进前面装置。"
      ],
      warn: [
        "漏斗边缘必须浸在液面以下。",
        "边缘露出液面，氯气就会直接逸出。",
        "不能用普通导管代替，否则容易倒吸。"
      ]
    },
    card: {
      name: "白纸板",
      spec: "衬在集气瓶后方",
      role: [
        "作为黄绿色气体的背景，氯气本身无色透明感弱，靠背景衬托才看得清。",
        "便于判断气体充满到哪一高度。",
        "同时挡住后方的实验室背景，减少干扰。"
      ],
      warn: [
        "白纸要正对集气瓶。",
        "不能挡住导管。"
      ]
    },
    dish: {
      name: "表面皿",
      spec: "玻璃 · 直径 94 mm",
      role: [
        "盛放备用的试纸。",
        "点击淀粉-KI 试纸可把它移到集气瓶出口，用于验满。",
        "保持试纸干净，不受污染。"
      ],
      warn: [
        "试纸要保持湿润。",
        "取放试纸要用镊子，不能用手直接捏。"
      ]
    },
    hcl: {
      name: "浓盐酸",
      spec: "36% HCl · 分析纯 · 棕色瓶保存",
      role: [
        "反应物之一。MnO₂ + 4HCl(浓) —Δ→ MnCl₂ + Cl₂↑ + 2H₂O。",
        "必须用浓盐酸，稀盐酸与二氧化锰不反应。",
        "易挥发出 HCl 气体，所以产物中混有 HCl，需要除杂。"
      ],
      warn: [
        "浓盐酸有强挥发性和腐蚀性，取用时在通风橱中操作。",
        "不能用手直接接触。",
        "必须用浓盐酸，用稀盐酸反应不发生。"
      ]
    },
    mno2: {
      name: "二氧化锰",
      spec: "MnO₂ · 黑色粉末 · 分析纯",
      role: [
        "反应的氧化剂，把 HCl 中的氯从 −1 价氧化为 0 价。",
        "与浓盐酸共热生成氯气。",
        "反应后生成浅粉色的 MnCl₂ 溶液。"
      ],
      warn: [
        "二氧化锰不溶于水，反应后有黑色残渣。",
        "取用粉末用药匙，不能用手抓。",
        "用量要控制，避免产气过猛。"
      ]
    },
    "strip-dry": {
      name: "干燥有色布条",
      spec: "红色棉布 · 干燥",
      role: [
        "对照实验。干燥的氯气不能使干燥的有色布条褪色。",
        "与湿润布条同时放入，说明褪色需要水参与。",
        "证明干燥氯气没有漂白性。"
      ],
      warn: [
        "必须真正干燥，否则会误判。",
        "与湿润布条要同时放入、同时取出。"
      ]
    },
    "strip-wet": {
      name: "湿润有色布条",
      spec: "红色棉布 · 蘸水",
      role: [
        "氯气溶于水生成 HCl 和 HClO，HClO 有强漂白性。",
        "湿润布条褪色，证明氯水有漂白性。",
        "与干燥布条形成对照。"
      ],
      warn: [
        "布条要湿润但不能滴水。",
        "褪色需要时间，观察要耐心。"
      ]
    },
    "strip-ki": {
      name: "湿润淀粉-KI 试纸",
      spec: "淀粉 + 碘化钾 · 湿润",
      role: [
        "Cl₂ + 2KI → 2KCl + I₂，生成的碘遇淀粉变蓝。",
        "证明氯气有强氧化性，能把 I⁻ 氧化成 I₂。",
        "是检验氯气存在的常用方法。"
      ],
      warn: [
        "试纸必须湿润，干试纸不变色。",
        "变蓝后久置会褪色（I₂ 被进一步氧化）。"
      ]
    },
    "strip-litmus": {
      name: "湿润蓝色石蕊试纸",
      spec: "蓝色石蕊 · 湿润",
      role: [
        "先变红：氯气与水反应生成盐酸和次氯酸，溶液呈酸性。",
        "后褪色：次氯酸的漂白性使红色褪去。",
        "同时说明氯水的酸性和漂白性。"
      ],
      warn: [
        "先变红后褪色，褪色需要一点时间。",
        "试纸要保持湿润。"
      ]
    },
    fulltest: {
      name: "验满用淀粉-KI 试纸",
      spec: "淀粉 + 碘化钾 · 湿润",
      role: [
        "放在集气瓶的短导管出口。",
        "只有当瓶内氯气充满、开始从短管逸出时，试纸才变蓝。",
        "试纸变蓝即说明集气瓶已收集满。"
      ],
      warn: [
        "试纸要放在出口处，不能伸进瓶内。",
        "必须湿润。",
        "变蓝后移开，不能一直放在出口。"
      ]
    },
    spare: {
      name: "备用石蕊试纸",
      spec: "蓝色石蕊 · 湿润",
      role: [
        "备用试纸，观察氯气对石蕊的作用。",
        "与瓶内试纸形成对照。"
      ],
      warn: [
        "保持湿润。",
        "取放要用镊子。"
      ]
    },
    hose: {
      name: "橡胶连接管",
      spec: "乳胶管 · 外径 9 mm · 天然色半透明",
      role: [
        "连接各装置，使气路连续。",
        "柔软有弹性，便于装配和调整位置。",
        "接口处靠弹性箍紧密封。"
      ],
      warn: [
        "接口必须插紧，不能漏气。",
        "不能被夹子压死。",
        "老化发黏的橡胶管要更换。"
      ]
    },

    /* ---------------- 后排：性质验证区 ---------------- */
    "burn-na": {
      name: "集气瓶（钠燃烧用）",
      spec: "预先收集满氯气 · 瓶底铺一层细沙",
      role: [
        "盛放氯气，做钠在氯气中燃烧的实验。",
        "瓶底的细沙承接熔化的钠，防止瓶底受热不均而炸裂。"
      ],
      warn: [
        "取下玻璃片后要尽快把燃烧匙伸进去，减少氯气逸出。",
        "钠要切成绿豆大小，表面的煤油要用滤纸吸干。",
        "实验要在通风橱里做。"
      ]
    },
    "burn-cu": {
      name: "集气瓶（铜丝燃烧用）",
      spec: "预先收集满氯气",
      role: [
        "盛放氯气，做铜丝在氯气中燃烧的实验。",
        "燃烧后加少量水，固体产物溶解成蓝绿色 CuCl₂ 溶液。"
      ],
      warn: [
        "铜丝要绕成螺旋状，末端伸进燃烧匙。",
        "加热到红热再伸入瓶中。",
        "氯气有毒，取下玻璃片后不要久置。"
      ]
    },
    "burn-fe": {
      name: "集气瓶（铁丝燃烧用）",
      spec: "预先收集满氯气",
      role: [
        "盛放氯气，做铁丝在氯气中燃烧的实验。",
        "燃烧后加少量水，固体产物溶解成棕黄色 FeCl₃ 溶液。"
      ],
      warn: [
        "铁丝要绕成螺旋状，末端伸进燃烧匙。",
        "加热到红热再伸入瓶中。",
        "氯气有毒，取下玻璃片后不要久置。"
      ]
    },
    h2bottle: {
      name: "集气瓶（氢气燃烧用）",
      spec: "预先收集满氯气 · 瓶口不盖玻璃片",
      role: [
        "盛放氯气，做氢气在氯气中燃烧的实验。",
        "导气管一直伸到瓶里，氢气在管口处被点燃。"
      ],
      warn: [
        "必须先通氢气把瓶内空气排尽，再点燃，否则会爆炸。",
        "点燃后不能把导管从瓶里抽出来。",
        "产物 HCl 遇空气中的水汽形成白雾。"
      ]
    },
    h2src: {
      name: "氢气发生装置",
      spec: "试管 · 锌粒 + 稀硫酸 · 单孔塞 + 导气管",
      role: [
        "用锌粒和稀硫酸制取氢气：Zn + H₂SO₄ → ZnSO₄ + H₂↑。",
        "氢气经导气管通入氯气瓶中。"
      ],
      warn: [
        "先检查气密性。",
        "导管口要伸到液面以上，防止液体被压出。",
        "实验结束后先撤出导管，再停止加酸。"
      ]
    },
    "tube-nacl": {
      name: "试管（NaCl 溶液）",
      spec: "氯化钠溶液 · 待检液",
      role: [
        "检验氯离子：滴入 AgNO₃ 溶液，生成白色 AgCl 沉淀。",
        "反应：AgNO₃ + NaCl → AgCl↓ + NaNO₃。"
      ],
      warn: [
        "滴管不能伸进试管里，也不能碰到试管内壁。",
        "滴入后要振荡试管。",
        "AgCl 不溶于稀硝酸，可用来与碳酸盐沉淀区分。"
      ]
    },
    "tube-agno3": {
      name: "试管（AgNO₃ 溶液）",
      spec: "硝酸银溶液 · 检验试剂",
      role: [
        "提供 Ag⁺，与溶液中的 Cl⁻ 结合生成白色 AgCl 沉淀。",
        "Ag⁺ + Cl⁻ → AgCl↓。"
      ],
      warn: [
        "AgNO₃ 溶液见光会分解，要避光保存。",
        "银盐会腐蚀皮肤、染黑手指，取用要小心。",
        "废液要回收，不能直接倒进下水道。"
      ]
    },
    dropper: {
      name: "胶头滴管",
      spec: "玻璃管 + 橡胶头",
      role: [
        "吸取并逐滴加入少量液体。",
        "本实验用来滴加 AgNO₃ 溶液和蒸馏水。"
      ],
      warn: [
        "滴管不能伸进容器，更不能碰到容器内壁。",
        "不能平放或倒置，防止液体倒流腐蚀胶头。",
        "用完要立即放回原试剂瓶。"
      ]
    },
    rack: {
      name: "试管架",
      spec: "木质 · 可放多支试管",
      role: [
        "固定并摆放试管，防止试管滚落或倾倒。"
      ],
      warn: [
        "试管要竖直插在孔里。",
        "不要放在桌边，防止碰翻。"
      ]
    },
    ministand: {
      name: "小铁架台",
      spec: "铁底座 + 立杆 + 十字夹 + 横臂 + 夹环",
      role: [
        "夹住燃烧匙的柄，把燃烧匙悬在集气瓶口正上方。",
        "点燃后整体沿立杆下滑，把燃烧匙送进瓶里。"
      ],
      warn: [
        "横臂要夹紧，燃烧匙不能晃动。",
        "下降时动作要慢，防止碰碎瓶口。"
      ]
    },
    "spoon-na": {
      name: "燃烧匙（钠）",
      spec: "铜匙 + 绿豆大小的钠块",
      role: [
        "盛放钠块，在氯气中点燃：2Na + Cl₂ → 2NaCl。",
        "钠熔成小球剧烈燃烧，发出黄色火焰，瓶里充满白烟。"
      ],
      warn: [
        "钠要用滤纸吸干煤油，否则会冒黑烟。",
        "取用后剩余的钠要放回煤油里。",
        "燃烧匙用完要洗净晾干。"
      ]
    },
    "spoon-cu": {
      name: "燃烧匙（铜丝）",
      spec: "铜匙 + 螺旋状铜丝",
      role: [
        "盛放铜丝，在氯气中点燃：Cu + Cl₂ → CuCl₂。",
        "铜丝剧烈燃烧，产生棕黄色的烟，加水后得到蓝绿色溶液。"
      ],
      warn: [
        "铜丝要绕成螺旋状，末端伸进匙里。",
        "要加热到红热再伸入瓶中。"
      ]
    },
    "spoon-fe": {
      name: "燃烧匙（铁丝）",
      spec: "铜匙 + 螺旋状铁丝",
      role: [
        "盛放铁丝，在氯气中点燃：2Fe + 3Cl₂ → 2FeCl₃。",
        "铁丝剧烈燃烧，产生棕褐色的烟，加水后得到棕黄色溶液。"
      ],
      warn: [
        "铁丝要绕成螺旋状，末端伸进匙里。",
        "要加热到红热再伸入瓶中。"
      ]
    },
    water: {
      name: "烧杯（蒸馏水）",
      spec: "蒸馏水 · 配两支胶头滴管",
      role: [
        "铜丝、铁丝燃烧后各加少量水，让固体氯化物溶解。",
        "溶解后溶液的颜色就是检验产物的方法。"
      ],
      warn: [
        "只能加少量水，防止瓶内液体过多。",
        "两支滴管分别对应铜丝和铁丝，不能混用。"
      ]
    },
    "dish-na": {
      name: "表面皿（煤油中的钠）",
      spec: "表面皿 · 煤油 · 切好的钠块",
      role: [
        "钠保存在煤油里，防止与空气中的水和氧气反应。",
        "实验前用镊子夹出钠块，用滤纸吸干煤油。"
      ],
      warn: [
        "不能用手直接拿钠。",
        "取出的钠要吸干煤油再切。",
        "剩余的钠必须放回煤油中。"
      ]
    }
  };
  AF.INFO = INFO;

  var UI = {
    init: function () {
      var $ = function (id) { return document.getElementById(id); };
      this.el = {
        T: $("v-p"), rate: $("v-w"), fill: $("v-h"), hcl: $("v-d"), naoh: $("v-ph"),
        meter: $("v-meter"), meterTxt: $("v-fill"),
        phase: $("phase"), phaseText: $("phase-text"),
        hint: $("hint"), hintText: $("hint-text"),
        info: $("info"), infoList: $("info-list"),
        tag: $("cursor-tag")
      };
      this.lastHint = "";
      this.currentPhase = "";
      $("info-close").addEventListener("click", function () { UI.hideInfo(); });
      return this;
    },

    setPhase: function (kind, text) {
      if (this.currentPhase === kind + text) return;
      this.currentPhase = kind + text;
      this.el.phase.className = kind;
      this.el.phaseText.textContent = text;
    },

    update: function (sim) {
      var e = this.el;
      e.T.innerHTML = sim.T.toFixed(1) + "<small>℃</small>";
      e.T.className = "v" + (sim.T > 55 ? " hot" : "");
      e.rate.innerHTML = (sim.rate * AF.Sim.VM * 1000).toFixed(1) + "<small>mL/s</small>";
      e.fill.innerHTML = (sim.collectFill * 100).toFixed(0) + "<small>%</small>";
      e.hcl.innerHTML = Math.round(sim.hclRemovedFrac() * 100) + "<small>%</small>";
      e.naoh.innerHTML = Math.round(sim.naohLeft / AF.Sim.NAOH0 * 100) + "<small>%</small>";
      e.naoh.className = "v" + (sim.naohLeft / AF.Sim.NAOH0 < 0.25 ? " hot" : "");
      var f = AF.clamp(sim.propFill, 0, 1);
      e.meter.style.width = (f * 100).toFixed(1) + "%";
      e.meterTxt.textContent = Math.round(f * 100) + "%";

      if (sim.phase === "done") this.setPhase("done", "实验完成");
      else if (sim.phase === "tail") this.setPhase("run", "尾气吸收中");
      else if (sim.phase === "react") this.setPhase("run", "正在制气");
      else if (sim.phase === "checked") this.setPhase("ok", "气密性良好");
      else this.setPhase("", "待开始");
    },

    hint: function (text) {
      if (text === this.lastHint) return;
      this.lastHint = text;
      if (!text) { this.el.hint.classList.remove("on"); return; }
      this.el.hintText.innerHTML = text;
      this.el.hint.classList.add("on");
    },

    showInfo: function (id) {
      var d = INFO[id];
      if (!d) return this.hideInfo();

      function sub(list) {
        return '<ul class="sub">' + list.map(function (t) {
          return "<li><span>" + t + "</span></li>";
        }).join("") + "</ul>";
      }

      this.el.infoList.innerHTML =
        '<li class="head"><b>名称：</b><span class="v">' + d.name +
          "</span><em>" + d.spec + "</em></li>" +
        '<li class="head"><b>在本实验中的作用：</b>' + sub(d.role) + "</li>" +
        '<li class="head warn"><b>注意事项：</b>' + sub(d.warn) + "</li>";

      this.el.info.classList.add("on");
    },

    hideInfo: function () { this.el.info.classList.remove("on"); },

    tag: function (x, y, text) {
      var t = this.el.tag;
      if (!text) { t.classList.remove("on"); return; }
      t.textContent = text;
      t.style.left = x + "px";
      t.style.top = y + "px";
      t.classList.add("on");
    }
  };

  var toastEl = null, toastTimer = null;
  AF.toast = function (msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.id = "toast";
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("on");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("on"); }, 1800);
  };

  AF.UI = UI;
})(window.AF);
