# Forestskating journal

How this game was made: the prompts about the game, in order and in the original words, with a short note on what came of it. Built with Claude Code.

## 23 December 2026

### 1. The idea

> I want you to make a skateboarding game. sideways scrolling. 4 bots and one human player. They go on asphalt, and some obstacles appear: metallic rails - when on rail you must click Q to stay to hop and stay on it. If high metal rail you must click on A and go under it. Theres piles of snow, that you must jump over sith using spacebar. on background there is snow. The bots are forest animals who can skate. The bots have rough self made skateboards built from forest findings. The game world is constant long run. it has save points. when you move onwards the game becomes harder. and there will be obstaclest that require you to jump into background while board is running you will have to run yourself perhaps above obstacles. Invent few more obstacles, and game menu and high score yourself. There should be moving obstacle that goes back and forth, this obstacle is giant beetle or bug. The human controlled player also has a board made from forest objects, small sticks stones and whatnot. Passing a level gives you diamond, that diamond can make you jump with speed so that you will overtake bots. One map can last few minutes. Output this prompt into some file. Pick some easy platform use whatever engine. make a version for this laptop, it has ubuntu. your purpose is to make a full complete game into some folder here.

**Result:** the first version, called Frostwood Skate. Plain JavaScript on an HTML canvas, with a fox, a moose, a hare and a bear to race against.

## 24 December 2026

### 2. A question

> WHY the game is so smooth?

**Result:** an explanation: drawing in step with the screen, small physics steps, and little work per frame.

### 3. The big remake

> Change the beetle make it move sideways so one has to break and move past it when its giving room. simplify the action buttons move them to one row or use standard wasd and spacebar. give the audio some k-pop idea. change beetle animal lets use small mouselike but bigger hunter animal, smaller than beaver, some winteranimal like that. make the movement slower at start, thers so many levels. make the first levels go faster. when complete, move onto infinity mode, with special music. and add some button that you can jump to infinity mode right away. there you just can see how far you have advanced, and can always move onward. can yoy make the controls such that this game would also work on a phone. i suggest you create another folder and a phone version. it can be total duplicate dont worry about clean code or anything. just make smooth playaple game.  is there some public free service that could be used to save the high score. find one if you can, and use it automatically. if not i have a ubuntu 22 with apache running somewhere, you could make tiny super simple api that does not require any authentication. if some one messes it up then they just do so. it would take some data clean it and save. Rename the game into forestskating. maybe in summertime we will have different graphics. who knows.

**Result:** the game became Forestskating. The beetle became a stoat, the controls moved to WASD and Space, and there are five short levels followed by Infinity mode. New music, a shared high score board and a phone version.

### 4. Next: harder, more varied, better on iPhone

> the player should be able to choose in the start who they are. and if they enter high score they must set their name. Dont offer any name. and show the high score list so that they write their score into list. We want to see lot of names and big lists. On Iphone there's a problem, it zooms instead of allowing to push the buttons fix that. The game is a bit too easy, theres not enough variation of obstacles. Someone wanted that there should be obstacles that need climbing, to xmas trees and other things. that white crittercreaturemouselikeanimal is good, it could make other appearances and obstacles. on phone the game is about to take too much resources, audio should be simplified so that it does not take that much processor. the rails are too easy perhaps two buttons should be used to keep on the rail so that they move the board to left or right and must stay in center. if longer time on rail it should become somehow more difficult. one or two tricks could be made by random in some jumps and whatever movements.

**Result:** built together with entries 5 and 6.

### 5. Priorities for this round

> focus very hard fixing on safari the zoom/button issue and optimize the phone version so that it runs smoothly on modern phones. make a complete improved game on phone and desktop

**Result:** see entry 6.

### 6. Make the race matter

> just focus on making a good game experience. think about stuff. for example how the competitors would matter. in every level there could be in the goal some rest area where you wait for others to come and give points from the order of that level or something. focus on things like this, that create a good game.

**Result:** the Forest Cup. Each of the five levels is its own race, and at the goal there is a rest area with a campfire where everybody arrives one by one, says something, and gets cup points by finishing order. The winner starts the next level in front, the cup leader wears a crown, and a podium ends the cup. Skating behind a rival gives a slipstream, pushing burns energy, and acorns give it back. You choose who you are from eight characters. New obstacles: Christmas trees, log piles and ice walls to climb, and stoats in burrows, in trees, on rails, on sleds and throwing snowballs. Rails are balanced with two buttons, jumps sometimes turn into tricks, and names are written straight into a long high score list. The phone version cancels Safari's zoom on every touch, draws from ready-made images and plays small recorded sound files.

