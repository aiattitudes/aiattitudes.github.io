# Data watch

Instructions for the scheduled check that looks for new survey results and proposes them for the atlas. A person can follow them too.

The check never publishes anything. It proposes new rows in a **draft pull request**, which the maintainer reviews and merges, and it lists results that need a decision in an **issue**. Never merge, never push to `main`, and never change or delete an existing row.

## What counts as new

The check adds rows only for a question the atlas already carries from that survey (the same `source` and `indicator`), from a new wave or for places not yet covered, and only where the table below allows it. Everything else is a **candidate** for the maintainer: a new survey, a new question from a known survey, a revision to a published figure, a result whose terms are unclear, or a figure found only in secondary reporting.

| Survey (`source`) | Questions (`indicator`) | Usual timing | Where to look | New rows |
|---|---|---|---|---|
| Ipsos AI Monitor (`ipsos`) | `benefits` | Fieldwork in spring, report about June | ipsos.com, search "Ipsos AI Monitor" with the year | Allowed: Ipsos-hosted report or data tables only |
| University of Melbourne × KPMG (`melbourne`) | `trustai`, `accept`, `benefitrisk`, `kpreg`, `kpuse` | Every two years or so (2023, 2025) | kpmg.com, "Trust, attitudes and use of AI" (mbs.edu refuses automated requests) | Allowed if the new report is again under CC BY-NC-SA 4.0 and uses the same measures |
| Special Eurobarometer (`euro`) | `robots` | Irregular | Web search for "Special Eurobarometer" with "artificial intelligence" or "digital"; survey pages on europa.eu/eurobarometer, documents on op.europa.eu and digital-strategy.ec.europa.eu. The europa.eu survey list is built in JavaScript and cannot be read directly | Allowed for the same item (positive about robots and AI at work), EU content under CC BY 4.0 |
| IDB · AmericasBarometer (`lapop`) | `genuse` | Irregular | publications.iadb.org (often refuses automated requests), www.vanderbilt.edu/lapop. lapop.org no longer belongs to LAPOP | Allowed if published by the IDB under CC BY 4.0 with the same past-three-month measure and age range |
| CNNIC statistical report (`cnnic`) | `cnuse` | Twice a year: March (year end) and about September (mid-year) | cnnic.cn or www.cnnic.net.cn, 中国互联网络发展状况统计报告 | Allowed for an exact share of the total population from the statistical report. A threshold such as "over 50%", or a figure from another CNNIC report, is a candidate, not a row |
| Pew Research Center (`pew`) | `concern`, `jobs`; U.S. only: `pewchatgpt`, `pewlax`, `pewharm`, `pewcontrol` and the ten areas from `pewenv` to `pewelect` | Global Attitudes reports, usually autumn; U.S. figures from the American Trends Panel | pewresearch.org topic pages on AI and the report toplines | Allowed for the same questions, citing the report and its topline |
| TWNIC Taiwan Internet Report (`twnic`) | `twuse`, `regulate` | Annual, late in the year | report.twnic.tw | Allowed for the same two figures with their own denominators |
| Gallup World Poll × Microsoft (`gallup`) | `use`, `help`, `trustinfo` | Single release so far | news.gallup.com | Candidate only: the reuse review covers one dated release, not later ones |
| OECD Global Economic Survey on AI (`oecd`) | `oecdexcite` | Official release pending | oecd.org (often refuses automated requests) | Candidate only: report the official figures next to the preliminary ones for the maintainer to match |
| YouGov (`yougov`) | The `yg…` codes | Irregular | Web search for "YouGov" with "AI" and the year | **Ask first** (see below) |
| GlobeScan (`globescan`) | `gsbenefit`, `gsrules`, `gsdanger` | Annual, late summer or autumn | globescan.com, "Navigating AI’s Future" | Candidate only: no stated reuse terms |
| Munich Security Index (`msc`) | `mscbenefit`, `mscstrict` | Annual index in February; the AI analysis appeared in June 2026 | securityconference.org | Candidate only |
| IE University European Tech Insights (`ie`) | The `ie…` codes | Annual, autumn; questions change each year | ie.edu/cgc | Candidate only: no stated reuse terms |
| Japan MIC white paper (`mic`) | `micgenai` | Annual, July | soumu.go.jp/johotsusintokei/whitepaper | Allowed for the same table under the Public Data License 1.0. Check the age range and mark a break when it changes |
| Gallup U.S. surveys (`gallupus`) | The `gus…` codes | Bentley-Gallup report in autumn; workplace page every quarter | Web search for "Bentley-Gallup Business in Society" and for Gallup’s workplace AI indicator, with the year | **Ask first** (see below) |
| Quinnipiac (`quinnipiac`) | The `qu…` codes | Irregular | poll.qu.edu | Candidate only; U.S. polls often have two waves in a year |
| Monmouth (`monmouth`) | The `mon…` codes | Irregular: 2015 and 2023 | monmouth.edu/polling-institute | Allowed for the same questions, with the attribution it asks for |
| Reuters/Ipsos KnowledgePanel (`reutersipsos`) | The `ri…` codes | Irregular large-sample waves | ipsos.com, "Reuters/Ipsos Large Sample" toplines | Allowed for the same questions from an Ipsos-hosted topline |

