/* 3.20 What the institution's set-up offers: the kinds of place, the stages of life it teaches, how each framework is graded,
   suggested subjects for each stage, starter topics, and the words a place uses. The stage and framework lists themselves come from edu.js. */

/* id, name, how the AI is told about it, ages, the stages it starts with, and its usual words [learner, learners, group, lesson, teacher] */
export const KINDS = [
  ["nursery", "Nursery or pre-school", "a nursery or pre-school", "Birth to 5", ["early"], ["child", "children", "room", "session", "practitioner"], "#D4461E"],
  ["primary", "Primary school", "a primary school", "4 to 11", ["early", "primary"], ["pupil", "pupils", "class", "lesson", "teacher"], "#C25E00"],
  ["secondary", "Secondary school", "a secondary school", "11 to 16", ["secondary"], ["student", "students", "class", "lesson", "teacher"], "#B8860B"],
  ["secondary6", "Secondary school with a sixth form", "a secondary school with a sixth form", "11 to 18", ["secondary", "sixth"], ["student", "students", "class", "lesson", "teacher"], "#0B8A4C"],
  ["allthrough", "All-through school", "an all-through school", "4 to 18", ["early", "primary", "secondary", "sixth"], ["pupil", "pupils", "class", "lesson", "teacher"], "#2FA39A"],
  ["sixth", "Sixth form college", "a sixth form college", "16 to 19", ["sixth"], ["student", "students", "class", "lesson", "teacher"], "#0F7C86"],
  ["fe", "Further education college", "a further education college", "16 and over", ["fe", "appr", "adult"], ["learner", "learners", "group", "lesson", "lecturer"], "#2F6FDB"],
  ["appr", "Training or apprenticeship provider", "a training and apprenticeship provider", "16 and over, in work", ["appr"], ["apprentice", "apprentices", "cohort", "session", "trainer"], "#7E3FBF"],
  ["adult", "Adult and community learning", "an adult and community learning provider", "19 and over", ["adult"], ["learner", "learners", "group", "session", "tutor"], "#B83280"],
  ["he", "University or higher education", "a higher education provider", "18 and over", ["he"], ["student", "students", "group", "session", "lecturer"], "#4A5060"],
  ["send", "Special school or specialist setting", "a specialist setting for learners with additional needs", "Any age", ["send"], ["pupil", "pupils", "class", "lesson", "teacher"], "#0B8A4C"],
  ["ap", "Alternative provision", "an alternative provision setting", "5 to 16", ["secondary", "send"], ["student", "students", "group", "session", "teacher"], "#C8102E"],
  ["prof", "Professional or workplace training", "a professional training provider", "Working adults", ["prof"], ["delegate", "delegates", "cohort", "session", "trainer"], "#1F2330"],
  ["tutor", "Tutoring or home education", "a tutoring service", "Any age", ["primary", "secondary"], ["student", "students", "group", "session", "tutor"], "#676E7E"],
  ["other", "Something else", "", "You choose", [], ["learner", "learners", "group", "lesson", "teacher"], "#676E7E"]];

/* the stages of someone's life, in order. Each one lights up when any of its stages is taught */
export const LIFE = [
  ["Early years", "Birth to 5", ["early"], "#D4461E"],
  ["Primary", "5 to 11", ["primary"], "#C25E00"],
  ["Secondary", "11 to 16", ["secondary"], "#0B8A4C"],
  ["Post-16", "16 to 19", ["sixth", "fe", "appr"], "#2F6FDB"],
  ["Adults", "19 and over", ["adult", "he", "prof", "fe", "appr"], "#7E3FBF"]];
/* which stage a tap on the life line switches on first, by the kind of place */
export const LIFE_FIRST = {3: {fe: "fe", appr: "appr", "": "sixth"}, 4: {fe: "fe", appr: "appr", he: "he", prof: "prof", "": "adult"}};
export const PHASE_AGE = {early: "Birth to 5", primary: "5 to 11", secondary: "11 to 16", sixth: "16 to 19", fe: "16 and over", appr: "16 and over, in work", adult: "19 and over", he: "18 and over", send: "Any age", prof: "Working adults"};
export const PHASE_COL = {early: "#D4461E", primary: "#C25E00", secondary: "#0B8A4C", sixth: "#0F7C86", fe: "#2F6FDB", appr: "#7E3FBF", adult: "#B83280", he: "#4A5060", send: "#2FA39A", prof: "#1F2330"};

