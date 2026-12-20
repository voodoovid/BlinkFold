# BlinkFold

*No peeking. Solve the house.* (Working title was ShutEye. The game moved here from the ShutEye repository on Dec 11, 2026; the save keys keep the old name, `shuteye.v1` and `shuteye.build`, so nobody loses progress.)

The house only moves when you're not looking. So stop looking.

A papercraft puzzle game, as a web prototype: sixty-six rooms, seven house rules. Current version: v9.15 (shown on the title screen and in the pause menu; bump `VERSION` in `game.js` on every release).

Play: https://voodoovid.github.io/BlinkFold/

One shift in three phases: **Day** (Front Desk, Kitchen: calm, you meet the Lodger, a paper crane), **Night** (Parlour, Dining Room: the Lodger is the Tenant and the House stops being straight with you ), **Dawn** (Long Hall: calm again, with small things wrong). The **Gentle** setting on the title screen and in the pause menu softens the frights: no stings, nothing creeps up while your eyes are shut, and at dawn the Lodger is itself again.

Two puzzles use the phone itself. At night, a card on the mantel is written to be read edge-on: it stays blank until the phone lies flat, and only reads when you sight along the screen (elsewhere, a slider tilts the card). At dawn there are two doors, and with headphones you can hear which one something is breathing behind, whatever the House tells you (a little light under that door is the clue without stereo).

Drag to look, press and hold to walk the way you are facing (let go to stop), tap a thing to use it. While walking, sliding the finger turns the view exactly as it does standing still, so left and right mean one thing; a second finger can look around too. The Kitchen and Dining Room share one puzzle idea: a door latched to a loose floorboard that only something heavy holds down, and things come straight at where you stand. What the House says in the dark is shown again when your eyes reopen and kept in the Ledger, with a chime when it has finished speaking, so the game can be played face-down. The House also fidgets: from the third blink in each room, things that no puzzle needs come and go while your eyes are shut, a little by day, a lot at night, and some only ever show in the corner of your eye. Everything else goes quiet while the House speaks.


## Playtest fixes (v9.10)

- **Front Desk**: the door stands flat against the left wall (it stood out in the room).
- **Keepsakes**: what is found behind a door that appears (somebody in the cupboard, the cat, the eye, a spare of you, coats, doors behind doors, bricks, the paper moths) is kept in the Keepsakes list, once per kind (`FINDS`, `doorFind`, saved as `keeps['door:<kind>']`), with its own pop-up card.
- **Kitchen**: the loose board is near the middle of the room (-1.0, 0.7). From the door end the flour still stops short; stand a good step beyond the board, in line with the flour, and it stops on it. The stool's shove still works.
- **Lost Property**: the first "Hot" says the key is under the trunk.
- **Teaching**: at the Front Desk the dot must be held on the paper bird for a second (a ring fills round the dot, `C.lock`); the centre dot is bigger with a dark rim; the House's first line says it only speaks while your eyes are closed; the last slip and a Skittle Alley line (`p`) say to try drawers, cupboards and lids for keepsakes.
- **Wording**: the House and the captions say "close your eyes", never "rest".
- **Voice**: `node tools/voice.js --add` records only the lines that have no recording and keeps every other file (`--list` names them). Use it on a machine without the render cache.

## The first rooms train (v9.5)

Thomas: the start did not explain the controls, and it is a game killer if the first few levels do not train and entertain.

- **Front Desk walk-through.** A paper slip at the top (`#coach`, `coachShow`) shows one instruction at a time and stays until the player has done it: look, walk, put the dot on the tall paper bird, hold the eye button (the bird comes closer), fetch the key the same way, bring it into reach, take it, walk through the door. Steps live in `roomDesk` (`R.coach`, `STEPS`, `stepNow`); anything done early skips ahead; a blink that fetched nothing gets a short correction.
- **Pointing** (`coachPoint(kind, spot)`, `#point`, `#ghost`): `'eye'` rings the eye button with a bouncing "Hold here" arrow, and with `spot` dims everything else (the first time only); `'look'` and `'hold'` are a ghost fingertip showing the gesture; `'swipe'` is a fingertip running along a dotted line. Whatever is to be looked at next beats in a halo.
- The House's old first line ("Keep them shut a moment") is gone: it was written up on screen after the eyes opened, before the player knew how to shut them. Nothing fidgets at the desk until the key is taken (`R.still`), and the dashed-line caption is held back there.
- **Skittle Alley** (`roomSkittles`, room 2, new). One idea: a fetched thing comes straight at where you stand, through whatever is in the way. Six skittles, a ball that cannot be touched. From the door the ball misses; stand so the skittles are between you and the ball. One line never takes all six. `R.onStep` knocks down every skittle within .36 of the ball's path. A written slip states the aim until the first fetch (the only entry banner in the game, for this teaching room). It sets up the Kitchen, where a fetched stool shoves the flour.
- **On the Dotted Line**: the crease is a new gesture, so a ghost fingertip and one line show it until the first crease.
- Later rooms keep the no-hint rules. New House lines (Skittle Alley, and its between-rooms line) have no Natural recording until `tools/voice.js` is re-run; they fall back to the phone voice.

## Hints (v8.3)

