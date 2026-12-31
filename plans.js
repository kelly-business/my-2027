/* Ready-made plans. Change any wording here; the planner reads it as is. */
const PLANS = {
  /* One week of study, Sunday first. Each session: [what to do, minutes, true if it is matched to one of your classes] */
  week: [
    { n: 'Look back and plan', s: [['Quiz yourself on last week with your notes closed', 25, true], ['Write down everything due this week and pick your top 3', 10]] },
    { n: 'Get ahead', s: [['Read or watch what your next class will cover', 25, true], ['Start the assignment that is due soonest, even just the first step', 25]] },
    { n: 'Remember it', s: [['Write everything you remember from your last class, then check what you missed', 25, true], ['Make 10 flashcards from what you missed', 15, true]] },
    { n: 'Practice', s: [['Do practice questions without looking at your notes', 25, true], ['Redo the ones you got wrong', 15, true]] },
    { n: 'Assignment day', s: [['Work on your biggest assignment, phone in another room', 25], ['Take a 5 minute break, then do one more round', 25]] },
    { n: 'Quick review', s: [['Go through your flashcards, hardest ones first', 15, true], ['Check your grades and read any feedback', 10]] },
    { n: 'Rest or catch up', s: [['Finish one thing you missed this week, or take the day off', 25]] },
  ],
  /* Study steps written for each subject. A class is matched to its subject by name. Steps take turns, so each week is different.
     exam: replaces the general exam steps with the same number (0 is the first) */
  subjects: [
    { id: 'geo', n: 'Geometry', m: /geometry/i, s: [
      ['Do 6 problems from this week’s lesson without looking at the examples', 25], ['Redo every problem you got wrong and write why it went wrong', 20], ['Write this week’s theorems and formulas from memory, then check them', 15],
      ['Draw and label a diagram for 4 word problems before you solve them', 20], ['Write one proof line by line and give the reason for each line', 25], ['Mix 6 problems from older lessons and name the rule each one needs', 25]],
      exam: { 1: 'Work through 5 problems on your hardest topic, checking each step', 2: 'Make one page with every formula and theorem, each with a small drawing', 3: 'Do 10 mixed problems with your notes closed' } },
    { id: 'bio', n: 'Biology', m: /biolog/i, s: [
      ['Draw a diagram from this week from memory and label every part', 20], ['Make flashcards for 10 new terms and say each one in your own words', 20], ['Explain one process out loud, step by step, as if you’re teaching it', 15],
      ['Answer the review questions for this topic with your notes closed', 25], ['Make a chart comparing two things that are easy to mix up', 20], ['Go over your last lab: what was tested, what happened and why', 15]],
      exam: { 1: 'Redraw the hardest diagram or process until you can do it from memory', 3: 'Answer review questions from every topic with your notes closed' } },
    { id: 'fr', n: 'French', m: /french|fran[cç]ais/i, s: [
      ['Learn 10 new words and use each one in a sentence', 15], ['Write 6 sentences about your day in French, using two tenses', 20], ['Listen to something short in French twice and write what you understood', 15],
      ['Conjugate 5 verbs from memory, then check them', 15], ['Talk about your week out loud in French for 3 minutes, then look up the words you missed', 15], ['Read a short text in French and sum it up in 3 sentences', 20]],
      exam: { 1: 'Practice the hardest tense or grammar rule with 10 sentences of your own', 2: 'Make flashcards for the vocabulary and test yourself both ways, French to English and back', 3: 'Write a short paragraph and speak for 2 minutes without notes', 5: 'Take a practice test with listening, reading and writing' } },
    { id: 'his', n: 'World History and Geography', m: /histor|geograph/i, s: [
      ['Make a timeline of 6 events from this unit and what caused each one', 20], ['Label the places from this unit on a blank map', 15], ['Write one paragraph on why an event from this week mattered', 20],
      ['Make flashcards for the people, places and terms from this week', 15], ['Compare two civilizations, leaders or ideas in a chart', 20], ['Quiz yourself on this week’s reading with the book closed', 15]],
      exam: { 1: 'Explain the hardest event as causes, what happened and what changed', 2: 'Make a timeline and flashcards for the key people, places and dates', 3: 'Fill in a blank map and answer practice questions with your notes closed' } },
    { id: 'eng', n: 'English', m: /english|literature|language arts/i, s: [
      ['Read 10 to 15 pages and write down one question and one quote that stood out', 25], ['Write or improve one paragraph with a clear point and a quote to back it up', 20], ['Learn 8 vocabulary words and use each one in a sentence', 15],
      ['Plan your next essay: main idea, three points and proof for each', 20], ['Read a draft of yours out loud and fix what sounds off', 20], ['Write half a page on what one character wants and how you know', 20]],
      exam: { 1: 'Reread your notes on the hardest text and write its main idea in two sentences', 2: 'Make cards for themes, characters, key quotes and terms', 3: 'Write a short practice answer with a quote, notes closed', 5: 'Write one timed essay answer' } },
    { id: 'cj', n: 'Criminal Justice', m: /criminal|justice/i, s: [
      ['Make flashcards for 10 terms, codes or laws from class', 20], ['Pick a case from class and write the facts, the question and the decision', 20], ['Practice a clear report: who, what, when, where, in order', 20],
      ['Explain out loud how a case moves from arrest to court', 15], ['Go over the skills and safety steps you practiced in class', 15], ['Take one situation from class and write what you would do and why', 20]],
      exam: { 1: 'Explain the hardest process, such as how a case moves through court, in your own words', 2: 'Make flashcards for the laws, codes and terms', 3: 'Work through practice questions or situations with your notes closed', 5: 'Take a timed practice test and run through any hands-on skills' } },
    { id: 'pe', n: 'Health and PE', m: /health|\bp\.? ?e\b|physical ed/i, s: [
      ['Go over your health notes and write 5 questions that could be on a quiz', 15], ['Practice the skill or exercise you’re working on in PE', 15], ['Put this unit on one page in your own words', 15], ['Check what’s due and get your PE clothes ready', 10]],
      exam: { 3: 'Answer your own quiz questions with your notes closed' } },
  ],
  /* Which subject falls on which day, Sunday first. Subjects you don't take are left out. */
  days: [['eng'], ['geo', 'bio'], ['fr', 'his'], ['geo', 'eng'], ['bio', 'cj'], ['fr', 'his'], ['pe', 'fr']],
  extra: { 0: ['Write down everything due this week and pick your top 3', 10], 5: ['Check your grades and read any feedback', 10], 6: ['Catch up on one thing you missed this week, or rest', 20] },
  names: ['Read and plan', 'Problems and diagrams', 'Words and timelines', 'Fix mistakes and write', 'Recall day', 'Quick review', 'Light day or catch up'],
  /* The steps before an exam. With fewer than 7 days left, only the steps in `pick` are used. */
  exam: ['List every topic on the exam and mark the hard ones', 'Relearn the hardest topic and explain it in your own words', 'Make flashcards for the key terms', 'Do practice questions with your notes closed', 'Go over what you got wrong and try those again', 'Take a timed practice test', 'Do a light review, pack your bag and get to bed early'],
  pick: { 1: [3], 2: [3, 6], 3: [0, 3, 6], 4: [0, 1, 3, 6], 5: [0, 1, 3, 4, 6], 6: [0, 1, 2, 3, 4, 6], 7: [0, 1, 2, 3, 4, 5, 6] },
  /* 30-day challenges: 30 small steps each */
  challenges: [
    { id: 'glow', t: 'Self-Care Glow-Up', about: 'Skincare, water, sleep, movement and mood, one small step a day.', d: [
      'Wash your face tonight before you get into bed', 'Drink a glass of water before anything else', 'Go for a 10 minute walk', 'Write down three good things about today', 'Put your phone away 30 minutes before bed', 'Do your full skincare routine, morning and night', 'Change your pillowcase',
      'Fill a water bottle and finish it by dinner', 'Stretch for 5 minutes when you wake up', 'Put on a song that lifts your mood and dance to it', 'Go to bed 20 minutes earlier than usual', 'Wear sunscreen today, even if you stay local', 'Do your nails or give your hands some care', 'Tidy the place where you do your skincare',
      'Have water with every meal', 'Walk while you listen to something you love', 'Write one page about how you really feel', 'Take a long shower or bath with no rush', 'Wash your makeup brushes or clean your beauty tools', 'Spend 10 minutes outside', 'Say no to one thing that drains you',
      'Set up tomorrow tonight: outfit, bag and water bottle', 'Do 15 minutes of any movement you enjoy', 'Do your hair in a way that makes you feel good', 'Have a night with no scrolling', 'Write a kind note to yourself', 'Throw out beauty products that have expired', 'Message someone who makes you happy', 'Do your favorite four self-care steps from this month', 'Take a photo of yourself and write what changed in 30 days'] },
    { id: 'study', t: 'Study Smarter', about: 'For assignments, exams and better grades, in 10 to 25 minutes a day.', d: [
      'Add every due date you know to School', 'Set up one clean spot just for studying', 'Study for 25 minutes with your phone in another room', 'Rewrite today’s notes in five sentences', 'Ask or email one question about something you don’t get', 'Make 10 flashcards for your hardest class', 'Plan your study days for next week',
      'Start an assignment before you feel ready', 'Quiz yourself with your notes closed', 'Read the feedback on your last graded work', 'Teach a topic out loud as if someone is listening', 'Do 10 practice questions', 'Clear out your school bag and files', 'Check your grades and choose one to raise',
      'Do two 25 minute rounds with a 5 minute break', 'Go over the notes from your first week', 'Redo a question you once got wrong', 'Finish one small task you keep putting off', 'Make a one-page summary of a whole topic', 'Study at a different time and see if it suits you', 'Look at next week’s work before class',
      'Turn something in a day early', 'Mix two subjects in one session', 'Write down what distracts you and fix one thing', 'Do a timed practice test or quiz', 'Go through all your flashcards', 'Ask a classmate or teacher how they study', 'Spend 25 minutes on your weakest topic', 'Plan how you’ll get ready for your next exam', 'Compare your grades with day 14 and write what worked'] },
    { id: 'sleep', t: 'Sleep and Water Reset', about: 'Simple steps for steadier nights and drinking more water.', d: [
      'Log how long you slept last night', 'Log every glass of water today', 'Choose a bedtime you can really keep', 'Put a glass of water by your bed for the morning', 'Plug your phone in away from your bed', 'Have your last drink with caffeine before 2 PM', 'Make your bed as soon as you get up',
      'Carry a water bottle all day', 'Dim the lights an hour before bed', 'Get some daylight within an hour of waking', 'Drink a glass of water before each meal', 'Do your night routine from start to finish', 'Swap one sugary drink for water', 'Change your sheets',
      'Read a few pages instead of scrolling in bed', 'Get up at the same time as yesterday', 'Add lemon, cucumber or berries to your water', 'Write tomorrow’s to-dos down before bed so they leave your head', 'Keep your room cool and dark tonight', 'Skip late naps today', 'Drink most of your water before evening',
      'Take five slow breaths once you’re in bed', 'Go to bed 15 minutes earlier', 'Have water ready before you sit down to study', 'Lie in at most one extra hour if it’s a day off', 'Do a slow stretch before bed', 'Go a whole evening with no screens for the last 30 minutes', 'Hit your bedtime tonight', 'Hit your water goal today', 'Look back at your sleep and water charts and pick what to keep'] },
    { id: 'move', t: 'Move Every Day', about: 'Starts at 5 minutes and grows slowly. Take a rest day whenever you need one.', d: [
      'Walk for 5 minutes', 'Stretch your neck, shoulders and back for 5 minutes', 'Dance to two songs', 'Walk for 10 minutes', 'Do 5 squats and 5 wall push-ups, twice', 'Stretch for 10 minutes', 'Easy day: a slow walk or rest',
      'Walk for 12 minutes', 'Do 8 squats and 8 wall push-ups, twice', 'Clean one room to music', 'Follow a 10 minute beginner video', 'Walk for 15 minutes', 'Hold a plank for 15 seconds, three times', 'Easy day: gentle stretching or rest',
      'Take the stairs or the long way today', 'Do 10 squats and 10 wall push-ups, twice', 'Dance for 10 minutes', 'Walk for 18 minutes', 'Follow a 15 minute beginner video', 'Stretch your legs and hips for 10 minutes', 'Easy day: a slow walk or rest',
      'Walk for 20 minutes', 'Do 12 squats and 12 wall push-ups, twice', 'Hold a plank for 20 seconds, three times', 'Try a kind of movement you’ve never done', 'Walk somewhere pretty and take a photo', 'Follow a 20 minute video you like', 'Easy day: gentle stretching or rest', 'Do your favorite workout from this month', 'Walk for 25 minutes and be proud of it'] },
    { id: 'write', t: '30 Days of Journaling', about: 'One question a day for your journal. A few lines is plenty.', d: [
      'How do I feel today, in three words?', 'What made me smile this week?', 'What do I want 2027 to feel like?', 'What is taking up too much of my energy?', 'What am I good at that I don’t give myself credit for?', 'Who makes me feel safe and why?', 'What did I learn this week?',
      'What would I do if I wasn’t scared?', 'What does my perfect ordinary day look like?', 'What habit is helping me most?', 'What do I need to let go of?', 'What was hard today and how did I handle it?', 'What am I looking forward to?', 'What would I tell myself from one year ago?',
      'What does being organized give me?', 'What part of my home feels best to be in?', 'Which goal matters most to me right now?', 'What am I proud of at school?', 'What kind of friend am I?', 'What song or video matches my mood?', 'What do I keep putting off, and what is the first step?',
      'What made me feel beautiful lately?', 'What do I want people to feel when they see my page?', 'When do I feel most like myself?', 'What do I need more of?', 'What is one brave thing I did?', 'What boundary do I want to keep?', 'What have I stopped worrying about?', 'What do I want to keep doing after this challenge?', 'How do I feel now compared with day 1?'] },
  ],
};
