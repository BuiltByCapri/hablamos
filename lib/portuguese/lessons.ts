// Listening lessons built on Tá Falado, the podcast for Spanish speakers
// learning Brazilian Portuguese. The audio and the dialogs are theirs, under
// CC BY 3.0; the translations are lightly edited, and the notes and word lists
// are written for this app. The credit on the page has to stay.
import { kindOf, type MaterialSet, type SetLine } from "./sets";

export const CREDIT = {
  title: "Tá Falado: Brazilian Portuguese Pronunciation for Speakers of Spanish",
  by: "Orlando R. Kelm, with Valdo Oliveira and Michelle Schreiner Lima. COERLL, The University of Texas at Austin",
  url: "https://www.coerll.utexas.edu/brazilpod/tafalado/",
  license: "CC BY 3.0",
  licenseUrl: "https://creativecommons.org/licenses/by/3.0/",
  changes: "Audio compressed. Translations edited. Notes and word lists by Hablamos.",
};

export type Line = { who: "Valdo" | "Michelle"; pt: string; en: string };
export type ListeningLesson = {
  n: number;
  title: string;
  /** What to listen for, in one line. */
  sound: string;
  /** How to make that sound, coming from Spanish. */
  soundNote: string;
  /** Words from the dialog that show it. */
  soundWords: string[];
  /** What the dialog is getting at about Brazil. */
  brazil: string;
  lines: Line[];
  words: SetLine[];
};

const v = (pt: string, en: string): Line => ({ who: "Valdo", pt, en });
const m = (pt: string, en: string): Line => ({ who: "Michelle", pt, en });

