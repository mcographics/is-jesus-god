import { Link, NavLink } from 'react-router-dom'

const paths = [
  ['/welcome', 'Home'],
  ['/ask', 'Ask a Question'],
  ['/history', 'Early Church History'],
  ['/reader', 'Bible Reader'],
]

export function StudyNavigation() {
  return <header className="study-topbar">
    <Link to="/welcome" className="study-brand">Is Jesus God?</Link>
    <nav aria-label="Study navigation">{paths.map(([path, label]) => <NavLink key={path} to={path} end>{label}</NavLink>)}</nav>
  </header>
}

export function WelcomePage() {
  return <div className="study-hub">
    <p className="eyebrow">Scripture research · Christian apologetics</p>
    <h1>Explore what Scripture says about Jesus</h1>
    <p className="study-intro">Ask a question, read the cited verses in context, or discover what early Christians wrote about Jesus and the Trinity.</p>
    <div className="study-hub-links">
      <Link to="/ask"><strong>Ask a Question</strong><span>Explore a question in conversation and open the passages cited.</span></Link>
      <Link to="/history"><strong>Early Church History</strong><span>Read the sources behind key moments in the early church.</span></Link>
      <Link to="/reader"><strong>Bible Reader</strong><span>Read entire chapters and study linked Hebrew and Greek words.</span></Link>
    </div>
    <section className="study-privacy" aria-labelledby="study-privacy-title">
      <h2 id="study-privacy-title">Your conversations stay in this browser</h2>
      <p>No account or cloud history. Clearing this site’s data (or selecting Clear chat history) deletes saved conversations on this browser. Export a Word copy to read later, or download a session backup to restore your conversations.</p>
    </section>
  </div>
}

const timeline = [
  { date: 'Early second century', title: 'Ignatius of Antioch writes to Ephesus', description: 'In chapter 18, Ignatius calls Jesus Christ “our God” while discussing His birth. The letter predates the Council of Nicaea by roughly two centuries.', label: 'Letter to the Ephesians, chapter 18', url: 'https://www.newadvent.org/fathers/0104.htm' },
  { date: 'Early third century', title: 'Tertullian writes Against Praxeas', description: 'In chapter 2, Tertullian distinguishes the Father, Son, and Holy Spirit while maintaining one divine substance. This is an example of Trinitarian language before Nicaea.', label: 'Against Praxeas, chapter 2', url: 'https://www.newadvent.org/fathers/0317.htm' },
  { date: 'AD 325', title: 'The First Council of Nicaea', description: 'The creed affirms that the Son is begotten, not made, and of one substance with the Father. Its short confession of the Holy Spirit is not the fuller wording familiar from the later creed.', label: 'First Council of Nicaea: the creed', url: 'https://www.newadvent.org/fathers/3801.htm' },
  { date: 'AD 381', title: 'The First Council of Constantinople', description: 'The creed associated with this council confesses the Holy Spirit as Lord and giver of life, worshipped and glorified with the Father and the Son. Compare its wording with the shorter statement at Nicaea.', label: 'First Council of Constantinople: the creed', url: 'https://www.newadvent.org/fathers/3808.htm' },
]

export function ChurchHistoryPage() {
  return <div className="study-hub">
    <p className="eyebrow">Read the primary sources</p>
    <h1>Early Church History</h1>
    <p className="study-intro">Start with four milestones in how early Christians spoke about Jesus and His relationship to the Father. These notes summarize the sources; the links open the texts themselves.</p>
    <ol className="study-timeline">{timeline.map(entry => <li key={entry.title}><p className="eyebrow">{entry.date}</p><h2>{entry.title}</h2><p>{entry.description}</p><a href={entry.url} rel="noreferrer" target="_blank">{entry.label} ↗</a></li>)}</ol>
  </div>
}
