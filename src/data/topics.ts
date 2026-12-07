export type Topic = {
  slug: string
  number: string
  title: string
  summary: string
  question: string
  sourceIds: string[]
  sourceSays: string
  traditionSays: string
  christianReading: string
}

export const topics: Topic[] = [
  {
    slug: 'jesus-divinity', number: '01', title: 'Jesus’ divinity',
    summary: 'Follow the Gospel of John’s claims about the Word, Jesus, the Father, and Thomas’ confession.',
    question: 'Where did Jesus claim to be God?',
    sourceIds: ['john-1-1', 'john-1-14', 'john-8-58', 'john-10-30', 'john-10-33', 'john-20-28'],
    sourceSays: 'John’s text describes the Word as God, records Jesus’ words about his relation to the Father, and records Thomas addressing the risen Jesus as “my Lord and my God.”',
    traditionSays: 'Nicene Trinitarian Christians confess the Son as true God, of one divine being with the Father, while distinguishing the Son from the Father.',
    christianReading: 'The Christian case is affirmative: these passages, read together, identify Jesus with the divine identity. The precise synthesis is theological interpretation; the site shows the text beside the conclusion.',
  },
  {
    slug: 'biblical-continuity', number: '02', title: 'Biblical continuity',
    summary: 'Read Israel’s confession that the LORD is one beside the New Testament’s language about the Son.',
    question: 'How does the Bible stay monotheistic if Jesus is God?',
    sourceIds: ['deuteronomy-6-4', 'malachi-1-6', 'john-1-1', 'john-1-3', 'john-1-14', 'john-17-3'],
    sourceSays: 'The selected passages affirm God’s oneness; record the LORD speaking of himself as a father; distinguish Father and Son; and attribute creation and incarnation to the Word.',
    traditionSays: 'The Nicene tradition describes one God in three persons, with the Son sharing the divine nature and distinct in relation from the Father.',
    christianReading: 'The Christian conclusion is continuity through the New Testament’s claim about who Jesus is, not a replacement of Israel’s one God with another.',
  },
  {
    slug: 'galatians-test', number: '03', title: 'Galatians 1:8–9 and a competing gospel',
    summary: 'Examine Paul’s stated test for a message that conflicts with the gospel the churches received.',
    question: 'How do Christians test a competing gospel?',
    sourceIds: ['galatians-1-8', 'galatians-1-9'],
    sourceSays: 'Paul says the messenger’s status does not excuse a different gospel: even Paul or an angel is subject to the test.',
    traditionSays: 'Christian traditions treat the apostolic gospel as a norm for evaluating later claims. The text’s context should guide the comparison.',
    christianReading: 'A Christian may reject a teaching as doctrinally incompatible with the apostolic message. A separate historical argument is required to demonstrate borrowing or dependence.',
  },
]
