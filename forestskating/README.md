# Forestskating

A side-scrolling skateboard race through a winter forest: five races for the Forest Cup, then Infinity mode.

    ./play.sh        # opens http://localhost:8765 in your browser, Ctrl+C stops it

| Key | Action |
| --- | --- |
| Space | Jump, hop on rails, trick in the air |
| W | Climb (press again and again); leap to the snowbank and back |
| A | Brake; lean left on a rail |
| S | Duck |
| D | Push, uses energy; lean right on a rail |
| Q | Throw a snowball |
| E | Diamond leap |
| Esc, M, F | Pause, mute, full screen |

Arrow keys work too. The phone version is in `../forestskating-phone`; `../sync.sh` copies the shared files there.

Music and effects are made with `../tools/render-audio.js` and stored in `audio/`.

High scores are stored on textdb.dev, a free public service with no account. The address is at the top of `js/online.js`; anyone who has it can edit the board. The game only sends the name written in the list, a random id for the run and the score.
