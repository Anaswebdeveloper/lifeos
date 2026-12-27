/* ============================================================
   LifeOS — built-in content (offline)
   ============================================================ */
(function () {
  'use strict';

  var QUOTES = [
    { t: "The secret of getting ahead is getting started.", a: "Mark Twain" },
    { t: "It always seems impossible until it's done.", a: "Nelson Mandela" },
    { t: "Well begun is half done.", a: "Aristotle" },
    { t: "The best way to predict the future is to create it.", a: "Peter Drucker" },
    { t: "What we think, we become.", a: "Buddha" },
    { t: "Action is the foundational key to all success.", a: "Pablo Picasso" },
    { t: "Do the best you can until you know better.", a: "Maya Angelou" },
    { t: "Little by little, one travels far.", a: "The Old Chinese Proverb" },
    { t: "Success is the sum of small efforts, repeated daily.", a: "Robert Collier" },
    { t: "It does not matter how slowly you go as long as you do not stop.", a: "Confucius" },
    { t: "Either you let the days pass, or the days let you pass.", a: "Anonymous" },
    { t: "If you are going through hell, keep going.", a: "Winston Churchill" },
    { t: "Everything you've ever wanted is on the other side of fear.", a: "Gary Vaynerchuk" },
    { t: "Discipline is choosing between what you want now and what you want most.", a: "Abraham Lincoln" },
    { t: "Quality is not an act, it is a habit.", a: "W. Edwards Deming" },
    { t: "Amateurs sit and wait for inspiration; the rest of us just get up and go to work.", a: "Stephen King" },
    { t: "The future belongs to those who believe in the beauty of their dreams.", a: "Eleanor Roosevelt" },
    { t: "Stay hungry, stay foolish.", a: "Steve Jobs" },
    { t: "Hard work never failed anybody.", a: "Lazear Zouba" },
    { t: "You miss 100% of the shots you don't take.", a: "Wayne Gretzky" },
    { t: "In the middle of difficulty lies opportunity.", a: "Alfred Einstein" },
    { t: "Fall seven times, stand up eight.", a: "Japanese Proverb" },
    { t: "The mind is not a vessel to be filled, but a fire to be kindled.", a: "Plutarch" },
    { t: "Dream big, start small, act now.", a: "Anonymous" },
    { t: "Comparison is the thief of joy.", a: "Theodore Roosevelt" },
    { t: "Life shrinks or expands in proportion to one's courage.", a: "Amelia Earhart" },
    { t: "Make no small plans. For small plans are not, in fact, plans at all.", a: "Robert Frost" },
    { t: "Either you run the day, or the day runs you.", a: "Jim Rohn" },
    { t: "You are never too old to set another goal or dream a new dream.", a: "C.S. Lewis" },
    { t: "The only way to do great work is to love what you do.", a: "Steve Jobs" },
    { t: "Everything you can imagine is real.", a: "Pablo Picasso" },
    { t: "Do what you can, where you are, with what you have.", a: "Theodore Roosevelt" },
    { t: "Success is not final, failure is not fatal: it is the courage to continue that counts.", a: "Winston Churchill" },
    { t: "I have not failed. I've just found 10,000 ways that won't work.", a: "Thomas Edison" },
    { t: "The two most important days are the day you are born and the day you find out why.", a: "Attributed to Mark Twain" },
    { t: "A year from now you may wish you had started today.", a: "Attributed to Karen King" },
    { t: "Whether you think you can or you think you can't, you're right.", a: "Henry Ford" },
    { t: "The journey of a thousand miles begins with a single step.", a: "Lao Tzu" },
    { t: "Believe you can and you're halfway there.", a: "Theodore Roosevelt" },
    { t: "What lies behind us and what lies before us are tiny matters compared to what lies within us.", a: "Ralph Emerson" }
  ];

  var FACTS = {
    Science: [
      "Honey never spoils. Archaeologists have found 3,000-year-old honey in Egyptian tombs that is still edible.",
      "A single neuron's electrical signal is too weak to detect without amplification, but a human brain fires on the scale of millions of signals per second.",
      "Bananas are slightly radioactive because they contain the isotope potassium-40. You'd need to eat about 10 million at once for any real dose.",
      "Lightning is roughly five times hotter than the surface of the sun.",
      "Water is the only natural substance found in all three states of matter on Earth's surface."
    ],
    Technology: [
      "The first computer bug was a real bug: a moth found in a relay of the Harvard Mark II computer in 1947.",
      "The first website ever created, by Tim Berners-Lee in 1991, is still online at its original address.",
      "There are more unique chess games possible than there are atoms in the observable universe.",
      "The average smartphone is now more powerful than the computers NASA used to land humans on the moon.",
      "E-mail was invented in 1971 — before the web existed, which came in 1989."
    ],
    History: [
      "The Library of Alexandria held an estimated 400,000 to 1,000,000 scrolls at its peak.",
      "Oxford is older than the Aztec Empire: teaching began there in 1096, while the Aztec city of Tenochtitlan was founded in 1325.",
      "The longest war in history lasted 335 years, 4 months and 32 days: the Anglo-Spanish War, ended only in 1802.",
      "Napoleon was not famously short — he was actually near the average height for Frenchmen of his time.",
      "The first officially recorded match of tennis was played in France in 1209."
    ],
    Animals: [
      "Octopuses have three hearts and blue blood. Two of the hearts only beat when they swim.",
      "A group of flamingos is called a flamboyance.",
      "Tortoises can hold their breath for more than four days, sometimes up to a week.",
      "Sea otters hold hands while sleeping so they don't drift apart in the current.",
      "Cows have best friends and get stressed when separated from them."
    ],
    Space: [
      "One day on Venus is longer than one year on Venus: it rotates that slowly.",
      "Footprints on the moon will likely last for millions of years — there is no wind to erode them.",
      "Space is completely silent: sound waves need a medium like air to travel through.",
      "A teaspoon of a neutron star would weigh about 60 million tons on Earth.",
      "There are more stars in the observable universe than grains of sand on all of Earth's beaches."
    ],
    Geography: [
      "Australia is so wide that the time difference between its east and west coasts is about two hours.",
      "The longest river in the world is still debated: the Nile is longer, but some measurements give the Amazon the title.",
      "Russia is the only country that spans both continents, Europe and Asia.",
      "The deepest place on Earth, the Mariana Trench, is about 11 km deep — Mount Everest dropped in it would still have 2 km of water above it.",
      "More people live in the city of Tokyo (about 37 million) than in the entire country of Brazil."
    ],
    General: [
      "The human body contains enough carbon to make about 90,000 pencils.",
      "Pineapples are the only fruit that grow at ground level.",
      "A standard basketball's circumference was designed based on the size of a rabbit's head.",
      "You cannot hold your breath and hypnotize yourself.",
      "Shower heads in the US are limited to 2.5 gallons per minute by law since 1992."
    ]
  };

  var TRIVIA = [
    { q: "Which planet has the most moons of all?", o: ["Jupiter", "Saturn", "Neptune", "Mars"], a: 1 },
    { q: "How long is a year on Mars?", o: ["About the same as Earth", "Half an Earth year", "Nearly two Earth years", "Five Earth years"], a: 2 },
    { q: "What is the only letter that appears on a Rubik's cube?", o: ["R", "B", "G", "None — it uses colors"], a: 3 },
    { q: "Which animal can survive the longest without water?", o: ["Camel", "Kangaroo rat", "Fennec fox", "Addax antelope"], a: 1 },
    { q: "What color do camels actually are mostly?", o: ["Camel-tan", "Black-brown", "White", "Yellow"], a: 1 },
    { q: "In which country were rubber ducks first mass-produced as toys?", o: ["USA", "Germany", "Netherlands", "Japan"], a: 0 },
    { q: "How many bones do adults have in the human body?", o: ["206", "221", "195", "300"], a: 0 },
    { q: "Which is the smallest country in the world?", o: ["Monaco", "Vatican City", "San Marino", "Liechtenstein"], a: 1 },
    { q: "What is the best-selling book of all time, after religious texts?", o: ["Don Quixote", "The Lord of the Rings", "A Tale of Two Cities", "Harry Potter and the Philosopher's Stone"], a: 0 },
    { q: "Which of these is not a real fish?", o: ["Clownfish", "Sunfish", "Dolphinfish", "Angel fish"], a: 2 },
    { q: "How fast is the speed of light?", o: ["About 300,000 km/s", "About 150,000 km/s", "About 1,000,000 km/s", "Speed depends on color"], a: 0 },
    { q: "Which element has the chemical symbol 'Au'?", o: ["Silver", "Aluminium", "Gold", "Argon"], a: 2 },
    { q: "What is the capital city of Australia?", o: ["Sydney", "Melbourne", "Canberra", "Perth"], a: 2 },
    { q: "How many hearts does an octopus have?", o: ["One", "Two", "Three", "Four"], a: 2 },
    { q: "Which is the loudest land animal?", o: ["Elephant", "White lion", "Sumatran rhino", "African buffalo"], a: 1 }
  ];

  var PERSONALITY = [
    { q: "It's Saturday morning. What are you doing?", o: ["Sleeping in — battery mode", "Early start — plans and lists", "Random adventure, whatever sounds fun", "Reading or making something"] },
    { q: "Your friend needs help with a problem. You:", o: ["Listen and ask tons of questions", "Immediately offer solutions", "Tell them a funny story first", "Check if they want advice at all"] },
    { q: "Pick a weather forecast:", o: ["Sunny", "Stormy", "Foggy", "Snowy"] },
    { q: "The group project is due tomorrow and nothing is done. You:", o: ["Panic and work all night", "Calmly split the work", "Invent a great excuse", "Start typing anyway at 11 PM"] }
  ];
  var PERSONALITY_RESULTS = [
    { n: "The Explorer", d: "You love spontaneity and new experiences. Your dashboard fun zone is probably your favorite part. Keep the chaos — but maybe leave a to-do somewhere so someone can find you." },
    { n: "The Architect", d: "You plan, you build, you finish. Goals and habits are your home turf. Just remember that the calendar is for breaks too." },
    { n: "The Dreamer", d: "Big ideas and big skies. You set the tone for everyone around you. Pair your big thinking with one small daily action and you'll be unstoppable." },
    { n: "The Zen One", d: "Balance is your superpower. You read the room, you keep your cool, and you know when a problem needs a laugh before a solution. Rare and valuable." }
  ];

  var WOULD_RATHER = [
    "Always have to speak in riddles, or never use the word 'the'?",
    "Only dance when you walk, or only make weird noises when you run?",
    "See the future but no one believes you, or know all the past but never share it?",
    "Fly like a bird but be allergic to wind, or breathe underwater but not in the ocean?",
    "Be invisible at all times, or be able to stop time for 10 seconds a day?",
    "Eat only your favorite food forever, or eat anything but never your favorite?",
    "Know every language, or know every song ever written?",
    "Live on the Moon, or on a submarine?",
    "Have super strength but only when nobody is watching, or super speed but only for 100 meters?",
    "A pet dragon, or a pet time machine?",
    "Always be early and bored, or always be late and excited?",
    "Control all the birds, or control all the traffic lights?",
    "Speak to animals but they only complain, or see ghosts but they're really chill?",
    "Win every argument, or never need to argue?",
    "Never need sleep, or never need to brush teeth?"
  ];

  var ACTIVITIES = [
    "Go for a walk with no destination",
    "Learn one new word in a language you've never tried",
    "Cook something with five ingredients or fewer",
    "Call someone you haven't spoken to in a while",
    "Watch a documentary about a place you'd love to visit",
    "Draw anything with your non-dominant hand",
    "Learn to whistle properly",
    "Find one new route to somewhere you already know",
    "Watch a sunset or a sunrise (set the alarm)",
    "Organize one drawer, no more",
    "Learn the opening of a song you know the whole of",
    "Spend 30 minutes writing about a childhood memory",
    "Try a stretch you've never done",
    "Make a playlist for a specific mood you haven't had lately",
    "People-watch for ten minutes and write down one story"
  ];

  var CHALLENGES = [
    "Drink 8 glasses of water today.",
    "Do a 20-minute walk outside, no phone.",
    "Write down three things you're grateful for.",
    "Tidy one area of your room for 10 minutes.",
    "Learn the names of three constellations.",
    "Send a kind message to someone who made you smile this week.",
    "Eat one fruit you usually skip.",
    "Stretch for five minutes before bed.",
    "Read ten pages of any book.",
    "Turn off all notifications for one hour.",
    "Plan your ideal tomorrow in three bullet points.",
    "Take one photo of something that makes you happy."
  ];

  var INSPIRATIONS = [
    "Small consistent steps beat rare heroic ones.",
    "Today is a good day to finish something you started.",
    "Rest is part of the plan, not a detour from it.",
    "You don't need permission to improve your day.",
    "One finished task is proof you can do more than you think.",
    "The best time to start was yesterday. The second best is now.",
    "Progress over perfection, always.",
    "Take care of your attention — it's your most valuable resource.",
    "Every expert was once a beginner who didn't quit.",
    "A tidy desk makes a tidy mind. Try it once.",
    "Momentum is earned by starting small.",
    "Be where your attention is.",
    "Nothing is too small to improve. Make one thing better today.",
    "Your future self is watching. Make them proud."
  ];

  var FORTUNES = [
    "You will soon make a friend by being genuinely kind to a stranger.",
    "A door you forgot you left open will swing back open this week.",
    "Your next great idea will come while you're relaxing, not forcing it.",
    "Something small you put off today will feel lighter tomorrow.",
    "Say yes to one invitation this week. It pays off.",
    "An old habit is quietly working for you more than you know.",
    "Your voice matters in one room you underestimate.",
    "You'll find something valuable today that costs nothing but attention.",
    "The plan you keep sketching but not starting deserves one tiny first step.",
    "Someone thinks of you more often than you realize.",
    "Your courage today will be remembered on a harder day.",
    "You are better at the thing you doubt the most."
  ];

  var DECISIONS = [
    "Pick the one that makes you least bored in five minutes.",
    "If in doubt, pick first.",
    "Coin says: yes.",
    "Choose the option that's easier to undo.",
    "Pick the one you'd recommend to a friend.",
    "Both are good. Pick the one that's done sooner.",
    "Go with your gut — it's already decided.",
    "Sleep on the easy one, decide the hard one now.",
    "Pick the option that looks cooler on the fridge.",
    "No more thinking. Execute."
  ];

  var QUIZ_DAILY = [
    { q: "If you had to pick one season to live inside all year, which?", o: ["Winter — quiet and sharp", "Spring — always new", "Summer — long golden days", "Autumn — cozy and deep"] },
    { q: "Your team is winning an argument about where to eat. You:", o: ["Quietly open four tabs", "Propose something nobody mentioned", "Let the vote decide", "Pick the worst one so everyone calms down"] },
    { q: "Which tool do you trust most?", o: ["A good pen", "A reliable bike", "A pocket knife", "A paper map"] },
    { q: "The sound most like you:", o: ["Rain on a window", "A kettle whistling", "Wind in trees", "Crackling fire"] },
    { q: "Last thing you did today:", o: ["Learned something", "Made something", "Fixed something", "Watched something"] }
  ];

  window.LifeOSData = {
    quotes: QUOTES,
    facts: FACTS,
    trivia: TRIVIA,
    personalityQ: PERSONALITY,
    personalityR: PERSONALITY_RESULTS,
    wouldRather: WOULD_RATHER,
    activities: ACTIVITIES,
    challenges: CHALLENGES,
    inspirations: INSPIRATIONS,
    fortunes: FORTUNES,
    decisions: DECISIONS,
    dailyQuiz: QUIZ_DAILY
  };
})();
