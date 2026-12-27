// The timed mock exams. Lengths, timings and topic shares follow the exam boards'
// published papers. Boards publish topic shares for maths only, so every other
// GCSE split here is an even one of our own.
//
// `kind`: 'exam' is laid out like the real paper. 'knowledge' is for subjects
// where the real paper is nearly all long written answers.

const MATHS = {
    F: [
        { topics: ['Number'], share: 25 },
        { topics: ['Algebra', 'Graphs'], share: 20 },
        { topics: ['Ratio and Proportion'], share: 25 },
        { topics: ['Geometry: Properties', 'Geometry: Measures'], share: 15 },
        { topics: ['Probability', 'Statistics'], share: 15 },
    ],
    H: [
        { topics: ['Number'], share: 15 },
        { topics: ['Algebra', 'Graphs'], share: 30 },
        { topics: ['Ratio and Proportion'], share: 20 },
        { topics: ['Geometry: Properties', 'Geometry: Measures'], share: 20 },
        { topics: ['Probability', 'Statistics'], share: 15 },
    ],
}
const TIERS = [['F', 'Foundation', 'Grades 1 to 5'], ['H', 'Higher', 'Grades 4 to 9']]
const even = (...titles) => titles.map((title) => ({ topics: [title], share: 1 }))

const maths = TIERS.flatMap(([tier, name, grades]) => [
    [1, 'no calculator', false],
    [2, 'calculator allowed', true],
].map(([number, rule, calculator]) => ({
    id: `gcse-maths-${name.toLowerCase()}-${number}`,
    track: 'gcse-maths',
    subject: 'GCSE Maths',
    title: `${name}, Paper ${number}: ${rule}`,
    kind: 'exam',
    tier,
    grades,
    halfLength: true,
    sections: [{ minutes: 90, questions: 80, calculator, mix: MATHS[tier] }],
    answering: 'You type many of the answers yourself, as you would write them in the real exam. The rest give you choices. There are no hints, so round or simplify when the question asks you to.',
    realPaper: 'AQA and Pearson Edexcel set three papers of 90 minutes and 80 marks. Paper 1 is without a calculator. OCR papers have 100 marks, and its middle paper is the one without a calculator. Eduqas sets two longer papers.',
    notTested: 'This mock checks whether you can get to the right answer in the time allowed. The real exam also gives marks for your written working, so practise writing out every step on paper as well.',
    haveReady: calculator
        ? 'Paper, a pen and a scientific calculator. You can use the formulae sheet from your exam board.'
        : 'Paper and a pen. Put your calculator away. You can use the formulae sheet from your exam board.',
})))

const SCIENCE = {
    'gcse-biology': ['GCSE Biology', [
        even('Cell Biology', 'Organisation', 'Infection and Response', 'Bioenergetics'),
        even('Homeostasis', 'Inheritance and Evolution', 'Ecology'),
    ], ''],
    'gcse-chemistry': ['GCSE Chemistry', [
        even('Atomic Structure', 'Bonding and Structure', 'Quantitative Chemistry', 'Chemical Changes', 'Energy Changes'),
        even('Rate of Reaction', 'Organic Chemistry', 'Chemical Analysis', 'Chemistry of the Atmosphere', 'Using Resources'),
    ], ' and a periodic table'],
    'gcse-physics': ['GCSE Physics', [
        even('Energy', 'Electricity', 'Particle Model', 'Atomic Structure'),
        even('Forces', 'Waves', 'Magnetism', 'Space'),
    ], ' and the equation sheet from your exam board'],
}
const science = Object.entries(SCIENCE).flatMap(([track, [subject, papers, extra]]) => TIERS.flatMap(([tier, name, grades]) => papers.map((mix, index) => ({
    id: `${track}-${name.toLowerCase()}-${index + 1}`,
    track,
    subject,
    title: `${name}, Paper ${index + 1}`,
    kind: 'exam',
    tier,
    grades,
    halfLength: true,
    sections: [{ minutes: 105, questions: 100, calculator: true, mix }],
    answering: 'You type the answers to many of the calculations yourself. The rest give you choices. If a question does not say how to round, 2 or 3 significant figures is fine.',
    realPaper: 'The topics are split between the two papers in the same way as AQA, which sets two papers of 1 hour 45 minutes and 100 marks. Other boards split the topics differently, so check your own board. This is the separate science, not Combined Science.',
    notTested: 'Real science papers include some multiple-choice questions, so this is good practice for those. Most marks come from written answers and calculations. Practise writing those out on paper too, with every step.',
    haveReady: `Paper, a pen, a calculator${extra}.`,
}))))

