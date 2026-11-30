# HANDOFF · 敲英语（Type English）

> 给接手的开发者：先读本文件，再运行 `npm run check && npm run build`。使用说明见 [`README.md`](README.md)。

## 1. 项目概况

给孩子用的**打字背英语** PWA，界面参考了 [Qwerty Learner](https://github.com/RealKai42/qwerty-learner)：显示中文释义，逐字母敲英文，同时听发音、看音标。

- 技术栈：React 19.2.0 + Vite 7.1.9 + @vitejs/plugin-react 5.0.4；版本固定，无 TypeScript、无 CSS 框架、无第三方测试框架。
- 无后端、无账号；词库和学习记录都只存在浏览器里。
- 沟通约定：中文，结论优先。

```bash
npm run dev -- --port 4175     # 仅绑定 127.0.0.1
npm run check                  # 零依赖学习逻辑检查
npm run build                  # 生产构建到 dist/
npm run preview -- --port 4175
```

注意：端口上跑的若是 `vite preview`（提供 `dist/` 构建产物），**改完代码必须 `npm run build` 才生效**；`ps aux | grep vite` 可看是 dev 还是 preview。

## 2. 当前文件结构

```text
type-english/
├── index.html                       # no-referrer 供百度朗读使用，别删
├── vite.config.js
├── package.json / package-lock.json
├── README.md                        # 使用说明：安装、导入词库、换电脑
├── LICENSE                          # MIT
├── examples/sample-words.csv        # 自编示例词库（20 条）
├── docs/                            # README 用的截图（示例词库）
├── scripts/check-learning.mjs       # 遗忘曲线、稳定 ID、到期、乱序、统计、备份、分段、导入格式检查
├── scripts/chrome-keep-site-data.py # 给 127.0.0.1:4175 加 Chrome「退出不清除网站数据」例外（Chrome 需完全退出）
├── local-data/                      # 不进 Git：作者本地的词库数据、整理脚本、效果图
├── src/
│   ├── main.jsx                     # React 入口 + Service Worker 注册
│   ├── App.jsx                      # 练习状态、键盘和流程编排
│   ├── learning.js                  # 导入解析、存储迁移、复习算法、稳定乱序、音形题库
│   ├── components.jsx               # 首页、顶栏、练习区（SlotLine 下划线槽）、工具栏、完成弹窗、统计面板、音形拼写
│   ├── useSpeech.js                 # 有道/百度/系统发音回退
│   ├── library.js                   # 导入的词库存 IndexedDB
│   ├── backup.js                    # 自动备份到本地文件夹（§6.1）
│   └── styles.css
├── public/
│   ├── manifest.webmanifest
│   ├── icon.svg
│   └── sw.js                        # PWA 离线缓存（词库不在这里，见 §4）
└── dist/                             # 可重新生成
```

## 3. PWA 与运行

- 已支持 Chrome 安装、独立窗口和离线打开。首次在线加载预缓存应用壳；词库在 IndexedDB 里，离线可用。
- 当前缓存版本：`type-english-v16`（v16 起词库改为导入，不再预缓存词库文件）+ `type-english-audio-v1`（发音）。修改预缓存内容时必须递增 `public/sw.js` 的 `CACHE_NAME`。
- v4 起同源请求改为**网络优先**（`/assets/` 带哈希仍缓存优先），开发时改代码刷新即生效；v3 的缓存优先会导致 dev 下看到旧代码。
- v5 起安装时主动解析首页 HTML，把 `/assets/` 下的哈希 JS/CSS 一起预缓存，首次安装后即可离线打开；`networkFirst`/音频缓存改为 `await` 写入。
- 开发时若页面不像最新代码：先 `Cmd+Shift+R`；仍不对则在 DevTools → Application 注销 Service Worker 并清 Cache Storage。
- 开发地址为 `http://127.0.0.1:4175`。启动前可用 `lsof -nP -iTCP:4175 -sTCP:LISTEN` 检查占用。

## 4. 词库

**仓库不带词库**，避免第三方词表的版权问题。首页「＋ 导入词库」选文件，存在浏览器 IndexedDB（`src/library.js`，库名 `type-english-library`）；首页「删除词库」只删词库，学习记录保留。换电脑 / 换浏览器要重新导入。

导入格式（`learning.js` 的 `parseImport`）：

```jsonc
// JSON：数组（每 20 条一章）或 { chapters }；id、name、examples、phrases 都可选
{"id":"grade6b","name":"六年级下册","chapters":[{"name":"Unit 1","rows":[["cancel","v. 取消","'kænsl","'kænsl"]]}],
 "examples":{"cancel":["例句","中文","来源",逐词中文?,[词性,句中意思,是否在词表]]},"phrases":{"cancel":["短语","中文","来源"]}}
```

```csv
英文,中文,美音标,英音标,章节
apple,苹果,,,Unit 1
"look up","查找, 查阅",,,Unit 1
```

CSV / TSV：首行表头可有可无，后三列可空；有章节列按章节分组（相邻同名为一章），否则每 20 个一章。每行仍是 `[英文, 中文, 美音标, 英音标, 逐词中文?]`。没写 id 时按文件名（JSON 按 name）生成 `u<hash>`：同名文件再导入即替换并保留学习记录；改了文件名会变成新词库。`review`、`wrong` 是保留 id。

## 5. 已完成能力

### 5.1 基础练习

- 逐字母输入，大小写不敏感；空格和标点自动跳过。
- 敲错（2026-11-03，用户定）：敲错也照样往后走，`typed` 里记下实际敲的字母；已敲的字母对的绿色、错的红色（`Letter` 里比较 `typed[i]` 与 `expected[i]`）。退格删最后一个字母（连同自动补上的空格/标点）。整词敲满但有红字时不完成、也不能再往后敲，提示「按退格删掉改正」；全部正确才 `finishWord`。错误在敲错那一下就计入（统计、错题本、本次降一级），删掉改正不抵消。取消了「连错 3 次自动提示」，需要提示按回车。
- `Tab` 重听（必须 `preventDefault`，否则浏览器把焦点移到词库下拉框，之后敲字母全部被忽略；2026-10-24 修复。焦点已在下拉框/按钮上时按键直接交给浏览器，键盘用户仍能用 Tab 切换控件）、`Enter` 临时提示一个字母（句子里提示整个当前词）、`Backspace` 删除改正、`Esc` 跳过。
- 「💡 提示」是**持久开关**（`store.hintMode`）：开着时每个要敲的字母都直接亮在方块里，适合刚学新词；关着时只有按回车的临时提示（`hint` 状态，敲对一个字母即消失，并显示「下一个字母是 x」）。临时提示不会点亮按钮。开着提示拼对的词视为“有问题的一次访问”，不升掌握度。
- 工具栏（细胶囊，图标和文字同一行）：上一个 ｜ 发音、默写、听写、✂️ 分段、🧩 短语、📝 例句、提示、收藏、⚙️ 更多、下一个 ｜ 进度条。口音（美/英）、🔊 发音音量（0–100% 滑块，默认 80%，`store.volume`，同时作用于有道/百度音频和系统朗读）、键盘音效、释义、音标、乱序、每词拼 1/3/5 遍和快捷键说明收在「更多」菜单里；菜单打开时 Esc 只关菜单，不会跳词。
- 开关按钮的状态（2026-10-23 用户反馈“开关不明显”后改）：传了 `on` 的 `Tool` 是开关，开 = 实心紫底白字带阴影，关 = 图标变灰变淡，并带 `aria-pressed`；「上一个/下一个」不是开关；「更多」只在菜单打开时显示为开。按钮 `onMouseDown` 阻止获取焦点，避免点击后残留蓝色焦点框（键盘 Tab 焦点不受影响）。
- 顶栏：词库、章节（不截断名称）、彩色标签（🎯今日/目标·🔥打卡、✔正确率、✘错误数、⏱用时）、📊 统计、🌙/☀️。WPM 只在章末弹窗显示。
- 练习区：中文释义在上，英文在下划线槽里（见下方 2026-10-23 改版），内容放在一张卡片上。连续一遍拼对 ≥3 个词时卡片右上角弹出「+1 连对 N 个」。
- 配色（2026-10-22 用户选定）：浅色 L2「Qwerty 冷白」背景 `#faf9ff`、当前字母靛蓝 `#6366f1`、敲对绿 `#10b981`；深色 D2「石板蓝灰」背景 `#1f2633`、卡片 `#283142`、当前字母琥珀 `#fbbf24`、敲对青绿 `#5eead4`。纯色背景，不要再加渐变/光晕。
- **不要虚拟键盘**（试过，已否决）。
- 2026-10-23 改版：
  - 含空格的条目（词组、句子）用 `SlotLine`：每词一条下划线槽，槽下逐词中文（`toItem().gloss`，来自词库第 5 列数组）。逐词中文由词库提供，可选。
  - 长句分段：10 个词及以上按约 8 词一段、优先在标点处断开（`learning.js` 的 `splitSegments`/`currentSegment`），工具栏「✂️ 分段」开关，存 `store.segment`，默认开。朗读仍读整句。
  - 单词也用同一套下划线槽（单个大号槽，不写逐词中文）。普通模式没敲的字母不显示、只保留词长（当前字母是空方块，提示时才亮出）；默写/听写下未开始的词是等长空槽，不透露词长。
  - 顶部「前后词」已删除：用户反馈它提前露出要敲的词，不要再加回来。
  - 打字时顶栏淡化（`.app.typing`），停 1.5 秒或移动鼠标恢复；工具栏改为细胶囊、图标文字同行，口音挪进「更多」。
  - 效果图里的「整句中文按当前段高亮」没做：中英语序不同，自动对应不可靠。
- 深浅主题、错题本、章末错词复习、WPM / 正确率 / 错误数。
- 章末弹窗右上角有 ✕（也可 Esc 或点遮罩关闭）；关闭后成绩保留，工具栏上方出现「🎉 本章已完成 · 查看成绩」按钮可重新打开（`doneHidden` 状态，`done` 变回 false 时自动复位）。
- 计时每秒更新，完成后冻结；词库/章节位置恢复；乱序顺序持久稳定，开关乱序时保留当前词。
- localStorage 读取损坏数据会安全回退；旧版数据会补齐字段并回写；章节和 index 越界会夹紧并保存稳定 `itemId`。

### 5.1.1 稳定性修复（2026-10-23 晚，代码审查）

- **防重复结算**：`finishWord` 用 `finishing` 标记 + `transitionId` 序号；拼完朗读/等待期间锁定，跳过、上一个、切章节、切词库、开始复习都会被忽略；切词或导入后旧的异步完成流程作废。最后一个词完成时要 `setLocked(false)`，否则章末弹窗后卡住。
- **按键过滤**：焦点在 INPUT/TEXTAREA/SELECT/BUTTON 或可编辑元素上时不处理练习按键。
- **朗读**：新朗读开始前先结束上一次未完成的 Promise，超时计时器会清除；`Audio` 对象延迟创建。
- **数据校验**（`normalizeStore`/`parseBackup`）：无效的错题、学习记录、计数会被丢弃；book/accent/repeat/theme/random/segment/hintMode/shuffleSeed/volume 无效时回默认；备份必须 `app:'type-english'` 且 `version:1`。`dueCount` 只数合法记录。
- 学习记录 `item` 现在存 5 列 `[en, zh, us, uk, gloss]`，今日复习也能显示逐词中文。
- 导入成功后会强制重载词库（`reloadKey`）并关闭统计面板。
- 下划线槽的 `aria-label` 不再读出答案。
- 加错题时若内容没变就不写 store，避免无谓重渲染。

### 5.1.2 单词后接例句（2026-10-24）
- 单词按设定遍数拼完、学习记录结算后，接着拼一句含这个词的例句（`store.example`，工具栏「📝 例句」开关，默认开）。例句拼完或按 Esc 跳过，进入下一个词。
- 例句的拼错**不影响单词掌握度**，也**不进错题本**；按键和易错字母仍计入当天统计（`flushVisit(item, 0)`）。拼错不重读（按句子规则），长句照常分段。
- 例句随词库导入（JSON 的 `examples`），运行时合成 `{ 词库id: {词小写: [例句, 中文, 来源, 逐词中文?, [词性, 句中意思, 是否在词表释义里]?]} }`。`exampleFor` 按 `item.sourceBook` 查，错题本/复习里的词查不到再找其他词库；句子本身（`isSentenceText`）不配例句。目标词由 `targetTokens` 高亮（含 cancelled、duties 等变形，多词短语要求连续完全匹配）。
- 第 5 列句中意思不在词表释义里时，显示橙色「词表外释义」。
- 例句提示：① 句子/例句里**按住 ↑** 浅灰显示整句，松开或窗口失焦即隐藏（`peek` 状态）；② 句子里回车提示**整个当前词**，敲完该词才消失（单词仍只提示一个字母）；③ 卡片底部键帽快捷键条（Tab/↑/Enter/Esc，正在用的键变紫，打字时淡化）；④ 逐词中文与 `en.split(' ')` 一一对应。

### 5.1.3 首页「学习进度」（2026-10-25）
- 打开应用先进入首页（`view = 'home'`，`HomeView`）：今日到期复习数和词预览、「开始今日复习」；所选词库每章状态（未开始 / 正在学习 / ✓ 已学习 / ★ 已掌握）、已学/已掌握/待复习数、上次学习时间，以及「建议从这里继续」。
- 进度全部由 `learning` 推算（`chapterProgress`、`nextChapter`），不另存数据；新增字段只有 `store.lastBook`（首页显示哪个词库，旧数据回落到当前词库）。练过 = 有学习记录（拼错也算）；建议章 = 第一个没全部练过的章。
- 点章节卡片 → 练习页并载入该章（同一章保留上次位置）；练习页顶栏「🏠 进度」返回首页。首页不响应练习按键。SW 升 v10。

### 5.1.4 单词后接短语（2026-11-02）
- 顺序：单词（结算掌握度）→ 🧩 短语 → 📝 例句 → 下一个词。短语开关 `store.phrase`（工具栏「🧩 短语」，默认开），和例句开关互相独立。实现：`App.jsx` 的 `followUps` 队列 + `startFollowUp`，短语与例句共用 `example` 状态（`kind: 'phrase' | 'example'`）。
- 短语和例句一样：拼错不影响掌握度、不进错题本，Esc 跳到下一个跟练；词组/句子本身不配短语（`phraseFor`）。
- 短语随词库导入（JSON 的 `phrases`），格式 `{ 词小写: [短语, 中文, 出处或空] }`；有出处时显示 ✅。

### 5.1.5 音形拼写（2026-11-05）

- 首页卡片进入 `phonics` 选层页，再进 `sound` 练习页；组件 `PhonicsHome` / `SoundPractice` / `RepeatPractice`（`components.jsx`）。
- 题目全部手写在 `learning.js` 的 `PHONICS_LESSONS`（7 层：跟读、听音拆分、单字母、三音词、字母组合、词尾 e、同音不同拼写），美式音标；`phonicsQuestions(id, seed)` 按 seed 稳定打乱题目和选项。
- 「听音拆分」答完才显示音素格子（否则数格子即得答案）。
- 跟读录音用 MediaRecorder，只在内存里，换题/离开即释放，不上传不存储。
- 答题结果不进遗忘曲线和统计。

### 5.2 遗忘曲线与熟词跳过（2026-10-22 完成）

- 每个词按稳定键 `${book}:${sourceIndex}` 记录，不能改成英文字符串：不同章节可能有同英文、不同释义。
- 无错完成一次后按 **1 / 2 / 4 / 7 / 15 天**安排复习；连续 3 个不同日历日无错后 `mastered: true`。
- 同一天重复成功只增加 `attempts`，**不增加 streak / level**，防止 ×3 / ×5 一次刷成掌握。
- ×3 / ×5 的所有轮次视为一次访问：全部轮次结束才记录一次。键盘手误会使本次降一级；使用提示或跳过则本次失败并清零。
- 键盘手误：`streak`、`level` 各减 1（最低 0），取消掌握，安排次日复习；提示或跳过：`streak=0`、`level=0`、取消掌握，安排次日复习。
- 已掌握词在普通章节自动跳过；当前章节队列在练习中冻结，完成某词不会导致队列重排。
- 词库首项“今日复习（N）”只装入到期词；已掌握数量在统计面板里看。
- 到期按**本地日历日 `YYYY-MM-DD`**计算，而不是滚动 24 小时；兼容旧版数字时间戳 `due`。

### 5.3 章末默写（2026-10-22 完成）

- 普通章节完成弹窗提供“👁 默写本章”。
- 默写使用该章完整原始词表，不受熟词跳过影响；未开始的词显示为等长空槽，当前词只显示已敲字母和光标，不透露词长。
- 如果整章词都已掌握、普通队列为空，点击工具栏 👁 也会直接装入整章并开始默写，不会停在空页面。

### 5.4 第二批（2026-10-22 完成）

- **听写模式**（工具栏 🎧、章末“🎧 听写本章”）：隐藏中文、英文、音标，只靠读音。沿用 §5.5 发音规则——上一遍拼完刚读过，所以下一遍开头不再读，Tab 随时重听；拼错单词时重读。与“默写”（👁 看中文拼英文）是两个模式。
- **每日目标 / 连续打卡**：目标 20/50/100/200 个词（默认 50）；连续天数按“完成词数 ≥ 目标”计，今天还没达标时从昨天数起。
- **统计面板**（顶栏“📊 统计”或今日进度条）：今日完成词数、有效练习分钟（按键间隔封顶 5 秒累加）、正确率、14 天柱状图（含正确率和目标线）。
- **易错字母**：拼错时记录目标字母和“前一字母+目标字母”组合；面板显示前 8，并可一键练当前词库里含前 3 个组合的未掌握词（最多 20 个，模式 `letters`）。
- **最常拼错的词**：每次访问有错计 1 次（`missCount`）。
- **掌握情况**：各级数量；已掌握词可搜索并“取消掌握”（`unmaster`：level/streak 归零、今天到期）。练习区底部显示当前词掌握度。
- **导出/导入**：JSON `{app:'type-english',version:1,exportedAt,data}`；导入前校验并 `confirm` 覆盖，经 `normalizeStore` 补齐字段。
- **发音缓存**：SW 拦截有道/百度音频，以 URL 为键存不透明响应，上限 1500 条；自动化 Chromium 已验证断网后能从缓存播放。

### 5.5 发音规则（用户反复确认，别改）

1. 新词第 1 遍出现读一次。
2. 每遍拼完读一次，读完再继续。
3. 第 2～N 遍开头不读，默写同样不读。
4. 同词轮次间停 300 ms，换词前停 1000 ms。
5. 拼错时单词/短词组重读一次（1.5 秒内限流）；句子不重读。

`isSentenceText`：含 `. ? ! ,` 或超过 4 个词。

发音顺序：单词/短词组用有道 → 百度 → 系统 Samantha/Daniel；句子用百度 → 系统。百度依赖 `index.html` 的 `<meta name="referrer" content="no-referrer">`。发音必须联网；用户明确不要常驻本地 TTS 服务。

## 6. 本地存储

key：`type-english-react-v1`，无后端、无账号；清浏览器数据或换浏览器会丢失，靠 §6.1 自动备份兜底。

核心结构：

```js
{
  book,
  positions: { [book]: { chapter, index, itemId } },
  wrong: { ["book:sourceIndex"]: { item: [en, zh, us, uk, gloss], book, sourceIndex } },  // 旧格式 { 英文小写: [en, zh, us, uk] } 迁不了时保留
  learning: {
    ["book:sourceIndex"]: {
      book, sourceIndex, item: [en, zh, us, uk, gloss],
      streak, level, mastered, dueDay,
      lastSeen, lastSuccessDay, attempts
    }
  },
  accent, repeat, random, shuffleSeed, theme,
  volume,                                 // 发音音量 0–100，默认 80
  segment,                                // 长句分段开关，默认 true
  hintMode,                               // 「提示」持久开关，默认 false
  example,                                // 单词后接例句开关，默认 true
  phrase,                                 // 单词后接短语开关，默认 true
  lastBook,                               // 首页展示/今日复习用的普通词库
  chapterDone: { 'ielts:0': 'YYYY-MM-DD' },   // 练完一整章的日期（章末自动记，首页可手动标记）
  goal,                                   // 每日目标词数
  daily: { 'YYYY-MM-DD': { words, correct, wrong, ms } },   // 保留最近 400 天
  letterErrors: { e: 3 }, pairErrors: { ie: 2 }, missCount: { 'sh2024:0': 1 },   // key 同 learning
  keysVersion,                            // 2 = 错题/missCount 已迁到 learningKey
  lastExport, backupSnoozeDay             // 手动导出时间、「今天不再提醒」日期
}
```

`learning` 的约束见 §5.2。未来改数据结构必须兼容现有用户数据，不能擅自清 localStorage。

### 6.1 自动备份（`src/backup.js`）

- 用户在统计面板选一次文件夹（File System Access API，仅 Chrome/Edge 桌面版）；句柄存 IndexedDB `type-english-backup`。
- 学习记录变化后 3 秒写 `敲英语-最新.json`（覆盖）和 `敲英语-YYYY-MM-DD.json`（每天一份，保留 30 天），格式同手动导出，可直接「导入备份」。
- 防冲掉：当前 `learning` 条数少于备份时不写，顶部提示「从备份恢复 / 以现在为准」；主动导入后允许变少。
- Chrome 重启后权限可能变成需要询问，顶部提示「恢复自动备份」。
- 将来做 App/小程序时只替换这个模块（见 §9 路线）。

## 7. 验证方式

- `npm run check`：零依赖的学习逻辑检查，覆盖稳定 ID、同日不升级、跨日进阶、连续 3 日掌握、手误降级、日历到期、旧数据迁移、乱序、分段、统计、备份校验、例句/短语查找、导入格式（JSON / CSV / TSV）、音形题库。
- `npm run build`：生产构建。
- UI 改动用独立浏览器配置和另一个端口验证（Playwright 或 agent-browser），**不要在日常使用的 Chrome 配置和端口上测试**（见 §8 第 21 条）。
- 自动化浏览器无法验证真实 Chrome 的发音听感和文件夹授权弹窗，需要人工确认。

## 8. 已知坑

1. 用户 Chrome 的 `speechSynthesis.speak()` 曾卡死，系统回退并不可靠；所以句子优先百度。自动化 Chromium 正常不代表用户 Chrome 正常。
2. 缺 Vite React 插件会黑屏 `React is not defined`。
3. 词库靠页面导入，存在 IndexedDB；Chrome「清除网站数据」会连词库一起清掉，要重新导入。
4. Service Worker 容易造成“改了没变化”，见 §3。
5. 错题本、最常拼错词（`missCount`）、章末错词都以 `learningKey`（`词库:序号`）为 key，错题条目存 `{ item, book, sourceIndex }`。在错题本里练时条目保留原 key，**计入原词复习**（2026-10-24 用户决定）；旧格式条目没有来源，不计。旧数据（英文小写 key）由 `migrateLegacyKeys` 在启动时迁移一次（`store.keysVersion = 2`）：英文 + 释义在词库里唯一才迁，否则保留旧 key；收藏判断用 `wrongKeyFor` 兼容旧 key。
16. 词库加载失败显示「词库加载失败：原因 + 重新加载」（`loadError` 状态，重试递增 `reloadKey`），不要再把错误塞进章节名。
17. SW（v8）逐个缓存，单个文件失败不影响安装；页面监听 `controllerchange`，原本有旧 SW 控制时才显示「发现新版本，点击刷新」，不自动刷新。
18. 章节下拉显示「未掌握 x / 共 y」，在 `App.jsx` 的 `chapterOptions` 里按 `store.learning` 动态算。
19. 顶部提示条 `.alerts`：新版本、存储写入失败、备份提醒（`backupDue`：有记录且 7 天未导出，`lastExport` / `backupSnoozeDay`）、在线发音全失败。发音里 `NotAllowedError`（页面未交互禁止自动播放）不算失败，也不换源。
21. **严禁在用户真实 Chrome 配置里做破坏性测试**：自动化测试一旦连到日常 Chrome 配置，写入的 localStorage 会覆盖真实学习记录。浏览器测试必须用独立配置（如 `agent-browser --profile /tmp/te-test-profile` 或另一个端口/源），测前先导出备份，不要在 127.0.0.1:4175 上改 localStorage。
20. 例句标签不显示目标词英文（会泄露答案），只显示「刚学的词在这里：释义」。
6. 发音回退必须确保只触发一次，否则两个音频会互相打断。
7. 词库加载 effect 只应在 `book === 'wrong'` 时依赖 `store.wrong`，否则每次拼错都会重载并重读。
8. 不要再在练习区显示「前后词」，也不要在普通模式显示没敲的字母：用户两次反馈这样会提前露出答案。
9. PWA 窗口打开后可能被全屏的其他 App（如 Safari 看视频）挡住，截屏看不到；让用户 `Cmd+Tab` 切过去，并 `Cmd+Shift+R` 拿最新代码。
10. 用 playwright-cli 验证时：`snapshot` 现在直接把 YAML 打到 stdout，不再写新文件，别去读旧的 `.yml`；测试用浏览器的 localStorage 和用户 Chrome/App 互不影响。点工具栏按钮后若马上按 Esc，会触发“跳过当前词”。
11. 不要去掉 Tab 分支里的 `event.preventDefault()`（见 §5.1）。
12. 端口上跑的是 `vite preview` 时，改源码不 build 就看不到变化，别误判修复无效（2026-10-24 踩过）。
14. playwright-cli 的 aria 快照可能滞后于页面（显示“已输入 0 个字符”但画面已敲完），判断状态以截图为准。

## 9. 下一步

- 长期方向：先在桌面 Chrome 上打磨，以后可能用 Capacitor 包成 iOS/安卓 App，或改写成微信小程序（需 Taro 等）。上架前要解决：① 发音不能依赖有道/百度的非官方接口；② 备份换成 App 存储或账号云同步，涉及未成年人隐私。
- 默写/听写模式下敲错红字的显示（显示的是敲的字母，不是答案）还没截图验证。
- 取消掌握后，当前章节队列要切换章节或刷新后才会重新出现该词（队列在练习中冻结，属设计如此）。

## 10. 协作约定

- 全程中文，简洁、结果优先。
- 改完运行 `npm run check && npm run build`，再做针对性浏览器验证。
- 报告时区分“自动化已验证”和“需用户真实 Chrome 试听”。
- 仅绑定 127.0.0.1；不要引入常驻本地服务；新增依赖必须固定版本。
- 不擅自删除 localStorage、词库或其他用户数据。
