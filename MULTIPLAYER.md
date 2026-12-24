# Playing together (experimental)

Two to five people race for the Forest Cup; computer rivals fill the empty places. "Play together" looks at the server first. If it is free, you choose a password and that reserves the only room. If it is taken, you are asked for the password. An invitation link goes straight in.

**Files**
- `forestskating/js/config.js`: the server's address. Empty = the button is hidden.
- `forestskating/js/net.js`: rooms, messages, following the others, finishing order.
- `forestskating/js/world.js`: the race. Same seed = same track everywhere (`tools/net-check.js` checks it).
- The server is a small relay that passes messages between the people in one room. It is not in git.

**How it works**
- You move your own rider at once. The others are drawn about 0.15 s in the past, along the path their phones report 20 times a second (14 bytes per rider).
- One player is the host: that phone also moves the computer rivals and keeps the race clock. If the host goes silent for about 2 seconds, another phone takes over.
- Who gets hit by a snowball is decided on the victim's phone, so a jump that looked right counts.
- Everybody reports their own finishing time; the host waits 0.3 s and orders them by time.
- Lost connection: the computer skates for you, and you get your rider back when the line returns.
- No hearts are lost when playing together, and the scores do not go to the high score list.
- By the fire anybody can start the next level once everybody is in. It starts by itself after 45 s; a chat message always leaves at least 20 s.
- Chat in the room and at the rest area: up to 60 letters, passed on by the server and never stored.

**Known limits**
- WebSocket, not UDP: a bad mobile connection can make the others jump a little. Your own rider is never affected.
- Moving obstacles can differ by a moment between two phones.
- Reloading the page during a race loses your place; you can join the next cup.
- Fine among friends, not proof against cheaters.
