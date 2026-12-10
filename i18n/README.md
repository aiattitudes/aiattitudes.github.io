# 网站文字：给 AI agent 的翻译与润色说明

*A brief for AI agents that revise the site's Chinese and English wording. It is written in Chinese; every rule applies to the English texts too.*

这个目录里是「全球 AI 态度图谱」（AI Attitudes Atlas，<https://aiattitudes.github.io/>）网站上读者能看到的全部文字，以及检查和写回译文的脚本。网站默认显示英文，中文是译文。agent 只需要读 `strings.json` 和本文件，交回一个 JSON 文件；检查和写回由脚本完成，agent 不用碰网站代码。

| 文件 | 用途 |
| --- | --- |
| `strings.json` | 全部文字，每条一个 `id`，附出现位置和限制。由 `export.mjs` 生成，不要手改 |
| `check.mjs` | 检查 agent 交回的文件：`node i18n/check.mjs 输出.json` |
| `apply.mjs` | 把检查通过的译文写回网站文件：`node i18n/apply.mjs 输出.json` |
| `export.mjs` | 从网站文件重新生成 `strings.json` |
| `lib.mjs` | 前两个脚本共用的读写代码 |
| `glossary.json` | 历次交回的术语表，写回时自动合并（第一次写回后才有） |

`id` 与 Claude 表格《全球 AI 态度图谱 · 待翻译文字》的“编号”一致，在表格里填的译文也可以整理成下面的输出格式。

## 给 agent 的提示词

把 `strings.json` 和本文件（有 `glossary.json` 时也附上）交给 agent，再附上这段话（尖括号里换成你的要求）：

> 请改进「全球 AI 态度图谱」网站的中英文措辞。附件 strings.json 是网站上的全部文字，README.md 是规则。先完整读 README.md，严格遵守“硬性规则”，然后只返回一个符合“输出格式”的 JSON 代码块，只列出需要修改的条目。
> 这次的范围：<例如：只看 group 为 interface 的条目 / 全部>
> 我的要求：<例如：中文更口语一些；英文统一用美式拼写>

在仓库里工作的 agent（能运行命令的）：读完本文件后，把输出写到 `i18n/` 以外的临时位置，运行 `node i18n/check.mjs 输出.json`，改到没有 ERROR 为止。只有维护者要求时才运行 `apply.mjs`。

## 网站和读者

网站汇编各国际调查已经公开发布的结果，展示各国家和地区的民众怎样看待 AI：是否认为利大于弊、是否信任、担心什么、用得多不多。网站有中文和英文两种界面，读者是普通公众、媒体和研究者。每个数字都是一个比例：某项调查中给出某种回答的受访者所占的百分比。网站不做估算，也不把不同调查合成指数。

## strings.json 的结构

```json
{
  "strings_version": "3c94081a551d",
  "counts": {"interface": 140, "theme": 6, "...": 0},
  "items": [
    {"id": "U012", "group": "interface", "where": "问题页 · 排名的悬停提示", "shown_to": "页面",
     "note": "{数} 是变化的百分点数", "zh": "与 {上一年份} 年持平", "en": "Unchanged since {上一年份}",
     "placeholders": ["{上一年份}"]}
  ]
}
```

| 字段 | 含义 |
| --- | --- |
| `id` | 编号，原样抄进输出 |
| `group` | 种类，见下表 |
| `key` | 题目或调查的代码，同一 `key` 的条目讲的是同一道题或同一项调查 |
| `where` | 出现在网站的哪里 |
| `shown_to` | `页面`：读者能看到；`鼠标悬停提示`；`读屏软件（页面上不显示）`：只给视障读者的读屏软件朗读，要短，说清楚是什么 |
| `note` | 补充说明，务必看 |
| `zh` / `en` | 现在的中文和英文 |
| `en_one` | 英文的单数形式，数量为 1 时显示（如 `1 country or area`）。只有带这个字段的条目才能在输出里写它 |
| `placeholders` | 这条文字里的占位符 |
| `fixed` | 不能改的字段 |
| `keep` | 必须一字不差保留在中英文里的句子 |
| `limit` | 建议的最大长度（字符数） |

| `group` | 编号 | 内容 |
| --- | --- | --- |
| `interface` | U001… | 界面文字：按钮、标题、提示、说明段落 |
| `theme` | T01… | 问题所属的主题 |
| `question` | Q01a… | 题目标题 |
| `definition` | Q01b… | 题目下方的定义：数字的统计口径 |
| `survey` | S1a / S1b / S1c… | 调查的简称、全称、介绍 |
| `detail` | D001… | 各条数据的受访人群、调查时间和说明。英文是调查报告的原文，只改中文 |
| `place` | 国家代码 | 国家和地区名称 |

同一段文字出现在网站多处时只列一次，改一次就全部更新。

## 硬性规则

标“自动检查”的由 `check.mjs` 检查，不符合就不能写回。

