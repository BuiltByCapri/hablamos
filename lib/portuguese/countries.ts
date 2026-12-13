// Countries and nationalities in Brazilian Portuguese. Unlike Spanish, most
// countries carry an article, and it fuses with de: do Brasil, da Colômbia,
// dos Estados Unidos. A few, like Portugal and Cuba, take none.
import type { Country } from "../spanish/countries";

export type PtCountry = Country & { article: "o" | "a" | "os" | "" };

export const COUNTRIES: PtCountry[] = [
  { article: "os", country: "Estados Unidos", masculine: "americano", feminine: "americana", english: "United States", also: [{ masculine: "norte-americano", feminine: "norte-americana" }, { masculine: "estadunidense", feminine: "estadunidense" }] },
  { article: "o", country: "Brasil", masculine: "brasileiro", feminine: "brasileira", english: "Brazil" },
  { article: "", country: "Portugal", masculine: "português", feminine: "portuguesa", english: "Portugal" },
  { article: "o", country: "México", masculine: "mexicano", feminine: "mexicana", english: "Mexico" },
  { article: "o", country: "Canadá", masculine: "canadense", feminine: "canadense", english: "Canada" },
  { article: "a", country: "Espanha", masculine: "espanhol", feminine: "espanhola", english: "Spain" },
  { article: "", country: "Cuba", masculine: "cubano", feminine: "cubana", english: "Cuba" },
  { article: "", country: "Porto Rico", masculine: "porto-riquenho", feminine: "porto-riquenha", english: "Puerto Rico" },
  { article: "a", country: "República Dominicana", masculine: "dominicano", feminine: "dominicana", english: "Dominican Republic" },
  { article: "a", country: "Colômbia", masculine: "colombiano", feminine: "colombiana", english: "Colombia" },
  { article: "a", country: "Venezuela", masculine: "venezuelano", feminine: "venezuelana", english: "Venezuela" },
  { article: "a", country: "Argentina", masculine: "argentino", feminine: "argentina", english: "Argentina" },
  { article: "o", country: "Chile", masculine: "chileno", feminine: "chilena", english: "Chile" },
  { article: "o", country: "Peru", masculine: "peruano", feminine: "peruana", english: "Peru" },
  { article: "o", country: "Equador", masculine: "equatoriano", feminine: "equatoriana", english: "Ecuador" },
  { article: "o", country: "Uruguai", masculine: "uruguaio", feminine: "uruguaia", english: "Uruguay" },
  { article: "o", country: "Haiti", masculine: "haitiano", feminine: "haitiana", english: "Haiti" },
  { article: "a", country: "Jamaica", masculine: "jamaicano", feminine: "jamaicana", english: "Jamaica" },
  { article: "a", country: "França", masculine: "francês", feminine: "francesa", english: "France" },
  { article: "a", country: "Inglaterra", masculine: "inglês", feminine: "inglesa", english: "England" },
  { article: "a", country: "Alemanha", masculine: "alemão", feminine: "alemã", english: "Germany" },
  { article: "a", country: "Itália", masculine: "italiano", feminine: "italiana", english: "Italy" },
  { article: "a", country: "China", masculine: "chinês", feminine: "chinesa", english: "China" },
  { article: "o", country: "Japão", masculine: "japonês", feminine: "japonesa", english: "Japan" },
  { article: "a", country: "Índia", masculine: "indiano", feminine: "indiana", english: "India" },
  { article: "a", country: "Nigéria", masculine: "nigeriano", feminine: "nigeriana", english: "Nigeria" },
  { article: "", country: "Angola", masculine: "angolano", feminine: "angolana", english: "Angola" },
];

const FROM = { o: "do", a: "da", os: "dos", "": "de" } as const;

/** "do Brasil", "da Itália", "dos Estados Unidos", "de Portugal". */
export const fromCountry = (c: PtCountry): string => `${FROM[c.article]} ${c.country}`;

export const COUNTRY_EXAMPLES: string[] = [
  "Eu sou dos Estados Unidos.", "Eu sou americana.",
  "Você é do Chile.", "Você é chilena.",
  "Ele é da Espanha.", "Ele é espanhol.",
  "Ela é do Brasil.", "Ela é brasileira.",
  "A gente é da Colômbia.", "A gente é colombiana.",
  "Eles são de Cuba.", "Eles são cubanos.",
];

export const COUNTRY_QUESTIONS: string[] = ["De onde você é?", "De onde ela é?", "De onde vocês são?", "Você é daqui?", "Qual é a sua nacionalidade?"];

export const NATIONALITY_RULES: string[] = [
  "Where you are from takes ser plus de, and de fuses with the country's article: do Brasil, da Itália, dos Estados Unidos. Portugal, Cuba, Porto Rico and Angola have no article: de Portugal.",
  "Ends in -o: change to -a for a woman. brasileiro, brasileira.",
  "Ends in -ês: -esa for a woman, and the accent drops. francês, francesa.",
  "Ends in -ense: the same for both. canadense.",
  "Plural: add -s, or -es after -ês without the accent (franceses). Espanhol becomes espanhóis and alemão becomes alemães.",
  "Countries are capitalized. Nationalities are not.",
];

/** Plural nationality for a group: masculine plural, which covers mixed groups too. */
export function pluralNationality(c: Country, feminine = false): string {
  const base = feminine ? c.feminine : c.masculine;
  if (base.endsWith("ês")) return `${base.slice(0, -2)}eses`;
  if (base.endsWith("ol")) return `${base.slice(0, -2)}óis`;
  if (base.endsWith("ão")) return `${base.slice(0, -2)}ães`;
  return `${base}s`;
}
