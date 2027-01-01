# astro-travel-skeleton · 设计方案 v2（待 Owner 确认，未落代码）

**日期**：2026-12-31　**前版**：`site-factory/SKELETON-DESIGN-2026-12-31.md`（v1，已被本稿取代）
**v2 变更**（Owner 11:45 拍板）：①复用模型由"单仓多站"改为**母版仓 + 一城一仓派生**；②母版仓定名 `astro-travel-skeleton/`，未来设 GitHub Template Repository；③新增 Turnstile/订阅位、SPO 结构化事实表、来源/核验时间标注位；④数据 Schema 文件名锁定；⑤母版必须空壳零内容、`npm run build` 零报错。

---

## TL;DR

一个**干净的空白壳母版仓**：Astro 7 静态 + Cloudflare Workers Static Assets 底座（Pages 兼容）。路由/语义 HTML/JSON-LD/Answer-first/SPO 事实表/联盟位/Turnstile/订阅位全部做成**组件与插槽**，由 `src/data/` 的空 JSON 驱动——空数据构建出一个只有首页+404+llms.txt 的空壳站，零报错。防同质化靠 `theme.config` 切换 3 套主题包（从模板库提取的风格 DNA）。派生流程：拷母版 → 改 site.config → 填该城 JSON → 独立 Git 仓 → Cloudflare 单仓绑定。

---

## 1. 从三份资源提炼的核心特征（只抽结构与体验）

**templates/（128 模板）→ 3 套主题包 DNA**

| 主题包 | 风格定位 | 灵感方向（记录编号不拷代码） |
|---|---|---|
| `editorial-mag` | 杂志编辑式：大图 hero、错落栅格、衬线标题 | Webflow 旅游模板中的编辑风头部 + 图片主导卡片 |
| `practical-guide` | 实用指南式：紧凑信息密度、表格化事实、少装饰 | Wix 指南类模板的"答案前置"排版 |
| `portal-index` | 门户索引式：区块索引、强导航、分类清爽 | ArcticOcean 型多入口门户结构 |

**学习案例/ → 4 个结构模式**

1. **旅行决策导向导航**（案例分析.txt）：栏目按游客问题组织——`things-to-do / where-to-stay / getting-here / when-to-visit / guides`，而非站内文章分类学。
2. **每目的地六类页**（ArcticOcean 模式）：单个目的地实体下挂 Tours/See/Getting/Guide/When/Stay 六类入口，骨架做成 detail 页的可配置区块，不是硬编码六个页面。
3. **Destination Utility 工具位**（MontSaintMichel 潮汐表模式）：每站一个特色工具插槽（船班/季节/雪况…），母版只给 `UtilityWidget` 组件 + 数据槽。
4. **文章接龙 + 商业转化内嵌**（laplandtripplanner 模式）：`NextRead` 组件文末接龙位；affiliate 槽位支持文章内嵌与独立区块两种形态。

**流程文档/ → 直接成为骨架的规范层**

| 流程文档 | 骨架落点 |
|---|---|
| 05 页面架构 | 页面类型枚举 + URL 模式 + 页面注册表字段（`internal_links.json` 的 target 即注册表键） |
| 06 设计系统 | 三层令牌（组件禁用 L1 原始值）+ Brand Identity Record 字段进 site.config |
| 07 SEO | 实体驱动 + 语义差异化（首页一句话定位/栏目分类视角/详情完整介绍）+ 可自动校验规则 |
| 00 总纲 | 事实四状态 Verified/Probable/Conflicting/Unexamined 进 schema 与渲染 |

## 2. 目录树（⭐=骨架底座，派生后尽量不动；✏️=单城精修可改区）

