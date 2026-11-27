# Customer user stories

Status: **proposed requirements for validation, not delivered functionality**. Read the [purpose, journey map and conventions](README.md) first. Origins E/P and priorities P0/P1/P2 have the meanings defined there. All acceptance criteria are proposals, including those attached to an explicitly requested need.

The stories intentionally do not inherit a technical design or assume commercial policies. DEC references point to the [open decision register](#open-business-and-service-decisions). Related-story references identify adjacent customer needs, not implementation dependencies. Unless a story explicitly concerns a companion, access to private information means access by the customer entitled to see it, not by any visitor who knows a person's name.

## 1. Discover and orient

### CUS-001 — Explore the destination catalogue

As a customer, I want to explore the destinations the company offers so that I can discover where I could travel before choosing a particular journey.

**Need:** A search form alone is not enough when I do not yet know what to search for. **Origin:** E. **Priority:** P1. **Related:** CUS-006, CUS-011. **Decisions:** DEC-02.

**Acceptance criteria**

- I can discover destinations and understand which origins connect to them without guessing names or entering a travel date first.
- I can distinguish a destination in the catalogue from a departure currently available to purchase.
- If no departures are offered for a destination, that is explained without suggesting that a ticket has been found.

### CUS-002 — Understand how to begin

As a customer visiting for the first time, I want to recognize the main ways to explore and arrange a journey so that I can proceed without learning unfamiliar terminology.

**Need:** The starting point should feel understandable rather than requiring prior experience. **Origin:** E. **Priority:** P0. **Related:** CUS-069, CUS-070. **Decisions:** none.

**Acceptance criteria**

- I can identify how to explore destinations, search for a journey and get help from the initial experience.
- Labels describe travel tasks in plain language and remain consistent as I move between pages.
- I can tell which actions only show more information and which actions advance a reservation or purchase.

### CUS-003 — Understand who will provide the journey

As a customer, I want clear information about the company and the service I am considering so that I can assess whether I trust the offer.

**Need:** Unclear operator identity or contact information makes an unfamiliar seller difficult to evaluate. **Origin:** P. **Priority:** P1. **Related:** CUS-012, CUS-075. **Decisions:** DEC-02, DEC-15.

**Acceptance criteria**

- I can identify the company responsible for the offered journey and find its customer-contact information.
- If another operator provides any advertised part of a trip, that distinction is explained before I choose it.
- Unsupported claims, invented reviews or implied service guarantees are not used to fill missing information.

### CUS-004 — Explore before committing personal information

As a customer, I want to understand destinations and travel options before being asked for unnecessary personal details so that I can decide whether to continue.

**Need:** Early barriers prevent me from evaluating whether the service suits me. **Origin:** P. **Priority:** P1. **Related:** CUS-020, CUS-025, CUS-026. **Decisions:** DEC-01, DEC-07, DEC-17.

**Acceptance criteria**

- I can inspect general destination, journey and price information without being told I have already made a reservation.
- Whenever personal details become necessary, I can understand the reason and whether providing them commits me to anything.
- I can decline to proceed and return to exploration without a misleading success message or hidden purchase.

### CUS-005 — Return to an option I was considering

As a customer comparing possibilities over time, I want to return to recently considered journeys so that I do not have to reconstruct every search.

**Need:** Choosing a journey may take more than one visit. **Origin:** P. **Priority:** P2. **Related:** CUS-013, CUS-019, CUS-074. **Decisions:** DEC-01, DEC-17.

**Acceptance criteria**

- I can recognize the journey details associated with a saved or recently viewed option and understand whether that convenience is available to me.
- Returning to an option shows current price and availability rather than implying the earlier offer is still guaranteed.
- I can understand and control any retained personal browsing history; it must not reveal another person's private journey on a shared device.

## 2. Search and compare

### CUS-006 — Find travel between my chosen places

As a customer, I want to search from an origin to a destination so that I can find journeys that actually take me where I need to go.

**Need:** Similar place names and mistaken directions can lead to the wrong booking. **Origin:** E. **Priority:** P0. **Related:** CUS-001, CUS-007, CUS-046. **Decisions:** DEC-02, DEC-18.

**Acceptance criteria**

- I can recognize supported locations, distinguish similarly named places and confirm the direction I selected.
- Results clearly repeat the origin and destination; changing either location is possible without restarting unrelated choices.
- An unsupported connection or invalid selection is explained with a way to correct it, not silently replaced with a different destination.

### CUS-007 — Search for dates and travel arrangements that suit me

As a customer, I want to express my intended dates and passenger needs so that the options reflect the journey I am planning.

**Need:** A superficially cheap option may not suit the whole travelling party or required dates. **Origin:** P. **Priority:** P0. **Related:** CUS-006, CUS-014, CUS-015. **Decisions:** DEC-02, DEC-03, DEC-05, DEC-18.

**Acceptance criteria**

- I can identify the dates and passenger count represented by the results and correct them before choosing a trip.
- If return journeys or distinct passenger categories are offered, I can understand how to request them and what choices are required; unavailable arrangements are not implied to exist.
- Impossible or incomplete date/passenger selections receive a specific explanation without erasing valid entries.

### CUS-008 — Narrow and order the alternatives

As a customer, I want to filter and order journeys by factors that matter to me so that I can focus on suitable options instead of inspecting every result.

**Need:** A large catalogue is difficult to evaluate without understandable controls. **Origin:** E. **Priority:** P1. **Related:** CUS-009, CUS-010, CUS-011. **Decisions:** DEC-02, DEC-18.

**Acceptance criteria**

- I can identify the active filters and ordering, including available price, departure-time and duration choices.
- I can remove an individual restriction or clear them, and understand when filters rather than the route itself caused an empty result.
- Unavailable information is labeled as unknown rather than treated as a cheap, short or otherwise favorable value when ordering results.

### CUS-009 — Compare the real price

As a customer, I want to compare prices on the same understandable basis so that I can judge what I would actually pay.

**Need:** A per-person fare, a group total and an incomplete headline price are not interchangeable. **Origin:** E. **Priority:** P0. **Related:** CUS-013, CUS-032, CUS-036. **Decisions:** DEC-03, DEC-05, DEC-08.

**Acceptance criteria**

- Each displayed amount identifies its currency, whether it is per person or for the party, and the journey or journeys it covers.
- I can understand what is included, what mandatory charges remain to be determined, and which optional costs are excluded.
- A changed price is highlighted before commitment; a missing price is not displayed as zero or described as a confirmed offer.

### CUS-010 — Understand the timetable and duration

As a customer, I want to understand departure, arrival and journey duration so that I can assess whether an option fits my plans.

**Need:** Overnight travel, time-zone differences and stops can make a timetable easy to misread. **Origin:** E. **Priority:** P0. **Related:** CUS-011, CUS-013, CUS-046. **Decisions:** DEC-02, DEC-18.

**Acceptance criteria**

- Departure and arrival each show an understandable date and time, including a different arrival day where relevant.
- Relevant local time zones and the meaning of total duration are clear; I do not have to infer them from my device clock.
- Any known stops, connections or uncertainty affecting the timetable are explained before selection rather than hidden inside the apparent duration.

### CUS-011 — Find alternatives when my first choice is unavailable

As a customer with some flexibility, I want understandable alternatives when a search produces no suitable journey so that I can adjust my plans deliberately.

**Need:** An empty result should help me decide what to change. **Origin:** P. **Priority:** P1. **Related:** CUS-006, CUS-008, CUS-016. **Decisions:** DEC-02, DEC-18.

**Acceptance criteria**

- I can distinguish no matching departures, unavailable places, a restrictive filter and a temporary inability to retrieve information.
- Any suggested date, origin, destination or service change clearly states how it differs from my original request.
- I choose whether to apply an alternative; the system does not silently change my travel plan or fabricate availability.

### CUS-012 — Evaluate service details and suitability

As a customer, I want to inspect the relevant features and conditions of a journey so that I can choose one suitable for my comfort and practical needs.

**Need:** Price alone does not tell me whether the service is appropriate. **Origin:** P. **Priority:** P1. **Related:** CUS-003, CUS-048, CUS-049, CUS-050. **Decisions:** DEC-02, DEC-11, DEC-12.

**Acceptance criteria**

- I can find the advertised services and relevant restrictions associated with the specific option, not only general company marketing.
- Confirmed features, requests subject to confirmation and information not supplied are visibly distinguished.
- If a feature is essential to me, I can find how to clarify it before committing; no vehicle amenity or accessibility accommodation is assumed without confirmation.

### CUS-013 — Compare options without losing context

As a customer, I want to examine alternatives side by side or move between them without losing my search so that I can make a reasoned choice.

**Need:** Repeating searches makes differences harder to remember and increases selection mistakes. **Origin:** E. **Priority:** P1. **Related:** CUS-005, CUS-009, CUS-010, CUS-069. **Decisions:** DEC-02, DEC-03.

**Acceptance criteria**

- The same comparison facts are recognizable across options: journey, schedule, duration, price basis and material conditions.
- Opening details and returning preserves my search context; I can identify which option I was considering.
- Differences in availability or price since my earlier view are disclosed rather than hidden by a retained comparison.

## 3. Select and reserve

### CUS-014 — Reserve for the intended travelling party

As a customer arranging travel for myself or others, I want the reservation to represent the right passengers and journeys so that nobody is unintentionally left out or assigned the wrong trip.

**Need:** The person purchasing is not necessarily a passenger, and a party may have different needs. **Origin:** P. **Priority:** P0. **Related:** CUS-007, CUS-015, CUS-032, CUS-043. **Decisions:** DEC-04, DEC-05.

**Acceptance criteria**

- I can tell who will travel and who is the contact/purchaser; I am not automatically required to be a passenger.
- Required passenger information and any category-dependent requirements are explained without inventing eligibility rules.
- Before proceeding, I can see whether the requested party can travel together and explicitly decide what to do if only part can be accommodated.

### CUS-015 — Understand and choose my place

As a customer, I want to understand the seating options offered for a journey so that I can choose an appropriate place or know how it will be assigned.

**Need:** I should not confuse a preferred seat with a guaranteed assignment. **Origin:** E. **Priority:** P0. **Related:** CUS-014, CUS-016, CUS-049. **Decisions:** DEC-05, DEC-06, DEC-12.

**Acceptance criteria**

- If seat selection is offered, I can distinguish available, unavailable and currently selected places, with any relevant additional cost or restrictions.
- The association between each passenger and a selected place is clear, including whether adjacent places are actually available.
- If seating is assigned later or a requested accommodation is not guaranteed, I learn that before relying on it; a visual layout must not imply an unconfirmed physical arrangement.

### CUS-016 — Know whether my selection is reserved

As a customer, I want a clear outcome when I request a reservation so that I know whether the selected places are genuinely held for me.

**Need:** Another person may choose the same option while I am deciding. **Origin:** E. **Priority:** P0. **Related:** CUS-015, CUS-017, CUS-038. **Decisions:** DEC-04, DEC-06.

**Acceptance criteria**

- The experience distinguishes an uncommitted selection, a request in progress and an accepted reservation.
- A successful reservation clearly identifies the held journeys and places and the applicable protection against allocation to someone else during its validity.
- If an option becomes unavailable, I receive a clear result and alternatives; I am not told that an unavailable or unapproved partial reservation succeeded.

### CUS-017 — Understand reservation expiry

As a customer, I want to know how long a reservation remains valid and what must happen before it expires so that I can decide whether I have time to continue.

**Need:** A hidden deadline can turn careful form completion into a lost booking. **Origin:** P. **Priority:** P0. **Related:** CUS-016, CUS-019, CUS-029, CUS-038. **Decisions:** DEC-04, DEC-07, DEC-08.

**Acceptance criteria**

- The reservation's deadline and the action needed to secure the journey are explained without implying that a countdown is a purchase confirmation.
- I am warned of approaching or reached expiry and understand how identification or payment processing affects the reservation under the agreed policy.
- Returning after an interruption shows the current validity; an expired reservation offers a deliberate path to check availability again without silently promising an extension.

### CUS-018 — Reconsider or release a reservation

As a customer, I want to understand how to abandon or adjust a reservation before buying so that I can change my mind without accidentally purchasing or losing unrelated choices.

**Need:** Back navigation and release are different actions with potentially different consequences. **Origin:** P. **Priority:** P1. **Related:** CUS-017, CUS-032, CUS-057. **Decisions:** DEC-04, DEC-05.

**Acceptance criteria**

- Before an action releases places or replaces a reservation, its effect on the whole party is clear.
- I can distinguish returning to edit information from explicitly giving up held places.
- After release or an unsuccessful adjustment, I can see the actual remaining reservation state; previously released places are not presented as guaranteed.

### CUS-019 — Resume an interrupted reservation journey

As a customer, I want to recover an unfinished process after closing a page or losing connectivity so that I can continue safely without creating unintended duplicate reservations.

**Need:** Interruption should not leave me guessing what was accepted. **Origin:** P. **Priority:** P0. **Related:** CUS-017, CUS-025, CUS-038, CUS-074. **Decisions:** DEC-01, DEC-04, DEC-17.

**Acceptance criteria**

- I can recover the latest known state of an identifiable reservation and distinguish it from an unsaved selection.
- Any retained information is shown with current price, availability and validity rather than being treated as proof that nothing changed.
- When recovery is impossible, I am told what is known and how to check before starting again; private details are not exposed to another user of the device.

## 4. Access and personal data

### CUS-020 — Understand whether an account is necessary

As a customer, I want to know whether I need an account or can continue as a guest so that I can choose an available path without unexpected barriers late in the journey.

**Need:** Account requirements should be clear before I invest time in a purchase. **Origin:** P. **Priority:** P1. **Related:** CUS-004, CUS-021, CUS-044. **Decisions:** DEC-01, DEC-09.

**Acceptance criteria**

- The available ways to continue and their implications for recovery and support are explained before they block progress.
- If guest purchasing is offered, I understand how to retrieve the booking afterward; if it is not, I receive an honest explanation rather than a misleading guest action.
- Choosing an available access route preserves my valid travel selections or explains any expiry that occurred.

### CUS-021 — Create an account with understandable requirements

As a customer choosing to register, I want clear account-creation instructions so that I can complete them without guessing why my information is rejected.

**Need:** Registration should not turn into an unexplained obstacle to travel. **Origin:** P. **Priority:** P0. **Related:** CUS-020, CUS-022, CUS-024. **Decisions:** DEC-01, DEC-17.

**Acceptance criteria**

- Required and optional information, access requirements and any verification step are explained before submission.
- Invalid input receives useful field-level guidance, while valid non-sensitive entries are retained for correction.
- I can recognize successful registration and continue the travel task; an existing-account situation offers a safe access/recovery path without exposing another person's information.

### CUS-022 — Sign in and understand access problems

As a returning customer, I want to access my account and understand failed attempts so that I can reach my journey information safely.

**Need:** An access error should not leave me uncertain about my reservation or purchase. **Origin:** P. **Priority:** P0. **Related:** CUS-019, CUS-023, CUS-044. **Decisions:** DEC-01, DEC-15.

**Acceptance criteria**

- I can identify the information needed to sign in and recognize the account I am using after access succeeds.
- Failed access gives a safe explanation and recovery option without confirming another person's private account details.
- If sign-in is required during a journey, I can return to the task and see its current state rather than assume a lost reservation or payment.

### CUS-023 — Recover lost access

As a customer who cannot use the usual sign-in method, I want a safe recovery path so that I can regain access to bookings and tickets.

**Need:** Losing access should not make an already purchased journey disappear. **Origin:** P. **Priority:** P0. **Related:** CUS-022, CUS-044, CUS-075. **Decisions:** DEC-01, DEC-09, DEC-15.

**Acceptance criteria**

- I understand how to start recovery, what evidence or contact access is needed, and what to expect next.
- Expired, invalid or undelivered recovery instructions provide a clear next step instead of a dead end.
- If I cannot use the original contact channel, I can find an alternative support route without being promised access before ownership is checked.

### CUS-024 — Keep personal and contact information accurate

As a customer, I want to review and correct my personal and contact details so that travel communications and relevant records reach the right person.

**Need:** A simple typo can cause missed notices or problems with a passenger record. **Origin:** P. **Priority:** P1. **Related:** CUS-014, CUS-041, CUS-058. **Decisions:** DEC-05, DEC-10, DEC-13, DEC-17.

**Acceptance criteria**

- I can distinguish account contact details from passenger details associated with a particular booking.
- Before saving a change, I understand whether it affects future communications, existing tickets or only my profile.
- Restrictions or verification requirements are explained; changing a profile must not falsely imply that a previously issued passenger ticket was corrected.

### CUS-025 — Use a shared device without leaving private information exposed

As a customer using a shared or borrowed device, I want clear control over my access and retained information so that another person cannot casually see my travel or personal details.

**Need:** Travel planning often happens on devices that are not exclusively mine. **Origin:** P. **Priority:** P0. **Related:** CUS-019, CUS-030, CUS-076. **Decisions:** DEC-01, DEC-17.

**Acceptance criteria**

- I can identify and end my signed-in session, and understand choices that retain access or personal information.
- After signing out or changing accounts, private bookings, document views and passenger details are no longer available through ordinary navigation to the next user.
- If access expires during a task, I learn how to resume securely and check the task's outcome without being encouraged to submit a duplicate purchase.

## 5. Identification

### CUS-026 — Understand an identification requirement before it blocks me

As a customer, I want to know why identification is requested and when it is required so that I can decide how to proceed and prepare the right information.

**Need:** An unexpected request for sensitive documents undermines trust and may interrupt travel plans. **Origin:** E. **Priority:** P0. **Related:** CUS-004, CUS-017, CUS-030. **Decisions:** DEC-05, DEC-07, DEC-17.

**Acceptance criteria**

- I can understand whose identity must be verified, the purpose, the stage at which it is required and the consequence of not completing it.
- Requirements distinguish purchaser, passenger and any relevant dependent/representative situations rather than assuming they are the same person.
- I can find help before submitting sensitive information; the explanation does not promise approval or document treatment that has not been agreed.

### CUS-027 — Know what evidence is acceptable

As a customer required to identify myself, I want clear document and quality requirements so that I can prepare acceptable evidence without repeated guesswork.

**Need:** I should not discover avoidable format or legibility problems only after a long review.

**Origin:** P. **Priority:** P0. **Related:** CUS-026, CUS-028, CUS-031. **Decisions:** DEC-07, DEC-12.

**Acceptance criteria**

- I can find the accepted document types and any relevant validity, page, visibility, format or size requirements before choosing files.
- Guidance explains what must remain readable and what, if anything, I may obscure, without requesting more information than the agreed purpose needs.
- If I cannot supply the stated evidence or use the upload process, I can find how to ask about an alternative; no unapproved alternative is promised.

### CUS-028 — Submit documents and know what was received

As a customer, I want to submit the intended identity evidence and receive an understandable acknowledgement so that I know whether the review can proceed.

**Need:** A progress indicator alone does not tell me whether my complete submission was accepted. **Origin:** E. **Priority:** P0. **Related:** CUS-027, CUS-029, CUS-074. **Decisions:** DEC-07, DEC-17.

**Acceptance criteria**

- I can review the selected files and replace or remove an unintended file before submission.
- Unsupported, unreadable or oversized submissions receive specific guidance; interrupted or incomplete receipt is not presented as ready for review.
- I can distinguish transfer in progress, submission received and identity approved, and can check the result after an uncertain connection without needlessly creating repeated submissions.

### CUS-029 — Follow verification progress

As a customer awaiting identity review, I want to understand its current status and the next expected action so that I can plan my booking without guessing.

**Need:** Waiting is particularly difficult when a journey or reservation has a deadline. **Origin:** P. **Priority:** P0. **Related:** CUS-017, CUS-028, CUS-031. **Decisions:** DEC-04, DEC-07, DEC-10, DEC-15.

**Acceptance criteria**

- I can distinguish received, awaiting review, requiring action, approved and unsuccessful outcomes in plain language.
- Any published review estimate is identified as an estimate; when no timeframe is known, that uncertainty is stated honestly.
- I understand whether I may continue the booking, how I will learn the result, and where to ask for help if the wait threatens my travel plans.

### CUS-030 — Understand privacy and document control

As a customer providing sensitive evidence, I want to know how it is used, who may access it and what happens to it later so that I can make an informed decision about submitting it.

**Need:** Identification should not require blind trust about sensitive information. **Origin:** P. **Priority:** P0. **Related:** CUS-025, CUS-026, CUS-076. **Decisions:** DEC-07, DEC-17.

**Acceptance criteria**

- Before submission I can find a clear explanation of purpose, access, retention and available privacy/contact options.
- My evidence is not exposed to unrelated travellers or included in ordinary ticket-sharing or travel notifications.
- I can understand the difference between removal of a document and retention of a review result, and any limits or effects of requesting removal under the eventual policy.

### CUS-031 — Correct a rejected verification or challenge an apparent mistake

As a customer whose identification was unsuccessful, I want an actionable explanation and a way to correct or question the outcome so that I am not trapped by an unexplained rejection.

**Need:** A failure may be a fixable document issue rather than a reason I cannot travel. **Origin:** P. **Priority:** P0. **Related:** CUS-027, CUS-029, CUS-075. **Decisions:** DEC-07, DEC-15.

**Acceptance criteria**

- I receive the explanation that can appropriately be disclosed and know whether new evidence, a correction or assistance is needed.
- I can distinguish a replacement submission from the previous decision and avoid resending unchanged evidence by mistake.
- If no self-service correction is possible, I can find the applicable assistance or review path without a promise that resubmission guarantees approval.

## 6. Purchase and payment

### CUS-032 — Review the complete purchase before committing

As a customer, I want a clear final review of the journey, passengers, places, price and conditions so that I can catch mistakes before agreeing to purchase.

**Need:** Choices made across several steps must come together coherently at the point of commitment. **Origin:** E. **Priority:** P0. **Related:** CUS-009, CUS-014, CUS-033, CUS-034. **Decisions:** DEC-03, DEC-04, DEC-05, DEC-08, DEC-13.

**Acceptance criteria**

- I can review all included journeys, dates, passenger assignments and the total amount with its currency and material conditions.
- I can return to correct a mistake and understand if doing so changes the reservation, price or availability.
- The final action clearly states its consequence; merely viewing the summary is not treated as agreement to a charge.

### CUS-033 — Make informed choices about terms and optional additions

As a customer, I want to understand material terms and choose optional additions deliberately so that the purchase reflects what I actually agreed to.

**Need:** Hidden conditions or involuntary extras undermine price comparison and informed choice. **Origin:** P. **Priority:** P0. **Related:** CUS-009, CUS-032, CUS-057, CUS-076. **Decisions:** DEC-03, DEC-11, DEC-13, DEC-17.

**Acceptance criteria**

- Important eligibility, change, cancellation and travel conditions can be reviewed before committing.
- Any optional extra is described with its cost and effect, and the total visibly reflects my explicit choice.
- Agreement to necessary transaction conditions is distinguishable from optional marketing consent; a declined extra does not masquerade as an invalid purchase.

### CUS-034 — Choose an available way to pay

As a customer, I want to see the supported payment choices and their relevant conditions so that I can choose one I can actually use.

**Need:** A payment option is not useful if its costs, restrictions or timing are hidden until the last step. **Origin:** E. **Priority:** P0. **Related:** CUS-032, CUS-035, CUS-038. **Decisions:** DEC-03, DEC-08.

**Acceptance criteria**

- Only offered payment methods are presented as usable, with any relevant charges, currency or completion requirements explained.
- I can understand if a method completes immediately or requires an additional action or wait, including consequences for my reservation.
- If no available method suits me, I can find the next available option or assistance without an invented method or hidden commitment.

### CUS-035 — Complete payment with confidence

As a customer, I want understandable payment steps and reassurance about what I am authorizing so that I can complete the intended payment safely.

**Need:** Unexpected transitions or requests for sensitive information can look like a mistake or a different purchase. **Origin:** E. **Priority:** P0. **Related:** CUS-034, CUS-037, CUS-038. **Decisions:** DEC-08, DEC-17.

**Acceptance criteria**

- The amount, currency and purchase being authorized remain identifiable through any additional payment-verification step.
- If I leave the travel experience to complete payment elsewhere, I understand why and how to return to check the outcome.
- Instructions do not ask me to send passwords or full sensitive payment details through ordinary support messages; abandoning a step leads to a clear status check rather than an assumption of success.

### CUS-036 — Decide what to do when the price changes

As a customer, I want any change to the amount or availability disclosed before I authorize it so that I can accept the new offer or reconsider.

**Need:** A previously viewed price is not consent to a different charge. **Origin:** P. **Priority:** P0. **Related:** CUS-009, CUS-017, CUS-032. **Decisions:** DEC-03, DEC-04, DEC-08.

**Acceptance criteria**

- A material change identifies the previous and current offer and the affected journeys or passengers.
- I explicitly choose whether to proceed; a higher or otherwise changed charge is not silently accepted on my behalf.
- If I decline or cannot proceed, I can understand what happens to the reservation and any already-started payment before choosing another option.

### CUS-037 — Recover from a rejected payment

As a customer whose payment was rejected, I want a clear explanation and safe next steps so that I can try an appropriate alternative without assuming I already have a ticket.

**Need:** A failed attempt should not cause either an unnecessary duplicate charge or a mistaken belief that travel is confirmed. **Origin:** P. **Priority:** P0. **Related:** CUS-034, CUS-038, CUS-039. **Decisions:** DEC-04, DEC-08, DEC-15.

**Acceptance criteria**

- I can distinguish a definite rejection from an unknown or pending outcome and understand the reason that can be disclosed.
- Any retry or change of method reflects the actual reservation validity and does not hide a changed amount.
- If an authorization or apparent charge remains despite rejection, I am directed to check it and get help rather than being told unconditionally that no money moved.

### CUS-038 — Resolve an uncertain payment result

As a customer who sees a timeout or loses connection during payment, I want to discover the real outcome so that I do not pay twice or miss a valid purchase.

**Need:** An interrupted screen is not proof of either payment success or failure. **Origin:** P. **Priority:** P0. **Related:** CUS-017, CUS-019, CUS-039, CUS-040. **Decisions:** DEC-04, DEC-08, DEC-09, DEC-15.

**Acceptance criteria**

- Pending, confirmed, rejected and unknown payment outcomes are distinguished, with a way to check the relevant purchase again.
- I am not encouraged to pay again while the previous outcome is unresolved without an explanation of the risk and applicable next step.
- If payment confirmation and reservation expiry occur around the same time, I receive an explicit resolution path for the money and journey; a paid-but-not-ticketed situation is not disguised as a completed trip purchase.

### CUS-039 — Avoid or resolve duplicate purchases and charges

As a customer, I want repeated clicks or retries to represent my original intent, and a way to report a genuine duplicate, so that a simple interaction mistake does not buy the same trip twice.

**Need:** Uncertain responses can lead me to repeat an action without intending a second purchase. **Origin:** P. **Priority:** P0. **Related:** CUS-016, CUS-038, CUS-062, CUS-065. **Decisions:** DEC-08, DEC-14, DEC-15.

**Acceptance criteria**

- Repeating an unresolved submission does not produce multiple purchases presented as though I requested each one deliberately.
- I can distinguish separate intended purchases from repeated attempts and find references for the outcomes shown.
- If I observe a duplicate charge or booking, I can report the specific items and track a resolution without an automatic promise of a refund before investigation.

## 7. Receive and manage tickets

### CUS-040 — Understand whether my purchase has produced tickets

As a customer, I want to distinguish reservation, payment and ticket issuance so that I know whether I actually have what I need to travel.

**Need:** A payment acknowledgement or reservation reference may not be a travel ticket. **Origin:** E. **Priority:** P0. **Related:** CUS-016, CUS-038, CUS-041, CUS-045. **Decisions:** DEC-08, DEC-09.

**Acceptance criteria**

- The outcome clearly identifies the status of my reservation, payment and tickets rather than using one ambiguous “success” message.
- Issued tickets are identifiable by journey and passenger; any still-pending issuance is clearly distinguished.
- If payment is acknowledged but tickets are not ready, I know how to check progress and obtain help without being asked to buy the same trip again.

### CUS-041 — Check the details on each issued ticket

As a customer, I want to inspect each ticket's travel and passenger details so that I can detect errors before they affect boarding.

**Need:** A group confirmation alone may hide a missing or incorrect individual ticket. **Origin:** E. **Priority:** P0. **Related:** CUS-014, CUS-024, CUS-045, CUS-058. **Decisions:** DEC-05, DEC-09, DEC-13.

**Acceptance criteria**

- I can match every expected passenger and journey to a ticket or a clearly stated pending/problem status.
- The ticket clearly identifies the relevant journey dates, departure/arrival places, passenger and seating arrangement where assigned.
- I can find how to report incorrect details and understand that editing an account profile alone does not correct a ticket.

### CUS-042 — Access a usable ticket when I need it

As a customer, I want a way to keep and present my ticket in an accepted format so that travelling does not depend on finding a particular email at the last moment.

**Need:** Connectivity, battery or delivery issues can occur at departure. **Origin:** E. **Priority:** P0. **Related:** CUS-040, CUS-044, CUS-053. **Decisions:** DEC-09, DEC-11, DEC-15.

**Acceptance criteria**

- I can access issued tickets from an identifiable purchase and understand the formats accepted for travel.
- Where download or printing is offered, the result contains the necessary ticket information and is distinguishable from a payment receipt or draft.
- I can find what to do if I cannot display the usual format; offline or printed acceptance is not promised unless the operator supports it.

### CUS-043 — Give each companion the information needed to travel

As a customer buying for others, I want to share the appropriate tickets and instructions with those passengers so that they can travel without needing my entire account.

**Need:** The purchaser may not accompany the group. **Origin:** P. **Priority:** P1. **Related:** CUS-014, CUS-030, CUS-042, CUS-051. **Decisions:** DEC-05, DEC-09, DEC-10, DEC-17.

**Acceptance criteria**

- I can identify which passenger and journey a shareable ticket or set of instructions belongs to before sharing it.
- Sharing does not expose unrelated passengers' documents, my payment details or account access.
- I understand whether sharing a copy merely helps the named passenger travel or whether any transfer is permitted; a shared ticket is not described as automatically changing its owner.

### CUS-044 — Recover tickets when the original message is missing

As a customer, I want to recover an existing purchase if I lose its confirmation message or access route so that I do not have to buy the journey again.

**Need:** Message delivery and personal access circumstances can fail independently of the purchase. **Origin:** P. **Priority:** P0. **Related:** CUS-020, CUS-023, CUS-042, CUS-075. **Decisions:** DEC-01, DEC-09, DEC-15.

**Acceptance criteria**

- I can find a recovery route appropriate to how I purchased, with clear evidence-of-ownership requirements.
- Failure to receive a message does not alone cause the purchase to be described as absent or unsuccessful.
- If self-service recovery fails, I can contact support with the references I have without publicly exposing personal or payment information.

### CUS-045 — Resolve missing or inconsistent ticket issuance

As a customer whose expected tickets are incomplete or inconsistent, I want the affected items identified and a resolution path so that I can determine whether the travelling party is ready.

**Need:** Partial issuance can leave a group with different, confusing outcomes. **Origin:** P. **Priority:** P0. **Related:** CUS-038, CUS-040, CUS-041, CUS-065. **Decisions:** DEC-05, DEC-08, DEC-09, DEC-15.

**Acceptance criteria**

- I can identify which passengers/journeys have valid tickets and which still need attention.
- Reopening a purchase does not present duplicate copies as additional travel entitlements or conceal unresolved items.
- A paid or confirmed purchase with missing tickets provides a traceable assistance route; any resolution affecting the party or money is explained before I accept it.

## 8. Prepare for travel

### CUS-046 — Find the exact departure and arrival locations

As a customer, I want clear location and timing instructions for my specific journey so that I can reach the right boarding point and plan my arrival.

**Need:** A state or city name alone may not identify the terminal or pickup point. **Origin:** P. **Priority:** P0. **Related:** CUS-006, CUS-010, CUS-052. **Decisions:** DEC-02, DEC-11, DEC-18.

**Acceptance criteria**

- I can identify the confirmed departure and arrival points, with sufficient location detail and any boarding instructions supplied by the operator.
- Recommended arrival time, any binding boarding cutoff and departure time are distinguishable and use clear local dates/times.
- If a platform or exact point is assigned later or changes, that uncertainty and how to obtain the latest information are clear.

### CUS-047 — Know what I and my companions must bring

As a customer, I want to know the documents and other prerequisites for travelling so that I do not arrive unprepared despite having purchased tickets.

**Need:** Online identification and boarding requirements may serve different purposes. **Origin:** P. **Priority:** P0. **Related:** CUS-026, CUS-041, CUS-050, CUS-053. **Decisions:** DEC-05, DEC-07, DEC-11, DEC-12.

**Acceptance criteria**

- I can find the operator's applicable boarding-document requirements for the passengers and journey involved.
- The guidance distinguishes prior online verification from any evidence that must still be presented when travelling.
- Special situations such as dependents or a purchaser who will not travel point to the applicable confirmed rule or assistance channel, not an invented universal requirement.

### CUS-048 — Understand baggage conditions before departure

As a customer, I want clear baggage information and a way to clarify exceptional items so that I can pack appropriately and anticipate any cost or restriction.

**Need:** Discovering an unexpected baggage restriction at boarding can derail a journey. **Origin:** P. **Priority:** P1. **Related:** CUS-012, CUS-032, CUS-050. **Decisions:** DEC-03, DEC-11, DEC-12.

**Acceptance criteria**

- I can find the applicable baggage allowance, restrictions and any known additional-cost conditions for the service I selected.
- If an item falls outside published information, I can find how to ask before travel rather than assume it is accepted.
- Unknown allowance or price information is explicitly incomplete, not displayed as unlimited or free.

### CUS-049 — Arrange accessibility assistance with a clear outcome

As a customer with accessibility needs, I want to explain the assistance or accommodation I require and know whether it is confirmed so that I can judge whether I can travel safely and comfortably.

**Need:** A general accessibility statement is not confirmation of a particular journey's suitability. **Origin:** P. **Priority:** P0. **Related:** CUS-012, CUS-015, CUS-052, CUS-073. **Decisions:** DEC-06, DEC-11, DEC-12, DEC-15.

**Acceptance criteria**

- I can understand which relevant facilities or assistance are confirmed for my journey and which require an individual request.
- A submitted request is distinguishable from accepted arrangements, with a way to clarify equipment, companion and boarding needs without unnecessary disclosure.
- If the service cannot meet a need, I receive that information and available next steps before relying on an unsupported promise.

### CUS-050 — Clarify exceptional travelling circumstances

As a customer travelling with dependents, an animal or another special circumstance, I want the relevant eligibility and preparation requirements so that I can determine whether the journey is suitable.

**Need:** General instructions may not cover the people or items I am responsible for. **Origin:** P. **Priority:** P1. **Related:** CUS-014, CUS-047, CUS-048, CUS-049. **Decisions:** DEC-05, DEC-11, DEC-12.

**Acceptance criteria**

- I can identify whether there is a published rule relevant to my circumstance and what information is still needed.
- Any restrictions, permission, documentation or cost requirements that apply are explained before I commit to an unsuitable option.
- Where policy is unspecified, I am directed to clarification; acceptance of animals, unaccompanied minors or particular items is not presumed.

### CUS-051 — Receive and control useful travel communications

As a customer, I want relevant journey updates through the available contact channels, with understandable communication choices, so that I can prepare without being overwhelmed or missing important changes.

**Need:** Necessary travel notices and optional promotions serve different purposes. **Origin:** P. **Priority:** P1. **Related:** CUS-024, CUS-043, CUS-054, CUS-076. **Decisions:** DEC-05, DEC-10, DEC-17.

**Acceptance criteria**

- I understand which travel notices are necessary, which preferences I can change and which channels are actually supported.
- I can verify the contact destination and understand who receives updates when purchasing for another passenger.
- A failed notification does not erase the information from my journey details; opting out of optional promotions is separate from choices about essential travel messages.

## 9. Board and travel

### CUS-052 — Orient myself at departure

As a passenger, I want to identify the correct service and boarding location on the day of travel so that I do not miss or board the wrong vehicle.

**Need:** A busy terminal or changed platform can make otherwise correct tickets difficult to use. **Origin:** P. **Priority:** P0. **Related:** CUS-046, CUS-049, CUS-054. **Decisions:** DEC-11, DEC-12, DEC-18.

**Acceptance criteria**

- I can match the journey information to the operator's current departure instructions or service identification where provided.
- If a location or boarding instruction has changed, the current instruction is distinguished from the earlier one.
- If live boarding information is unavailable, I am told where to verify it rather than shown a fabricated platform, vehicle or status.

### CUS-053 — Present my ticket and resolve boarding problems

As a passenger, I want to know how to present my entitlement and obtain help if it cannot be accepted so that a display or record problem can be addressed appropriately.

**Need:** Having a ticket is useful only if I understand how it is accepted at boarding. **Origin:** P. **Priority:** P0. **Related:** CUS-042, CUS-044, CUS-047, CUS-055. **Decisions:** DEC-09, DEC-11, DEC-15.

**Acceptance criteria**

- I can identify the accepted ticket presentation and required matching information before reaching the boarding point.
- If the ticket cannot be displayed, located or accepted, I can find the appropriate on-site or remote assistance route.
- A pending boarding issue is not falsely described as resolved, and no promise to waive the operator's requirements is made by an unrelated error message.

### CUS-054 — Understand delays and operator-initiated changes

As a customer affected by a delay, cancellation or service change, I want clear current information and my available next steps so that I can reorganize my journey.

**Need:** A changed service can affect connections, pickup arrangements and the whole travelling party. **Origin:** P. **Priority:** P0. **Related:** CUS-051, CUS-052, CUS-061, CUS-062. **Decisions:** DEC-10, DEC-11, DEC-13, DEC-14, DEC-18.

**Acceptance criteria**

- I can identify what changed, which journey/passengers are affected and whether an updated time is confirmed or only estimated.
- Available alternatives or assistance are explained without silently substituting a different journey for the one purchased.
- When the cause or next update is unknown, that is stated honestly; any compensation or refund eligibility is tied to the applicable agreed policy.

### CUS-055 — Get time-sensitive help during a travel problem

As a passenger facing a missed departure, denied boarding or another urgent travel problem, I want to find the appropriate help quickly so that I can understand my options at that moment.

**Need:** Generic help pages are insufficient when the journey is happening now. **Origin:** P. **Priority:** P0. **Related:** CUS-053, CUS-054, CUS-065, CUS-075. **Decisions:** DEC-11, DEC-13, DEC-15.

**Acceptance criteria**

- The available help route, its operating availability and the information needed to identify my journey are clear.
- I can distinguish immediate travel assistance from a non-urgent request that may be answered later.
- If an issue is a safety emergency, ordinary booking support is not represented as an emergency service; appropriate operator-provided emergency guidance must be validated before publication.

### CUS-056 — Understand progress and arrival information

As a passenger or customer coordinating an arrival, I want the journey information that is actually available so that I can plan the next part of the trip without relying on an invented live status.

**Need:** A scheduled arrival and a current prediction are different kinds of information. **Origin:** P. **Priority:** P1. **Related:** CUS-010, CUS-046, CUS-054. **Decisions:** DEC-02, DEC-10, DEC-18.

**Acceptance criteria**

- Scheduled arrival, any updated estimate and confirmed arrival are distinguished where that information is provided.
- The destination or drop-off details remain accessible during the journey, including known changes.
- If no live progress information is offered, I can see that limitation and find how to clarify the journey status; a live map or tracking promise is not implied.

## 10. Change, cancel and refund

### CUS-057 — Learn my options before requesting a change

As a customer whose plans have changed, I want to understand the applicable modification and cancellation conditions so that I can decide what action is worthwhile.

**Need:** Eligibility and cost may depend on the particular ticket and timing. **Origin:** E. **Priority:** P0. **Related:** CUS-033, CUS-059, CUS-060, CUS-062. **Decisions:** DEC-13, DEC-14.

**Acceptance criteria**

- I can find the conditions applicable to my specific purchase, including any published deadlines, restrictions and costs.
- I can distinguish changes I may request myself, those requiring assistance and those not offered.
- If the rule cannot be determined automatically, I receive a clarification path rather than an invented eligibility decision or guaranteed refund.

### CUS-058 — Correct a passenger or ticket detail

As a customer who discovers an incorrect passenger detail, I want to understand whether and how it can be corrected so that I can resolve the issue before travel.

**Need:** A correction may have different consequences from transferring a ticket to another person. **Origin:** P. **Priority:** P0. **Related:** CUS-024, CUS-041, CUS-057. **Decisions:** DEC-05, DEC-09, DEC-13, DEC-15.

**Acceptance criteria**

- I can identify the affected ticket and distinguish a permitted correction request from a change of traveller.
- Any required evidence, cost, approval or timing condition is explained before I submit the request.
- I can see whether the change is pending or accepted and whether a replacement ticket is needed; editing a contact profile is not presented as completing the correction.

### CUS-059 — Change a journey with an informed decision

As a customer eligible to change travel plans, I want to compare the replacement and its consequences before confirming so that I do not give up a valid journey unintentionally.

**Need:** A change may affect fare, dates, places, companions and existing ticket validity. **Origin:** E. **Priority:** P0. **Related:** CUS-032, CUS-057, CUS-061. **Decisions:** DEC-03, DEC-05, DEC-06, DEC-13, DEC-14.

**Acceptance criteria**

- I can review the original and proposed journeys, affected passengers, any fare difference and change charge before agreeing.
- If the replacement becomes unavailable or the request fails, I receive the actual status of the original journey rather than an ambiguous success.
- An accepted change explains which ticket to use and which previous entitlement is no longer valid; no unstated seat or group guarantee is carried over.

### CUS-060 — Cancel deliberately and understand the result

As a customer who no longer wants to travel, I want to understand and confirm a permitted cancellation so that I know which travel rights I am giving up and what happens next.

**Need:** Cancelling a journey and receiving money back are separate outcomes. **Origin:** E. **Priority:** P0. **Related:** CUS-057, CUS-061, CUS-062. **Decisions:** DEC-05, DEC-13, DEC-14.

**Acceptance criteria**

- Before confirmation I can identify the affected tickets/passengers, cancellation consequences, applicable costs and any stated refund eligibility.
- The action clearly distinguishes a cancellation request awaiting a decision from a completed cancellation.
- Afterward I can see ticket validity and the separate refund status where relevant; an error does not falsely assure me that the tickets remain valid or that money has been returned.

### CUS-061 — Handle a change affecting only part of a booking

As a customer responsible for several passengers or journeys, I want to understand the effect of changing only part of the booking so that unaffected travellers and trips are not accidentally disrupted.

**Need:** One person's changed plans need not be mistaken for a request to change everyone else's journey. **Origin:** P. **Priority:** P1. **Related:** CUS-014, CUS-054, CUS-059, CUS-060. **Decisions:** DEC-05, DEC-13, DEC-14.

**Acceptance criteria**

- I can identify exactly which passengers or journey portions I want to change and learn whether partial action is supported.
- Any effect on linked fares, companion arrangements or the rest of the booking is disclosed before confirmation.
- The resulting summary distinguishes changed, cancelled, pending and unaffected items; unsupported partial action leads to clarification rather than a hidden whole-booking change.

### CUS-062 — Track a refund and resolve a discrepancy

As a customer with a refund request or entitlement, I want to understand its amount, status and expected handling so that I can follow up without confusing approval with receipt of funds.

**Need:** The money may not arrive at the same time that a cancellation or refund is approved. **Origin:** E. **Priority:** P0. **Related:** CUS-039, CUS-054, CUS-060, CUS-065. **Decisions:** DEC-08, DEC-14, DEC-15.

**Acceptance criteria**

- I can distinguish requested, under review, approved, sent, completed or unsuccessful outcomes using the statuses applicable to the actual process.
- I can understand the stated amount, deductions, destination and any published timing estimate without exposing complete payment credentials.
- If the amount differs from what I expected or the stated timeframe passes, I can raise a traceable question with the purchase and refund context; no invented deadline or automatic entitlement is promised.

## 11. Aftercare

### CUS-063 — Find my past and upcoming purchases

As a customer, I want to find my journey and purchase records so that I can review details and start an appropriate follow-up without reconstructing the transaction.

**Need:** A completed trip may still require receipts, assistance or a correction inquiry. **Origin:** P. **Priority:** P1. **Related:** CUS-044, CUS-064, CUS-065. **Decisions:** DEC-01, DEC-09, DEC-17.

**Acceptance criteria**

- I can distinguish upcoming, completed and cancelled journeys and identify the associated purchase references.
- The record preserves an understandable account of relevant changes rather than presenting the original details as the current ones.
- Access remains limited to authorized records, and any retention or guest-retrieval limitation is explained rather than making an unavailable record appear never to have existed.

### CUS-064 — Obtain a purchase receipt or request an invoice

As a customer needing proof of expenditure, I want the available receipt or invoice process explained so that I can obtain the correct document for my purpose.

**Need:** A travel ticket, payment acknowledgement and fiscal invoice may not be interchangeable. **Origin:** E. **Priority:** P1. **Related:** CUS-040, CUS-063, CUS-075. **Decisions:** DEC-08, DEC-16, DEC-17.

**Acceptance criteria**

- I can distinguish the documents available and the purchases/amounts they cover.
- If invoicing is offered or required under the agreed business process, I can find the needed information, request route and any applicable deadline before submitting details.
- I can track or obtain the document and find how to correct a problem; this story does not invent tax fields, legal eligibility or invoice timing.

### CUS-065 — Raise and follow a service issue

As a customer with an unresolved purchase or travel problem, I want a traceable assistance request so that I know it has been received and can follow its progress.

**Need:** Repeating the same explanation without a reference makes resolution uncertain and frustrating. **Origin:** E. **Priority:** P0. **Related:** CUS-045, CUS-055, CUS-062, CUS-075. **Decisions:** DEC-15, DEC-17.

**Acceptance criteria**

- I can explain the problem, associate the relevant journey/purchase and provide only the supporting information requested for that issue.
- I receive an identifiable acknowledgement and can understand the latest response, current status and whether action is needed from me.
- If a request appears unresolved or is closed without addressing my concern, I can find the applicable follow-up or escalation route without an invented response-time guarantee.

### CUS-066 — Report a lost item

As a passenger who may have left an item behind, I want to contact the appropriate lost-property process so that I can provide useful journey details and learn whether recovery is possible.

**Need:** I may not know which terminal, vehicle or team should receive the report. **Origin:** P. **Priority:** P1. **Related:** CUS-063, CUS-065, CUS-075. **Decisions:** DEC-11, DEC-15, DEC-17.

**Acceptance criteria**

- I can find whether a lost-property service is available and the appropriate contact route for my journey.
- I understand what description or ownership information is needed and avoid exposing unnecessary sensitive details publicly.
- I can distinguish a received report from an item found or ready for collection; recovery, storage time and delivery arrangements are not promised without confirmation.

### CUS-067 — Provide feedback without confusing it with a help request

As a customer, I want to share feedback about my experience and understand whether it will receive a response so that I choose the right route for a suggestion or an unresolved complaint.

**Need:** A satisfaction rating must not silently replace a request needing action. **Origin:** P. **Priority:** P2. **Related:** CUS-065, CUS-068, CUS-076. **Decisions:** DEC-15, DEC-17.

**Acceptance criteria**

- I can distinguish optional feedback from a support or formal complaint process.
- I understand whether feedback is private, may be published or is used only for improvement before submitting it.
- Giving a low rating does not hide the route to assistance, and declining feedback does not prevent access to tickets, receipts or an existing request.

### CUS-068 — Plan another journey from a previous experience

As a returning customer, I want to use a past journey as a starting point so that I can arrange similar travel without mistaking old details for a current offer.

**Need:** Repeating a common route should be easier while still allowing a fresh informed decision. **Origin:** P. **Priority:** P2. **Related:** CUS-005, CUS-006, CUS-063. **Decisions:** DEC-01, DEC-02, DEC-03, DEC-17.

**Acceptance criteria**

- I can recognize which previous details are being used to start a new search and change them before proceeding.
- Dates, price, availability, conditions and passenger choices are rechecked rather than copied as an already valid purchase.
- A repeat-journey convenience does not imply subscription, recurring payment or an automatic booking.

## 12. Needs across the journey

### CUS-069 — Navigate predictably and keep my place

As a customer, I want consistent navigation and a clear sense of progress so that I can move through the journey as confidently as in a familiar service.

**Need:** Losing context or not knowing what happens next increases mistakes. **Origin:** E. **Priority:** P0. **Related:** CUS-002, CUS-013, CUS-032. **Decisions:** none.

**Acceptance criteria**

- I can identify where I am, the next expected action and how to return to an earlier step or the main travel task.
- Labels and navigation behave consistently, and ordinary back navigation preserves valid non-sensitive choices where possible.
- Actions that lose work, release places, commit money or change travel rights disclose that consequence before I take them; a navigation control does not conceal a different action.

### CUS-070 — Understand language, labels and status

As a customer, I want clear, consistent explanations in the language of the experience so that I do not need technical knowledge to understand my journey.

**Need:** Jargon and contradictory labels can make the same transaction appear to have several meanings. **Origin:** E. **Priority:** P0. **Related:** CUS-010, CUS-040, CUS-071, CUS-074. **Decisions:** DEC-18.

**Acceptance criteria**

- Customer-facing Spanish uses consistent terms for selection, reservation, purchase, payment, ticket and refund.
- Dates, currencies, quantities and required fields are unambiguous; additional language support is not implied unless offered.
- Status and error messages explain the consequence and next useful action rather than exposing internal system terminology.

### CUS-071 — Open contextual explanations when I need them

As a customer, I want to open a nearby explanation of an unfamiliar field, term or option so that I can understand it without abandoning my task.

**Need:** Help should be available at the point of uncertainty, including for people who do not use a mouse. **Origin:** E. **Priority:** P1. **Related:** CUS-002, CUS-070, CUS-073, CUS-075. **Decisions:** none.

**Acceptance criteria**

- I can open contextual help by click, touch or keyboard; it is not available only through pointer hover or an unlabeled symbol.
- The explanation uses plain language, relates to the specific item and can be closed easily without losing entries or navigation position.
- Essential price, commitment, eligibility and deadline information remains visible outside the tooltip. Longer explanations offer an appropriate detail/help route rather than hiding necessary reading in an awkward popup.

### CUS-072 — Use the journey comfortably on different screens

As a customer using a phone, tablet or larger screen, I want readable information and usable controls so that I can complete the same travel tasks without avoidable obstacles.

**Need:** Small screens, zoom and touch interaction must not hide decisive information. **Origin:** P. **Priority:** P0. **Related:** CUS-009, CUS-032, CUS-071, CUS-073. **Decisions:** none.

**Acceptance criteria**

- Key journey details, amounts and actions remain readable and reachable when the screen is narrow or text is enlarged.
- Touch interactions do not depend on hover, and labels/help remain associated with the relevant control.
- Moving between views or rotating a device does not silently reset the current task, conceal an error or turn a provisional selection into a confirmed action.

### CUS-073 — Complete the journey with accessible interaction

As a customer using a keyboard or assistive technology, or with visual or motor access needs, I want to perceive and operate the journey so that I can make the same informed decisions as other travellers.

**Need:** Access to essential travel tasks must not depend on a single interaction method or perception ability. **Origin:** P. **Priority:** P0. **Related:** CUS-015, CUS-028, CUS-049, CUS-071, CUS-072. **Decisions:** DEC-04, DEC-12.

**Acceptance criteria**

- I can navigate controls in a meaningful order, identify my current focus and use understandable labels, including seat choices, document selection and confirmation actions.
- Important information and errors are not conveyed only through color, position or animation, and changes in status are perceivable without requiring visual monitoring.
- Timed interactions explain their deadline and any available assistance or accommodation; accessibility needs do not imply an unapproved reservation extension, but must have a clear route for help.

### CUS-074 — Understand loading, errors and recovery

As a customer, I want to understand whether information is loading, unavailable or awaiting an outcome so that I can recover without losing work or repeating a consequential action.

**Need:** An empty screen or generic error invites unsafe guesses. **Origin:** P. **Priority:** P0. **Related:** CUS-011, CUS-019, CUS-028, CUS-038. **Decisions:** DEC-04, DEC-08, DEC-15.

**Acceptance criteria**

- I can distinguish work in progress, a genuinely empty result, an input problem and a temporary service failure.
- Recoverable errors identify a useful next step and preserve valid information where appropriate; sensitive details are not exposed in the message.
- After an interrupted reservation, payment or change, checking the actual outcome takes precedence over encouraging an uninformed duplicate submission.

### CUS-075 — Reach appropriate help from any stage

As a customer who cannot resolve a question alone, I want a discoverable path to relevant help so that I can continue without searching unrelated pages or repeating unnecessary details.

**Need:** Contextual explanations cannot answer every personal or time-sensitive question. **Origin:** E. **Priority:** P0. **Related:** CUS-023, CUS-031, CUS-055, CUS-065, CUS-071. **Decisions:** DEC-15, DEC-17.

**Acceptance criteria**

- I can find relevant guidance or an available support channel from the stage where the question arises.
- Channel availability, any published response expectation and the difference between immediate assistance and a queued request are clear.
- I understand what travel context will accompany a request and can avoid sending unrelated sensitive information; a nonfunctional contact action is not presented as help.

### CUS-076 — Control privacy and optional communications

As a customer, I want understandable privacy choices and control over optional communications so that using the travel service does not require accepting unrelated uses of my information.

**Need:** Booking, identity evidence, companion information and marketing have different purposes. **Origin:** P. **Priority:** P0. **Related:** CUS-025, CUS-030, CUS-033, CUS-043, CUS-051. **Decisions:** DEC-10, DEC-17.

**Acceptance criteria**

- I can understand why information is requested, whether it is necessary, and where to ask about access, correction or deletion under the eventual policy.
- Optional communication choices are distinguishable from essential journey notices and can be reviewed without obscuring existing bookings or support requests.
- Before closing an account or requesting data removal, I can understand any effect on outstanding travel and records that must remain; no unsupported promise of immediate or complete deletion is made.

## Open business and service decisions

These questions require product/business agreement and, where appropriate, operational validation. They are not implementation instructions or assertions about current policy. A provisional priority does not answer them. Resolve the relevant decision before interpreting a conditional story as a delivery commitment.

| ID | Decision needed | Customer consequence |
| --- | --- | --- |
| DEC-01 | Which tasks require an account? Is guest purchasing available? How are guests, returning users and lost-access cases recognized safely? | Access should not become an unexpected obstacle or prevent purchase recovery. |
| DEC-02 | What constitutes the customer-visible catalogue? Which locations, directions, services, operators, journey types and service details are offered and verifiable? | Exploration must not imply connections, amenities or departures that are not offered. |
| DEC-03 | How are fares, currencies, mandatory charges, extras and any discounts presented? When, if ever, is a quoted price protected? | Customers need comparable prices and explicit agreement to changed amounts. |
| DEC-04 | What creates a reservation, how long is it valid, what is protected, and what happens during edits, expiry, identification or uncertain payment? Are party allocations indivisible or can a customer explicitly accept a partial alternative? | The customer needs a truthful account of what is held and what remains at risk. No duration is imported from another specification. |
| DEC-05 | What passenger information and categories are necessary? What are the rules for purchasing for others, dependents, group travel, contact responsibility and linked journeys? | Passenger entitlement and the purchaser's responsibilities must be clear. |
| DEC-06 | Is seating chosen or assigned? Which layouts/features and adjacency can be confirmed? What restrictions, fees or changes apply? | A preferred place must not be misrepresented as a guaranteed assignment. |
| DEC-07 | Who must identify themselves, why and when? What evidence, alternatives, review/retry process, communication and document-retention rules apply? | Customers must know how to comply and what to expect without invented document rules or approval deadlines. |
| DEC-08 | Which payment methods and currencies are offered? How are authorization, settlement, pending/unknown results, retries and duplicates resolved? How do these affect reservation and issuance? | No customer should be told to pay again merely because the outcome is uncertain. |
| DEC-09 | When are tickets issued, in which accepted formats, and how are they recovered or shared? What happens after partial or delayed issuance? | A receipt, payment acknowledgement and usable ticket must remain distinguishable. |
| DEC-10 | Which communication channels exist, which notices are essential and who receives updates in a group purchase? What can customers control? | Critical information should remain discoverable without assuming a message was delivered. |
| DEC-11 | What are the actual terminal, boarding, identification, baggage and on-journey rules? What disruption information is available? | Preparation and boarding guidance must be specific and operationally accurate. |
| DEC-12 | What accessibility assistance and exceptional-travel arrangements can be supported, how are they requested and confirmed, and what alternatives exist? | An assistance request must not be mistaken for guaranteed accommodation. |
| DEC-13 | What corrections, transfers, modifications and cancellations are allowed, for whom, by when and at what cost? How do operator changes and partial bookings differ? | Customers need to know consequences before giving up or changing travel rights. |
| DEC-14 | When is a refund eligible, how is it calculated/returned, what statuses and timing estimates can be published, and how are disputes handled? | Cancelling or receiving an approval does not alone mean funds have been received. |
| DEC-15 | Which help channels, operating hours, response expectations, escalations and lost-property processes exist? What is the validated guidance for urgent travel issues? | Help must be reachable and honest about its ability to act; no unsupported service-level promise. |
| DEC-16 | Which receipts/invoices are available or required in the business process? What request, correction and delivery rules apply? | Customers need the correct expenditure document without invented fiscal requirements. |
| DEC-17 | What data is necessary, retained, shared or removable for each purpose, and what controls/contact paths are available? What happens to active journeys on account closure? | Privacy choices must be understandable, purpose-specific and compatible with unresolved travel obligations. |
| DEC-18 | What date/time conventions and current timetable/status information can be supplied? How are uncertain, estimated or changed times communicated? | A device time, published schedule and operational estimate must not be confused. |

## Coverage and validation notes

| Requested need | Stories that make it observable |
| --- | --- |
| Explore the whole offered catalogue and understand options | CUS-001, CUS-006–013 |
| Compare prices, schedules and relevant detail | CUS-009, CUS-010, CUS-012, CUS-013, CUS-032 |
| Familiar, intuitive navigation with contextual explanations | CUS-002, CUS-069–075 |
| Reserve and know whether selections are protected | CUS-014–019 |
| Identification from explanation through correction/privacy | CUS-026–031 |
| Purchase/payment with uncertainty and duplicate recovery | CUS-032–039 |
| Ticket issuance, access, sharing and recovery | CUS-040–045 |
| Preparation, boarding and in-journey needs | CUS-046–056 |
| Changes, cancellations and refunds | CUS-057–062 |
| Post-purchase and post-travel attention | CUS-063–068, CUS-075 |
| Individual/group travel and purchaser/passenger distinction | CUS-007, CUS-014, CUS-043, CUS-047, CUS-061 |
| Different digital experience, accessibility and privacy needs | CUS-002, CUS-025, CUS-049, CUS-070–076 |

The following are proposed end-to-end walkthroughs for later customer/design validation, **not tests executed during this documentation task**:

- A first-time visitor with no chosen destination explores, compares and understands the final amount before making a purchase decision.
- A purchaser who will not travel arranges tickets for companions and shares only their relevant travel information.
- A keyboard or assistive-technology user searches, opens contextual help, selects an offered place and understands a reservation deadline.
- A mobile customer loses connectivity during payment, recovers the outcome and obtains tickets without an unintended second charge.
- A customer receives an identification rejection, understands the correction path and sees how the waiting period affects any reservation.
- A customer with acknowledged payment but missing tickets obtains a traceable resolution instead of a misleading purchase-success screen.
- A passenger faces an operator change, identifies the affected journey and understands the actual change/cancellation/refund options.
- A group purchaser requests a partial change, reviews its impact and tracks any resulting refund separately from ticket validity.
- A customer cannot find an old confirmation, recovers the purchase and follows a post-travel issue through the appropriate assistance process.

No customer interviews, usability sessions, accessibility audit, payment exercise, document upload, software behavior test or legal-policy review was performed for this catalogue. Its completion means the Markdown needs, criteria, references and coverage have been reviewed, not that any proposed service has been implemented or commercially approved.