No written hint shows at the top of a room on entering (the "Aim:" banner and the goal banners of the tilt rooms and The Passage are gone, at Thomas's ask); each room's aim is still in the pause menu. Spoken House hints (said-keys `h`, `h1`, `h2` ...) are paced by `hintPaced` in `game.js`: none before `HINT_FIRST` (75 s) in a room, then at least `HINT_GAP` (60 s) apart. While one is held, the room's `line()` is asked as if it had been said, so the House says its other lines instead. The Long Hall's `h1` to `h6` are story, never held. The control how-tos (first room, narrowed eyes, tilt tip while shut) stay. `tools/qa/hints.js` and `aim.js` still expect the old banner.

## Upstairs (v1.8)

Through the Long Hall the shift goes on upstairs, and each room there runs on a rule the ground floor does not have. The Ledger names each rule once it is proven.

- **Landing** (day), **Neglect**: whatever has not been in view since your eyes last opened goes pale, then is put away, leaving an outline. Have the outline in view when you blink and it comes back. A wardrobe stands across the doorway only while somebody watches it.
- **Linen Room** (day), **Exchange**: the last two things you look at trade places. The key is under a glass dome.
- **Room Nine** (night), Neglect again, with the House lying about it: one Tenant fills the doorway, another is only an outline behind you, and the door goes if nobody watches it either.
- **Stairwell** (night), **Pour**: with your eyes shut the room leans the way the face-down phone leans (prop one edge up), and loose things slide until something stops them. Without a tilt sensor, hold the eye and slide that finger, or hold Space and press an arrow key.
- **Attic** (night), **Duration**: the lock is a clock that runs one hour a tick while your eyes are shut and runs back when you look. It opens at twelve and says five; something behind you steps on every tick. Count seven by ear. With sound off, the dark shows the count.
- **Box Room** (dawn), Exchange again: the door and its key are across a floor that is not there.

## Further up (v2.0)

- **Spare doors.** Doors that pop in after a blink can be opened while they are there. Behind each is a shallow cupboard: a paper moth to collect (nine in the house, counted in the Ledger and kept between shifts), bricks, a mirror, or somebody standing in it.
- **Lamp Room** (day): three hanging lamps on one cord. Tap a lamp to pull it down a notch; its neighbour goes up one. The door unlocks when all three hang level with the rail. A lamp you looked at last also comes down a notch in the dark.
- **The Passage** (day): walk it again and again. If everything is as it was, go on through the far door; if anything has changed, go back. Four right in a row lets you out. Twelve possible changes.
- **Twelve Doors** (night): every door can be opened and none is the way on. The way on is a hatch in the ceiling that the House has put away because nobody looks up. Look up, blink, pull the cord.

## The top of the house (v2.1)

- **Gallery** (day): six crooked pictures. Tap to straighten. Any picture that is out of view when your eyes shut slips again, so the last blink has to be taken from the back of the room with all six in front of you.
- **Night Nursery** (night), Duration: the key is in a five-drawer tallboy and drops one drawer on every knock while your eyes are shut; the knocks get lower as it goes down. Count, then open the right drawer. A wrong drawer brings the Tenant a step closer.
- **Place Settings** (night), Exchange: the door is behind a barred hatch. Sit in a chair and you become the first thing looked at; look at a chair on the far side and blink, and you trade places with it, chair and all.
- **Ledger Room** (dawn), **Bargain**: three cords, each suspends one house rule for the room (LET IT WALK, LET IT GO, TRADE PLACES), and only one bargain may be struck. Each is a different way past the Tenant standing in the doorway.

## In between (v2.2)

Four rooms slotted in among the others.

- **Pantry** (day), Exchange: a pair of scales with nine owed on the left pan. Nothing may be handled; jars move only by being the last two things looked at. Get the 4 and the 5 onto the right pan.
- **Conservatory** (day), Duration, no threat: a vine grows one joint per beat while your eyes are shut and keeps what it has grown. The bud opens (with the key in it) only if it is in the strip of sun when you look: five or six joints. Too tall, cut it back with the shears.
- **Boiler Room** (night): five valves too hot to touch. A valve turns if it was the last thing you looked at when your eyes shut, and flips its own gauge and its neighbours'. Three turns at least. Each turn brings the Tenant a step nearer.
- **The Long View** (dawn): a door cut in three and hung at three depths. From the feet painted on the floor the pieces line up into one door; blink while looking at it from there and the door is real.

## Three more (v2.3)

- **Turning Room** (day): four doors. The way out is whichever door is squarely behind you when your eyes shut, and the House turns the room in the dark, so the door has to be found again by what hangs beside it (clock, books, mirror, window).
- **Lift** (night), Duration: a lever, up or down. The lift moves one floor per beat while your eyes are shut; the plate over the door says where you are. The way on is the fourth floor. The lever starts on down, and something waits in the basement.
- **Twin Room** (dawn): the room is the same on both sides but for one thing (crooked, swollen, lifted or gone). Touch the pair that does not match; three right unlocks the door. A wrong touch starts the count again. A new pair is spoiled on every blink.

## Music Room (v2.4)

- **Music Room** (day): the House plays three, then four, then five bells in the dark. Keep your eyes shut until it has finished, then tap the bells in the same order. A wrong bell and it plays the tune again at the next blink. With sound off the bells are named in the subtitle line.

## Dark Room and Bridge (v2.5)

- **Dark Room** (night): with your eyes open there is no light. For about two seconds after each blink the room is still visible, then it fades to black and you walk from memory. Key on a table in the far left corner, door in the far right, the Tenant somewhere between. Approach still holds, so looking at the key last brings it closer.
- **Bridge** (dawn): a gap in the floor and three planks. A plank is kept only if it is within three metres and in view when your eyes shut; any other goes pale, then goes. Open your eyes standing on a plank that has gone and you fall back to the start.

## Gates, a shelf, and more behind the doors (v2.6)

- **Gate Room** (day): three gates in a row and three levers, each of which moves two gates, so levers alone can never raise all three. The odd one comes from the House: the gate you looked at last changes when your eyes shut.
- **Sloping Shelf** (day), a phone puzzle: a brass ball on a pivoted shelf with a cup in it. Lean the phone left or right and the shelf leans with it (or tap an end of the shelf to press it down a notch). The ball only drops into the cup if it arrives slowly. Nothing happens here in the dark.
- **Spare doors**: two new things behind them (the cat; somebody's coats and boots), spare doors in the Conservatory, Bridge, Long View, Gate Room and Sloping Shelf, and three more moths (sixteen in all).
- **The Passage** has six more possible changes (eighteen in all).

## Room chooser (v2.7)

The pause menu has "Go to a room": a list of all thirty rooms, each with a Go button, so any room can be played without walking the whole shift. Every room is open while the game is being built; before release this should only list rooms already reached.

## No motion controls (v9.6)

At Thomas's ask (Dec 15, 2026) the game no longer reads the phone's motion at all: no face-down blink, no leaning, no motion-permission prompt, no "Motion sensing" switch. Everything said about tilt, lean or face-down elsewhere in this file is history. The controls are the eye button (hold = eyes shut; Space on a keyboard) and the finger.

- **Rooms that tip** (Stairwell, Waxed Floor, Packing Room; `R.pour`): with the eye held, slide that finger left, right, up or down (arrow keys on a keyboard). `pourUpdate` only reads `P.sx`/`P.sy`. The first time ever, a ghost fingertip shows the slide over the dark (`coachPoint('dark')`, `G.slideHint`, saved as `G.opts.slid`).
- **Sloping Shelf**: tap an end, or with the eye held slide left or right; each presses that end down a notch (`R.slideDark`, `R.pourTip`). A room with `slideDark(dx, dy)` gets the raw slide instead of a tip of the floor.
- **The card on the Parlour mantel**: slide a finger up the card (or use the slider under it) to tip it edge-on.
- Voice: the two reworded lines (Sloping Shelf `a`, Waxed Floor `a`) were rendered alone and spliced onto the front of their room files; the shortened between-rooms line reuses the first 5.3 s of its old clip. A full `node tools/voice.js` run will rebuild all of it the normal way.

## Tilt back in three places (v9.7)

Thomas, the same evening: he liked tilt in the Waxed Floor, the Sloping Shelf and the Parlour card, so those three read the phone's lean again, as an option beside the finger. Nothing else does (no face-down blink; Stairwell and Packing Room stay slide-only).

- `R.tilt` marks a room that may read tilt (wax, shelf). `tiltLive()` says the sensor is on; `leanNow()`, `B.lean0` as before v9.6.
- iOS only allows the motion question from a tap, so it is asked on the first finger lifted inside a tilt room (`askTilt`) or when the card is opened (`openNote`), never at the title. Menu switch "Tilt" (`optTilt`, `G.opts.noTilt`).
- Waxed Floor: eye held + lean, or slide. Sloping Shelf: lean with eyes open (live), or tap an end, or eye held + slide. Card: lay the phone flat and sight along it, or slide a finger up the card.

## Tilt with the eye held, and portrait only (v2.8)

From the first iPhone playtest of the Stairwell. Pour used to read tilt only with the phone face-down. Now, with the eye button held and the phone upright, a small lean (about 11 degrees left or right, 15 away or towards) from where the phone was when the eyes shut tips the room that way; it is worked out from gravity in the plane of the screen, so it does not depend on which way the screen has turned. Sliding the held finger and face-down tilt still work. In the dark a line says what to do and which way the room tipped; on reopening a caption repeats it and slid things leave marks on the floor. The Stairwell states its goal (trunk onto the loose board). On a phone in landscape a cover asks for the phone to be turned upright and eyes-open play waits; iOS web pages cannot lock rotation, so the full fix on a phone is Portrait Orientation Lock.

## Aims (v2.9)

Every room states its aim in plain words about a second after you enter (the hint line at the top) and at the top of the pause menu. The aim says what to achieve, not how. They live in `GOALS` in `game.js`, keyed by room id; add one for every new room. Instructions now lead with holding the eye button, which is how the game is actually played on a phone; face-down is mentioned second.

## Clocks, portraits, a looking-glass (v3.0)

- **Clock Shop** (day), Duration: three clocks that run only while your eyes are shut, gaining one, two and three hours a beat. Touch a clock to stop or start it. All three at twelve when your eyes open unlocks the door.
- **Portrait Room** (night): six portraits; one changes on every blink. Touch the one that changed before blinking again, three times. A miss or a wrong touch brings the Tenant a step nearer.
- **Looking-Glass Room** (dawn): the far wall is glass with the same room reversed beyond it. The key is only on that side, and you are not in the glass. Look at the key last and blink, and it is fetched through.

## A safe and a long gallery (v3.1)

- **Safe Room** (day): the door's bolt is in a safe. The House tells you the three numbers in the dark, one per blink, in order, round and round. Touch the dial's left or right side to turn it, the middle to set a number. A wrong number starts the combination again. The combination is different every visit.
- **Long Gallery** (night): three figures (four since v4.9, one behind you) stand between you and a door on a time lock that opens after five blinks. A figure in view when your eyes shut stays put; one that is not comes 1.3 m nearer. On a narrow phone screen all three only fit in view from the back of the room.

## The flooded cellar, and ticks in the chooser (v3.2)

- **Flooded Cellar** (dawn): the one thing in the house that moves while you watch. The tide goes out one step per beat while your eyes are shut and comes back in one step every 2.4 seconds while they are open. Three stepping stones, the nearest the lowest: bare all three, then cross at once. A stone that floods under you sends you back to the steps.
- The room chooser ticks off rooms you have finished (`G.done`, saved with the game).

## A waxed floor, a library, a counting lock, a shy door (v3.3)

- **Waxed Floor** (day): Pour, turned on the guest. Nothing in the room is loose except you: lean with the eye held (or slide the finger, or use arrow keys) and you slide until a crate or a wall stops you. Five slides to the red mat by the door; no dead ends. Rooms opt in with `R.pourSelf(dx, dz)`.
- **Library** (day): Exchange as a sorting puzzle. Four numbered ledgers stand 3 1 4 2; the last two looked at swap; three swaps put them in order.
- **Counting Room** (night): Duration. Keep the eyes shut for as many beats as there are candles burning: 4, then 7, then 5 (two of them are on the table behind you, and the House says three).
- **Small Door** (night): the door shrinks a size if it is in view when the eyes shut and grows a size if it is not; the figure beside it steps nearer whenever it is not in view. Four unwatched blinks bring the door to full height, where it stays.

## Sunbeam, wallpaper, footprints (v3.4)

- **Sun Room** (dawn): a beam from the window, six looking-glasses on posts, and a lock that wants the sun. A glass turns a quarter if it was looked at last. Three turns from the start; one glass is a decoy.
- **Wallpaper Room** (dawn): bare walls. One wall has a door under its paper, and for four seconds after the eyes open that wall has its eyes open too. Touch it before they close. The wall changes every blink (the first time it is the one behind you).
- **Footprints** (night): a guest you cannot see walks one stride toward you on every blink and leaves prints. The dresser opens one drawer per blink spent beside it; the key is in the third. Lead the prints away first (two to four blinks at the far end), then go back.

## Packing, lost property, hide and seek (v3.5)

- **Packing Room** (day): Pour with two crates and two loose boards wired to one latch; you tip the floor from a gallery. From the start: right, away, right, towards you, left. No dead ends, and a bell on the rail puts the crates back at the next blink. Rooms opt in with `R.pourMove(dx, dz)`.
- **Lost Property** (day): a key under one of six floorboards, picked at random. Walk, blink, and the House says warmer or colder; blink within 0.9 m of the spot and the board lifts.
- **Hide and Seek** (day): the Lodger hides behind a different piece of furniture on every blink, on the side nearest the wall. Walk round and touch him, three times.

## Sizes, dry eyes, a paper copy (v3.6)

- **Tall and Small** (dawn): shut the eyes looking up (pitch over 0.3 rad) and you grow; looking down and you shrink. The key is on top of the wardrobe; the door is in the skirting board. Rooms set the eye height with `R.eyeH`.
- **The Long Stare** (night): after six seconds open the eyes shut on their own (a bar above the eye button shows it). On every blink the Tenant comes half the distance to you. Fetch the key from the far end and get back.
- **Yesterday's Guest** (dawn): a paper copy of you stands wherever you stood one blink ago. Two gates, each open only while the copy stands on its loose board.
- The room chooser has Day, Night and Dawn headings.

## The name (v3.7)

The game is called **BlinkFold**, with the line "No peeking. Solve the house." Changed on the title screen, the page title, the Home Screen name and manifest, the pause menu build line and the landscape notice. Not changed: the repository, the URL, `localStorage` keys (`shuteye.v1`, `shuteye.build`) and the `ShutEyeUpdate` global.

## Folding (v4.3)

The seventh house rule is **Fold**: what is paper can be creased. Touch a FOLD tab, shut your eyes, and the House makes the crease in the dark, then finishes pressing it flat while you watch. Four rooms use it:

- **The Pleat** (day): a hole in the floor. Pleat the strip with the hole away and the far floor meets yours. The House will not fold the strip you stand on.
- **Folding Table** (day): a sheet takes three folds, valley or mountain. The chart gives the boat and the hat; the key borrows from both.
- **Shut Like a Book** (night): three creases across the far page. Fold along the right one and the key lands at your feet; the wrong ones bring the Tenant or drop the key in the gap.
- **Paper Stairs** (dawn): printed stairs crease upright to reach a ledge, but stand across the door until they are pressed flat again.

`folder()`, `foldTab()` and `tabTick()` in `game.js` are the shared pieces. The title line now reads "The house moves when you're not looking. So no peeking. Solve the house." The room's aim now shows 1.2 seconds after you arrive even if the House is speaking (found by the bug hunt).

## The House Solves You (v4.4)

A dawn room near the end where the roles swap: you are the piece on the House's board. You cannot walk. Each blink it slides you one square the way you face; squares with an eye send you back to the corner; the red square by the door is where you fit.

## v4.4.1

On iPhone the title buttons could be drawn below where presses landed, so "Go back on shift" toggled Gentle. Not reproducible off-device; the likely cause is iOS mis-measuring the screen after the update reload. The page now resets its scroll position and re-measures the screen on load, on return and on every touch, and the old `-webkit-overflow-scrolling` rule is gone.

## v4.4.2

v4.4.1 did not cure the iPhone touch offset: a screenshot showed an empty strip along the bottom, the page drawn about a status bar's height above where touches land (FOLD signs and menu buttons did not answer where drawn). The script at the end of `index.html` (`BFView`) now keeps menus from passing their scrolling on to the page, nudges the page back on load and on return, passes presses on to what is drawn under the finger when the screen measures short by the same amount the touches are shifted, and prints the measurements at the bottom of the pause menu. Unconfirmed until tried on the phone.

## v4.4.3

Fold signs are now chosen by **looking** at them: aim the mark in the middle of the screen at a sign and shut your eyes. The sign lifts and glows while it is aimed at, and a caption says so. Touching a sign still works, and a second touch no longer un-chooses it. Before, a sign had to be touched from within reach, which failed on the phone and could not reach the far signs at all.

## Fewer hints (v4.5)

The room's aim now shows once per room, the first time you enter it, for 7 seconds. It no longer comes back after being caught, after an update reload or on a revisit. It is always in the pause menu.

## The cat (v4.5)

The cat can always be petted: touch it. Pet it in every room it keeps (the rooms where it roams) and the Ledger and the end screen say **Purrfect**. `catify()` in `game.js` makes every cat touchable when a room loads, so new rooms need nothing extra.

## Playtest round (v4.5)

From Thomas's evening playtest on the phone:

- **Two fingers held** walk you backwards.
- The pause menu names the room ("Room 14 of 54: Gate Room") above its aim.
- Captions and hints sit on a soft backing so they can be read over bright things such as an open door.
- **Gate Room**: a gate you look at when your eyes shut still moves on its own, but only once, so the levers are needed.
- **Sloping Shelf**: a real red cup with a rim and a flag, a bigger yellow ball with a dark edge, a much gentler and slower shelf, and a crack that swallows a ball that dawdles (cross it briskly, then brake for the cup).
- **Turning Room**: the four doors are alike, and every blink the furniture moves one wall clockwise while the doors stay.

## Eyes Narrow Shut (v4.6)

A night room where the eyes cannot close, only narrow: holding the eye leaves a slit of the room in sight, and you can look round through it. Seven hooded paper figures stand in a ring. Three carry a piece of the key, and the glint in the hood shows only to narrowed eyes. Each narrowing, a carrier that is not in the slit passes its piece one place round. Touch an empty sleeve three times and the circle closes. The way out is a door only narrowed eyes can see. `room.squint` keeps the picture drawn and the look controls live while the lids are down.

## The Folded Map (v4.7)

A harder Fold room at night. The floor is a sheet creased in nine and you keep the middle square. Each side has a sign; look at one and blink, and that side folds over the middle and opens again, printing whatever stood on it one square in. The key starts in the far left corner, the Tenant in the far right, and the square straight ahead is a hole. Order matters: east first (the Tenant into the hole), then north, then west. North first puts the Tenant beside you, and it needs one blink.

## Harder rooms (v4.9)

Thomas found most rooms too easy. Four are deeper now:

- **Lamp Room**: four lamps, not three, starting at 4, 0, 3, 1 notches. Pulling a lamp lifts the one to its right, and the last lifts the first. Five pulls: right-hand twice, second from the left twice, third once.
- **Lift**: it gathers speed, one floor on the first beat of a blink, two on the second, three on the third. The way on is now the fifth floor, which one ride from the first floor cannot reach: ride one beat, then two (or overshoot to the roof and come down one).
- **Long Gallery**: a fourth figure stands behind you. All four cannot be kept in view, so you choose who walks. Watching the three in front loses in two blinks; standing in the corner farthest from the fourth and staring at it lets the other three come, and they stop short.
- **The House Solves You**: the House's eye squares are hidden until you stand beside one.

## Harder rooms, second batch (v5.0)

- **Twin Room**: each right answer makes the next difference smaller (tilt .28, .15, .09; swell 1.35, 1.2, 1.12; lift 30, 16, 9 cm). From the second on, nothing simply vanishes, and the spoiled twin can be on either side.
- **Sloping Shelf**: small leans count now (full slope at about 14 degrees of lean, not 45). The crack swallows anything slower than .38 m/s and the cup refuses anything faster than .42, so no single setting wins: go briskly over the crack, then ease off. A fast ball that passes the cup goes off the end and starts again. By taps: right four times, then left once after the crack.
- **Eyes Narrow Shut**: the pieces now pass on as the eyes open wide (not in the dark), so one squint no longer shows where all three are; only the figure held in the slit keeps its piece.
- **Music Room**: from the second tune the bells change places in the dark, so they must be read by size (the bigger the bell, the lower the note). The third tune has to be played back to front.

## Harder rooms, third batch (v5.1)

- **Library**: five ledgers (2 4 5 3 1) and only four swaps. Use four without finishing and the House puts them all back, so every swap has to send one ledger home.
- **Safe Room** (v5.2): only the first number is said outright. The second is given as so many more or less than the first, the third as the first two added together, more or less something.
- **Clock Shop**: only one clock stays stopped at a time; stopping a second restarts the first. From the start: stop the left for four beats, then the middle for two (or run all for two, then stop the left for eight).

## Portrait Room, harder (v5.3)

The first change is the old obvious one. The second is a pose (dozing, amused or back turned). The third is only a sideways glance.

## Restless portraits and things that open (v5.2)

Thomas asked for portraits that change while the eyes are shut, and for drawers that can be tried for a scare or a prize.

- **Portraits**: every family portrait that is not part of a puzzle (31 of them, in twelve rooms; the Dining Room has seven) may be caught in another pose after a blink, from the third blink on, and may drift back later. Five mild poses (glancing aside, dozing, amused, back turned) show anywhere. Seven freaky ones (staring, too wide a smile, no face, cut-out eyes, an empty chair, head on the shoulder, pressed up to the glass) show only at night and dawn and never with Gentle on. The Portrait Room and Twin Room are left alone because their portraits are the puzzle. Drawings: `sitter(k)` in `art.js`; logic: `portify()` and `portTick()` in `game.js`.
- **Things that open**: sideboards, dressers, trunks, crates, wardrobes, hatboxes, pigeonholes, linen cupboards, beds and bookshelves that are not puzzle pieces can be tried once each (91 across forty rooms). About a third hold a keepsake (counted in the Ledger and saved), a third a small scare (a gentle oddity instead by day or with Gentle on), and the rest nothing much. Logic: `pokify()` in `game.js`; saved as `keeps`.

## Room order (v5.4)

Thomas: the hotter-colder room is basic and should come much earlier. The rooms now run in four chapters, each a day, a night and a dawn, with familiar logic first and the hardest rooms last. Every rule is still taught before a room that relies on it (Neglect on the Landing, Exchange in the Linen Room, Pour in the Stairwell, Duration in the Attic, Fold in The Pleat). The lines between rooms are rebuilt to introduce the room they lead into. A saved game now remembers its room by name, and a save or update handover from the old order is translated, so nobody is moved to a different room.

1. Front Desk (day)
2. Kitchen (day)
3. Lost Property (day)
4. Hide and Seek (day)
5. Parlour (night)
6. Dining Room (night)
7. Night Nursery (night)
8. Long Hall (dawn)
9. Wallpaper Room (dawn)
10. Landing (day)
11. Linen Room (day)
12. Gallery (day)
13. The Passage (day)
14. Room Nine (night)
15. Stairwell (night)
16. Attic (night)
17. Dark Room (night)
18. Counting Room (night)
19. Box Room (dawn)
20. The Long View (dawn)
21. Twin Room (dawn)
22. Conservatory (day)
23. The Pleat (day)
24. Pantry (day)
25. Turning Room (day)
26. Music Room (day)
27. Waxed Floor (day)
28. Folding Table (day)
29. Safe Room (day)
30. Small Door (night)
31. Portrait Room (night)
32. Twelve Doors (night)
33. Footprints (night)
34. Shut Like a Book (night)
35. Lift (night)
36. Paper Stairs (dawn)
37. Tall and Small (dawn)
38. Flooded Cellar (dawn)
39. Looking-Glass Room (dawn)
40. Gate Room (day)
41. Lamp Room (day)
42. Sloping Shelf (day)
43. Packing Room (day)
44. Clock Shop (day)
45. Library (day)
46. Boiler Room (night)
47. The Long Stare (night)
48. Place Settings (night)
49. Long Gallery (night)
50. Eyes Narrow Shut (night)
51. The Folded Map (night)
52. Bridge (dawn)
53. Sun Room (dawn)
54. Yesterday's Guest (dawn)
55. The House Solves You (dawn)
56. Ledger Room (dawn)

## Small Door and Counting Room, harder (v5.5)

**Counting Room**: the second tumbler shows seven candles of which two are snuffed (answer five, the House says seven); the third has two snuffed in front, three lit, and two more lit behind you (answer five).

The door starts at its smallest (four unwatched blinks needed) and the figure stands nearer and strides 1.5 m. Turning your back on both from the start gets you caught on the third blink. The way through is to walk past the figure and stand with the door behind you and the figure in front.

## Dark Room, harder (v5.6)

The House says the door has not moved. On the first blink after you take the key it goes to the middle of the wall you came in by, and has to be found again in the dark.

## The Concertina (v5.6)

A new folding room (day, last chapter, after the Sloping Shelf). A strip of ten squares over a drop, three pieces of one key on squares 3, 6 and 8, black squares at 2 and 4, creases after squares 0, 1, 4, 5 and 7 with signs FOLD A to E. Look at a sign and blink: everything beyond that crease folds back towards you and lands as far this side of the crease as it lay beyond, and the strip ends there. A piece on a black square is lost and everything is laid out again; so is a strip folded right up with a piece left out of reach. Pieces can be taken from the nearest square. Of the thirty possible fold orders exactly one works: C, then B, then A.

## The Paper Path (v5.7)

A second new folding room (dawn, last chapter, after the Sun Room), and the first where you walk on what you folded. A strip of ten squares over a drop with squares 0, 3 and 6 missing; the door stands on square 9 and the Tenant on square 8. Creases after squares 1, 2, 5, 7 and 8 carry signs FOLD A to E. A fold lays everything beyond the crease back over this side: paper landing on a hole mends it, and the door and the Tenant ride their squares, so each fold swaps their order. The far part may not be longer than the near part. The door must end nearer than the Tenant with no hole before it. A dead end (a hole no crease can mend, or the Tenant stuck in front of the door) lays the strip out again. Exactly one order works: D, then C, then B.

## The Fold-In (v5.8)

A third new folding room (night, last chapter, after The Long Stare), folded on a wall instead of the floor. The far wall is a picture in ten strips: `D.T..tTd.t` (D d the two halves of a door, T t left and right halves of the Tenant). Six signs FOLD A to F each tuck two neighbouring strips out of sight (strips 1-2, 2-3, 3-4, 4-5, 5-6, 7-8) and the rest closes up; the same sign lets them out again; two folds cannot share a strip, so a sign that cannot fold just now is put away. Each sign stands under the strips it folds and moves with them. Door halves side by side make a door you can use. A left half of the Tenant beside a right half makes it whole: caught at night, or everything let out again in Gentle. The door needs A, C and E, and C must not be the first of them; C alone and F alone are both traps.

## Blink Floyd (v5.9)

Thomas's room (night, last chapter, after the Boiler Room): a paper pig on a string with the key tied under it, a brick wall the House is still building across the room, a prism with a lamp and a rainbow, a bed adrift near the ceiling, clocks and moons. All drawn for this game; no album art, logos, lyrics, recordings or tunes are used. The room has its own music in `sound.js` (`fheart`, `fpad`, `flead`): a slow two-beat pulse, four long chords in D minor and a sliding lead with echoes that picks its notes by chance, so it never repeats a line. Touch the prism to turn the rainbow onto the far wall, the gap in the bricks or the pig. Each blink the gap gains a course (two at the start, five seals it and resets the room) and the pig drifts up a notch (three notches), except where the rainbow falls: there a course comes off or the pig comes down. The gap can be stepped through at one course or none. Calling the pig straight down seals the wall on the third blink. Solve: gap twice, pig three times, take the key, gap twice, through to the door.

## Keepsakes as paper prizes, and a gallery (v6.0)

Each of the twelve keepsakes is now a drawn cut-out (`keepsake(k)` in `art.js`, in the order of `KEEPS` in `game.js`). Finding one stands it up on a small card that unfolds like a pop-up book (`prize(k)`; tap it or wait and it goes). The pause menu has a Keepsakes row that opens a gallery of all twelve: found ones drawn and named, the rest as silhouettes. Keepsakes are found in order, so an older save shows its first N; once all twelve are found, drawers stop giving them.

## Room name cards (v6.1)

Each room's name unfolds on a small paper card for about two and a half seconds when the eyes first open in it (`nameCard(ix)`). The names in `ROOM_NAMES` (also used by the pause menu and the room chooser) are plain in the first two chapters, a little off in the third and puns in the fourth. Thomas's own names (Blink Floyd, Eyes Narrow Shut, The House Solves You) are kept.

## Catatonic, and wallpaper that gets stranger (v6.2)

Catatonic (day, last chapter, after Pack It In): a room of paper cats that keep perfectly still, and one real cat that moves to a new place each time the eyes are shut. Pet the one that moved, three blinks running, and it gives up the key. A wrong cat falls over and the count starts again; each right answer unfolds two more paper cats (up to fifteen).

The wallpaper is untouched for the first quarter of the house. After that `weird()` (0 to 3 by room index) is passed to `Art.setSkin`: a few eyes open in the second quarter, more in the third and they look sideways, and in the last quarter many lash motifs are redrawn as small seated cats. Open eyes are left out in Gentle; the cats are not.

## Night Nursery fix (v6.3)

Thomas could hear nothing from the tallboy and could not find the key. The likely cause: the House speaks only in the dark, everything else is turned down to about a sixth while it speaks, and the knocks only happen in the dark, so they were played under the voice. Now the key waits (no knock, no move) while the House is speaking. The room also has a soft held note and some air so it is not silent, and each knock is doubled an octave up for phone speakers. The beat tock no longer plays over the knocks (`R.quietBeat`), the first knock comes as soon as the eyes are shut and then every 1.2 s, . The room no longer depends on sound: when the eyes open, the drawer the key stopped in rattles for about two seconds and a caption says so. The goal line and the locked-door line now say plainly what to do.

## Exit doors as doorways (v6.4)

Thomas found the exits clunky to look at and to get through. Now, in every room whose way out is the thing with id `door`: once the key is in hand the door is redrawn standing open on the next room (`portal(mode)` in `art.js`, in the colours of the next room's time of day, with a glow); walking into the door tries it, so no tap is needed (`portalTick`); and going through is a three-quarter-second glide into the opening before the dark (`nextRoom` then `nextRoom2`). The view through the door is a painted card, not a live picture of the next room. The dark between rooms is unchanged, because the House speaks there.

## Sound that stops until a restart (v6.4)

On Thomas's iPhone all sound except the House's voice went missing mid-session (Night Nursery, Landing) and came back when he restarted the game. The cause was not reproduced; the fix is a watchdog in `game.js`: every 1.5 s, if the audio clock has not moved while the game is in front, the context is suspended and resumed; if it is closed, or still stuck while claiming to run, the whole sound graph is thrown away and rebuilt (`rebuildAudio`), and the room's ambience restarted. A context that stays suspended is rebuilt on the next touch, because iOS only starts audio inside a touch. Touch-start, page-show and focus now also wake the audio.

## Text cut off when a room loads (v6.4)

The name card and the Aim text used to appear at the same moment, and on a phone a long Aim ran down under the card. Now the card shows first and the Aim follows once it has folded away. The Aim also stays up longer the longer it is (7 to 18 seconds; it was a flat 7).

## Going flat (v7.8)

The crease, turned on the player. **Flat, To Let** (day, room 25, after The Pleat): a wall with a gap under it, and a paper figure on the floor each side with a dotted line through its middle. Stand on a figure, crease its line and blink: the House folds you flat (eye height 0.3 m, the gap becomes walkable, the key and the door handle are out of reach) or stands you up again. The line cannot be creased from off the figure. Flat, under, up, key, flat, back, up, door. `R.eyeH` does the height; the room's `logic()` adds the walk strip under the wall while flat.

## The crease: folding is the player's tool (v7.2)

Blink and fold now work as a pair: **you crease, the House folds.** A dashed line printed on a wall or the floor can be creased by running a finger along it (or touching it); doing it again smooths it out. Nothing folds while the eyes are open. When they shut, the House folds along every creased line.

- `crease(R, id, a, b, o)` in `game.js` makes a line between two points (`o.n` is the surface normal, floor by default) and returns a thing with `on`, `set(v)`, `show(v)`. `crOn(R)` lists the creased ones; a room reads them in `onStep`. `R.crNo(t)` can refuse a crease with a reason and `R.crSay(t)` words the caption.
- A finger put down on a line and moved along it creases it; moved across it, it only looks about (`creaseAt`, `creaseDrag` in the pointer handlers). A finger resting on a line waits 0.7 s before it counts as walking.
- **Flaps** (`flap(R, x, y, z, rot)`): a square of wall with a dashed line along its foot. Crease it and blink and it folds down on a keepsake, a small fright (never in Gentle or by day) or nothing much. Once each, saved with the keepsakes. In the Front Desk, Kitchen, Landing, Gallery, Conservatory, Safe Room, Boiler Room and Overdue.
- **On the Dotted Line** (day, room 5): teaches it. Six lines across the floor, two holes, the key between them. Crease two lines and blink: the floor between them is tucked away. A creased seam lets its pleat out. Crease each side of each hole.
- **Torn Between Two Doors** (night, room 55): the far wall is twelve strips, `D...T...d..t`. Crease two lines and blink to tuck away the one or two blank strips between them. Every blink each half of the Tenant steps toward the other (over half a door), except the half looked at last. One way: always look at the right-hand half; tuck strips 1 and 2, again, then the strip between T and d, then the last two.
- The first three rooms with a line in them give a caption about it after ten seconds if nothing has been creased.
- `FX` (the fold animations) is not touched. Not tested on a real iPhone: how the swipe feels against look-about and hold-to-walk is the thing to check.

## Folding everywhere (v7.0, reworked in v7.3)

The House works in creases (`FX` in `game.js`; it only draws, no rule reads it). v7.0 laid cards flat on the floor, which from eye height showed only an edge; v7.3 folds them upright and makes each fold a staged moment of about three seconds.

- A folding card is drawn as one sheet (`sheet`: four upright pleats and a crease across the middle, 32 vertices moved each frame, one draw call), shaded pleat by pleat so the creases show from any side. The real card stays in place with its material hidden, so it can still be looked at and touched.
- Something the House moved, brought or took: the old card pleats shut, stands a beat as a strip and slips into the floor (`down`); then the strip comes up where the card now stands, holds, springs open, sways and settles, and the creases fade last (`up`). At most eight cards a blink, nearest first, one after another.
- The Tenant (night and dawn, Gentle off) comes up folded, opens bent forward at the waist and takes two seconds to straighten (`bow`).
- A new room brings its twelve nearest cards up the same way, nearest first (`enter`). Leaving through the door, the room closes in on the doorway (the squeeze in `nextRoom`).
- Sounds, one per stage and panned to the card: `fold`, `foldAway`, `foldUp`, `foldOpen` in `sound.js` (levels set by ear of nobody yet).
- Off under Reduce Motion. The Passage is left out of the blink folds (they would point at the change).
- `__shuteye.FX.rate` slows the folds for filming. Timings are in `pose`, `LEN` and `CUE`.

## Pause screen (v6.9)

The version number now sits beside the "Paused" heading, and the build and screen lines at the bottom of the pause screen are larger and darker (15 and 14 px, up from 12 and 10.5) so they can be read on an iPhone.

## The Late Reflection (v6.7)

Thomas asked for the "Late Reflection" idea as a taster room, with a look of its own. Room 60, dawn, after Beside Yourself.

- **The puzzle.** A glass wall with you in it, two blinks late: the reflection stands where you stood two blinks ago. The key hangs on the hooks on its side. At the hooks it takes the key. At the hatch it posts the key through, but only if you are standing on the loose board at that moment. If you stand where you stood two blinks ago while it carries the key, it hangs the key back. One way through: hooks, hatch, anywhere else, loose board, then take the key from the tray.
- **The look.** The room is a photograph of the house. Your side is the negative (white line on deep blue, like a blueprint); the far side of the glass is the print (blue ink on silver). Same wallpaper with its closed eyes, same furniture, same cut paper. Only the brass, the key and your own door keep the house's colours. The House's own drawing of the room hangs on the wall ("LATE BY: 2 BLINKS").
- The textures are made in the room from the normal ones (`dev()` in `roomLate`), so the skins, Gentle and the stranger wallpaper all carry through.

## The Passage, fairer (v6.5)

Thomas only noticed changes that turned out not to count. The restless portraits no longer run in this room (they changed on blinks, which the puzzle never does). The subtle changes are replaced with big ones in plain view: the portrait turns its back, the clock or the stool crosses the passage, the chair stands in the middle of the floor, the far carpet lies crossways, the boots are ahead of you and not behind. A missed change is named afterwards, and the Aim says changes only happen between doors.

## The House's voice

The House speaks with the phone's own speech voice by default (a British male voice such as Daniel where the phone has one), slowed and, at night, pitched down. The pause menu row "House voice" switches to **Natural**, a clearer pre-recorded neural voice (since v8.1: Chatterbox, copying the sound of Kokoro's British `bf_isabella` from `tools/voice-ref.wav`, with its acting turned down; Thomas's pick after Kokoro alone sounded flat and acted; no effects at all, only levelled). Its recordings live in `voice/` (one file per room, named by hash, indexed by `voice/lines.js`) and are downloaded only when Natural is chosen; `sw.js` saves each one the first time it is fetched so it plays offline afterwards. A line with no recording, or one that cannot play, is spoken by the phone's voice. Run `node tools/voice.js` after changing any spoken line (needs ffmpeg with libmp3lame, a Python 3.12 venv in `tools/.venv` with chatterbox-tts and faster-whisper, set up as `tools/chatterbox_batch.py` explains; about half a minute a line, every line checked by a speech recogniser and retried, finished lines cached in `tools/.cache/voice` so only new or changed lines are rendered again). Rejected along the way: flite (v1.8), Piper voices with added gravel (v1.9 draft), the Piper VCTK man p254 used in v6.6 to v7.6 (hard to understand, and its baked-in echo), Kokoro bf_isabella on its own (v7.7 to v8.0: "not at all natural", acted, wrong cadence), and effects (pitch, rasp, whisper) laid over a plain voice. Because a page cannot make the phone's speech louder, music and effects are mixed well under the voice instead (`MIX` and `DUCK` in `game.js`).

Voice credit: Chatterbox (Resemble AI, MIT; its outputs carry Resemble's inaudible Perth watermark), with a reference voice from Kokoro-82M (hexgrad, Apache 2.0).

Made for iPhone first, held upright in one hand: open the link in Safari, tap Share, then "Add to Home Screen" to play full screen. Hold the eye button to shut your eyes. iPad and desktop also work.

Plain static files, no build step: `index.html`, `game.js` (engine, rooms, sound, voice), `art.js` (canvas-drawn paper textures), `three.min.js` (three.js r128).

## Updates

Open copies of the game update themselves. Every push to `main` runs `.github/workflows/stamp.yml`, which runs `tools/stamp.js` to write `version.json` (a fingerprint of every shipped file). `update.js` fetches that file every 15 seconds while the game is visible, and whenever it comes back to the front. When the fingerprint changes it downloads the new files, checks them against the stamp, and reloads at a safe moment: at once on the title or end screen, otherwise in the dark between rooms, with progress saved. Mid-room, the pause menu also offers an Update button. The pause menu shows the running build.

Do not edit `version.json` by hand. If you add a shipped file, add it to `FILES` in `tools/stamp.js`.

## v2.8.1

Hotfix. In v2.8 the Stairwell could not be finished: the new goal hint had replaced the code that lifts the latch when the trunk is on the loose board. Fixed. Also: things inside a hidden group (the cord in Twelve Doors before the hatch is found, or after it is pulled) can no longer be tapped or looked at.

## v2.8.2: the bug hunt

Fixes from a scripted playthrough of every room in a phone-sized portrait browser (eye button held to blink, taps where things show on screen), plus edge cases.

- **Landscape cover never shows over the dark.** With the eye held and the phone leaned, iOS may turn the screen; the lean still counts and the instructions stay readable. The cover comes up once the eyes open, and play waits as before.
- **Memory.** A room that is folded away now gives back its geometry, materials, cut textures and shadow map. Before, every room visited (and every lap of the Passage) stayed in graphics memory.
- **Hint and House line no longer overlap** at the top of the screen: when both are up, the replayed line sits under the hint.
- **Sloping Shelf** reads the phone's roll when it is held upright (gamma swings wildly there, so four degrees of lean used to overshoot). Lying flat it still reads gamma.
- **Gallery**: the third picture is clear of the door. **The Passage**: the cobweb change did not show on a daylit wall and is now a trunk on the floor.
- **Spare doors and come-and-go pictures** no longer appear on top of fireplaces, dressers, bookshelves or each other (Front Desk, Parlour, Dining Room, Long Hall, Linen Room, Stairwell, Box Room, Lamp Room, Pantry, Gate Room, Kitchen).
- The pause menu and Ledger only open from play (not in the moment of being caught). The Landing's last hint counts the blinks correctly. The sensing switch is labelled "Motion sensing".

## Sound and music (v4.2)

All sound is synthesised in the browser; there are no audio files. `sound.js` holds what was added in v4.2 and `game.js` (`Snd`) calls it through `Snd.fx(name, …)`:

- **Ambience**: a bed for the time of day (already in `game.js`) plus a recipe per room in `ROOM` (keyed by the room function's name, e.g. `roomBoiler`). A new room without a recipe still gets its time-of-day sounds. Rooms with `R.beat` never get ticking, dripping or knocking ambience, so nothing can be mistaken for the count.
- **Theme**: sixteen bars in `MEL`, written as scale steps: major by day, harmonic minor at night, a sharpened fourth at dawn. Title music loops it; four bars play between rooms; the whole of it plays at the end.
- **Cues**: every `Snd.latch(true)` plays the same rising "solved" figure and every `Snd.rattle()` the same falling "locked" one.
- **Frights**: at most one per night or dawn room, on a set blink, and every fourth room is left alone. None by day or with Gentle on.
- **Mix**: everything goes through the game's master gain, under the House's voice. Levels are in `LEVEL`. `node tools/qa/sound.js` renders the sounds offline and prints their levels, and plays through a few rooms to check what fired.
- The House's voice is still the phone's own; nothing here touches speech or the audio session.

## v4.5: offline play

`sw.js` (a service worker, registered by `update.js`) saves a complete copy of the game on the device after one online visit, so the Home Screen app starts and plays with no signal. Each build is downloaded whole into its own cache, every file checked against `version.json`, and only then used, so files from two builds are never mixed. `version.json` itself is never cached: online, the 15-second check still notices a new build, the worker downloads it, and the page reloads at a safe moment as before; offline, the check fails quietly. The Google web fonts are saved too. The pause menu's build line says "saved for offline play" once the copy is complete. `tools/qa/offline.js` tests it.
