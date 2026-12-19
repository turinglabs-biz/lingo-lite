# 03: Shop and pay

**What to build:** Find how to ask the price or pay by card, then practice a short checkout exchange that reuses basic courtesy.

**Blocked by:** 02: Train and Numbers prototype

**Status:** done

- [x] Provide offline Show and playback for retained payment Expressions, with explicit Listen treatment for staff-only lines.
- [x] Recall courtesy, introduce payment Expressions and practise hearing a total and resolving payment with one useful variant.
- [x] Include Watch, Guided play, Free play and ungraded Repair. Guided answers match the requested intent. Free play accepts appropriate alternatives.
- [x] Keep conversation participation independent of foundation completion and Expression schedules.

## Comments

### December 19 · Private preview implementation

- Open Shop and pay from the board, Train lookup or `/train-preview/#shop`. Search also finds payment phrases directly from the installed start screen. Seven payment cards have normal and slow playback. “This one, please” groups its two parts. Only `cash-only-heard` appears under “You may hear” in Shop lookup.
- The guide recalls thanks before introducing price, card and cash. The new checkout reuses the convenience-store total and card instruction, plus the market-stall cash-only response. `price-4500-heard` and `insert-card-heard` stay inside the Conversation. Free play allows a direct cash payment. Guided play requires the requested method. Only Replies and the total Catch count toward the local score.
- All 152 tests passed, including 33 preview tests. The default and preview builds, catalog and audio checks, and offline worker simulation passed. The worker cached 119 files and served all 112 source clips, including byte ranges.
- Chrome at 390×844 verified a real service worker offline reload, normal/slow card and staff playback, the courtesy guide, Watch, Guided strict replies, Free alternatives, all Repairs, and the unchanged Train flow. Both checkout branches are covered by graph tests. Physical iPhone, installed Safari, VoiceOver and native review remain release checks.