```
astro-travel-skeleton/
├── README.md                      ✏️ 派生手册（模板化，每仓按站填充部署记录）
├── package.json                   ⭐ astro ^7 + @astrojs/sitemap；Node 22
├── astro.config.mjs               ⭐ site URL 走 env；output static；trailingSlash always
├── wrangler.jsonc                 ⭐ 仅本地 wrangler dev 用（部署统一 Cloudflare Pages Git 直连，output dist）
├── tsconfig.json                  ⭐
├── public/
│   ├── _headers                   ⭐ 安全头（CSP 含 Turnstile 域预留）+ /_astro/* 长缓存
│   ├── robots.txt                 ⭐ 爬虫分级模板（可引用爬虫放行，训练爬虫站点级开关）
│   └── favicon.svg                ⭐ 通用占位
├── scripts/
│   └── check.mjs                  ⭐ 构建后校验（见 §5）
├── src/
│   ├── config/
│   │   ├── site.config.ts         ✏️ 站点身份：域名/品牌/语言/变现平台/工具类型/Turnstile 开关
│   │   └── theme.config.ts        ✏️ 主题开关：theme 选择 + hero/card/区块顺序覆盖
│   ├── themes/                    ⭐ 结构 + ✏️ 派生仓可微调 L1 值
│   │   ├── editorial-mag.css      │  L1 原始令牌组 A
│   │   ├── practical-guide.css    │  L1 原始令牌组 B
│   │   └── portal-index.css       │  L1 原始令牌组 C
│   ├── styles/tokens.css          ⭐ L2 语义层（--surface/--ink/--accent…组件唯一入口）
│   ├── data/                      ✏️ ★数据层主战场（全部空模板，字段见 §4）
│   │   ├── destination.json  facts.json  entities.json
│   │   ├── faq.json  affiliates.json  internal_links.json
│   ├── content.config.ts          ⭐ MDX 长文集合 schema（可选用）
│   ├── content/                   ✏️ 单城长文（MDX，引用 facts 键，不裸写数字）
│   ├── lib/
│   │   ├── jsonld.ts              ⭐ JSON-LD builders（@graph 组装 + 转义加固）
│   │   ├── seo.ts                 ⭐ canonical/OG/Twitter/hreflang 助手
│   │   └── facts.ts               ⭐ SPO 渲染 + 来源/核验时间标注
│   ├── components/                ⭐ 全部组件（契约见 §4）
│   │   ├── SiteHeader / SiteFooter / Breadcrumbs
│   │   ├── AnswerFirst（宣言式开头 60 词槽）
│   │   ├── FactTable（SPO 事实表）
│   │   ├── EntityCard / RelatedEntities
│   │   ├── EntityQuickFacts（实体消歧 <dl> + JSON-LD 双写）
│   │   ├── AffiliateSlot（空数组=不渲染）
│   │   ├── InternalLinks（空数组=不渲染 + 目标校验）
│   │   ├── FaqList / NextRead（接龙）/ UtilityWidget（特色工具）
│   │   └── SubscribeSlot + TurnstileGate（无 key 不渲染）
│   ├── layouts/BaseLayout.astro   ⭐ head 元信息/JSON-LD 挂载/主题 CSS 引入
│   └── pages/
│       ├── index.astro            ⭐ L1（一句话定位 + 决策导航 + 最新内容）
│       ├── destinations/[slug].astro      ⭐ L3 详情模板
│       ├── things-to-do/ where-to-stay/ getting-here/ when-to-visit/  ⭐ 决策栏目模板（数据驱动）
│       ├── guides/[slug].astro    ⭐ 指南模板（MDX）
│       ├── 404.astro              ⭐
│       └── llms.txt.ts            ⭐ 构建期生成 llms.txt v2.1 endpoint
```

## 3. SEO / GEO 落点清单

