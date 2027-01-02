# AI Attitudes Atlas (AAA) · 全球 AI 态度图谱

An English–Chinese research dashboard of public attitudes toward AI. The noncommercial research edition contains **1286 observations from eighteen survey projects, covering 87 countries and areas and 117 indicators**. Each record identifies the survey, its geographic coverage, the question, the respondent base, the survey or reference period, the estimate and the source. Coverage varies by question and wave.

## Website and development

[Open AI Attitudes Atlas](https://aiattitudes.github.io/). GitHub Pages serves the static website from the root of the `main` branch. The website loads its CSV, survey metadata, geography, translations, and interface code directly from this repository. It has an overview, a map and ranking for each question, a profile for each country or area, a side-by-side comparison of up to four places, and a methods section with credits and terms for each source, downloads, an about page with the author's contact details, and links to this README and the source reuse review. Each page has its own address, such as `#/topic/benefits/2025`, `#/place/JPN` or `#/compare/CHN,USA,DEU`, so any view can be linked.

The site opens in English, or in Chinese when the browser's first preferred language is Chinese. The switch in the header changes the language, and the reader's choice is remembered.

To preview a checkout, run `python3 -m http.server 8000` and open `http://localhost:8000/`.

### Updating the data

1. Add or change rows in `observations.csv`, the only copy of the data; its git history and the releases keep every earlier edition. New rows are easiest to add with `add-rows.mjs` (below).
2. Update `catalog.json`, `details.zh.json` and `geography.json` for new surveys, questions, notes and places, as described under [Comparability and updates](#comparability-and-updates). Give each new question a plain-language wording in Chinese and English under `questions` in `catalog.json`; `featured` lists the questions shown on the overview page. Set `updated` in `catalog.json` to the data date of the new edition. The website, the single-file edition and the release name all take the date from there.
3. Run `node validate.mjs --compare origin/main`. It checks the files against one another, reports any count in this README or `Source_Reuse_Review.md` that no longer matches the CSV, and summarizes added, removed and changed rows.
4. Commit to a branch and open a pull request. The **Data checks and build** workflow repeats the check, marks problems on the changed files and shows the change summary on its run page. Merge once it passes.

Merging to `main` publishes the website. A push made directly to `main` is published at once, before any check runs, so make data changes through a pull request. After each push to `main`, the same workflow (`.github/workflows/site.yml`) rebuilds the [downloadable single-file edition](https://aiattitudes.github.io/standalone.html) with `node build.mjs` and commits `standalone.html` when it changes, together with `i18n/strings.json` (see [Wording and translation](#wording-and-translation)). When the data pass the check and their date has no release yet, it also publishes a `data-YYYY-MM-DD` [release](https://github.com/aiattitudes/aiattitudes.github.io/releases). The release attaches the CSV, the single-file edition and both documents, and its notes list the changes since the previous release.

`node add-rows.mjs new-rows.json` appends rows given as JSON, copies the stable fields from the survey's earlier rows and refuses duplicates.

### Automatic data watch

A scheduled Claude Code task checks the watched surveys twice a month, following [.github/data-watch.md](.github/data-watch.md). When a survey already in the atlas publishes a new wave, it transcribes the results, has them read a second time, runs the check and opens a **draft pull request** for review. New surveys, new questions and results whose reuse terms need a decision go to an issue titled "Data watch" instead. Nothing is published until a pull request is merged.

### Wording and translation

Every text a reader sees, in Chinese and English, is listed in [`i18n/strings.json`](i18n/strings.json) with a stable id, where it appears and what may not change. [`i18n/README.md`](i18n/README.md) is the brief for an AI agent or a translator: give it that file and the brief, and it returns a JSON file of changed texts. `node i18n/check.mjs output.json` checks that file (placeholders, fixed texts, required statements), and `node i18n/apply.mjs output.json` writes it back to `app.js`, `language.js`, `index.html`, `catalog.json`, `details.zh.json` and `geography.json`. Then run `node validate.mjs && node build.mjs` and review the diff.

## Survey coverage

| Survey | Indicator codes and measures | Period | Rows |
|---|---|---|---:|
| [Ipsos Global Advisor / AI Monitor](https://www.ipsos.com/en-nl/global-attitudes-ai-2026-wonder-vs-worry-divide-deepens) | `benefits` — agree that AI products and services offer more benefits than drawbacks | 2021, 2023–26 fieldwork | 153 |
| [University of Melbourne and KPMG](https://doi.org/10.26188/28822919); earlier [University of Queensland and KPMG](https://doi.org/10.14264/00d3c94) study | `trustai` — willingness to trust AI systems; `accept` — high or complete acceptance or approval; `benefitrisk` — personal benefits exceed risks; `uqbenefit` — benefits exceed risks for people in the country; `kpreg` — AI regulation is needed; `kpuse` — regular use of AI tools | Sep–Oct 2022 (17 countries: trust, acceptance and `uqbenefit`); Nov 2024–Jan 2025 (47 countries: all but `uqbenefit`) | 286 |
| [European Commission, Special Eurobarometer 554](https://doi.org/10.2767/8591026) | `robots` — positive view of using robots and AI in the workplace | 2024 fieldwork, published 2025 | 27 |
| [Inter-American Development Bank, figure 3.9](https://doi.org/10.18235/0014610) | `genuse` — used generative AI within the previous three months, ages 18–64 | 2025–26 cross-country fieldwork window | 17 |
| CNNIC, [55th](https://cnnic.cn/NMediaFile/2025/0117/MAIN1737100758200NNZ5AVJ3C1.pdf) and [57th](https://www.cnnic.cn/NMediaFile/2026/0304/MAIN1772588317069TUXN3827X8.pdf) Statistical Reports | `cnuse` — generative AI users as a share of the total mainland Chinese population | Dec 2024 and Dec 2025 reference dates | 2 |
| [Pew Research Center, Global Attitudes](https://www.pewresearch.org/global/2026/09/17/globally-more-people-expect-ai-to-cause-job-loss-than-growth/) | `concern` — more concerned than excited about AI in daily life; `jobs` — expect fewer domestic jobs over the next 20 years; U.S. only: `pewchatgpt` — have used ChatGPT, `pewlax` — worry that AI regulation will not go far enough, `pewharm` — major harm to humans likely, `pewcontrol` — want more control over AI in their lives; negative impact of AI by area: `pewenv`, `pewk12`, `pewarts`, `pewecon`, `pewrelate`, `pewjobsdo`, `pewjustice`, `pewmedical`, `pewnews`, `pewelect` | 2025–26; U.S. figures from separate American Trends Panel waves, concern since 2021, ChatGPT since 2023 and the other questions since 2024 | 135 |
| Taiwan Network Information Center, [2025](https://report.twnic.tw/2025/) and [2026](https://report.twnic.tw/2026/) reports | `twuse` — recent generative AI use (all adults); `regulate` — support legal regulation (adult internet users answering the question) | Jul–Sep 2025; Aug–Sep 2026 (use only) | 3 |
| [Gallup World Poll / Microsoft](https://news.gallup.com/poll/714593/optimism-globally-widespread-despite-uneven.aspx) | `use` — ever used AI (37 countries); `help` — expect AI to help people in the country (10 selected countries); `trustinfo` — high trust in AI-provided information (4 selected countries) | Single release, Sep 22, 2026 | 51 |
| [OECD Global Economic Survey on AI](https://doi.org/10.1787/ab2795bf-en) | `oecdexcite` — excited or mostly excited about AI possibilities, among substantive responses | Feb–Jul 2026 fieldwork | 7 |
| YouGov, [AI regulation survey](https://yougov.com/en-gb/articles/56231-europeans-and-americans-want-to-see-greater-regulation-of-ai-and-support-slowing-down-the-pace-of-development) (6 countries), [Wave 13 AI questions](https://yougov.com/en-gb/articles/56232-what-impact-do-americans-and-europeans-think-that-ai-will-have) (7 countries) and U.S. polls | Regulation survey: `ygextinct`, `ygfirst`, `ygcotrust`, `yggovtrust`, `ygpess`, `ygtools`, `ygdaily`, `ygdisease`, `yggrowth`, `ygfreedom`, `ygend`, `yglittle`, `ygspeed`, `ygrate`, `ygslow`, `ygpause`, `ygstop`, `ygban`, `ygagree`, `ygwest`. Wave 13: `ygnegative`, `ygbenefit`, `ygjobloss`, `ygpersonal`, `ygjobuse`, `ygcurrentjob`, `ygcareer`; positive impact of AI by area: `yghealth`, `ygcrime`, `ygeducation`, `ygtransport`, `ygculture`, `ygconvenience`, `ygworkplace`, `ygdating`, `ygjobsecurity`, `ygsociety`, `ygyoung`, `ygpeace`, `yggovernment`, `ygdemocracy`, `ygservice`, `ygnews`, `ygold`, `ygeconomy`. U.S. only: `ygussociety` — AI will affect society negatively | Nov 2026; Oct–Dec 2026; U.S. series 2024–26 | 295 |
| [GlobeScan, Navigating AI’s Future](https://globescan.com/2026/09/29/navigating-ais-future/) | `gsbenefit` — benefits of AI outweigh risks; `gsrules` — stronger AI rules needed; `gsdanger` — dangers of AI very serious | Jul–Aug 2026 (33 markets); `gsdanger` also 2025 (31) | 130 |
| [Munich Security Conference, Munich Security Index 2026](https://doi.org/10.47342/AVMP4992) | `mscbenefit` — more potential benefits than risks for humanity; `mscstrict` — prefer strict regulation | Nov 2025 (11 countries) | 22 |
| [IE University, European Tech Insights 2026](https://www.ie.edu/cgc/research/european-tech-insights/) | `iegovfail`, `iespend`, `ieprofit`, `iethink`, `iecognition`, `iehuman`, `iemanip`, `ieskills`, `iepace` — risks, work, profit sharing, human thinking and the pace of AI | Aug 2026 (10 countries) | 90 |
| [Japan Ministry of Internal Affairs and Communications, White Paper 2026](https://www.soumu.go.jp/johotsusintokei/whitepaper/ja/r08/html/nd111120.html) | `micgenai` — have used generative AI | Jan–Feb of 2024, 2025 and 2026 (Japan, United States, Germany, China) | 12 |
| Gallup U.S. surveys: [Bentley-Gallup 2026 report](https://www.gallup.com/file/analytics/715169/Gallup-Bentley-University-Business_In_Society_Study_2026-Report.pdf#page=24) and [workplace AI indicator](https://www.gallup.com/699797/indicator-artificial-intelligence.aspx) | `gusharm` — more harm than good; `gustrust` — no trust in businesses to use AI responsibly; `gusjobs` — fewer U.S. jobs within ten years; `gususe` — employees using AI at work | 2023–26, yearly | 16 |
| [Quinnipiac University Poll](https://poll.qu.edu/poll-release?releaseid=3955) (U.S.) | `quharm`, `quedu`, `qureg`, `qubiz`, `quinterest`, `quhardly`, `qujobs` — harm in daily life and education, regulation, transparency, representation, trust, jobs | Apr 2025; Mar or Sep 2026 | 14 |
| [Monmouth University Poll](https://www.monmouth.edu/polling-institute/documents/monmouthpoll_us_021523.pdf/) (U.S.) | `monharm`, `monjobs`, `monlife` — effects on society, jobs and quality of life; `mondrone`, `monnurse`, `montruck`, `monrisky`, `monnuclear` — good idea to use AI for a task | Apr 2015; Jan 2023 | 16 |
| [Reuters/Ipsos, KnowledgePanel](https://www.ipsos.com/sites/default/files/ct/news/documents/2026-10/Reuters%20Ipsos%20October%20Large%20Issue%20Topline%2010.9_0.pdf) (U.S.) | `rijobs`, `riunpredict`, `ribadhum`, `ririsk`, `rimilitary` — job losses, loss of control, harm to humanity, military targets | Aug 2025; Sep–Oct 2026 | 10 |

## Reading the CSV

| Column(s) | Interpretation |
|---|---|
| `source`, `survey_project` | Stable project identifier and display name. |
| `indicator`, `indicator_definition` | Stable item code and English description of the measured response. Descriptions paraphrase the survey items. The source contains the original wording and response scale. |
| `geo`, `place` | Dashboard grouping code and survey-specific geographic label. Preserve the original label when citing a result. |
| `year`, `year_basis`, `period` | Comparison year, how it was assigned and the available fieldwork window or reference date. Some sources provide only a multi-country fieldwork window. |
| `value`, `base` | Published percentage on a 0–100 scale and the population in its denominator. Retain source precision. |
| `method`, `breakBefore`, `note` | Calculation or transcription method, flag for a comparability break before this wave (1 = yes), and source-specific details. Gallup adoption adds three published frequency categories rounded to one decimal place. Other public estimates are transcribed as reported. |
| `source_type` | Identifies survey publications and figures compiled across surveys. |
| `url`, `credit`, `reuse`, `terms_url`, `public` | Original evidence, attribution, reuse classification, applicable notice or license, and an inclusion flag, which is 1 for every row. |

## Comparability and updates

The atlas displays 中国台湾 / Taiwan, China (TWN), following the English short name in the [World Bank WDI glossary](https://databank.worldbank.org/metadataglossary/world-development-indicators/country/TWN). Survey details and the CSV retain the geographic labels used by each source. 中国香港 / Hong Kong SAR, China (HKG) follows the same glossary; GlobeScan’s label is “Hong Kong”.

Compare countries within the same survey item. The dashboard preserves the published percentages and weights implicit in them. It computes no pooled global average or composite acceptance score. The overview's map shows how many surveys cover each country or area, and each question has its own map for one survey year. Blank comparisons indicate unavailable observations. A reported zero remains zero.

Ipsos fielded its earliest wave in late 2021 and published it in 2022. Its online samples in some markets represent a more urban and connected population. India changed survey mode in 2026. Great Britain and the United Kingdom share a dashboard profile but retain their survey-specific labels. Ipsos published no mainland China results for 2023 or 2025, so those cells are blank.

The Melbourne study pools responses across four randomly assigned AI contexts and reports three distinct measures for each of 47 countries. Its 2022 wave, published in 2023 by the University of Queensland and KPMG, covered 17 countries with five AI applications and an eight-item trust scale; the 2025 rows for those countries are marked as a break. The 2022 question on benefits and risks for people in the country (`uqbenefit`) differs from the 2025 question on personal benefits (`benefitrisk`), so the two stay separate. Eurobarometer asks about robots and AI together and includes employed and non-employed respondents. The IDB figure combines 16 AmericasBarometer samples with a separate Barbados survey using the same module. CNNIC uses the total population as its denominator. Its 58th report, released on December 23, 2026, gives 50.6% for September 2026 according to [press coverage](https://www.news.cn/tech/20261224/a902cc15016b40d080dd01b19a87f1b1/c.html); the atlas cites that figure in its notes and adds it to the data once the report itself can be checked.

To add a wave, preserve one row per project, question, geography and wave. Record the exact source, dates, denominator, precision and any change in method. Check the source notice for the new material. Update Chinese and English labels in `catalog.json` and add translated sample, period and calculation notes to `details.zh.json` for new questions or surveys and `geography.json` for newly covered places. The map uses [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) public-domain geography.

Gallup is a single dated release. Ever-use percentages use all adults; help and trust use adults aware of AI. Only the selected countries reported in the original are available for help and trust.

The OECD figures come from the official paper on the Global Economic Survey on AI, [OECD Artificial Intelligence Papers, No. 71](https://doi.org/10.1787/ab2795bf-en) (December 2026), figure 10, panel A. The survey covers 62 countries; the atlas carries the seven G7 estimates labeled in that figure. They replace preliminary estimates that Filiz Unsal presented at [PIIE on November 18, 2026](https://www.piie.com/events/2026/labor-markets-and-structural-transformation-times-change-ai-and-demographic-shifts), which differed by at most 0.2 points. PIAAC is a separate survey.

YouGov’s two cross-country surveys cover different countries and ask different questions, so they share a source but no indicator. Great Britain was interviewed in December 2026 and the other Wave 13 countries in October or November. YouGov gives no result for Poland on three Wave 13 questions. The U.S. series takes the last standalone poll of 2024, the June poll of 2025 and the Economist/YouGov Poll of December 2026.

GlobeScan’s chart of perceived dangers has its legend colors reversed: its text gives the United States 36% in 2025 and 43% in 2026, and the two countries not surveyed in 2025 show only the bar the legend assigns to that year. The atlas follows the text. The Munich Security Index chart shows 71% and 24% for China on benefits and risks, while the text puts the gap at 37 points; the atlas uses the chart. The Japanese white paper’s panel has equal numbers in each age group and its age range changes every year, so each later wave is marked as a break. IE University does not weight its country results or give country sample sizes.

The Quinnipiac, Monmouth, Reuters/Ipsos and Gallup U.S. polls, like some Pew and YouGov questions, cover the United States only. They are included because the same question was asked in more than one year.

## Attribution and reuse

This release selects and reformats reported percentages, translates indicator labels and redraws charts. The Melbourne/KPMG adapted material is distributed under CC BY-NC-SA 4.0. The EU, IDB and OECD material is distributed under CC BY 4.0. YouGov material is under CC BY-NC 4.0 with YouGov’s additional terms. Ipsos, CNNIC, Pew, TWNIC and the other sources have source-specific notices. Pew Research Center has published the original content in English but has not reviewed or approved this translation. Retain row-level credits, original links and the [source reuse review](Source_Reuse_Review.md) with redistributed material.

Author: Zhuowen Li · Contact: [zhuowenli.research@gmail.com](mailto:zhuowenli.research@gmail.com)
