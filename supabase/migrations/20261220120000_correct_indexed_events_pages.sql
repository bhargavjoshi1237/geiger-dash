-- Correct indexed Events pages
--
-- Corrects the 15 Geiger Events feature/solution pages Google has indexed so they only claim what the product does (checked against geiger-events on 2026-12-20).
-- Each update is guarded by the page's current content hash and raises if the page was edited since, so nothing is overwritten blindly.

-- @up
do $body$
begin
  update public.dash_seo_pages set
    content = $c$<p>Some events don't work with general admission. A theater show, a gala dinner, a club with tables, a concert with a real floor plan — the seat <em>is</em> the product, and "first come, first served at the door" turns into confusion and arguments. Reserved seating in Geiger Events lets buyers choose exactly where they'll sit while they check out, so the map you sell is the map that shows up on the night.</p>

<h2>Pick-your-seat at purchase</h2>
<p>Turn on reserved seating for a ticket type and buyers select their seat from your map during checkout instead of getting a generic ticket. They see what's open, choose what they want, and pay for that specific spot. No spreadsheet of seat assignments, no manual reshuffling afterward.</p>

<h3>Seats held while they pay</h3>
<p>When someone starts choosing a seat, it's held for a short window so two people can't buy the same chair at the same time. If they don't finish, the hold releases and the seat returns to the pool. That's the detail that keeps a busy on-sale from double-booking.</p>

<h3>A map you control</h3>
<p>Seat maps live on the venue, so a venue you return to keeps its layout for every event. Each section sells at the price of the ticket you map it to, so a show can sell a reserved orchestra section next to a standing GA zone.</p>

<h2>Made for the rooms that need it</h2>
<p>Theaters and performing-arts venues, supper clubs and cabarets, award dinners and banquets, and any concert with an actual floor plan all run on assigned seats. Reserved seating gives those events the precision they need without pushing them toward an enterprise ticketing contract — it's part of the same <a href="/features/events/event-ticketing-payments">ticketing</a> system, at the same transparent fees. See how those fees work on the <a href="/pricing">pricing page</a>.</p>

<h2>Works with the rest of the flow</h2>
<p>A reserved seat is still a normal ticket: it carries a QR code, syncs to your <a href="/features/events/attendee-crm">attendee list</a>, and scans at the door through the <a href="/features/events/event-check-in-app">check-in app</a>. The buyer picks a seat, pays, gets a pass, and walks in — one continuous flow.</p>

<h2>What changes for you</h2>
<p>You stop managing seating by hand. The floor sells itself in the exact configuration you set, holds prevent collisions, and the door already knows who belongs in which seat. The event feels considered because the seat plan was never an afterthought.</p>
<!-- expanded:2026-09 -->
<h2>How to set it up</h2>
<ol>
  <li><strong>Build the seat map</strong> on the venue — sections, rows, seats per row, tables, GA zones and accessible seats — or import a seat list from CSV. See <a href="/features/events/event-floor-plans-seating">seat maps and floor plans</a>.</li>
  <li>In the event editor, set the venue under Location &amp; Time, then open Seating and pick one of the venue's seat maps.</li>
  <li>Under Section pricing, map each section to one of the event's tickets; a section left as Not sellable can't be bought. Choose whether buyers pick seats on the map first or choose a ticket first, and how many minutes seats stay held while they check out (10 by default).</li>
  <li>Publish. Buyers choose their seats during checkout, and Box office shows every seat as sold, held off sale or open.</li>
</ol>

<h2>Seat maps built for real rooms</h2>
<p>The seat map editor handles the details real venues have: row labels and a starting row, odd/even seat numbering counted outward from a centre aisle, aisles after given seats, curved and raked sections, tiers, sections that face a stage or a field, round tables with a set number of seats, and GA zones sold by capacity with no chairs. Each venue can keep several configurations — end-stage, in the round, banquet rounds — and every event picks the one it needs.</p>

<h2>Questions organisers ask</h2>
<h3>How long is a seat held?</h3>
<p>As long as you set. The seat hold is configured in minutes; if the buyer does not complete checkout in that window, the seat returns to the map.</p>
<h3>Can one event sell reserved and standing tickets?</h3>
<p>Yes. Mark some ticket types as pick-your-seat and keep others general admission, or add a GA zone to the map itself for a standing floor.</p>
<h3>Can I import our existing seating plan?</h3>
<p>Yes. The editor imports your real row and seat labels from a CSV file.</p>
<h3>Is reserved seating an add-on?</h3>
<p>No, it is part of ticketing, alongside <a href="/features/events/discount-codes-promo">early-bird pricing and promo codes</a>. Read <a href="/blog/fair-ticketing-reserved-seating-anti-scalping">selling tickets fairly</a> for seating recipes by event type.</p>
$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'feature' and slug = 'reserved-seating' and md5(content) = '7687f508735bed61d301f48f481a4313';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'reserved-seating'; end if;

  update public.dash_seo_pages set
    content = $c$<p>Discounts are how you reward the right people at the right time — early supporters, partner audiences, groups, members — but only if they're effortless to run. Bolted-on coupon tools mean tracking codes in a spreadsheet and reconciling by hand. In Geiger Events, discounts are part of <a href="/features/events/event-ticketing-payments">ticketing</a>, so a code just works at checkout and the numbers reconcile themselves.</p>

<h2>Promo codes and coupons</h2>
<p>Generate discount codes for a social push, a sponsor, an alumni list or a partner newsletter. The buyer enters the code and the discount comes off the Stripe charge at checkout, with no manual price edits.</p>

<h2>Early-bird pricing</h2>
<p>Reward the people who commit first with an early-bird discount that runs until a cut-off date, then switches off on its own. It's the simplest, most honest urgency there is: the price really does go up.</p>

<h2>Group rates</h2>
<p>Offer a lower per-ticket price when people buy together above a threshold — the natural fit for teams, crews, and friend groups. Set the minimum group size and the discount, and let buyers self-serve the group rate at checkout instead of emailing you for a deal.</p>

<h2>Private access codes</h2>
<p>Not every discount should be public. Gate a hidden ticket behind an access code so only the people you invite — members, VIPs, a pre-sale list — can even see or buy it. It's a discount and an exclusivity lever in one.</p>

<h2>All in one checkout</h2>
<p>Because these live inside the ticketing engine, they work together: an early-bird window can run alongside a promo code, a members list can get a private access code, and a group can buy at a group rate, all through the same checkout and on the same orders.</p>

<h2>What changes for you</h2>
<p>You run promotions without the overhead. Codes apply themselves at checkout, early-bird windows close on their own and private sales stay private. For how fees work on discounted tickets, see the <a href="/pricing">pricing page</a>.</p>
<!-- expanded:2026-09 -->
<h2>Four kinds of code</h2>
<ul>
  <li><strong>Coupon</strong> — a code buyers type at checkout, like SAVE10.</li>
  <li><strong>Early-bird rule</strong> — a limited-time discount before a cut-off date.</li>
  <li><strong>Group rule</strong> — rewards buyers who bring a crowd, either automatically once an order reaches a quantity, or through a group code you hand out.</li>
  <li><strong>Affiliate code</strong> — a tracked code that attributes sales to a partner, such as a radio station or a newsletter, with a commission recorded per sale.</li>
</ul>

<h2>How to set up a code</h2>
<ol>
  <li><strong>Create it once.</strong> Codes are reusable, created under Tickets → Discounts and attached to any event.</li>
  <li><strong>Set the base discount</strong> and whether it applies once per order or to every ticket bought, plus an optional maximum discount.</li>
  <li><strong>Set the conditions</strong> for when the code works at all: valid from and until dates, a usage limit (0 is unlimited), and minimum or maximum tickets. If a buyer fails a condition they are told the code does not apply — it never silently falls back to a smaller discount.</li>
  <li><strong>Add tiered rules</strong> (optional) so the discount changes by quantity or date. Rules are checked top to bottom and the first match wins, so drag the most specific rule to the top.</li>
  <li><strong>Tick it onto a ticket</strong> from the event's Tickets tab. That is what makes it redeemable for that ticket.</li>
</ol>

<h2>Project-wide settings</h2>
<ul>
  <li>Early-bird sales: a default discount and when early-bird closes (a number of days before the event).</li>
  <li><strong>Group purchasing</strong>: the minimum seats that count as a group, the group discount, and an optional approval step so you review each group order before it is confirmed.</li>
  <li><strong>Access-code tickets</strong>: hidden ticket types unlocked by a code on the event page, with your own prompt text ("Have an access code?") and optional case-sensitive codes.</li>
</ul>

<h2>Questions organisers ask</h2>
<h3>How do I know which code sold the most?</h3>
<p>Affiliate codes carry the partner's name and record a commission on each sale, so you can see which partner drove sales.</p>
<h3>What is the difference between an access code and a coupon?</h3>
<p>A coupon changes the price of a visible ticket. An access code reveals a ticket that is otherwise hidden — ideal for member pre-sales, VIP allocations and comps.</p>
$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'feature' and slug = 'discount-codes-promo' and md5(content) = '8e69b82a2a4a41463f05e99e882d9b7e';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'discount-codes-promo'; end if;

  update public.dash_seo_pages set
    hero_subheading = $c$Polls, Q&A, announcements, chat, messaging, discussion boards and a meeting scheduler that make attendees take part.$c$,
    content = $c$<p>An audience watches; a community takes part. The gap between the two is interaction — the chance to answer a question, ask one, meet someone, or say something back. Geiger Events gives you a set of community and engagement tools that turn passive attendees into active participants, before, during, and after the event.</p>

<h2>Get the room talking</h2>
<p>Engagement starts with two-way moments. Run polls in the event chat to take the temperature of the room in real time. Open a Q&amp;A so attendees can ask questions and surface the ones that matter most, instead of a few loud voices dominating a mic. Send announcements to reach everyone the instant something changes — a room switch, a schedule shift, a last call. These are the interactions that make people feel present rather than talked at.</p>


<h2>Let attendees connect with each other</h2>
<p>The most valuable thing at many events isn't on the agenda — it's the person in the next seat. Event chat gives attendees a shared space to talk during the event, discussion boards give conversations somewhere to live beyond a single moment, and direct messaging lets two people take it one-to-one. A meeting scheduler helps attendees turn "we should talk" into an actual slot, so the networking that everyone hopes for actually gets booked.</p>

<h3>Community that lasts past the last session</h3>
<p>Engagement tools don't have to switch off when the event ends. Boards and chat keep a community warm between events, which is exactly the kind of ongoing relationship that pairs naturally with <a href="/features/events/memberships">memberships</a> and with the followers on your organizer profile. The interaction you spark at one event becomes a reason people come back to the next, and a place they'll check before you've even announced it.</p>

<h3>Reach everyone at once, or one person at a time</h3>
<p>Different moments call for different volume. Announcements broadcast to the whole room when something changes and everyone needs to know now. Direct messaging and the meeting scheduler operate at the other end of the dial, letting two people find each other and lock in a time without the noise of a group thread. Between them sit polls, Q&A, chat, and boards — the middle ground where a room thinks out loud together. Having the full range in one place means you match the tool to the moment instead of forcing every interaction through a single channel.</p>

<h2>Part of one platform</h2>
<p>Because these tools live inside Geiger Events, they sit on the same attendee data as everything else — ticketing, check-in and your contact records — so the people polling, asking and messaging are the same people on your list. It's engagement that connects to the rest of the event rather than bolting on from the outside.</p>

<p>For how the surrounding pieces work together, start with your <a href="/features/events/attendee-crm">attendee records</a>, and see what's included on each plan on the <a href="/pricing">pricing page</a>.</p>

<h2>Why it matters</h2>
<p>Attendees remember how an event made them feel, and participation is a big part of that feeling. When people can weigh in, ask questions, and meet each other, they leave more satisfied, give better feedback, and are far more likely to return — and to tell someone else. Community tools are how you convert a one-time crowd into an audience that keeps showing up.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'feature' and slug = 'event-community-engagement' and md5(content) = '5a01bd3a378c5f59bb013b6eba9e1a3c';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'event-community-engagement'; end if;

  update public.dash_seo_pages set
    hero_subheading = $c$A contact book that grows with every event — guest lists, segments, tags, notes, import, dedupe, exports and data requests in one hub.$c$,
    content = $c$<p>Most event tools treat your attendees as a spreadsheet you export and forget. The people who came to your last event are the most likely people to come to your next one — and if they live in a dead CSV, that value evaporates. Geiger Events keeps them in a proper contact book that grows with every event, so your audience compounds instead of resetting each time.</p>