| 落点 | 实现 |
|---|---|
| 语义 HTML | 每页唯一 H1；H2/H3 由数据层标题映射；header/main/section/article/nav；短段落 + 表格/列表 |
| canonical / OG / Twitter | `lib/seo.ts` 统一生成；og:image 槽位（派生仓填站内图，不放外链热链） |
| 面包屑 | `Breadcrumbs` 组件 + BreadcrumbList JSON-LD 同源生成 |
| JSON-LD 组件化 | `lib/jsonld.ts`：`webSite+organization`（全站）+ 按页挂载 `Article`（guides）/ `TouristDestination` 或 `Place`（destinations）/ `FAQPage`（faq 非空时）/ `BreadcrumbList`；**关键事实双写纪律**：同一条事实必须同时出现在可见 HTML 与 JSON-LD，check.mjs 抽查 |
| Answer-first | 详情/指南页首块 `AnswerFirst`：≤60 词直接回答，数据层 `answer_first` 字段供给，缺失时构建警告 |
| SPO 事实表 | `facts.json`：`{subject, predicate, object, source_url, source_name, verified_at, status}` → `FactTable` 渲染（实体密度友好：名词性短句、可独立引用） |
| 来源与时效 | 每条事实强制 `source_url + verified_at`；`status=Conflicting` 显式渲染冲突标注；`Unexamined` 拒绝发布（check 拦截） |
| 内链 | 决策链插槽（see→stay→getting→tours）+ `NextRead` 接龙；**构建期硬校验 target 存在于本站路由**（F6 教训制度化）。P1 策略层：`DecisionChainNav` 固定六步决策环（当前步渲染为 `aria-current` span 非自链，`enforce_decision_chain` 可关）+ `LatestGuidesStrip`（新鲜度补充非主引擎，过滤当前页）+ `RelatedByEntity`（entity×2+pillar×1 打分排序）——防自链由 check.mjs 第 15 闸门断言 |
| llms.txt v2.1 | endpoint 生成：H1 站名 + blockquote 摘要 + `Base URL:` + `### The short answer`/`### Key numbers` 答案分层 + H2 分区 + 站内相对链接（外链才用绝对 URL）；draft 指南不进列表且闸门校验列出路由均已构建；`<link rel="describedby">` 进 head |
| 实体消歧（GEO） | `EntityQuickFacts`（第二屏 `<dl>/<dt>/<dd>`）：`quick_facts[]` 类型化键 area/coordinates/region/gateway/timezone/currency/language/best_window；双写进首页 TouristDestination JSON-LD（additionalProperty 用机器 key、lat/lng→geo、region→containedInPlace）；check.mjs 双向提取断言（可见侧剥掉 ld+json、机器侧只取 script 内文，互不污染） |
| 品牌定位锚点 | Footer 顶部 positioning 区：brand.statement + SPO 三元体自然语句（subject 恒为站名，不进数据）+ 硬锚点链（每条 href 必须是已构建路由，闸门拦截）；同步 Organization.description/sameAs；FactTable/UtilityWidget 尾部归属脚注；llms.txt blockquote 三元体句；Article JSON-LD publisher 以 @id 指向全站 Organization |
| 语义化标签纪律 | `<time datetime>` 覆盖 checked_on/as_of_date（FactTable/UtilityWidget/StayOffers/EditorialMeta）、FactTable/UtilityWidget 表格带 sr-only `<thead>`、来源用 `<cite>` 包裹、hero 图 `<figure>/<figcaption>` 渲染 credit/license；landmark 断言进 check.mjs（每页 header/main/footer/nav[aria-label]，figure 必带 figcaption） |
| robots.txt | 模板放行 OAI-SearchBot / Claude-SearchBot / PerplexityBot；GPTBot / ClaudeBot / CCBot / Applebot-Extended 由 site.config 开关控制生成 |
| AgentReady MUST | static 输出（答案天然在原始 HTML）+ 真 404 + llms.txt 首页可达 + 无纯 JS 关键内容——check.mjs 逐项断言。**裁剪声明**：v2.0.1 只吸收 find/read 硬底线（机器可发现、可直读）；act 类重型协议（MCP server、agent 可调用写操作 API）不进静态旅游骨架——本站无交易写操作，agent 行动发生在站外平台 |
| Turnstile/订阅 | `SubscribeSlot`：邮件订阅表单骨架；`TurnstileGate` 仅当 site.config 配了 site key 才渲染；`_headers` CSP 预留 `challenges.cloudflare.com` frame-src |

