# Employee experience

Employees review registration evidence and maintain the travel offer that customers browse. The [employee stories](user-stories.md) describe requirements for future delivery. **Confirmed** identifies an agreed responsibility or rule. **Proposed** identifies an additional employee need for validation. Acceptance criteria describe observable outcomes.

| Workflow | Employee authority | Customer consequence |
| --- | --- | --- |
| Pending registration → In revision (one reviewer per applicant) → decision | Inspect the evidence associated with the applicant and approve or reject the submission. Only the customer may modify or erase their own account. Account deletion is a permission boundary, not a claim of delivered functionality. | Pending and rejected applicants may sign in and browse. Approval allows the buyer to reserve. |
| Rejected submission → correction → fresh review | Explain the correction and review the evidence the customer resubmits. | Results appear within the system. Verification applies to the registering buyer, including when buying for passengers who have no accounts. |
| States → directional routes → scheduled trips → open sales | Configure the offer, final fare and numbered inventory before the first reservation. | Customers discover active trips and see local departure and arrival times. |
| First reservation → protected trip → close new sales | Preserve the itinerary, fare and inventory. Employees can close sales. Customer ticket cancellations belong to the purchaser. | Existing buyers retain their holds until the original deadlines and retain access to purchases and history. |

The first-reservation edit boundary and the treatment of live holds on closure were confirmed for this employee catalogue. See DEC-02 through DEC-10, DEC-13 and DEC-18 for the related [customer service decisions](../customer-experience/v1-service-decisions.md). The [customer stories](../customer-experience/user-stories.md) give the buyer’s perspective. Acceptable identity evidence, review deadlines and document retention remain open under DEC-07 and DEC-17.
