# Solid app rollout

First twenty rows reviewed on 2026-11-30. Source catalog: https://solidproject.org/apps (37 entries in the original inventory). This tracks the listed apps, not every historical Solid project. The chess app [pheyvaer/solid-chess](https://github.com/pheyvaer/solid-chess) is an additional candidate outside this catalog.

## Completion criteria

For each app:
1. Verify source availability, licence and a useful user-visible operation backed by a Pod.
2. Create the fork under the `pondersource` GitHub organization and deploy an identifiable revision of that fork to a Ponder Source app origin.
3. Add Playwright for real Solid login, a useful create/update/read operation, remote-write verification and recovery in a clean browser context. Check unauthorised access where the data should be private. Mocked login and local-only persistence are insufficient.
4. Use an existing suitable Solid Data Module or remoteStorage module, preserving fields, RDF term kinds, relations, document boundaries and discovery. Record partial coverage honestly.
5. Evaluate the pinned rs.js Solid backend. Its presence alone does not translate a native RDF model into remoteStorage JSON. Keep native RDF where the current backend cannot preserve it.
6. List in the launcher after the hosted fork and meaningful behaviour have been verified. Link to the upstream project for attribution.
7. Test the Atomic drive build on its own storage and verify the released bundle and its integrity pin in the Atomic catalog.

An app may be postponed for an evidenced blocker: unavailable source, unsuitable licence, abandoned dependencies, a broken auth/data path, no useful Pod behaviour, or being a tool rather than an end-user app. Record what was attempted and the error; “not yet tested” is not “broken”.

New module **names and scopes require Michiel's sign-off**. No new module is authorised by this inventory. Solid Memo and lws-fuse remain with their separate worker.

## Inventory

