-- Correct remaining Events pages
--
-- Second pass over the Geiger Events feature/solution pages (checked against geiger-events on 2026-12-20).
-- Unpublishes pages whose feature doesn't exist yet, rewrites pages whose feature now works differently, and cuts false claims from the rest.
-- Each content update is guarded by the page's content hash and raises if the page was edited since.

-- @up
do $body$
begin
  update public.dash_seo_pages set
    excerpt = $c$Run a call for papers in your event's Workspace: authors submit through a branded portal, reviewers score blind with topic matching and conflict checks, and accepted papers move into sessions.$c$,
    hero_heading = $c$Run your call for papers in one place$c$,
    hero_subheading = $c$Authors submit through a branded portal, reviewers score blind with topic matching and conflict checks, and accepted papers move into sessions.$c$,
    content = $c$<p>A call for papers usually means a submission form, a spreadsheet of reviewers, an inbox of PDFs and a long night matching one to the other. Geiger Events runs it inside the event's Workspace, so submissions, reviews, decisions and the programme sit in one place, and authors and reviewers sign in to see only their part.</p>
<h2>Start from the research conference template</h2>
<p>Install the Research conference template in the event's Workspace and you get lists for people, papers, reviews, topics, sessions, rooms and attendance, with the stages a paper moves through: submitted, under review, accepted, rejected or withdrawn. Change any field, add your own questions, or build the process from scratch.</p>
<h2>A portal for authors and reviewers</h2>
<p>People outside your team use an event-branded portal. They sign in with a six-digit code sent to their email, and roles decide what each person sees and edits: authors work on their own papers, reviewers see only the papers assigned to them. The rules are enforced in the database, so nobody can open a record their role doesn't allow.</p>
<h2>Blind review, with conflicts kept apart</h2>
<p>Match reviewers to papers by topic, keep conflicts of interest away from the papers they affect, and hide author names so scoring stays blind. Each review records ratings for originality, quality and relevance, a recommendation, comments for the authors and confidential comments for the committee.</p>
<h2>Decide, notify and schedule</h2>
<p>Stage rules decide when a paper can move on, and automations can email authors when it does. Accepted papers link to a session with a room, a chair and a time, and you can publish the programme in the portal.</p>
<h2>Certificates of presentation</h2>
<p>Generate a certificate PDF for each presenter from their record. Every certificate carries a code anyone can check on a public page; see <a href="/features/events/certificates-ceu">certificates</a>.</p>
<h2>What it doesn't do yet</h2>
<p>The Workspace programme is separate from the Agenda Builder, so accepted papers don't appear in the agenda grid on their own.</p>
<p>See the <a href="/solutions/events/conference-event-software">conference software overview</a> for how it fits with ticketing, check-in and the agenda, or the <a href="/pricing">pricing page</a> for plans.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'feature' and slug = 'call-for-papers' and md5(content) = '36218c66ff84de8323ba29ae3c1acd42';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'call-for-papers'; end if;

  update public.dash_seo_pages set
    title = $c$Certificates & CEU Records$c$,
    excerpt = $c$Generate certificates of attendance or presentation as PDFs from your Workspace records, track credits with your own fields, and let anyone verify a certificate with its code.$c$,
    hero_heading = $c$Certificates anyone can check$c$,
    hero_subheading = $c$Generate certificate PDFs from your attendance and presenter records, and let anyone verify them with a code.$c$,
    content = $c$<p>A certificate is only worth something if it's accurate and if someone can check it. Geiger Events builds certificates from the records you already keep for the event and gives each one a code that anyone can verify, so you aren't filling in a template by hand and nobody has to email you to confirm one is real.</p>
<h2>Built from your records</h2>
<p>In the event's Workspace, design a PDF document from blocks bound to a record's fields: the person's name, the session they attended or presented, dates, hours and your logo. Generate it for one record or up to 50 at a time, and the PDF is saved on each record.</p>
<h2>A code anyone can check</h2>
<p>Each certificate gets a unique code and a QR code. Anyone can open the public verification page, with no sign-in, to confirm who it was issued to and for what.</p>
<h2>Send them automatically</h2>
<p>An automation can make the document and email the person a private link to their PDF, for example when their attendance is marked complete or their paper is marked presented.</p>
<h2>Tracking credits</h2>
<p>Record session attendance in a Workspace list, fed by check-in if you like, and total hours or credits with fields and formulas you define. Geiger Events doesn't come with any accrediting body's rules built in, so you set the criteria your programme needs.</p>
<p>For a full research or professional conference flow, see <a href="/features/events/call-for-papers">call for papers</a> and the <a href="/solutions/events/conference-event-software">conference software overview</a>.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'feature' and slug = 'certificates-ceu' and md5(content) = 'b1de6ff6f9bcfa6ddfb8a542b7e65286';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'certificates-ceu'; end if;

  update public.dash_seo_pages set
    excerpt = $c$Automate your event's back office in the Workspace: run steps when records change, on a schedule or from an incoming webhook — update records, send emails, make documents, call webhooks or run code.$c$,
    hero_heading = $c$Automate the event's back office$c$,
    hero_subheading = $c$Triggers, stage rules, approvals, emails, documents, webhooks and code steps on the lists you build in the event's Workspace.$c$,
    content = $c$<p>Every event has a back office: applications to approve, people to email when something changes, documents to produce and other systems to keep in step. Geiger Events lets you automate that work on the lists you build in the event's Workspace, instead of doing it by hand or paying someone to build a custom backend.</p>
<h2>Triggers</h2>
<ul><li>A record is created, changed or moves to a new stage</li><li>A date field is reached, or a schedule comes round</li><li>Someone checks in at the event</li><li>Another system calls the automation's own webhook address</li></ul>
<h2>Steps</h2>
<ul><li>Update records or create new ones</li><li>Send an email from a template, with a private link to a PDF</li><li>Make a document such as a certificate</li><li>Call an outside webhook, signed with your workspace secret</li><li>Run a short JavaScript step in a sandbox</li></ul>
<h2>Rules and approvals</h2>
<p>Stage rules say which moves are allowed and which fields must be filled before a record can enter a stage, and they hold for staff, portal users, automations and the API alike. Approvals pause a record until the right person signs off.</p>
<h2>Safe to rely on</h2>
<p>Every run is logged. Failed steps are retried three times, retries never apply twice, and an automation that keeps triggering itself is stopped after three levels. Instant triggers run straight away; delays and schedules run on the next activity or the daily maintenance pass, so they can be up to a day late.</p>
<h2>What it doesn't do yet</h2>
<p>Automations work on Workspace lists. They don't yet send reminder or marketing emails to every ticket buyer of an event.</p>
<p>To connect other systems, see <a href="/features/events/api-webhooks">API and webhooks</a>.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'feature' and slug = 'event-automation' and md5(content) = 'c7dcccbd02e04c109d29f4da5c536f99';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'event-automation'; end if;

  update public.dash_seo_pages set
    excerpt = $c$Read events, orders, attendees and check-ins with scoped API keys, record check-ins from your own devices, receive signed webhooks, and manage events from Claude or ChatGPT through the MCP server.$c$,
    hero_heading = $c$Connect your events to the rest of your stack$c$,
    hero_subheading = $c$A REST API for events, orders, attendees and check-ins, signed webhooks for orders, registrations and check-ins, and an MCP server for AI assistants.$c$,
    content = $c$<p>Event data is most useful when it reaches the systems your team already works in: the CRM, the finance tool, the badge vendor. Geiger Events has a REST API, webhooks and an MCP server, so you can connect it without exporting CSVs.</p>
<h2>REST API</h2>
<p>Create an API key under Settings → API &amp; Webhooks and give it only the scopes it needs. The API lives at https://geiger.studio/events/api/v1 and covers:</p>
<ul><li>Events: list them, or fetch one</li><li>Orders: list by event, status or last update, with pagination, or fetch one</li><li>Attendees and check-ins: list them</li><li>Check-ins: record a check-in from your own scanner or kiosk</li><li>Workspace lists: read and write the records in an event's Workspace</li></ul>
<h2>Webhooks</h2>
<p>Subscribe an endpoint to order.created, order.paid, order.refunded, order.cancelled, registration.created, registration.cancelled and checkin.created. Every delivery is signed so you can check it came from Geiger Events. Event webhooks are sent in a daily batch for now, so use the API when you need data sooner.</p>
<p>Workspace automations can also call your endpoint the moment a record changes, and accept incoming webhooks of their own; see <a href="/features/events/event-automation">automation</a>.</p>
<h2>MCP server</h2>
<p>Geiger Events has an MCP server, so once you sign in and allow access, Claude or another MCP client can list your events, orders and registrations, create, update and publish events, and approve or decline registrations.</p>
<p>See plans on the <a href="/pricing">pricing page</a>.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'feature' and slug = 'api-webhooks' and md5(content) = '43b7a0e6a310367b7bd70a61b24ec7e3';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'api-webhooks'; end if;

  update public.dash_seo_pages set
    excerpt = $c$Sell your shows with no platform fee on top of the ticket price, money paid into your own Stripe account, tiers and waves, door sales and offline check-in.$c$,
    hero_heading = $c$The DICE alternative for promoters who sell their own shows$c$,
    hero_subheading = $c$No fee on top of your fans' tickets, payouts to your own Stripe account, tiers that sell in order, and a fast door.$c$,
    content = $c$<p>A music-ticketing app gives promoters a slick fan experience and a marketplace full of buyers. It also adds a service fee on top of every ticket, holds your money until after the show, and keeps the fans inside its own app. If you bring your own crowd, you can keep more of each night by selling it yourself.</p>
<h2>How the money differs</h2>
<p>On DICE's US self sign-up terms, fans pay a 13% service fee on top of your face value, payouts arrive within five business days after the event, and up to 5% can be held for six months against chargebacks. Geiger Events adds no platform fee: fans pay your ticket price, the only per-ticket cost is Stripe's processing fee, and the money lands in your own Stripe account as you sell.</p>
<h2>Tiers that sell in order</h2>
<p>Split a ticket into waves that open on a date or as soon as the previous one sells out, run early-bird windows, and add codes for your promoters. Sell tables and seats on a map for rooms that need them. See <a href="/features/events/event-ticketing-payments">ticketing</a>.</p>
<h2>A door that keeps moving</h2>
<p>The <a href="/features/events/event-check-in-app">check-in app</a> scans QR tickets, keeps working offline when the venue signal drops, records walk-up sales (cash, or card on your own reader), and shows a live headcount.</p>
<h2>Fans you can reach again</h2>
<p>Everyone who buys lands in your contact book, so the next show starts with the list from the last one.</p>
<h2>When DICE fits better</h2>
<p>DICE brings a fan app and marketplace discovery, plus in-app ticket activation and a waiting list for sold-out shows. Geiger Events doesn't have a marketplace, an anti-scalping resale system or a fan app yet; it suits promoters who already have an audience and want to keep the fee and the data.</p>
<p>Compare the numbers in the <a href="/tools/dice-fee-calculator">DICE fee calculator</a> or on the <a href="/pricing">pricing page</a>.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'solution' and slug = 'dice-alternative' and md5(content) = '4ab8dc57a1b946652ab3bef098b78127';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'dice-alternative'; end if;

  update public.dash_seo_pages set
    excerpt = $c$Sell nights with no platform fee on top of the ticket price, tiers and waves, tables on a map, door sales and offline check-in, paid into your own Stripe account.$c$,
    hero_heading = $c$The Posh alternative for promoters who want to keep the fee$c$,
    hero_subheading = $c$No fee on top of the ticket price, deep ticket tiers, door sales and offline check-in, with the money in your own Stripe account.$c$,
    content = $c$<p>A social ticketing app is great at the part before the night: a page people share, a feed of what's on and a guest list everyone can see. It also adds a buyer fee to every ticket. When your nights sell on your own name, you can drop that fee and keep the operation tight.</p>
<h2>How the money differs</h2>
<p>Posh adds 10% + $0.99 to each paid ticket on top of the price, and instant payouts cost 5%. Geiger Events adds no platform fee: buyers pay your ticket price, the only per-ticket cost is Stripe's processing fee, and the money is charged on your own Stripe account and paid out on Stripe's schedule.</p>
<h2>Ticketing for how nights really sell</h2>
<p>Run early-bird windows and waves that open as the last one sells out, give promoters their own codes, sell tables and seats on a map, and add extras like bottle packages as add-ons. See <a href="/features/events/event-ticketing-payments">ticketing</a>.</p>
<h2>A fast door</h2>
<p>The <a href="/features/events/event-check-in-app">check-in app</a> scans QR tickets, keeps working offline when the signal is weak, records walk-up sales, and shows a live headcount as the room fills.</p>
<h2>Your crowd, your list</h2>
<p>Everyone who buys lands in your contact book, and your events page lists every night you have on, so the next date starts with the people who came to the last one.</p>
<h2>When Posh fits better</h2>
<p>Posh has a consumer app and feed that can bring new buyers, and a public guest list for social proof. Geiger Events has no discovery feed or public guest list yet; it suits promoters who already fill their rooms and want to keep the fee.</p>
<p>Compare the numbers in the <a href="/tools/posh-fee-calculator">Posh fee calculator</a> or on the <a href="/pricing">pricing page</a>.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'solution' and slug = 'posh-alternative' and md5(content) = '45445929b9918a3b33c20d4e26f89960';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'posh-alternative'; end if;

  update public.dash_seo_pages set
    excerpt = $c$Scan QR tickets with a fast check-in app that works offline — plus door sales, kiosk self check-in, multi-gate zones, name search, staff roles and real-time attendance.$c$,
    hero_subheading = $c$Scan QR tickets, sell at the door, run kiosks and multiple gates, look attendees up by name, and watch attendance in real time.$c$,
    content = $c$<p>The door is where all your planning meets a line of real people. A slow or unreliable check-in turns a great event into a bad first impression before anyone's through the entrance. Geiger Events gives you an on-site operation built for speed: scan a ticket, admit the guest, and keep the line moving — even when the venue Wi-Fi gives out.</p>

<h2>Fast, reliable check-in</h2>
<p>Every confirmed attendee carries a QR ticket. Point the check-in app at it, and they're admitted in a beat. The app is built for the door — big targets, instant feedback, and a clear signal when a ticket is valid, already used, or not on the list.</p>

<h3>QR tickets</h3>
<p>Every ticket carries a QR code in the buyer's email and their portal, so there's nothing to print and nothing to dig through an inbox for. The same ticket that came out of checkout is the one they scan at the door — no separate step, no reissuing.</p>

<h3>Offline check-in</h3>
<p>Venue internet is unpredictable. The app keeps working when the connection drops, checking people in against a local copy and syncing back up once you're online again. Your line never stops because a router did.</p>

<h2>Every kind of entrance</h2>
<h3>Self check-in and kiosk mode</h3>
<p>Set up a device in kiosk mode and let attendees check themselves in — they scan or search, confirm, and walk through, which clears your staff to handle the exceptions. Perfect for a busy entrance where a queue of manual scans would back up.</p>

<h3>Door sales</h3>
<p>Not everyone buys ahead. Sell tickets right at the entrance with door sales, and the walk-up becomes a checked-in attendee in the same flow — counted, ticketed, and added to your numbers instantly.</p>

<h3>Name-search lookup</h3>
<p>When someone can't find their ticket, don't hold up the line. Search by name, confirm them, and check them in by hand. It's the escape hatch that keeps a lost phone or a flat battery from becoming a five-minute standoff.</p>

<h2>Built for teams and big venues</h2>
<h3>Multi-gate and zones</h3>
<p>Run several entrances at once and control access to specific areas with zones — a VIP section, a backstage door, a paid workshop room. Each gate scans independently, and the system knows who's allowed where, so access matches what people actually bought.</p>

<h3>Staff scanning roles</h3>
<p>Give each team member the right access. Assign scanning roles so door staff can check people in without touching your settings, sales, or attendee data. Everyone gets exactly the tool they need for their post and nothing they don't.</p>

<h2>See the room in real time</h2>
<p>Watch attendance update live as people arrive. Real-time attendance tells you how many are in, how fast they're coming through, and when the rush is hitting — so you can move staff to a backed-up gate or start on time with confidence.</p>

<h2>One system from ticket to door</h2>
<p>Because check-in runs on the same event as your registration, tickets, and contacts, there's no import the morning of and no separate scanner app to configure. A person <a href="/features/events/event-registration-rsvp">registers</a>, gets a ticket, shows up, and scans in — and their attendance lands right back on their record in your <a href="/features/events/attendee-crm">attendee CRM</a>. Every gate, every walk-up sale, and every manual lookup stays in sync automatically.</p>

<p>Whether you're running a single door for fifty people or a dozen gates across a festival ground, the on-site tools scale to fit: fast scans, offline resilience, self-service kiosks, door sales, and a live count you can actually trust. The door stops being the scary part of the day.</p>

<p>It also means your day-of staff can be anyone you trust with a phone, not a specialist. The app is simple enough to hand to a volunteer five minutes before doors, with a scanning role that limits them to exactly what they need. Fewer trained hands required, fewer things that can go wrong, and a faster line for everyone waiting to get in.</p>

<p>When the event ends, nothing has to be reconciled. Every scan, walk-up sale, and manual lookup already lives on the same records your reports read from, so your final headcount is done the moment the last person walks in — no clipboard to transcribe, no two systems to reconcile.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'feature' and slug = 'event-check-in-app' and md5(content) = '52c830c69d5a887d2831734dd230a25c';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'event-check-in-app'; end if;

  update public.dash_seo_pages set
    excerpt = $c$Build a public event page with cover media, a rich description, location and date, drag-and-drop blocks, themes and saved layouts — then publish it public or keep it private.$c$,
    hero_subheading = $c$Cover media, rich descriptions, drag-and-drop blocks, themes and saved layouts — with registration, ticketing and check-in built in.$c$,
    content = $c$<p>Your event page is the first thing an attendee sees and the last thing standing between interest and a ticket. It should look like it belongs to you, load fast, and answer every question before someone has to ask. Geiger Events gives you a visual builder to make that page — no designer, no separate website tool, no code — and it connects straight to the rest of your event, from registration to the door.</p>

<h2>Everything a great event page needs</h2>
<p>Start with the essentials and layer on the rest. Add cover media, write a rich description with formatting, and set the location, date, and start and end times. The page keeps the practical details front and center so an attendee can decide in seconds whether they're in.</p>

<h3>Cover media and rich description</h3>
<p>Lead with a cover image or video, then tell the full story underneath — agenda, what's included, who it's for, how to get there. The description editor supports headings, lists, and emphasis so a long event reads cleanly instead of as a wall of text.</p>

<h3>Location, date, and time</h3>
<p>Set a venue and the exact schedule, and the page presents them clearly with a map and the local time. Pull a saved venue and the location fills itself in, so the same address you use across events stays consistent.</p>

<h2>Design it without touching code</h2>
<p>The builder is block-based. Add, reorder, and remove sections — hero, description, schedule, location, and more — by arranging blocks on the page instead of editing markup. Every change previews live, so you shape the layout the way you want and see it exactly as your audience will.</p>

<h3>Themes and page design</h3>
<p>Control the look with theme controls: colors, typography, and spacing that carry your brand across the whole page. Set it once and the page reads as yours rather than as a generic template, whether it's a warm community meetup or a sharp corporate summit.</p>

<h3>Layouts to start fast</h3>
<p>Don't start from a blank canvas. Start from a page mode or a layout you saved, adjust the copy and theme, and you have a polished page in minutes. Reuse the same structure across events so your pages stay recognizable and on-brand from one to the next.</p>

<h2>Visibility</h2>
<p>When you're ready, publish it public for anyone to find, or keep it private and share the link only with the people you invite — useful for members-only nights, internal events, or a soft launch before you announce.</p>

<h3>Public or private, your call</h3>
<p>Visibility is a switch, not a rebuild. Keep an event unlisted while you finalize details, then flip it public the moment you're ready to sell. Private pages still work end to end for the people who have the link, so nothing about the experience changes — only who can reach it.</p>

<h2>Connected to the rest of your event</h2>
<p>A page in isolation is just a poster. Here it's the front door to a working system. Wire in <a href="/features/events/event-registration-rsvp">registration and RSVP</a> so attendees sign up right on the page, or attach <a href="/features/events/event-ticketing-payments">ticketing</a> so they can buy without leaving. Everyone who signs up flows into your <a href="/features/events/attendee-crm">attendee CRM</a>.</p>

<h2>One page, from first draft to sold out</h2>
<p>Because the page, the registration form, the ticket checkout, and the attendee list are all one product, you never stitch tools together or copy data between them. You build the page, publish it, share the link, and watch sign-ups arrive — then use the same event to run check-in at the door. It's the difference between a marketing page that looks nice and an event page that does the work.</p>

<p>Whether you're announcing a single workshop or a whole season, the builder scales with you: quick when you need speed, fully custom when the event deserves it. Start simple, publish, and refine as you go — you can keep editing a live page and your changes appear the moment you save, so you're never locked into the first version.</p>

<p>And because the page reflects your live event, the details stay honest on their own. Change a date, add a ticket type, or hit capacity, and the page keeps pace without a second edit. That's what separates a real event page from a static poster you have to remember to update: it's connected to the thing it's selling.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'feature' and slug = 'event-page-builder' and md5(content) = '843a32bd2644bb9aa429c79e34ca5dce';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'event-page-builder'; end if;

  update public.dash_seo_pages set
    excerpt = $c$Collect RSVPs with custom registration forms, capacity limits with an overbook buffer, waitlists, approval gates, dietary and accessibility questions and group registration.$c$,
    hero_subheading = $c$Custom forms, capacity limits, waitlists, approval gates, dietary and accessibility questions and group registration — all in one flow.$c$,
    content = $c$<p>Registration is where an interested visitor becomes a confirmed attendee — and where most of your operational headaches start if the form is dumb. Geiger Events gives you a registration and RSVP flow you can shape to the event: ask exactly what you need, cap the numbers and gate who gets in.</p>

<h2>RSVPs and custom registration forms</h2>
<p>Turn on RSVPs for a free event or build a full registration form for something more involved. Add the fields you actually need — name, contact, and any custom questions — and drop them onto the form without touching code. A quick meetup can be a one-tap yes; a workshop or conference can collect everything you need to run the day.</p>


<h3>Dietary and accessibility questions</h3>
<p>Capture dietary needs and accessibility requirements right in the form so you can plan catering and access before the day, not scramble the morning of. The answers land with the attendee's record, so your team sees them wherever they're working.</p>

<h2>Control who gets in, and how many</h2>
<p>Set a capacity limit and the form stops taking sign-ups once you're full — no oversold room, no awkward turn-aways at the door. Combine it with the other gates below to run everything from an open community night to a tightly managed private event.</p>

<h3>Approval gates</h3>
<p>Require approval before a registration is confirmed. Review each request and approve or decline, so an invite-only dinner, a members' session, or a vetted professional event only admits the people you actually want. Applicants know they're pending until you decide.</p>

<h3>A waitlist you control</h3>
<p>When you hit capacity, keep a waitlist of people who still want in and promote them yourself when a place opens, instead of losing them to a "sold out" wall. You keep the demand you'd otherwise lose.</p>

<h2>Make sign-up effortless for attendees</h2>
<h3>Group registration</h3>
<p>Let one buyer register a whole group in one order. One person handles the sign-up for their friends, team, or family, and every attendee still gets their own ticket and is counted individually — which keeps your capacity and check-in accurate.</p>