/* the frameworks ticked to begin with for each stage (matched on the start of the name in edu.js) */
export const FW_FIRST = {early: ["EYFS", "Curriculum for Excellence"], primary: ["National curriculum", "Curriculum for Excellence"], secondary: ["National curriculum", "GCSE", "Curriculum for Excellence", "National 1"],
  sixth: ["AS and A level", "Higher", "Advanced Higher"], fe: ["BTEC", "T Level", "Functional Skills", "GCSE", "National Certificate", "HNC"], appr: ["Apprenticeship standard", "Functional Skills", "Foundation, Modern", "SVQ"],
  adult: ["Functional Skills", "Access to HE", "National Certificate"], he: ["Degree"], send: ["National curriculum", "Entry level", "Curriculum for Excellence"], prof: ["Professional qualification"]};
/* how each one is graded, in a line. GCSEs are 9 to 1 in England and mostly letters elsewhere */
export const gradeLine = (name, country) => { const n = String(name);
  if(/^GCSE/.test(n)) return country === "eng" ? "Graded 9 to 1" : "Graded A* to G";
  for(const [re, t] of GRADES) if(re.test(n)) return t; return ""; };
const GRADES = [[/^National curriculum/, "No grades: working towards, at, or above the expected standard"], [/^EYFS/, "No grades: emerging or expected against the early learning goals"],
  [/^Curriculum for Excellence/, "No grades: early, first, second, third and fourth levels"], [/^AS and A level/, "Graded A* to E"], [/^BTEC/, "Pass, Merit, Distinction"],
  [/^T Level Foundation/, "A preparation year, not graded as a whole"], [/^T Level/, "Pass, Merit, Distinction, Distinction*"], [/^Functional Skills/, "Pass or fail, from Entry 1 to Level 2"], [/^Entry level/, "Entry 1, Entry 2, Entry 3"],
  [/^Vocational/, "Usually Pass, Merit, Distinction"], [/^Apprenticeship standard/, "End-point assessment: pass, and often merit or distinction"], [/^Access to HE/, "Pass, Merit, Distinction for each unit"],
  [/^HNC/, "Pass, Merit, Distinction"], [/^Foundation degree/, "Pass, Merit, Distinction"], [/^Degree/, "First, 2:1, 2:2, Third"], [/^Postgraduate/, "Pass, Merit, Distinction"], [/^Professional/, "Set by the awarding body"],
  [/^National 1/, "National 5 is graded A to D. National 1 to 4 are pass or fail"], [/^Higher|^Advanced Higher/, "Graded A to D"], [/^National Certificate/, "Pass or fail for each unit"], [/^SVQ/, "Competent or not yet competent"],
  [/^Foundation, Modern/, "Assessed in the workplace"]];
/* true for the ones taught as topics and objectives, not as units and criteria */
export const isTopics = name => /no qualification|^GCSE|^AS and A level|^National 1|^Higher|^Advanced Higher|^Degree|^Postgraduate/.test(String(name));