| App | Source or Ponder Source fork | Deployment / test evidence | Module status |
| --- | --- | --- | --- |
| ODI Solid File Manager | [upstream](https://github.com/solid-contrib/solid-file-manager) | MIT or Apache-2.0. The upstream deployment uses Vercel. Static export, callback paths and a private Pod write still need verification. | Use the selected Pod’s file API for arbitrary files. |
| Media Kraken | [fork](https://github.com/pondersource/media-kraken) | [Pages](https://media-kraken.pondersource.com), Ponder Source catalog and [Atomic catalog](https://github.com/ontola/atomic-plugins/pull/765). The five deployed-origin tests passed after [PR 13](https://github.com/pondersource/media-kraken/pull/13), including the private movie workflow and served Atomic module. [Run](https://github.com/pondersource/media-kraken/actions/runs/46384981785) | Movies and Ponder Source rs.js. The Solid profile preserves RDF in `_rs/resources` compatibility records. |
| Penny | [upstream](https://gitlab.com/vincenttunru/penny/-/tree/792b7c48) | AGPL-3.0-only. The Pages patch adapts project-path assets and the OIDC callback, and adds a Community Solid Server browser test for a private RDF edit, anonymous denial and fresh-browser recovery. Patch and workflow validation passed. Playwright 1.65.1 discovers the test and supports the narrow network permission needed on a deployed origin. The full offline install, app build, browser run and fork publication remain pending. | Native arbitrary RDF and permitted cross-Pod resources. Share a Solid session only once the fetch bridge preserves those authorizations. |
| Umai | [fork](https://github.com/pondersource/umai) | [Pages](https://umai.pondersource.com), Ponder Source catalog and [Atomic catalog](https://github.com/ontola/atomic-plugins/pull/765). [PR 13](https://github.com/pondersource/umai/pull/13) uses Node 22 for the build and browser tests, and retains Node 16 for the legacy unit runner. [Deployment and hosted browser tests](https://github.com/pondersource/umai/actions/runs/46386275110) passed on the second attempt after a Dropbox widget timeout | Recipes and Ponder Source rs.js. The Solid profile preserves RDF in `_rs/resources` compatibility records. |
| 0data Hello with Solid | [upstream](https://github.com/0dataapp/hello) | No explicit licence was found in the source tree. The app is a small `/todos` CRUD demonstration. | The demo is technical reference for the existing tasks domain. |
| Booklice | [upstream](https://github.com/scenaristeur/booklice) | No explicit source licence was found. Upstream documents a login redirect issue and uses Vue 2. | Compare RDF terms, topic relationships and sharing with the existing bookmarks module after licence clarification. |
| Mnera.io | [site and docs](https://mnera.io/) | The public docs describe the app, but an application source repository and redistribution licence are still unverified. | A Solid Annotea bookmark file with bookmark/topic relationships. Compare the existing bookmarks convention from public evidence. |
| dokieli | [upstream](https://github.com/dokieli/dokieli) | Apache-2.0 source and CC BY 4.0 media by default. Pending an owned fork and a hosted publish/reopen test. | Preserve HTML/RDFa, Web Annotation and Linked Data Notifications. Evaluate a document or annotation convention against fixtures before adding a module. |
| Pod Pro | [site](https://podpro.dev/) | The catalog lists the app by Jasmine Leonard. Source and redistribution terms still need verification. | Native Solid development tool. |
| PodOS Browser | [fork](https://github.com/pondersource/PodOS) | [PR 1](https://github.com/pondersource/PodOS/pull/1) provides the independent browser build and Solid tests. The [standalone fork workflow](https://github.com/pondersource/PodOS/actions/runs/45821939609) passed. A Pages source and a hosted private RDF edit/recovery check remain pending. | Native arbitrary RDF. |
| Solid File Manager (Otto AA) | [upstream](https://github.com/Otto-AA/solid-filemanager) | [Upstream removed the MIT licence](https://github.com/Otto-AA/solid-filemanager/commit/9882b64bbeb0d3b341a942e140a5161f4f5bcb1c) because the base React file manager had no licence. Redistribution is on hold. | No storage migration underway. |
| Solidflix | [upstream](https://github.com/OxfordHCC/solid-media) | No root redistribution licence was found in the application tree. The project includes a separate movie recommendation service. | Compare the movie and watch action RDF before reuse. |
| NotePod (ANU) | [upstream](https://github.com/anusii/notepod) | GPL-3.0. Flutter web. Verify authentication and recovery of an encrypted note from a fresh context before listing. | Native encrypted Solid notes. Compare with existing documents and notes formats before proposing a scope. |
| HealthPod | [upstream](https://github.com/anusii/healthpod) | GPL-3.0. Flutter web. Verify encryption, recovery and anonymous denial with synthetic health records. | Keep the upstream encrypted storage representation until its recovery and sharing semantics have been mapped. |
| MovieStar | [upstream](https://github.com/anusii/moviestar) | GPL-3.0. Flutter web. Verify encrypted movie tracking and fresh-context recovery before listing. | Compare the upstream encrypted record and its rating fields with the existing movie types. |
| SolidFocus | [fork](https://github.com/pondersource/solid-focus) | [Pages](https://focus.pondersource.com), Ponder Source catalog and [Atomic catalog](https://github.com/ontola/atomic-plugins/pull/766). [PR 7](https://github.com/pondersource/solid-focus/pull/7) adds deployed-origin checks. [PR 8](https://github.com/pondersource/solid-focus/pull/8) grants Chromium local-network access for the disposable Pod fixture on the published origin. [Deployment and all three hosted browser tests](https://github.com/pondersource/solid-focus/actions/runs/46386459138) passed | Tasks and Ponder Source rs.js. Solid writes use native documents and preserve unknown graph terms and history. |
| Portable LibreChat | [upstream](https://github.com/solid-contrib/LibreChat) | MIT. The Solid fork has an Express service behind the frontend. A static Pages deployment cannot run its chat API or MongoDB. Verify the exact deployed Solid revision before carrying over the chat-history implementation. | Assess Pod chat history separately from model-provider credentials and chat execution. |
| Proxion | [upstream](https://github.com/cafeTechne/proxion-messenger) | AGPL-3.0. A static PWA frontend can use a configured gateway. A hosted login, two-user message delivery and encrypted history recovery still need to run. | Compare the existing chats module with message identifiers, sender keys and encryption before mapping native history. |
| Tired Bike | [Solid project entry](https://solidproject.org/apps) | The related Open Hospitality Network project exposes a licensed SolidCouch fork. Confirm the deployed site, matching revision and Pod behavior before publishing. | Assess hospitality profiles, hosting offers and geodata using the deployed implementation. |
| PodCal | [upstream](https://github.com/zerolimit-es/solid-scheduler) | MIT. The self-hosted scheduling product uses a Node API, SQLite, Redis and an Nginx proxy. Static Pages can serve assets, while login, sessions and bookings require the server. | Use the existing calendar module for event data. Availability, booking links and CalDAV belong to the scheduling service. |
| SolidOS Databrowser / Mashlib | [fork](https://github.com/pondersource/mashlib) | Fork created 2026-11-18; standalone `dist/browse.html` remains an app candidate; not yet deployed or browser-tested | Pane conventions corrections [PR 1](https://github.com/pondersource/conventions/pull/1); [upstream PR 34](https://github.com/pdsinterop/conventions/pull/34) submitted |
| Synara AI | Not yet forked | Not yet tested; not classified broken | Not yet audited |
| Pod Drive | Not yet forked | Not yet tested; not classified broken | Not yet audited |
| Pod Resume | Not yet forked | Not yet tested; not classified broken | Not yet audited |
| HomeVault | Not yet forked | Not yet tested; not classified broken | Not yet audited |
| VitalStats | Not yet forked | Not yet tested; not classified broken | Not yet audited |
| InnerPod | Not yet forked | Not yet tested; not classified broken | Not yet audited |
| MSFatigue | Not yet forked | Not yet tested; not classified broken | Not yet audited |
| FilePod | Not yet forked | Not yet tested; not classified broken | Not yet audited |
| KeyPod | Not yet forked | Not yet tested; not classified broken | Not yet audited |
| GeoPod | Not yet forked | Not yet tested; not classified broken | Not yet audited |
| SecureDialog | Not yet forked | Not yet tested; not classified broken | Not yet audited |
| TodoPod | Not yet forked | Not yet tested; not classified broken | Not yet audited |
| RoloPod | [fork](https://github.com/pondersource/rolopod) | Forked 2026-11-26. Flutter web deployment and encrypted contact recovery still to verify. | Native Solid with encrypted address books |
| KonaPod | Not yet forked | Not yet tested; not classified broken | Not yet audited |
| BilliPod | Not yet forked | Not yet tested; not classified broken | Not yet audited |
| Solid Memo | [fork](https://github.com/pondersource/solid-memo) | [Live deployment](https://solid-memo.pondersource.com); separate worker owns validation | Separate worker owns flashcards module integration |

## Publication and remaining work

The local GitHub account resolved the former Pages/fork access limitation on 2026-11-18. Both app repositories now use GitHub Actions Pages publishing with their own custom domains and enforced HTTPS. Existing DNS CNAMEs point to `pondersource.github.io`. The obsolete [Umai diagnostic PR 2](https://github.com/pondersource/umai/pull/2) is closed.

Live checks ran against the public HTTPS origins and disposable localhost Pods. Chromium's local-network permission is granted only to each tested origin; no personal account is involved. Browser checks cover private remote writes, shared-reader interpretation and recovery in fresh contexts. App source attribution is retained. Native Solid launcher entries use `data-storage-handoff="none"` so remoteStorage discovery hints are not sent to their login flows.

The launcher entries were published in [PR 23](https://github.com/pondersource/pondersource.com/pull/23), with [CI/deployment](https://github.com/pondersource/pondersource.com/actions/runs/44322728157) passing. A clean browser installed and launched both actual hosted apps from pondersource.com, then recovered both shortcuts after reload.

Media Kraken, Umai and SolidFocus have Ponder Source web deployments, green hosted browser checks and Atomic catalog entries. PodOS has a draft deployment PR. The current environment can push branches to existing repositories. Creating new forks and changing Pages configuration require access outside that connector. The [package name and Recipe SHACL PR](https://github.com/pondersource/data-modules/pull/14) and [bookmark topics PR](https://github.com/pondersource/data-modules/pull/1) remain open; no new domain scope is proposed in this update.

## Initial source findings

- SolidFocus 0.3.3 uses Vue, Aerogel and Soukai; it already has task UI Cypress scenarios. Its modern dependency stack differs from our older Umai and Media Kraken forks.
- Mashlib 3.1.0 delegates app-specific work to solid-panes and separate pane packages. Its root test script only echoes a message, so it needs meaningful browser coverage.
- Umai's accepted recipe schema and Media Kraken's movie/watch-action schema should be tested through shared module readers before attempting write-path replacements.

## Unhosted directory candidates

[Grouptabs](https://github.com/pondersource/grouptabs) was forked on 2026-11-26. It uses PouchDB for local storage and a CouchDB endpoint for sharing tabs. Before listing it, deploy the fork with a Ponder Source sync endpoint and verify tab creation, expense persistence and share-by-ID from a clean browser.