const COMPUTING = [
    ['Paper 1: computer systems', even('Computer Systems', 'Networks and Security', 'Data Representation', 'Technology and Society')],
    ['Paper 2: algorithms and programming', even('Computational Thinking', 'Programming Fundamentals', 'Selection and Iteration', 'Logic and Languages')],
].map(([title, mix], index) => ({
    id: `gcse-computer-science-${index + 1}`,
    track: 'gcse-computer-science',
    subject: 'GCSE Computer Science',
    title,
    kind: 'exam',
    halfLength: true,
    sections: [{ minutes: 90, questions: 80, calculator: false, mix }],
    realPaper: 'Laid out like OCR, which sets two papers of 90 minutes and 80 marks without a calculator. AQA has longer papers. Pearson Edexcel and Eduqas set one of their exams on a computer.',
    notTested: 'This mock checks what you know and whether you can read code. In the real exam you also have to write code yourself, so practise that as well.',
    haveReady: 'Paper and a pen. Put your calculator away.',
}))

const functionalMaths = [[1, 'about 52% to 63%'], [2, 'about 50% to 60%']].map(([level, passRange]) => {
    // Shares sit inside the ranges NCFE publishes. Other boards ask only for a balance.
    // `level` is the level a question tests, which is not always its topic's level.
    const mix = [['N', 48], ['M', 27], ['D', 25]].map(([area, share]) => ({ level, area, share }))
    return {
        id: `functional-skills-maths-level-${level}`,
        track: 'functional-skills-maths',
        subject: 'Functional Skills Maths',
        title: `Level ${level}`,
        kind: 'exam',
        halfLength: true,
        sections: [
            { title: 'Section 1: no calculator', minutes: 25, questions: 15, calculator: false, mix },
            { title: 'Section 2: calculator allowed', minutes: 80, questions: 45, calculator: true, mix },
        ],
        realPaper: 'A quarter of the marks are without a calculator, as in the real test. Times are the ones City & Guilds uses. Pearson and NCFE allow 90 minutes for the calculator section.',
        notTested: 'This mock is close to the real test for finding the right answer. The real test also asks you to show your working and explain decisions, so practise that on paper.',
        passNote: `There is one pass mark for the whole test, and it changes a little each time. At Level ${level} it has been ${passRange} of the marks, depending on the exam board and the test.`,
        haveReady: 'Paper, a pen, a ruler, and a calculator for Section 2 only.',
    }
})

const reading = (track, subject, items) => items.map(([paper, title, minutes, extra]) => ({
    id: paper, track, subject, title, kind: 'exam', sections: [{ minutes, paper }], ...extra,
}))
const functionalReading = [1, 2].flatMap((level) => reading('functional-skills-english', 'Functional Skills English', ['a', 'b', 'c'].map((letter, index) => [
    `fse-l${level}-${letter}`, `Reading, Level ${level}: test ${index + 1}`, 60, {
        realPaper: `The real Level ${level} Reading test lasts 60 minutes with most exam boards${level === 2 ? ' (75 minutes with Pearson)' : ''} and uses two or more texts, as this one does. Writing, and Speaking, Listening and Communicating, are separate tests and are not covered here.`,
        notTested: 'The real test also has questions where you write a short answer in your own words. Practise those as well.',
        passNote: 'The pass mark for the real Reading test changes a little each time. It has been about 50% to 65% of the marks, depending on the exam board and the test.',
        haveReady: 'A dictionary. The real test allows one.',
    },
])))
const gcseReading = reading('gcse-english-language', 'GCSE English Language', [
    ['gcse-eng-fiction-a', 'Reading fiction: test 1', 50],
    ['gcse-eng-fiction-b', 'Reading fiction: test 2', 50],
    ['gcse-eng-nonfiction-a', 'Reading two non-fiction texts: test 1', 60],
    ['gcse-eng-nonfiction-b', 'Reading two non-fiction texts: test 2', 60],
].map(([paper, title, minutes]) => [paper, title, minutes, {
    realPaper: 'This covers the reading half of a paper only. In the real exam you have the rest of the time for a long piece of writing.',
    notTested: 'Half of the real grade comes from your own writing, and most of the reading marks come from answers in your own words. This mock cannot mark those. Write full answers to a past paper as well, and ask someone to read them.',
    haveReady: 'Paper and a pen for notes. Dictionaries are not allowed in the real exam.',
}]))

