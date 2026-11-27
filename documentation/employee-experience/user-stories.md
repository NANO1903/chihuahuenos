# Employee user stories

Read the [workflow and permissions guide](README.md) for scope. Decision IDs refer to the [customer decision register](../customer-experience/v1-service-decisions.md).

## Review registrations

### EMP-001 — Find the next pending registration
**Confirmed · DEC-07.** As an employee, I want to find registrations awaiting manual approval so that I can act on outstanding submissions.

- I can identify the applicant and distinguish pending work from completed decisions.
- When the queue is empty I see that no reviews are waiting. If the queue fails to load, I can retry without interpreting the failure as an empty queue.

### EMP-002 — Inspect the right evidence
**Confirmed · DEC-05, DEC-07.** As an employee, I want the applicant and their current evidence identified together so that I review the intended submission.

- I can confirm which registration and submission the evidence belongs to before deciding.
- I inspect the evidence manually. A passenger travelling on the buyer’s ticket needs no separate review.
- If evidence cannot be retrieved, I can leave the review pending and try again. A retrieval failure alone gives no basis for rejecting an applicant.

### EMP-003 — Approve within the account boundary
**Confirmed · DEC-01, DEC-07.** As an employee, I want to approve a registration so that the buyer can reserve seats.

- The applicant sees the recorded approval in the system and can proceed to reservation.
- My authority applies to the review decision. I cannot edit the applicant’s profile, change their credentials or erase their account.

### EMP-004 — Explain rejection and review a correction
**Confirmed · DEC-07, DEC-10.** As an employee, I want to explain what needs correction so that the applicant can resubmit usable evidence.

- For an unreadable submission I can record a rejection and specify what needs to be readable. The applicant sees the reason in the system, can sign in and browse, and remains unable to reserve.
- When the applicant supplies a correction I can distinguish the new submission from the previously rejected evidence and review the new material.

### EMP-005 — Resume interrupted work
**Proposed · DEC-07.** As an employee, I want to recover my place after an interruption so that I can finish a review without repeating a decision.

- On returning I can locate the submission and see its current status.
- If my connection failed while recording a decision, I can check whether it was recorded before attempting another action.

### EMP-006 — Resolve a simultaneous review
**Proposed · DEC-07.** As an employee, I want to know when a colleague has completed a review so that the applicant receives one consistent outcome.

- If both of us open a pending submission and my colleague decides first, my attempt shows the recorded outcome and preserves it.
- I can return to pending work without sending the applicant a conflicting decision.

## Configure the travel offer

### EMP-007 — Maintain states and directional routes
**Confirmed · DEC-02.** As an employee, I want to find, add and configure state entries and connect distinct origins and destinations so that the catalogue can grow.

- I can select an existing state or add a missing one, then verify both ends and the direction before saving a route.
- A duplicate directed connection identifies the existing route. The reverse direction is a separate route. Changes to shared catalogue entries must preserve the itinerary of protected trips.

### EMP-008 — Set the schedule in local time
**Confirmed · DEC-02, DEC-18.** As an employee, I want to configure a trip’s route, departure and arrival so that travellers can read both times correctly.

- Each endpoint has its own local date, time and zone. I can see when arrival falls on the following local day.
- If arrival is earlier than or equal to departure after accounting for both zones, I can identify and correct the schedule before opening sales.

### EMP-009 — Configure fare and numbered seats
**Confirmed · DEC-03, DEC-04, DEC-06.** As an employee, I want to set the final fare per passenger and the available inventory so that buyers see the actual offer.

- Before the first reservation I can adjust fare, capacity and numbered seats. The offer has one distinct seat number per place and inventory matches capacity.
- The displayed amount is per trip per person. Choosing a seat adds no fee, and buyers can choose nonadjacent available seats.

### EMP-010 — Find and preview an inactive trip
**Proposed · DEC-02, DEC-03, DEC-18.** As an employee, I want to find inactive trips and inspect the customer-facing offer before opening sales so that I can catch mistakes privately.

- I can distinguish active and inactive trips, including trips on the same route with different departures.
- I can check the direction, both local dates and zones, fare basis and seats while the trip is hidden from public discovery. Opening sales makes the active trip discoverable.

### EMP-011 — Understand a blocked edit
**Proposed guidance for a confirmed rule · DEC-02, DEC-04.** As an employee, I want to understand which details became protected so that I can act without disturbing an existing travel commitment.

- The first successful seat reservation protects trip details, fare and inventory even if that reservation later expires or is released.
- A blocked edit explains the first-reservation boundary and leaves the recorded offer intact. I can still close new sales.

### EMP-012 — Close new sales
**Confirmed · DEC-02, DEC-04, DEC-08, DEC-09, DEC-13.** As an employee, I want to close a trip to new reservations while honoring existing commitments.

- Closure removes the trip from public discovery and prevents new holds. A buyer with the full required set of valid holds can still check out before their individual deadlines.
- Purchases awaiting names remain available for completion. Issued tickets and history remain accessible. Neither hold expiry nor purchaser cancellation reopens sales.

### EMP-013 — See the effect before closing sales
**Proposed · DEC-02, DEC-04, DEC-09.** As an employee, I want to review the consequences of closure so that I close the correct departure.

- Before acting I can identify the trip by route and departure and see what closure means for new buyers, live holds and existing purchases.
- After acting I can verify the resulting sales status. Closure does not cancel an individual customer’s purchase.

### EMP-014 — Recover from a conflicting catalogue edit
**Proposed · DEC-02, DEC-04.** As an employee, I want to see when a trip changes during editing so that my older view cannot silently overwrite a colleague’s work or a customer’s commitment.

- If another employee saves a conflicting change, I can inspect the current offer and reconsider my edits.
- If the first seat is reserved while I am editing the fare, saving the stale edit preserves the protected fare and explains why.

## Proposed acceptance walkthroughs

These walkthroughs are for future validation. No runtime tests were performed.

| Case | Exercise | Expected observation |
| --- | --- | --- |
| Corrected evidence (EMP-002, EMP-004) | Reject unreadable evidence, then open the customer’s corrected submission. | The customer sees the reason in the system. The reviewer can distinguish both submissions and decide the corrected one manually. |
| Two reviewers (EMP-006) | Open one application twice and record a decision from the first review. | The second reviewer sees the recorded outcome before a conflicting decision can take effect. |
| Overnight offer (EMP-008–010) | Configure an overnight trip across two time zones and inspect it before opening sales. | The preview shows each endpoint’s local date, time and zone, and the final fare per passenger. |
| Close with commitments (EMP-011–013) | Close a trip while one buyer holds their required seats, another has purchased seats awaiting names, and a third attempts a new selection. | The first retains the original checkout window, the second can complete names and receive tickets, and the third cannot reserve. Expiry or cancellation leaves sales closed. |
| Account boundary (EMP-003) | Review an applicant and inspect the permitted actions. | The employee can record the review decision. Profile modification and account erasure are reserved to the customer. |