### 7. Quality, and multiplayer on the horizon

> now you do what you think is best to produce good high quality game from this concept. I think they want me to create multiplayer version later. then i would have a small server somewhere, and they create a game session with a code. so small that at most 4 session can be crated in an in memory server. and this would ofc mean that the commands should be optimized with utp, and shared deterministic random generator, and all tricks of the scene that are required in a real time multiplayer game for max 5 people on their phones

**Result:** the rivals became real opponents: before, even a clumsy player won almost every race. Snowballs lie on the road to be picked up and thrown, and rivals throw back. Each character is good at one thing. Tricks done on purpose give energy when landed and a stumble when not. Every run gets a new track, and the last stretch is announced. The race logic is now ready for multiplayer (shared seed, fixed steps, up to five people); the plan is in MULTIPLAYER.md.

### 8. Smoother and quieter on the phone

> on phone there is suprerough sound in the start sounds like radio noise when no channel is on. lasts lest than one second repeats sometimes. and the game is not smooth on phone its lagging sometimes. use any trick you want. make simpler rougher focus on playability

> some bots go through obstacles, do fast fix simple

**Result:** the hissing wheel sound is gone and the effects are plain tones. The phone version draws a simpler, slightly rougher picture with far less work, and motion is even on 60, 90 and 120 Hz screens. Rivals hop, duck or ride the rail after a fall instead of passing through things.

### 9. Playing together

> on the actual game it could be labeled experimental or something. perhaps only 2 game rooms or even just one game room can be created. then if another is tried, just say sorry, no capacity or whatever.

> make a complete working game with it. e.g. two players 3 bots.

**Result:** "Play together", marked experimental: make a room, send an invitation link or a four-letter code, and race the whole Forest Cup with two to five people while computer rivals fill the empty places. Names float above the others, everybody meets at the rest area, close finishes show the gap in hundredths, and the podium leads to a rematch. If somebody drops out, the computer skates on for them. One room at a time; the next one is told sorry.

### 10. Flags, ice and longer roads

> add some snowballs there. add some flags of countries: greece, finland, sweden, germany, spain. When theres ice no hands. if you move then you loose all hearts and have to go into begining. add some cool text or animation about it. 2nd level should be longer, 3rd even more longer etc. for example level 3 can be 3mins level 4 can be 3min 30s level 5 4min etc

**Result:** about twice as many snowball piles, and you can carry five. The five flags wave along the road. On ice you have a moment to let go; after that any button cracks the whole picture, the hearts fly off and the level starts again with one heart (playing together: back to your last save point). Keeping still is safe and gives points. The levels take about 1, 2, 3, 3.5 and 4 minutes, with more save points.

### 11. Chat

> could you add simple chat. before game starts they could. chat when wiating on campfire they could chat?

> use forest skating theme for the phrases. i hope free short text is possible too

**Result:** a small chat in the room before the race and at the rest area, with forest skating phrases for quick taps and free text up to 60 letters. By the campfire the words also appear in a bubble above whoever said them.

### 12. One server, one password

> when i click the play to gether. either ask a pasword or do a server. that will reserve the only server and ask password t ouse

> also if server is reserved. just say something like sorry on top of the create server button or whatever.

**Result:** "Play together" looks at the server first. Free: choose a password, and the server is reserved for you and your friends. Taken: it says sorry, and friends can type the password to join. Room codes are gone from the screens, and the invitation link still works.

### 13. Campsite, big obstacles and an ice thumper

> there was a bug i could not move to next level after chatting. i wish there was more special campsite screen feeling and more delay there before it starts. i want färö island flag and some african country flag next to nigeria but more west. and i want one special case where thers so big obstacle that you really need to break a lot and wait before going through. on later levels make some ice thumper coming from the sky pounding the ground so you must wait before ogoing through. keep it simple graphics. all in all no need so special graphics just same mood. cool.

**Result:** the chat bug is fixed: the game froze when everybody had sat by the fire for 14 seconds. The camp is now a night scene around the fire with sparks, anybody can press on, and there is more time both by the fire and before the start. Flags of the Faroe Islands and Benin wave by the road. From level 2 every level has one great gate where you brake to a stop and wait for the green light, and from level 4 an ice thumper pounds the road.
