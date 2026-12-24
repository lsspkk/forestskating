# Playing together (experimental)

Two to five people race for the Forest Cup; computer rivals fill the empty places. One person makes a room and sends the invitation link, or reads out the four-letter code.

**Files**
- `forestskating/js/config.js`: the server's address. Empty = the button is hidden.
- `forestskating/js/net.js`: rooms, messages, following the others, finishing order.
- `forestskating/js/world.js`: the race. Same seed = same track everywhere (`tools/net-check.js` checks it).
- The server is a small relay that passes messages between the people in one room. It is not in git, and neither is the password.

**How it works**
- You move your own rider at once. The others are drawn about 0.15 s in the past, along the path their phones report 20 times a second (14 bytes per rider).
- One player is the host: that phone also moves the computer rivals and keeps the race clock. If the host goes silent for about 2 seconds, another phone takes over.
- Who gets hit by a snowball is decided on the victim's phone, so a jump that looked right counts.
- Everybody reports their own finishing time; the host waits 0.3 s and orders them by time.
- Lost connection: the computer skates for you, and you get your rider back when the line returns.
- No hearts are lost when playing together, and the scores do not go to the high score list.
- Chat in the room and at the rest area: up to 60 letters, passed on by the server and never stored.

**Known limits**
- WebSocket, not UDP: a bad mobile connection can make the others jump a little. Your own rider is never affected.
- Moving obstacles can differ by a moment between two phones.
- Reloading the page during a race loses your place; you can join the next cup.
- Fine among friends, not proof against cheaters.