<h2>One contact book, every attendee</h2>
<p>The Contact Book is the hub. Everyone who registers, buys a ticket, or gets added lands here as a real contact with their history attached — not a one-off row on a single event's list. Open a contact to see who they are, what they've come to, and everything you know about them in one place.</p>

<h3>Guest list and who's going</h3>
<p>See your all-time roster as the guest list, or narrow to just the upcoming crowd with the who's-going view. One lens tells you the full relationship; the other tells you who to expect at the door next week. Both read from the same contacts, so they never disagree.</p>

<h2>Organize your audience</h2>
<h3>Segments and tags</h3>
<p>Group people the way you actually think about them. Build segments for VIPs, first-timers, repeat attendees, or anyone matching the criteria you set, and apply tags to mark contacts by interest, tier, or source. Export a segment whenever you need that audience somewhere else.</p>

<h3>Notes</h3>
<p>Keep the context that a database field can't hold. Leave notes on a contact — a dietary preference, a sponsor relationship, a "always brings three friends" — and your whole team sees it. The cross-contact note feed keeps that institutional memory from living in one person's head.</p>

<h2>Clean data you can trust</h2>
<h3>Import and dedupe</h3>
<p>Bring in the audience you already have with import, so past attendees and existing lists start in the contact book on day one. When the same person shows up twice, find and merge the duplicates so their history lands on a single record instead of splintering across three.</p>

<h3>Export whenever you need it</h3>
<p>Your data is yours. Export attendees and contacts however you need — a full audience, a single event's list, or a specific segment — for reporting, a partner, or your own records. No lock-in, no hoops.</p>

<h2>Respect consent and privacy</h2>
<p>Handle privacy properly with data requests: work through consent-aware requests for a contact's data so you can honor access and deletion asks without a fire drill. Treating attendee data responsibly isn't just good manners — it's what keeps you on the right side of your audience's trust and your obligations.</p>

<h2>The CRM that ties your events together</h2>
<p>Because the contact book sits under every event, the whole platform feeds it and reads from it. A registration creates a contact; a ticket purchase attaches an order to it; a check-in records that they actually showed. Over time each contact becomes a real history — every event they came to and every ticket they bought — and that history is what turns one-time attendees into a following.</p>

<p>When you plan your next event, you're not starting from zero. You segment the people who came before, reach them first, and watch your repeat rate climb. That's the whole point of a CRM built for events instead of a list you dump after the doors close: your audience is an asset, and this is where it lives and grows.</p>

<p>Start with the contacts you have, let every event add to them, and keep the relationship going between events instead of rebuilding it each time.</p>

<p>The payoff shows up in the numbers that matter. Repeat attendance is the cheapest growth you'll ever get — nobody is easier to sell than someone who already had a good time with you — and it only exists if you can find those people again. A contact book that remembers every event, every ticket, and every note is how you do that at scale, whether you run one event a quarter or several a week.</p>

<p>It's also how a small team stays coordinated. Because contacts, notes, and segments are shared, everyone works from the same view of your audience instead of a personal spreadsheet — so a handoff between organizers, or a new team member's first week, doesn't start from a blank page.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'feature' and slug = 'attendee-crm' and md5(content) = '0339e9b0b45ae4b08c73350debbffceb';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'attendee-crm'; end if;

  update public.dash_seo_pages set
    content = $c$<p>Finding a venue usually starts in a search engine and ends in a spreadsheet: twenty tabs of venue websites, a list of names someone typed up, and quotes scattered across email threads. Venue Sourcing in Geiger Events replaces that with a search, a map and a pipeline, so the shortlist, the quotes and the contacts live in one place next to the event they are for.</p>

<h2>Search real venues on a map</h2>
<p>Type a city or an area — "Berlin", "Austin", "SoHo NYC" — and Venue Sourcing searches real venues from OpenStreetMap and plots them on a map. Narrow the radius to within 2, 5, 10 or 25 km of the area you searched, so a venue list for a downtown conference does not fill up with places an hour out of town. Preview each result on the map before you decide whether it is worth a call.</p>

<h2>Shortlist into a pipeline</h2>
<p>When a venue looks promising, shortlist it. It becomes a lead in your sourcing pipeline with the details that matter when you compare rooms:</p>
<ul>
  <li><strong>Location and capacity</strong>, so you can rule out rooms that are too small before anyone quotes.</li>
  <li><strong>Quote</strong>, so the pipeline can show your average quote across the venues you are considering.</li>
  <li><strong>Contact and notes</strong> — who you spoke to, their email, and what they said about availability, catering, AV and terms.</li>
  <li><strong>Status</strong>, from shortlisted through to booked.</li>
</ul>
<p>Instead of asking "which venue quoted what?" in a team thread, everyone opens the same list.</p>

<h2>From booked venue to running event</h2>
<p>Once a room is chosen, keep it as a reusable record in <a href="/features/events/venue-management">venue management</a> — location, capacity, amenities and contacts — so the next event there starts pre-filled. If the venue has fixed seating, build its <a href="/features/events/event-floor-plans-seating">seat map</a> once and attach it to every event you hold there; if it is an exhibition hall, lay out the booths the same way.</p>

<h2>A sourcing workflow that works</h2>
<ol>
  <li>Search the city, set the radius, and scan the map.</li>
  <li>Shortlist five to ten candidates with rough capacity.</li>
  <li>Contact them and log each quote and the conversation in the lead's notes.</li>
  <li>Compare on capacity, quote and terms, and mark the winner as booked.</li>
  <li>Save it as a venue so the next event there is a two-minute setup.</li>
</ol>

<p>When you need formal quotes, send a request for proposal: each venue replies through its own link, and you compare the bids and award the winner. If you run your own spaces, Instant Book handles their bookings against your rates, opening hours and blackout dates. Together with the search and the pipeline, that covers finding a room through to booking it; see the <a href="/solutions/events/conference-event-software">conference software overview</a> for how it fits, or the <a href="/pricing">pricing page</a> for plans.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'feature' and slug = 'venue-sourcing' and md5(content) = '07f4f174244e331e9ba7fa1af10240ab';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'venue-sourcing'; end if;

  update public.dash_seo_pages set
    content = $c$<p>At a festival gate or a busy conference door, the bottleneck isn't the decision to let someone in — it's the seconds spent lining up a camera on a screen. Tapping a wristband is faster than scanning a phone, and it works when a battery is dead or a screen is cracked. RFID and NFC access in Geiger Events lets attendees enter with a tap of a credential they wear, so a high-volume gate keeps moving.</p>

<h2>Tap to enter</h2>
<p>Instead of admitting attendees by scanning a QR, RFID and NFC entry admits them by tapping a physical credential — an RFID wristband, a card, or an NFC badge. You choose the medium that fits your event: a wristband for a multi-day festival, a card or NFC badge for a conference. Each entry point has its own device key, and the reader at that point sends every tap to Geiger Events, which matches the credential to a real attendee and records the check-in.</p>

<h3>Encode with confidence</h3>
<p>Programming a batch of credentials is the part that goes wrong at scale, so encoding is built around verification. Export the attendee-to-ID map to program your devices, then upload the encoded file back and Geiger checks it against a computed checksum before the event — so you catch a mismatch in the office, not at the gate with a line building behind it. Turn checksum verification on and every batch is validated before it ever touches an attendee.</p>

<h2>Built for the parts QR can't reach</h2>
<p>Smart badges and RFID open up things a paper or phone ticket can't do well: fast re-entry across a multi-day pass, tap access to specific zones, and a credential that survives a weekend outdoors. Because each tap is tied to an attendee identity, entries still feed your <a href="/features/events/attendee-crm">attendee records</a> and real-time attendance the same way a scan does — you get the speed of a tap without giving up the data of a check-in.</p>

<h3>Alongside, not instead of</h3>
<p>RFID and NFC don't replace the rest of your door — they join it. The same event can admit some attendees by wristband tap and others by QR ticket, all against one list, so you're never locked into a single method. Turn it on for the events that need it and leave it off for the ones that don't.</p>

<h3>One credential, less to carry</h3>
<p>A wristband or smart badge is also one fewer thing for an attendee to manage across a long event. There's no phone to keep charged, no email to keep handy, and nothing to re-download if a device resets — the credential is on their wrist or around their neck for the duration. For a multi-day pass, that durability is the difference between a smooth weekend and a re-issue desk with a line.</p>

<h2>Where it fits</h2>
<p>RFID, NFC and smart badges are the high-throughput end of the on-site suite, sitting next to QR tickets, badge printing and <a href="/features/events/lead-retrieval">lead retrieval</a>. For how the full toolkit works together, see the <a href="/features/events/event-check-in-app">check-in page</a>, and check what's included on each plan on the <a href="/pricing">pricing page</a>.</p>

<h2>Why it matters</h2>
<p>Every method of entry is really a trade between speed, resilience, and cost. QR is instant to issue; a tap is instant to read. For a gate moving thousands of people, or an outdoor event where phones die and screens fog, a physical credential that admits on contact — and that you've verified before the doors open — is what keeps the line short and the entrance calm.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'feature' and slug = 'rfid-nfc-access' and md5(content) = '1ef5f6bdf281e8ddbbde49157df021c9';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'rfid-nfc-access'; end if;

  update public.dash_seo_pages set
    excerpt = $c$Run livestream, webinar and breakout rooms inside your event: bring your stream from YouTube Live, Zoom or RTMP, and open each room to everyone or to members of the plans you choose.$c$,
    hero_subheading = $c$Livestream, webinar and breakout rooms inside your event, open to everyone or to members, with schedules, live viewer counts and replays.$c$,
    content = $c$<p>Running the online side of an event usually means a video tool, a registration tool and a replay host, glued together with a spreadsheet of who is allowed in. Geiger Events keeps the rooms inside the event: you bring the stream you already use, and the event decides who can open it, tracks who is watching, and keeps the replay where attendees expect it.</p>

<h2>Three kinds of room</h2>
<h3>Livestream rooms</h3>
<p>For keynotes and main-stage sessions. Point the room at your stream — YouTube Live, Zoom, an RTMP ingest or a studio link — and give attendees the watch link they should open. Each room has a schedule: attendees can open it 15 minutes before start, and it closes at an end time or stays open until you end it. For hybrid events, add the physical location ("Hall B, Level 2") and internal notes for AV setup, backup streams and moderators. While live, the room shows how many people are watching and how many unique viewers it has had.</p>
<h3>Webinar rooms</h3>
<p>For talks with a sign-up. Require attendees to register before they can join, set a live-room link and an on-demand replay link, and track registered, watching and show rate — the share of registrants who actually turned up.</p>
<h3>Breakout rooms</h3>
<p>For small-group sessions split from a main session. Give each room a capacity, a facilitator and a prompt, then spread attendees across rooms automatically. Sibling rooms that split from the same session are assigned and timed together, and each room keeps a roster of who is in it.</p>

<h2>Who can open a room</h2>
<p>Each room is either open to everyone or limited to members of the membership plans you pick, and members open it from their portal. Rooms can't yet be unlocked by buying a ticket on its own.</p>


<h2>Questions organisers ask</h2>
<h3>Does Geiger Events host the video itself?</h3>
<p>No — rooms carry the stream you run on the platform you already use, which means you keep your existing production setup and quality. Geiger Events handles access, scheduling, viewer counts and replays around it.</p>
<h3>Can a hybrid session have both a room and a stream?</h3>
<p>Yes. A livestream room holds the physical location and the stream together, and the session sits on the same <a href="/features/events/conference-agenda-speakers">agenda</a> as everything else.</p>

<h2>What changes for you</h2>
<p>The online audience stops being a second event. Rooms sit on the same agenda as the in-person sessions, and the same member list decides who can open them. Explore the full <a href="/solutions/events/virtual-hybrid-events">virtual and hybrid events overview</a>, or see plans on the <a href="/pricing">pricing page</a>.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'feature' and slug = 'livestream-webinar-rooms' and md5(content) = '59490218ec04c0bbf55aeb7e4db9ee27';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'livestream-webinar-rooms'; end if;

  update public.dash_seo_pages set
    content = $c$<p>You looked at a B2B event marketing platform because it promises the full operations stack — registration, a website builder, email campaigns, a mobile app, onsite check-in, badges, sponsors, analytics, and virtual delivery. It's genuinely capable. But the pricing model tells you who it's really for: a per-user plan with a minimum number of seats, billed annually, aimed at large event marketing teams. If you're a smaller team running a strong program, you end up committing to seats you won't fill and a yearly contract before your first event goes live.</p>