1. **只改 `zh`、`en`、`en_one`。** `id` 原样抄，其他字段不要写进输出。
2. **占位符 `{…}` 由网站自动填入数字或名称。** 每个都要保留，名字一字不改，不增不减；可以挪动位置。英文占位符的名字也是中文，照抄即可。（自动检查）
3. **方括号。** 界面文字里的 `[ … ]` 是只在特定情况下显示的部分（见 `note`），保留括号和括号里的占位符，括号里的文字可以改。`[[ … ]]` 里是链接文字。界面文字里不要另加方括号或花括号。（自动检查）
4. **`fixed` 里的字段不能改。** 数据细节的英文是调查原文；“中国台湾 / Taiwan, China”是既定写法。（自动检查）
5. **`keep` 里的句子必须原样保留**，即皮尤研究中心要求附上的英文声明。（自动检查）
6. **字符。** 不要用 `<`、`>` 和英文直双引号 `"`；引号用 “ ” 或 ‘ ’。不换行，开头结尾不留空格。（自动检查）
7. **不改事实。** 数字、年份、日期、页码、机构和调查的名称、许可名称（如 CC BY 4.0）、网址都不能改，也不要增加原文没有的信息。
8. **统计口径不变。** `definition` 和 `detail` 写的是谁被问到、哪些回答算进比例、分母是什么。只能改措辞，不能改变含义，不能删掉限定条件（如“听说过 AI 的受访者中”“含‘略大于’”）。`question` 标题要与同一 `key` 的定义相符。
9. **术语一致。** 同一个概念全文用同一个译法。把这次定下的译法写进输出的 `glossary`；仓库里有 `glossary.json` 时先读它，沿用其中的译法。
10. **导航要短。** 带 `limit` 的条目尽量不超过建议长度（超出时只警告）。
11. **以下由维护者决定，不要自己改：** 网站名称“全球 AI 态度图谱 / AI Attitudes Atlas”（U001、U003、U004、U005、U181）；作者姓名（占位符 `{作者姓名}`，自动检查）；CHN（中国大陆）和 TWN（中国台湾）的名称。有建议写进输出的 `notes`。

## 风格

维护者在提示词里写的要求优先于这一节。

- 中文用简体，准确、平实、简洁，像中文作者直接写的，不要翻译腔，也不要口号式的修饰。
- 英文自然、简洁。拼写现在英式（colour、grey）和美式（color、labeled、program）混用，请统一成一种，并写进 `glossary`。
- 现在的中文在汉字与英文、数字之间加空格（“全球 AI 态度图谱”“{数} 个国家和地区”），保持这一写法，除非维护者另有要求。
- 中文用全角标点（，。；：？！（）“”），英文用半角标点。
- 中英文各自通顺即可，不必逐字对应；但两种语言说的必须是同一件事。

## 输出格式

只返回一个 JSON 对象（在对话里用一个 json 代码块）：

```json
{
  "strings_version": "从 strings.json 抄来",
  "glossary": {"respondents": "受访者"},
  "notes": ["给维护者的建议或疑问，可省略"],
  "items": [
    {"id": "U012", "zh": "与 {上一年份} 年相同", "en": "Same as in {上一年份}", "why": "可省略：一句话说明为什么改"},
    {"id": "U008", "en": "{数} countries and territories", "en_one": "1 country or territory"},
    {"id": "D001", "zh": "用户占中国大陆总人口的比例"}
  ]
}
```

- 只列需要修改的条目；某个字段不改就不写。
- 每个 `id` 只出现一次。一次工作分成几个文件交回也可以，写回时一起传给 `apply.mjs`，`id` 不能在两个文件里重复。
- `strings_version` 必须与 `strings.json` 一致：网站文字变了以后，旧的输出就不能写回，需要按新的 `strings.json` 重做或核对。

## 维护者的流程

```sh
node i18n/export.mjs                     # 改过网站代码或数据后，先重新导出（合并到 main 后 CI 也会自动导出）
# 把 strings.json 和本文件交给 agent，拿回的 JSON 存到仓库外，如 ~/out.json
node i18n/check.mjs ~/out.json           # 检查，ERROR 必须改掉，warning 自己判断
node i18n/apply.mjs ~/out.json --dry-run # 列出每一处改动，不写文件
node i18n/apply.mjs ~/out.json           # 写回网站文件，并重新导出 strings.json
node validate.mjs && node build.mjs      # 检查数据，重新生成离线版
git diff                                 # 看一遍改动和页面，再提交
```

`apply.mjs` 会改这些文件：`app.js`、`language.js`、`index.html`（界面文字）、`catalog.json`（主题、题目、定义、调查）、`details.zh.json`（数据细节的中文）、`geography.json`（地名）。改完后它会重新读取每一条，确认写进去的和输出一致。

编号不会因为改代码或加数据而错位：已有文字保留原编号，新出现的文字用新编号。直接在代码里改了某条文字，它会换一个新编号，旧编号作废。