<h3>Confirmation page</h3>
<p>The moment someone registers, they land on a confirmation page that tells them what happens next — the details, what to bring, how to add it to their calendar. It's the reassurance that turns a form submission into a committed attendee, and it's the natural handoff to their ticket.</p>

<h2>Registration that feeds the whole event</h2>
<p>Every registration flows straight into the rest of your workspace. Sign-ups become contacts in your <a href="/features/events/attendee-crm">attendee CRM</a>, so your guest list builds itself. Paid events connect registration to <a href="/features/events/event-ticketing-payments">ticketing and checkout</a>, and confirmed attendees get a QR ticket ready for <a href="/features/events/event-check-in-app">check-in</a> at the door. Paid orders get a confirmation email with the ticket automatically, and none of it requires re-entering a single name.</p>

<h2>One form, built for your event</h2>
<p>Because registration lives inside the same event as your page, tickets, and attendee list, there's no export, no import, no reconciling two systems the night before. You design the questions, set the limits and gates, publish, and let sign-ups roll in. Whether you're taking a hundred free RSVPs or vetting a small paid cohort, the flow bends to the event instead of forcing the event to bend to it.</p>

<p>Start simple with an open RSVP, then add capacity, approval, and custom questions as the event grows. The registration form is never a dead end — it's the on-ramp to everything else you run in Geiger Events.</p>

<p>And because the form is part of the event rather than a separate signup tool, the answers you collect stay useful long after the sign-up. A dietary note reaches your catering plan, an accessibility request reaches your team, and an approved applicant becomes a ticketed attendee — each without anyone retyping a thing. The work you put into the form pays off at every step that follows.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'feature' and slug = 'event-registration-rsvp' and md5(content) = '41506a9f034d51ecc9bd4cc2abf3946a';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'event-registration-rsvp'; end if;

  update public.dash_seo_pages set
    excerpt = $c$Sell tickets online with tiers, early-bird pricing, ticket waves, discount codes, bundles, add-ons and time slots — plus reserved seating usually locked inside enterprise suites.$c$,
    hero_subheading = $c$The full ticketing lifecycle — tiers, early-bird, waves, discounts and payouts — plus reserved seating, with no platform fee on tickets.$c$,
    content = $c$<p>Selling tickets should be the easy part of running a paid event, but most platforms make you choose: a simple tool that stops at flat-price tickets, or an enterprise suite that charges like one. Geiger Events covers the full ticketing lifecycle — how you price, how you sell, how you get paid, and how you handle the messy parts afterward — with transparent, creator-friendly fees.</p>

<h2>Flexible ticket types for any event</h2>
<p>Create free tickets, paid tickets, and any number of <a href="/features/events/reserved-seating">tiers</a> — General, VIP, Platinum — grouped and ordered the way you want. Bundle several ticket types together for a package price, or add on extras like a workshop or dinner. Whether it's a five-dollar class or a multi-day conference with a VIP track, you model it once and it just works.</p>

<h3>Timed and early-bird sales</h3>
<p>Reward the first buyers with early-bird pricing that closes on a date, then moves to standard pricing automatically. Schedule when tickets go on sale and when they stop, so a launch runs on its own.</p>

<h2>Sell more with smart pricing</h2>
<h3>Discount codes and coupons</h3>
<p>Generate <a href="/features/events/discount-codes-promo">promo codes</a> for sponsors, partners, or a social push. The discount applies at checkout — no spreadsheets, no manual math.</p>

<h3>Group purchasing and access-code tickets</h3>
<p>Offer group rates for teams buying together, and gate private tickets behind an access code so only the people you invite can buy them.</p>

<h3>Ticket waves</h3>
<p>Split a ticket into waves that open now, on a date, or as soon as the previous wave sells out, so the price steps up as the event fills — enforced at checkout, not by hand.</p>

<h2>Get paid, your way</h2>
<p>Accept cards and digital wallets through a checkout that feels native on any device, powered by Stripe. Each event sells in one currency — US dollars, euros or pounds — and every order is paid in full at checkout.</p>

<h3>Payouts and receipts</h3>
<p>Ticket money is charged on your own Stripe account and paid out on Stripe's schedule, and buyers find their tickets and receipts in their portal. Geiger Events doesn't calculate sales tax or VAT yet. For exactly how fees work, see the <a href="/pricing">pricing page</a>.</p>

<h2>Handle the messy parts automatically</h2>
<p>Buyers can request a refund from their portal, and marking an order refunded puts its seats back on sale; you return the money from your Stripe dashboard. Every order, attendee, and payment status lives on one dashboard, so you always know who's coming and what you've earned without exporting a CSV.</p>

<h2>Protect your event</h2>
<p><a href="/features/events/reserved-seating">Reserved seating</a> lets attendees pick their exact seat at purchase, ideal for theaters, clubs, and banquet rooms, with no enterprise add-on.</p>

<h2>Transparent, lower fees</h2>
<p>The whole point is that you keep more of every sale. Fees are simple, shown clearly to both organizer and buyer, and lower than platforms like Eventbrite for the small paid events most organizers actually run. See the current numbers and a fee comparison on the <a href="/pricing">pricing page</a>.</p>

<p>Ticketing works hand in hand with registration, check-in and your <a href="/features/events/attendee-crm">attendee CRM</a>, so a buyer flows from checkout to the door to your contact book without a seam.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'feature' and slug = 'event-ticketing-payments' and md5(content) = '413eef8c1bf24f1ad73078abae90ec2a';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'event-ticketing-payments'; end if;

  update public.dash_seo_pages set
    content = $c$<p>At a conference, an expo, or any event where people need to find each other, the badge is the handshake. It tells a room who someone is before they say a word. Geiger Events builds badge printing into check-in, so you design the badge once and print it for every attendee on the day — no separate design tool, no exported spreadsheet handed to a print vendor, no reconciling two lists.</p>

<h2>Design the badge, then print the room</h2>
<p>Start from a template — a classic full badge, a compact strip, a QR-forward layout, or a VIP style — then fine-tune what appears on it. Toggle the attendee's name, their company or role, a ticket code, and a QR code on or off, add an event-name header, and set an accent color for the band across the top. A live preview shows exactly what will come out of the printer, using real attendee data, so what you see is what prints.</p>

<h3>Pulled from your real attendee list</h3>
<p>Badges aren't typed by hand. Pick one of your upcoming events and the badge sheet is built from the people actually registered for it, straight from your <a href="/features/events/attendee-crm">attendee records</a>. Print the whole set as a sheet or a PDF, and every badge carries that attendee's name, company, and code with no manual entry. Need the underlying data for a third-party printer or a check? Export it as a CSV in a click.</p>

<h2>Printed at the door, not weeks ahead</h2>
<p>Pre-printing badges means guessing your final headcount and eating the waste when plans change. On-site printing flips that: because the badge sheet reads your live list, walk-ups and last-minute registrations get a badge too, and no-shows don't leave a pile of unused cards. The same event that admits attendees through <a href="/features/events/event-check-in-app">check-in</a> can hand them a badge in the same moment.</p>

<h3>One preset per audience</h3>
<p>A speaker badge, a sponsor badge, and a general-admission badge often need to look different. Because layout is driven by simple toggles and a template, you can produce distinct looks without redesigning from scratch — turn the company line on for exhibitors, lead with the QR for scannable networking, or strip a VIP badge down to just the name.</p>

<h2>Part of a complete on-site suite</h2>
<p>Badge printing is one piece of how Geiger handles the door. It sits alongside QR tickets, the check-in app and name-search lookup, all reading the same attendee list, so a person can be admitted, printed and counted in a single pass.</p>

<p>Everything you print is tied to a real registration, so the badge always reflects the attendee's actual ticket type and details. See how the full on-site toolkit fits together on the <a href="/features/events/event-check-in-app">check-in page</a>, and what's included per plan on the <a href="/pricing">pricing page</a>.</p>

<h2>Why it matters</h2>
<p>Badges are one of those on-site jobs that quietly consume a morning if the tooling is wrong — mismatched lists, a printer that won't talk to your spreadsheet, a stack of badges for people who never showed. Building printing on top of your live attendee data removes the reconciliation entirely: the list is the list, the design is set, and the printer just runs.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'feature' and slug = 'badge-printing' and md5(content) = '92f7a7b71a32a6a062319e8b4775a3ad';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'badge-printing'; end if;

  update public.dash_seo_pages set
    excerpt = $c$Build a multi-track conference agenda on a track-by-time grid, feature speakers, and check people into individual sessions — all in one place.$c$,
    hero_subheading = $c$A multi-track agenda builder, speaker profiles and session-level check-in — all in one workspace.$c$,
    content = $c$<p>A conference lives or dies by its schedule. When you're juggling parallel tracks, dozens of speakers, and rooms that turn over every 45 minutes, the agenda is the single hardest thing to keep straight — and the thing attendees look at most. Geiger Events gives you a proper agenda builder with drag-to-reschedule and double-booking warnings, and speakers you feature on the event page.</p>

<h2>Build the schedule, track by track</h2>
<p>The agenda builder is where you sequence the whole event. Each session carries its own track, room, day, start and end time, and assigned speaker, so a multi-track program with several stages running at once stays organized instead of turning into a spreadsheet nobody trusts. Sessions move through their own statuses — draft while you're still shaping the lineup, scheduled once a slot is locked — and the stats bar shows how many sessions are confirmed, how many tracks run in parallel, and how many rooms are in use at a glance.</p>

<h3>Rooms, tracks, and timing that hold together</h3>
<p>Because room and time live on every session, you can see where two things collide before your attendees do. Give a keynote the main stage, split the afternoon into engineering and product tracks, and keep the whole thing readable from one screen. When plans shift — and they always do — you edit the session, not five different documents.</p>

<h2>Speaker profiles that stay in sync</h2>
<p>Every presenter gets a speaker record: name, title, company, bio, topics, headshot, and links to their social profiles and personal site. Track each speaker through their own pipeline — invited, confirmed, and beyond — so you always know who's actually locked in. Mark your marquee names as featured to highlight them on public speaker listings, and connect each speaker to the sessions they're presenting so the agenda and the speaker page never disagree.</p>

<p>Speaker sourcing usually starts earlier, with an open call. For research and professional conferences, the <a href="/features/events/call-for-papers">call for papers</a> runs submissions and blind review in the event's Workspace.</p>


<h2>Check people into individual sessions</h2>
<p>For accredited programs, popular breakouts, or simply knowing which talks drew a crowd, session check-in records attendance at the session level, not just the front door. Scan attendees into a specific room and you get a real count of who was there. It works alongside event-wide <a href="/features/events/event-check-in-app">check-in and on-site operations</a>, so the door and the sessions share one attendee list.</p>

<h3>Why session-level data matters</h3>
<p>Knowing that four hundred people walked through the door tells you the event happened. Knowing which sessions filled the room, which speakers packed the house, and who sat through the workshop tells you what to do next year. Session check-in turns your agenda into a measurement tool.</p>

<h2>One system, from planning to stage</h2>
<p>The agenda, the speakers and the session scans all read from the same records, so there's no export-and-reconcile step. Add <a href="/features/events/sponsors-exhibitors">sponsors and exhibitors</a> and you have the core of a full conference in one workspace. For the bigger picture — expo floors, housing, virtual rooms, and more — see how it all fits together for <a href="/solutions/events/conference-event-software">conferences and summits</a>.</p>

<p>Whether you're running a single-track community meetup or a several-hundred-session summit, the agenda builder scales to fit, and it feels the same to your attendees either way.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'feature' and slug = 'conference-agenda-speakers' and md5(content) = 'a9a92226772fa444f4a97d5088444828';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'conference-agenda-speakers'; end if;

  update public.dash_seo_pages set
    excerpt = $c$The Event Wall is your public storefront — a branded page that lists all your events at one address, where fans can follow you.$c$,
    hero_subheading = $c$The Event Wall lists everything you run at one address, styled to your brand — and lets fans follow you by leaving their email.$c$,
    content = $c$<p>Individual event pages sell one event. But people don't follow one event — they follow you. The Event Wall is your organizer storefront: a single public page that lists everything you have on, at an address you choose, where fans can follow you by leaving their email. It is the front door to your whole calendar, not just tonight's show.</p>

<h2>One page for everything you run</h2>
<p>Your Event Wall lives at a shareable address — <em>/w/your-slug</em> — and pulls in your upcoming events into a clean, browsable grid. Attendees land once and see the full picture: what's next, what's featured, and how to grab a ticket. Instead of scattering links to a dozen separate event pages, you hand out one link that always shows your current lineup.</p>

<h3>Upcoming, past, and featured</h3>
<p>The wall can lead with the events you want front and center — a spotlight for your biggest date, featured cards for the rest — and order them by date or by what's newest. Show upcoming events by default, or let visitors browse past ones. Each card carries the essentials: date and time, venue and city, and a price cue, linking straight through to the event to buy.</p>

<h2>Make it look like you</h2>
<p>The wall is designed, not generic. Choose a theme and accent, set the content width, pick how many columns the grid uses, and choose between classic cards or image-forward overlay cards. Add a logo, a banner with your title and tagline, and a footer. Left-aligned or centered, spotlight or grid — the layout bends to your brand so the page reads as yours the moment someone arrives.</p>

<h3>Your own address</h3>
<p>Choose the page's slug so it sits at an address you can say out loud and print on a flyer. It is the link that goes in your bio, your emails, and your posts — one stable home for everyone who wants to know what you're doing next.</p>

<h2>Turn visitors into followers</h2>
<p>The wall is more than a listing; it is a subscription. Visitors can follow your organizer profile right from the page, so when you announce your next event they hear about it without you buying an ad. Every event you promote quietly grows an audience that comes back on its own — the compounding advantage of owning your storefront instead of renting attention.</p>

<h2>Where the wall fits</h2>
<p>Each event on the wall is a full <a href="/features/events/event-page-builder">event page</a> with its own <a href="/features/events/event-ticketing-payments">ticketing</a> and checkout, and everyone who buys or follows flows into your <a href="/features/events/attendee-crm">attendee CRM</a>. The wall is the layer above them all — the branded index that ties your individual events into a recognizable presence. Set it up once and it keeps itself current as you add and finish events.</p>

<p>For organizers building something ongoing — a venue, a promoter brand, a community, a creator practice — the Event Wall is the difference between a series of transactions and an actual following. It costs nothing extra to publish; see the <a href="/pricing">pricing page</a> for how plans work. Give people one place to find you, one reason to follow, and every future event starts with a warmer audience.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'feature' and slug = 'organizer-event-page' and md5(content) = 'a51d18ec0dc8a206c7eeebbbb3505626';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'organizer-event-page'; end if;

  update public.dash_seo_pages set
    excerpt = $c$Manage sponsors and their tiers, publish a sponsorship page that lists open spots and takes enquiries, sell expo booths from a hall plan, and capture exhibitor leads with NFC smart badges.$c$,
    hero_subheading = $c$Manage sponsors and their tiers, list open spots on a sponsorship page, sell expo booths from a hall plan, and capture exhibitor leads with NFC smart badges.$c$,
    content = $c$<p>Sponsors and exhibitors fund the event, but they're usually managed in a mess of spreadsheets, slide decks, and email threads. Who's confirmed at which tier? Which booths are still open? Did the exhibitor actually get the leads they paid for? Geiger Events pulls the whole commercial side of your event into one workspace, so you can sell packages, assign the floor, capture leads, and show sponsors what they got.</p>

<h2>Sponsors and their tiers</h2>
<p>Every sponsor gets a record with their tier, committed amount, primary contact, website, logo, and the specific benefits they receive. Track each one through its own pipeline — from prospect to confirmed — so you always know what's signed versus still in conversation. The stats bar rolls up how many sponsors are confirmed, total sponsorship committed, and how many sit at your top tier, which turns "how's sponsorship going?" into a number you can answer instantly.</p>

<h3>Reusable sponsorship packages</h3>
<p>Instead of describing what a Gold sponsorship includes over and over, build it once. Sponsorship packages are reusable tiers with a price, a set number of available slots, and the benefits each one carries. Track slots sold against slots available so you know when a tier is nearly gone, and see the total value of your inventory if everything sells. For how pricing and fees work across the platform, see the <a href="/pricing">pricing page</a>.</p>

<h2>Assign the expo floor</h2>
<p>Expo booths give you the exhibitor floor as a set of records — each booth with its hall or zone, size, assigned exhibitor, and price. Move a booth from available to occupied as it's booked, filter by size, and see occupancy and revenue from occupied booths at a glance. When you're laying out the physical space, booths connect to your floor plans so the map and the roster describe the same room.</p>

<h3>Sponsor rooms and expo presence</h3>
<p>Beyond the physical floor, sponsors and exhibitors can host their own space at the event — a place to meet attendees, share materials, and run their presence. These sponsor-facing rooms are part of the virtual and hybrid experience; see how they fit alongside session streaming on our <a href="/solutions/events/virtual-hybrid-events">virtual and hybrid events</a> page.</p>

<h2>Capture the leads exhibitors came for</h2>
<p>The whole reason a company exhibits is to leave with leads. <a href="/features/events/lead-retrieval">Lead retrieval</a> lets exhibitors capture attendee contacts on the floor by tapping attendees' NFC smart badges at their booth, instead of collecting business cards in a fishbowl.</p>

<p>Because lead capture runs on the same smart badges you use for entry, there's no separate app for attendees to install and no duplicate data to reconcile.</p>

<h2>Show sponsors their return</h2>
<p>A renewed sponsor is worth more than a new one, and renewals come from proof. That's the difference between a hopeful renewal email and a data-backed conversation.</p>

<h2>The commercial side, in one workspace</h2>
<p>Sponsors, booths and leads all read from the same records, so the money side of your event stops living in scattered files. List the spots, sell the booths, set up each exhibitor's lead point and hand them their leads — without switching tools between each step. It sits right next to your <a href="/features/events/conference-agenda-speakers">agenda and speakers</a> as part of a complete conference, and scales from a single sponsored meetup to a full trade show floor.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'feature' and slug = 'sponsors-exhibitors' and md5(content) = 'da18797b33c911cfeb462ee2dae66ae6';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'sponsors-exhibitors'; end if;

  update public.dash_seo_pages set
    excerpt = $c$Run a recurring community with beautiful event pages, free and paid tickets, a contact book of everyone who came, and check-in that actually works on the door.$c$,
    hero_subheading = $c$Beautiful pages, free and paid tickets, a contact book that fills your next event, and check-in that works on the door.$c$,
    content = $c$<p>You run a community — a meetup, a run club, a creator circle, a local music night — and the events are the easy part. The hard part is everything around them: chasing RSVPs across group chats, rebuilding the same event page every month, guessing how many people will actually show, and starting from zero every time because last month's attendees have no reason to come back. Most tools are either a bare RSVP link with no memory of your regulars, or an enterprise suite priced for a conference team you don't have.</p>

<h2>What breaks when you're growing a recurring community</h2>
<p>The friction compounds. A one-off RSVP form doesn't know who came last time, so you can't tell your regulars about the next one. Free tools stop where paid tickets begin, so the moment you want to cover venue costs you're bolting on a second platform. And the day-of scramble — a printed list, a volunteer squinting at names — undercuts the polish of everything you built before it.</p>

<h2>A home base for the whole community, not just one event</h2>
<p>Geiger Events treats your community as the thing that persists and each event as an instance of it. You get an events page people can follow, a contact book that remembers everyone who has ever attended, and event templates so the next one is quicker to set up.</p>

<h3>Pages worth sharing</h3>
<p>Build an event page with cover media, a rich description, and location and time using the visual page builder. Save page layouts you like and reuse them, and group your regular events into a series that shares its defaults.</p>

<h3>Free and paid, from the same place</h3>
<p>Collect RSVPs for free gatherings and sell tickets when you need to cover a room, all through one <a href="/features/events/event-registration-rsvp">registration flow</a>. When you charge, you get proper <a href="/features/events/event-ticketing-payments">ticketing</a> — tiers, early-bird, discount codes — without switching tools. Fees are transparent and kept low; the exact numbers live on the <a href="/pricing">pricing page</a>.</p>

<h3>Momentum that carries to the next event</h3>
<p>An organizer profile lets people follow you, so your audience compounds instead of resetting. Everyone who registers lands in your <a href="/features/events/attendee-crm">attendee CRM</a>, ready to be segmented and invited again.</p>

<h3>Reach people where they are</h3>

<h2>The door, handled</h2>
<p>On the day, the <a href="/features/events/event-check-in-app">check-in app</a> scans QR tickets, works offline when the venue Wi-Fi doesn't, and shows real-time attendance so you know your numbers as the room fills. No printed list, no bottleneck at the entrance.</p>

<h2>What changes once you adopt it</h2>
<p>Your community stops living in scattered threads and starts compounding. Each event is faster to launch than the last, your contact book remembers your regulars, paid events are as easy as free ones, and the door runs itself. You spend your time on the part that matters — the actual gathering — instead of the logistics around it.</p>

<blockquote>Built for creators, communities, and local organizers who want beautiful pages, fast ticketing, and social momentum without enterprise pricing.</blockquote>

<p>See how the fees compare on the <a href="/pricing">pricing page</a>, or start building your first community event today.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'solution' and slug = 'community-event-platform' and md5(content) = '6d157097be917d39f5db2aa93b66fb5e';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'community-event-platform'; end if;

  update public.dash_seo_pages set
    content = $c$<p>A conference is a dozen events stacked into one, and every layer needs its own tooling. There's the multi-track agenda that changes weekly. The speakers who need bios collected, sessions assigned, and reminders sent. The sponsors expecting logo placement and lead capture. The hundreds or thousands of registrations flowing through tiers and discount codes. And the registration desk on day one, where a slow badge line becomes the first impression of the whole show. Most teams stitch this together from a registration tool, a spreadsheet for the agenda, an email chain with speakers, and a badge vendor who needs your data in their format by Tuesday.</p>

<h2>Where the conference stack falls apart</h2>
<p>The seams are where things break. Your registration numbers live in one system and your badge file in another, so the on-site list is always slightly stale. Speaker changes never make it to the printed program. Sponsors ask for a lead report you can only assemble by hand after the show. Every disconnect is manual reconciliation, and manual reconciliation at conference scale is where mistakes and long nights come from.</p>

<h2>One platform from call-for-papers to closing session</h2>
<p>Geiger Events keeps the whole conference in a single system, so the agenda, the people, the registrations, and the door all read from the same source of truth.</p>

<h3>Agenda and speakers that stay in sync</h3>
<p>Build a multi-track program with the <a href="/features/events/conference-agenda-speakers">agenda builder</a>, assign speakers to sessions, and collect submissions through a call-for-papers portal so proposals, bios, and headshots arrive structured instead of scattered across email. When a session moves, it moves everywhere — the public agenda, attendee schedules, and session check-in all update together.</p>

<h3>Sponsors and exhibitors, managed not chased</h3>
<p>Manage <a href="/features/events/sponsors-exhibitors">sponsors and exhibitors</a> with sponsorship packages, expo booths, and a floor plan, so every partner knows what they've bought and where they'll be. Exhibitors capture qualified contacts with <a href="/features/events/lead-retrieval">lead retrieval</a>, and you hand them a real report instead of a shoebox of business cards.</p>

<h3>Registration built for volume</h3>
<p>Sell passes at scale through proper <a href="/features/events/event-ticketing-payments">ticketing</a> — early-bird windows, tiered passes, group registration, access codes, and discount codes — with payments on Stripe and transparent, low fees detailed on the <a href="/pricing">pricing page</a>. Registration forms collect the dietary, accessibility, and session-preference details you'll actually need on-site.</p>

