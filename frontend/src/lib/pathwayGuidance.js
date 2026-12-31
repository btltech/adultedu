const CATEGORY_GUIDANCE = {
    workplace: {
        audience: 'Adults who need practical, confidence-building support for everyday digital tasks, work preparation, or communication.',
        outcomes: [
            'Build practical confidence with everyday tasks and guided practice.',
            'Strengthen work-readiness through structured, manageable steps.',
            'Create a clearer bridge into local adult learning, libraries, or employability support.',
        ],
        nextSteps: [
            {
                title: 'Move into work-readiness support',
                description: 'Use this as a base for communication, office, or employability routes.',
                slug: 'business-english',
            },
            {
                title: 'Keep building digital routines',
                description: 'A second digital course can turn confidence into regular capability.',
                slug: 'microsoft-office-essentials',
            },
        ],
    },
    qual_prep: {
        audience: 'Adults preparing for formal tests, citizenship, or structured qualification progress.',
        outcomes: [
            'Build confidence with a structured revision path instead of disconnected materials.',
            'Use practice and explanations to identify where another pass is needed.',
            'Create a clearer next step into formal study or support.',
        ],
        nextSteps: [
            {
                title: 'Progress into the next qualification stage',
                description: 'Use this route as preparation for a more advanced qualification course.',
            },
            {
                title: 'Add a support pathway',
                description: 'A supporting English, maths, or digital route can make the next stage easier to sustain.',
            },
        ],
    },
    tech: {
        audience: 'Adults exploring technical learning who need a structured first route into coding or digital careers.',
        outcomes: [
            'Build foundations without having to guess the correct order of topics.',
            'Use guided practice to turn reading into usable understanding.',
            'Get ready for more advanced tech courses.',
        ],
        nextSteps: [
            {
                title: 'Move into a deeper technical pathway',
                description: 'A stronger foundation makes the next coding or cloud route more realistic.',
            },
            {
                title: 'Pair this with employability support',
                description: 'Technical learning often lands better when combined with confidence and work-readiness support.',
                slug: 'business-english',
            },
        ],
    },
    he: {
        audience: 'Adults preparing for more formal study and academic progression.',
        outcomes: [
            'Build confidence by working through topics in a clear order.',
            'Use topic-level progress to keep revision focused and practical.',
            'Create a bridge into deeper study rather than stopping at surface exposure.',
        ],
        nextSteps: [
            {
                title: 'Move into a higher-level pathway',
                description: 'This route should make the next stage of academic study feel less abrupt.',
            },
            {
                title: 'Add a support pathway if needed',
                description: 'Supplementary English, maths, or digital support can strengthen progression.',
            },
        ],
    },
}

// Older GCSE expansion records used `qualifications`; keep their guidance
// correct until every environment has completed the taxonomy migration.
CATEGORY_GUIDANCE.qualifications = CATEGORY_GUIDANCE.qual_prep

