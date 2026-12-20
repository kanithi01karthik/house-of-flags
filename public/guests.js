const cast = [
  {
    sprite: 'guest003', name: 'Dev', role: 'Off-duty accountant',
    lines: [
      'My spreadsheet says I’m up twelve. My pockets have requested a recount.',
      'I budgeted three spins for tonight. This is my fourth night tonight.',
      'Those prizes include your stake. Ask me how I found out.',
    ],
  },
  {
    sprite: 'guest012', name: 'Pip', role: 'Superstitious regular',
    lines: [
      'Left sock inside out, right sock missing. Perfect conditions.',
      'Please walk around that little patch of carpet. That’s where I keep my luck.',
      'I named the cherries. That way it hurts less when they don’t visit.',
    ],
  },
  {
    sprite: 'guest018', name: 'Kit', role: 'Paranoid stagehand',
    lines: [
      'The plants move after closing. I marked the pots. They marked my shoes.',
      'Count the mirrors. Now do it facing the other way. Actually, don’t.',
      'I know how the trapdoor works. I’m more interested in who keeps oiling it.',
    ],
  },
  {
    sprite: 'guest023', name: 'June', role: 'Starry-eyed visitor',
    lines: [
      'From the roof, every window looks like somebody else’s tiny jackpot.',
      'I came for the lights. My little brother thinks I work on a spaceship now.',
      'Do you think they’d let me take one of the carpet squares home?',
    ],
  },
  {
    sprite: 'guest025', name: 'Rook', role: 'Competitive magician',
    lines: [
      'Pick a card. Any card. Except that one. I need that one for the trick.',
      'Fastest hands in the house. Slowest typist, unfortunately.',
      'I made my last hundred disappear. Still working on the second half.',
    ],
  },
  {
    sprite: 'guest028', name: 'Sol', role: 'Laid-back drummer',
    lines: [
      'Hear that? The third reel lands a little late. Beautiful.',
      'The Blue Note pays in sandwiches. Best gig I’ve had all year.',
      'Give it four beats before you hit Run. Helps me catch up.',
    ],
  },
  {
    sprite: 'guest031', name: 'Vera', role: 'Retired detective',
    lines: [
      'Two clocks disagree and everyone blames the ticket. Classic.',
      'I keep a pencil behind each ear. One for the facts, one for the lies.',
      'A good alibi fits every detail. Even the boring ones.',
    ],
  },
  {
    sprite: 'guest037', name: 'Orbit', role: 'Tourist from Saturn',
    lines: [
      'Which of these moons is yours? Oh. Just the one?',
      'Your gravity is excellent. My chips stay exactly where I drop them.',
      'We have casinos back home. The reels take eleven years to stop.',
    ],
  },
]

export function inviteGuests() {
  const pool = [...cast]
  return Array.from({ length: 6 }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0])
}

export function dialogue(guest) {
  const lines = guest.lines.filter((line) => line !== guest.last)
  guest.last = lines[Math.floor(Math.random() * lines.length)]
  return guest.last
}