<h3>Badges and the registration desk</h3>
<p>On day one, print name badges on-site with <a href="/features/events/badge-printing">badge printing</a> that reads straight from your live registration data — no export, no vendor round-trip, no stale list. Attendees who register at the door get a badge the same way. The line moves, and the first thing people feel about your conference is that it's organized.</p>

<h3>Session check-in and attendance</h3>
<p>Scan attendees into individual sessions with the <a href="/features/events/event-check-in-app">check-in app</a> so you know real attendance per track, enforce room capacity, and give sponsors and speakers accurate numbers. It works offline when a packed ballroom kills the Wi-Fi, and shows live counts as rooms fill. Certificates of attendance or presentation are generated from your records, with a code anyone can check; see <a href="/features/events/certificates-ceu">certificates</a>.</p>

<h2>What one system changes</h2>
<p>The registration desk runs off the same data as the marketing site. Speaker and agenda changes propagate instead of stranding a printed program. Sponsors get lead reports without you assembling them by hand. And you spend the weeks before the show refining the program instead of reconciling four tools that don't talk to each other. A conference has enough moving parts on its own — the software shouldn't add more.</p>

<blockquote>Built for conference, summit, and trade-event teams who want the agenda, speakers, sponsors, registration, badges, and session check-in reading from one source of truth.</blockquote>

<p>See how registration fees compare on the <a href="/pricing">pricing page</a>, or start planning your conference today.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'solution' and slug = 'conference-event-software' and md5(content) = '51b2821775e4659e4146361fcefbe489';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'conference-event-software'; end if;

  update public.dash_seo_pages set
    excerpt = $c$Run field-marketing events on-brand and on-process — registration, team roles, on-site check-in, event reporting, and an API and webhooks for your CRM and marketing stack.$c$,
    hero_subheading = $c$Branded registration, team roles, reliable check-in, event reporting, and an API your CRM can read attendance from.$c$,
    content = $c$<p>Corporate and B2B events carry expectations a consumer ticket link never has to meet. The event page has to look like it came from your brand, not a generic marketplace. Multiple people on the team need access, but not all the same access. The data can't die in the platform — it has to flow into your CRM and marketing automation so sales can follow up and marketing can attribute pipeline. And when leadership asks what the event returned, "we sold some tickets" is not an answer. Field-marketing teams end up bolting a consumer event tool onto their real systems with a spreadsheet and a prayer.</p>

<h2>Where consumer event tools fail a B2B team</h2>
<p>The gaps are structural. The pages are branded for the platform, not for you. There's one login for a whole team, so access is all-or-nothing. And the data is a walled garden — you can export a CSV, but there's no clean, ongoing path into your CRM or data warehouse, which means attendance never becomes pipeline without manual re-keying. For a team measured on sourced and influenced revenue, that last gap is the whole game.</p>

<h2>Built to fit into a company, not around one event</h2>
<p>Geiger Events gives field-marketing and corporate teams the branding, controls, and data plumbing that make an event part of the go-to-market motion instead of a detour from it.</p>

<h3>On-brand pages and registration</h3>
<p>Build registration pages that look like your company with the event page builder — your look, your content — and collect exactly the qualifying details you need. Free RSVP events, paid summits, and invite-only executive roundtables all run from the same flow, on Stripe payments with transparent low fees detailed on the <a href="/pricing">pricing page</a>.</p>

<h3>Team roles and controlled access</h3>
<p>A real team needs real permissions. Assign team members roles so the person running the door doesn't have billing access and the agency partner sees only what they should. Everyone works in the same workspace with the access appropriate to their job, instead of sharing one password.</p>

<h3>Check-in and reliable attendance data</h3>
<p>On-site, the <a href="/features/events/event-check-in-app">check-in app</a> scans attendees in, works offline when venue Wi-Fi fails, and shows live attendance — so your attended-versus-registered numbers are accurate, not estimated. That distinction matters when attendance is the metric that becomes a lead score.</p>

<h3>Reporting and an API that feeds your stack</h3>
<p>See tickets sold, revenue and check-ins on each event's overview, then send them where they belong: the <a href="/features/events/api-webhooks">REST API</a> lets your systems read events, orders, attendees and check-ins, and webhooks deliver order, registration and check-in events in a daily batch. Every attendee also lands in the attendee CRM as a segmentable record you can carry into the next event.</p>

<h2>What changes when the event fits your systems</h2>
<p>Pages carry your brand instead of a platform's. Access matches roles instead of being all-or-nothing. And attendance data reaches your CRM through the API instead of a CSV someone re-keys at midnight. The event stops being a silo bolted onto your go-to-market stack and becomes a native part of it — which is the only way a field-marketing program scales past a handful of events a year.</p>

<blockquote>Built for corporate and B2B field-marketing teams who need branded pages, team roles, reliable check-in, and an API that turns attendance into CRM pipeline.</blockquote>

<p>See how pricing works on the <a href="/pricing">pricing page</a>, or start building your next field event today.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'solution' and slug = 'corporate-b2b-events' and md5(content) = 'ada258149d2aabc891bf4a4c02f77612';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'corporate-b2b-events'; end if;

  update public.dash_seo_pages set
    content = $c$<p>You built an audience one post at a time, and now you want to bring them into a room — a workshop, a listening session, a paid drop, a late-night thing. But the tools for that feel like they were made for someone else. A generic ticketing site slaps its own brand on your event and skims a chunk you can't explain to anyone. A free RSVP link looks like a spreadsheet and forgets your people the moment the night ends. And nothing you use connects the event back to the audience you already have.</p>

<h2>The gap between having a following and filling a room</h2>
<p>The problem isn't reach — you have that. It's that every event starts from scratch. The people who came to the last thing aren't saved anywhere useful, so you re-announce to the void and hope. The checkout page looks nothing like the rest of your work, so the momentum you built dies at the payment step. And when you finally do sell tickets, the fees are a black box that eats into work you priced carefully.</p>

<h2>A setup that looks like you and pays like it should</h2>
<p>Geiger Events gives independent creators a page worth sharing, ticketing that keeps more of the money in your pocket, and an audience that compounds instead of resetting after every event.</p>

<h3>A page that matches your work</h3>
<p>Build an event page with your own cover media, a real description, and location and time using the visual page builder. It looks like something you made, not a form you filled out — so sharing it feels on-brand instead of off. Run the same drop again and again?</p>

<h3>Ticketing that respects the price you set</h3>
<p>Sell tickets — general admission, early-bird tiers, limited drops — through proper <a href="/features/events/event-ticketing-payments">ticketing and payments</a>, powered by Stripe so money lands where it should. Fees are transparent and kept low, which matters when you're the one who priced the work; the real numbers live on the <a href="/pricing">pricing page</a> instead of buried in a checkout. Add <a href="/features/events/discount-codes-promo">discount codes</a> for your close circle, collaborators, or an early list.</p>

<h3>An audience that carries to the next event</h3>
<p>An organizer profile lets people follow you, so the audience you build at one event is already there for the next. Everyone who buys or RSVPs lands in your <a href="/features/events/attendee-crm">attendee CRM</a> — a real contact list you own, ready to invite again, segment, or reward. You stop renting your audience from an algorithm every single time.</p>


<h2>The door, without the awkwardness</h2>
<p>On the night, scan QR tickets from your phone with the <a href="/features/events/event-check-in-app">check-in app</a>. It works offline when the venue Wi-Fi doesn't, so there's no fumbling at the entrance and no printed list — just a quick scan and a real count of who's actually in.</p>

<h2>What changes</h2>
<p>Your events stop feeling like a side quest bolted onto your work and start feeling like part of it. The page looks like you, the money makes sense, and the people who show up become an audience you can invite back — instead of strangers you have to find again next time.</p>

<blockquote>For creators who want beautiful pages, ticketing that keeps more of the money, and a following that shows up again — without enterprise pricing or someone else's brand on your night.</blockquote>

<p>Compare the fees on the <a href="/pricing">pricing page</a>, or build your first event page today.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'solution' and slug = 'creator-events' and md5(content) = 'fd832b11b93ff7059603972f02738d38';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'creator-events'; end if;

  update public.dash_seo_pages set
    hero_subheading = $c$Keep more of every sale with no platform fee, put your event on a page that looks like yours, and build a contact list of your own — instead of feeding a marketplace.$c$,
    content = $c$<p>You picked a big-name ticketing platform because it was the obvious default, and it got you selling. But somewhere between the fee line on every order and the event page that looks exactly like ten thousand others, it started to feel like you were building someone else's business. The fees are hard to predict and take a bite you feel on every ticket. The page carries the platform's brand more than yours. And the audience you worked to build isn't really yours — it's the marketplace's, rented back to you one event at a time.</p>

<h2>The three costs organizers actually feel</h2>
<p>The frustration usually comes down to three things. First, <strong>fees</strong> — opaque, layered, and higher than you'd like, eating margin you'd rather keep or pass to attendees. Second, <strong>generic pages</strong> — a templated listing that makes your event look like every other listing, when the page is often the first impression a buyer gets. Third, <strong>a borrowed audience</strong> — your attendees flow into a directory, not a relationship you own, so every event starts closer to zero than it should.</p>

<h2>An alternative that treats it like your business</h2>
<p>Geiger Events is built on the opposite premise: the event, the page, the fees, and the audience should all work in your favor.</p>

<h3>Transparent, lower fees</h3>
<p>Fees are kept low and stated plainly, so you can see what you'll pay and keep more of every sale. We don't publish a number here that could go stale — the current, specific pricing lives on the <a href="/pricing">pricing page</a>, laid out so there are no surprises on the order summary. Payments run on Stripe, the same trusted rails you already know, so lower cost doesn't mean a sketchier checkout.</p>

<h3>Pages that look like yours</h3>
<p>Build an event page with real cover media and a rich description using the visual page builder — a page that represents your brand instead of a marketplace's template. The first impression a buyer gets is your event, not a directory listing surrounded by competitors.</p>

<h3>Ticketing with real depth</h3>
<p>Underneath the nicer page is <a href="/features/events/event-ticketing-payments">ticketing</a> that does the serious work: tiers, early-bird windows, discount codes, group orders, and access codes. Free RSVPs and paid tickets run from the same flow, so you're not bolting a second tool on the moment you start charging.</p>

<h3>An audience you actually own</h3>
<p>This is the real difference. Everyone who registers lands in your <a href="/features/events/attendee-crm">attendee CRM</a> as a contact you own, and an organizer profile lets people follow you directly. Instead of renting reach from a marketplace each time, you build a contact book that carries from one event to the next. Over a year of events, an owned audience compounds; a borrowed one resets.</p>

<h2>Switching without losing a step</h2>
<p>The move is easier than it looks because the fundamentals are familiar — sell tickets, scan people in — just with more of the value staying on your side. The <a href="/features/events/event-check-in-app">check-in app</a> scans QR tickets, works offline when venue Wi-Fi drops, and shows live attendance, so the door runs at least as smoothly as what you're leaving. For organizers who run a series, a growing contact book and event templates mean each new date launches faster than the last.</p>

<h2>What changes when you own the stack</h2>
<p>You keep more of every sale because fees are lower and legible. Your events look like your brand because the page is yours. And your audience compounds because contacts and followers belong to you, not a directory you pay to appear in. The default was convenient, but convenient was quietly building someone else's asset. This builds yours.</p>

<blockquote>Built for organizers leaving a marketplace who want lower, transparent fees, pages that look like their brand, and an audience they actually own.</blockquote>

<p>Compare the fees for yourself on the <a href="/pricing">pricing page</a>, or start building your first event today.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'solution' and slug = 'eventbrite-alternative' and md5(content) = 'e4f24c39940b2aea55a6ab14204a5c5b';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'eventbrite-alternative'; end if;

  update public.dash_seo_pages set
    content = $c$<p>A festival is a hundred small operations pretending to be one event. Weekend passes, day tickets, camping add-ons, and VIP all have to sell without stepping on each other. Thousands of people arrive at once across several gates, and your scanners need to keep up when the field has no signal. And underneath it all is one number you cannot get wrong — capacity — because oversell it and you have a safety problem, undersell it and you left money on the table.</p>

<h2>Why multi-day events overwhelm normal tools</h2>
<p>Single-event ticketing buckles here. It can't cleanly model a weekend pass alongside single days and add-ons. It assumes one entrance, not a main gate plus camping plus a VIP zone. It falls over the moment the connection drops in a field. And it treats capacity as a soft cap instead of a hard limit you're accountable for. Every one of those gaps turns into a queue, a radio call, or a spreadsheet reconciliation at 2am.</p>

<h2>Ticketing that scales to a field</h2>
<p>Geiger Events is built for the shape of a multi-day event: layered tiers and bundles, many gates and zones, check-in that survives no signal, and capacity you actually control.</p>

<h3>Tiers, bundles, and passes</h3>
<p>Model weekend passes, day tickets, camping, and VIP as distinct tiers and bundles through <a href="/features/events/event-ticketing-payments">ticketing and payments</a>, powered by Stripe. Move early-bird into later pricing automatically, and split tickets into waves so tiers step up as they sell. Fees are transparent and kept low across your whole run — the numbers are on the <a href="/pricing">pricing page</a>, not hidden in a per-ticket line.</p>

<h3>Many gates, many zones</h3>
<p>Scan thousands of arrivals across multiple entrances at once with the <a href="/features/events/event-check-in-app">check-in app</a> and multi-gate, multi-zone control — so a weekend pass opens the right areas and a day ticket doesn't. Staff on every gate see the same live picture instead of running separate lists.</p>

<h3>Offline when the field has no bars</h3>
<p>The check-in app works offline and syncs when it reconnects, so a dead zone at the back gate never stops the line. Scanning keeps working whether or not the signal does — the single most important thing a festival gate needs.</p>

<h3>Capacity you can defend</h3>
<p>Hold each ticket type and the overall event to a hard number, with real-time attendance updating as people flow through the gates. You always know how many are inside, per zone and overall, so capacity is a fact on a screen — not a guess on a radio.</p>

<h2>After the gates close</h2>
<p>Every attendee lands in your <a href="/features/events/attendee-crm">attendee CRM</a>, so next year's on-sale starts with a real audience instead of a cold post. See sales and check-ins on each event's overview and live occupancy by zone at the gates, then plan the next edition on numbers, not memory.</p>

<h2>What changes</h2>
<p>The festival stops feeling like a stack of tools duct-taped together. Passes and add-ons sell without conflict, every gate reads from the same live count, offline stops being a crisis, and capacity is something you hold rather than hope for. The weekend runs on a system instead of on radios and adrenaline.</p>

<blockquote>For festivals and multi-day organizers who need layered tiers, multi-gate and zoned entry, offline check-in, and capacity control that holds under real crowds.</blockquote>

<p>See how the fees work across a full run on the <a href="/pricing">pricing page</a>, or start building your festival today.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'solution' and slug = 'festival-ticketing' and md5(content) = 'efd02683e36bf6684581f9735d03abf6';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'festival-ticketing'; end if;

  update public.dash_seo_pages set
    excerpt = $c$Put up a simple paid event or free RSVP in minutes and turn one-time attendees into repeat customers with a contact list you own.$c$,
    hero_subheading = $c$Simple paid events and RSVPs, a page that looks like your business, and a customer list you own.$c$,
    content = $c$<p>You run a business, not an events team — but events are how you fill slow nights, launch something new, and give regulars a reason to come back. The trouble is that setting one up feels out of proportion to the payoff. The ticketing sites are built for arena tours, the free tools look unprofessional next to your storefront, and none of them help with the part that actually matters to a local business: getting the same people to come back next time. So you run one event, it goes fine, and then everyone you gathered disappears.</p>

<h2>Why events feel like too much work for a small business</h2>
<p>The tools are the wrong size. Enterprise ticketing is overkill and priced like it. A bare RSVP form doesn't look like your brand and forgets everyone the second it's over. And there's no thread connecting the people who came tonight to your next event — the one lever that turns events from a one-off into a habit for your regulars.</p>

<h2>Right-sized events that bring people back</h2>
<p>Geiger Events is quick to set up, looks like your business, and — most importantly for a local shop — turns the people who show up into a list you can invite again.</p>

<h3>Live in minutes, looks professional</h3>
<p>Take free RSVPs or sell paid spots with a simple <a href="/features/events/event-registration-rsvp">registration flow</a>, on a page you build in minutes with the <a href="/features/events/event-page-builder">visual page builder</a>. It carries your name and looks like part of your storefront, not a generic form — so sharing it on your socials or in the shop feels on-brand.</p>

<h3>Charge when it's paid, cleanly</h3>
<p>When the class, tasting, or dinner is paid, collect it through <a href="/features/events/event-ticketing-payments">ticketing and payments</a> powered by Stripe — no second tool, no complexity you don't need. Fees are transparent and kept low, which matters on a small margin; the numbers are on the <a href="/pricing">pricing page</a>.</p>


<h3>Regulars you can invite again</h3>
<p>Everyone who registers lands in your <a href="/features/events/attendee-crm">contact list</a> — a customer list you own, not one you rent. Announce your next event to the people who came to the last one and it fills faster, because you're inviting regulars instead of chasing strangers. That's how a one-off event becomes a repeat-customer engine.</p>

<h2>What changes</h2>
<p>Events stop feeling like a project and start feeling like a normal part of running the place. You can put one up on a Tuesday, it looks like your business, and every event grows a customer list that makes the next one easier. The gathering does double duty — a good night now, and a reason to come back later.</p>

<blockquote>For local shops, restaurants, studios, and small businesses that want simple paid events and RSVPs, and regulars they can invite back.</blockquote>

<p>See the fees on the <a href="/pricing">pricing page</a>, or put up your first event today.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'solution' and slug = 'local-business-events' and md5(content) = '611813e8d71dcb7f9333b4355512fe11';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'local-business-events'; end if;

  update public.dash_seo_pages set
    excerpt = $c$Give members access to members-only rooms, replays and perks, run your events and registrations, and keep your whole roster in one contact book.$c$,
    hero_subheading = $c$Members-only rooms, replays and perks, event registration, and one roster tying members to events.$c$,
    content = $c$<p>Running a membership organization means the events and the members are the same problem. Members expect a full calendar — monthly meetings, socials, an annual thing — and they expect their membership to actually mean something when they register: their spot, their price, member-only access. But most event tools treat every event as a stranger walking up to buy a ticket. They don't know who's a member, they can't gate a registration, and they force you to rebuild the same recurring meeting from scratch every single month.</p>

<h2>Why generic event tools fight a membership</h2>
<p>The mismatch is structural. A ticketing site has no concept of "member," so member pricing becomes an honor-system code you police by hand. It can't restrict a registration to current members, so member-only events leak to anyone with the link. It has no memory of your recurring calendar, so your admin re-creates the monthly meeting twelve times a year. And your member list lives in one system while your event attendance lives in another, so you never quite know who's active and who's drifting.</p>

<h2>Members and events, finally in one system</h2>
<p>Geiger Events treats membership as the layer underneath your calendar: plans that unlock members-only access, events grouped into series, and one roster that ties it all together.</p>

<h3>Plans people actually join</h3>
<p>Set up membership plans that unlock members-only rooms, on-demand videos and perks in the members' portal. Membership becomes a real record on a person, not a spreadsheet flag — so the system knows who's current and who's lapsed without you checking.</p>

<h3>Registration that knows who's a member</h3>
<p>Keep member-only tickets hidden behind an access code, so only the people you give it to can buy them. The right people get the right access without you standing at the gate.</p>

<h3>A calendar that builds itself</h3>
<p>Group your monthly meeting or recurring social into an event series that shares its defaults and shows combined numbers. Save your common formats as templates for one-click new events.</p>

<h3>One roster, always current</h3>
<p>Members, guests, and attendees all live in one contact book, so you can see who's active, who came to what, and who's slipping away. Retention becomes something you can see and act on, not guess at.</p>

<h2>What changes</h2>
<p>Your membership and your events stop being two disconnected systems. Members get their own access in the portal, member-only tickets stay behind their code, and one roster tells you the truth about who's engaged. Your admin gets their month back and your members feel like membership means something.</p>

<blockquote>For membership orgs, clubs, and associations that need members-only access, event registration, and one roster tying members to events.</blockquote>

<p>See how plans and fees work on the <a href="/pricing">pricing page</a>, or set up your membership and calendar today.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'solution' and slug = 'membership-organizations' and md5(content) = 'cbc4eeca85224c85cebf6000b4997059';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'membership-organizations'; end if;

  update public.dash_seo_pages set
    excerpt = $c$Run livestreams, webinars and breakout rooms open to everyone or to members, keep in-person and online audiences on one list, and turn sessions into on-demand replay.$c$,
    hero_subheading = $c$Livestream, webinar and breakout rooms open to everyone or to members, one audience across in-person and online, and sessions as on-demand replay.$c$,
    content = $c$<p>Running an event online is deceptively hard. The video part looks solved — plenty of tools stream a talk — but the event part isn't. You still have to sell or gate access, know who actually attended which session, keep an in-person crowd and a remote crowd on the same page, and turn the whole thing into something people can watch afterward. So virtual events end up glued together from a webinar tool, a separate ticketing link, a spreadsheet matching registrations to stream logins, and a scramble to post recordings a week later once the momentum is gone.</p>

<h2>The seam between "streaming" and "an event"</h2>
<p>A meeting link isn't an event. It doesn't know who paid, it can't hold a paid session behind a ticket, and it forgets everyone the moment the call ends. For hybrid events the gap is worse: your in-person registrations and your online ones live in two different systems, so you can never see the full audience, and the online attendees feel like an afterthought instead of part of the room.</p>

<h2>Access, sessions, and audience in one system</h2>
<p>Geiger Events treats the stream as one part of an event that also has tickets, a schedule, an audience, and an afterlife — all managed together.</p>

<h3>Rooms gated by ticket</h3>
<p>Host talks in <a href="/features/events/livestream-webinar-rooms">livestream and webinar rooms</a>, and run smaller sessions in breakout rooms. Access is controlled by the ticket someone holds, so a paid track, a members-only session, or an all-access pass each open the right rooms and nothing else. There's no separate login list to reconcile — the ticket is the key.</p>

<h3>One registration for in-person and online</h3>
<p>Sell in-person, virtual, and hybrid passes from the same <a href="/features/events/event-ticketing-payments">ticketing</a> flow, with tiers and discount codes, payments on Stripe, and transparent low fees detailed on the <a href="/pricing">pricing page</a>. Because it's one registration, your <a href="/features/events/attendee-crm">attendee CRM</a> holds the complete audience — everyone who showed up in the room and everyone who joined the stream — instead of splitting them across tools you have to merge later.</p>

<h3>Engagement that makes online feel live</h3>
<p>Keep remote attendees participating with live polls and Q&A during sessions, so the online audience is contributing rather than passively watching. For hybrid events, the same interaction layer lets in-room and at-home attendees answer the same poll and ask the same speaker, which is what actually makes hybrid feel like one event instead of two.</p>

<h3>Recordings and replay by default</h3>
<p>Sessions become recordings and on-demand replay, so registrants who missed a slot can catch up and post-event access has real value. The replay lives with the same event and the same access rules, so a ticket that unlocked the live session unlocks the recording too — no re-uploading to a third-party host, no separate gate.</p>

<h2>Check-in works online too</h2>
<p>Knowing who attended is as important virtually as it is on a door. Session-level attendance shows you which talks drew a crowd and which registrants actually watched, feeding the same live numbers you'd get from an in-person <a href="/features/events/event-check-in-app">check-in app</a>. For hybrid events, on-site attendees scan in while online attendees are tracked by session entry, so your attendance picture covers the whole audience.</p>