<h2>The mismatch smaller teams feel</h2>
<p>The tool isn't the problem — the shape of the deal is. First, <strong>seat minimums</strong>: pricing built around a required number of users assumes an org bigger than yours, so you pay for empty seats. Second, <strong>annual commitment</strong>: a year-long contract is a big first step when you want to prove the platform on one event. Third, <strong>enterprise-team assumptions</strong>: the workflows presume a dedicated event marketing function, so a lean team carries process weight designed for a larger one. You want the operational core — register, brand, program, check in, report — without the enterprise packaging around it.</p>

<h2>An alternative that charges for what you use</h2>
<p>Geiger Events delivers the parts of the stack a serious event actually depends on, priced in the open and sized for the team you have — not a seat count you're asked to hit.</p>

<h3>Registration and branded pages</h3>
<p>Stand up registration and a page that carries your brand, not a template's, with the <a href="/features/events/event-ticketing-payments">ticketing and payments</a> flow behind it — tiers, early-bird windows, and discount codes included, with free RSVPs and paid registration on the same path. Payments run on Stripe, the rails you already trust.</p>

<h3>Agenda and sponsors</h3>
<p>Program your sessions with the agenda builder and feature speakers on the event page, and give partners a home with a sponsorship page that lists your open spots and exhibitor booths sold from a hall plan — the surfaces a B2B event lives on, without buying a marketing suite to reach them.</p>

<h3>Check-in and analytics</h3>
<p>Run the door with the <a href="/features/events/event-check-in-app">check-in app</a> — QR scanning that keeps working offline, with live attendance — and see tickets sold, revenue, sell-through and check-ins on each event's overview. That's the reporting that proves the event worked, without an enterprise analytics module you'll only half use.</p>

<h2>Pricing sized to your team, not a seat count</h2>
<p>The core difference is who the price is built for. Instead of a per-user plan with a seat minimum billed annually, our current pricing is published plainly on the <a href="/pricing">pricing page</a>, so a small team pays for what it runs. Compare it against the enterprise platform's own published plans — we'd rather you see both side by side than trust a claim. For a team that doesn't need enterprise seats, transparent pricing that scales down usually wins.</p>

<h2>When the enterprise platform fits better</h2>
<p>In fairness: if you're a large event marketing organization running many concurrent programs with a dedicated team, a platform built around unlimited events and enterprise onsite tooling — including smart-badge hardware — is designed for exactly that scale, and the seat model reflects it. Geiger Events is the alternative for the team a size or two down: capable enough for branded registration, agenda, sponsors, check-in, and analytics, without an enterprise seat minimum. As your program grows, our <a href="/solutions/events/conference-event-software">conference event software</a> grows with it.</p>

<h2>What changes when the price fits</h2>
<p>You commit to an event, not a year of empty seats. You keep the operational core — registration, branded pages, agenda, sponsors, check-in, analytics — and drop the enterprise packaging you were subsidizing. And a lean team runs a program that looks every bit as polished, on pricing it can actually read before signing. The full B2B suite is impressive; for most teams, paying only for what they use is the better deal.</p>

<blockquote>Built for teams that want registration, branded pages, agenda, sponsors, check-in, and analytics — without an enterprise seat minimum or an annual contract to get started.</blockquote>

<p>Compare the plans for yourself on the <a href="/pricing">pricing page</a>, or start building your first event today.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'solution' and slug = 'bizzabo-alternative' and md5(content) = 'e1956ac5c6a6583e97143969c296c2d1';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'bizzabo-alternative'; end if;

  update public.dash_seo_pages set
    hero_subheading = $c$Sell booths from a floor plan, list sponsorship spots, print badges on-site and capture exhibitor leads with NFC smart badges.$c$,
    content = $c$<p>An expo is a marketplace you have to build from scratch every time. Exhibitors are buying booths and expecting a floor position, a package of benefits, and — above all — leads they can follow up on. Attendees need to register, get in the door fast, and find the booths worth their time. And you're in the middle, selling floor space, assigning locations, printing badges for a crowd, and fielding the question every exhibitor asks after the show: "so how many leads did I actually get?" Cobble this together from a booth-sales spreadsheet, a badge vendor, and paper lead forms, and the answer is always "let me get back to you."</p>

<h2>Why trade shows strain generic event tools</h2>
<p>Most event software is built around a stage and an audience, not a floor full of vendors. It has no concept of a booth, no way to package sponsorship tiers, and no lead capture for exhibitors. So the commercial heart of a trade show — selling space and proving ROI to the people who bought it — happens entirely outside the system, in documents and email, disconnected from your registration data.</p>

<h2>The floor and the door in one system</h2>
<p>Geiger Events handles both sides of an expo: the exhibitors buying and staffing booths, and the attendees registering and walking the floor — from the same source of truth.</p>

<h3>Booths and sponsorship packages</h3>
<p>Exhibitors pick and pay for a stand on your hall plan, with the booth held while they check out, so assigning space is a visual task instead of a game of spreadsheet coordinates. A public sponsorship page lists your open spots and takes enquiries through your own form, and you mark spots filled as deals close.</p>

<h3>Lead retrieval that proves ROI</h3>
<p>This is what exhibitors are really paying for. With <a href="/features/events/lead-retrieval">lead retrieval</a>, attendees wear NFC smart badges and each exhibitor's booth has its own tap point: a tap captures the attendee's name, email, phone, company and title as a lead for that exhibitor. You export each exhibitor's leads as a CSV, so they leave with a real list instead of a bowl of business cards.</p>

<h3>Registration and badges at expo scale</h3>
<p>Register attendees through proper ticketing with tiers, group registration and discount codes, on Stripe payments with the fees laid out on the <a href="/pricing">pricing page</a>. On show day, print name badges on-site from live registration data — including walk-ups who register at the desk — so the entrance line keeps moving.</p>

<h3>Check-in and live floor numbers</h3>
<p>The <a href="/features/events/event-check-in-app">check-in app</a> scans attendees in at entry and works offline when a convention-center network buckles under the crowd, giving you live headcount and, together with lead retrieval, an accurate picture of floor traffic. You can tell a sponsor how many people came through, not just how many registered.</p>

<h2>What changes when the marketplace is in the software</h2>
<p>Booth sales and sponsorship become tracked products instead of loose quotes. The floor plan replaces the coordinate spreadsheet. Badges print from live data instead of a stale export. And exhibitors leave with lead reports that make the renewal conversation easy. The commercial engine of your show — selling space and proving its value — finally lives in the same place as everything else.</p>

<blockquote>Built for expo and trade-show organizers who want booth and sponsorship sales, floor mapping, on-site badges, and exhibitor lead retrieval in one system.</blockquote>

<p>See how registration fees compare on the <a href="/pricing">pricing page</a>, or start building your expo today.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'solution' and slug = 'expo-trade-show-management' and md5(content) = '80fc61a1efd29b3005e709776ce5514f';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'expo-trade-show-management'; end if;

  update public.dash_seo_pages set
    hero_subheading = $c$Tiers that sell in order, a door without a line, and guest lists in one place.$c$,
    content = $c$<p>Promoting a night is a race against the clock. Tiers need to move in the right order, the door has to keep the line short when it matters most, and the guest list can't turn into a shouting match at the entrance. Meanwhile a chunk of your inventory ends up on resale profiles at triple the price, and the platform you're paying takes a cut you can't explain to your team. By the time the night starts, you've spent more energy on logistics than on the room.</p>

<h2>Where club nights get chaotic</h2>
<p>The pain is specific. Early-bird runs out and the next tier doesn't flip cleanly. Door sales pile up while one person hunts through a phone for names. Scalpers scoop the good tickets and your real crowd pays them, not you. And the guest list — comps, plus-ones, industry — lives in three group chats and a screenshot. Every one of those is a line at the door and a hit to the vibe.</p>

<h2>Built for the tempo of a night</h2>
<p>Geiger Events handles the parts of nightlife that break under pressure: tiered ticketing that moves in order, a fast door, and a check-in flow that keeps the entrance moving.</p>

<h3>Tiers that sell in order</h3>
<p>Set up early-bird, GA, and later tiers with <a href="/features/events/event-ticketing-payments">ticketing and payments</a> powered by Stripe, so each price flips to the next as inventory sells — no manual switching at midnight. Add <a href="/features/events/discount-codes-promo">codes</a> for your promoters and lists. Fees are transparent and kept low so more of the door is yours; the numbers are on the <a href="/pricing">pricing page</a>, not hidden in checkout.</p>


<h3>A door that keeps the line short</h3>
<p>On the night, the <a href="/features/events/event-check-in-app">check-in app</a> scans QR tickets in a beat and keeps working offline when the venue signal drops — so the entrance keeps moving even when the room is packed. Record walk-up sales at the door (cash, or card on your own reader), and search a name in seconds when someone shows up without their ticket. Every scan updates a live headcount so you know your numbers as the room fills.</p>

<h3>Guest lists that aren't a group chat</h3>
<p>Comps, plus-ones, industry, and press live in one <a href="/features/events/attendee-crm">guest and contact list</a> instead of scattered screenshots. Everyone who buys or gets added is saved, so your regulars and VIPs are already there for the next night — a real audience you can invite back instead of rebuilding every week.</p>

<h2>The morning after does the work too</h2>
<p>The people who came are already in your contact book, so you can segment your regulars and export the list for the next announcement — the first tier is half-sold before you've even posted.</p>

<h2>What changes</h2>
<p>The night stops fighting you. Tiers sell themselves in order, the door stays short, and the guest list is one clean list instead of five chats. You get to run the room, not the spreadsheet — and every night builds the audience for the next one.</p>

<blockquote>For clubs, promoters, and nightlife organizers who want fast tiers, a short door, and guest lists that finally live in one place.</blockquote>

<p>See how the fees compare on the <a href="/pricing">pricing page</a>, or set up your next night today.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'solution' and slug = 'nightlife-club-ticketing' and md5(content) = '2e0c43e2a5540cb5fc0c0d8f2cf6e835';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'nightlife-club-ticketing'; end if;

  update public.dash_seo_pages set
    hero_subheading = $c$Tickets and donations in one checkout, no platform fee on tickets, and a supporter list you own.$c$,
    content = $c$<p>When you run events for a cause, every dollar has a job to do — and the tools in the middle keep taking a cut of it. You're selling gala tickets, taking donations at the door, and trying to turn one-time givers into recurring supporters, all while a platform quietly skims fees that could have gone to the mission. On top of that, the people who show up to your events are your most valuable supporters, and most tools hand you a payout report and forget them the next day.</p>

<h2>Where fundraising tools quietly cost you</h2>
<p>The friction is money and memory. Ticketing sites take fees you can't fully explain to a board, and every percentage point is program spend that didn't happen. Donations live in a different tool than tickets, so a supporter checks out twice. Memberships and recurring giving need yet another system. And your donor list — the single thing that determines next year's campaign — ends up scattered across exports instead of building into something you own.</p>

<h2>More of every dollar, and every supporter remembered</h2>
<p>Geiger Events puts tickets and donations in one checkout, adds no platform fee to tickets so more reaches the cause, and holds every supporter in a contact book that's yours.</p>

<h3>Tickets and donations, one checkout</h3>
<p>Sell tickets to a gala, a run, or a dinner and collect donations in the same flow through <a href="/features/events/event-ticketing-payments">ticketing and payments</a> powered by Stripe. Supporters give and register in one place instead of two. Fees are transparent and kept low — which for a nonprofit is the whole point — with the real numbers on the <a href="/pricing">pricing page</a> so you can show a board exactly what reaches the mission.</p>


<h3>A page that carries the cause</h3>
<p>Build an event page that tells the story — cover media, the why, location and time — with the <a href="/features/events/event-page-builder">visual page builder</a>, on a clean URL you can put in an appeal email or a social post. It looks like your organization, not a generic checkout.</p>

