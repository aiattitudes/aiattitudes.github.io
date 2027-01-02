# AI Attitudes Atlas (AAA) · 全球 AI 态度图谱

An English–Chinese research dashboard of public attitudes toward AI. The noncommercial research edition contains **539 observations from nine survey projects, covering 86 countries and areas and fifteen indicators**. Each record identifies the survey, its geographic coverage, the question, the respondent base, the survey or reference period, the estimate and the source. Coverage varies by question and wave.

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
| [University of Melbourne and KPMG](https://doi.org/10.26188/28822919); earlier [University of Queensland and KPMG](https://doi.org/10.14264/00d3c94) study | `trustai` — willingness to trust AI systems; `accept` — high or complete acceptance or approval; `benefitrisk` — personal benefits exceed risks | Sep–Oct 2022 (17 countries, trust and acceptance only); Nov 2024–Jan 2025 | 175 |
| [European Commission, Special Eurobarometer 554](https://doi.org/10.2767/8591026) | `robots` — positive view of using robots and AI in the workplace | 2024 fieldwork, published 2025 | 27 |
| [Inter-American Development Bank, figure 3.9](https://doi.org/10.18235/0014610) | `genuse` — used generative AI within the previous three months, ages 18–64 | 2025–26 cross-country fieldwork window | 17 |
| CNNIC, [55th](https://cnnic.cn/NMediaFile/2025/0117/MAIN1737100758200NNZ5AVJ3C1.pdf) and [57th](https://www.cnnic.cn/NMediaFile/2026/0304/MAIN1772588317069TUXN3827X8.pdf) Statistical Reports | `cnuse` — generative AI users as a share of the total mainland Chinese population | Dec 2024 and Dec 2025 reference dates | 2 |
| [Pew Research Center, Global Attitudes](https://www.pewresearch.org/global/2026/09/17/globally-more-people-expect-ai-to-cause-job-loss-than-growth/) | `concern` — more concerned than excited about AI in daily life; `jobs` — expect fewer domestic jobs over the next 20 years | 2025–26; U.S. figures from separate American Trends Panel waves, concern since 2021 and jobs since 2024 | 104 |
| Taiwan Network Information Center, [2025](https://report.twnic.tw/2025/) and [2026](https://report.twnic.tw/2026/) reports | `twuse` — recent generative AI use (all adults); `regulate` — support legal regulation (adult internet users answering the question) | Jul–Sep 2025; Aug–Sep 2026 (use only) | 3 |
| [Gallup World Poll / Microsoft](https://news.gallup.com/poll/714593/optimism-globally-widespread-despite-uneven.aspx) | `use` — ever used AI (37 countries); `help` — expect AI to help people in the country (10 selected countries); `trustinfo` — high trust in AI-provided information (4 selected countries) | Single release, Sep 22, 2026 | 51 |
| [OECD Global Economic Survey on AI](https://doi.org/10.1787/ab2795bf-en) | `oecdexcite` — excited or mostly excited about AI possibilities, among substantive responses | Feb–Jul 2026 fieldwork | 7 |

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

The atlas displays 中国台湾 / Taiwan, China (TWN), following the English short name in the [World Bank WDI glossary](https://databank.worldbank.org/metadataglossary/world-development-indicators/country/TWN). Survey details and the CSV retain the geographic labels used by each source.

Compare countries within the same survey item. The dashboard preserves the published percentages and weights implicit in them. It computes no pooled global average or composite acceptance score. The overview's map shows how many surveys cover each country or area, and each question has its own map for one survey year. Blank comparisons indicate unavailable observations. A reported zero remains zero.

Ipsos fielded its earliest wave in late 2021 and published it in 2022. Its online samples in some markets represent a more urban and connected population. India changed survey mode in 2026. Great Britain and the United Kingdom share a dashboard profile but retain their survey-specific labels. Ipsos published no mainland China results for 2023 or 2025, so those cells are blank.

The Melbourne study pools responses across four randomly assigned AI contexts and reports three distinct measures for each of 47 countries. Its 2022 wave, published in 2023 by the University of Queensland and KPMG, covered 17 countries with five AI applications and an eight-item trust scale; the 2025 rows for those countries are marked as a break. Eurobarometer asks about robots and AI together and includes employed and non-employed respondents. The IDB figure combines 16 AmericasBarometer samples with a separate Barbados survey using the same module. CNNIC uses the total population as its denominator. Its 58th report, released on December 23, 2026, gives 50.6% for September 2026 according to [press coverage](https://www.news.cn/tech/20261224/a902cc15016b40d080dd01b19a87f1b1/c.html); the atlas cites that figure in its notes and adds it to the data once the report itself can be checked.

To add a wave, preserve one row per project, question, geography and wave. Record the exact source, dates, denominator, precision and any change in method. Check the source notice for the new material. Update Chinese and English labels in `catalog.json` and add translated sample, period and calculation notes to `details.zh.json` for new questions or surveys and `geography.json` for newly covered places. The map uses [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) public-domain geography.

Gallup is a single dated release. Ever-use percentages use all adults; help and trust use adults aware of AI. Only the selected countries reported in the original are available for help and trust.

The OECD figures come from the official paper on the Global Economic Survey on AI, [OECD Artificial Intelligence Papers, No. 71](https://doi.org/10.1787/ab2795bf-en) (December 2026), figure 10, panel A. The survey covers 62 countries; the atlas carries the seven G7 estimates labeled in that figure. They replace preliminary estimates that Filiz Unsal presented at [PIIE on November 18, 2026](https://www.piie.com/events/2026/labor-markets-and-structural-transformation-times-change-ai-and-demographic-shifts), which differed by at most 0.2 points. PIAAC is a separate survey.

## Attribution and reuse

This release selects and reformats reported percentages, translates indicator labels and redraws charts. The Melbourne/KPMG adapted material is distributed under CC BY-NC-SA 4.0. The EU, IDB and OECD material is distributed under CC BY 4.0. Ipsos, CNNIC, Pew and TWNIC have source-specific notices. Pew Research Center has published the original content in English but has not reviewed or approved this translation. Retain row-level credits, original links and the [source reuse review](Source_Reuse_Review.md) with redistributed material.

Author: Zhuowen Li · Contact: [zhuowenli.research@gmail.com](mailto:zhuowenli.research@gmail.com)
