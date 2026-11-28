# Admin user stories

See the [permissions matrix](README.md). Staff management criteria apply to the staff roles in that matrix. EMP and DEC references identify applicable inherited rules.

## Managing staff

### ADM-001 — Find a staff member

**Confirmed.** As an admin, I want to locate a staff member before making a change so that I act on the intended person.

I can distinguish people with similar names and see their current staff role before opening a profile. A search with no matching active staff shows an empty result.

### ADM-002 — Create an employee or admin

**Confirmed.** As an admin, I want to choose the role when creating a staff profile so that the person receives the intended responsibilities.

Creating an employee gives that person registration-review and catalogue duties. Creating an admin also grants staff management. I can verify the saved role in the directory.

Related requirements — EMP-001, EMP-006.

### ADM-003 — Recognize a possible duplicate

**Confirmed.** As an admin, I want to see when a proposed profile may already exist so that I can resolve the ambiguity before granting access.

A possible match lets me inspect the existing staff record. Abandoning creation leaves its details and role intact.

### ADM-004 — Edit ordinary profile details

**Confirmed.** As an admin, I want to correct staff information, including my own, so that the directory stays accurate.

After saving I can reopen the intended profile and see the correction. Its role remains the same. Customer profiles are outside this operation.

Related requirements — EMP-003.

### ADM-005 — Change another staff member’s role

**Confirmed.** As an admin, I want to promote or demote a colleague so that their access matches their current duties.

On promotion the colleague can manage staff immediately. On demotion their existing session immediately loses staff-management access and can still perform employee duties.

Related requirements — EMP-001, EMP-006.

### ADM-006 — Protect the last active admin

**Confirmed.** As an admin, I want to keep administrative access available through concurrent changes so that the company can continue managing staff.

I cannot remove or change my own role, even with another admin active. If the last two admins concurrently remove or demote each other, at most one change succeeds. At least one active admin can still manage staff.

### ADM-007 — Remove staff access and preserve attribution

**Confirmed.** As an admin, I want to remove an employee or another admin from active service so that access ends and past work remains attributable.

The removed profile disappears from active staff. An existing session cannot perform another staff action. Previous review decisions and catalogue changes still identify the responsible former staff member.

Related requirements — EMP-003, EMP-006.

### ADM-008 — Return unfinished reviews to the queue

**Confirmed.** As an admin, I want to release a removed reviewer’s unfinished claims so that applicants can receive a decision.

A submission held In revision by the removed person returns to pending without approval or rejection. Another authorized reviewer must claim it normally. Completed reviews retain their decisions.

Related requirements — EMP-005, DEC-07.

### ADM-009 — Preview a privilege change

**Confirmed.** As an admin, I want to check the target and consequences before changing access so that I can catch a mistaken selection.

Before applying the action I can identify the person, current role and resulting permissions. For removal I can see its effect on unfinished reviews. Backing out preserves access and claims.

Related requirements — EMP-005.

### ADM-010 — Claim exclusive editing access to a staff profile

**Confirmed.** As an admin, I want opening a staff profile for editing to reserve it for me so that two admins cannot submit competing changes.

- Opening the editor immediately marks the profile **Editing**. If two admins open it for editing simultaneously, exactly one gains edit access.
- While the profile is marked **Editing**, other admins see its status and cannot open its editor or submit changes from an older view. They can still edit other available profiles.
- Saving successfully or explicitly cancelling the edit releases the profile. The next editor sees the latest saved details. Recovery of an abandoned edit remains an open policy decision.

## Inherited employee duties

### ADM-011 — Review a customer registration

**Confirmed.** As an admin, I want to claim a pending application and inspect its evidence so that I can make a manual decision.

Opening the review marks it In revision. If an employee already holds the applicant’s claim, I cannot open or override it, including through another submission for that applicant. On my own claim I can approve or reject with a reason visible in the system. The customer can correct rejected evidence. Approval enables reservation. Only the customer controls modification or erasure of their account.

Related requirements — EMP-001, EMP-002, EMP-003, EMP-004, EMP-005, DEC-07, DEC-10.

### ADM-012 — Prepare a trip for sale

**Confirmed.** As an admin, I want to configure the travel catalogue so that customers can discover the intended offer.

I can manage states and directional routes and configure a trip’s schedule, endpoint time zones, final fare per passenger, capacity and numbered seats. I can preview an inactive trip and check an overnight arrival in its destination zone before opening sales.

Related requirements — EMP-006, EMP-007, EMP-008, EMP-009, DEC-02, DEC-03, DEC-06, DEC-18.

### ADM-013 — Protect commitments when closing sales

**Confirmed.** As an admin, I want to close new sales while honoring customers’ existing travel commitments.

After the first reservation I cannot change the trip details, fare or inventory, even from a stale edit screen. Closing sales blocks discovery and new holds. Existing valid holds retain their ten-minute deadlines and checkout eligibility. Purchased seats awaiting names, issued tickets and history remain accessible. Individual cancellation belongs to the purchaser and does not reopen sales.

Related requirements — EMP-010, EMP-011, EMP-012, EMP-013, DEC-04, DEC-08, DEC-09, DEC-13.

## Proposed acceptance walkthroughs

| Exercise | Expected observation |
| --- | --- |
| Have two admins open the same staff profile for editing simultaneously. After the first editor saves, have the other retry. | Only one admin gains edit access. The other sees **Editing** and cannot submit changes until they acquire the released profile with its updated details. |
| Create an employee and an admin, then attempt staff management with each account. | Only the admin can manage staff. Both can claim pending reviews. |
| Promote the employee and demote them again while signed in. | Staff management becomes available immediately and is withdrawn immediately. Employee duties continue. |
| Try self-removal and self-demotion with two active admins. Then have each attempt to remove the other simultaneously. | Both self-directed changes are refused. Concurrent removals preserve at least one active admin. |
| Remove a reviewer with an open claim, a completed review and previous trip edits. | Their current session loses staff access. The open submission is pending and available to claim. The completed decision and edits retain attribution. |
| Have an employee claim a submission, then try to open another submission for that applicant as an admin. | The applicant remains exclusively in revision with the employee. |
| Open a fare edit as admin, let a buyer reserve the first seat, then submit the edit and close sales. | The protected fare survives. Closure blocks new holds and honors the existing hold through its original deadline. |
