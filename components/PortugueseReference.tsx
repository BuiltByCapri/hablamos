import { AppFoot, AppNav } from "./AppNav";
import { Conjugator } from "./Conjugator";
import { Ending } from "./Ending";
import { Say, VoiceProvider } from "./Say";
import { COUNTRIES, COUNTRY_EXAMPLES, COUNTRY_QUESTIONS, NATIONALITY_RULES } from "../lib/portuguese/countries";
import {
  ALPHABET,
  EVERYDAY_PATTERNS,
  NUMBER_PATTERNS,
  PRONOUN_NOTE,
  PRONOUNS,
  SER_ESTAR,
  SER_ESTAR_NOTE,
  SOUNDS,
  VERB_ENDINGS,
} from "../lib/portuguese/reference";

/** Grammar and reference for Brazilian Portuguese: the Spanish page's sheets, plus how it sounds. */
export function PortugueseReference({ tutor }: { tutor: boolean }) {
  return (
    <VoiceProvider accent="pt-BR" voice={null}>
      <main className="page reference">
        <AppNav tutor={tutor} />
        <h1 className="title">Grammar &amp; reference</h1>
        <p className="lede">Tap any Portuguese word to hear it.</p>
        <nav className="ref-index" aria-label="On this page">
          <a href="#sounds">Sounds</a>
          <a href="#verbs">Verbs</a>
          <a href="#pronouns">Pronouns</a>
          <a href="#endings">Endings</a>
          <a href="#ser-estar">Ser &amp; estar</a>
          <a href="#everyday">Everyday patterns</a>
          <a href="#countries">Countries</a>
          <a href="#numbers">Numbers</a>
          <a href="#alphabet">Alphabet</a>
        </nav>

        <section className="sheet ref" id="sounds" aria-labelledby="sounds-h">
          <h2 id="sounds-h">How it sounds</h2>
          <p>On the page it looks like Spanish. Out loud it doesn&apos;t. These are the differences that matter most.</p>
          {SOUNDS.map((s) => (
            <div key={s.label} className="ref-group">
              <h3>{s.label}</h3>
              <p className="note">{s.note}</p>
              <ul className="ref-chips">
                {s.words.map(([pt, en]) => (
                  <li key={pt}>
                    <Say text={pt} /> <span className="en">{en}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section className="sheet ref" id="verbs" aria-labelledby="verbs-h">
          <h2 id="verbs-h">Verb conjugator</h2>
          <p>Type a verb in its infinitive form to see it in the present tense.</p>
          <Conjugator lang="pt" />
        </section>

        <section className="sheet ref" id="pronouns" aria-labelledby="pronouns-h">
          <h2 id="pronouns-h">Subject pronouns</h2>
          <table className="ref-table">
            <tbody>
              {PRONOUNS.map(([pt, en]) => (
                <tr key={pt}>
                  <td>
                    <Say text={pt} say={pt.split(" / ").join(", ")} />
                  </td>
                  <td className="en">{en}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="note">{PRONOUN_NOTE}</p>
        </section>

        <section className="sheet ref" id="endings" aria-labelledby="endings-h">
          <h2 id="endings-h">Regular verb endings: present tense</h2>
          <p>
            The three verb families, shown with falar (to speak), comer (to eat) and abrir (to open). Keep the stem, change the
            ending.
          </p>
          <table className="ref-table endings">
            <thead>
              <tr>
                <th scope="col">
                  <span className="sr-only">Person</span>
                </th>
                <th scope="col">-ar</th>
                <th scope="col">-er</th>
                <th scope="col">-ir</th>
              </tr>
            </thead>
            <tbody>
              {VERB_ENDINGS.map(([p, ar, er, ir]) => (
                <tr key={p}>
                  <th scope="row">{p}</th>
                  <td>
                    <Ending word={ar} infinitive="falar" />
                  </td>
                  <td>
                    <Ending word={er} infinitive="comer" />
                  </td>
                  <td>
                    <Ending word={ir} infinitive="abrir" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="sheet ref" id="ser-estar" aria-labelledby="ser-estar-h">
          <h2 id="ser-estar-h">Ser vs. estar: both mean &ldquo;to be&rdquo;</h2>
          <p>{SER_ESTAR_NOTE.ser}</p>
          <p>{SER_ESTAR_NOTE.estar}</p>
          <table className="ref-table">
            <thead>
              <tr>
                <th scope="col">
                  <span className="sr-only">Person</span>
                </th>
                <th scope="col">ser</th>
                <th scope="col">estar</th>
              </tr>
            </thead>
            <tbody>
              {SER_ESTAR.map(([p, ser, estar]) => (
                <tr key={p}>
                  <th scope="row">{p}</th>
                  <td>
                    <Say text={ser} />
                  </td>
                  <td>
                    <Say text={estar} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="sheet ref" id="everyday" aria-labelledby="everyday-h">
          <h2 id="everyday-h">Everyday patterns</h2>
          {EVERYDAY_PATTERNS.map((e) => (
            <div key={e.label} className="ref-group">
              <h3>{e.label}</h3>
              <p className="note">{e.note}</p>
              <ul className="ref-lines">
                {e.examples.map(([pt, en]) => (
                  <li key={pt}>
                    <Say text={pt} />
                    <span className="en">{en}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section className="sheet ref" id="countries" aria-labelledby="countries-h">
          <h2 id="countries-h">Countries and nationalities</h2>
          <p>Say it with ser and de plus the country, or ser plus the nationality. Most countries take an article, and de fuses with it.</p>
          <ul className="ref-lines">
            {COUNTRY_EXAMPLES.map((e) => (
              <li key={e}>
                <Say text={e} />
              </li>
            ))}
          </ul>
          <h3>Agreement</h3>
          <ul className="ref-rules">
            {NATIONALITY_RULES.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <h3>Asking</h3>
          <ul className="ref-chips">
            {COUNTRY_QUESTIONS.map((q) => (
              <li key={q}>
                <Say text={q} />
              </li>
            ))}
          </ul>
          <h3>Every country</h3>
          <table className="ref-table countries">
            <thead>
              <tr>
                <th scope="col">Country</th>
                <th scope="col">ele</th>
                <th scope="col">ela</th>
              </tr>
            </thead>
            <tbody>
              {COUNTRIES.map((c) => (
                <tr key={c.country}>
                  <td>
                    <Say text={`${c.article ? `${c.article} ` : ""}${c.country}`} />
                    <span className="en">{c.english}</span>
                  </td>
                  <td>
                    <Say text={c.masculine} />
                  </td>
                  <td>
                    <Say text={c.feminine} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="sheet ref" id="numbers" aria-labelledby="numbers-h">
          <h2 id="numbers-h">Number patterns</h2>
          {NUMBER_PATTERNS.map((g) => (
            <div key={g.label} className="ref-group">
              <h3>{g.label}</h3>
              {g.note && <p className="note">{g.note}</p>}
              <ul className="ref-chips">
                {g.words.map((w) => (
                  <li key={w}>
                    <Say text={w} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section className="sheet ref" id="alphabet" aria-labelledby="alphabet-h">
          <h2 id="alphabet-h">The alphabet</h2>
          <p>Tap a letter to hear its name.</p>
          <ul className="alphabet">
            {ALPHABET.map(({ l, p, n }) => (
              <li key={l}>
                <Say text={l} say={n} className="letter-cell" />
                <span className="phon" aria-hidden="true">
                  {p}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <AppFoot />
      </main>
    </VoiceProvider>
  );
}