const PATHWAY_OVERRIDES = {
    'essential-digital-skills': {
        audience: 'Adults with low or uneven digital confidence who need a practical starting point for life, services, and work.',
        outcomes: [
            'Use online services with more confidence and less guesswork.',
            'Handle everyday digital tasks like forms, communication, and basic office tools.',
            'Create a firmer base for employability or partner-led digital inclusion support.',
        ],
        nextSteps: [
            {
                title: 'Move into Microsoft Office Essentials',
                description: 'Build on the basics with more task-specific workplace digital skills.',
                slug: 'microsoft-office-essentials',
            },
            {
                title: 'Add Business English',
                description: 'Pair digital confidence with communication skills for work-readiness.',
                slug: 'business-english',
            },
        ],
    },
    'life-in-the-uk-test': {
        audience: 'Adults preparing for citizenship, settlement, or a clearer understanding of life in the UK.',
        outcomes: [
            'Revise the core themes that appear in the Life in the UK test.',
            'Use explanations to understand the answer, not just memorize it.',
            'Build a clearer next step into citizenship preparation or broader life-support routes.',
        ],
        nextSteps: [
            {
                title: 'Take the free public mock test',
                description: 'Use the public mixed test to check readiness under test-style conditions.',
                slug: 'life-in-the-uk-test',
                isTrackPage: false,
                href: '/life-in-the-uk-test',
            },
            {
                title: 'Add Essential Digital Skills',
                description: 'Digital confidence often helps with forms, services, and day-to-day tasks after citizenship prep.',
                slug: 'essential-digital-skills',
            },
        ],
    },
    'python-foundations': {
        audience: 'Adults who want a structured first coding route without being dropped into advanced material too early.',
        outcomes: [
            'Understand core Python ideas through a route that feels staged and practical.',
            'Use practice to turn technical reading into working recall.',
            'Create a realistic base for deeper technical learning.',
        ],
        nextSteps: [
            {
                title: 'Move into Python Mastery',
                description: 'Carry the basics forward into a more advanced Python course.',
                slug: 'python-mastery',
            },
            {
                title: 'Add AI for Everyone',
                description: 'Pair coding basics with broader digital and AI understanding.',
                slug: 'ai-for-everyone',
            },
        ],
    },
    'cyber-security-for-everyone': {
        audience: 'Anyone who uses a phone, a computer or the internet. No experience needed.',
        outcomes: [
            'Protect your accounts, devices, money and privacy.',
            'Spot scams by practising on realistic messages.',
            'Know what to do, and who to call, when something goes wrong.',
        ],
        nextSteps: [
            {
                title: 'Move on to Cyber Security Foundations',
                description: 'The second course explains how security work is done. Take it if you are thinking about a career in this field.',
                slug: 'cyber-security-foundations',
            },
            {
                title: 'Add Essential Digital Skills',
                description: 'More practice with everyday online tasks.',
                slug: 'essential-digital-skills',
            },
        ],
    },
    'cyber-security-foundations': {
        audience: 'Learners who are safe and confident online and want to understand security work. If you are not sure, start with Cyber Security for Everyone.',
        outcomes: [
            'Understand networks, Linux, Windows, the web and the cloud from a security point of view.',
            'Practise with a safe command line that runs on the page.',
            'Prepare for the topics that entry-level security exams ask about.',
        ],
        nextSteps: [
            {
                title: 'Move on to Cyber Security Analyst in Practice',
                description: 'The third course uses this knowledge on logs, alerts and practice incidents.',
                slug: 'cyber-security-analyst',
            },
            {
                title: 'Add Python Foundations',
                description: 'Small scripts save a lot of time in security work.',
                slug: 'python-foundations',
            },
        ],
    },
    'cyber-security-analyst': {
        audience: 'Learners who have finished Cyber Security Foundations, or who already know networks and operating systems.',
        outcomes: [
            'Investigate logs, network traffic and suspicious emails step by step.',
            'Respond to a practice incident and write a clear report.',
            'Prepare for a first job application or an entry-level exam, with an honest view of the job market.',
        ],
        nextSteps: [
            {
                title: 'Add Python Foundations',
                description: 'Go further with the scripts from this course.',
                slug: 'python-foundations',
            },
            {
                title: 'Add AWS Cloud Practitioner',
                description: 'Many organisations now keep their systems in the cloud.',
                slug: 'aws-cloud-practitioner',
            },
        ],
    },
    'gcse-maths': {
        audience: 'Adults who want a clearer GCSE maths route with structure, practice, and confidence-building support.',
        outcomes: [
            'Revise maths topics in a clear order.',
            'Use question feedback to see where another pass is still needed.',
            'Create a base for GCSE readiness or broader qualification progression.',
        ],
        nextSteps: [
            {
                title: 'Progress toward A-Level Maths',
                description: 'A stronger GCSE base makes the higher route more realistic.',
                slug: 'a-level-maths',
            },
            {
                title: 'Add Functional Skills Maths support',
                description: 'A practical support route can help stabilize confidence where needed.',
                slug: 'functional-skills-maths',
            },
        ],
    },
    'ai-for-everyone': {
        audience: 'Complete beginners. You need no computing knowledge and no AI account.',
        outcomes: ['Say in plain words what AI is and how it works.', 'Ask an AI tool clearly and check what it tells you.', 'Keep your private details, money and reputation safe.'],
        nextSteps: [
            { title: 'Use AI in a job: AI at Work', description: 'Clear requests, careful checking, spreadsheets, automation and workplace rules. No coding.', slug: 'ai-at-work' },
            { title: 'See how AI works: Introduction to AI', description: 'How machines learn from examples, and where that goes wrong.', slug: 'intro-to-ai' },
        ],
    },
    'ai-at-work': {
        audience: 'Anyone who uses, or may soon use, an AI tool at work or in a small business. You need no coding. If AI is new to you, start with AI for Everyone.',
        outcomes: ['Give clear instructions and adjust how a tool answers.', 'Use AI and simple automation for routine jobs, with a person in charge.', 'Check facts, sums and patterns, and know the risks.'],
        nextSteps: [
            { title: 'See how AI works: Introduction to AI', description: 'Understand the systems behind the tools you use.', slug: 'intro-to-ai' },
            { title: 'Start coding: Python Foundations', description: 'The first step if you want to build with AI yourself.', slug: 'python-foundations' },
        ],
    },
    'intro-to-ai': {
        audience: 'Learners who know the basics and want to understand how AI systems work. If AI is new to you, start with AI for Everyone.',
        outcomes: ['Explain how machines learn from examples, words and pictures.', 'Question the data, the results and the fairness of an AI system.', 'Decide whether you want to go on to coding.'],
        nextSteps: [
            { title: 'Start coding: Python Foundations', description: 'You need basic Python before the next AI course.', slug: 'python-foundations' },
            { title: 'Use AI in a job: AI at Work', description: 'Practical skills for everyday work. No coding.', slug: 'ai-at-work' },
        ],
    },
    'machine-learning-python': {
        audience: 'Learners who already write basic Python. If you do not, take Python Foundations first.',
        outcomes: ['Prepare data and train models step by step.', 'Judge a model honestly, including who it lets down.', 'Explain your results to someone who has to act on them.'],
        nextSteps: [
            { title: 'Build applications: Building with AI', description: 'The last AI course. It needs confident Python.', slug: 'building-with-ai' },
            { title: 'Strengthen your code: Python Mastery', description: 'Take this first if longer programs still feel hard.', slug: 'python-mastery' },
        ],
    },
    'building-with-ai': {
        audience: 'Learners who write Python confidently and want to build applications on language models.',
        outcomes: ['Build an application that answers from your own documents.', 'Test it, limit what it can do, and keep a person in charge.', 'Launch it with a plan for cost, privacy and things going wrong.'],
        nextSteps: [
            { title: 'Learn where applications run: AWS Cloud Practitioner', description: 'The basics of cloud services, security and cost.', slug: 'aws-cloud-practitioner' },
            { title: 'Protect what you build: Cyber Security Foundations', description: 'How attacks work and how systems are defended.', slug: 'cyber-security-foundations' },
        ],
    },
}

