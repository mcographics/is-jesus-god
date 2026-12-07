export type ReviewedAnswer = {
  id: string
  title: string
  prompts: string[]
  sourceIds: string[]
  sourceReading: string
  traditionReading: string
  traditionSourceLabel: string
  traditionSourceUrl: string
  christianAnalysis: string
}

export const reviewedAnswers: ReviewedAnswer[] = [
  {
    id: 'jesus-divinity',
    title: 'The New Testament’s case for Jesus’ divinity',
    prompts: [
      'where did jesus claim to be god',
      'where did jesus say he is god',
      'did jesus claim to be god',
      'is jesus god',
      'jesus claim to be god',
    ],
    sourceIds: ['john-8-58', 'john-10-30', 'john-10-33', 'john-20-28', 'john-1-1', 'john-1-14'],
    sourceReading: 'John’s Gospel presents several strands: Jesus speaks of existing before Abraham; he says he and the Father are one; his opponents accuse him of making himself God; and Thomas addresses the risen Jesus as “my Lord and my God.” John does not record Jesus using the exact sentence “I am God.” Read the cited passages in their surrounding chapters.',
    traditionReading: 'Nicene and other Trinitarian Christians confess one God and understand the Son as truly divine while distinct from the Father. That is a historic Christian interpretation of these texts, not a wording found verbatim in any single verse.',
    traditionSourceLabel: 'Nicene Creed and Christian teaching on the Father and Son',
    traditionSourceUrl: 'https://www.goarch.org/-/the-nicene-constantinopolitan-creed?inheritRedirect=true&redirect=%2Fintroduction-articles%2F-%2Fasset_publisher%2Fzg5D5ENaCTK9%2Fcontent%2Fdating-pascha-in-the-orthodox-church%2Fpop_up',
    christianAnalysis: 'The site’s Christian conclusion is yes: the New Testament places Jesus within God’s unique identity through the Word’s divine description, creation through him, Jesus’ claims, and Thomas’ confession. The distinction between Jesus and the Father remains explicit, so the argument is for the Son’s deity, not the claim that Jesus is the Father.',
  },
  {
    id: 'biblical-continuity',
    title: 'One God, and the Son sent by the Father',
    prompts: [
      'does the bible contradict itself about jesus and the father',
      'how does the bible stay monotheistic if jesus is god',
      'biblical continuity',
      'one god and jesus',
    ],
    sourceIds: ['deuteronomy-6-4', 'malachi-1-6', 'john-1-1', 'john-1-3', 'john-1-14', 'john-17-3'],
    sourceReading: 'Deuteronomy 6:4 confesses that the LORD is one. Malachi records the LORD speaking of himself as a father. John’s prologue calls the Word God, says all things were made through him, and says the Word became flesh. In John 17:3 Jesus addresses the Father as “the only true God” and identifies himself as the one the Father sent. These texts affirm God’s oneness while also distinguishing Father and Son.',
    traditionReading: 'Nicene Trinitarian Christianity reads these passages together: one God, with the Son sharing the divine nature and personally distinct from the Father. Other Christian groups interpret the relation differently; this summary describes the Nicene position rather than speaking for every Christian.',
    traditionSourceLabel: 'Nicene Creed and Christian teaching on the Father and Son',
    traditionSourceUrl: 'https://www.vatican.va/content/catechism/en/part_one/section_two/chapter_one/article_1/paragraph_2_the_father.html',
    christianAnalysis: 'The Christian case for continuity is that the New Testament does not retract Israel’s confession of one God. It claims that Jesus belongs within that one God’s identity while remaining the Son sent by the Father. The relationship between those claims is a theological interpretation that readers should test against the full passages.',
  },
  {
    id: 'galatians-standard',
    title: 'Test every claimed revelation against the apostolic gospel',
    prompts: [
      'how do christians test a competing gospel',
      'what does galatians 1:8-9 mean',
      'galatians 1:8–9',
      'can an angel bring a different gospel',
      'competing gospel',
    ],
    sourceIds: ['galatians-1-8', 'galatians-1-9'],
    sourceReading: 'Paul says that even he and an angel from heaven must be rejected if they preach a message contrary to the gospel already received. The passage names the apostolic message as its standard; it does not, by itself, establish the historical origin of any later text.',
    traditionReading: 'Christian traditions commonly treat the apostolic gospel as a norm for evaluating claims to revelation. A fair comparison should describe the other text’s own teaching accurately before making a doctrinal judgment.',
    traditionSourceLabel: 'Galatians 1:6–12 in its letter context',
    traditionSourceUrl: 'https://ebible.org/engwebp/GAL01.htm',
    christianAnalysis: 'From this site’s Christian standpoint, a teaching that reverses the apostolic gospel about Jesus cannot be accepted as a Christian continuation. That is a doctrinal conclusion. A historical claim that a later text borrowed from a particular earlier source requires separate evidence and is not proved by Galatians 1:8–9 alone.',
  },
]