<h3>A donor list you own</h3>
<p>Every attendee and donor lands in your <a href="/features/events/attendee-crm">supporter contact book</a> — a real list you control, ready to segment for stewardship, invite to the next event, or thank.</p>

<h2>What changes</h2>
<p>The mission keeps more of what you raise, and your supporters stop slipping through the cracks between tools. Tickets and donations flow through one checkout, and your donor list becomes an asset that grows with every event instead of an export you lose.</p>

<blockquote>For nonprofits and fundraisers who want tickets and donations in one checkout, no platform fee on tickets so more reaches the cause, and a supporter list they own.</blockquote>

<p>See exactly what reaches your mission on the <a href="/pricing">pricing page</a>, or set up your first fundraising event today.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'solution' and slug = 'nonprofit-fundraising-events' and md5(content) = '3b8575ff1beaca670236ebf5ba44567d';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'nonprofit-fundraising-events'; end if;

  update public.dash_seo_pages set
    hero_subheading = $c$Ticket types, add-ons, tiers and time slots, plus a modern page builder, your own events page and no platform fee on tickets — independent of a big ecosystem.$c$,
    content = $c$<p>You chose a DIY ticketing tool because it let you build exactly the ticket setup you wanted — unlimited types, add-ons, checkout questions, tiered pricing, even payment plans — and scan people in at the door. All of that works. What nags is everything around it: the event page feels more like a ticket form than a brand, discovery flows through a large ticketing ecosystem rather than an audience of your own, and the fees on each ticket are one more line you're managing. You have the flexibility. You're just running it inside someone else's machine, on a page that doesn't feel like yours.</p>

<h2>What independent organizers actually want back</h2>
<p>The flexibility isn't the problem — the surroundings are. First, <strong>a form-like page</strong> — ticket options are rich, but the page carrying them doesn't represent you. Second, <strong>ecosystem dependence</strong> — reach and distribution route through a big platform's rails, not a following you control. Third, <strong>fees to manage</strong> — a per-ticket charge that's one more variable on every order. What you want is the same ticket power on your own page, feeding your own audience, at a cost you can read.</p>

<h2>An alternative with the same depth and your own front door</h2>
<p>Geiger Events matches the ticket flexibility you rely on and wraps it in a modern page and an audience that belongs to you — without tying you to a large ticketing ecosystem.</p>

<h3>The ticket flexibility, matched</h3>
<p>Everything you configured before has a home here. <a href="/features/events/event-ticketing-payments">Ticketing</a> supports multiple ticket types, tiers, early-bird timed windows, add-ons, discount codes, group orders, time slots and checkout questions from one flow, with free and paid tickets side by side. Payment plans aren't available yet; every order is paid in one go.</p>

<h3>A page that looks like a brand, not a form</h3>
<p>Instead of a ticket form, build a real event page with cover media and a rich description in the <a href="/features/events/event-page-builder">visual page builder</a>. The first thing a buyer sees is your event, presented your way — the page and the checkout finally match.</p>

<h3>Your own discovery and audience</h3>
<p>Rather than leaning on a large ecosystem for reach, you build your own. An <a href="/features/events/organizer-event-page">events page</a> lists everything you run in one place, people can follow you from it, and everyone who buys lands in your <a href="/features/events/attendee-crm">attendee contact book</a> as a contact you own. Your next on-sale starts with your own list — reach you keep, not distribution you rent.</p>

<h3>Transparent, lower fees</h3>
<p>DIY ticketing tools typically add a per-ticket fee plus processing, and distribution through a larger network can come with its own economics on higher tiers. We keep fees low and state them plainly instead of printing a figure here that could go stale — the current specifics live on the <a href="/pricing">pricing page</a>, laid out with no surprises on the order summary. Payments run on Stripe, so a lower, clearer cost still means a trusted checkout.</p>

<h2>Independence without losing capability</h2>
<p>The move keeps the parts you built your events around — flexible tickets, add-ons, door scanning — and drops the parts that made it feel like someone else's platform. The <a href="/features/events/event-check-in-app">check-in app</a> scans QR tickets, keeps working offline when venue Wi-Fi drops, supports door sales, and shows live attendance, so the door runs at least as smoothly as the tool you're leaving.</p>

<h2>What changes when the stack is yours</h2>
<p>You keep the ticket flexibility that made a DIY tool worth choosing. You gain a page that looks like a brand, discovery and an audience you own instead of an ecosystem you depend on, and fees you can actually read. The flexibility was never in question — the surroundings were. This gives you the same power on your own front door.</p>

<blockquote>For independent organizers who want flexible ticketing and door scanning on their own branded page and audience, not inside a large ticketing ecosystem.</blockquote>

<p>Compare the fees for yourself on the <a href="/pricing">pricing page</a>, or start building your next event today.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'solution' and slug = 'universe-alternative' and md5(content) = '0c2a63c7e88d1ed1bd003a01af291f5b';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'universe-alternative'; end if;

  update public.dash_seo_pages set
    excerpt = $c$Exhibitors capture leads by tapping attendees' NFC smart badges at their booth: name, email, phone, company and title, attributed to the exhibitor and exportable as a CSV.$c$,
    hero_heading = $c$Turn a badge tap into a captured lead$c$,
    hero_subheading = $c$Exhibitors capture leads by tapping attendees' NFC smart badges at their booth, and you hand each one a clean CSV for follow-up.$c$,
    content = $c$<p>The whole reason a company pays to exhibit is the conversation at the booth — and the contact that outlives it. If the only record of that conversation is a bowl of business cards and a rep's memory, the value leaks out the moment the event ends. Lead retrieval in Geiger Events turns a tap of an attendee's smart badge into a captured contact, so your exhibitors leave with a list they can follow up on.</p>
<h2>Tap a badge, capture a lead</h2>
<p>Lead retrieval runs on <a href="/features/events/rfid-nfc-access">NFC smart badges</a>. Each exhibitor gets a lead point of their own, and the NFC reader at their booth sends every tap to Geiger Events with that point's device key. When an attendee taps their badge, Geiger Events creates a lead for that exhibitor with the attendee's name, email, phone, company and job title, filled in from their registration and your contact book.</p>
<p>Tapping twice doesn't create a duplicate: the lead counts the taps instead, so a returning visitor shows up as one warmer lead rather than two rows.</p>
<h2>Every lead attributed</h2>
<p>Each lead records which exhibitor captured it and at which event, so one list stays organised across a whole expo. You see leads across all your events, filter to one event, and search by name, company or email to find a specific contact.</p>
<h2>A clean hand-off</h2>
<p>Export the leads as a CSV with the contact details, the exhibitor and the event, and pass each sponsor their file the moment doors close or feed it into their CRM. No transcribing business cards and no chasing reps for their stack.</p>
<h2>What you need</h2>
<ul><li>NFC smart badges for attendees. You can read a badge's ID with an Android phone in Chrome when you assign it.</li><li>An NFC reader or gateway at each booth that can send taps to Geiger Events using the lead point's device key.</li><li>A lead point per exhibitor, set up under Check-in → Smart Badges.</li></ul>
<h2>What it doesn't do yet</h2>
<p>Exhibitors can't yet scan QR codes with their own phones, add notes to a lead at the booth, or open their leads in a portal of their own: you export each exhibitor's list and send it to them.</p>
<h2>Why it matters</h2>
<p>Exhibitors judge an event by the pipeline it produces. When lead capture is fast, attributed and exportable, your sponsors walk away with something they can measure — and an event that reliably delivers leads is one exhibitors come back to. For how the on-site tools fit together, see the <a href="/features/events/event-check-in-app">check-in page</a>.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'feature' and slug = 'lead-retrieval' and md5(content) = '0cf6077ad7d07aca63c0d7e8e7701820';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'lead-retrieval'; end if;

  update public.dash_seo_pages set
    title = $c$Branded Event Pages & Custom Domains$c$,
    excerpt = $c$Import your logo, colours and fonts from your website, design event pages in four modes, and carry your brand into Stripe checkout. Custom domains aren't available yet.$c$,
    hero_heading = $c$Make every event page look like your brand$c$,
    hero_subheading = $c$Import your brand from your website, design the page your way and carry your colours into checkout. Custom domains aren't available yet.$c$,
    content = $c$<p>When your event page looks like a template with your logo dropped in, every visit is a small reminder that the relationship isn't really yours. Geiger Events puts your brand on the page and the checkout, so attendees move from your marketing to your event without the experience changing hands.</p>
<h2>Import your brand in one step</h2>
<p>Paste your website's address and Geiger Events pulls in your logo, colours, fonts, button styles, navigation, footer, favicon and hero, and applies them to the event page theme. Your event page starts out looking like your site instead of a blank template.</p>
<h2>Design the page your way</h2>
<p>Choose Standard, Themed, Imported or Custom mode, then set colours, fonts, a background image or video, and whether the page opens light or dark. In Custom mode the <a href="/features/events/event-page-builder">drag-and-drop page builder</a> lets you lay out the page from blocks bound to your event data, save layouts to reuse across the project and, if your role allows it, add your own CSS.</p>
<h2>Your brand into checkout</h2>
<p>Buyers pay on Stripe Checkout, and the Stripe page takes your event page's brand colours, so the step where people pay still looks like you.</p>
<h2>All your events on one page</h2>
<p>Your <a href="/features/events/organizer-event-page">events page</a> lists every public event you run, with your theme, cards or a calendar, and search, so your audience has one link to follow.</p>
<h2>Custom domains</h2>
<p>Custom domains aren't available yet: event pages are served from a Geiger Events address. Until they are, link to your event pages from your own website and use brand import so the two look the same.</p>
<h2>Questions organisers ask</h2>
<h3>Can I use my own domain?</h3>
<p>Not yet. Event pages are served from a Geiger Events address; your branding, colours and fonts still carry through the page and checkout.</p>
<h3>Does brand import change my website?</h3>
<p>No. It only reads your site's public design and applies it to your event pages. You can adjust everything it brings in afterwards.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'feature' and slug = 'custom-domains-branding' and md5(content) = '4b80d05f3a971af6d28dde2473d59735';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'custom-domains-branding'; end if;
end
$body$;

-- @down
update public.dash_seo_pages set
    content = $c$<p>Some events don't work with general admission. A theater show, a gala dinner, a club with tables, a concert with a real floor plan — the seat <em>is</em> the product, and "first come, first served at the door" turns into confusion and arguments. Reserved seating in Geiger Events lets buyers choose exactly where they'll sit while they check out, so the map you sell is the map that shows up on the night.</p>

<h2>Pick-your-seat at purchase</h2>
<p>Turn on reserved seating for a ticket type and buyers select their seat from your map during checkout instead of getting a generic ticket. They see what's open, choose what they want, and pay for that specific spot. No spreadsheet of seat assignments, no manual reshuffling afterward.</p>

<h3>Seats held while they pay</h3>
<p>When someone starts choosing a seat, it's held for a short window so two people can't buy the same chair at the same time. If they don't finish, the hold releases and the seat returns to the pool. That's the detail that keeps a busy on-sale from double-booking.</p>

<h3>A map you control</h3>
<p>Reserved seating is configured per event and tied to a named seat map, so a recurring venue can reuse the same layout each time. You decide which ticket types are seat-selectable and which stay general admission — a show can sell a reserved orchestra section and a standing-room tier side by side.</p>

<h2>Made for the rooms that need it</h2>
<p>Theaters and performing-arts venues, supper clubs and cabarets, award dinners and banquets, and any concert with an actual floor plan all run on assigned seats. Reserved seating gives those events the precision they need without pushing them toward an enterprise ticketing contract — it's part of the same <a href="/features/events/event-ticketing-payments">ticketing</a> system, at the same transparent fees. See how those fees work on the <a href="/pricing">pricing page</a>.</p>

<h2>Works with the rest of the flow</h2>
<p>A reserved seat is still a normal ticket: it carries a QR code, syncs to your <a href="/features/events/attendee-crm">attendee list</a>, and scans at the door through the <a href="/features/events/event-check-in-app">check-in app</a>. For high-demand shows, pair it with <a href="/features/events/anti-scalping-resale">anti-scalping rules</a> so seats can't be flipped by bots. The buyer picks a seat, pays, gets a pass, and walks in — one continuous flow.</p>