const HISTORY_TOPICS = ['Medicine Through Time', 'Crime and Punishment', 'Elizabethan England', 'World War 1', 'Weimar and Nazi Germany', 'Cold War']
const history = [{
    id: 'gcse-history-knowledge',
    track: 'gcse-history',
    subject: 'GCSE History',
    title: 'Timed knowledge test',
    kind: 'knowledge',
    halfLength: true,
    choose: {
        label: 'Which topics are you studying?', min: 1, max: 4,
        options: HISTORY_TOPICS.map((title) => ({ id: title.toLowerCase().replace(/[^a-z0-9]+/g, '-'), title, topics: [title] })),
    },
    sections: [{ minutes: 40, questions: 40, mix: [{ chosen: true, share: 1 }] }],
    realPaper: 'Real history papers last from about 1 hour to 2 hours and are nearly all written answers. This is a shorter test of what you know, not a copy of a paper.',
    notTested: 'The real exam asks you to explain, judge and argue in writing. Use your score to find gaps, and then practise written answers.',
    haveReady: 'Nothing. In the real exam you cannot use notes.',
}]

const GEOGRAPHY_SKILLS = { topics: ['Geographical Skills and Fieldwork'], share: 1 }
const geography = [{
    id: 'gcse-geography-physical',
    track: 'gcse-geography',
    subject: 'GCSE Geography',
    title: 'Physical geography: timed knowledge test',
    kind: 'knowledge',
    halfLength: true,
    choose: {
        label: 'Which UK landscapes are you studying?', min: 1, max: 3,
        options: [['coasts', 'Coasts', 'Coastal Landscapes'], ['rivers', 'Rivers', 'River Landscapes'], ['glaciers', 'Glaciers', 'Glacial Landscapes']]
            .map(([id, title, topic]) => ({ id, title, topics: [topic] })),
    },
    sections: [{ minutes: 45, questions: 44, calculator: true, mix: [
        { topics: ['Tectonic Hazards', 'Weather Hazards', 'Climate Change'], share: 4 },
        { topics: ['Ecosystems'], share: 2 },
        { chosen: true, share: 3 },
        GEOGRAPHY_SKILLS,
    ] }],
}, {
    id: 'gcse-geography-human',
    track: 'gcse-geography',
    subject: 'GCSE Geography',
    title: 'Human geography: timed knowledge test',
    kind: 'knowledge',
    halfLength: true,
    sections: [{ minutes: 45, questions: 44, calculator: true, mix: [...even('Urban Issues', 'Global Development', 'Resource Management').map((row) => ({ ...row, share: 3 })), GEOGRAPHY_SKILLS] }],
}].map((mock) => ({
    ...mock,
    realPaper: 'Real geography papers mostly last 90 minutes. They mix short questions like these with longer written answers and questions about your own fieldwork.',
    notTested: 'This mock checks knowledge and map, graph and data skills. Practise the longer written answers as well.',
    haveReady: 'Paper, a pen, a ruler and a calculator.',
}))

// Only the texts with enough questions for a fair test are offered.
const literature = [{
    id: 'gcse-english-literature-knowledge',
    track: 'gcse-english-literature',
    subject: 'GCSE English Literature',
    title: 'Timed knowledge test',
    kind: 'knowledge',
    halfLength: true,
    choose: {
        label: 'Which of these are you studying?', min: 1, max: 4,
        options: ['Macbeth', 'Romeo and Juliet', 'A Christmas Carol', 'An Inspector Calls']
            .map((title) => ({ id: title.toLowerCase().replace(/ /g, '-'), title, books: [title] })),
    },
    sections: [{ minutes: 40, questions: 40, mix: [{ chosen: true, share: 3 }, { topics: ['Unseen Poetry'], book: 'general', share: 1 }] }],
    realPaper: 'The real papers last about two hours each and are all essays. This is a shorter test of how well you know your texts, with a few questions on poems you may not have seen before.',
    notTested: 'A good score here means you are ready to practise essays, not that you are ready for the exam.',
    haveReady: 'Nothing. In the real exam you cannot take in your own copy of the texts.',
}]