<h2>What changes when it's one platform</h2>
<p>Access is enforced by the ticket instead of a copied-over login list. Your audience is whole instead of split down the in-person/online seam. Each session's replay link lives with its room, instead of a post-event chore. And engagement makes the online crowd part of the event rather than a stream in the corner. The video was never the hard part — the event around it was, and that's the part this handles.</p>

<blockquote>Built for teams running virtual and hybrid events who want rooms gated by ticket, one audience across in-person and online, and every session available as replay.</blockquote>

<p>See how pass pricing works on the <a href="/pricing">pricing page</a>, or start building your virtual or hybrid event today.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'solution' and slug = 'virtual-hybrid-events' and md5(content) = '278a28473278de7d2c5b1b2a275bf9bc';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'virtual-hybrid-events'; end if;

  update public.dash_seo_pages set
    excerpt = $c$Take registrations with the details you need, cap every seat, keep a waitlist for cancellations, offer time slots and charge for seats — all in one place.$c$,
    hero_subheading = $c$The right questions, a hard cap, a waitlist you manage, time slots and paid seats in one place.$c$,
    content = $c$<p>Running a workshop or a class means living inside a seat count. There are only so many spots in the room, and every one of them needs the right person in it with the right information attached — skill level, dietary needs, what they want to get out of the day. Registrations trickle in across email and DMs, cancellations open holes you scramble to refill, and the people who signed up three weeks ago quietly forget to show. The teaching is the easy part; the roster is where it all goes sideways.</p>

<h2>The quiet chaos of managing seats</h2>
<p>A plain sign-up link doesn't ask the questions you actually need, so you chase details one reply at a time. It doesn't know when you're full, so you either oversell a room or manually count. When someone drops, the seat sits empty because there's no line to pull from. And nothing nudges registrants as the date approaches, so a class you spent weeks preparing runs half-empty to a no-show list.</p>

<h2>Registration that respects the seat count</h2>
<p>Geiger Events gives hosts a registration flow built around limited seats: the right questions up front, a hard cap, a waitlist, and paid seats when you charge.</p>

<h3>Ask what you actually need</h3>
<p>Build a <a href="/features/events/event-registration-rsvp">registration form</a> that collects exactly what matters for your session — experience level, goals, dietary and accessibility needs, custom questions — so everyone arrives prepared and you arrive knowing your room. No more piecing details together from a dozen replies.</p>

<h3>A hard cap and a waitlist</h3>
<p>Set a capacity limit and sales close the moment the last seat goes — no oversold rooms. Keep a waitlist of people who still want in and promote them yourself when someone cancels, so a drop-out is a refill instead of an empty chair. Running the same class every month? Offer each session as a time slot with its own capacity, so each one stops selling when it is full.</p>


<h3>Charge for seats without a second tool</h3>
<p>When your workshop is paid, collect it through <a href="/features/events/event-ticketing-payments">ticketing and payments</a> powered by Stripe — early-bird pricing, discount codes for returning students, the works — from the same page people register on. Fees are transparent and kept low; see the numbers on the <a href="/pricing">pricing page</a>.</p>

<h2>Your students, remembered</h2>
<p>Everyone who registers lands in your <a href="/features/events/attendee-crm">contact list</a>, so returning students are already there for the next session. Announce your next class to people who've taken one before and it fills faster — because you're inviting an audience, not finding one.</p>

<h2>What changes</h2>
<p>The roster stops being a source of dread. Registrations arrive complete, the room never oversells, and paid seats collect without a bolt-on. You get to focus on teaching the class instead of assembling the list of who might come.</p>

<blockquote>For workshop, class, and course hosts who need proper registration, hard seat caps, a waitlist and paid seats in one place.</blockquote>

<p>Compare the fees on the <a href="/pricing">pricing page</a>, or set up your first class registration today.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'solution' and slug = 'workshop-class-registration' and md5(content) = '02073850b48ec3838a48c34e51ca47d5';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'workshop-class-registration'; end if;

  update public.dash_seo_pages set
    content = $c$<p>You evaluated a big enterprise event suite because it does everything — registration, venue sourcing, an attendee hub, onsite check-in, badging, virtual delivery, travel and housing. Then reality set in. The demo took weeks to schedule, the price came back as a custom quote you had to negotiate, and the platform assumes a full-time events team to drive it. If you run a handful of conferences, summits, or member events a year, you end up paying for depth you never touch and configuring modules you don't need before you can sell a single seat.</p>

<h2>Where enterprise suites get heavy</h2>
<p>The frustration is rarely the feature list — it's the weight around it. First, <strong>pricing you can't see</strong>: a custom-quote model means you can't compare cost to value until you're deep in a sales process. Second, <strong>setup time</strong>: powerful configuration also means a steep ramp, admin certifications, and a build that outlasts the event you're planning. Third, <strong>scale assumptions</strong>: the tool is designed for organizations running large, complex programs, so a lean team inherits complexity meant for someone else. When you mostly need registration, a clean agenda, fast check-in, and badges, the enterprise stack is a lot of platform to carry.</p>

<h2>An alternative sized for the team you actually have</h2>
<p>Geiger Events covers the essentials a conference genuinely runs on, in a platform you can stand up yourself and pricing you can read before you commit.</p>

<h3>Registration and ticketing without the ramp</h3>
<p>Build the registration flow, ticket tiers, early-bird windows, and discount codes with <a href="/features/events/event-ticketing-payments">ticketing and payments</a> that a free RSVP and a paid pass share. Payments run on Stripe, the rails you already trust, and there's no separate onboarding project before you can open sales.</p>

<h3>Agenda and speakers, built in</h3>
<p>Program your sessions and tracks and publish speaker profiles with the <a href="/features/events/conference-agenda-speakers">agenda builder and speaker pages</a> — the schedule attendees actually plan their day around, without configuring a module suite to get there.</p>

<h3>Onsite check-in and badges that keep the door moving</h3>
<p>The <a href="/features/events/event-check-in-app">check-in app</a> scans QR tickets, works offline when venue Wi-Fi drops, and shows live attendance, while <a href="/features/events/badge-printing">on-site badge printing</a> hands attendees a name badge as they arrive. That's the operational core of a conference — registration in, badge out, count on the dashboard — without an enterprise onsite package.</p>

<h3>Sponsors and reporting in the same place</h3>
<p>Give partners visibility with a sponsorship page and exhibitor booths, and see sales and check-in numbers on each event's overview — the reporting a lean team needs to prove the event worked.</p>

<h2>Pricing you can actually compare</h2>
<p>The biggest difference is legibility. Instead of a custom quote gated behind a sales cycle, our current pricing is published in the open on the <a href="/pricing">pricing page</a>, so you can weigh cost against value on your own timeline. Compare it directly to the enterprise suite's own quote — we'd rather you decide with real numbers in front of you than take a positioning claim on faith. For a team that runs a few events a year, transparent pricing usually beats paying an enterprise minimum for capacity you don't consume.</p>

<h2>When the enterprise suite still makes sense</h2>
<p>To be fair: if your program depends on venue sourcing, housing and travel management, or a large virtual-conference production stack, a full enterprise suite is built for exactly that, and it's worth the weight. Geiger Events is the alternative for the far more common case — a smaller team that wants modern registration, a real agenda, fast check-in, and badges without buying, learning, and staffing an enterprise platform to get them. If you later grow into conferences and summits, our <a href="/solutions/events/conference-event-software">conference event software</a> scales with you.</p>

<h2>What changes when the tool fits the team</h2>
<p>You launch in days, not a quarter. You see the price before you sign. And the people running the event spend their time on the program instead of on platform administration. The essentials — registration, ticketing, agenda, check-in, badges — carry most conferences just fine, and doing them well on a modern, transparent platform is a better trade than owning enterprise depth you rarely reach.</p>

<blockquote>Built for lean event teams who want the conference essentials — registration, ticketing, agenda, check-in, and badges — on a modern platform with pricing they can read up front.</blockquote>

<p>Compare the cost for yourself on the <a href="/pricing">pricing page</a>, or start building your first event today.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'solution' and slug = 'cvent-alternative' and md5(content) = '2b4760e9e17d33c60696007306464432';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'cvent-alternative'; end if;

  update public.dash_seo_pages set
    content = $c$<p>You started with a tool that made a beautiful event page in about a minute, and for a while that was exactly right — calendars, reminders, a following that came back each month. Then the events got bigger. You wanted a tier for early birds and a higher one for the door. You wanted to hold a block of seats, stop resellers from flipping the good ones, and run a check-in line that didn't stall when the venue Wi-Fi dropped. And on paid events, the platform fee started to feel like a tax on the growth you'd built. The page still looks great. The machinery underneath just isn't keeping up.</p>

<h2>Where a lightweight community tool runs out of room</h2>
<p>The frustration is specific. First, shallow ticketing — a paid ticket and an RSVP, but not the tiers, timed windows and add-ons a real paid event needs. Second, <strong>thin door operations</strong> — check-in that works until the line is long and the signal is weak. Third, <strong>a platform fee on paid events</strong> that quietly scales with your success. None of this means the tool was wrong to start with. It means you've outgrown it.</p>

<h2>An alternative that keeps the good parts</h2>
<p>Geiger Events is built for the organizer who loves the modern, community-first experience but now needs the depth underneath it — without giving up the page that made people show up in the first place.</p>

<h3>The clean page and community feel, kept</h3>
<p>Build an event page with real cover media and a rich description in the visual page builder. An events page lists everything you run and lets people follow you, and everyone who registers lands in your contact book, so the audience you grow carries from one date to the next. If you run a monthly meetup or a recurring series, that following is the engine — and it stays yours.</p>

<h3>Ticketing with real depth</h3>
<p>This is where the upgrade shows. <a href="/features/events/event-ticketing-payments">Ticketing</a> handles multiple tiers, early-bird timed windows, discount codes, group orders, and add-ons from one flow. For seated rooms, buyers pick specific seats on your map and the seats are held while they pay. Free RSVPs and paid tickets live in the same place, so charging money doesn't mean bolting on a second product.</p>

<h3>On-site operations that hold up</h3>
<p>The <a href="/features/events/event-check-in-app">check-in app</a> scans QR tickets, keeps working offline when venue Wi-Fi drops, supports door sales for walk-ups, and shows live attendance as people arrive. It's the difference between a smooth entrance and a bottleneck at the one moment your attendees judge the whole event.</p>

<h3>Transparent, lower fees</h3>
<p>Many community tools charge a platform fee on paid events, often reduced only if you move up to a monthly plan. We keep fees low and state them plainly instead of publishing a number here that could go stale — the current specifics live on the <a href="/pricing">pricing page</a>, and it's worth comparing them directly against the platform fee you pay today. Payments run on Stripe, the same trusted checkout rails, so lower cost doesn't mean a rougher buying experience for your guests.</p>

<h2>Moving over without losing momentum</h2>
<p>The switch is gentle because the fundamentals are familiar — make a page, share it, welcome your followers, scan people in. What changes is the ceiling. Everyone who registers lands in your attendee CRM as a contact you own, so segmentation and the invite for your next date draw from a list that belongs to you. For a recurring organizer, event templates and a growing contact book mean each new event launches faster than the last.</p>

<h2>What you gain by leveling up the stack</h2>
<p>You keep the modern page and the community energy that made the lightweight tool feel good. You add ticketing deep enough for serious paid events, door operations that don't buckle under a real crowd, and fees that stay legible as you grow. The clean starting point was never the problem — the low ceiling was. This raises it without asking you to trade away the parts you liked.</p>

<blockquote>For organizers who love a modern, community-first event tool but have outgrown its ticketing, check-in, and platform fees.</blockquote>

<p>Compare the fees for yourself on the <a href="/pricing">pricing page</a>, or start building your next event today.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'solution' and slug = 'luma-alternative' and md5(content) = '5fc601a00afb861e8361ae67390d4751';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'luma-alternative'; end if;

  update public.dash_seo_pages set
    content = $c$<p>The invite tool you use is genuinely fun. People RSVP by text without making an account, the guest list has visible energy, everyone drops photos in afterward, and it never feels like paperwork. That casual, social feel is a real strength — until the party grows into something you need to run. Now you want to cap the room before it overfills, sell a ticket instead of chasing a chip-in, know who actually walked in versus who just tapped "going," and remember the regulars so your next event isn't a cold start. The social magic is still there. The organizer tools underneath just aren't.</p>

<h2>Where a social invite tool stops short</h2>
<p>The gap shows up the moment money and scale enter. First, <strong>no real ticketing</strong> — casual payments and a guest-paid fee are fine for a chip-in, but not for tiers, timed sales, and add-ons. Second, <strong>loose capacity and check-in</strong> — an RSVP count isn't a door you can control, and a tap isn't a scan. Third, <strong>no memory</strong> — guests scatter after the event instead of becoming a list you can invite again. That easygoing energy is worth keeping. It just needs a real spine.</p>

<h2>An alternative that keeps the fun and adds the machinery</h2>
<p>Geiger Events is built so the social side stays social while the organizer side grows up — the same warm, shareable invite, now backed by tools that hold up when the event gets serious.</p>

<h3>The social energy, kept</h3>
<p>Your event still lives on a shareable page with real cover media — built to sell tickets as well as collect RSVPs. An organizer profile with followers turns a one-off crowd into an audience that comes back, so the energy compounds instead of resetting after every party.</p>

<h3>Real ticketing, when you're ready to charge</h3>
<p>When a get-together becomes a ticketed event, <a href="/features/events/event-ticketing-payments">ticketing</a> is right there: multiple tiers, early-bird windows, discount codes, group orders, and add-ons — with free RSVPs and paid tickets running from the same flow. Payments run on Stripe, so checkout feels trustworthy to guests, and fees stay low and legible rather than guessed at (compare them on the <a href="/pricing">pricing page</a>).</p>

<h3>Capacity and check-in you can actually run</h3>
<p>Set a real capacity so the room can't oversell, then run the door with the <a href="/features/events/event-check-in-app">check-in app</a>: it scans QR tickets, works offline when the signal is weak, takes walk-up door sales, and shows live attendance. You'll know who's genuinely in the room, not just who tapped a button.</p>

<h3>A CRM that remembers your guests</h3>
<p>This is the piece a casual tool can't give you. Everyone who registers lands in your <a href="/features/events/attendee-crm">attendee CRM</a> as a contact you own — so the regulars, the big spenders, and the first-timers are all remembered. Your next event starts with a list of the people who already love your parties, instead of a blank guest field.</p>

<h2>Growing up without getting boring</h2>
<p>The move doesn't cost you the vibe. Guests still get a fun, low-friction page and a lively guest list; you get capacity control, real tickets, a door that scans, and a memory that carries forward. The casual tool was perfect for the first few parties — it just wasn't built to help you run the tenth one, sell out the room, and turn a crowd into a following.</p>

<h2>What changes when the social tool grows a spine</h2>
<p>You keep the energy that made people show up and the shareable page that made it easy. You add ticketing for when you charge, capacity and check-in for when it's packed, and a CRM so the audience you build is yours to invite again. Fun was never the problem — the missing organizer tools were. This keeps the fun and hands you the controls.</p>

<blockquote>For hosts whose parties outgrew a casual invite tool and now need real ticketing, capacity, check-in, and a guest list that remembers.</blockquote>

<p>See the fees for yourself on the <a href="/pricing">pricing page</a>, or start building your next event today.</p>$c$,
    updated_at = now()
  where product = 'geiger-events' and page_type = 'solution' and slug = 'partiful-alternative' and md5(content) = '1e09c758e1b9a4010bdb9c6b02e2c7d5';
  if not found then raise exception 'dash_seo_pages % changed since these corrections were written', 'partiful-alternative'; end if;
end
$body$;

update public.dash_seo_pages set is_published = false, updated_at = now()
  where product = 'geiger-events' and slug in ('wallet-passes', 'anti-scalping-resale', 'event-email-sms-marketing', 'event-analytics', 'dynamic-ticket-pricing', 'organizer-profiles-followers', 'memberships', 'event-series-recurring', 'event-templates', 'recurring-events');

update public.dash_seo_pages
  set content = regexp_replace(content, '<a href="/(features|solutions)/events/(wallet-passes|anti-scalping-resale|event-email-sms-marketing|event-analytics|dynamic-ticket-pricing|organizer-profiles-followers|memberships|event-series-recurring|event-templates|recurring-events)">(.*?)</a>', '\3', 'g')
  where product = 'geiger-events' and content ~ '/(features|solutions)/events/(wallet-passes|anti-scalping-resale|event-email-sms-marketing|event-analytics|dynamic-ticket-pricing|organizer-profiles-followers|memberships|event-series-recurring|event-templates|recurring-events)"';

-- @down
update public.dash_seo_pages set is_published = true
  where product = 'geiger-events' and slug in ('wallet-passes', 'anti-scalping-resale', 'event-email-sms-marketing', 'event-analytics', 'dynamic-ticket-pricing', 'organizer-profiles-followers', 'memberships', 'event-series-recurring', 'event-templates', 'recurring-events');

update public.dash_seo_pages set
    excerpt = $c$Collect session and talk proposals, score and review submissions, accept the best, and give speakers a portal to manage their details — the whole speaker intake pipeline in one place.$c$,
    hero_heading = $c$Run an open call, pick the best sessions$c$,
    hero_subheading = $c$Collect proposals, score and review submissions with your committee, accept the best straight onto the agenda, and let speakers manage their own details.$c$,
    content = $c$<p>The best conference programs start with an open call. But collecting proposals over email, tracking them in a shared sheet, and coordinating reviewer scores across a committee is exactly the kind of work that eats a week and still loses submissions. Geiger Events gives you a real call-for-papers pipeline — proposals in, review and scoring in the middle, accepted talks straight onto the agenda — plus a speaker portal so presenters manage their own details.</p>

<h2>Collect proposals in a structured pipeline</h2>
<p>Every submission comes in as its own record: title, author, contact email, track, format, and a full abstract, with topics attached. Whether someone's pitching a talk, a workshop, or a panel, the format is captured up front so you can filter and balance your program by type. Filter the whole pool by status or format, search across titles, authors, and tracks, and see at a glance how many proposals you've received.</p>

<h3>Every submission has a clear status</h3>
<p>Proposals move through their own lifecycle — submitted, under review, accepted — so nothing sits in limbo. The stats bar shows how many are accepted, how many are still under review, and your overall accept rate, which keeps a program committee honest about where the pool stands without anyone tallying it by hand.</p>

<h2>Score and review, together</h2>
<p>Reviewing is where a call for papers usually falls apart, because scores and opinions scatter across inboxes. Here each submission carries a reviewer score and reviewer notes right on the record, so the committee's read on a proposal lives with the proposal itself. Score talks on a simple scale, leave notes on strengths and concerns, and sort the strongest to the top when it's time to decide.</p>

<blockquote><p>A good abstract, a clear track, a score, and a note on why — that's everything the room needs to make the call, in one place instead of five threads.</p></blockquote>

<h2>Accepted talks become sessions and speakers</h2>
<p>The payoff of a structured intake is that acceptance isn't a dead end — it's a handoff. When you accept a submission, the talk is ready to flow onto your program and the author becomes a speaker, so the work you did reviewing feeds directly into the <a href="/features/events/conference-agenda-speakers">agenda builder and speaker profiles</a>. No re-keying titles, no re-typing bios, no copying abstracts from one tool to another.</p>

<h2>A portal for your speakers</h2>
<p>Once someone's accepted, they have their own details to manage — bio, headshot, session information, links. The speaker portal gives presenters a place to keep that current themselves, so you're not chasing every speaker over email for an updated photo the week before the event. The details they maintain feed the public speaker pages and the agenda, keeping everything attendees see accurate without a manual middle step.</p>

<h3>Less coordination, better speakers</h3>
<p>When the intake is organized and the follow-up is self-service, you spend your time choosing a great lineup instead of administering it. That's the whole point — the call for papers should help you find the best sessions, not become a project of its own.</p>

<h2>Part of the full conference toolkit</h2>
<p>Call for papers is the front door to your program, and it connects to everything downstream — the agenda, the speaker pages, the sessions attendees save. See how it fits alongside sponsors, expo, and scheduling in the complete picture for <a href="/solutions/events/conference-event-software">conferences and summits</a>. Whether you're programming a single-track community event or a multi-track summit, a structured call gets you a stronger lineup with less chasing.</p>$c$
  where product = 'geiger-events' and page_type = 'feature' and slug = 'call-for-papers';

update public.dash_seo_pages set
    title = $c$CEU & Certificates$c$,
    excerpt = $c$Define certificates and continuing-education credits, set credit hours and accrediting body, tie them to sessions attendees complete, and issue them from attendance data you already capture.$c$,
    hero_heading = $c$Issue CEU credits and certificates from real attendance$c$,
    hero_subheading = $c$Define certificates and continuing-education credits, set credit hours and accrediting body, tie them to sessions, and issue them from session check-in data.$c$,
    content = $c$<p>For professional conferences, workshops, and accredited training, the certificate is the reason many people register in the first place. Attendees need proof of the continuing-education credits they earned, and they need it to be accurate. Geiger Events lets you define certificates and CEU credits, tie them to the sessions that grant them, and issue them from the attendance data you're already capturing at the door and in each room.</p>

<h2>Define what attendees can earn</h2>
<p>Each certificate or credit is its own record. Choose whether it's a completion certificate or a CEU credit, set the number of credit hours it carries, and name the accrediting body behind it. Certificates move through their own lifecycle — draft while you're setting them up, active once they're issuable — so you control exactly what's available to award and when.</p>

<h3>Credit hours and accreditation, tracked</h3>
<p>The details that matter for accreditation live on the record: how many credit hours the certificate is worth, and which body accredits it. Across your program the stats bar totals the credit hours on offer and how many distinct accrediting bodies you work with, so a compliance-minded event has its numbers in one place instead of buried in a slide.</p>

<h2>Tie credits to the sessions that earn them</h2>
<p>A certificate isn't just a document — it represents work an attendee actually did. Link each certificate to the specific sessions that grant it, and add a description of what earning it involves, so the credit is anchored to real content rather than mere registration. This is what makes the credit defensible: it maps to sessions on your <a href="/features/events/conference-agenda-speakers">agenda</a> that attendees genuinely completed.</p>

<h2>Issue from attendance you already capture</h2>
<p>Because credits are tied to sessions, they build directly on attendance data. Session-level check-in records who was actually in each room, not just who walked through the front door — and that per-session attendance is the foundation for awarding CEUs honestly. When a credit requires attending specific sessions, the check-in data shows whether an attendee met the bar, so you're issuing credits on evidence, not on the honor system.</p>

<p>This works hand in hand with event-wide <a href="/features/events/event-check-in-app">check-in and on-site operations</a>: the same scans that get people into the room become the record that they earned the credit. One attendance list serves the door, the sessions, and the certificate.</p>

<h3>Reporting that backs it up</h3>
<p>Accredited programs often have to demonstrate attendance to a governing body. Because completion is grounded in session check-in data, it flows into your <a href="/features/events/event-analytics">analytics and reporting</a>, so you can show who attended what — the paper trail an accrediting body expects, without assembling it by hand after the event.</p>

<h2>Built for professional and accredited events</h2>
<p>Continuing education raises the stakes on getting attendance right, which is exactly why credits, sessions, and check-in belong in one system rather than three. Define the certificate once, connect it to the sessions that grant it, and let the attendance data do the rest. See how it fits with the agenda, speakers, and the wider program on our page for <a href="/solutions/events/conference-event-software">conferences and summits</a>.</p>