<h2>What changes for you</h2>
<p>You stop managing seating by hand. The floor sells itself in the exact configuration you set, holds prevent collisions, and the door already knows who belongs in which seat. The event feels considered because the seat plan was never an afterthought.</p>
<!-- expanded:2026-09 -->
<h2>How to set it up</h2>
<ol>
  <li><strong>Build the seat map</strong> on the venue — sections, rows, seats per row, tables, GA zones and accessible seats — or import a seat list from CSV. See <a href="/features/events/event-floor-plans-seating">seat maps and floor plans</a>.</li>
  <li><strong>Turn on reserved seating</strong> for the project under Tickets → Reserved Seating, choose the default seat map events start from, and set the <strong>seat hold</strong> — the number of minutes a seat is held while a buyer checks out.</li>
  <li><strong>Enable it per event</strong> from the event's edit page, and choose which ticket types are pick-your-seat and which stay general admission.</li>
  <li><strong>Publish.</strong> Buyers choose their seat on the map during checkout; the Reserved Seating screen lists which of your events use it.</li>
</ol>

<h2>Seat maps built for real rooms</h2>
<p>The seat map editor handles the details real venues have: row labels and a starting row, odd/even seat numbering counted outward from a centre aisle, aisles after given seats, curved and raked sections, tiers, sections that face a stage or a field, round tables with a set number of seats, and GA zones sold by capacity with no chairs. Each venue can keep several configurations — end-stage, in the round, banquet rounds — and every event picks the one it needs.</p>

<h2>Questions organisers ask</h2>
<h3>How long is a seat held?</h3>
<p>As long as you set. The seat hold is configured in minutes; if the buyer does not complete checkout in that window, the seat returns to the map.</p>
<h3>Can one event sell reserved and standing tickets?</h3>
<p>Yes. Mark some ticket types as pick-your-seat and keep others general admission, or add a GA zone to the map itself for a standing floor.</p>
<h3>Can I import our existing seating plan?</h3>
<p>Yes. The editor imports seats from CSV, and exports from most box-office systems work as-is.</p>
<h3>Is reserved seating an add-on?</h3>
<p>No, it is part of ticketing, alongside <a href="/features/events/discount-codes-promo">early-bird pricing and promo codes</a>. Read <a href="/blog/fair-ticketing-reserved-seating-anti-scalping">selling tickets fairly</a> for seating recipes by event type.</p>
$c$
  where product = 'geiger-events' and page_type = 'feature' and slug = 'reserved-seating';

update public.dash_seo_pages set
    content = $c$<p>Discounts are how you reward the right people at the right time — early supporters, partner audiences, groups, members — but only if they're effortless to run. Bolted-on coupon tools mean tracking codes in a spreadsheet and reconciling by hand. In Geiger Events, discounts are part of <a href="/features/events/event-ticketing-payments">ticketing</a>, so a code just works at checkout and the numbers reconcile themselves.</p>

<h2>Promo codes and coupons</h2>
<p>Generate discount codes for a social push, a sponsor, an alumni list, or a partner newsletter. The buyer enters the code and the discount applies at checkout — no manual price edits, no chasing who used what. Every redemption ties back to the order, so you can see which codes actually drove sales.</p>

<h2>Early-bird pricing</h2>
<p>Reward the people who commit first with early-bird pricing that closes on a date or after a set number of tickets, then rolls to standard pricing on its own. It's the simplest, most honest urgency there is: the price really does go up. You can choose whether early-bird stacks with other discounts.</p>

<h2>Group rates</h2>
<p>Offer a lower per-ticket price when people buy together above a threshold — the natural fit for teams, crews, and friend groups. Set the minimum group size and the discount, and let buyers self-serve the group rate at checkout instead of emailing you for a deal.</p>

<h2>Private access codes</h2>
<p>Not every discount should be public. Gate a hidden ticket behind an access code so only the people you invite — members, VIPs, a pre-sale list — can even see or buy it. It's a discount and an exclusivity lever in one.</p>

<h2>All in one checkout</h2>
<p>Because these live inside the ticketing engine, they compose. An early-bird tier can carry a promo code, a members list can get a private access code, and a group can buy at a group rate — all through the same checkout, all reconciled on the same <a href="/features/events/attendee-crm">orders and attendees</a> dashboard. Pair discounts with <a href="/features/events/event-email-sms-marketing">email and SMS campaigns</a> to get the codes in front of the right segment.</p>

<h2>What changes for you</h2>
<p>You run promotions without the overhead. Codes apply themselves, early-bird and group logic run automatically, private sales stay private, and you can finally see which discount moved the needle. For how fees work on discounted tickets, see the <a href="/pricing">pricing page</a>.</p>
<!-- expanded:2026-09 -->
<h2>Four kinds of code</h2>
<ul>
  <li><strong>Coupon</strong> — a code buyers type at checkout, like SAVE10.</li>
  <li><strong>Early-bird rule</strong> — a limited-time discount before a cut-off date.</li>
  <li><strong>Group rule</strong> — rewards buyers who bring a crowd, either automatically once an order reaches a quantity, or through a group code you hand out.</li>
  <li><strong>Affiliate code</strong> — a tracked code that attributes sales to a partner, such as a radio station or a newsletter, with a commission recorded per sale.</li>
</ul>

<h2>How to set up a code</h2>
<ol>
  <li><strong>Create it once.</strong> Codes are reusable, created under Tickets → Discounts and attached to any event.</li>
  <li><strong>Set the base discount</strong> and whether it applies once per order or to every ticket bought, plus an optional maximum discount.</li>
  <li><strong>Set the conditions</strong> for when the code works at all: valid from and until dates, a usage limit (0 is unlimited), and minimum or maximum tickets. If a buyer fails a condition they are told the code does not apply — it never silently falls back to a smaller discount.</li>
  <li><strong>Add tiered rules</strong> (optional) so the discount changes by quantity or date. Rules are checked top to bottom and the first match wins, so drag the most specific rule to the top.</li>
  <li><strong>Tick it onto a ticket</strong> from the event's Tickets tab. That is what makes it redeemable for that ticket.</li>
</ol>

<h2>Project-wide settings</h2>
<ul>
  <li><strong>Early-bird sales</strong>: a default discount, when early-bird closes (a number of days before the event), and whether early-bird stacks with coupon codes.</li>
  <li><strong>Group purchasing</strong>: the minimum seats that count as a group, the group discount, and an optional approval step so you review each group order before it is confirmed.</li>
  <li><strong>Access-code tickets</strong>: hidden ticket types unlocked by a code on the event page, with your own prompt text ("Have an access code?") and optional case-sensitive codes.</li>
</ul>

<h2>Questions organisers ask</h2>
<h3>How do I know which code sold the most?</h3>
<p>Every redemption is tied to its order, and affiliate codes carry the partner's name and commission, so you can see which code and which partner drove sales.</p>
<h3>Can early-bird and a coupon both apply?</h3>
<p>Only if you allow it. The <em>Stack with coupons</em> setting decides whether buyers can combine early-bird pricing with a code.</p>
<h3>What is the difference between an access code and a coupon?</h3>
<p>A coupon changes the price of a visible ticket. An access code reveals a ticket that is otherwise hidden — ideal for member pre-sales, VIP allocations and comps.</p>
$c$
  where product = 'geiger-events' and page_type = 'feature' and slug = 'discount-codes-promo';

update public.dash_seo_pages set
    hero_subheading = $c$Polls, surveys, Q&A, announcements, chat, messaging, discussion boards, and a meeting scheduler that make attendees take part.$c$,
    content = $c$<p>An audience watches; a community takes part. The gap between the two is interaction — the chance to answer a question, ask one, meet someone, or say something back. Geiger Events gives you a set of community and engagement tools that turn passive attendees into active participants, before, during, and after the event.</p>

<h2>Get the room talking</h2>
<p>Engagement starts with two-way moments. Run polls to take the temperature of a room in real time and put the results on screen. Open a Q&A so attendees can ask questions and surface the ones that matter most, instead of a few loud voices dominating a mic. Send announcements to reach everyone the instant something changes — a room switch, a schedule shift, a last call. These are the interactions that make people feel present rather than talked at.</p>

<h3>Ask, and learn</h3>
<p>Some questions deserve more than a live poll. Surveys let you gather structured feedback — after a session, after the whole event — so the next one is better informed than the last. The responses become part of what you know about your audience, feeding the picture in your <a href="/features/events/attendee-crm">attendee CRM</a> rather than living in a disconnected form tool.</p>

<h2>Let attendees connect with each other</h2>
<p>The most valuable thing at many events isn't on the agenda — it's the person in the next seat. Event chat gives attendees a shared space to talk during the event, discussion boards give conversations somewhere to live beyond a single moment, and direct messaging lets two people take it one-to-one. A meeting scheduler helps attendees turn "we should talk" into an actual slot, so the networking that everyone hopes for actually gets booked.</p>

<h3>Community that lasts past the last session</h3>
<p>Engagement tools don't have to switch off when the event ends. Boards and chat keep a community warm between events, which is exactly the kind of ongoing relationship that pairs naturally with <a href="/features/events/memberships">memberships</a> and with the followers on your organizer profile. The interaction you spark at one event becomes a reason people come back to the next, and a place they'll check before you've even announced it.</p>

<h3>Reach everyone at once, or one person at a time</h3>
<p>Different moments call for different volume. Announcements broadcast to the whole room when something changes and everyone needs to know now. Direct messaging and the meeting scheduler operate at the other end of the dial, letting two people find each other and lock in a time without the noise of a group thread. Between them sit polls, Q&A, chat, and boards — the middle ground where a room thinks out loud together. Having the full range in one place means you match the tool to the moment instead of forcing every interaction through a single channel.</p>

<h2>Part of one platform</h2>
<p>Because these tools live inside Geiger Events, they sit on the same attendee data as everything else — ticketing, check-in, and your contact records — so the people polling, asking, and messaging are the same people on your list. You can even wire engagement into an <a href="/features/events/event-automation">automated workflow</a>, sending a post-event survey the moment someone checks out. It's engagement that connects to the rest of the event rather than bolting on from the outside.</p>

<p>For how the surrounding pieces work together, start with your <a href="/features/events/attendee-crm">attendee records</a>, and see what's included on each plan on the <a href="/pricing">pricing page</a>.</p>

<h2>Why it matters</h2>
<p>Attendees remember how an event made them feel, and participation is a big part of that feeling. When people can weigh in, ask questions, and meet each other, they leave more satisfied, give better feedback, and are far more likely to return — and to tell someone else. Community tools are how you convert a one-time crowd into an audience that keeps showing up.</p>$c$
  where product = 'geiger-events' and page_type = 'feature' and slug = 'event-community-engagement';

update public.dash_seo_pages set
    hero_subheading = $c$A contact book that grows with every event — guest lists, segments, tags, notes, import, dedupe, exports and consent-aware data requests in one hub.$c$,
    content = $c$<p>Most event tools treat your attendees as a spreadsheet you export and forget. The people who came to your last event are the most likely people to come to your next one — and if they live in a dead CSV, that value evaporates. Geiger Events keeps them in a proper contact book that grows with every event, so your audience compounds instead of resetting each time.</p>

<h2>One contact book, every attendee</h2>
<p>The Contact Book is the hub. Everyone who registers, buys a ticket, or gets added lands here as a real contact with their history attached — not a one-off row on a single event's list. Open a contact to see who they are, what they've come to, and everything you know about them in one place.</p>

<h3>Guest list and who's going</h3>
<p>See your all-time roster as the guest list, or narrow to just the upcoming crowd with the who's-going view. One lens tells you the full relationship; the other tells you who to expect at the door next week. Both read from the same contacts, so they never disagree.</p>

<h2>Organize your audience</h2>
<h3>Segments and tags</h3>
<p>Group people the way you actually think about them. Build segments for VIPs, first-timers, repeat attendees, or anyone matching the criteria you set, and apply tags to mark contacts by interest, tier, or source. Those same segments become the audiences you target with <a href="/features/events/event-email-sms-marketing">email and SMS campaigns</a>, so the right message reaches the right people.</p>

<h3>Notes</h3>
<p>Keep the context that a database field can't hold. Leave notes on a contact — a dietary preference, a sponsor relationship, a "always brings three friends" — and your whole team sees it. The cross-contact note feed keeps that institutional memory from living in one person's head.</p>

<h2>Clean data you can trust</h2>
<h3>Import and dedupe</h3>
<p>Bring in the audience you already have with import, so past attendees and existing lists start in the contact book on day one. When the same person shows up twice, find and merge the duplicates so their history lands on a single record instead of splintering across three.</p>