// AWS publishes a share for each of its four domains, but not for the tasks inside
// them, so each domain's share is split evenly between its own tasks (`area`).
const AWS_DOMAINS = [
    [24, ['1.1', '1.2', '1.3', '1.4']],
    [30, ['2.1', '2.2', '2.3', '2.4']],
    [34, ['3.1', '3.2', '3.3', '3.4', '3.5', '3.6', '3.7', '3.8']],
    [12, ['4.1', '4.2', '4.3']],
]
const aws = [{
    id: 'aws-cloud-practitioner',
    track: 'aws-cloud-practitioner',
    subject: 'AWS Cloud Practitioner',
    title: 'Full practice exam (CLF-C02)',
    kind: 'exam',
    halfLength: true,
    sections: [{ minutes: 90, questions: 65, mix: AWS_DOMAINS.flatMap(([share, tasks]) => tasks.map((area) => ({ area, share: share / tasks.length }))) }],
    realPaper: 'The real exam also has 65 questions in 90 minutes, and the four parts of the exam have the same shares here. In the real exam 15 of the questions do not count, but you are not told which.',
    notTested: 'Some real questions ask you to choose two or more answers from a longer list. Every question here has one right answer.',
    passNote: 'AWS gives a scaled score from 100 to 1,000, and you need 700 to pass. That is not the same as 70% of the questions, so treat your result here as a guide only.',
    haveReady: 'Nothing. You cannot use notes or websites in the real exam.',
}]

// The boards do not publish shares for the parts of A-Level Maths, so these are our
// own. Area codes: P1 algebra and proof, P2 coordinate geometry, P3 sequences, P4
// trigonometry, P5 logs, P6 differentiation, P7 integration, P8 numerical methods,
// P9 vectors, S statistics, M mechanics.
const A_LEVEL_PURE = [['P1', 15], ['P2', 11], ['P3', 12], ['P4', 14], ['P5', 11], ['P6', 14], ['P7', 12], ['P8', 6], ['P9', 5]]
const A_LEVEL_NOT_TESTED = 'Real questions ask you to show your working, and many of the marks are for the method. Here you only choose the final answer. Many practice questions in the course give marks for your method, and the newer lessons end with a written exam question.'
const aLevelMaths = [
    {
        id: 'a-level-maths-pure',
        title: 'Pure Mathematics',
        mix: A_LEVEL_PURE.map(([area, share]) => ({ area, share })),
        realPaper: 'AQA, Edexcel and OCR A all have three papers of 2 hours, with 100 marks each. Pure maths makes up about two thirds of the A-Level.',
        notTested: A_LEVEL_NOT_TESTED,
    },
    {
        id: 'a-level-maths-applied',
        title: 'Statistics and Mechanics',
        mix: [{ area: 'S', share: 50 }, { area: 'M', share: 50 }],
        realPaper: 'Edexcel has one 2 hour paper for statistics and mechanics. AQA and OCR A split them between two papers and mix them with pure maths.',
        notTested: `${A_LEVEL_NOT_TESTED} There are no questions on your exam board's large data set.`,
    },
].map(({ mix, ...mock }) => ({
    ...mock,
    track: 'a-level-maths',
    subject: 'A-Level Maths',
    kind: 'exam',
    halfLength: true,
    sections: [{ minutes: 120, questions: 40, calculator: true, mix }],
    passNote: 'We do not turn this into a grade. Grade boundaries change every year, and real papers also give marks for your working.',
    haveReady: 'A scientific calculator that can work out binomial and Normal probabilities, a pen and paper.',
}))

export const MOCK_EXAMS = [...functionalMaths, ...functionalReading, ...maths, ...gcseReading, ...literature, ...science, ...COMPUTING, ...geography, ...history, ...aLevelMaths, ...aws]
