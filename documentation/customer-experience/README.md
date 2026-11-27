# Customer experience: the complete travel journey

Status: **proposed customer requirements, not implemented functionality**. Prepared on 2026-11-27 from the project owner's request to describe the passenger's needs from initial exploration through post-purchase and post-travel assistance.

Read the [user stories](user-stories.md) for observable outcomes and the [open decisions](user-stories.md#open-business-and-service-decisions) for policies that still require agreement. Return to the [project overview](../../README.md) for repository context.

## Purpose and independence

The starting point is a person trying to travel, not a database table, an endpoint, a component or an existing implementation. This catalogue describes what customers need to understand, accomplish and recover from. It does not prescribe how the software stores data or delivers those outcomes.

The owner explicitly requested a full journey: discovery, comparison, reservation, identification, purchase, payment, ticket issuance, travel and subsequent assistance. Easy, familiar navigation and clickable explanations were also explicit requests. More detailed situations in this catalogue are proposals for validation; no customer interviews, analytics, usability studies or observed conversion results are claimed.

The catalogue is a broad discovery baseline, not a claim that every possible traveller need has been researched. Existing technical specifications do not constrain these stories. For example, payment and refunds are customer needs here regardless of whether an earlier delivery increment included charging. New commercial commitments are not inferred from the presence of a story.

## Customer contexts

Stories accommodate people who already know their destination and people still exploring; people travelling alone and people arranging travel for others; people with fixed dates and those comparing alternatives; confident online users and people who need guidance; and people using mobile devices, keyboards, assistive technology or unreliable connectivity. These are contexts to consider, not researched demographic personas.

The purchaser and the passenger may be different people. A travelling companion must receive the information needed to travel without automatically receiving access to the purchaser's account, other passengers' documents or payment information. When a story says “customer,” its text identifies a narrower perspective where that distinction matters.

## Journey map

Customers can revisit stages, leave and return, or seek help at any point. Identification belongs wherever an agreed policy requires it; this map does not impose a particular gate or sequence for it.

| Stage | Customer question | Desired outcome | Stories |
| --- | --- | --- | --- |
| 1. Discover | Where can I go, and how do I get started? | Understand the offer without already knowing the system | [CUS-001–005](user-stories.md#1-discover-and-orient) |
| 2. Search and compare | Which option suits my time, budget and needs? | Compare understandable, sufficiently detailed alternatives | [CUS-006–013](user-stories.md#2-search-and-compare) |
| 3. Select and reserve | What have I selected, and is it actually held for me? | Know the difference between interest, reservation and purchase | [CUS-014–019](user-stories.md#3-select-and-reserve) |
| 4. Access and personal data | How can I continue and control my details? | Access the journey without unnecessary barriers | [CUS-020–025](user-stories.md#4-access-and-personal-data) |
| 5. Identification | Why is this needed, and what happens to my documents? | Submit appropriate evidence and understand the outcome | [CUS-026–031](user-stories.md#5-identification) |
| 6. Purchase and payment | What am I agreeing to, and did the payment work? | Make an informed purchase without uncertain or duplicate charges | [CUS-032–039](user-stories.md#6-purchase-and-payment) |
| 7. Tickets | Where is the proof that I can travel? | Obtain, check, recover and share the appropriate tickets | [CUS-040–045](user-stories.md#7-receive-and-manage-tickets) |
| 8. Prepare | What must I know or bring before leaving? | Arrive prepared with clear journey and assistance information | [CUS-046–051](user-stories.md#8-prepare-for-travel) |
| 9. Board and travel | Where do I go, and what if something changes? | Board confidently and obtain timely help | [CUS-052–056](user-stories.md#9-board-and-travel) |
| 10. Change or cancel | Can I change my plans, and what will it cost? | Understand options before making an irreversible decision | [CUS-057–062](user-stories.md#10-change-cancel-and-refund) |
| 11. Aftercare | How do I resolve an outstanding issue? | Retrieve records, track requests and receive meaningful responses | [CUS-063–068](user-stories.md#11-aftercare) |
| 12. Across the journey | Can I understand, trust and use this experience? | Navigate, get help and recover accessibly | [CUS-069–076](user-stories.md#12-needs-across-the-journey) |

## Story conventions

- **Stable identifiers:** CUS-001 through CUS-076. Keep IDs when editing; add new IDs rather than renumbering accepted references.
- **Formulation:** “As a customer … I want … so that …”, with the traveller/purchaser context clarified where needed.
- **Need:** The difficulty or uncertainty behind the request; this is not a technical rationale.
- **Origin E:** The core need is explicitly present in the owner's request or approved journey scope. The detailed acceptance criteria remain proposed.
- **Origin P:** An additional customer need or situation inferred for validation. It is not a reported interview finding or an approved service promise.
- **Proposed priority:** P0 protects an essential journey outcome, informed decision or ability to recover; P1 supports important clarity and assistance; P2 adds convenience. These are prioritization hypotheses, not release commitments. An individual's accessibility need is not downgraded because it affects fewer customers.
- **Acceptance:** Observable conditions written in customer language. They describe future outcomes, not tests that have been executed.
- **Alternatives and recovery:** Include failure, ambiguity, interruption or absence of an option where meaningful. A missing commercial service must be explained honestly; it must not be represented by a nonfunctional action.
- **Related stories and decisions:** Each story identifies related needs and any unresolved business rule. References do not prescribe an implementation sequence.

An open decision is not permission to invent a policy. Where availability, eligibility, cost, required documents, timing or channels are unknown, stories require clear disclosure of the eventual agreed rule. Conditional criteria must not be silently treated as proof that the rule or service already exists. Unconditional needs such as understandable status, truthful prices and recoverability remain visible even while policy is unresolved.

## Boundaries and use

This work contains no schema, API, component design, wireframes, executable examples, installation instructions or implementation. It does not amend commercial terms or promise payment methods, discounts, refund rights, review deadlines, assistance services or support operating hours. There is no fixed reservation duration or document format imposed by an earlier technical proposal.

Business owners should resolve the decision register and validate priorities with customers. Later design work should trace solutions back to these needs; it should not rewrite customer needs merely to match an existing implementation. Delivery teams can derive tests from the criteria after the relevant rules are agreed, but no software acceptance is claimed here.

## Documentation review

The completion review covers all twelve stages, explicit-request coverage, stable IDs, decision references, navigation links, distinctions between reservation/payment/ticket states, and recovery paths. The only delivery artifacts are Markdown documents and a project-index link. Runtime, payment, document-upload, accessibility and usability tests are outside this documentation task and have not been performed.

Document checks performed on 2026-11-27 confirmed 76 uniquely identified stories, three acceptance criteria per story (228 total), complete story metadata, twelve journey stages and eighteen uniquely defined decision records. All story/decision references resolve. Relative-path and heading-anchor checks passed for the project README and documentation, including the new catalogue. These checks validate document structure and navigation; they do not validate business feasibility or software behavior.