<h3>Export whenever you need it</h3>
<p>Your data is yours. Export attendees and contacts however you need — a full audience, a single event's list, or a specific segment — for reporting, a partner, or your own records. No lock-in, no hoops.</p>

<h2>Respect consent and privacy</h2>
<p>Handle privacy properly with data requests: work through consent-aware requests for a contact's data so you can honor access and deletion asks without a fire drill. Treating attendee data responsibly isn't just good manners — it's what keeps you on the right side of your audience's trust and your obligations.</p>

<h2>The CRM that ties your events together</h2>
<p>Because the contact book sits under every event, the whole platform feeds it and reads from it. A <a href="/features/events/event-registration-rsvp">registration</a> creates a contact; a <a href="/features/events/event-ticketing-payments">ticket purchase</a> attaches an order to it; a <a href="/features/events/event-check-in-app">check-in</a> records that they actually showed. Over time each contact becomes a real history — every event they came to, every ticket they bought, every message they got — and that history is what turns one-time attendees into a following.</p>

<p>When you plan your next event, you're not starting from zero. You segment the people who came before, message them first, and watch your repeat rate climb. That's the whole point of a CRM built for events instead of a list you dump after the doors close: your audience is an asset, and this is where it lives and grows.</p>

<p>Start with the contacts you have, let every event add to them, and keep the relationship going between events instead of rebuilding it each time.</p>

<p>The payoff shows up in the numbers that matter. Repeat attendance is the cheapest growth you'll ever get — nobody is easier to sell than someone who already had a good time with you — and it only exists if you can find those people again. A contact book that remembers every event, every ticket, and every note is how you do that at scale, whether you run one event a quarter or several a week.</p>

<p>It's also how a small team stays coordinated. Because contacts, notes, and segments are shared, everyone works from the same view of your audience instead of a personal spreadsheet — so a handoff between organizers, or a new team member's first week, doesn't start from a blank page.</p>$c$
  where product = 'geiger-events' and page_type = 'feature' and slug = 'attendee-crm';

update public.dash_seo_pages set
    content = $c$<p>Finding a venue usually starts in a search engine and ends in a spreadsheet: twenty tabs of venue websites, a list of names someone typed up, and quotes scattered across email threads. Venue Sourcing in Geiger Events replaces that with a search, a map and a pipeline, so the shortlist, the quotes and the contacts live in one place next to the event they are for.</p>

<h2>Search real venues on a map</h2>
<p>Type a city or an area — "Berlin", "Austin", "SoHo NYC" — and Venue Sourcing searches real venues from OpenStreetMap and plots them on a map. Narrow the radius to within 2, 5, 10 or 25 km of the area you searched, so a venue list for a downtown conference does not fill up with places an hour out of town. Preview each result on the map before you decide whether it is worth a call.</p>

<h2>Shortlist into a pipeline</h2>
<p>When a venue looks promising, shortlist it. It becomes a lead in your sourcing pipeline with the details that matter when you compare rooms:</p>
<ul>
  <li><strong>Location and capacity</strong>, so you can rule out rooms that are too small before anyone quotes.</li>
  <li><strong>Quote</strong>, so the pipeline can show your average quote across the venues you are considering.</li>
  <li><strong>Contact and notes</strong> — who you spoke to, their email, and what they said about availability, catering, AV and terms.</li>
  <li><strong>Status</strong>, from shortlisted through to booked.</li>
</ul>
<p>Instead of asking "which venue quoted what?" in a team thread, everyone opens the same list.</p>

<h2>From booked venue to running event</h2>
<p>Once a room is chosen, keep it as a reusable record in <a href="/features/events/venue-management">venue management</a> — location, capacity, amenities and contacts — so the next event there starts pre-filled. If the venue has fixed seating, build its <a href="/features/events/event-floor-plans-seating">seat map</a> once and attach it to every event you hold there; if it is an exhibition hall, lay out the booths the same way.</p>

<h2>A sourcing workflow that works</h2>
<ol>
  <li>Search the city, set the radius, and scan the map.</li>
  <li>Shortlist five to ten candidates with rough capacity.</li>
  <li>Contact them and log each quote and the conversation in the lead's notes.</li>
  <li>Compare on capacity, quote and terms, and mark the winner as booked.</li>
  <li>Save it as a venue so the next event there is a two-minute setup.</li>
</ol>

<p>Structured proposals and instant booking with participating venues are on the roadmap. Today, Venue Sourcing is the search and the pipeline — the part that saves most of the time. It is part of the conference toolkit alongside <a href="/features/events/call-for-papers">call for papers</a> and the <a href="/features/events/conference-agenda-speakers">agenda builder</a>; see the <a href="/solutions/events/conference-event-software">conference software overview</a> for how they fit, or the <a href="/pricing">pricing page</a> for plans.</p>$c$
  where product = 'geiger-events' and page_type = 'feature' and slug = 'venue-sourcing';

update public.dash_seo_pages set
    content = $c$<p>At a festival gate or a busy conference door, the bottleneck isn't the decision to let someone in — it's the seconds spent lining up a camera on a screen. Tapping a wristband is faster than scanning a phone, and it works when a battery is dead or a screen is cracked. RFID and NFC access in Geiger Events lets attendees enter with a tap of a credential they wear, so a high-volume gate keeps moving.</p>

<h2>Tap to enter</h2>
<p>Instead of admitting attendees by scanning a QR, RFID and NFC entry admits them by tapping a physical credential — an RFID wristband, a card, or an NFC badge. You choose the medium that fits your event: a wristband for a multi-day festival, a card or NFC badge for a conference. Each credential maps to a real attendee on your list, so a tap checks the same person in that a scan would, and flows into the same <a href="/features/events/event-check-in-app">check-in</a> record.</p>

<h3>Encode with confidence</h3>
<p>Programming a batch of credentials is the part that goes wrong at scale, so encoding is built around verification. Export the attendee-to-ID map to program your devices, then upload the encoded file back and Geiger checks it against a computed checksum before the event — so you catch a mismatch in the office, not at the gate with a line building behind it. Turn checksum verification on and every batch is validated before it ever touches an attendee.</p>

<h2>Built for the parts QR can't reach</h2>
<p>Smart badges and RFID open up things a paper or phone ticket can't do well: fast re-entry across a multi-day pass, tap access to specific zones, and a credential that survives a weekend outdoors. Because each tap is tied to an attendee identity, entries still feed your <a href="/features/events/attendee-crm">attendee records</a> and real-time attendance the same way a scan does — you get the speed of a tap without giving up the data of a check-in.</p>

<h3>Alongside, not instead of</h3>
<p>RFID and NFC don't replace the rest of your door — they join it. The same event can admit some attendees by wristband tap and others by QR ticket or wallet pass, all against one list, so you're never locked into a single method. Turn it on for the events that need it and leave it off for the ones that don't, and switch it on per event from the check-in settings when it applies.</p>

<h3>One credential, less to carry</h3>
<p>A wristband or smart badge is also one fewer thing for an attendee to manage across a long event. There's no phone to keep charged, no email to keep handy, and nothing to re-download if a device resets — the credential is on their wrist or around their neck for the duration. For a multi-day pass, that durability is the difference between a smooth weekend and a re-issue desk with a line.</p>

<h2>Where it fits</h2>
<p>RFID, NFC, and smart badges are the high-throughput end of the on-site suite, sitting next to QR tickets, wallet passes, badge printing, and lead retrieval. For how the full toolkit works together, see the <a href="/features/events/event-check-in-app">check-in page</a>, and check what's included on each plan on the <a href="/pricing">pricing page</a>.</p>

<h2>Why it matters</h2>
<p>Every method of entry is really a trade between speed, resilience, and cost. QR is instant to issue; a tap is instant to read. For a gate moving thousands of people, or an outdoor event where phones die and screens fog, a physical credential that admits on contact — and that you've verified before the doors open — is what keeps the line short and the entrance calm.</p>$c$
  where product = 'geiger-events' and page_type = 'feature' and slug = 'rfid-nfc-access';

update public.dash_seo_pages set
    excerpt = $c$Run livestream, webinar and breakout rooms inside your event — bring your stream from YouTube Live, Zoom or RTMP, unlock rooms by purchase or membership, and transcribe recordings into captions.$c$,
    hero_subheading = $c$Livestream, webinar and breakout rooms with access tied to what attendees bought, live viewer counts, replays, and transcripts of every recording.$c$,
    content = $c$<p>Running the online side of an event usually means a video tool, a registration tool and a replay host, glued together with a spreadsheet of who is allowed in. Geiger Events keeps the rooms inside the event: you bring the stream you already use, and the event decides who can open it, tracks who is watching, and keeps the replay where attendees expect it.</p>

<h2>Three kinds of room</h2>
<h3>Livestream rooms</h3>
<p>For keynotes and main-stage sessions. Point the room at your stream — YouTube Live, Zoom, an RTMP ingest or a studio link — and give attendees the watch link they should open. Each room has a schedule: attendees can open it 15 minutes before start, and it closes at an end time or stays open until you end it. For hybrid events, add the physical location ("Hall B, Level 2") and internal notes for AV setup, backup streams and moderators. While live, the room shows how many people are watching and how many unique viewers it has had.</p>
<h3>Webinar rooms</h3>
<p>For talks with a sign-up. Require attendees to register before they can join, set a live-room link and an on-demand replay link, and track registered, watching and show rate — the share of registrants who actually turned up.</p>
<h3>Breakout rooms</h3>
<p>For small-group sessions split from a main session. Give each room a capacity, a facilitator and a prompt, then spread attendees across rooms automatically. Sibling rooms that split from the same session are assigned and timed together, and each room keeps a roster of who is in it.</p>

<h2>Access tied to what attendees hold</h2>
<p>Each room chooses how attendees unlock it: free, with a <a href="/features/events/memberships">membership</a>, by purchase, or as a rental. That means an all-access pass and a general pass can see different rooms, driven by the same <a href="/features/events/event-ticketing-payments">ticketing</a> as the in-person door, with no separate access list to maintain.</p>

<h2>Captions and transcripts</h2>
<p>Recordings in your library can be transcribed with Whisper: pick a recording, a model and a language, start the job, and download the finished transcript when it is ready. Use it for captions on replays, for accessibility requests, or to turn a talk into a written recap.</p>

<h2>Questions organisers ask</h2>
<h3>Does Geiger Events host the video itself?</h3>
<p>No — rooms carry the stream you run on the platform you already use, which means you keep your existing production setup and quality. Geiger Events handles access, scheduling, viewer tracking, replays and transcripts around it.</p>
<h3>Can a hybrid session have both a room and a stream?</h3>
<p>Yes. A livestream room holds the physical location and the stream together, and the session sits on the same <a href="/features/events/conference-agenda-speakers">agenda</a> as everything else.</p>

<h2>What changes for you</h2>
<p>The online audience stops being a second event. The same tickets unlock the rooms, the same attendee list shows who watched, and every recording can become a transcript. Explore the full <a href="/solutions/events/virtual-hybrid-events">virtual and hybrid events</a> overview, or see plans on the <a href="/pricing">pricing page</a>.</p>$c$
  where product = 'geiger-events' and page_type = 'feature' and slug = 'livestream-webinar-rooms';

update public.dash_seo_pages set
    content = $c$<p>You looked at a B2B event marketing platform because it promises the full operations stack — registration, a website builder, email campaigns, a mobile app, onsite check-in, badges, sponsors, analytics, and virtual delivery. It's genuinely capable. But the pricing model tells you who it's really for: a per-user plan with a minimum number of seats, billed annually, aimed at large event marketing teams. If you're a smaller team running a strong program, you end up committing to seats you won't fill and a yearly contract before your first event goes live.</p>

<h2>The mismatch smaller teams feel</h2>
<p>The tool isn't the problem — the shape of the deal is. First, <strong>seat minimums</strong>: pricing built around a required number of users assumes an org bigger than yours, so you pay for empty seats. Second, <strong>annual commitment</strong>: a year-long contract is a big first step when you want to prove the platform on one event. Third, <strong>enterprise-team assumptions</strong>: the workflows presume a dedicated event marketing function, so a lean team carries process weight designed for a larger one. You want the operational core — register, brand, program, check in, report — without the enterprise packaging around it.</p>

