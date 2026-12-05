# Seller auction relisting

Approved intent: from an owned auction that ended without any bids or was seller-cancelled,
open a prefilled registration form, confirm price/schedule and create a new auction.
Preserve original data/history and prevent concurrent duplicate registration.

Approaches: reuse global three-step upload form versus a focused relist form. Author chooses
the focused form because the old upload flow rejects existing media without new File objects.
Reuse its input rules and normal backend NewAuction/media/taxonomy/Outbox validation.
The user approved proceeding; existing checkouts and publish authority apply, no worktrees.

GET/POST /auctions/:uuid/seller/relist use JWT owner, no-store, strict UUID/body.
GET returns title/description/minimumBid(string)/version/eligible/successorUuid and image URLs.
Only five editable fields plus version are posted. Photos/category/tags/condition/deal settings
come from the owned original on the server. No image keys in client inputs.
Eligible: visible ended or cancelled; undeleted, no bids (including deleted), currentBid0,
no current bidder, soldAt, checkout lock or purchase. Hidden/active/waiting excluded.

A new AuctionRelist edge has source UUID primary key and target UUID unique, FK both auctions.
POST locks owned original, reads fresh DB clock/state/version, returns existing successor first,
otherwise validates future whole-hour schedule (start >= now+1h, duration>=1h), normal creates
auction/images/Outbox and edge in one transaction. One successor per source for life;
to relist a successor later use that successor's own management page. Safe retry returns
same UUID even after it started/cancelled, never modifies it. Source must remain owned/undeleted.
Source version and copied immutable metadata are rechecked inside transaction.

UI: source management link to dedicated relist route; GET shows protected/unavailable state,
existing successor link or prefilled title/description/price, photos and blank KST dates.
Explicit confirmation, hydration/ref pending guard, no automatic write retry, navigate to new
management page. Unknown response directs refresh; GET then exposes committed successor.

No new dependencies/services, local Docker, production DB tests or real financial writes.
Disposable CI proves actual database constraints/concurrency/rollback. Local unit/checks/builds,
PC/mobile production fixture and one read-only review precede existing CI/GitOps publishing.
Live check is read-only; no real relist mutation without a separately chosen owned demo source.
