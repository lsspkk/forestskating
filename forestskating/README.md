# Forestskating

A side-scrolling skateboard race through a winter forest: five short levels, then Infinity mode.

    ./play.sh        # opens http://localhost:8765 in your browser, Ctrl+C stops it

| Key | Action |
| --- | --- |
| Space | Jump, hop on rails, keep balance, kickflip in the air |
| W | Leap to the snowbank; again to get back on the board |
| A | Brake |
| S | Duck |
| D | Push |
| E | Diamond leap |
| Esc, M, F | Pause, mute, full screen |

Arrow keys work too. The phone version is in `../forestskating-phone`.

High scores are stored on textdb.dev, a free public service with no account. The address is at the top of `js/online.js`; anyone who has it can edit the board. The game only sends the name typed in the menu, a random player id and the score.
