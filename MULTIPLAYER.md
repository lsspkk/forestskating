# Multiplayer plan

Up to 5 players per session, joined with a 4-letter code, at most 4 sessions, everything in memory on one small server.

**Ready now** (`forestskating/js/world.js`)
- One seed makes the same track, rivals and luck everywhere. No `Math.random` or `Math.sin` in the race logic.
- Fixed steps, 120 a second. `new World({ level, seed, humans: [...], rivals, me })` takes 1 to 5 people; computer rivals fill the empty places.
- One player's buttons for one step are one byte (`packInput`, `unpackInput`).
- `tools/net-check.js` runs a five-player race in Node, Chromium and WebKit and compares every bit.

**Network**
- Browsers cannot send raw UDP. The closest thing that works on iPhone and Android is a WebRTC data channel set to unordered, no retransmits: UDP underneath, late packets are dropped.
- A normal WebSocket carries what must arrive: code, names, characters, seed, start time, results.

**Who decides what**
- Each phone runs its own rider at once, so buttons never feel late.
- It sends its rider 20 times a second: step number, position, height, speed, pose and flags, about 12 bytes, with the previous two repeated to cover lost packets.
- The others are drawn about 100 ms in the past and slid smoothly between updates.
- The server runs the same `world.js` for the clock, the computer rivals, snowball hits and finishing order. That is enough among friends; it is not proof against cheaters.
- Why not full lockstep: one phone with a bad connection would freeze everybody.

**Still to do**
1. Server (Node, one file): sessions, codes, clock, rivals, results. Behind Apache with HTTPS, which phones require.
2. Lobby: create, join with code, choose a character (each only once), start.
3. Obstacles that react to the nearest rider (icicles, burrows, snowball forts, rolling balls) should be timed by the server.
4. Rest area: wait for everybody, then the next level. If someone drops out, a computer rival takes over.