<p>Whether you're running a small accredited workshop or a multi-track professional summit, the credit an attendee walks away with reflects the sessions they actually completed — and that's what makes it worth issuing.</p>$c$
  where product = 'geiger-events' and page_type = 'feature' and slug = 'certificates-ceu';

update public.dash_seo_pages set
    excerpt = $c$Build automations that fire when something happens at your event — a ticket bought, an attendee checked in — with a step list, a drag-and-drop canvas, starter templates, and full run history.$c$,
    hero_heading = $c$Set it up once, let it run$c$,
    hero_subheading = $c$Build automations that fire on ticket purchases, check-ins, and more — with a step list, a drag-and-drop canvas, templates, and full run history.$c$,
    content = $c$<p>Running an event is a thousand small "when this, then that" moments: a ticket sells, so send a welcome; someone checks in, so tag them; a VIP registers, so alert the team. Do those by hand and they eat your attention on the day you have least of it. Workflows in Geiger Events let you set them up once and let the system carry them out — every time, without you watching.</p>

<h2>When something happens, do something</h2>
<p>Every workflow starts with a trigger — an action in your event like a ticket being purchased or an attendee checking in — and runs the steps you attach to it. Scope a workflow to a single event when it's specific, or to your whole workspace when it should apply across everything you run. Give it a name, pick the trigger, and you have an automation listening for the moment it's built for.</p>

<h3>Two ways to build the same flow</h3>
<p>The builder meets you where you think. Lay out an automation as a linear step list when the logic is a straight sequence, or switch to a drag-and-drop node canvas when it branches and you want to see the shape of it. It's the same workflow either way — the two views are just different lenses on the conditions and actions you're assembling, so you're never forced into a mental model that doesn't fit the task.</p>

<h2>Start from a template</h2>
<p>You don't have to build from a blank canvas. A curated gallery of workflow templates covers the automations most organizers reach for, and using one mints a ready-made workflow you can tailor and turn on. It's the fastest way to get a proven automation running — start from the pattern, adjust the details, activate.</p>

<h3>Draft, activate, pause</h3>
<p>New workflows begin as drafts, so you can build and review before anything fires. Activate one and it starts listening for its trigger; pause it and it stops without being deleted, ready to switch back on. That lifecycle means you can stage automations ahead of an event and flip them live exactly when you want them.</p>

<h2>See every run</h2>
<p>Automation you can't inspect is automation you can't trust. Run History logs each time a workflow executes, so you can confirm the welcome email actually went out when that ticket sold, and trace what happened if something looks off. Every workflow also carries its own run count, giving you an at-a-glance sense of what's doing the heavy lifting and what's never firing.</p>

<h2>Wired into the whole platform</h2>
<p>Workflows are only as useful as what they can act on, and here they sit on top of everything else. A trigger can come from ticketing when a purchase completes or from <a href="/features/events/event-check-in-app">check-in</a> when someone arrives, and the people it touches live in your <a href="/features/events/attendee-crm">attendee CRM</a>. Automate a member's welcome the moment they join a membership, or a VIP's the moment they buy — the automation reaches across the product because the data does too.</p>

<p>For how the surrounding pieces fit — tickets, check-in, contacts — start with the <a href="/features/events/event-ticketing-payments">ticketing page</a>, and see what's included on each plan on the <a href="/pricing">pricing page</a>.</p>

<h2>Why it matters</h2>
<p>The manual version of event operations doesn't scale and doesn't sleep — it depends on someone remembering to do the right thing at the right moment. Workflows move that reliability into the system: the follow-up fires whether or not you're looking, the tag gets applied every time, and the run history proves it happened. That's fewer dropped balls on the day, and more of your attention left for the event itself.</p>$c$
  where product = 'geiger-events' and page_type = 'feature' and slug = 'event-automation';

update public.dash_seo_pages set
    excerpt = $c$Send event activity to any system with webhook steps in Geiger Events automations — ticket purchases, registrations, check-ins and more, posted to a URL you choose the moment they happen.$c$,
    hero_heading = $c$Push event activity to the rest of your stack$c$,
    hero_subheading = $c$Webhook steps inside automations send purchases, registrations, check-ins and no-shows to any URL, in real time, with conditions you control.$c$,
    content = $c$<p>No event platform is the only tool a team uses. A purchase needs to reach the finance sheet, a registration needs to reach the CRM, and a check-in might need to ping the team chat. In Geiger Events, that connection is a <strong>webhook step</strong> inside an <a href="/features/events/event-automation">automation</a>: when something happens at your event, Geiger Events makes an HTTP request to a URL you choose.</p>

<h2>How a webhook automation works</h2>
<p>Every automation is a trigger, optional conditions, and one or more steps. A webhook is one of those steps, so it composes with everything else an automation can do — send an email, send an SMS, add a tag, add a contact to a segment, update a field or create a follow-up task for your team.</p>
<ol>
  <li><strong>Pick a trigger.</strong> Ticket purchased, registration submitted, RSVP confirmed, refund issued, payment failed, attendee checked in, waitlist joined, event published, event starting soon, or attendee no-show.</li>
  <li><strong>Narrow it with conditions</strong> (optional). Only fire for a given ticket type, for orders above an amount, for buyers with a specific attribute, or for contacts carrying a tag.</li>
  <li><strong>Add a Webhook step.</strong> Choose the method — POST, GET or PUT — and the URL of the endpoint that should receive it.</li>
  <li><strong>Turn it on.</strong> Automations have Draft, Active and Paused states, and every run is recorded in the automation's history, so you can see what fired and when.</li>
</ol>

<h2>What teams connect</h2>
<ul>
  <li><strong>Sales into finance.</strong> Post every ticket purchase and refund to the endpoint that feeds your accounting sheet or data warehouse.</li>
  <li><strong>Registrations into a CRM.</strong> Send each registration submitted to your CRM's inbound endpoint, or to an automation tool that maps it for you.</li>
  <li><strong>Door activity into team chat.</strong> Fire a check-in webhook at a chat incoming-hook URL, filtered to VIP ticket types, so hosts know when key guests arrive.</li>
  <li><strong>Payment problems into support.</strong> A payment-failed trigger can notify your helpdesk while a second step emails the buyer a nudge to retry.</li>
</ul>

<h2>Webhooks, native steps, or both</h2>
<p>If the job stays inside Geiger Events — a reminder email, a tag, a task for a colleague — use the native step; it needs no endpoint and no code. Reach for the webhook step when the data has to leave the platform. Most useful automations mix the two: tag the buyer, email them, and post the order to your finance endpoint, all from one trigger.</p>

<h2>What is not here yet</h2>
<p>A public REST API for pulling events, orders and attendees on demand is on the roadmap but not available today. Until it ships, webhooks cover the "tell another system when something happens" case, and exports from your <a href="/features/events/attendee-crm">attendee CRM</a> and registrations cover bulk data. The data your webhooks send comes from the same records as your <a href="/features/events/event-ticketing-payments">orders</a>, <a href="/features/events/event-registration-rsvp">registrations</a> and <a href="/features/events/event-check-in-app">check-ins</a>, so there is nothing to reconcile.</p>

<h2>What changes for you</h2>
<p>Event activity stops being something you export on Fridays. The moment a ticket sells or a guest walks in, the systems that care hear about it — with conditions so they only hear what matters. See how automations fit your plan on the <a href="/pricing">pricing page</a>.</p>$c$
  where product = 'geiger-events' and page_type = 'feature' and slug = 'api-webhooks';

update public.dash_seo_pages set
    excerpt = $c$Anti-scalping, controlled resale, ticket tiers, fast door check-in, and follower momentum — on a platform you run independently, with pricing you can read up front.$c$,
    hero_heading = $c$Keep the scalper protection, own the fans$c$,
    hero_subheading = $c$Anti-scalping, controlled resale, tiers, and fast door check-in on a platform you run — with a following that compounds and pricing you can read.$c$,
    content = $c$<p>You went with a mobile-first music ticketing platform because it takes scalpers seriously — mobile tickets that activate in-app, a waiting list that captures demand, and controlled resale that keeps prices honest. That protection is real and it matters. But the model is partner-driven: you sell inside someone else's marketplace and app, on terms set through a partnership rather than a page you can read, and the fans who buy your shows belong to the platform's ecosystem more than to you. For an independent promoter, the anti-scalping is exactly what you want — the dependence on a marketplace is what you don't.</p>

<h2>What independent promoters actually want</h2>
<p>It comes down to keeping the protection while losing the dependence. First, <strong>anti-scalping without lock-in</strong>: you want the resale controls, but on a platform you operate, not a marketplace you're a partner in. Second, <strong>terms you can see</strong>: partner economics are negotiated, so it's hard to compare cost to value before you commit. Third, <strong>a following that's yours</strong>: when demand and fans live in someone else's app, next show's momentum resets instead of compounding. You want scalper protection and independence in the same tool.</p>

<h2>An alternative that keeps the controls and hands you the keys</h2>
<p>Geiger Events gives promoters the anti-scalping mechanics that made the mobile-first platform appealing, on a platform you run yourself, with pricing in the open.</p>

<h3>Anti-scalping, resale, and tiers on one flow</h3>
<p>Cap runaway prices and keep tickets with real fans through <a href="/features/events/event-ticketing-payments">ticketing and payments</a> that carries the controls promoters need — face-value resale, capped transfers, a demand-capturing waitlist for sold-out shows, plus early-bird tiers, release waves, discount codes, and group orders. It's the anti-scalping protection you switched to a mobile-first platform for, on a spine you run yourself. Payments run on Stripe, the rails you already trust.</p>

<h3>Fast door check-in</h3>
<p>Keep the line moving with the <a href="/features/events/event-check-in-app">check-in app</a> — QR scanning that works offline when the venue Wi-Fi drops, with live attendance on the dashboard — so a busy door at a club or a general-admission show runs fast even when the room is packed.</p>

<h3>Follower momentum that's yours</h3>
<p>This is the independence part. Everyone who buys lands in an attendee list you own, and an organizer profile lets fans follow you directly. Instead of demand living in a marketplace's app, your follower base carries from one show to the next and does the marketing for the next date — momentum that compounds because it belongs to you.</p>

<h2>Pricing you can read, not negotiate</h2>
<p>Instead of terms set through a partnership, our current pricing is published plainly on the <a href="/pricing">pricing page</a>, so you can weigh cost against value before you sell a single ticket. Compare it against the mobile-first platform's own terms — we'd rather you decide with both in front of you than take a claim on faith.</p>

<h2>When the marketplace still makes sense</h2>
<p>In fairness: the established music-ticketing platform brings marketplace discovery and a fan base already inside its app, and for some tours that reach is the whole point. Geiger Events is the alternative for the promoter who'd rather stay independent — keep the anti-scalping, controlled resale, and fast door, but own the fans and read the price. You trade borrowed reach for a following that's actually yours.</p>

<h2>What changes when you run the show</h2>
<p>You keep the scalper protection that drew you to a mobile-first platform. You keep more control because the terms are published, not negotiated. And your fans compound because they follow you, not a marketplace. The anti-scalping was always the right instinct; owning the platform around it is what turns one good night into a run of them.</p>

<blockquote>Built for independent promoters who want anti-scalping, controlled resale, tiers, and fast door check-in — on a platform they run themselves, with fans they own and pricing they can read.</blockquote>

<p>Compare the cost for yourself on the <a href="/pricing">pricing page</a>, or start building your first event today.</p>$c$
  where product = 'geiger-events' and page_type = 'solution' and slug = 'dice-alternative';

update public.dash_seo_pages set
    excerpt = $c$Keep the social discovery and follower momentum, and add deep ticket tiers, door sales, anti-scalping, and fast check-in — with transparent, lower fees.$c$,
    hero_heading = $c$Keep the momentum. Run a sharper night.$c$,
    hero_subheading = $c$Social discovery and follower momentum, plus deep ticket tiers, door sales, anti-scalping, and a fast door — with transparent, lower fees.$c$,
    content = $c$<p>You build the kind of night people post about — a lineup, a room, a feed full of friends going. A discovery-driven tool got you the reach and the follows, and the social guest list gave every event that "everyone's here" pull. But when the night sells well, the cracks show: you want a real tier structure and a higher door price, you want to keep resellers from flipping your best tickets, and you want a line that moves fast when a crowd hits at once. And the fees your guests pay at checkout are worth a hard look. The discovery is doing its job. The ticketing engine and the door need to catch up.</p>

<h2>What creators and promoters run into</h2>
<p>The pressure points are specific to nightlife and creator events. First, <strong>ticketing that needs more depth</strong> — tiers, timed drops, add-ons, and door pricing, not just paid and free. Second, <strong>scalping and a slow door</strong> — flipped tickets and a bottleneck at entry both cost you at the exact moment the night peaks. Third, <strong>fees you can't fully see</strong> — attendee-paid ticket fees that are hard to compare. The social reach is a genuine strength; the operations underneath are where a bigger night gets exposed.</p>

<h2>An alternative built for the night to scale</h2>
<p>Geiger Events keeps the social, follow-driven momentum creators rely on and puts a serious ticketing and door operation under it — so a sold-out night runs as good as it looks.</p>

<h3>Discovery and follower momentum, kept</h3>
<p>Your events live on a page with real cover media and a custom URL, and an <a href="/features/events/organizer-profiles-followers">organizer profile with followers</a> turns every night into audience you keep. A visible "who's going" list brings the same social pull that fills a room, and followers get the drop on your next date — so the momentum compounds across events instead of resetting each time. Build the page itself in the <a href="/features/events/event-page-builder">visual page builder</a>.</p>

<h3>Tiers, drops, and door sales</h3>
<p>The <a href="/features/events/event-ticketing-payments">ticketing</a> engine is built for the way nights actually sell: multiple tiers, early-bird and timed release windows, discount codes, group orders, and add-ons like tables or bottle service. Door sales let you take walk-ups on the night, and free-list plus paid tickets run from one flow, so comps and cover live together.</p>

<h3>Anti-scalping and a fast door</h3>
<p>Controls that discourage scalping and unsanctioned resale keep your best tickets with real fans instead of flippers. Then the <a href="/features/events/event-check-in-app">check-in app</a> moves the line: it scans QR tickets, keeps working offline when venue signal is weak, and shows live attendance so you can watch the room fill in real time. When a crowd lands at once, the door holds.</p>

<h3>Transparent, lower fees</h3>
<p>Ticket fees on discovery apps are often summarized as attendee-paid charges that are hard to pin down. We keep fees low and state them plainly rather than printing a number here that could go stale — the specifics live on the <a href="/pricing">pricing page</a>, and they're worth comparing against what your guests pay now. Payments run on Stripe, so checkout stays trustworthy while the cost stays legible.</p>

<h2>Scaling the night without losing the feed</h2>
<p>The switch keeps what makes creator events work — the social page, the follows, the "everyone's going" energy — and adds the machinery a growing night demands. Everyone who buys lands in your <a href="/features/events/attendee-crm">attendee CRM</a> as a contact you own, so your regulars, VIPs, and table buyers are remembered and reachable for the next drop. For a promoter running a recurring series, a growing follower base and reusable setup mean each night launches faster and fuller than the last.</p>

<h2>What changes when the engine matches the reach</h2>
<p>You keep the discovery, the follows, and the social proof that pack your rooms. You add tiers and door sales for how nights really sell, anti-scalping and a fast line for when they sell out, and fees you can actually read. The reach was never the problem — the ticketing depth and door operation were. This keeps the momentum and hands you a night that runs as sharp as it looks.</p>

<blockquote>For creators and nightlife promoters who love social discovery but need real ticket tiers, door sales, anti-scalping, and a fast door.</blockquote>

<p>Compare the fees for yourself on the <a href="/pricing">pricing page</a>, or start building your next event today.</p>$c$
  where product = 'geiger-events' and page_type = 'solution' and slug = 'posh-alternative';

update public.dash_seo_pages set
    excerpt = $c$Scan QR tickets and wallet passes with a fast check-in app that works offline — plus door sales, kiosk self check-in, multi-gate zones, name search, staff roles and real-time attendance.$c$,
    hero_subheading = $c$Scan QR tickets and wallet passes, sell at the door, run kiosks and multiple gates, look attendees up by name, and watch attendance in real time.$c$,
    content = $c$<p>The door is where all your planning meets a line of real people. A slow or unreliable check-in turns a great event into a bad first impression before anyone's through the entrance. Geiger Events gives you an on-site operation built for speed: scan a ticket, admit the guest, and keep the line moving — even when the venue Wi-Fi gives out.</p>

<h2>Fast, reliable check-in</h2>
<p>Every confirmed attendee carries a QR ticket. Point the check-in app at it, and they're admitted in a beat. The app is built for the door — big targets, instant feedback, and a clear signal when a ticket is valid, already used, or not on the list.</p>

<h3>QR tickets and wallet passes</h3>
<p>Attendees can hold their ticket as a QR code or add it to their phone's wallet, so there's nothing to print and nothing to dig through an inbox for. The same ticket that came out of <a href="/features/events/event-ticketing-payments">checkout</a> is the one they scan at the door — no separate step, no reissuing.</p>

<h3>Offline check-in</h3>
<p>Venue internet is unpredictable. The app keeps working when the connection drops, checking people in against a local copy and syncing back up once you're online again. Your line never stops because a router did.</p>

<h2>Every kind of entrance</h2>
<h3>Self check-in and kiosk mode</h3>
<p>Set up a device in kiosk mode and let attendees check themselves in — they scan or search, confirm, and walk through, which clears your staff to handle the exceptions. Perfect for a busy entrance where a queue of manual scans would back up.</p>

<h3>Door sales</h3>
<p>Not everyone buys ahead. Sell tickets right at the entrance with door sales, and the walk-up becomes a checked-in attendee in the same flow — counted, ticketed, and added to your numbers instantly.</p>

<h3>Name-search lookup</h3>
<p>When someone can't find their ticket, don't hold up the line. Search by name, confirm them, and check them in by hand. It's the escape hatch that keeps a lost phone or a flat battery from becoming a five-minute standoff.</p>

<h2>Built for teams and big venues</h2>
<h3>Multi-gate and zones</h3>
<p>Run several entrances at once and control access to specific areas with zones — a VIP section, a backstage door, a paid workshop room. Each gate scans independently, and the system knows who's allowed where, so access matches what people actually bought.</p>

<h3>Staff scanning roles</h3>
<p>Give each team member the right access. Assign scanning roles so door staff can check people in without touching your settings, sales, or attendee data. Everyone gets exactly the tool they need for their post and nothing they don't.</p>

<h2>See the room in real time</h2>
<p>Watch attendance update live as people arrive. Real-time attendance tells you how many are in, how fast they're coming through, and when the rush is hitting — so you can move staff to a backed-up gate or start on time with confidence. After the event, those same numbers feed your <a href="/features/events/event-analytics">analytics</a> for a true picture of who showed up versus who signed up.</p>

<h2>One system from ticket to door</h2>
<p>Because check-in runs on the same event as your registration, tickets, and contacts, there's no import the morning of and no separate scanner app to configure. A person <a href="/features/events/event-registration-rsvp">registers</a>, gets a ticket, shows up, and scans in — and their attendance lands right back on their record in your <a href="/features/events/attendee-crm">attendee CRM</a>. Every gate, every walk-up sale, and every manual lookup stays in sync automatically.</p>

<p>Whether you're running a single door for fifty people or a dozen gates across a festival ground, the on-site tools scale to fit: fast scans, offline resilience, self-service kiosks, door sales, and a live count you can actually trust. The door stops being the scary part of the day.</p>

<p>It also means your day-of staff can be anyone you trust with a phone, not a specialist. The app is simple enough to hand to a volunteer five minutes before doors, with a scanning role that limits them to exactly what they need. Fewer trained hands required, fewer things that can go wrong, and a faster line for everyone waiting to get in.</p>

<p>When the event ends, nothing has to be reconciled. Every scan, walk-up sale, and manual lookup already lives on the same records your reports read from, so your final headcount is done the moment the last person walks in — no clipboard to transcribe, no two systems to reconcile.</p>$c$
  where product = 'geiger-events' and page_type = 'feature' and slug = 'event-check-in-app';

update public.dash_seo_pages set
    excerpt = $c$Build a public event page with cover media, a rich description, location and date, a custom URL, drag-and-drop blocks, themes and templates — then publish it public or keep it private.$c$,
    hero_subheading = $c$Cover media, rich descriptions, drag-and-drop blocks, themes, templates and a custom URL — with registration, ticketing and check-in built in.$c$,
    content = $c$<p>Your event page is the first thing an attendee sees and the last thing standing between interest and a ticket. It should look like it belongs to you, load fast, and answer every question before someone has to ask. Geiger Events gives you a visual builder to make that page — no designer, no separate website tool, no code — and it connects straight to the rest of your event, from registration to the door.</p>

<h2>Everything a great event page needs</h2>
<p>Start with the essentials and layer on the rest. Add cover media, write a rich description with formatting, and set the location, date, and start and end times. The page keeps the practical details front and center so an attendee can decide in seconds whether they're in.</p>

<h3>Cover media and rich description</h3>
<p>Lead with a cover image or video, then tell the full story underneath — agenda, what's included, who it's for, how to get there. The description editor supports headings, lists, and emphasis so a long event reads cleanly instead of as a wall of text.</p>

<h3>Location, date, and time</h3>
<p>Set a venue and the exact schedule, and the page presents them clearly with a map and the local time. Pull a saved venue and the location fills itself in, so the same address you use across events stays consistent.</p>

<h2>Design it without touching code</h2>
<p>The builder is block-based. Add, reorder, and remove sections — hero, description, schedule, location, and more — by arranging blocks on the page instead of editing markup. Every change previews live, so you shape the layout the way you want and see it exactly as your audience will.</p>

<h3>Themes and page design</h3>
<p>Control the look with theme controls: colors, typography, and spacing that carry your brand across the whole page. Set it once and the page reads as yours rather than as a generic template, whether it's a warm community meetup or a sharp corporate summit.</p>

<h3>Templates to start fast</h3>
<p>Don't start from a blank canvas. Begin from a template, adjust the copy and theme, and you have a polished page in minutes. Reuse the same structure across events so your pages stay recognizable and on-brand from one to the next.</p>

<h2>Your own URL and visibility</h2>
<p>Give the page a custom URL so the link you share is clean and memorable instead of a string of random characters. When you're ready, publish it public for anyone to find, or keep it private and share the link only with the people you invite — useful for members-only nights, internal events, or a soft launch before you announce.</p>

<h3>Public or private, your call</h3>
<p>Visibility is a switch, not a rebuild. Keep an event unlisted while you finalize details, then flip it public the moment you're ready to sell. Private pages still work end to end for the people who have the link, so nothing about the experience changes — only who can reach it.</p>

<h2>Connected to the rest of your event</h2>
<p>A page in isolation is just a poster. Here it's the front door to a working system. Wire in <a href="/features/events/event-registration-rsvp">registration and RSVP</a> so attendees sign up right on the page, or attach <a href="/features/events/event-ticketing-payments">ticketing</a> so they can buy without leaving. Everyone who signs up flows into your <a href="/features/events/attendee-crm">attendee CRM</a>, and every visit and conversion shows up in <a href="/features/events/event-analytics">analytics</a> so you can see which channels actually bring people in.</p>