export const LESSONS: ListeningLesson[] = [
  {
    n: 1,
    title: "Getting the check",
    sound: "The ee sound",
    soundNote: "A final e is said ee. So gostoso keeps its o, but fome ends in mee and bife in fee.",
    soundWords: ["bife", "disse", "fome", "aqui"],
    brazil: "In Brazil the check comes when you ask for it. Bringing it early looks like they want you gone, so you can sit as long as you like. Say: a conta, por favor.",
    lines: [
      v("Que bife gostoso. Acho que vou pedir mais.", "What a tasty steak. I think I'll ask for more."),
      m("Mas ele já trouxe a conta. E agora?", "But he already brought the check. Now what?"),
      v("Eh, você me disse que aqui era assim. Acho isso uma falta de educação.", "Yeah, you told me that's how it is here. I think it's rude."),
      m("É o sistema deles, né? Mas se você continua com fome, pede.", "It's their system, right? But if you're still hungry, ask."),
      v("Ah, vou pedir um monte então.", "Ah, then I'm going to ask for a whole bunch."),
      m("É isso aí.", "That's it. You go for it."),
    ],
    words: [
      ["o bife", "steak", "Que bife gostoso."],
      ["acho que", "I think that", "Acho que vou pedir mais."],
      ["pedir", "to order / to ask for", "Acho que vou pedir mais."],
      ["a conta", "check / bill", "Ele já trouxe a conta."],
      ["e agora?", "now what?"],
      ["uma falta de educação", "rude (bad manners)", "Acho isso uma falta de educação."],
      ["né?", "right?", "É o sistema deles, né?"],
      ["um monte", "a whole bunch", "Vou pedir um monte."],
      ["é isso aí", "that's it / exactly"],
    ],
  },
  {
    n: 2,
    title: "Slamming the car door",
    sound: "The oo sound",
    soundNote: "A final o is said oo: muito, carro, chato. Spanish keeps the o. Portuguese lets it close.",
    soundWords: ["muito", "carro", "isso", "chato"],
    brazil: "Close a car door gently. Slam it and a Brazilian may ask if you have a fridge at home. They mean: stop slamming my door.",
    lines: [
      v("Puxa vida. Você não tem geladeira em casa, não? Seja mais educada.", "Good grief. Don't you have a fridge at home? Be more polite."),
      m("Sinto muito eu ter batido a porta do carro.", "I'm sorry I slammed the car door."),
      v("Você sabe que no Brasil a gente não faz isso.", "You know that in Brazil we don't do that."),
      m("Eu sei. Esqueci. Prometo ficar mais atenta.", "I know. I forgot. I promise to be more careful."),
      v("Ótimo. Espero que sim.", "Great. I hope so."),
      m("Isso é muito chato. Você quer sempre tudo certinho.", "This is so annoying. You always want everything just right."),
    ],
    words: [
      ["puxa vida", "good grief"],
      ["educada", "polite (f., not educated)", "Seja mais educada."],
      ["sinto muito", "I'm sorry"],
      ["bater a porta", "to slam the door"],
      ["esqueci", "I forgot"],
      ["prometo", "I promise"],
      ["ótimo", "great"],
      ["espero que sim", "I hope so"],
      ["chato", "annoying / boring", "Isso é muito chato."],
      ["certinho", "just right", "Você quer sempre tudo certinho."],
    ],
  },
  {
    n: 3,
    title: "A broken leg",
    sound: "Two kinds of e",
    soundNote: "é is open, like eh in bed. ê is closed, like ay without the glide. Spanish has only the closed one, so pé and você need a wider mouth on the first.",
    soundWords: ["pé", "perna", "você", "preço"],
    brazil: "Brazil has free public health care, the SUS, and visitors can use it in an emergency. Paying a lot with insurance is what surprises them here.",
    lines: [
      v("Você já quebrou o pé?", "Have you ever broken your foot?"),
      m("Quebrei a perna. E você não sabe como pesou no bolso.", "I broke my leg. And you don't know how hard it hit my wallet."),
      v("Por quê?", "Why?"),
      m("Porque paguei uma nota pelo gesso. Até mesmo com seguro-saúde o preço é elevado.", "Because I paid a fortune for the cast. Even with health insurance the price is high."),
      v("Teve que engessar, é?", "So you had to get a cast?"),
      m("O médico achou que era melhor. Dê uma olhada aqui e veja você mesmo como ficou.", "The doctor thought it was better. Take a look here and see for yourself how it turned out."),
    ],
    words: [
      ["você já", "have you ever", "Você já quebrou o pé?"],
      ["quebrar", "to break"],
      ["o pé", "foot", "Você já quebrou o pé?"],
      ["a perna", "leg", "Quebrei a perna."],
      ["pesou no bolso", "it hit my wallet"],
      ["paguei uma nota", "I paid a fortune"],
      ["o seguro-saúde", "health insurance"],
      ["o médico", "doctor", "O médico achou que era melhor."],
      ["dar uma olhada", "to take a look"],
    ],
  },
  {
    n: 4,
    title: "Getting on a city bus",
    sound: "Two kinds of o",
    soundNote: "ó is open, like aw in saw. ô is closed, like oh. ônibus starts closed. só and nosso are open.",
    soundWords: ["ônibus", "nosso", "só", "logo"],
    brazil: "City buses have long had a cobrador taking fares by the turnstile, though many now run without one. In São Paulo you can tap a Bilhete Único card, and many buses take contactless bank cards.",
    lines: [
      v("Lá vem o nosso ônibus! Vamos correr!", "Here comes our bus! Let's run!"),
      m("Corre, sobe logo!", "Run, get on!"),
      v("Cadê o cobrador? Como podemos pagar?", "Where's the fare collector? How can we pay?"),
      m("Aqui só se pode pagar passando um cartão ou colocando dinheiro na máquina.", "Here you can only pay by swiping a card or putting money in the machine."),
      v("Que máquina?", "What machine?"),
      m("Aquela do lado do motorista.", "That one next to the driver."),
    ],
    words: [
      ["lá vem", "here comes", "Lá vem o nosso ônibus!"],
      ["correr", "to run", "Vamos correr!"],
      ["sobe!", "get on!"],
      ["cadê", "where is (casual)", "Cadê o cobrador?"],
      ["o cobrador", "fare collector", "Cadê o cobrador?"],
      ["passar o cartão", "to swipe the card"],
      ["a máquina", "machine", "Que máquina?"],
      ["do lado de", "next to"],
    ],
  },
  {
    n: 5,
    title: "Self-checkout",
    sound: "The a, open and closed",
    soundNote: "A stressed a is wide open. At the end of a word it goes soft, like the a in sofa: fila, máquina, entrada.",
    soundWords: ["fila", "máquina", "entrada", "fácil"],
    brazil: "When this was recorded, Brazilian supermarkets had cashiers only. Self-checkout is common in São Paulo now. The machine will ask for your CPF, a tax number. You can say no.",
    lines: [
      v("Ah, essa fila tá enorme!", "Ah, this line is huge!"),
      m("É verdade. Vamos pagar no auto-atendimento.", "It's true. Let's pay at the self-checkout."),
      v("Onde fica a máquina?", "Where is the machine?"),
      m("Está lá na entrada.", "It's over there at the entrance."),
      v("Você sabe como se usa essa coisa aqui?", "Do you know how to use this thing?"),
      m("Claro, é fácil. É só passar o cartão.", "Of course, it's easy. You just swipe the card."),
    ],
    words: [
      ["a fila", "line", "Essa fila tá enorme!"],
      ["enorme", "huge", "Essa fila tá enorme!"],
      ["é verdade", "it's true"],
      ["o autoatendimento", "self-service"],
      ["lá", "over there", "Está lá na entrada."],
      ["a coisa", "thing", "Você sabe como se usa essa coisa aqui?"],
      ["claro", "of course", "Claro, é fácil."],
      ["fácil", "easy", "Claro, é fácil."],
      ["é só", "you just have to", "É só passar o cartão."],
    ],
  },
  {
    n: 6,
    title: "At the pharmacy",
    sound: "Vowels that glide",
    soundNote: "Two vowels run together: pai, lei, deu. In quick speech some lose the glide, so caixa comes out cásha and dinheiro loses its i. And mas often gains one: mais.",
    soundWords: ["caixa", "dinheiro", "maioria", "pai"],
    brazil: "The pharmacist is the first stop for small things. Describe what's wrong and they'll suggest something. Antibiotics do need a prescription, a receita.",
    lines: [
      m("Oi Valdo, como vai?", "Hi Valdo, how's it going?"),
      v("Vou bem. Já está gastando dinheiro?", "I'm good. Spending money already?"),
      m("Só um pouquinho. O salário já é tão baixo, né? Eu precisava comprar uma caixa de anticoncepcional.", "Just a little. The salary's already so low, right? I needed to buy a box of birth control."),
      v("Mas eu soube que a lei aqui diz que a maioria dos remédios só com receita.", "But I heard the law here says most medicines are by prescription only."),
      m("Meu pai do céu! Eu não tenho receita.", "Oh my goodness! I don't have a prescription."),
      v("Então nada feito. Bom, se cuida. A gente se vê depois. Beijo, tchau!", "Then no deal. Well, take care. We'll see each other later. Kisses, bye!"),
    ],
    words: [
      ["como vai?", "how's it going?"],
      ["gastar", "to spend"],
      ["só um pouquinho", "just a little"],
      ["o salário", "salary", "O salário já é tão baixo."],
      ["a caixa", "box", "Eu precisava comprar uma caixa."],
      ["a lei", "law"],
      ["a maioria", "most"],
      ["meu pai do céu!", "oh my goodness!"],
      ["nada feito", "no deal"],
      ["se cuida", "take care"],
    ],
  },
  {
    n: 7,
    title: "Party invitations",
    sound: "Nasal vowels",
    soundNote: "A vowel before m or n, or with a tilde, goes through the nose. Don't close your lips on the m of sim, bom or tem.",
    soundWords: ["sim", "bom", "irmã", "manhã"],
    brazil: "An invitation has a start time and no end time. Printing when a party finishes reads as please leave. And nobody arrives at the start time.",
    lines: [
      m("Olha aqui o convite de casamento que a minha irmã me enviou hoje de manhã.", "Look at the wedding invitation my sister sent me this morning."),
      v("Mas ela não é muito tua fã, né? Mandou o convite com horário pra começar e terminar? Sem noção!", "She's not much of a fan of yours, is she? She sent an invitation with a time to start and to finish? Clueless!"),
      m("Sim, quando eu vim pra cá também estranhei.", "Yes, when I came here I thought it was strange too."),
      v("Bom, no Brasil isso não funcionaria de jeito nenhum.", "Well, in Brazil that wouldn't work at all."),
      m("Concordo contigo.", "I agree with you."),
      v("Tudo bem ter um horário pra começar a festa, mas pra terminar nunca.", "It's fine to have a time for the party to start, but to end, never."),
    ],
    words: [
      ["o convite", "invitation", "Olha aqui o convite de casamento."],
      ["o casamento", "wedding", "Olha aqui o convite de casamento."],
      ["mandar", "to send"],
      ["o horário", "time / schedule"],
      ["sem noção", "clueless"],
      ["estranhei", "I found it strange"],
      ["de jeito nenhum", "no way / not at all", "Isso não funcionaria de jeito nenhum."],
      ["concordo", "I agree", "Concordo contigo."],
      ["a festa", "party"],
      ["pra", "to / for (spoken para)", "Quando eu vim pra cá também estranhei."],
    ],
  },
  {
    n: 8,
    title: "Fruit at the supermarket",
    sound: "Nasal glides: ão, ãe, õe",
    soundNote: "ão is ow through the nose, ãe is eye through the nose, õe is oy through the nose. Most words in -ão become -ões: melão, melões. A few go their own way: pão, pães.",
    soundWords: ["pães", "melões", "limão", "mães"],
    brazil: "Someone in the produce section, or the cashier, weighs your fruit. At a feira you'll be handed slices to taste before you buy.",
    lines: [
      v("Em que seção estão as frutas e verduras?", "What section are the fruits and vegetables in?"),
      m("Bem atrás daquele balcão.", "Right behind that counter."),
      v("Então põe aqui no carrinho uns pães, uns melões, e um montão de limão.", "Then put some bread, some melons and a whole lot of limes here in the cart."),
      m("Tem muita gente na fila. Vamos logo pro caixa.", "There are a lot of people in line. Let's head to the register."),
      v("Mas tem uma condição. Aqui quem pesa são os clientes.", "But there's one condition. Here it's the customers who do the weighing."),
      m("Ah, então me dá uma mão aqui senão as nossas mães vão nos matar!", "Ah, then give me a hand here or our moms are going to kill us!"),
    ],
    words: [
      ["a seção", "section"],
      ["a verdura", "vegetable / leafy green"],
      ["atrás de", "behind"],
      ["o balcão", "counter", "Bem atrás daquele balcão."],
      ["o carrinho", "cart", "Põe aqui no carrinho uns pães."],
      ["o melão", "melon"],
      ["o limão", "lime", "Um montão de limão."],
      ["tem muita gente", "there are a lot of people", "Tem muita gente na fila."],
      ["pesar", "to weigh"],
      ["me dá uma mão", "give me a hand", "Então me dá uma mão aqui."],
      ["senão", "or else"],
    ],
  },
  {
    n: 9,
    title: "Parking meters",
    sound: "Vowels that rise",
    soundNote: "Before the stressed beat, e often turns to ee and o to oo. comida is said coomida and menino, mineenoo.",
    soundWords: ["menino", "comida", "bebida", "moeda"],
    brazil: "On the street you may meet a flanelinha, someone who waves you into a spot and expects a few reais for watching the car. In São Paulo paid zones are called Zona Azul and run on an app.",
    lines: [
      v("Onde podemos estacionar o carro? Já estou morrendo de fome.", "Where can we park the car? I'm starving already."),
      m("Menino, como é complicado estacionar aqui nos Estados Unidos, né?", "Man, parking here in the United States is complicated, isn't it?"),
      v("Já sei. Vamos parar à esquerda daquele restaurante pequeno. Você tem moedas?", "I know. Let's stop to the left of that little restaurant. Do you have coins?"),
      m("Tenho sim. Quanto você precisa?", "I do. How much do you need?"),
      v("Quatro moedinhas.", "Four little coins."),
      m("Agora só espero que a comida e a bebida sejam boas.", "Now I just hope the food and the drinks are good."),
    ],
    words: [
      ["estacionar", "to park", "Onde podemos estacionar o carro?"],
      ["estou morrendo de fome", "I'm starving"],
      ["menino", "boy / man! (said in surprise)"],
      ["complicado", "complicated"],
      ["já sei", "I know / I've got it"],
      ["a moeda", "coin"],
      ["tenho sim", "yes, I do"],
      ["a comida", "food", "Espero que a comida seja boa."],
      ["a bebida", "drink", "Espero que a bebida seja boa."],
    ],
  },
  {
    n: 10,
    title: "Cell phones and driving",
    sound: "ti and di",
    soundNote: "ti is chee and di is jee: tia, disse, dirigir. So are te and de at the end of a word: dentes, cidade. This is how São Paulo city mostly sounds.",
    soundWords: ["tia", "cidade", "disse", "típico"],
    brazil: "Using a phone at the wheel gets you a fine. As a passenger, keep yours away from an open window at a red light in São Paulo. Grab-and-run theft is common.",
    lines: [
      v("Um dia desses minha tia, que já é de idade, veio me visitar aqui em Austin.", "The other day my aunt, who's getting on in years, came to visit me here in Austin."),
      m("Ela conversou contigo sobre a cidade? O que ela disse?", "Did she talk to you about the city? What did she say?"),
      v("Ela gostou, mas desde que chegou decidiu falar mal de quem usa celular no trânsito.", "She liked it, but ever since she arrived she's been complaining about people who use their phones in traffic."),
      m("Não acredito. Por quê?", "I don't believe it. Why?"),
      v("É que ela perdeu os dentes num típico acidente de carro em que o motorista estava usando o celular enquanto dirigia.", "She lost her teeth in a typical car accident where the driver was using his phone while driving."),
      m("Que coisa triste! Eh, diante disso é até bom que no Brasil a gente seja proibido de usar o celular no volante. Você pode receber aquela multa!", "How sad! Given that, it's a good thing that in Brazil we're not allowed to use a phone at the wheel. You can get quite a fine!"),
    ],
    words: [
      ["um dia desses", "the other day"],
      ["a tia", "aunt", "Minha tia veio me visitar."],
      ["de idade", "elderly"],
      ["falar mal de", "to speak badly of"],
      ["não acredito", "I don't believe it"],
      ["o dente", "tooth"],
      ["o acidente", "accident"],
      ["dirigir", "to drive"],
      ["o volante", "steering wheel"],
      ["proibido", "not allowed"],
      ["a multa", "fine", "Você pode receber aquela multa!"],
    ],
  },
];

export const lessonByNumber = (n: number) => LESSONS.find((l) => l.n === n) ?? null;
export const audioPath = (n: number) => `/audio/ta-falado-${String(n).padStart(2, "0")}.m4a`;

/** A lesson's words as add_sets takes them. */
export function lessonSet(l: ListeningLesson): MaterialSet {
  const title = `Listening ${l.n}: ${l.title}`;
  return {
    key: `ta-falado:${l.n}`,
    title,
    items: l.words.map(([text, meaning, example]) => ({ kind: kindOf(text), text, meaning, ...(example ? { example } : {}), newName: title })),
  };
}