**Ask first** applies to YouGov and Gallup, whose terms limit automated extraction or repeated reproduction. Check them on every run like the other surveys: find new waves by web search and, where needed, open the one page that announces the release to confirm what was asked, where and when. Do not crawl their sites, download their data files or copy figures at this stage. Put the title, date, countries, questions and link in the "Data watch" issue and in the final report, and ask the maintainer about that update. Read the figures and prepare rows only after the maintainer has agreed to that particular update; agreement to an earlier one does not carry over.

Also run a few broad searches for new cross-country surveys of public attitudes toward AI published since the data date in `catalog.json` (for example "global survey attitudes artificial intelligence countries" and "人工智能 公众态度 调查 国家"). Web search favours U.S. results, so for Chinese sources also search the publisher's own site (for example `site:cnnic.cn`). Report what you find as candidates with the publisher, date, countries covered, questions, link and the reuse terms you could find. Do not add them. A candidate seen only in news coverage or another secondary report is still worth listing: mark it "unverified" and link where you saw it.

A relevant publication from before the data date that the atlas does not carry and the "Data watch" issue does not list yet is a candidate too. List it once.

A new wave of an allowed question, for a place and year the atlas already has (for example a second U.S. Pew survey in the same year), is a candidate, not a row: the atlas keeps one row per survey, question, place and year, and `add-rows.mjs` refuses the duplicate. Never replace the existing row.

## Transcription rules

- Take every value from the publisher's own report, topline or data table, never from news coverage, the Stanford AI Index or another compilation. Link the exact page, with `#page=` for a PDF.
- Copy the percentage exactly as published, at its published precision. Do not round, recalculate, reweight or combine categories, unless the earlier rows of that question record such a method in `method` and `note` (Gallup's summed categories are the only case).
- One row per survey, question, place and year. `year` is the year fieldwork ended (`year_basis` "fieldwork end"); CNNIC uses its reference date ("reference period").
- `place` keeps the survey's own label, such as "Great Britain". `geo` is the code the atlas already uses for that place in `geography.json`, which is the ISO 3166-1 alpha-3 code for most places. A place not yet in `geography.json` needs its Chinese and English names added there.
- `period` and `base` describe this wave: fieldwork dates and who was asked, with sample size where published. Follow the wording of the earlier rows of the same survey so existing translations can be reused.
- Set `breakBefore` to 1 when the survey says its method, mode, sample or wording changed for this wave in that place, and explain the change in `note`.
- `credit` names the new publication, with its date.

## Check every value twice

After transcribing, have a second, independent reading made: start a subagent with only the source links and the list of places and questions, ask it to report each value, and compare. Keep a row only when both readings agree. List any disagreement in the pull request instead of guessing.

## Steps

1. Check that you can reach the sources. Fetch pages with `curl` or `WebFetch`; if the session has no `WebFetch` tool, a `web-fetch` subagent stands in for it. Read PDFs with `pdftotext -layout`. There are two kinds of refusal. If the session's network proxy refuses a host (`CONNECT tunnel failed, response 403`), note the host so the maintainer can allow it. If the site itself refuses automated requests (a 403, or a challenge page from Cloudflare or similar), do not try to get around it: no browser user agents, no other tricks. Use the publisher's other pages that answer, or report the survey as not checked. A survey you could not check is not a survey with nothing new: say so in the report and in the "Data watch" issue, and propose no rows from it.
2. Check for work in progress. Do nothing new if an open pull request titled "Data update" already exists: the maintainer has not reviewed the last one. Note any open issue titled "Data watch" so you add to it rather than open another.
3. Read the data date (`updated`) in `catalog.json` and the latest year of each survey and question in `observations.csv`. Search for anything published since.
4. For allowed new rows, write them to a JSON file and add them with `node add-rows.mjs new-rows.json`. See the comments at the top of that script. Keep the JSON file out of the commit.
5. Add Chinese translations for every new `period`, `base` and `note` text to `details.zh.json`, in the style of the existing entries.
6. Set `updated` in `catalog.json` to today's date, and the "as of" date at the end of `Source_Reuse_Review.md` to the same date.
7. Update `Source_Reuse_Review.md` for each new publication: the row counts, the basis text where the publication changes, and a credit line under "Credits accompanying the public data". Update the counts, survey table and period text in `README.md`.
8. Run `node validate.mjs --compare origin/main` and fix every error it reports. It checks the counts in both documents. Warnings may stay if you explain them in the pull request.
9. Commit to a new branch named `claude/data-update-YYYY-MM-DD` (today's date), push it, and open a **draft** pull request into `main` titled "Data update YYYY-MM-DD: <surveys>". Its description has:
   - what was published and where, one line per publication;
   - the table that `add-rows.mjs` printed;
   - the summary from `validate.mjs --compare`;
   - anything the second reading disagreed on;
   - what the reviewer should check, including the reuse terms of each new publication.
10. For candidates, and for surveys that could not be checked, add one comment to the open "Data watch" issue, or open it if there is none, listing only candidates not already listed there.
11. If every survey was checked and nothing is new, change nothing and open nothing.

End with a short report: what you checked, what you proposed (with links to the pull request and issue) and what you could not reach.