<h2>One page, from first draft to sold out</h2>
<p>Because the page, the registration form, the ticket checkout, and the attendee list are all one product, you never stitch tools together or copy data between them. You build the page, publish it, share the link, and watch sign-ups arrive — then use the same event to run check-in at the door. It's the difference between a marketing page that looks nice and an event page that does the work.</p>

<p>Whether you're announcing a single workshop or a recurring series, the builder scales with you: quick and template-driven when you need speed, fully custom when the event deserves it. Start simple, publish, and refine as you go — you can keep editing a live page and your changes appear the moment you save, so you're never locked into the first version.</p>

<p>And because the page reflects your live event, the details stay honest on their own. Change a date, add a ticket type, or hit capacity, and the page keeps pace without a second edit. That's what separates a real event page from a static poster you have to remember to update: it's connected to the thing it's selling.</p>$c$
  where product = 'geiger-events' and page_type = 'feature' and slug = 'event-page-builder';

update public.dash_seo_pages set
    excerpt = $c$Collect RSVPs with custom registration forms, capacity limits, waitlists with auto-promotion, approval gates, dietary and accessibility questions, plus-ones and conditional questions.$c$,
    hero_subheading = $c$Custom forms, capacity limits, waitlists with auto-promotion, approval gates, dietary and accessibility questions, plus-ones and conditional logic — all in one flow.$c$,
    content = $c$<p>Registration is where an interested visitor becomes a confirmed attendee — and where most of your operational headaches start if the form is dumb. Geiger Events gives you a registration and RSVP flow you can shape to the event: ask exactly what you need, cap the numbers, gate who gets in, and let the system handle the waitlist and confirmations so you're not doing it by hand.</p>

<h2>RSVPs and custom registration forms</h2>
<p>Turn on RSVPs for a free event or build a full registration form for something more involved. Add the fields you actually need — name, contact, and any custom questions — and drop them onto the form without touching code. A quick meetup can be a one-tap yes; a workshop or conference can collect everything you need to run the day.</p>

<h3>Conditional questions</h3>
<p>Only show a question when it's relevant. Ask about a workshop track only to people who pick the workshop; ask for a company name only from the professional tier. Conditional logic keeps the form short for everyone and detailed where it counts, which means more people finish it.</p>

<h3>Dietary and accessibility questions</h3>
<p>Capture dietary needs and accessibility requirements right in the form so you can plan catering and access before the day, not scramble the morning of. The answers land with the attendee's record, so your team sees them wherever they're working.</p>

<h2>Control who gets in, and how many</h2>
<p>Set a capacity limit and the form stops taking sign-ups once you're full — no oversold room, no awkward turn-aways at the door. Combine it with the other gates below to run everything from an open community night to a tightly managed private event.</p>

<h3>Approval gates</h3>
<p>Require approval before a registration is confirmed. Review each request and approve or decline, so an invite-only dinner, a members' session, or a vetted professional event only admits the people you actually want. Applicants know they're pending until you decide.</p>

<h3>Waitlist with auto-promotion</h3>
<p>When you hit capacity, extra sign-ups join a waitlist instead of bouncing off a "sold out" wall. If a spot opens — a cancellation, a raised cap — the next person is promoted automatically and notified, so the room stays full without you watching it. You keep the demand you'd otherwise lose.</p>

<h2>Make sign-up effortless for attendees</h2>
<h3>Plus-ones and group registration</h3>
<p>Let a registrant bring guests with plus-ones, or register a whole group in one go. One person handles the sign-up for their friends, team, or family, and every attendee still gets counted and tracked individually — which keeps your capacity and check-in accurate.</p>

<h3>Confirmation page</h3>
<p>The moment someone registers, they land on a confirmation page that tells them what happens next — the details, what to bring, how to add it to their calendar. It's the reassurance that turns a form submission into a committed attendee, and it's the natural handoff to their ticket.</p>

<h2>Registration that feeds the whole event</h2>
<p>Every registration flows straight into the rest of your workspace. Sign-ups become contacts in your <a href="/features/events/attendee-crm">attendee CRM</a>, so your guest list builds itself. Paid events connect registration to <a href="/features/events/event-ticketing-payments">ticketing and checkout</a>, and confirmed attendees get a QR ticket ready for <a href="/features/events/event-check-in-app">check-in</a> at the door. You send confirmations and reminders through <a href="/features/events/event-email-sms-marketing">email and SMS</a>, and none of it requires re-entering a single name.</p>

<h2>One form, built for your event</h2>
<p>Because registration lives inside the same event as your page, tickets, and attendee list, there's no export, no import, no reconciling two systems the night before. You design the questions, set the limits and gates, publish, and let sign-ups roll in — with the waitlist, approvals, and confirmations running on their own. Whether you're taking a hundred free RSVPs or vetting a small paid cohort, the flow bends to the event instead of forcing the event to bend to it.</p>

<p>Start simple with an open RSVP, then add capacity, approval, and custom questions as the event grows. The registration form is never a dead end — it's the on-ramp to everything else you run in Geiger Events.</p>

<p>And because the form is part of the event rather than a separate signup tool, the answers you collect stay useful long after the sign-up. A dietary note reaches your catering plan, an accessibility request reaches your team, and an approved applicant becomes a ticketed attendee — each without anyone retyping a thing. The work you put into the form pays off at every step that follows.</p>$c$
  where product = 'geiger-events' and page_type = 'feature' and slug = 'event-registration-rsvp';

update public.dash_seo_pages set
    excerpt = $c$Sell tickets online with tiers, early-bird pricing, discount codes, bundles, payment plans and payouts — plus reserved seating and anti-scalping usually locked inside enterprise suites.$c$,
    hero_subheading = $c$The full ticketing lifecycle — tiers, early-bird, discounts, payouts, refunds — plus reserved seating and anti-scalping, at transparent creator-friendly fees.$c$,
    content = $c$<p>Selling tickets should be the easy part of running a paid event, but most platforms make you choose: a simple tool that stops at flat-price tickets, or an enterprise suite that charges like one. Geiger Events covers the full ticketing lifecycle — how you price, how you sell, how you get paid, and how you handle the messy parts afterward — with transparent, creator-friendly fees.</p>

<h2>Flexible ticket types for any event</h2>
<p>Create free tickets, paid tickets, and any number of <a href="/features/events/reserved-seating">tiers</a> — General, VIP, Platinum — grouped and ordered the way you want. Bundle several ticket types together for a package price, or add on extras like a workshop or dinner. Whether it's a five-dollar class or a multi-day conference with a VIP track, you model it once and it just works.</p>

<h3>Timed and early-bird sales</h3>
<p>Reward the first buyers with early-bird pricing that closes on a date or after a set number of sales, then moves to standard pricing automatically. Schedule when tickets go on sale and when they stop, so a launch runs on its own.</p>

<h2>Sell more with smart pricing</h2>
<h3>Discount codes and coupons</h3>
<p>Generate <a href="/features/events/discount-codes-promo">promo codes</a> for sponsors, partners, or a social push. The discount applies at checkout — no spreadsheets, no manual math.</p>

<h3>Group purchasing and access-code tickets</h3>
<p>Offer group rates for teams buying together, and gate private tickets behind an access code so only the people you invite can buy them.</p>

<h3>Dynamic pricing</h3>
<p>With <a href="/features/events/dynamic-ticket-pricing">demand-based pricing</a>, ticket prices can respond as an event fills — an advanced control that normally sits behind an enterprise contract, available here at the same low-fee rate.</p>

<h2>Get paid, your way</h2>
<p>Accept cards and digital wallets through a checkout that feels native on any device, powered by Stripe. Sell internationally with <a href="/features/events/anti-scalping-resale">multi-currency</a> support, and let higher-priced tickets be split into installments with payment plans, so attendees can secure a spot now and pay over time.</p>

<h3>Payouts, taxes, and invoicing</h3>
<p>Payouts settle to your account, taxes are handled at checkout, and invoices and receipts are generated automatically — no manual email threads. For exactly how fees and payouts work, see the <a href="/pricing">pricing page</a>; we keep them transparent and lower than the big incumbents, and we show them to you and your buyer up front.</p>

<h2>Handle the messy parts automatically</h2>
<p>Refund requests, ticket transfers, and receipts run through the system instead of your inbox. Every order, attendee, and payment status lives on one dashboard, so you always know who's coming and what you've earned without exporting a CSV.</p>

<h2>Protect your event</h2>
<p>For high-demand events, <a href="/features/events/anti-scalping-resale">anti-scalping rules</a> can bind a ticket to the buyer's name, cap or disable resale, and require an identity check at entry — keeping bots and gougers out. <a href="/features/events/reserved-seating">Reserved seating</a> lets attendees pick their exact seat at purchase, ideal for theaters, clubs, and banquet rooms, with no enterprise add-on.</p>

<h2>Transparent, lower fees</h2>
<p>The whole point is that you keep more of every sale. Fees are simple, shown clearly to both organizer and buyer, and lower than platforms like Eventbrite for the small paid events most organizers actually run. See the current numbers and a fee comparison on the <a href="/pricing">pricing page</a>.</p>

<p>Ticketing works hand in hand with <a href="/features/events/event-registration-rsvp">registration</a>, <a href="/features/events/event-check-in-app">check-in</a>, and your <a href="/features/events/attendee-crm">attendee CRM</a>, so a buyer flows from checkout to the door to your follower list without a seam.</p>$c$
  where product = 'geiger-events' and page_type = 'feature' and slug = 'event-ticketing-payments';

update public.dash_seo_pages set
    content = $c$<p>At a conference, an expo, or any event where people need to find each other, the badge is the handshake. It tells a room who someone is before they say a word. Geiger Events builds badge printing into check-in, so you design the badge once and print it for every attendee on the day — no separate design tool, no exported spreadsheet handed to a print vendor, no reconciling two lists.</p>

<h2>Design the badge, then print the room</h2>
<p>Start from a template — a classic full badge, a compact strip, a QR-forward layout, or a VIP style — then fine-tune what appears on it. Toggle the attendee's name, their company or role, a ticket code, and a QR code on or off, add an event-name header, and set an accent color for the band across the top. A live preview shows exactly what will come out of the printer, using real attendee data, so what you see is what prints.</p>

<h3>Pulled from your real attendee list</h3>
<p>Badges aren't typed by hand. Pick one of your upcoming events and the badge sheet is built from the people actually registered for it, straight from your <a href="/features/events/attendee-crm">attendee records</a>. Print the whole set as a sheet or a PDF, and every badge carries that attendee's name, company, and code with no manual entry. Need the underlying data for a third-party printer or a check? Export it as a CSV in a click.</p>

<h2>Printed at the door, not weeks ahead</h2>
<p>Pre-printing badges means guessing your final headcount and eating the waste when plans change. On-site printing flips that: because the badge sheet reads your live list, walk-ups and last-minute registrations get a badge too, and no-shows don't leave a pile of unused cards. The same event that admits attendees through <a href="/features/events/event-check-in-app">check-in</a> can hand them a badge in the same moment.</p>

<h3>One preset per audience</h3>
<p>A speaker badge, a sponsor badge, and a general-admission badge often need to look different. Because layout is driven by simple toggles and a template, you can produce distinct looks without redesigning from scratch — turn the company line on for exhibitors, lead with the QR for scannable networking, or strip a VIP badge down to just the name.</p>

<h2>Part of a complete on-site suite</h2>
<p>Badge printing is one piece of how Geiger handles the door. It sits alongside QR tickets, wallet passes, the check-in app, and name-search lookup, all reading the same attendee list, so a person can be admitted, printed, and counted in a single pass. For expos where exhibitors need to capture who they met, that scannable badge also feeds lead retrieval — the QR on the badge is the same code a booth scans.</p>

<p>Everything you print is tied to a real registration, so the badge always reflects the attendee's actual ticket type and details. See how the full on-site toolkit fits together on the <a href="/features/events/event-check-in-app">check-in page</a>, and what's included per plan on the <a href="/pricing">pricing page</a>.</p>

<h2>Why it matters</h2>
<p>Badges are one of those on-site jobs that quietly consume a morning if the tooling is wrong — mismatched lists, a printer that won't talk to your spreadsheet, a stack of badges for people who never showed. Building printing on top of your live attendee data removes the reconciliation entirely: the list is the list, the design is set, and the printer just runs.</p>$c$
  where product = 'geiger-events' and page_type = 'feature' and slug = 'badge-printing';

update public.dash_seo_pages set
    excerpt = $c$Build a multi-track conference agenda, publish speaker profiles, let attendees save a personal schedule, and check people into individual sessions — all in one place.$c$,
    hero_subheading = $c$A multi-track agenda builder, speaker profiles that stay in sync, personal schedules, and session-level check-in — all in one workspace.$c$,
    content = $c$<p>A conference lives or dies by its schedule. When you're juggling parallel tracks, dozens of speakers, and rooms that turn over every 45 minutes, the agenda is the single hardest thing to keep straight — and the thing attendees look at most. Geiger Events gives you a proper agenda builder, speaker pages that stay in sync with it, and a personal schedule attendees actually use, so the program you plan is the program they see.</p>

<h2>Build the schedule, track by track</h2>
<p>The agenda builder is where you sequence the whole event. Each session carries its own track, room, day, start and end time, and assigned speaker, so a multi-track program with several stages running at once stays organized instead of turning into a spreadsheet nobody trusts. Sessions move through their own statuses — draft while you're still shaping the lineup, scheduled once a slot is locked — and the stats bar shows how many sessions are confirmed, how many tracks run in parallel, and how many rooms are in use at a glance.</p>

<h3>Rooms, tracks, and timing that hold together</h3>
<p>Because room and time live on every session, you can see where two things collide before your attendees do. Give a keynote the main stage, split the afternoon into engineering and product tracks, and keep the whole thing readable from one screen. When plans shift — and they always do — you edit the session, not five different documents.</p>

<h2>Speaker profiles that stay in sync</h2>
<p>Every presenter gets a speaker record: name, title, company, bio, topics, headshot, and links to their social profiles and personal site. Track each speaker through their own pipeline — invited, confirmed, and beyond — so you always know who's actually locked in. Mark your marquee names as featured to highlight them on public speaker listings, and connect each speaker to the sessions they're presenting so the agenda and the speaker page never disagree.</p>

<p>Speaker sourcing usually starts earlier, with an open call. Our <a href="/features/events/call-for-papers">call for papers</a> tools collect and score session proposals, and the best submissions flow straight onto the agenda — the person you accept becomes a speaker and their talk becomes a session, without re-keying anything.</p>

<h2>A personal agenda for every attendee</h2>
<p>Nobody attends every session. My Agenda lets attendees browse the full program and save the talks they care about into a personal schedule, so a crowded multi-track day becomes a short, clear list of where they need to be and when. It's the difference between a program that's technically published and one people actually navigate.</p>

<h2>Check people into individual sessions</h2>
<p>For accredited programs, popular breakouts, or simply knowing which talks drew a crowd, session check-in records attendance at the session level, not just the front door. Scan attendees into a specific room and you get a real count of who was there — the same data that feeds continuing-education credits and post-event reporting. It works alongside event-wide <a href="/features/events/event-check-in-app">check-in and on-site operations</a>, so the door and the sessions share one attendee list.</p>

<h3>Why session-level data matters</h3>
<p>Knowing that four hundred people walked through the door tells you the event happened. Knowing which sessions filled the room, which speakers packed the house, and who sat through the workshop tells you what to do next year. Session check-in turns your agenda into a measurement tool, and it pairs naturally with <a href="/features/events/event-analytics">analytics and reporting</a> to show attendance and engagement across the whole program.</p>

<h2>One system, from planning to stage</h2>
<p>The agenda, the speakers, the personal schedules, and the session scans all read from the same records, so there's no export-and-reconcile step between the tool you plan in and the experience attendees get. Add <a href="/features/events/sponsors-exhibitors">sponsors and exhibitors</a> and you have the core of a full conference in one workspace. For the bigger picture — expo floors, housing, virtual rooms, and more — see how it all fits together for <a href="/solutions/events/conference-event-software">conferences and summits</a>.</p>

<p>Whether you're running a single-track community meetup or a several-hundred-session summit, the agenda builder scales to fit, and it feels the same to your attendees either way.</p>$c$
  where product = 'geiger-events' and page_type = 'feature' and slug = 'conference-agenda-speakers';

update public.dash_seo_pages set
    excerpt = $c$The Event Wall is your public storefront — a branded page that lists all your events at one custom URL, that fans can follow for updates on everything you put on next.$c$,
    hero_subheading = $c$The Event Wall lists everything you run at your own URL, styled to your brand — and lets fans follow you for whatever you put on next.$c$,
    content = $c$<p>Individual event pages sell one event. But people don't follow one event — they follow you. The Event Wall is your organizer storefront: a single public page that lists everything you have on, lives at your own URL, and lets fans follow you so they hear about the next one automatically. It is the front door to your whole calendar, not just tonight's show.</p>

<h2>One page for everything you run</h2>
<p>Your Event Wall lives at a shareable address — <em>/w/your-slug</em> — and pulls in your upcoming events into a clean, browsable grid. Attendees land once and see the full picture: what's next, what's featured, and how to grab a ticket. Instead of scattering links to a dozen separate event pages, you hand out one link that always shows your current lineup.</p>

<h3>Upcoming, past, and featured</h3>
<p>The wall can lead with the events you want front and center — a spotlight for your biggest date, featured cards for the rest — and order them by date or by what's newest. Show upcoming events by default, or let visitors browse past ones. Each card carries the essentials: date and time, venue and city, and a price cue, linking straight through to the event to buy.</p>

<h2>Make it look like you</h2>
<p>The wall is designed, not generic. Choose a theme and accent, set the content width, pick how many columns the grid uses, and choose between classic cards or image-forward overlay cards. Add a logo, a banner with your title and tagline, and a footer. Left-aligned or centered, spotlight or grid — the layout bends to your brand so the page reads as yours the moment someone arrives.</p>

<h3>Your own custom URL</h3>
<p>Claim a custom slug so the page sits at an address you can say out loud and print on a flyer. It is the link that goes in your bio, your emails, and your posts — one stable home for everyone who wants to know what you're doing next.</p>

<h2>Turn visitors into followers</h2>
<p>The wall is more than a listing; it is a subscription. Visitors can follow your organizer profile right from the page, so when you announce your next event they hear about it without you buying an ad. Every event you promote quietly grows an audience that comes back on its own — the compounding advantage of owning your storefront instead of renting attention. See <a href="/features/events/organizer-profiles-followers">organizer profiles and followers</a> for how that audience builds over time.</p>

<h2>Where the wall fits</h2>
<p>Each event on the wall is a full <a href="/features/events/event-page-builder">event page</a> with its own <a href="/features/events/event-ticketing-payments">ticketing</a> and checkout, and everyone who buys or follows flows into your <a href="/features/events/attendee-crm">attendee CRM</a>. The wall is the layer above them all — the branded index that ties your individual events into a recognizable presence. Set it up once and it keeps itself current as you add and finish events.</p>

<p>For organizers building something ongoing — a venue, a promoter brand, a community, a creator practice — the Event Wall is the difference between a series of transactions and an actual following. It costs nothing extra to publish; see the <a href="/pricing">pricing page</a> for how plans work. Give people one place to find you, one reason to follow, and every future event starts with a warmer audience.</p>$c$
  where product = 'geiger-events' and page_type = 'feature' and slug = 'organizer-event-page';

update public.dash_seo_pages set
    excerpt = $c$Manage sponsors and their tiers, sell reusable sponsorship packages, assign expo booths, capture exhibitor leads, and report sponsor ROI — the commercial side of your event in one place.$c$,
    hero_subheading = $c$Manage sponsor tiers, sell reusable packages, assign expo booths, capture exhibitor leads, and report sponsor ROI — the whole commercial side in one place.$c$,
    content = $c$<p>Sponsors and exhibitors fund the event, but they're usually managed in a mess of spreadsheets, slide decks, and email threads. Who's confirmed at which tier? Which booths are still open? Did the exhibitor actually get the leads they paid for? Geiger Events pulls the whole commercial side of your event into one workspace, so you can sell packages, assign the floor, capture leads, and show sponsors what they got.</p>

<h2>Sponsors and their tiers</h2>
<p>Every sponsor gets a record with their tier, committed amount, primary contact, website, logo, and the specific benefits they receive. Track each one through its own pipeline — from prospect to confirmed — so you always know what's signed versus still in conversation. The stats bar rolls up how many sponsors are confirmed, total sponsorship committed, and how many sit at your top tier, which turns "how's sponsorship going?" into a number you can answer instantly.</p>

<h3>Reusable sponsorship packages</h3>
<p>Instead of describing what a Gold sponsorship includes over and over, build it once. Sponsorship packages are reusable tiers with a price, a set number of available slots, and the benefits each one carries. Track slots sold against slots available so you know when a tier is nearly gone, and see the total value of your inventory if everything sells. For how pricing and fees work across the platform, see the <a href="/pricing">pricing page</a>.</p>

<h2>Assign the expo floor</h2>
<p>Expo booths give you the exhibitor floor as a set of records — each booth with its hall or zone, size, assigned exhibitor, and price. Move a booth from available to occupied as it's booked, filter by size, and see occupancy and revenue from occupied booths at a glance. When you're laying out the physical space, booths connect to your floor plans so the map and the roster describe the same room.</p>

<h3>Sponsor rooms and expo presence</h3>
<p>Beyond the physical floor, sponsors and exhibitors can host their own space at the event — a place to meet attendees, share materials, and run their presence. These sponsor-facing rooms are part of the virtual and hybrid experience; see how they fit alongside session streaming on our <a href="/solutions/events/virtual-hybrid-events">virtual and hybrid events</a> page.</p>

<h2>Capture the leads exhibitors came for</h2>
<p>The whole reason a company exhibits is to leave with leads. <a href="/features/events/lead-retrieval">Lead retrieval</a> lets exhibitors capture attendee contacts on the floor — scanning a badge to save who they talked to — instead of collecting business cards in a fishbowl. Those captured contacts become a clean, exportable list the exhibitor can actually follow up on, which is what makes them want to come back next year.</p>

<p>Because lead capture runs through the same check-in and badge system as the rest of the event, exhibitors scan the same <a href="/features/events/badge-printing">printed badges</a> attendees already wear — no separate app for attendees to install, no duplicate data to reconcile.</p>

<h2>Show sponsors their return</h2>
<p>A renewed sponsor is worth more than a new one, and renewals come from proof. Sponsor ROI reporting brings sponsorship into your <a href="/features/events/event-analytics">analytics and reporting</a>, so instead of a vague "it went great," you can show a sponsor concrete numbers — the exposure and engagement tied to their investment. That's the difference between a hopeful renewal email and a data-backed conversation.</p>

<h2>The commercial side, in one workspace</h2>
<p>Sponsors, packages, booths, leads, and ROI all read from the same records, so the money side of your event stops living in scattered files. Sell a package, assign a booth, hand the exhibitor a lead scanner, and report the results — without switching tools between each step. It sits right next to your <a href="/features/events/conference-agenda-speakers">agenda and speakers</a> as part of a complete conference, and scales from a single sponsored meetup to a full trade show floor.</p>$c$
  where product = 'geiger-events' and page_type = 'feature' and slug = 'sponsors-exhibitors';