/* suggested subjects for each stage. The ones before the bar are ticked to begin with */
const split = s => { const [a, b] = s.split("|"); const L = x => x.split(",").map(v => v.trim()).filter(Boolean); return {on: L(a), more: L(b || "")}; };
export const SUBJECTS = {
  early: split("Communication and language, Physical development, Personal social and emotional development, Literacy, Mathematics, Understanding the world, Expressive arts and design|"),
  primary: split("English, Maths, Science, Art and design, Computing, Design and technology, Geography, History, Music, PE, PSHE, RE|Languages, Forest school, Phonics"),
  secondary: split("English, Maths, Science, Art and design, Computing, Design and technology, Geography, History, Modern foreign languages, Music, PE, PSHE, RE|Business, Citizenship, Drama, Food and nutrition, Media studies, Psychology, Sociology"),
  sixth: split("|Art and design, Biology, Business, Chemistry, Computer science, Economics, English language, English literature, Further maths, Geography, History, Maths, Media studies, PE, Physics, Politics, Psychology, Sociology, Extended project"),
  fe: split("English, Maths|Art and design, Business, Construction, Creative media, Digital and IT, Early years and childcare, Engineering, Esports, ESOL, Foundation learning, Hair and beauty, Health and social care, Hospitality and catering, Motor vehicle, Performing arts, Public services, Science, Sport, Travel and tourism"),
  appr: split("Functional Skills English, Functional Skills maths|Business administration, Construction trades, Customer service, Digital, Early years, Engineering, Health and social care, Hospitality, Team leading and management"),
  adult: split("English, Maths, ESOL, Digital skills|Arts and crafts, Employability, Family learning, Health and wellbeing, Languages"),
  he: split("|"), send: split("Communication, English, Maths, Independence and life skills, PSHE|Preparing for adulthood, Sensory and physical development, Creative arts"),
  prof: split("|Customer service, Digital skills, Health and safety, Leadership and management, Safeguarding")};
/* starter topics, so a subject taught as topics can be used straight away */
export const STRANDS = {Maths: ["Number", "Algebra", "Ratio and proportion", "Geometry and measures", "Probability", "Statistics"], Mathematics: ["Number", "Numerical patterns"],
  English: ["Reading", "Writing", "Grammar, punctuation and vocabulary", "Spoken language"], Science: ["Biology", "Chemistry", "Physics", "Working scientifically"],
  Computing: ["Computer science", "Information technology", "Digital literacy"], Geography: ["Locational knowledge", "Place knowledge", "Human and physical geography", "Geographical skills and fieldwork"],
  History: ["Chronology", "Events, people and changes", "Historical enquiry"], "Art and design": ["Drawing", "Painting", "Sculpture", "Artists and designers"], Music: ["Performing", "Composing", "Listening and appraising"],
  PE: ["Games", "Gymnastics", "Dance", "Athletics", "Outdoor and adventurous activity"], "Design and technology": ["Design", "Make", "Evaluate", "Technical knowledge", "Cooking and nutrition"],
  PSHE: ["Health and wellbeing", "Relationships", "Living in the wider world"], RE: ["Beliefs and teachings", "Practices and ways of life", "Questions of meaning and values"],
  "Modern foreign languages": ["Listening", "Speaking", "Reading", "Writing", "Grammar"], Languages: ["Listening", "Speaking", "Reading", "Writing"],
  "Communication and language": ["Listening, attention and understanding", "Speaking"], "Physical development": ["Gross motor skills", "Fine motor skills"],
  "Personal social and emotional development": ["Self-regulation", "Managing self", "Building relationships"], Literacy: ["Comprehension", "Word reading", "Writing"],
  "Understanding the world": ["Past and present", "People, culture and communities", "The natural world"], "Expressive arts and design": ["Creating with materials", "Being imaginative and expressive"]};
export const strandsFor = s => STRANDS[s] || ["Topic 1"];

/* suggested departments or phases, by stage */
export const DEPTS = {early: ["Early years"], primary: ["Key Stage 1", "Key Stage 2"], secondary: ["English", "Maths", "Science", "Humanities", "Languages", "Arts", "Technology", "PE"],
  sixth: ["Sixth form"], fe: ["English and maths", "Business", "Construction", "Creative industries", "Digital", "Engineering", "Health and care", "Service industries", "Sport and public services", "Foundation learning"],
  appr: ["Apprenticeships"], adult: ["Adult learning"], he: ["Higher education"], send: ["Learning support"], prof: ["Training"]};

/* the words to choose from */
export const WORDS = {
  learner: [["pupil", "pupils"], ["student", "students"], ["learner", "learners"], ["child", "children"], ["apprentice", "apprentices"], ["trainee", "trainees"], ["delegate", "delegates"]],
  group: ["class", "group", "form", "set", "cohort", "room"], lesson: ["lesson", "session", "lecture", "workshop", "class"], teacher: ["teacher", "lecturer", "tutor", "trainer", "practitioner", "instructor"]};
