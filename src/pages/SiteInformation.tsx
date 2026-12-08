import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

const project = 'https://github.com/mcographics/is-jesus-god'
const creditInventory = project + '/blob/main/docs/source-inventory.md'

export function SiteFooter() {
  return <footer className="research-site-footer study-footer">
    <Link to="/welcome" className="study-footer-brand">Is Jesus God?</Link>
    <nav aria-label="Footer navigation">
      <Link to="/credits">Credits</Link>
      <Link to="/terms">Terms of Use</Link>
      <Link to="/privacy">Privacy Policy</Link>
      <Link to="/support" className="study-footer-support">Help keep this site free</Link>
    </nav>
  </footer>
}

function InformationPage({ title, children }: { title: string; children: ReactNode }) {
  return <article className="site-information">
    <h1>{title}</h1>
    {children}
  </article>
}

export function CreditsPage() {
  return <InformationPage title="Credits">
    <p>This free Christian study project brings together separately credited Bible editions, language datasets, and early Christian texts.</p>
    <h2>Bible editions and historical texts</h2>
    <p>See <Link to="/sources">Sources and editions</Link> for translation and publisher information. <Link to="/history">Early Church History</Link> links each entry to the text it discusses.</p>
    <h2>Hebrew, Greek, and the lexicon</h2>
    <ul>
      <li><a href="https://github.com/ETCBC/bhsa">BHSA, ETCBC</a>: Hebrew and Aramaic text and grammatical data. <a href="https://creativecommons.org/licenses/by-nc/4.0/">CC BY-NC 4.0</a>; <a href="https://doi.org/10.17026/dans-z6y-skyh">source citation</a>. This project uses selected and reformatted data.</li>
      <li><a href="https://zenodo.org/records/13117911">N1904 Text-Fabric, CenterBLC</a>: Greek New Testament text and grammatical data, used under the MIT license. <a href="https://github.com/CenterBLC/N1904">Upstream repository and license</a>.</li>
      <li><a href="https://github.com/openscriptures/strongs">Strong’s dictionaries, Open Scriptures XML</a>: only the identified public-domain dictionary content is included. Other materials bundled with the sources are not covered by that statement.</li>
      <li><a href="https://www.openbible.info/labs/cross-references/">OpenBible.info cross-references</a>: verse relationships used in the Reader; see the source inventory for the snapshot and attribution.</li>
    </ul>
    <h2>On-device AI</h2>
    <p><a href="https://huggingface.co/LiquidAI/LFM2.5-1.2B-Instruct-ONNX">Liquid AI’s LFM2.5-1.2B-Instruct</a> runs in the browser using <a href="https://huggingface.co/docs/transformers.js/index">Transformers.js</a> and is available under the <a href="https://huggingface.co/LiquidAI/LFM2.5-1.2B-Instruct-ONNX/blob/10f72e70abf67ac0fd7ebf15bc5854726891d864/LICENSE">LFM Open License 1.0</a>. Its explanations are separate from the cited Bible passages.</p>
    <p>Read the <a href={creditInventory}>full source inventory</a> for versions, attribution, and limitations.</p>
  </InformationPage>
}

export function TermsPage() {
  return <InformationPage title="Terms of Use">
    <h2>Using this resource</h2>
    <p>This is a free Christian Scripture study resource. No account, purchase, or contribution is required. The material is for study and education. Answers, editorial notes, and AI explanations can be incomplete or contain mistakes; check the cited passage, edition, and surrounding context before relying on them.</p>
    <h2>Using the material elsewhere</h2>
    <p>Each Bible edition, dataset, and linked work retains its own terms. See <Link to="/credits">Credits</Link> and <Link to="/sources">Sources and editions</Link> before reusing material. These terms do not restrict rights you already have in public-domain or separately licensed content.</p>
    <h2>Links and availability</h2>
    <p>External sites have their own terms. We do not control their content or availability. Features and sources may change. Nothing in these terms limits rights you have under applicable law.</p>
    <p>To flag a correction, <a href={project + '/issues'}>report a site issue on GitHub</a>. Issues are public; do not include private information.</p>
  </InformationPage>
}

export function PrivacyPage() {
  return <InformationPage title="Privacy Policy">
    <h2>Questions and saved conversations</h2>
    <p>There is no site account. The site processes typed questions in your browser using its Scripture collection, not a hosted AI or conversation database. Conversations and reading preferences are stored in this browser. We do not provide cross-device sync. Do not put sensitive information in shareable links; link parameters can appear in browser history and web requests.</p>
    <h2>Browser AI</h2>
    <p>When you press Enter on the landing page, a compatible browser starts retrieving and loading the Liquid model files (about 854 MB on the first load) and runs the model on your device. Opening Ask directly also starts the model on compatible browsers. <a href="https://huggingface.co/privacy">Hugging Face</a> and its delivery service receive ordinary download request information, such as your IP address, but do not receive the text of your questions, conversation history, or generated answers. Scripture search still works if the model is unavailable. No separate installer is required.</p>
    <p>Model files are stored separately from your chats. By default the app does not save model weights in its own persistent browser cache. If you choose to remember the model, the browser can reuse cached model files on later visits. Normal browser HTTP caching is controlled separately by your browser. Use your browser’s site-data tools if you want to remove locally stored data.</p>
    <h2>Deleting and exporting data</h2>
    <p>Use Clear chat history under <Link to="/ask">Ask a Question</Link> to remove conversations, or clear this site’s browser data to remove local history and preferences. Word and session backup downloads are created on your device. Clearing site data does not delete a file you already downloaded.</p>
    <h2>Hosting and external sites</h2>
    <p>GitHub Pages serves the site. GitHub says it logs visitors’ IP addresses for security. See <a href="https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection">GitHub Pages data collection</a> and the <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub Privacy Statement</a>. If you follow a link to another site, that site’s own privacy policy applies.</p>
    <p>No payment details are requested or collected on this site. The optional support link opens PayPal, which handles payments under its own privacy policy.</p>
  </InformationPage>
}

export function SupportPage() {
  return <InformationPage title="Help keep this site free">
    <p>Everyone has the same access to this resource. Optional contributions help cover the costs of keeping this site online. Giving does not unlock features or change anyone’s access.</p>
    <p><a href="https://www.paypal.com/paypalme/mcographics" target="_blank" rel="noopener noreferrer">Give with PayPal</a></p>
    <p>You choose the amount on PayPal. The site itself does not collect payment details.</p>
  </InformationPage>
}