update public.dash_seo_pages set
    excerpt = $c$Run a recurring community with beautiful event pages, free and paid tickets, a follower list that fills your next event, and check-in that actually works on the door.$c$,
    hero_subheading = $c$Beautiful pages, free and paid tickets, a follower list that fills your next event, and check-in that works on the door.$c$,
    content = $c$<p>You run a community — a meetup, a run club, a creator circle, a local music night — and the events are the easy part. The hard part is everything around them: chasing RSVPs across group chats, rebuilding the same event page every month, guessing how many people will actually show, and starting from zero every time because last month's attendees have no reason to come back. Most tools are either a bare RSVP link with no memory of your regulars, or an enterprise suite priced for a conference team you don't have.</p>

<h2>What breaks when you're growing a recurring community</h2>
<p>The friction compounds. A one-off RSVP form doesn't know who came last time, so you can't tell your regulars about the next one. Free tools stop where paid tickets begin, so the moment you want to cover venue costs you're bolting on a second platform. And the day-of scramble — a printed list, a volunteer squinting at names — undercuts the polish of everything you built before it.</p>

<h2>A home base for the whole community, not just one event</h2>
<p>Geiger Events treats your community as the thing that persists and each event as an instance of it. You get a public organizer presence people can follow, a contact book that remembers everyone who has ever attended, and event pages you can clone or template so the next one is a two-minute job instead of an afternoon.</p>

<h3>Pages worth sharing</h3>
<p>Build an event page with cover media, a rich description, location and time, and a custom URL using the <a href="/features/events/event-page-builder">visual page builder</a>. Save a look you like as a <a href="/features/events/event-templates">template</a>, or set up an <a href="/features/events/event-series-recurring">event series</a> for a weekly or monthly cadence so each edition inherits the last.</p>

<h3>Free and paid, from the same place</h3>
<p>Collect RSVPs for free gatherings and sell tickets when you need to cover a room, all through one <a href="/features/events/event-registration-rsvp">registration flow</a>. When you charge, you get proper <a href="/features/events/event-ticketing-payments">ticketing</a> — tiers, early-bird, discount codes — without switching tools. Fees are transparent and kept low; the exact numbers live on the <a href="/pricing">pricing page</a>.</p>

<h3>Momentum that carries to the next event</h3>
<p>An <a href="/features/events/organizer-profiles-followers">organizer profile</a> lets people follow you, so your audience compounds instead of resetting. Everyone who registers lands in your <a href="/features/events/attendee-crm">attendee CRM</a>, ready to be segmented and invited again. A visible "who's going" list adds the social proof that turns a maybe into a yes.</p>

<h3>Reach people where they are</h3>
<p>Send newsletters, invites, and automated reminders over <a href="/features/events/event-email-sms-marketing">email and SMS</a> so no-shows drop and your regulars never miss a date.</p>

<h2>The door, handled</h2>
<p>On the day, the <a href="/features/events/event-check-in-app">check-in app</a> scans QR tickets, works offline when the venue Wi-Fi doesn't, and shows real-time attendance so you know your numbers as the room fills. No printed list, no bottleneck at the entrance.</p>

<h2>What changes once you adopt it</h2>
<p>Your community stops living in scattered threads and starts compounding. Each event is faster to launch than the last, your follower list does the marketing, paid events are as easy as free ones, and the door runs itself. You spend your time on the part that matters — the actual gathering — instead of the logistics around it.</p>

<blockquote>Built for creators, communities, and local organizers who want beautiful pages, fast ticketing, and social momentum without enterprise pricing.</blockquote>

<p>See how the fees compare on the <a href="/pricing">pricing page</a>, or start building your first community event today.</p>$c$
  where product = 'geiger-events' and page_type = 'solution' and slug = 'community-event-platform';

update public.dash_seo_pages set
    content = $c$<p>A conference is a dozen events stacked into one, and every layer needs its own tooling. There's the multi-track agenda that changes weekly. The speakers who need bios collected, sessions assigned, and reminders sent. The sponsors expecting logo placement and lead capture. The hundreds or thousands of registrations flowing through tiers and discount codes. And the registration desk on day one, where a slow badge line becomes the first impression of the whole show. Most teams stitch this together from a registration tool, a spreadsheet for the agenda, an email chain with speakers, and a badge vendor who needs your data in their format by Tuesday.</p>

<h2>Where the conference stack falls apart</h2>
<p>The seams are where things break. Your registration numbers live in one system and your badge file in another, so the on-site list is always slightly stale. Speaker changes never make it to the printed program. Sponsors ask for a lead report you can only assemble by hand after the show. Every disconnect is manual reconciliation, and manual reconciliation at conference scale is where mistakes and long nights come from.</p>

<h2>One platform from call-for-papers to closing session</h2>
<p>Geiger Events keeps the whole conference in a single system, so the agenda, the people, the registrations, and the door all read from the same source of truth.</p>

<h3>Agenda and speakers that stay in sync</h3>
<p>Build a multi-track program with the <a href="/features/events/conference-agenda-speakers">agenda builder</a>, assign speakers to sessions, and collect submissions through a call-for-papers portal so proposals, bios, and headshots arrive structured instead of scattered across email. When a session moves, it moves everywhere — the public agenda, attendee schedules, and session check-in all update together.</p>

<h3>Sponsors and exhibitors, managed not chased</h3>
<p>Manage <a href="/features/events/sponsors-exhibitors">sponsors and exhibitors</a> with sponsorship packages, expo booths, and a floor plan, so every partner knows what they've bought and where they'll be. Exhibitors capture qualified contacts with <a href="/features/events/lead-retrieval">lead retrieval</a>, and you hand them a real report instead of a shoebox of business cards.</p>

<h3>Registration built for volume</h3>
<p>Sell passes at scale through proper <a href="/features/events/event-ticketing-payments">ticketing</a> — early-bird windows, tiered passes, group registration, access codes, and discount codes — with payments on Stripe and transparent, low fees detailed on the <a href="/pricing">pricing page</a>. Registration forms collect the dietary, accessibility, and session-preference details you'll actually need on-site.</p>

<h3>Badges and the registration desk</h3>
<p>On day one, print name badges on-site with <a href="/features/events/badge-printing">badge printing</a> that reads straight from your live registration data — no export, no vendor round-trip, no stale list. Attendees who register at the door get a badge the same way. The line moves, and the first thing people feel about your conference is that it's organized.</p>

<h3>Session check-in and attendance</h3>
<p>Scan attendees into individual sessions with the <a href="/features/events/event-check-in-app">check-in app</a> so you know real attendance per track, enforce room capacity, and give sponsors and speakers accurate numbers. It works offline when a packed ballroom kills the Wi-Fi, and shows live counts as rooms fill. For multi-day and recurring conferences, certificates and CEU credit can be issued off verified session attendance.</p>

<h2>What one system changes</h2>
<p>The registration desk runs off the same data as the marketing site. Speaker and agenda changes propagate instead of stranding a printed program. Sponsors get lead reports without you assembling them by hand. And you spend the weeks before the show refining the program instead of reconciling four tools that don't talk to each other. A conference has enough moving parts on its own — the software shouldn't add more.</p>

<blockquote>Built for conference, summit, and trade-event teams who want the agenda, speakers, sponsors, registration, badges, and session check-in reading from one source of truth.</blockquote>

<p>See how registration fees compare on the <a href="/pricing">pricing page</a>, or start planning your conference today.</p>$c$
  where product = 'geiger-events' and page_type = 'solution' and slug = 'conference-event-software';

update public.dash_seo_pages set
    excerpt = $c$Run field-marketing events on-brand and on-process — registration, team roles, on-site check-in, analytics, and an API to push attendance straight into your CRM and marketing stack.$c$,
    hero_subheading = $c$Branded registration, team roles, reliable check-in, analytics, and an API that pushes attendance straight into your CRM and marketing automation.$c$,
    content = $c$<p>Corporate and B2B events carry expectations a consumer ticket link never has to meet. The event page has to look like it came from your brand, not a generic marketplace. Multiple people on the team need access, but not all the same access. The data can't die in the platform — it has to flow into your CRM and marketing automation so sales can follow up and marketing can attribute pipeline. And when leadership asks what the event returned, "we sold some tickets" is not an answer. Field-marketing teams end up bolting a consumer event tool onto their real systems with a spreadsheet and a prayer.</p>

<h2>Where consumer event tools fail a B2B team</h2>
<p>The gaps are structural. The pages are branded for the platform, not for you. There's one login for a whole team, so access is all-or-nothing. And the data is a walled garden — you can export a CSV, but there's no clean, ongoing path into your CRM or data warehouse, which means attendance never becomes pipeline without manual re-keying. For a team measured on sourced and influenced revenue, that last gap is the whole game.</p>

<h2>Built to fit into a company, not around one event</h2>
<p>Geiger Events gives field-marketing and corporate teams the branding, controls, and data plumbing that make an event part of the go-to-market motion instead of a detour from it.</p>

<h3>On-brand pages and registration</h3>
<p>Build registration pages that look like your company with the <a href="/features/events/event-page-builder">event page builder</a> — your look, your custom URL, your content — and collect exactly the qualifying details you need through structured registration and <a href="/features/events/event-ticketing-payments">ticketing</a>. Free RSVP events, paid summits, and invite-only executive roundtables all run from the same flow, on Stripe payments with transparent low fees detailed on the <a href="/pricing">pricing page</a>.</p>

<h3>Team roles and controlled access</h3>
<p>A real team needs real permissions. Assign team members roles so the person running the door doesn't have billing access and the agency partner sees only what they should. Everyone works in the same workspace with the access appropriate to their job, instead of sharing one password.</p>

<h3>Check-in and reliable attendance data</h3>
<p>On-site, the <a href="/features/events/event-check-in-app">check-in app</a> scans attendees in, works offline when venue Wi-Fi fails, and shows live attendance — so your attended-versus-registered numbers are accurate, not estimated. That distinction matters when attendance is the metric that becomes a lead score.</p>

<h3>Analytics and an API that feeds your stack</h3>
<p>Track registration, attendance, and channel performance in built-in analytics, then push it where it belongs: the <a href="/features/events/api-webhooks">API and webhooks</a> let registrations and check-ins flow into your CRM and marketing automation in near real time, so sales gets fresh lists and marketing can attribute the event to pipeline without manual exports. Every attendee also lands in the <a href="/features/events/attendee-crm">attendee CRM</a> as a segmentable record you can carry into the next campaign or the next event.</p>

<h2>What changes when the event fits your systems</h2>
<p>Pages carry your brand instead of a platform's. Access matches roles instead of being all-or-nothing. And attendance data becomes CRM records and pipeline attribution automatically instead of a CSV someone re-keys at midnight. The event stops being a silo bolted onto your go-to-market stack and becomes a native part of it — which is the only way a field-marketing program scales past a handful of events a year.</p>

<blockquote>Built for corporate and B2B field-marketing teams who need branded pages, team roles, reliable check-in, and an API that turns attendance into CRM pipeline.</blockquote>

<p>See how pricing works on the <a href="/pricing">pricing page</a>, or start building your next field event today.</p>$c$
  where product = 'geiger-events' and page_type = 'solution' and slug = 'corporate-b2b-events';

update public.dash_seo_pages set
    content = $c$<p>You built an audience one post at a time, and now you want to bring them into a room — a workshop, a listening session, a paid drop, a late-night thing. But the tools for that feel like they were made for someone else. A generic ticketing site slaps its own brand on your event and skims a chunk you can't explain to anyone. A free RSVP link looks like a spreadsheet and forgets your people the moment the night ends. And nothing you use connects the event back to the audience you already have.</p>

<h2>The gap between having a following and filling a room</h2>
<p>The problem isn't reach — you have that. It's that every event starts from scratch. The people who came to the last thing aren't saved anywhere useful, so you re-announce to the void and hope. The checkout page looks nothing like the rest of your work, so the momentum you built dies at the payment step. And when you finally do sell tickets, the fees are a black box that eats into work you priced carefully.</p>

<h2>A setup that looks like you and pays like it should</h2>
<p>Geiger Events gives independent creators a page worth sharing, ticketing that keeps more of the money in your pocket, and an audience that compounds instead of resetting after every event.</p>

<h3>A page that matches your work</h3>
<p>Build an event page with your own cover media, a real description, location and time, and a clean custom URL using the <a href="/features/events/event-page-builder">visual page builder</a>. It looks like something you made, not a form you filled out — so sharing it feels on-brand instead of off. Run the same drop again and again? Save it as a <a href="/features/events/event-templates">template</a> so the next launch takes minutes.</p>

<h3>Ticketing that respects the price you set</h3>
<p>Sell tickets — general admission, early-bird tiers, limited drops — through proper <a href="/features/events/event-ticketing-payments">ticketing and payments</a>, powered by Stripe so money lands where it should. Fees are transparent and kept low, which matters when you're the one who priced the work; the real numbers live on the <a href="/pricing">pricing page</a> instead of buried in a checkout. Add <a href="/features/events/discount-codes-promo">discount codes</a> for your close circle, collaborators, or an early list.</p>

<h3>An audience that carries to the next event</h3>
<p>An <a href="/features/events/organizer-profiles-followers">organizer profile</a> lets people follow you, so the audience you build at one event is already there for the next. Everyone who buys or RSVPs lands in your <a href="/features/events/attendee-crm">attendee CRM</a> — a real contact list you own, ready to invite again, segment, or reward. You stop renting your audience from an algorithm every single time.</p>

<h3>Reminders that cut the no-shows</h3>
<p>Announce the next thing, follow up with people who almost bought, and send day-of reminders over <a href="/features/events/event-email-sms-marketing">email and SMS</a> — so the room is as full as the sales page said it would be.</p>

<h2>The door, without the awkwardness</h2>
<p>On the night, scan QR tickets from your phone with the <a href="/features/events/event-check-in-app">check-in app</a>. It works offline when the venue Wi-Fi doesn't, so there's no fumbling at the entrance and no printed list — just a quick scan and a real count of who's actually in.</p>

<h2>What changes</h2>
<p>Your events stop feeling like a side quest bolted onto your work and start feeling like part of it. The page looks like you, the money makes sense, and the people who show up become an audience you can invite back — instead of strangers you have to find again next time.</p>

<blockquote>For creators who want beautiful pages, ticketing that keeps more of the money, and a following that shows up again — without enterprise pricing or someone else's brand on your night.</blockquote>

<p>Compare the fees on the <a href="/pricing">pricing page</a>, or build your first event page today.</p>$c$
  where product = 'geiger-events' and page_type = 'solution' and slug = 'creator-events';

update public.dash_seo_pages set
    hero_subheading = $c$Transparent, lower fees, pages that look like your brand, and an audience you actually own — not one you rent back one event at a time.$c$,
    content = $c$<p>You picked a big-name ticketing platform because it was the obvious default, and it got you selling. But somewhere between the fee line on every order and the event page that looks exactly like ten thousand others, it started to feel like you were building someone else's business. The fees are hard to predict and take a bite you feel on every ticket. The page carries the platform's brand more than yours. And the audience you worked to build isn't really yours — it's the marketplace's, rented back to you one event at a time.</p>

<h2>The three costs organizers actually feel</h2>
<p>The frustration usually comes down to three things. First, <strong>fees</strong> — opaque, layered, and higher than you'd like, eating margin you'd rather keep or pass to attendees. Second, <strong>generic pages</strong> — a templated listing that makes your event look like every other listing, when the page is often the first impression a buyer gets. Third, <strong>a borrowed audience</strong> — your attendees flow into a directory, not a relationship you own, so every event starts closer to zero than it should.</p>

<h2>An alternative that treats it like your business</h2>
<p>Geiger Events is built on the opposite premise: the event, the page, the fees, and the audience should all work in your favor.</p>

<h3>Transparent, lower fees</h3>
<p>Fees are kept low and stated plainly, so you can see what you'll pay and keep more of every sale. We don't publish a number here that could go stale — the current, specific pricing lives on the <a href="/pricing">pricing page</a>, laid out so there are no surprises on the order summary. Payments run on Stripe, the same trusted rails you already know, so lower cost doesn't mean a sketchier checkout.</p>

<h3>Pages that look like yours</h3>
<p>Build an event page with real cover media, a rich description, and a custom URL using the <a href="/features/events/event-page-builder">visual page builder</a> — a page that represents your brand instead of a marketplace's template. The first impression a buyer gets is your event, not a directory listing surrounded by competitors.</p>

<h3>Ticketing with real depth</h3>
<p>Underneath the nicer page is <a href="/features/events/event-ticketing-payments">ticketing</a> that does the serious work: tiers, early-bird windows, discount codes, group orders, and access codes. Free RSVPs and paid tickets run from the same flow, so you're not bolting a second tool on the moment you start charging.</p>

<h3>An audience you actually own</h3>
<p>This is the real difference. Everyone who registers lands in your <a href="/features/events/attendee-crm">attendee CRM</a> as a contact you own, and an organizer profile lets people follow you directly. Instead of renting reach from a marketplace each time, you build a following that carries from one event to the next — a "who's going" list adds social proof, and your follower base does the marketing for your next date. Over a year of events, an owned audience compounds; a borrowed one resets.</p>

<h2>Switching without losing a step</h2>
<p>The move is easier than it looks because the fundamentals are familiar — sell tickets, scan people in — just with more of the value staying on your side. The <a href="/features/events/event-check-in-app">check-in app</a> scans QR tickets, works offline when venue Wi-Fi drops, and shows live attendance, so the door runs at least as smoothly as what you're leaving. For organizers who run a series, a growing follower list and reusable event setup mean each new date launches faster than the last.</p>

<h2>What changes when you own the stack</h2>
<p>You keep more of every sale because fees are lower and legible. Your events look like your brand because the page is yours. And your audience compounds because contacts and followers belong to you, not a directory you pay to appear in. The default was convenient, but convenient was quietly building someone else's asset. This builds yours.</p>

<blockquote>Built for organizers leaving a marketplace who want lower, transparent fees, pages that look like their brand, and an audience they actually own.</blockquote>

<p>Compare the fees for yourself on the <a href="/pricing">pricing page</a>, or start building your first event today.</p>$c$
  where product = 'geiger-events' and page_type = 'solution' and slug = 'eventbrite-alternative';

update public.dash_seo_pages set
    content = $c$<p>A festival is a hundred small operations pretending to be one event. Weekend passes, day tickets, camping add-ons, and VIP all have to sell without stepping on each other. Thousands of people arrive at once across several gates, and your scanners need to keep up when the field has no signal. And underneath it all is one number you cannot get wrong — capacity — because oversell it and you have a safety problem, undersell it and you left money on the table.</p>

<h2>Why multi-day events overwhelm normal tools</h2>
<p>Single-event ticketing buckles here. It can't cleanly model a weekend pass alongside single days and add-ons. It assumes one entrance, not a main gate plus camping plus a VIP zone. It falls over the moment the connection drops in a field. And it treats capacity as a soft cap instead of a hard limit you're accountable for. Every one of those gaps turns into a queue, a radio call, or a spreadsheet reconciliation at 2am.</p>

<h2>Ticketing that scales to a field</h2>
<p>Geiger Events is built for the shape of a multi-day event: layered tiers and bundles, many gates and zones, check-in that survives no signal, and capacity you actually control.</p>

<h3>Tiers, bundles, and passes</h3>
<p>Model weekend passes, day tickets, camping, and VIP as distinct tiers and bundles through <a href="/features/events/event-ticketing-payments">ticketing and payments</a>, powered by Stripe. Move early-bird into later pricing automatically, and layer <a href="/features/events/dynamic-ticket-pricing">dynamic pricing</a> so tiers step up as they sell. Fees are transparent and kept low across your whole run — the numbers are on the <a href="/pricing">pricing page</a>, not hidden in a per-ticket line.</p>

<h3>Many gates, many zones</h3>
<p>Scan thousands of arrivals across multiple entrances at once with the <a href="/features/events/event-check-in-app">check-in app</a> and multi-gate, multi-zone control — so a weekend pass opens the right areas and a day ticket doesn't. Staff on every gate see the same live picture instead of running separate lists.</p>

<h3>Offline when the field has no bars</h3>
<p>The check-in app works offline and syncs when it reconnects, so a dead zone at the back gate never stops the line. Scanning keeps working whether or not the signal does — the single most important thing a festival gate needs.</p>

<h3>Capacity you can defend</h3>
<p>Hold each ticket type and the overall event to a hard number, with real-time attendance updating as people flow through the gates. You always know how many are inside, per zone and overall, so capacity is a fact on a screen — not a guess on a radio.</p>

<h2>After the gates close</h2>
<p>Every attendee lands in your <a href="/features/events/attendee-crm">attendee CRM</a>, so next year's on-sale starts with a real audience instead of a cold post. Pull sales, attendance, and gate flow into <a href="/features/events/event-analytics">analytics and reporting</a> to see what sold, when, and where the pressure was — then plan the next edition on numbers, not memory.</p>

<h2>What changes</h2>
<p>The festival stops feeling like a stack of tools duct-taped together. Passes and add-ons sell without conflict, every gate reads from the same live count, offline stops being a crisis, and capacity is something you hold rather than hope for. The weekend runs on a system instead of on radios and adrenaline.</p>

<blockquote>For festivals and multi-day organizers who need layered tiers, multi-gate and zoned entry, offline check-in, and capacity control that holds under real crowds.</blockquote>

<p>See how the fees work across a full run on the <a href="/pricing">pricing page</a>, or start building your festival today.</p>$c$
  where product = 'geiger-events' and page_type = 'solution' and slug = 'festival-ticketing';

update public.dash_seo_pages set
    excerpt = $c$Put up a simple paid event or free RSVP in minutes, send reminders that fill the room, and turn one-time attendees into repeat customers with a contact list you own.$c$,
    hero_subheading = $c$Simple paid events and RSVPs, reminders that fill the room, and a customer list you own.$c$,
    content = $c$<p>You run a business, not an events team — but events are how you fill slow nights, launch something new, and give regulars a reason to come back. The trouble is that setting one up feels out of proportion to the payoff. The ticketing sites are built for arena tours, the free tools look unprofessional next to your storefront, and none of them help with the part that actually matters to a local business: getting the same people to come back next time. So you run one event, it goes fine, and then everyone you gathered disappears.</p>

<h2>Why events feel like too much work for a small business</h2>
<p>The tools are the wrong size. Enterprise ticketing is overkill and priced like it. A bare RSVP form doesn't look like your brand and forgets everyone the second it's over. Reminders are manual, so a class or a tasting you promoted three weeks ago runs to a half-empty room. And there's no thread connecting the people who came tonight to your next event — the one lever that turns events from a one-off into a habit for your regulars.</p>

<h2>Right-sized events that bring people back</h2>
<p>Geiger Events is quick to set up, looks like your business, and — most importantly for a local shop — turns the people who show up into a list you can invite again.</p>

<h3>Live in minutes, looks professional</h3>
<p>Take free RSVPs or sell paid spots with a simple <a href="/features/events/event-registration-rsvp">registration flow</a>, on a page you build in minutes with the <a href="/features/events/event-page-builder">visual page builder</a>. It carries your name and looks like part of your storefront, not a generic form — so sharing it on your socials or in the shop feels on-brand.</p>

<h3>Charge when it's paid, cleanly</h3>
<p>When the class, tasting, or dinner is paid, collect it through <a href="/features/events/event-ticketing-payments">ticketing and payments</a> powered by Stripe — no second tool, no complexity you don't need. Fees are transparent and kept low, which matters on a small margin; the numbers are on the <a href="/pricing">pricing page</a>.</p>

<h3>Reminders that fill the room</h3>
<p>Send confirmations and automated reminders as the date nears over <a href="/features/events/event-email-sms-marketing">email and SMS</a>, so the people who signed up actually show up. It's the difference between a full room and a quiet one, and it runs on its own once you set it.</p>

