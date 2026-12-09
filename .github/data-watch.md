# Data watch

Instructions for the scheduled check that looks for new survey results and proposes them for the atlas. A person can follow them too.

The check never publishes anything. It proposes new rows in a **draft pull request**, which the maintainer reviews and merges, and it lists results that need a decision in an **issue**. Never merge, never push to `main`, and never change or delete an existing row.

## What counts as new

The check adds rows only for a question the atlas already carries from that survey (the same `source` and `indicator`), from a new wave or for places not yet covered, and only where the table below allows it. Everything else is a **candidate** for the maintainer: a new survey, a new question from a known survey, a revision to a published figure, a result whose terms are unclear, or a figure found only in secondary reporting.

| Survey (`source`) | Questions (`indicator`) | Usual timing | Where to look | New rows |
|---|---|---|---|---|
| Ipsos AI Monitor (`ipsos`) | `benefits` | Fieldwork in spring, report about June | ipsos.com, search "Ipsos AI Monitor" with the year | Allowed: Ipsos-hosted report or data tables only |
| University of Melbourne × KPMG (`melbourne`) | `trustai`, `accept`, `benefitrisk` | Every two years or so (2023, 2025) | Melbourne Business School and KPMG "Trust, attitudes and use of AI" | Allowed if the new report is again under CC BY-NC-SA 4.0 and uses the same measures |
| Special Eurobarometer (`euro`) | `robots` | Irregular | europa.eu Eurobarometer search for AI surveys | Allowed for the same item (positive about robots and AI at work), EU content under CC BY 4.0 |
| IDB · AmericasBarometer (`lapop`) | `genuse` | Irregular | IDB publications, LAPOP reports | Allowed if published by the IDB under CC BY 4.0 with the same past-three-month measure and age range |
| CNNIC statistical report (`cnnic`) | `cnuse` | Twice a year: March (year end) and about September (mid-year) | cnnic.cn, 中国互联网络发展状况统计报告 | Allowed for an exact share of the total population. A threshold such as "over 50%" is a candidate, not a row |
| Pew Research Center (`pew`) | `concern`, `jobs` | Global Attitudes reports, usually autumn; U.S. figures from the American Trends Panel | pewresearch.org topic pages on AI and the report toplines | Allowed for the same two questions, citing the report and its topline |
| TWNIC Taiwan Internet Report (`twnic`) | `twuse`, `regulate` | Annual, late in the year | report.twnic.tw | Allowed for the same two figures with their own denominators |
| Gallup World Poll × Microsoft (`gallup`) | `use`, `help`, `trustinfo` | Single release so far | news.gallup.com | Candidate only: the reuse review covers one dated release, not later ones |
| OECD Global Economic Survey on AI (`oecd`) | `oecdexcite` | Official release pending | oecd.org | Candidate only: report the official figures next to the preliminary ones for the maintainer to match |

Also run a few broad searches for new cross-country surveys of public attitudes toward AI published since the data date in `catalog.json` (for example "global survey attitudes artificial intelligence countries" and "人工智能 公众态度 调查 国家"). Report what you find as candidates with the publisher, date, countries covered, questions, link and the reuse terms you could find. Do not add them.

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

1. Check for work in progress. Do nothing new if an open pull request titled "Data update" already exists: the maintainer has not reviewed the last one. Note any open issue titled "Data watch" so you add to it rather than open another.
2. Read the data date (`updated`) in `catalog.json` and the latest year of each survey and question in `observations.csv`. Search for anything published since.
3. For allowed new rows, write them to a JSON file and add them with `node add-rows.mjs new-rows.json`. See the comments at the top of that script. Keep the JSON file out of the commit.
4. Add Chinese translations for every new `period`, `base` and `note` text to `details.zh.json`, in the style of the existing entries.
5. Set `updated` in `catalog.json` to today's date, and the "as of" date at the end of `Source_Reuse_Review.md` to the same date.
6. Update `Source_Reuse_Review.md` for each new publication: the row counts, the basis text where the publication changes, and a credit line under "Credits accompanying the public data". Update the counts, survey table and period text in `README.md`.
7. Run `node validate.mjs --compare origin/main` and fix every error it reports. It checks the counts in both documents. Warnings may stay if you explain them in the pull request.
8. Commit and push to the branch your session uses, and open a **draft** pull request titled "Data update YYYY-MM-DD: <surveys>". Its description has:
   - what was published and where, one line per publication;
   - the table that `add-rows.mjs` printed;
   - the summary from `validate.mjs --compare`;
   - anything the second reading disagreed on;
   - what the reviewer should check, including the reuse terms of each new publication and that the private master file gets the same rows.
9. For candidates, add one comment to the open "Data watch" issue, or open it if there is none, listing only candidates not already listed there.
10. If nothing is new, change nothing and open nothing.

End with a short report: what you checked, what you proposed (with links to the pull request and issue) and what you could not reach.