<h2>An alternative that charges for what you use</h2>
<p>Geiger Events delivers the parts of the stack a serious event actually depends on, priced in the open and sized for the team you have — not a seat count you're asked to hit.</p>

<h3>Registration and branded pages</h3>
<p>Stand up registration and a page that carries your brand, not a template's, with the <a href="/features/events/event-ticketing-payments">ticketing and payments</a> flow behind it — tiers, early-bird windows, and discount codes included, with free RSVPs and paid registration on the same path. Payments run on Stripe, the rails you already trust.</p>

<h3>Agenda and sponsors</h3>
<p>Program your sessions and speakers with the <a href="/features/events/conference-agenda-speakers">agenda builder and speaker pages</a>, and give partners real estate with <a href="/features/events/sponsors-exhibitors">sponsor and exhibitor pages</a> — the two surfaces a B2B event lives on, without buying a marketing suite to reach them.</p>

<h3>Check-in and analytics</h3>
<p>Run the door with the <a href="/features/events/event-check-in-app">check-in app</a> — QR scanning, offline-capable, live attendance — and watch registration, attendance, and check-in numbers in one organizer dashboard. That's the reporting that proves the event worked, without an enterprise analytics module you'll only half use.</p>

<h2>Pricing sized to your team, not a seat count</h2>
<p>The core difference is who the price is built for. Instead of a per-user plan with a seat minimum billed annually, our current pricing is published plainly on the <a href="/pricing">pricing page</a>, so a small team pays for what it runs. Compare it against the enterprise platform's own published plans — we'd rather you see both side by side than trust a claim. For a team that doesn't need enterprise seats, transparent pricing that scales down usually wins.</p>

<h2>When the enterprise platform fits better</h2>
<p>In fairness: if you're a large event marketing organization running many concurrent programs with a dedicated team, a platform built around unlimited events and enterprise onsite tooling — including smart-badge hardware — is designed for exactly that scale, and the seat model reflects it. Geiger Events is the alternative for the team a size or two down: capable enough for branded registration, agenda, sponsors, check-in, and analytics, without an enterprise seat minimum. As your program grows, our <a href="/solutions/events/conference-event-software">conference event software</a> grows with it.</p>

<h2>What changes when the price fits</h2>
<p>You commit to an event, not a year of empty seats. You keep the operational core — registration, branded pages, agenda, sponsors, check-in, analytics — and drop the enterprise packaging you were subsidizing. And a lean team runs a program that looks every bit as polished, on pricing it can actually read before signing. The full B2B suite is impressive; for most teams, paying only for what they use is the better deal.</p>

<blockquote>Built for teams that want registration, branded pages, agenda, sponsors, check-in, and analytics — without an enterprise seat minimum or an annual contract to get started.</blockquote>

<p>Compare the plans for yourself on the <a href="/pricing">pricing page</a>, or start building your first event today.</p>$c$
  where product = 'geiger-events' and page_type = 'solution' and slug = 'bizzabo-alternative';

update public.dash_seo_pages set
    hero_subheading = $c$Sell booths and sponsorship packages, map the floor, print badges on-site, and give exhibitors lead retrieval that proves their ROI.$c$,
    content = $c$<p>An expo is a marketplace you have to build from scratch every time. Exhibitors are buying booths and expecting a floor position, a package of benefits, and — above all — leads they can follow up on. Attendees need to register, get in the door fast, and find the booths worth their time. And you're in the middle, selling floor space, assigning locations, printing badges for a crowd, and fielding the question every exhibitor asks after the show: "so how many leads did I actually get?" Cobble this together from a booth-sales spreadsheet, a badge vendor, and paper lead forms, and the answer is always "let me get back to you."</p>

<h2>Why trade shows strain generic event tools</h2>
<p>Most event software is built around a stage and an audience, not a floor full of vendors. It has no concept of a booth, no way to package sponsorship tiers, and no lead capture for exhibitors. So the commercial heart of a trade show — selling space and proving ROI to the people who bought it — happens entirely outside the system, in documents and email, disconnected from your registration data.</p>

<h2>The floor and the door in one system</h2>
<p>Geiger Events handles both sides of an expo: the exhibitors buying and staffing booths, and the attendees registering and walking the floor — from the same source of truth.</p>

<h3>Booths and sponsorship packages</h3>
<p>Sell <a href="/features/events/sponsors-exhibitors">expo booths and sponsorship packages</a> as structured products, so every exhibitor knows exactly what they've purchased — booth size, placement, logo tier, benefits — and you have a clean record instead of a pile of custom quotes. A floor plan maps booths to positions, so assigning and reassigning space is a visual task, not a game of spreadsheet coordinates.</p>

<h3>Lead retrieval that proves ROI</h3>
<p>This is what exhibitors are really paying for. With <a href="/features/events/lead-retrieval">lead retrieval</a>, booth staff scan an attendee's badge to capture a qualified contact on the spot, and every exhibitor gets a real, exportable lead report. No paper forms, no lost cards, no "we'll follow up." When exhibitors can measure what they got, they come back next year — and renewals are the lifeblood of a recurring show.</p>

<h3>Registration and badges at expo scale</h3>
<p>Register attendees through proper <a href="/features/events/event-ticketing-payments">ticketing</a> with tiers, group registration, and discount codes, on Stripe payments with transparent low fees detailed on the <a href="/pricing">pricing page</a>. On show day, print name badges on-site with <a href="/features/events/badge-printing">badge printing</a> that reads straight from live registration data — including walk-ups who register at the desk — so the entrance line keeps moving and every badge carries the QR code exhibitors will scan.</p>

<h3>Check-in and live floor numbers</h3>
<p>The <a href="/features/events/event-check-in-app">check-in app</a> scans attendees in at entry and works offline when a convention-center network buckles under the crowd, giving you live headcount and, together with lead retrieval, an accurate picture of floor traffic. You can tell a sponsor how many people came through, not just how many registered.</p>

<h2>What changes when the marketplace is in the software</h2>
<p>Booth sales and sponsorship become tracked products instead of loose quotes. The floor plan replaces the coordinate spreadsheet. Badges print from live data instead of a stale export. And exhibitors leave with lead reports that make the renewal conversation easy. The commercial engine of your show — selling space and proving its value — finally lives in the same place as everything else.</p>

<blockquote>Built for expo and trade-show organizers who want booth and sponsorship sales, floor mapping, on-site badges, and exhibitor lead retrieval in one system.</blockquote>

<p>See how registration fees compare on the <a href="/pricing">pricing page</a>, or start building your expo today.</p>$c$
  where product = 'geiger-events' and page_type = 'solution' and slug = 'expo-trade-show-management';

update public.dash_seo_pages set
    hero_subheading = $c$Tiers that sell in order, a door without a line, scalper-proof tickets, and guest lists in one place.$c$,
    content = $c$<p>Promoting a night is a race against the clock. Tiers need to move in the right order, the door has to keep the line short when it matters most, and the guest list can't turn into a shouting match at the entrance. Meanwhile a chunk of your inventory ends up on resale profiles at triple the price, and the platform you're paying takes a cut you can't explain to your team. By the time the night starts, you've spent more energy on logistics than on the room.</p>

<h2>Where club nights get chaotic</h2>
<p>The pain is specific. Early-bird runs out and the next tier doesn't flip cleanly. Door sales pile up while one person hunts through a phone for names. Scalpers scoop the good tickets and your real crowd pays them, not you. And the guest list — comps, plus-ones, industry — lives in three group chats and a screenshot. Every one of those is a line at the door and a hit to the vibe.</p>

<h2>Built for the tempo of a night</h2>
<p>Geiger Events handles the parts of nightlife that break under pressure: tiered ticketing that moves in order, a fast door, controls that keep tickets with real fans, and a check-in flow that keeps the entrance moving.</p>

<h3>Tiers that sell in order</h3>
<p>Set up early-bird, GA, and later tiers with <a href="/features/events/event-ticketing-payments">ticketing and payments</a> powered by Stripe, so each price flips to the next as inventory sells — no manual switching at midnight. Add <a href="/features/events/discount-codes-promo">codes</a> for your promoters and lists. Fees are transparent and kept low so more of the door is yours; the numbers are on the <a href="/pricing">pricing page</a>, not hidden in checkout.</p>

<h3>Keep tickets with real fans</h3>
<p>Use <a href="/features/events/anti-scalping-resale">anti-scalping and controlled resale</a> so tickets don't disappear onto profit-driven resale profiles the minute they sell. Your crowd pays face value, and the value stays with the night instead of a scalper.</p>

<h3>A door that keeps the line short</h3>
<p>On the night, the <a href="/features/events/event-check-in-app">check-in app</a> scans QR tickets in a beat and works offline when the venue signal drops — so the entrance keeps moving even when the room is packed. Sell walk-ups at the door and take payment on the spot, and search a name in seconds when someone shows up without their ticket. Every scan updates a live headcount so you know your numbers as the room fills.</p>

<h3>Guest lists that aren't a group chat</h3>
<p>Comps, plus-ones, industry, and press live in one <a href="/features/events/attendee-crm">guest and contact list</a> instead of scattered screenshots. Everyone who buys or gets added is saved, so your regulars and VIPs are already there for the next night — a real audience you can invite back instead of rebuilding every week.</p>

<h2>The morning after does the work too</h2>
<p>The people who came are already in your CRM, ready for the next announcement. Message them the moment the next date drops over <a href="/features/events/event-email-sms-marketing">email and SMS</a>, and the first tier is half-sold before you've even posted.</p>

<h2>What changes</h2>
<p>The night stops fighting you. Tiers sell themselves in order, the door stays short, scalpers stop skimming your crowd, and the guest list is one clean list instead of five chats. You get to run the room, not the spreadsheet — and every night builds the audience for the next one.</p>

<blockquote>For clubs, promoters, and nightlife organizers who want fast tiers, a short door, scalper-proof tickets, and guest lists that finally live in one place.</blockquote>

<p>See how the fees compare on the <a href="/pricing">pricing page</a>, or set up your next night today.</p>$c$
  where product = 'geiger-events' and page_type = 'solution' and slug = 'nightlife-club-ticketing';

update public.dash_seo_pages set
    hero_subheading = $c$Tickets, donations, and memberships on one page, transparent low fees, and a supporter CRM you own.$c$,
    content = $c$<p>When you run events for a cause, every dollar has a job to do — and the tools in the middle keep taking a cut of it. You're selling gala tickets, taking donations at the door, and trying to turn one-time givers into recurring supporters, all while a platform quietly skims fees that could have gone to the mission. On top of that, the people who show up to your events are your most valuable supporters, and most tools hand you a payout report and forget them the next day.</p>

<h2>Where fundraising tools quietly cost you</h2>
<p>The friction is money and memory. Ticketing sites take fees you can't fully explain to a board, and every percentage point is program spend that didn't happen. Donations live in a different tool than tickets, so a supporter checks out twice. Memberships and recurring giving need yet another system. And your donor list — the single thing that determines next year's campaign — ends up scattered across exports instead of building into something you own.</p>

<h2>More of every dollar, and every supporter remembered</h2>
<p>Geiger Events puts tickets, donations, and memberships on one page, keeps fees transparent and low so more reaches the cause, and holds every supporter in a CRM that's yours.</p>

<h3>Tickets and donations, one checkout</h3>
<p>Sell tickets to a gala, a run, or a dinner and collect donations in the same flow through <a href="/features/events/event-ticketing-payments">ticketing and payments</a> powered by Stripe. Supporters give and register in one place instead of two. Fees are transparent and kept low — which for a nonprofit is the whole point — with the real numbers on the <a href="/pricing">pricing page</a> so you can show a board exactly what reaches the mission.</p>

<h3>Turn givers into members</h3>
<p>Offer <a href="/features/events/memberships">memberships</a> that unlock supporter pricing and access, so a one-time attendee becomes recurring support instead of a name you have to re-earn every campaign. Membership becomes a relationship, not a transaction.</p>

<h3>A page that carries the cause</h3>
<p>Build an event page that tells the story — cover media, the why, location and time — with the <a href="/features/events/event-page-builder">visual page builder</a>, on a clean URL you can put in an appeal email or a social post. It looks like your organization, not a generic checkout.</p>