<h3>Regulars you can invite again</h3>
<p>Everyone who registers lands in your <a href="/features/events/attendee-crm">contact list</a> — a customer list you own, not one you rent. Announce your next event to the people who came to the last one and it fills faster, because you're inviting regulars instead of chasing strangers. That's how a one-off event becomes a repeat-customer engine.</p>

<h2>What changes</h2>
<p>Events stop feeling like a project and start feeling like a normal part of running the place. You can put one up on a Tuesday, it looks like your business, reminders keep the room full, and every event grows a customer list that makes the next one easier. The gathering does double duty — a good night now, and a reason to come back later.</p>

<blockquote>For local shops, restaurants, studios, and small businesses that want simple paid events and RSVPs, reminders that fill the room, and regulars they can invite back.</blockquote>

<p>See the fees on the <a href="/pricing">pricing page</a>, or put up your first event today.</p>$c$
  where product = 'geiger-events' and page_type = 'solution' and slug = 'local-business-events';

update public.dash_seo_pages set
    excerpt = $c$Sell membership plans, gate registration and pricing to members, run your recurring calendar without rebuilding it, and keep your whole roster in one CRM.$c$,
    hero_subheading = $c$Membership plans, member-gated registration and pricing, a self-building recurring calendar, and one roster.$c$,
    content = $c$<p>Running a membership organization means the events and the members are the same problem. Members expect a full calendar — monthly meetings, socials, an annual thing — and they expect their membership to actually mean something when they register: their spot, their price, member-only access. But most event tools treat every event as a stranger walking up to buy a ticket. They don't know who's a member, they can't gate a registration, and they force you to rebuild the same recurring meeting from scratch every single month.</p>

<h2>Why generic event tools fight a membership</h2>
<p>The mismatch is structural. A ticketing site has no concept of "member," so member pricing becomes an honor-system code you police by hand. It can't restrict a registration to current members, so member-only events leak to anyone with the link. It has no memory of your recurring calendar, so your admin re-creates the monthly meeting twelve times a year. And your member list lives in one system while your event attendance lives in another, so you never quite know who's active and who's drifting.</p>

<h2>Members and events, finally in one system</h2>
<p>Geiger Events treats membership as the layer underneath your calendar: plans people join, registration and pricing that recognize them, a recurring schedule that builds itself, and one roster that ties it all together.</p>

<h3>Plans people actually join</h3>
<p>Sell <a href="/features/events/memberships">membership plans</a> that unlock member pricing and access, collected through Stripe. Membership becomes a real record on a person, not a spreadsheet flag — so the system knows who's current and who's lapsed without you checking.</p>

<h3>Registration that knows who's a member</h3>
<p>Gate <a href="/features/events/event-registration-rsvp">registration</a> so member-only events are actually member-only, and members get their pricing automatically at checkout instead of hunting for a code. The right people get the right access without you standing at the gate.</p>

<h3>A calendar that builds itself</h3>
<p>Set your monthly meeting or recurring social up once as an <a href="/features/events/event-series-recurring">event series</a>, and each edition inherits the last — page, settings, and access — so your admin stops rebuilding the same event on a loop. Save your common formats as <a href="/features/events/event-templates">templates</a> for one-click new events.</p>

<h3>One roster, always current</h3>
<p>Members, guests, and attendees all live in one <a href="/features/events/attendee-crm">CRM</a>, so you can see who's active, who came to what, and who's slipping away — then reach them with renewals, invites, and reminders over <a href="/features/events/event-email-sms-marketing">email and SMS</a>. Retention becomes something you can see and act on, not guess at.</p>

<h2>What changes</h2>
<p>Your membership and your events stop being two disconnected systems. Members get recognized the moment they register, member-only stays member-only, the recurring calendar runs itself, and one roster tells you the truth about who's engaged. Your admin gets their month back and your members feel like membership means something.</p>

<blockquote>For membership orgs, clubs, and associations that need member plans, member-gated registration, a self-building recurring calendar, and one roster tying members to events.</blockquote>

<p>See how plans and fees work on the <a href="/pricing">pricing page</a>, or set up your membership and calendar today.</p>$c$
  where product = 'geiger-events' and page_type = 'solution' and slug = 'membership-organizations';

update public.dash_seo_pages set
    excerpt = $c$Run livestreams, webinars, and breakout rooms gated by ticket, keep in-person and online audiences on one registration, and turn every session into on-demand replay.$c$,
    hero_subheading = $c$Livestream, webinar, and breakout rooms gated by ticket, one audience across in-person and online, and every session as on-demand replay.$c$,
    content = $c$<p>Running an event online is deceptively hard. The video part looks solved — plenty of tools stream a talk — but the event part isn't. You still have to sell or gate access, know who actually attended which session, keep an in-person crowd and a remote crowd on the same page, and turn the whole thing into something people can watch afterward. So virtual events end up glued together from a webinar tool, a separate ticketing link, a spreadsheet matching registrations to stream logins, and a scramble to post recordings a week later once the momentum is gone.</p>

<h2>The seam between "streaming" and "an event"</h2>
<p>A meeting link isn't an event. It doesn't know who paid, it can't hold a paid session behind a ticket, and it forgets everyone the moment the call ends. For hybrid events the gap is worse: your in-person registrations and your online ones live in two different systems, so you can never see the full audience, and the online attendees feel like an afterthought instead of part of the room.</p>

<h2>Access, sessions, and audience in one system</h2>
<p>Geiger Events treats the stream as one part of an event that also has tickets, a schedule, an audience, and an afterlife — all managed together.</p>

<h3>Rooms gated by ticket</h3>
<p>Host talks in <a href="/features/events/livestream-webinar-rooms">livestream and webinar rooms</a>, and run smaller sessions in breakout rooms. Access is controlled by the ticket someone holds, so a paid track, a members-only session, or an all-access pass each open the right rooms and nothing else. There's no separate login list to reconcile — the ticket is the key.</p>

<h3>One registration for in-person and online</h3>
<p>Sell in-person, virtual, and hybrid passes from the same <a href="/features/events/event-ticketing-payments">ticketing</a> flow, with tiers and discount codes, payments on Stripe, and transparent low fees detailed on the <a href="/pricing">pricing page</a>. Because it's one registration, your <a href="/features/events/attendee-crm">attendee CRM</a> holds the complete audience — everyone who showed up in the room and everyone who joined the stream — instead of splitting them across tools you have to merge later.</p>

<h3>Engagement that makes online feel live</h3>
<p>Keep remote attendees participating with live polls and Q&A during sessions, so the online audience is contributing rather than passively watching. For hybrid events, the same interaction layer lets in-room and at-home attendees answer the same poll and ask the same speaker, which is what actually makes hybrid feel like one event instead of two.</p>

<h3>Recordings and replay by default</h3>
<p>Sessions become recordings and on-demand replay, so registrants who missed a slot can catch up and post-event access has real value. The replay lives with the same event and the same access rules, so a ticket that unlocked the live session unlocks the recording too — no re-uploading to a third-party host, no separate gate.</p>

<h2>Check-in works online too</h2>
<p>Knowing who attended is as important virtually as it is on a door. Session-level attendance shows you which talks drew a crowd and which registrants actually watched, feeding the same live numbers you'd get from an in-person <a href="/features/events/event-check-in-app">check-in app</a>. For hybrid events, on-site attendees scan in while online attendees are tracked by session entry, so your attendance picture covers the whole audience.</p>

<h2>What changes when it's one platform</h2>
<p>Access is enforced by the ticket instead of a copied-over login list. Your audience is whole instead of split down the in-person/online seam. Sessions turn into replay automatically instead of a post-event chore. And engagement makes the online crowd part of the event rather than a stream in the corner. The video was never the hard part — the event around it was, and that's the part this handles.</p>

<blockquote>Built for teams running virtual and hybrid events who want rooms gated by ticket, one audience across in-person and online, and every session available as replay.</blockquote>

<p>See how pass pricing works on the <a href="/pricing">pricing page</a>, or start building your virtual or hybrid event today.</p>$c$
  where product = 'geiger-events' and page_type = 'solution' and slug = 'virtual-hybrid-events';

update public.dash_seo_pages set
    excerpt = $c$Take registrations with the details you need, cap every seat, run a waitlist that fills cancellations, send reminders that cut no-shows, and charge for seats — all in one place.$c$,
    hero_subheading = $c$The right questions, a hard cap, a waitlist that refills, reminders that cut no-shows, and paid seats in one place.$c$,
    content = $c$<p>Running a workshop or a class means living inside a seat count. There are only so many spots in the room, and every one of them needs the right person in it with the right information attached — skill level, dietary needs, what they want to get out of the day. Registrations trickle in across email and DMs, cancellations open holes you scramble to refill, and the people who signed up three weeks ago quietly forget to show. The teaching is the easy part; the roster is where it all goes sideways.</p>

<h2>The quiet chaos of managing seats</h2>
<p>A plain sign-up link doesn't ask the questions you actually need, so you chase details one reply at a time. It doesn't know when you're full, so you either oversell a room or manually count. When someone drops, the seat sits empty because there's no line to pull from. And nothing nudges registrants as the date approaches, so a class you spent weeks preparing runs half-empty to a no-show list.</p>

<h2>Registration that respects the seat count</h2>
<p>Geiger Events gives hosts a registration flow built around limited seats: the right questions up front, a hard cap, a waitlist that does the refilling, reminders that get people there, and paid seats when you charge.</p>

<h3>Ask what you actually need</h3>
<p>Build a <a href="/features/events/event-registration-rsvp">registration form</a> that collects exactly what matters for your session — experience level, goals, dietary and accessibility needs, custom questions — so everyone arrives prepared and you arrive knowing your room. No more piecing details together from a dozen replies.</p>

<h3>A hard cap and a waitlist that works</h3>
<p>Set a capacity limit and the form closes itself the moment the last seat goes — no oversold rooms. Turn on a waitlist and cancellations get backfilled automatically from the people who wanted in, so a drop-out is a refill instead of an empty chair. Running the same class monthly? Save it as a <a href="/features/events/event-series-recurring">series</a> so each session inherits the last.</p>

<h3>Reminders that actually cut no-shows</h3>
<p>Send confirmations when someone registers and automated reminders as the date nears over <a href="/features/events/event-email-sms-marketing">email and SMS</a>. The single biggest lever on attendance is a well-timed nudge, and it runs on its own once you set it.</p>

<h3>Charge for seats without a second tool</h3>
<p>When your workshop is paid, collect it through <a href="/features/events/event-ticketing-payments">ticketing and payments</a> powered by Stripe — early-bird pricing, discount codes for returning students, the works — from the same page people register on. Fees are transparent and kept low; see the numbers on the <a href="/pricing">pricing page</a>.</p>

<h2>Your students, remembered</h2>
<p>Everyone who registers lands in your <a href="/features/events/attendee-crm">contact list</a>, so returning students are already there for the next session. Announce your next class to people who've taken one before and it fills faster — because you're inviting an audience, not finding one.</p>

<h2>What changes</h2>
<p>The roster stops being a source of dread. Registrations arrive complete, the room never oversells, cancellations refill themselves, reminders bring people through the door, and paid seats collect without a bolt-on. You get to focus on teaching the class instead of assembling the list of who might come.</p>

<blockquote>For workshop, class, and course hosts who need proper registration, hard seat caps, a working waitlist, reminders that cut no-shows, and paid seats in one place.</blockquote>

<p>Compare the fees on the <a href="/pricing">pricing page</a>, or set up your first class registration today.</p>$c$
  where product = 'geiger-events' and page_type = 'solution' and slug = 'workshop-class-registration';

update public.dash_seo_pages set
    content = $c$<p>You evaluated a big enterprise event suite because it does everything — registration, venue sourcing, an attendee hub, onsite check-in, badging, virtual delivery, travel and housing. Then reality set in. The demo took weeks to schedule, the price came back as a custom quote you had to negotiate, and the platform assumes a full-time events team to drive it. If you run a handful of conferences, summits, or member events a year, you end up paying for depth you never touch and configuring modules you don't need before you can sell a single seat.</p>

<h2>Where enterprise suites get heavy</h2>
<p>The frustration is rarely the feature list — it's the weight around it. First, <strong>pricing you can't see</strong>: a custom-quote model means you can't compare cost to value until you're deep in a sales process. Second, <strong>setup time</strong>: powerful configuration also means a steep ramp, admin certifications, and a build that outlasts the event you're planning. Third, <strong>scale assumptions</strong>: the tool is designed for organizations running large, complex programs, so a lean team inherits complexity meant for someone else. When you mostly need registration, a clean agenda, fast check-in, and badges, the enterprise stack is a lot of platform to carry.</p>

<h2>An alternative sized for the team you actually have</h2>
<p>Geiger Events covers the essentials a conference genuinely runs on, in a platform you can stand up yourself and pricing you can read before you commit.</p>

<h3>Registration and ticketing without the ramp</h3>
<p>Build the registration flow, ticket tiers, early-bird windows, and discount codes with <a href="/features/events/event-ticketing-payments">ticketing and payments</a> that a free RSVP and a paid pass share. Payments run on Stripe, the rails you already trust, and there's no separate onboarding project before you can open sales.</p>

<h3>Agenda and speakers, built in</h3>
<p>Program your sessions and tracks and publish speaker profiles with the <a href="/features/events/conference-agenda-speakers">agenda builder and speaker pages</a> — the schedule attendees actually plan their day around, without configuring a module suite to get there.</p>

<h3>Onsite check-in and badges that keep the door moving</h3>
<p>The <a href="/features/events/event-check-in-app">check-in app</a> scans QR tickets, works offline when venue Wi-Fi drops, and shows live attendance, while <a href="/features/events/badge-printing">on-site badge printing</a> hands attendees a name badge as they arrive. That's the operational core of a conference — registration in, badge out, count on the dashboard — without an enterprise onsite package.</p>

<h3>Sponsors and analytics in the same place</h3>
<p>Give partners visibility with <a href="/features/events/sponsors-exhibitors">sponsor and exhibitor pages</a>, and watch sales, attendance, and check-in numbers in one organizer dashboard — the reporting a lean team needs to prove the event worked, not a cross-event ROI warehouse you'll never fully use.</p>

<h2>Pricing you can actually compare</h2>
<p>The biggest difference is legibility. Instead of a custom quote gated behind a sales cycle, our current pricing is published in the open on the <a href="/pricing">pricing page</a>, so you can weigh cost against value on your own timeline. Compare it directly to the enterprise suite's own quote — we'd rather you decide with real numbers in front of you than take a positioning claim on faith. For a team that runs a few events a year, transparent pricing usually beats paying an enterprise minimum for capacity you don't consume.</p>

<h2>When the enterprise suite still makes sense</h2>
<p>To be fair: if your program depends on venue sourcing, housing and travel management, or a large virtual-conference production stack, a full enterprise suite is built for exactly that, and it's worth the weight. Geiger Events is the alternative for the far more common case — a smaller team that wants modern registration, a real agenda, fast check-in, and badges without buying, learning, and staffing an enterprise platform to get them. If you later grow into conferences and summits, our <a href="/solutions/events/conference-event-software">conference event software</a> scales with you.</p>

<h2>What changes when the tool fits the team</h2>
<p>You launch in days, not a quarter. You see the price before you sign. And the people running the event spend their time on the program instead of on platform administration. The essentials — registration, ticketing, agenda, check-in, badges — carry most conferences just fine, and doing them well on a modern, transparent platform is a better trade than owning enterprise depth you rarely reach.</p>

<blockquote>Built for lean event teams who want the conference essentials — registration, ticketing, agenda, check-in, and badges — on a modern platform with pricing they can read up front.</blockquote>

<p>Compare the cost for yourself on the <a href="/pricing">pricing page</a>, or start building your first event today.</p>$c$
  where product = 'geiger-events' and page_type = 'solution' and slug = 'cvent-alternative';

update public.dash_seo_pages set
    content = $c$<p>You started with a tool that made a beautiful event page in about a minute, and for a while that was exactly right — calendars, reminders, a following that came back each month. Then the events got bigger. You wanted a tier for early birds and a higher one for the door. You wanted to hold a block of seats, stop resellers from flipping the good ones, and run a check-in line that didn't stall when the venue Wi-Fi dropped. And on paid events, the platform fee started to feel like a tax on the growth you'd built. The page still looks great. The machinery underneath just isn't keeping up.</p>

<h2>Where a lightweight community tool runs out of room</h2>
<p>The frustration is specific. First, <strong>shallow ticketing</strong> — a paid ticket and an RSVP, but not the tiers, timed windows, add-ons, and controlled resale a real paid event needs. Second, <strong>thin door operations</strong> — check-in that works until the line is long and the signal is weak. Third, <strong>a platform fee on paid events</strong> that quietly scales with your success. None of this means the tool was wrong to start with. It means you've outgrown it.</p>

<h2>An alternative that keeps the good parts</h2>
<p>Geiger Events is built for the organizer who loves the modern, community-first experience but now needs the depth underneath it — without giving up the page that made people show up in the first place.</p>

<h3>The clean page and community feel, kept</h3>
<p>Build an event page with real cover media, a rich description, and a custom URL in the <a href="/features/events/event-page-builder">visual page builder</a>. An <a href="/features/events/organizer-profiles-followers">organizer profile with followers</a> means the audience you grow carries from one date to the next, and a "who's going" list adds the social proof that fills a room. If you run a monthly meetup or a recurring series, that following is the engine — and it stays yours.</p>

<h3>Ticketing with real depth</h3>
<p>This is where the upgrade shows. <a href="/features/events/event-ticketing-payments">Ticketing</a> handles multiple tiers, early-bird timed windows, discount codes, group orders, and add-ons from one flow. For seated rooms you can hold and assign specific seats, and controls that discourage scalping and reselling keep the good inventory in real fans' hands. Free RSVPs and paid tickets live in the same place, so charging money doesn't mean bolting on a second product.</p>

<h3>On-site operations that hold up</h3>
<p>The <a href="/features/events/event-check-in-app">check-in app</a> scans QR tickets, keeps working offline when venue Wi-Fi drops, supports door sales for walk-ups, and shows live attendance as people arrive. It's the difference between a smooth entrance and a bottleneck at the one moment your attendees judge the whole event.</p>

<h3>Transparent, lower fees</h3>
<p>Many community tools charge a platform fee on paid events, often reduced only if you move up to a monthly plan. We keep fees low and state them plainly instead of publishing a number here that could go stale — the current specifics live on the <a href="/pricing">pricing page</a>, and it's worth comparing them directly against the platform fee you pay today. Payments run on Stripe, the same trusted checkout rails, so lower cost doesn't mean a rougher buying experience for your guests.</p>

<h2>Moving over without losing momentum</h2>
<p>The switch is gentle because the fundamentals are familiar — make a page, share it, welcome your followers, scan people in. What changes is the ceiling. Everyone who registers lands in your <a href="/features/events/attendee-crm">attendee CRM</a> as a contact you own, so segmentation, reminders, and the invite for your next date all draw from a list that belongs to you. For a recurring organizer, reusable setup and a growing follower base mean each new event launches faster than the last.</p>

<h2>What you gain by leveling up the stack</h2>
<p>You keep the modern page and the community energy that made the lightweight tool feel good. You add ticketing deep enough for serious paid events, door operations that don't buckle under a real crowd, and fees that stay legible as you grow. The clean starting point was never the problem — the low ceiling was. This raises it without asking you to trade away the parts you liked.</p>

<blockquote>For organizers who love a modern, community-first event tool but have outgrown its ticketing, check-in, and platform fees.</blockquote>

<p>Compare the fees for yourself on the <a href="/pricing">pricing page</a>, or start building your next event today.</p>$c$
  where product = 'geiger-events' and page_type = 'solution' and slug = 'luma-alternative';

update public.dash_seo_pages set
    content = $c$<p>The invite tool you use is genuinely fun. People RSVP by text without making an account, the guest list has visible energy, everyone drops photos in afterward, and it never feels like paperwork. That casual, social feel is a real strength — until the party grows into something you need to run. Now you want to cap the room before it overfills, sell a ticket instead of chasing a chip-in, know who actually walked in versus who just tapped "going," and remember the regulars so your next event isn't a cold start. The social magic is still there. The organizer tools underneath just aren't.</p>

<h2>Where a social invite tool stops short</h2>
<p>The gap shows up the moment money and scale enter. First, <strong>no real ticketing</strong> — casual payments and a guest-paid fee are fine for a chip-in, but not for tiers, timed sales, and add-ons. Second, <strong>loose capacity and check-in</strong> — an RSVP count isn't a door you can control, and a tap isn't a scan. Third, <strong>no memory</strong> — guests scatter after the event instead of becoming a list you can invite again. That easygoing energy is worth keeping. It just needs a real spine.</p>

<h2>An alternative that keeps the fun and adds the machinery</h2>
<p>Geiger Events is built so the social side stays social while the organizer side grows up — the same warm, shareable invite, now backed by tools that hold up when the event gets serious.</p>

<h3>The social energy, kept</h3>
<p>Your event still lives on a shareable page with real cover media, a custom URL, and a visible "who's going" list that creates the same momentum a great invite does — built in the <a href="/features/events/event-page-builder">visual page builder</a>. An <a href="/features/events/organizer-profiles-followers">organizer profile with followers</a> turns a one-off crowd into an audience that comes back, so the energy compounds instead of resetting after every party.</p>

<h3>Real ticketing, when you're ready to charge</h3>
<p>When a get-together becomes a ticketed event, <a href="/features/events/event-ticketing-payments">ticketing</a> is right there: multiple tiers, early-bird windows, discount codes, group orders, and add-ons — with free RSVPs and paid tickets running from the same flow. Payments run on Stripe, so checkout feels trustworthy to guests, and fees stay low and legible rather than guessed at (compare them on the <a href="/pricing">pricing page</a>).</p>

<h3>Capacity and check-in you can actually run</h3>
<p>Set a real capacity so the room can't oversell, then run the door with the <a href="/features/events/event-check-in-app">check-in app</a>: it scans QR tickets, works offline when the signal is weak, takes walk-up door sales, and shows live attendance. You'll know who's genuinely in the room, not just who tapped a button.</p>

<h3>A CRM that remembers your guests</h3>
<p>This is the piece a casual tool can't give you. Everyone who registers lands in your <a href="/features/events/attendee-crm">attendee CRM</a> as a contact you own — so the regulars, the big spenders, and the first-timers are all remembered. Your next event starts with a list, a reminder, and the followers who already love your parties, instead of a blank guest field.</p>

<h2>Growing up without getting boring</h2>
<p>The move doesn't cost you the vibe. Guests still get a fun, low-friction page and a lively guest list; you get capacity control, real tickets, a door that scans, and a memory that carries forward. The casual tool was perfect for the first few parties — it just wasn't built to help you run the tenth one, sell out the room, and turn a crowd into a following.</p>

<h2>What changes when the social tool grows a spine</h2>
<p>You keep the energy that made people show up and the shareable page that made it easy. You add ticketing for when you charge, capacity and check-in for when it's packed, and a CRM so the audience you build is yours to invite again. Fun was never the problem — the missing organizer tools were. This keeps the fun and hands you the controls.</p>

<blockquote>For hosts whose parties outgrew a casual invite tool and now need real ticketing, capacity, check-in, and a guest list that remembers.</blockquote>

<p>See the fees for yourself on the <a href="/pricing">pricing page</a>, or start building your next event today.</p>$c$
  where product = 'geiger-events' and page_type = 'solution' and slug = 'partiful-alternative';
