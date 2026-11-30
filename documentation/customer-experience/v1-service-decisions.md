# Customer service decisions for v1

These agreed product rules govern v1 acceptance. Implementation and behavior verification are future work.

| Decision | V1 status | Customer-facing rule |
| --- | --- | --- |
| DEC-01 | Agreed | Browsing is public. Buy tickets and every subsequent step require login, as do My account and its children My cart, My tickets, My trips (upcoming and history) and My information. Guest purchase is unavailable. The session cookie expires after seven days. Signing back in retrieves the buyer’s unexpired unpaid seat reservations from the database into My cart. |
| DEC-02 | Agreed | The public REST catalogue serves only trips currently marked active in the database. Deactivation removes a trip from discovery while preserving the buyer’s purchases and trip history. |
| DEC-03 | Agreed | The stored trip fare is the final price for one person on that trip. The party total is that fare multiplied by the passenger count. |
| DEC-04 | Agreed | Confirm passenger count before seat selection. Each successful selection immediately holds that individual seat for ten minutes and signals its unavailability to other users. Deselection or expiry releases that seat independently. My cart can contain multiple trips. Checkout covers one trip and requires the full count of valid seats. |
| DEC-05 | Agreed | After purchase, enter one passenger name per purchased seat. Purchasers can buy for other people without passenger accounts or links between users. |
| DEC-06 | Agreed | Buyers choose available seats, including nonadjacent seats, at the same final fare without seat fees. |
| DEC-07 | Agreed in part | Collect one official ID during registration as PNG, JPG or PDF, up to 5 MiB. Employees review it manually. Pending or rejected buyers can sign in and browse. Approval is required to reserve. Rejected applicants can correct their registration submission. Passengers supply no separate registration evidence. OCR and facial recognition are outside v1. Review timing remains open. |
| DEC-08 | Agreed | “Go to pay” in the cart completes a no-charge purchase of all valid seats for the selected trip together. V1 skips payment processing. Purchased seats immediately stop expiring, including while passenger names are outstanding. An incomplete or expired selection cannot produce a partial purchase or success message. |
| DEC-09 | Agreed | My tickets lists incomplete purchases under **Passenger details required**. Resume name entry or cancel an individual purchased seat before departure. At departure, name entry and issuance close and the unfinished purchase remains visible in history. Once all required names are supplied before departure, issue tickets immediately and show the overview for that purchase. Each issued ticket shows its ID, passenger name, origin, destination, travel dates and times, and a QR encoding the ticket ID. Pending entries have no usable ticket or QR. Issued tickets remain accessible in My tickets. |
| DEC-10 | Agreed | Information and notifications appear in the system only. The purchaser delivers each ticket to its passenger. Email, SMS and third-party messaging are outside v1. |
| DEC-11 | Deferred for v1 | Operational boarding information, baggage services and disruption handling. |
| DEC-12 | Deferred for v1 | Special travel arrangements and operational assistance. Accessible interaction with the website remains in scope. |
| DEC-13 | Agreed | Before the exact departure instant the purchaser can click Cancel on one purchased seat or issued ticket, including on departure day. That action releases just that seat immediately, invalidates any issued ticket and leaves the others intact. At departure the option closes. A QR identifies the ticket; its current status determines validity. |
| DEC-14 | Deferred for v1 | Refunds and financial disputes. |
| DEC-15 | Deferred for v1 | Customer support cases, escalation and lost-property services. Contextual help remains in scope. |
| DEC-16 | Deferred for v1 | Receipts and invoicing. |
| DEC-17 | Agreed in part | Retain identity files for 30 days after approval or rejection, then delete them. Retention for unreviewed files and audit records remains open. Additional privacy workflows are deferred except for account deletion under DEC-19. |
| DEC-18 | Agreed | Each trip has departure and arrival time zones assigned in the database. Display departure in the origin zone and arrival in the destination zone with their respective local dates. |
| DEC-19 | Agreed | Customers can edit their own name, home address, phone number and profile picture. At any time, a signed-in customer can choose to delete their account from their profile and confirm in a modal. |

## Account recovery limitation

Account recovery and password reset are unavailable in v1 while there is no way to verify account ownership.

## Acceptance walkthroughs

- Explore active trips anonymously. Open Buy tickets or My cart and sign in. A pending or rejected applicant cannot hold seats. Correct rejected evidence and obtain employee approval before trying again.
- Two buyers select the same seat concurrently. Exactly one receives the hold. If that buyer then selects a second seat two minutes later, the second deadline is two minutes later too. Releasing either seat makes just that seat available again.
- Reserve for two trips. Reopen My cart after login and recover only live holds. If one seat expires before checkout, complete the selection again. A successful Go to pay purchases only the selected trip.
- Leave immediately after Go to pay and return after the original ten minutes. Find the purchased seats in My tickets under Passenger details required. Resume without a second purchase. Complete the names and inspect the newly issued tickets, including local dates on an overnight journey across zones.
- Cancel one pending seat or issued ticket moments before departure. Only that seat becomes available. A previously shared QR still encodes the same ID but the cancelled ticket is invalid. At or after departure cancellation is unavailable.

## Technical design and open policies

The proposed [database model](../data-model/database.md), [backend operations](../data-model/backend-contracts.md) and [frontend flows](../data-model/frontend-consumption.md) follow these decisions. Review timing, unreviewed-file and audit retention, and the treatment of historical records on account deletion remain open.