/** The AI courses in order, from complete beginner to building applications. */
export const AI_ROUTE = [
    { slug: 'ai-for-everyone', title: 'AI for Everyone', note: 'Start here. No experience needed.' },
    { slug: 'ai-at-work', title: 'AI at Work', note: 'Use AI well in a job. No coding.' },
    { slug: 'intro-to-ai', title: 'Introduction to AI', note: 'How AI systems work. No coding.' },
    { slug: 'python-foundations', title: 'Python Foundations', note: 'Learn to code before the last two steps.' },
    { slug: 'machine-learning-python', title: 'Machine Learning with Python', note: 'Train and judge models. Needs basic Python.' },
    { slug: 'building-with-ai', title: 'Building with AI', note: 'Build applications. Needs confident Python.' },
]

export const isAiCourse = (slug) => slug !== 'python-foundations' && AI_ROUTE.some((step) => step.slug === slug)

export function getPathwayGuidance(track) {
    const categoryGuidance = CATEGORY_GUIDANCE[track.category] || CATEGORY_GUIDANCE.workplace
    const override = PATHWAY_OVERRIDES[track.slug] || {}

    return {
        audience: override.audience || categoryGuidance.audience,
        outcomes: override.outcomes || categoryGuidance.outcomes,
        nextSteps: override.nextSteps || categoryGuidance.nextSteps,
    }
}
