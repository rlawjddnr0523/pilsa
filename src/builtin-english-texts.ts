import type { BuiltinText } from './builtin-texts'

const author = 'pilsa'
const edition = 'pilsa 창작 (2026)'
const copyrightBasis = 'pilsa를 위해 새로 지은 글이라 다른 저작권자가 없다'

/**
 * 내장 영어 글 목록. 글을 추가할 때는 아래 배열에 항목을 더한다.
 * 원문은 큰따옴표와 작은따옴표(곧은 것), 하이픈, 숫자 등 키보드로 바로 칠 수 있는 문자만 쓴다.
 * 줄바꿈은 공백 한 칸으로 이어 붙여 쓴다.
 */
export const builtinEnglishTexts: readonly BuiltinText[] = [
  {
    id: 'en-morning-kettle',
    title: 'The Morning Kettle',
    author,
    edition,
    copyrightBasis,
    language: 'en',
    source:
      "Every morning at 6:45, Maya fills the kettle and waits. The kitchen is quiet, and the window above the sink is still dark. She has learned not to rush this part of the day: the water takes about 3 minutes to boil, and those minutes belong to her. While it heats, she wipes the counter, sets out a chipped blue mug, and drops in a spoonful of loose-leaf tea. Her brother used to laugh at the ritual. \"Why not use a tea bag?\" he asked once. \"Because it's not about the tea,\" she said. When the kettle clicks off, steam curls up and fogs the glass; she draws a tiny sun in the mist with one finger. Then she pours, counts to 20, and takes the first sip standing by the window. Only then does the day begin.",
  },
  {
    id: 'en-river-stones',
    title: 'Counting River Stones',
    author,
    edition,
    copyrightBasis,
    language: 'en',
    source:
      "A river does not carve a valley in a day. It does so slowly, grain by grain, over thousands of years. Near the bend where the water slows, you can find round stones no bigger than a fist: smooth, grey, and warm from the afternoon sun. Each one began as a sharp piece of rock that broke loose from a cliff, perhaps 10,000 years ago. Rolling along the bed, it bumped into its neighbors until every edge wore away. \"Patience is just erosion with better manners,\" my grandfather liked to say. He taught me to skip stones: pick a flat one, hold it with your index finger curled around the rim, and snap your wrist low over the surface. My best throw made 7 hops before it sank. The ripples spread wide, touched both banks, and faded.",
  },
  {
    id: 'en-how-a-password-works',
    title: 'How a Password Is Checked',
    author,
    edition,
    copyrightBasis,
    language: 'en',
    source:
      "When you type a password into a website, the site should never keep the word itself. Instead, it runs your password through a one-way function called a hash, which turns any input into a long string of letters and numbers. The same input always gives the same output, but you cannot run the process backward. A short phrase might become \"9f86d0\" and dozens more characters. At login, the site hashes what you typed and compares the result with the stored value; if they match, you're in. Good systems also add a random \"salt\" to every password before hashing, so two users with the same password end up with different results. Even if a thief steals the database, each password must be guessed one at a time. Long phrases help: 4 random words beat 8 symbols.",
  },
  {
    id: 'en-bakery-at-dawn',
    title: 'Bakery at Dawn',
    author,
    edition,
    copyrightBasis,
    language: 'en',
    source:
      "At 4:30 a.m., the only lit window on Elm Street belongs to the bakery. Inside, Tomas is already elbow-deep in dough, humming a tune he can't name. He weighs flour on an old brass scale, adds water, a pinch of salt, and a spoonful of starter that has lived in the same jar for 12 years. \"She's moody,\" he says of the starter, \"but she never lets me down.\" The loaves rest under cloth while the oven roars to 230 degrees. By 6:00, the shop smells of warm crust and butter. A delivery driver knocks twice, grabs his usual roll, and leaves a coin on the counter without a word. Tomas smiles; it is a small trade, but it matters. Soon the first customers will line up, rubbing sleepy eyes, and he will hand each of them something still hot.",
  },
  {
    id: 'en-why-the-sky-is-blue',
    title: 'Why the Sky Is Blue',
    author,
    edition,
    copyrightBasis,
    language: 'en',
    source:
      "Sunlight looks white, but it is really a mix of every color. When it enters the atmosphere, it collides with tiny gas molecules, and those collisions scatter the light in all directions. Short waves, like blue and violet, scatter far more than long waves, like red and orange. That is why you see blue wherever you look in the daytime sky. You might ask: \"Why isn't the sky violet, then?\" There are two reasons. The sun gives off less violet than blue, and our eyes are simply less sensitive to it. At sunset, the story changes. The light must cross a much thicker slice of air, perhaps 40 times more, so most of the blue is scattered away before it reaches you. What remains are the reds and oranges; they paint the clouds.",
  },
  {
    id: 'en-lost-umbrella',
    title: 'The Lost Umbrella',
    author,
    edition,
    copyrightBasis,
    language: 'en',
    source:
      "On the 8:15 train, someone had left a yellow umbrella on the seat beside me. It was rainy outside, so I knew its owner would miss it soon. At the next stop, I stepped out and asked the conductor, \"Is there a lost-and-found on this line?\" He shook his head, but a woman nearby said, \"Give it to me; I work at the station office.\" I handed it over and thought nothing more of it. Three days later, an envelope arrived at my desk. Inside was a note: \"Thank you. That umbrella was my father's, and he's been looking for it since Monday.\" There was also a tiny paper crane, folded with great care. I keep it on my monitor now, a reminder that small kindnesses travel farther than we expect, and often come back.",
  },
  {
    id: 'en-backup-habit',
    title: 'A Backup Habit',
    author,
    edition,
    copyrightBasis,
    language: 'en',
    source:
      "Most people learn about backups the hard way. A laptop falls off a table, a drive stops spinning, and years of photos vanish in a second. Experts suggest a simple plan known as the 3-2-1 rule: keep 3 copies of anything important, store them on 2 different kinds of media, and keep 1 copy somewhere far away, such as a cloud service. It sounds like a lot, but the work is mostly automatic once you set it up. Choose a tool, pick a schedule, and let it run quietly at night. Then comes the step that people forget: test it. Restore one file every few months, and check that it opens. A backup you have never tested is only a hope, not a plan; as the saying goes, \"trust, but verify.\"",
  },
  {
    id: 'en-forest-after-snow',
    title: 'The Forest After Snow',
    author,
    edition,
    copyrightBasis,
    language: 'en',
    source:
      "After a heavy snowfall, the forest turns strangely silent. Snow soaks up sound the way a sponge soaks up water, so even a snapping twig seems far away. I walked the north trail at 7:00, my boots squeaking with every step. Branches bowed under the weight of the white, and now and then a clump slid off and burst on the ground below. Near the creek, I found tracks: tiny, neat, and zigzagging, probably from a fox hunting for mice. I followed them for about 200 yards until they vanished beneath a fallen log. \"Someone's home,\" I whispered, and smiled. On the way back, the sun broke through the clouds, and every crystal lit up at once. It felt like walking through a field of scattered stars; I almost forgot how cold my fingers were.",
  },
  {
    id: 'en-small-garden-notes',
    title: 'Notes from a Small Garden',
    author,
    edition,
    copyrightBasis,
    language: 'en',
    source:
      "My garden is only 6 feet wide, but it teaches me something new every season. In March, I sow peas along a wooden fence; by May, they climb it like a green ladder. Tomatoes come later, after the last frost, and they need patience: stake them early, water them deeply, and pinch off the side shoots. Basil grows best beside them, since the two make a fine pair in the kitchen as well. \"Plants don't read the calendar,\" my neighbor says, and she is right. One spring, a late cold snap flattened my seedlings overnight. I felt gloomy for a day, then planted again. The second batch did better than the first, perhaps because I had learned to wait. Gardening, I have found, is mostly the art of starting over cheerfully.",
  },
  {
    id: 'en-quiet-library',
    title: 'The Quiet Library',
    author,
    edition,
    copyrightBasis,
    language: 'en',
    source:
      "The town library opens at 9:00, but Mr. Park is usually waiting on the steps by 8:40. He is 81, wears a faded green scarf, and always asks for the same corner table. Nobody remembers when this began. The librarian, Ines, once asked what he was reading. \"Nothing special,\" he said. \"I just like the sound of pages turning.\" Since then, she has left a pot of coffee near his table every morning, and he leaves a small drawing in return: a bird, a tree, a bridge. She has pinned 30 of them to the wall behind the desk. Visitors often stop to admire the drawings and ask who made them. Ines only smiles and says, \"A friend.\" In a quiet place, she has learned, friendship needs very few words.",
  },
]