## 4. 数据层 Schema（全部空模板/极简占位，零真实城市内容）

| 文件 | 顶层结构 | 空态行为 |
|---|---|---|
| `site.config.ts` | name / domain / defaultLocale / locales[] / affiliate_platforms[] / utility_type / turnstile{enabled,key} | 必填项缺失 → 构建报错 |
| `theme.config.ts` | theme: 'editorial-mag'\|'practical-guide'\|'portal-index' / overrides{hero,cardStyle,sectionOrder} | 默认 editorial-mag |
| `destination.json` | {name, slug, country, summary, answer_first, hero_image?, at_a_glance[], quick_facts[], regions[]} — quick_facts 双写见 §3 实体消歧行 | 空对象 → 首页渲染占位区块 |
| `facts.json` | `[{subject, predicate, object, source_url, source_name, verified_at, status}]` | 空数组 → FactTable 隐藏 |
| `entities.json` | `[{id, name, type, status, short_desc, uri?}]` | 空数组 → 相关实体区隐藏 |
| `faq.json` | `[{question, answer, source_url?}]` | 空数组 → FAQ 区与 FAQPage JSON-LD 都不输出 |
| `affiliates.json` | `[{slot_type, title, provider, url, note?}]` | **provider 为空 ⇒ 卡片不渲染**（F5 原则制度化）；空数组零输出零报错 |
| `internal_links.json` | `[{anchor, target_path, context}]` | 空数组 → 内链区隐藏；非空则 target 必须存在于已生成路由 |

## 5. scripts/check.mjs（构建后闸门，CI 必过）

1. 数据文件过 schema 校验（四状态枚举 / facts 必带 source+verified_at / Unexamined 拒发布）。
2. `internal_links` 每个 target 在 dist 路由中真实存在。
3. dist 中不出现空 provider 的联盟卡片（等价于 F5 断言）。
4. 关键事实双写抽查（HTML 文本与 JSON-LD 同源）。
5. `llms.txt` 存在且含 `Base URL:`；robots.txt 含必备放行行。
6. 404 页真实输出；AnswerFirst 缺失的详情页出警告清单。
7. 母版纯净性：src/ 与 data/ 中禁止出现任何真实城市文案（占位符仅允许 `_example` 键）。

## 6. 派生流程（README 主体，交付时随仓输出）

```
1. GitHub 用模板仓 New → 私有仓 sites-<city-slug>（或本地拷贝脚本 init_site.sh）
2. 改 src/config/site.config.ts（品牌/域名/主题）+ theme.config.ts
3. adapter 填数：Stage D 包 → data/*.json（摘录/实体/四状态事实/联盟槽位）
4. npm run build && node scripts/check.mjs 全绿
5. push 独立私有仓 → Cloudflare Pages/Workers Static Assets 单仓绑定，改哪城发哪城
```

## 7. 明确不做

不碰三站（不读不引不借鉴）；不写任何城市正文；不硬编码促销/占位商家/自编内链；不批量灌城（先母仓过 SEO/GEO 检查 → 单城试点跑通全链）；多语言只留 locales 结构与 hreflang 助手，默认单语言上线。

## 8. 待确认 2 点（其余均按你的拍板锁定）

1. **试点城**：建议 **hue**（CURRENT、六源质量好、1100 词厚包）而非 ubud（F1 单域重复 ×6 证据偏虚）——用哪座？
2. **Turnstile 用途**：默认按"订阅/联系表单防滥用"预留（无 key 完全不渲染）——是否还有别的用途要一起设计？
