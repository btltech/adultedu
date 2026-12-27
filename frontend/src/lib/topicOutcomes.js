// What a learner can do after each English topic, taken from what its lessons teach and practise.
// Shown on the topic page. These are our own words, not an exam board's list.

const OUTCOMES = {
    // Functional Skills English
    'eb862e0a-29fa-444f-8f1c-de8ca7491a07': ['Find the main points and details in a text', 'Tell fact from opinion, and say what a text is for', 'Compare two texts and notice bias'],
    '01cd009b-38f5-49d3-b0e4-f9f28f389eca': ['Choose words and a layout that suit your reader', 'Build clear sentences and paragraphs', 'Plan, write and check a full-length piece'],
    'da518c16-5f00-4faf-a771-012657c39af1': ['Use spelling rules, and learn the words you often get wrong', 'Choose correctly between words that people confuse', 'Make verbs agree, and keep to the right tense'],
    '8731603a-5c2f-541f-a12e-ff237b3e065d': ['Follow an argument, and work out what a writer suggests', 'Compare how two writers put their views across', 'Judge evidence, spot bias, and answer Level 2 reading questions'],
    '378cb75f-10f6-430d-ab91-0f97b407daa9': ['Listen for details, and ask clear questions', 'Give an opinion with evidence, and move a discussion forward', 'Give a short talk and answer questions about it'],
    '2ccd455c-ca7e-4f6e-a0ed-c06c9491adfa': ['Choose between formal and informal writing', 'Write formal letters, emails and short reports', 'Complete an application form and write a covering letter'],
    'afb2d05f-f099-440a-a7f4-2ddc2575e4b2': ['Find information in tables, timetables and charts', 'Compare figures and describe a trend in words', 'Notice when a chart could mislead you'],
    '6a4d5a44-97cf-4156-81e3-9a7e4bee789e': ['Plan study time that fits your life', 'Take notes that help you remember', 'Know what to expect in the Functional Skills English assessments'],
    // Business English
    '2a91dd0c-5482-4cb6-b310-b2dc70dfe9ef': ['Write an email with a clear subject, purpose and ending', 'Choose a tone that suits the reader', 'Write requests, reminders, apologies and bad news politely'],
    'f56d2aeb-6ec1-4b58-9797-fa770c1dc756': ['Prepare for a meeting, and speak up in it', 'Agree, disagree and check that you have understood', 'Take notes and record who will do what'],
    '3d89b39a-7fa4-4681-966f-34bdc3398898': ['Plan a talk and make slides that help your listeners', 'Open, link and close a talk clearly', 'Describe figures and answer questions with confidence'],
    'cc7e24ff-f0df-4a79-bb69-2f3ad6d2a91d': ['Work well with people from different backgrounds', 'Use plain English, and explain idioms and jargon', 'Clear up a misunderstanding politely'],
    '44f9e84a-43fd-42ad-9b47-05c00e0dd0e0': ['Prepare what you want and what you could accept', 'Make, question and answer offers', 'Persuade honestly, and say an agreement back clearly'],
    '86c488d7-4ddc-583f-b99b-6c87ec8c5e46': ['Talk about work in the present, past and future', 'Make polite requests and clear offers', 'Use common work phrases, prepositions and articles correctly'],
    'a3a6319d-ff39-57c8-a609-450b6b704c93': ['Make and answer a call, and ask people to repeat things', 'Take a message, leave a voicemail and arrange an appointment', 'Introduce yourself and make small talk'],
    'c75c8f0b-bacb-5732-bdbe-31cabc88a8f8': ['Read notices, messages and reports at work', 'Write a short report, a proposal and a formal letter', 'Prepare a CV, an application and interview answers'],
    // GCSE English Literature
    'gcse-lit-1': ['Read Shakespeare’s verse and explain what it means', 'Write about characters, themes and stagecraft in your set play', 'Link an extract to the rest of the play'],
    'gcse-lit-2': ['Read 19th-century prose and work out unfamiliar words', 'Explain how a writer presents characters and ideas in your set novel', 'Link an extract to the rest of the book'],
    'gcse-lit-3': ['Explain how a modern writer uses characters, structure and staging', 'Link a text to the time it was written or set in', 'Plan an essay without an extract'],
    'gcse-lit-4': ['Study an anthology poem closely', 'Explain how language and form create meaning', 'Compare two poems in one answer'],
    'gcse-lit-5': ['Make sense of a poem that you have never seen', 'Write about imagery, form, structure and sound', 'Compare two unseen poems'],
    'ed44234f-cb4d-54ac-8705-1b75a3b698b8': ['Know what examiners reward', 'Build an argument in clear paragraphs', 'Use short quotations and context to support a point'],
    // GCSE English Language
    'gcse-eng-1': ['Read an unseen story extract with confidence', 'Support what you infer with evidence', 'Say how far you agree with a statement about an extract'],
    'gcse-eng-2': ['Work out a writer’s viewpoint', 'Read non-fiction from the 19th century', 'Bring together and compare information from two texts'],
    'gcse-eng-3': ['Explain what a word suggests, as well as what it means', 'Write about imagery, sentences and sound', 'Write a strong analysis paragraph'],
    'gcse-eng-4': ['Explain how a writer opens, shifts and ends a text', 'Write about time, viewpoint and pace', 'Answer a question about structure'],
    'gcse-eng-5': ['Plan a short story that you can finish in the time', 'Write vivid description and useful dialogue', 'Show a feeling without naming it'],
    'gcse-eng-6': ['Match your form and tone to your reader', 'Write letters, articles, speeches, leaflets, essays and reviews', 'Build an argument and answer the other side'],
    'gcse-eng-7': ['End sentences in the right place', 'Spell words that people often misspell', 'Use apostrophes, speech marks and Standard English'],
    '7a9c0705-56c1-4932-95f9-38ddfa5819fb': ['Find and choose the information that a question needs', 'Work out unfamiliar and older words', 'Summarise a text, and describe its tone'],
    '46f1792c-d36a-4167-a3c4-087c7e5b38e5': ['Write simple, compound and complex sentences', 'Build strong paragraphs with precise words', 'Edit and proofread your own work'],
    'dea69215-3042-4aff-8863-1d5dc8ffeab0': ['Recognise similes, metaphors, personification and symbols', 'Explain irony, exaggeration, contrast and sound', 'Write about what a device does, not only its name'],
    '1701d84c-f1b3-463e-88a2-ffbd524cdccf': ['Decide what a piece of writing has to do', 'Write to inform, explain, advise, argue and persuade', 'Control your voice and tone'],
    '495830e5-b5c7-42de-8999-4b9037857f49': ['See how a non-fiction text is organised', 'Put your own ideas in a useful order', 'Link paragraphs, and write openings and endings that work'],
    'bd52d4d9-5da9-4e1f-a8f7-6b3069fcd87f': ['Use commas, colons, semicolons, dashes and brackets', 'Make verbs and pronouns clear and correct', 'Vary your sentences for effect'],
    '9416638b-87de-4896-9efa-35e4f8ad1e82': ['Find an argument and the evidence for it', 'Spot bias and weak reasoning', 'Reach a balanced judgement about a source'],
    '837280ce-714c-44e7-9e52-682251b0dacc': ['Know how the GCSE English Language exams are built', 'Share out your time across the questions', 'Prepare for the spoken language task'],
}

export const topicOutcomes = (topicId) => OUTCOMES[topicId] || []
