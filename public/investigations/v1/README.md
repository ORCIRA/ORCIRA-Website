# Reference investigations v1

Five fictional cases use the unchanged Core `0.1.0-draft.1` binding. They span all seven investigation domains. They are additional example definitions and records, not revisions of the working graph, published releases, frozen review package, or schema.

- `soc-signin`: Morgan’s sign-in session, external forwarding rule, company approval, unresolved delivery, scoped response, and handoff. This is the interactive counterpart of the website's five-minute introduction.
- `workload-cloud-egress`: workload identity, cloud object read, independent network observations, ticket scope, unknown content delivery, and a bounded response.
- `attachment-host-tool`: mailbox delivery, independent artifact-byte comparison, process execution, application request, retained unknown-to-supported content revision, separate unknown delivery, and scoped containment approval.

- `parallel-followup`: all seven domains, independent mailbox/cloud and host/file branches, retained negative and unknown findings, and a return to the same identity question with a different principal and later interval. The handoff cites both identity contexts.

- `cloud-review` uses the public control plane question Q4, vendor question Q9001 and organization question Q9002. The two checks open independently. The export identifies its collection gap and the policy assessment stays unknown until someone supplies the resource classification.

## Reproduce the source of a question

Version 1.4.0 records the graph version and SHA256 digest, criteria digest and applicable profile definitions in `metadata.sources` in both the composed definition and record. Compare the record to its pinned definition and resolve each path and digest against `dataset/current.json`. The definition digest covers these declarations. The Core validator alone does not authenticate sources or corroborate evidence.

Each question has `metadata.source`. Direct reuse preserves the prompt and three answer criteria. Related questions explain the change in scope and cite the original predicate. For instance, a search that found no sign in under Q1 does not establish exclusion under Q589. A profile reference includes the qualified definition ID and version. Local questions use only the case definition and its own rules. Never transfer an answer by matching a question number.

The cloud case uses the exact layer files and their versions, and checks them against the combined pack. The other cases use embedded vendor and business definitions. Their layer digests cover the ordered JSON array of prompt and criteria pairs for that layer, serialized with JSON.stringify in UTF8. The policy digest covers the UTF8 conditions. The policy identity and version are independent of the example release. APP-09 now has an explicit fictional version 1. New example records have fresh snapshot and entry identifiers. The [previous example bytes](https://github.com/TENSOR-Standards-Consortium/TENSOR-Framework/tree/e25b2086a20c00d962c459fa432ad07aa326bdf7/examples/investigations/v1) remain available at their original commit.

Each bundle includes an exact-byte pinned composed definition. Question IDs retain their public/vendor/company namespace, and optional question metadata records domain and layer ownership/version. Composition keeps transitions within one artifact as required by the existing binding. It does not pretend a cross-layer selection is a route in the separate public graph. The cloud routes come from the pack. For the other cases `routes.mjs` explicitly authors the routes and question or timeline order creates none. One outcome can enable several targets. Decisions may select several, select one, or retain an assessment without opening another lead. Each target is assessed independently without inheriting an answer, causality or response permission.

The three layers are public example investigation questions, a fictional vendor's product-specific checks, and a fictional company's policy questions. They are authored examples rather than independent implementations or endorsements. Source evidence is fictional and unavailable; observations explicitly describe the assumed discriminators, provenance basis, and gaps. Validator success checks the record and binding, not the truth of those observations. All action records are planned. No queries, evidence retrieval, permission checks, or response actions execute.

Optional `record.metadata.walkthrough` supplies presentation order and exact assessment/decision entry references. It adds no Core requirement. Consumers can ignore it and still inspect the complete record. The website derives routes from actual definition transitions and recorded Decision selections, not adjacency between frames. The attachment case selects two leads under the original unknown content assessment, then retains a later yes revision with its own evidence. The historical unknown selections are preserved rather than relabeled as yes. All bundles explicitly use historical presentation; a current-view claim needs separately selected review decisions.

Run `node examples/investigations/v1/build.mjs` to regenerate, or add `--check` to verify deterministic bytes. `manifest.json` pins the emitted definitions, bundles, and catalog. `npm run check` includes this verification and positive/negative record tests.

Example version 1.3.0 uses descriptive subject properties in the prose and optional `QuestionInstance.metadata.subjectLabels` keyed by each exact bound URI. These labels are presentation hints, not identity or evidence. Stable entry, question, subject and route IDs are unchanged; the updated definition bytes have new digests. The Core schemas and published graph releases are unchanged.

The guided graph renders bound question occurrences, preserving the source and target instance of each selected transition. It shows unselected options as neutral previews rather than borrowing an answer from another subject. Reassessment of the same context retains history; a return with changed context opens a fresh instance. Timeline ordering does not establish event-time chronology or create a route.