<h3>A donor list you own</h3>
<p>Every attendee, donor, and member lands in your <a href="/features/events/attendee-crm">supporter CRM</a> — a real contact book you control, ready to segment for stewardship, invite to the next event, or thank. Reach them with appeals and reminders over <a href="/features/events/event-email-sms-marketing">email and SMS</a> so attendance holds and giving compounds.</p>

<h2>What changes</h2>
<p>The mission keeps more of what you raise, and your supporters stop slipping through the cracks between tools. Tickets and donations flow through one page, members give year-round, and your donor list becomes an asset that grows with every event instead of an export you lose. The overhead shrinks and the impact is easier to show.</p>

<blockquote>For nonprofits and fundraisers who want tickets, donations, and memberships on one page, transparent low fees so more reaches the cause, and a supporter CRM they own.</blockquote>

<p>See exactly what reaches your mission on the <a href="/pricing">pricing page</a>, or set up your first fundraising event today.</p>$c$
  where product = 'geiger-events' and page_type = 'solution' and slug = 'nonprofit-fundraising-events';

update public.dash_seo_pages set
    hero_subheading = $c$Unlimited ticket types, add-ons, tiers, and payment plans, plus a modern page builder, social discovery, and transparent low fees — independent of a big ecosystem.$c$,
    content = $c$<p>You chose a DIY ticketing tool because it let you build exactly the ticket setup you wanted — unlimited types, add-ons, checkout questions, tiered pricing, even payment plans — and scan people in at the door. All of that works. What nags is everything around it: the event page feels more like a ticket form than a brand, discovery flows through a large ticketing ecosystem rather than an audience of your own, and the fees on each ticket are one more line you're managing. You have the flexibility. You're just running it inside someone else's machine, on a page that doesn't feel like yours.</p>

<h2>What independent organizers actually want back</h2>
<p>The flexibility isn't the problem — the surroundings are. First, <strong>a form-like page</strong> — ticket options are rich, but the page carrying them doesn't represent you. Second, <strong>ecosystem dependence</strong> — reach and distribution route through a big platform's rails, not a following you control. Third, <strong>fees to manage</strong> — a per-ticket charge that's one more variable on every order. What you want is the same ticket power on your own page, feeding your own audience, at a cost you can read.</p>

<h2>An alternative with the same depth and your own front door</h2>
<p>Geiger Events matches the ticket flexibility you rely on and wraps it in a modern page, social discovery, and an audience that belongs to you — without tying you to a large ticketing ecosystem.</p>

<h3>The ticket flexibility, matched</h3>
<p>Everything you configured before has a home here. <a href="/features/events/event-ticketing-payments">Ticketing</a> supports multiple ticket types, tiers, early-bird timed windows, add-ons, discount codes, group orders, and checkout questions from one flow, with free and paid tickets side by side. Payment-plan-style flexibility for higher-priced tickets fits the same setup, so you're not giving up the granular control that made a DIY tool worth it.</p>

<h3>A page that looks like a brand, not a form</h3>
<p>Instead of a ticket form, build a real event page with cover media, a rich description, and a custom URL in the <a href="/features/events/event-page-builder">visual page builder</a>. The first thing a buyer sees is your event, presented your way — the page and the checkout finally match.</p>

<h3>Your own discovery and audience</h3>
<p>Rather than leaning on a large ecosystem for reach, you build your own. An <a href="/features/events/organizer-profiles-followers">organizer profile with followers</a> and social discovery mean people can find and follow you directly, and everyone who buys lands in your <a href="/features/events/attendee-crm">attendee CRM</a> as a contact you own. Your next on-sale starts with your list and your followers — reach you keep, not distribution you rent.</p>

<h3>Transparent, lower fees</h3>
<p>DIY ticketing tools typically add a per-ticket fee plus processing, and distribution through a larger network can come with its own economics on higher tiers. We keep fees low and state them plainly instead of printing a figure here that could go stale — the current specifics live on the <a href="/pricing">pricing page</a>, laid out with no surprises on the order summary. Payments run on Stripe, so a lower, clearer cost still means a trusted checkout.</p>

<h2>Independence without losing capability</h2>
<p>The move keeps the parts you built your events around — flexible tickets, add-ons, door scanning — and drops the parts that made it feel like someone else's platform. The <a href="/features/events/event-check-in-app">check-in app</a> scans QR tickets, works offline when venue Wi-Fi drops, supports door sales, and shows live attendance, so the door runs at least as smoothly as the tool you're leaving. For organizers running a series, reusable setup and a growing follower base mean each on-sale launches faster than the last.</p>

<h2>What changes when the stack is yours</h2>
<p>You keep the ticket flexibility that made a DIY tool worth choosing. You gain a page that looks like a brand, discovery and an audience you own instead of an ecosystem you depend on, and fees you can actually read. The flexibility was never in question — the surroundings were. This gives you the same power on your own front door.</p>

<blockquote>For independent organizers who want flexible ticketing and door scanning on their own branded page and audience, not inside a large ticketing ecosystem.</blockquote>

<p>Compare the fees for yourself on the <a href="/pricing">pricing page</a>, or start building your next event today.</p>$c$
  where product = 'geiger-events' and page_type = 'solution' and slug = 'universe-alternative';

update public.dash_seo_pages set
    excerpt = $c$Let exhibitors and sponsors scan attendee badges at their booths to capture leads, then hand off a clean, exportable contact list for follow-up.$c$,
    hero_heading = $c$Turn a badge scan into a captured lead$c$,
    hero_subheading = $c$Let exhibitors scan attendee badges to capture leads, then hand off a clean, exportable contact list for follow-up.$c$,
    content = $c$<p>The whole reason a company pays to exhibit is the conversation at the booth — and the contact that outlives it. If the only record of that conversation is a bowl of business cards and a rep's memory, the value leaks out the moment the event ends. Lead retrieval in Geiger Events turns a badge scan into a captured contact, so your exhibitors leave with a list they can actually follow up on.</p>

<h2>Scan a badge, capture a lead</h2>
<p>When an attendee stops by a booth, the exhibitor scans the QR on their badge or ticket and the attendee's details are captured as a lead — name, company, title, email, phone, and a note the rep can add on the spot. Because the scan reads the same code your <a href="/features/events/event-check-in-app">check-in and badges</a> already use, there's nothing extra to issue: every attendee is already scannable the instant they're admitted.</p>

<h3>Every lead attributed</h3>
<p>Each captured contact records which exhibitor collected it and which event it came from, so a single roster stays organized across a whole expo. As an organizer you can see leads across all events, filter down to one event, and search by attendee name, company, or email to find a specific contact — the raw material for handing each exhibitor exactly their own leads.</p>

<h2>A clean hand-off, not a shoebox</h2>
<p>The point of lead retrieval is the follow-up, and follow-up needs data that's ready to use. Every lead is exportable as a CSV with the full contact — name, company, title, email, phone, the capturing exhibitor, the event, and any notes — so you can pass a clean file to each sponsor the moment doors close, or feed it into their CRM. No transcribing business cards, no chasing reps for their stack, no guessing who talked to whom.</p>

<h3>Value your sponsors can see</h3>
<p>Lead retrieval is one of the most concrete things you can offer a sponsor, because it produces a number they care about: contacts captured. When you can show an exhibitor exactly how many qualified leads their booth pulled and hand them the list, renewing that sponsorship next year is a much easier conversation. Those same contacts also enrich your own <a href="/features/events/attendee-crm">attendee CRM</a>, so the event's networking becomes data you keep.</p>

<h2>Part of the on-site toolkit</h2>
<p>Lead retrieval works because it shares the same foundation as the rest of the door: QR tickets, wallet passes, badge printing, and check-in all reference one attendee list. A person is admitted once, wears one scannable badge, and every booth that scans it captures a lead against that same identity. Nothing is issued twice, and nothing has to be reconciled afterward.</p>

<p>For how the full on-site suite fits together, see the <a href="/features/events/event-check-in-app">check-in page</a>, and check what's included on each plan on the <a href="/pricing">pricing page</a>.</p>

<h2>Why it matters</h2>
<p>Exhibitors judge an event by the pipeline it produces. When lead capture is fast, attributed, and exportable, your sponsors walk away with something they can measure and act on — and an event that reliably delivers leads is an event exhibitors come back to. Turning the badge scan they already do into a captured contact is the difference between a booth that generated interest and a booth that generated a list.</p>$c$
  where product = 'geiger-events' and page_type = 'feature' and slug = 'lead-retrieval';

update public.dash_seo_pages set
    title = $c$Custom Domains & White-label Branding$c$,
    excerpt = $c$Host your event pages on your own domain with your own branding, so the whole experience looks like you — not like a platform borrowing your audience.$c$,
    hero_heading = $c$Put your events on your own domain$c$,
    hero_subheading = $c$Host event pages on your domain with your branding, so the whole experience looks like you — not a platform borrowing your audience.$c$,
    content = $c$<p>When your event pages live on someone else's domain under someone else's name, every visit is a small reminder that the relationship isn't really yours. For brands, agencies, and organizers building an audience, that borrowed identity has a cost: weaker trust, diluted branding, and a platform sitting between you and the people you're trying to reach. Custom domains and white-label branding put your event experience back under your own name.</p>

<h2>Your domain, your pages</h2>
<p>Serve your event pages from a domain you control, so the URL people see and share is yours. Attendees move from your marketing to your event page without ever leaving your brand, and the links you send look like they came from you — because they did.</p>

<h2>Branding that's yours end to end</h2>
<p>White-label branding carries your identity through the public experience, so the page an attendee lands on reads as an extension of your brand rather than a template with your logo dropped in. The <a href="/features/events/event-page-builder">page builder</a> already gives you control over design; a custom domain and white-labeling remove the last platform fingerprints around it.</p>

<h2>Consistency across every event</h2>
<p>For organizers running many events, a custom domain makes the whole catalog feel like one coherent presence instead of a scatter of platform-hosted links. It works hand in hand with your <a href="/features/events/organizer-event-page">organizer storefront</a>, so your audience finds and follows you at an address that's unmistakably yours.</p>

<h2>Runs at the workspace level</h2>
<p>Custom domains are managed in your workspace settings alongside team roles and the rest of your configuration, so setting one up is a workspace decision, applied across the events you publish. It's the finishing layer on an experience your <a href="/features/events/attendee-crm">audience</a> already trusts.</p>

<h2>What changes for you</h2>
<p>The platform disappears and your brand takes the whole stage. Attendees trust pages served from your own domain, your branding stays consistent from ad to checkout, and the audience you build is unmistakably yours. See how it fits your plan on the <a href="/pricing">pricing page</a>.</p>
<!-- expanded:2026-09 -->
<h2>Two ways to get your own address</h2>
<h3>Claim a subdomain</h3>
<p>The quickest option: choose a subdomain name — letters, numbers and hyphens — and your event pages are served from it instead of the default URL. No DNS changes needed.</p>
<h3>Point your own domain</h3>
<p>For a fully branded address such as <code>events.yourcompany.com</code>, add the domain in Settings → Custom Domains. Geiger Events shows you the DNS record to create: a CNAME pointing at the target it gives you, with the name, type and TTL spelled out and a button to copy the target. Add that record at your DNS provider.</p>

<h2>Verification and security</h2>
<p>Once the record is in place, Geiger Events verifies the domain and secures it with an SSL certificate. Each domain shows its status — <strong>Pending</strong> while it waits for DNS or SSL, <strong>Connected</strong> once it is verified and live, or <strong>Failed</strong> if the record is wrong — so you know exactly where setup stands. You can connect more than one domain and remove any you no longer use.</p>

<h2>Questions organisers ask</h2>
<h3>Why a subdomain rather than my root domain?</h3>
<p>Your root domain usually hosts your main website. A subdomain such as <code>events.</code> or <code>tickets.</code> keeps event pages on your brand without touching the site you already run.</p>
<h3>How long does verification take?</h3>
<p>It depends on how quickly your DNS provider publishes the record — often minutes, occasionally longer. The domain stays Pending until the record is visible and the certificate is issued.</p>
<h3>Does it change how the pages look?</h3>
<p>The address changes; the design comes from the <a href="/features/events/event-page-builder">page builder</a> and your <a href="/features/events/organizer-event-page">organiser page</a>. Together they keep the whole journey, from link to checkout, on your brand.</p>
$c$
  where product = 'geiger-events' and page_type = 'feature' and slug = 'custom-domains-branding';
