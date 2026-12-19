# Yanxu Research Workspace

A general research workspace for literature organization, privacy-aware text handling, and numeric review.

## Source package

Download `research-workspace-source.zip` from this repository. It contains the React frontend source and the isolated research backend module.

## Live project

[research.teamagents.top](https://research.teamagents.top)

The project runs on the isolated research service at port 18270. The production TeamAgent main site is not part of this repository deployment.

## Frontend

The frontend source is in `web-foundation/`. Install dependencies with `npm ci`, then create the production bundle with `npm run build`.

## Backend

The research API module is `research_b_kit.py`. Runtime data remains on the isolated server and is not included in the source package.
