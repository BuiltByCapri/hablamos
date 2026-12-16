// The tutor's course: short spoken lessons in the order someone arriving in
// São Paulo needs them. The tutor teaches each one out loud from what is
// written here, so a phrase is exactly what she will be asked to say. Words
// said of a person are in the form a woman uses about herself.
//
// Lesson numbers are stored with her progress, so they are ids and never
// change. A new lesson takes the next unused number. The order of COURSE is
// the order she is taught in, and the number she sees is the lesson's place in
// it, so a lesson can go anywhere without renumbering the others.

/** A phrase, its English, and for the sounds lesson how it is said. */
export type CoursePhrase = [pt: string, en: string, sound?: string];
export type CourseLesson = {
  n: number;
  title: string;
  /** What she can do after it, in English, said to her at the start. */
  goal: string;
  phrases: CoursePhrase[];
  /** The one piece of grammar or usage taught along the way. */
  note: string;
  /** How to teach the phrases, when it differs from the usual way. */
  teach?: string;
  /** How to practice them, when a role-play doesn't fit. */
  practice?: string;
};

export const COURSE: CourseLesson[] = [
  {
    n: 17,
    title: "The sounds",
    goal: "Hear and say the sounds that make Portuguese sound Brazilian, so the spelling stops tricking you.",
    phrases: [
      ["Leite", "Milk", "A final te sounds like chee: LAY-chee."],
      ["Cidade", "City", "A final de sounds like jee: see-DAH-jee."],
      ["Pão", "Bread", "ão goes through the nose: start to say ow and let it out through your nose, lips open."],
      ["Mãe", "Mother", "ãe is like the English word my, said through the nose."],
      ["Bom dia", "Good morning", "The m never closes the lips, it only makes the o nasal, and di sounds like jee: bõ JEE-ah."],
      ["Rio de Janeiro", "Rio de Janeiro", "An r at the start sounds like an English h, de sounds like jee, and j like the s in measure: HEE-oo jee zhah-NAY-roo."],
      ["Brasil", "Brazil", "A final l sounds like oo, and an s between vowels like z: brah-ZEE-oo."],
      ["Obrigada", "Thank you", "An r after a consonant, as in br, is a quick tap of the tongue, like the tt in butter said fast."],
    ],
    note: "Brazilian Portuguese is not said the way it is spelled: te and de at the end of a word, where the e sounds like ee, become chee and jee, and so do ti and di; a final o sounds like oo; and a vowel before m or n, or under a tilde, goes through the nose.",
    teach:
      "Teach the words one per turn. For each, say the word in Portuguese, then explain the one sound it shows in a short English sentence, using its sound note, then ask them to repeat it. If their repeat is off, name the sound to fix and let them try once more, then move on either way.",
    practice:
      "Practice: say four of the words again in Portuguese in a new order, one per turn, and have them repeat each. Point out a sound only if it was off.",
  },
  {
    n: 1,
    title: "Hello and your name",
    goal: "Greet someone, say your name and say goodbye.",
    phrases: [
      ["Oi, tudo bem?", "Hi, how are you?"],
      ["Tudo bem, e você?", "Good, and you?"],
      ["Meu nome é...", "My name is..."],
      ["Como você se chama?", "What's your name?"],
      ["Prazer.", "Nice to meet you."],
      ["Tchau, até logo!", "Bye, see you later!"],
    ],
    note: "Tudo bem is both the question and the answer: asked with a rising voice it means how are you, said flat it means I'm good.",
  },
  {
    n: 2,
    title: "Where you're from",
    goal: "Say where you're from, where you live and why you're in Brazil.",
    phrases: [
      ["De onde você é?", "Where are you from?"],
      ["Eu sou dos Estados Unidos.", "I'm from the United States."],
      ["Eu sou americana.", "I'm American."],
      ["Eu moro em Miami.", "I live in Miami."],
      ["Eu estou de férias.", "I'm on vacation."],
      ["Eu vou ficar um mês.", "I'm staying a month."],
    ],
    note: "Sou is for what you are, like where you're from. Estou is for how or where you are right now, like on vacation.",
  },
  {
    n: 3,
    title: "When you don't understand",
    goal: "Be polite, and keep a conversation going when you don't follow.",
    phrases: [
      ["Por favor.", "Please."],
      ["Obrigada!", "Thank you!"],
      ["Desculpa.", "Sorry."],
      ["Não entendi.", "I didn't understand."],
      ["Pode repetir?", "Can you say that again?"],
      ["Mais devagar, por favor.", "Slower, please."],
      ["Eu falo só um pouco de português.", "I only speak a little Portuguese."],
    ],
    note: "A woman says obrigada and a man says obrigado, because it means obliged and agrees with the speaker. Pode with a verb asks can you.",
  },
  {
    n: 4,
    title: "Numbers and prices",
    goal: "Ask what something costs and understand the answer.",
    phrases: [
      ["Quanto custa?", "How much does it cost?"],
      ["Quanto é?", "How much is it?"],
      ["Dez reais.", "Ten reais."],
      ["Vinte reais.", "Twenty reais."],
      ["Cinquenta reais.", "Fifty reais."],
      ["É muito caro.", "It's very expensive."],
      ["Tem mais barato?", "Is there something cheaper?"],
    ],
    note: "One real, two reais: the money is real in the singular and reais in the plural. Um and dois change to uma and duas before a feminine word.",
  },
  {
    n: 5,
    title: "At the padaria",
    goal: "Order coffee and a snack at a bakery, and pay.",
    phrases: [
      ["Eu queria um café, por favor.", "I'd like a coffee, please."],
      ["Um pão de queijo.", "A cheese bread."],
      ["Pra viagem.", "To go."],
      ["Pra comer aqui.", "To eat here."],
      ["Só isso.", "That's all."],
      ["Aceita cartão?", "Do you take cards?"],
      ["Pode ser no Pix?", "Can I pay by Pix?"],
    ],
    note: "Eu queria, I would like, is the polite way to order. Pra is how everyone says para out loud.",
  },
  {
    n: 6,
    title: "At a restaurant",
    goal: "Get a table, order a meal and ask for the check.",
    phrases: [
      ["Mesa pra uma pessoa, por favor.", "A table for one, please."],
      ["O cardápio, por favor.", "The menu, please."],
      ["O que você recomenda?", "What do you recommend?"],
      ["Eu vou querer o prato do dia.", "I'll have the dish of the day."],
      ["Uma água sem gás.", "A still water."],
      ["Estava uma delícia!", "It was delicious!"],
      ["A conta, por favor.", "The check, please."],
    ],
    note: "Eu vou querer, I'm going to want, is how Brazilians order a dish. Vou with a verb talks about what you're about to do.",
  },
  {
    n: 7,
    title: "Getting a ride",
    goal: "Get into an Uber or 99 and get where you're going.",
    phrases: [
      ["Oi, você é o Carlos?", "Hi, are you Carlos?"],
      ["Pode abrir o porta-malas?", "Can you open the trunk?"],
      ["Eu vou pra Avenida Paulista.", "I'm going to Avenida Paulista."],
      ["Pode me deixar aqui.", "You can drop me here."],
      ["Aqui tá ótimo.", "Here is great."],
      ["Obrigada, boa noite!", "Thanks, good night!"],
    ],
    note: "Check the plate, a placa, and the driver's name before you get in. Eu vou pra is the everyday way to say I'm going to.",
  },
  {
    n: 8,
    title: "On the metro",
    goal: "Find the metro, the right line and your stop.",
    phrases: [
      ["Onde fica a estação de metrô?", "Where's the metro station?"],
      ["Qual linha vai pra Sé?", "Which line goes to Sé?"],
      ["Essa é a linha amarela?", "Is this the yellow line?"],
      ["Tenho que fazer baldeação?", "Do I have to change lines?"],
      ["Qual é a próxima estação?", "What's the next station?"],
      ["Eu desço aqui.", "I get off here."],
    ],
    note: "Onde fica asks where something is that doesn't move, like a station or a shop. Baldeação is the word for changing lines.",
  },
  {
    n: 9,
    title: "Directions",
    goal: "Ask the way and follow the answer.",
    phrases: [
      ["Com licença, como eu chego no metrô?", "Excuse me, how do I get to the metro?"],
      ["É longe?", "Is it far?"],
      ["É perto daqui.", "It's close to here."],
      ["Vira à direita.", "Turn right."],
      ["Vira à esquerda.", "Turn left."],
      ["Segue reto.", "Go straight."],
      ["Fica na esquina.", "It's on the corner."],
    ],
    note: "Directions are given as commands: vira, turn, and segue, keep going. You'll hear them more than you'll say them.",
  },
  {
    n: 10,
    title: "Your apartment",
    goal: "Sort out the apartment: the wifi, the keys, the shower.",
    phrases: [
      ["Qual é a senha do wi-fi?", "What's the wifi password?"],
      ["A chave não funciona.", "The key doesn't work."],
      ["O chuveiro não esquenta.", "The shower won't get hot."],
      ["Onde eu deixo o lixo?", "Where do I leave the trash?"],
      ["Cadê o porteiro?", "Where's the doorman?"],
      ["Tem toalha?", "Are there towels?"],
    ],
    note: "Put não before the verb to say no: funciona, it works, não funciona, it doesn't.",
  },
  {
    n: 11,
    title: "Shopping",
    goal: "Browse, try things on and buy.",
    phrases: [
      ["Só tô dando uma olhada, obrigada.", "Just looking, thanks."],
      ["Tem em outro tamanho?", "Do you have it in another size?"],
      ["Posso experimentar?", "Can I try it on?"],
      ["Onde é o provador?", "Where's the fitting room?"],
      ["Vou levar.", "I'll take it."],
      ["Pode parcelar?", "Can I pay in installments?"],
    ],
    note: "Posso, can I, asks permission. Pode, can you, asks someone else. Shops will offer to split a price into installments, parcelar.",
  },
  {
    n: 12,
    title: "Time and plans",
    goal: "Ask the time, opening hours and make a plan for later.",
    phrases: [
      ["Que horas são?", "What time is it?"],
      ["São três horas.", "It's three o'clock."],
      ["A que horas abre?", "What time does it open?"],
      ["Hoje à noite.", "Tonight."],
      ["Amanhã de manhã.", "Tomorrow morning."],
      ["Vamos amanhã?", "Shall we go tomorrow?"],
    ],
    note: "Times take são because hours are plural: são duas, são três. Only one o'clock is singular: é uma hora.",
  },
  {
    n: 13,
    title: "Meeting people",
    goal: "Chat with someone new and swap numbers.",
    phrases: [
      ["Você é daqui?", "Are you from here?"],
      ["Você trabalha com o quê?", "What do you do for work?"],
      ["Eu trabalho com tecnologia.", "I work in tech."],
      ["A gente podia tomar um café.", "We could get a coffee."],
      ["Me passa seu WhatsApp?", "Can I get your WhatsApp?"],
      ["Foi um prazer!", "It was a pleasure!"],
    ],
    note: "A gente means we in everyday speech, and takes the same verb form as você: a gente vai, we're going.",
  },
  {
    n: 14,
    title: "Going out",
    goal: "Go out for drinks and keep up with the night.",
    phrases: [
      ["Vamos sair hoje?", "Shall we go out tonight?"],
      ["Uma caipirinha, por favor.", "A caipirinha, please."],
      ["Saúde!", "Cheers!"],
      ["Que legal!", "How cool!"],
      ["Onde é a balada?", "Where's the club?"],
      ["Estou cansada, vou embora.", "I'm tired, I'm heading home."],
    ],
    note: "Legal means cool, not legal. Ir embora means to leave or head off, so vou embora is how you say you're going.",
  },
  {
    n: 15,
    title: "When you need something",
    goal: "Say you're hungry, tired or unwell, and find a pharmacy.",
    phrases: [
      ["Estou com fome.", "I'm hungry."],
      ["Estou com sede.", "I'm thirsty."],
      ["Estou passando mal.", "I'm not feeling well."],
      ["Onde fica a farmácia?", "Where's the pharmacy?"],
      ["Preciso de um remédio pra dor de cabeça.", "I need something for a headache."],
      ["Onde é o banheiro?", "Where's the bathroom?"],
    ],
    note: "Hunger, thirst and cold are things you are with: estou com fome, I'm with hunger. Preciso, I need, takes de before a thing: preciso de um remédio. Before a verb it doesn't: preciso ir.",
  },
  {
    n: 16,
    title: "What you did",
    goal: "Tell someone what you did yesterday and how it was.",
    phrases: [
      ["Eu cheguei ontem.", "I arrived yesterday."],
      ["Eu fui pra praia.", "I went to the beach."],
      ["Eu comi muito bem.", "I ate really well."],
      ["Eu gostei muito.", "I liked it a lot."],
      ["Foi incrível!", "It was amazing!"],
      ["E você, o que fez?", "And you, what did you do?"],
    ],
    note: "For I in the past, -ar verbs end in -ei, like cheguei and gostei, and -er verbs in -i, like comi. Fui is both I went and I was.",
  },
];

export function courseLesson(n: number): CourseLesson | null {
  return Number.isInteger(n) ? (COURSE.find((l) => l.n === n) ?? null) : null;
}

/** The lesson's number as she sees it: its place in the course, from 1. */
export function placeOf(n: number): number {
  return COURSE.findIndex((l) => l.n === n) + 1;
}

/** The lesson after this one in course order, or null after the last. */
export function nextInCourse(n: number): number | null {
  const i = COURSE.findIndex((l) => l.n === n);
  return i >= 0 ? (COURSE[i + 1]?.n ?? null) : null;
}

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** How a phrase of this lesson is said, when the lesson has a note for it. */
export function soundOf(phrases: CoursePhrase[], pt: string): string | null {
  const key = plain(pt);
  return phrases.find(([p, , sound]) => sound && plain(p) === key)?.[2] ?? null;
}
