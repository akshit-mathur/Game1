// All story logic lives here, in plain code: values, memory, gossip, dilemmas, surge, journal and endings.
// No run-time AI: every line is hand-written and chosen by flags and tallies.
import { state, bus, VALUES, VALUE_NAMES, monthOf } from './state.js';

export const NAMES = { mira: 'Mira', orren: 'Orren', pip: 'Pip', juno: 'Juno', salma: 'Salma', tobin: 'Tobin', rue: 'Captain Rue', sage: 'Sage' };

// ---------- core helpers ----------
export const surge = () => state.surgeDay === state.day;
const toast = (m) => bus.emit('toast', m);
export function bump(v) { for (const k in v) state.values[k] = (state.values[k] || 0) + v[k]; }
export function coins(n) { state.coins = Math.max(0, state.coins + n); }
export function has(npc, tag) { return !!(state.tags[npc] && state.tags[npc][tag]); }
export function remember(npc, tag) { (state.tags[npc] ||= {})[tag] = state.day; }
export function gossip(npc, tag, delay = 1) { state.pending.push({ npc, tag: 'heard:' + tag, day: state.day + delay }); }
export function trust(npc, n) { state.trust[npc] = (state.trust[npc] || 0) + n; }
function decide(key, id, pip) {
  state.choices[key] = id;
  state.log.push({ day: state.day, key, id });
  if (pip) state.lastPip = pip;
}
const fx = (fn) => ({ fn });
const choice = (opts) => ({ choice: opts.filter(Boolean) });
const opt = (t, fn, say = []) => ({ t, do: fn, say });
const give = (npc, tags, g = []) => { for (const t of tags) remember(npc, t); for (const [n, tag, d] of g) gossip(n, tag, d); };

export function applyPending() {
  const due = state.pending.filter((p) => p.day <= state.day);
  state.pending = state.pending.filter((p) => p.day > state.day);
  for (const p of due) remember(p.npc, p.tag);
}

export function newDay() {
  state.day++;
  applyPending();
  bus.emit('newday');
}

// Sleeping only fast-forwards: it takes you to 7:30 the next morning.
export function sleep() {
  if (state.minutes >= 6 * 60) newDay(); // before midnight rolls over a day; after midnight it is already the new day
  state.minutes = 7 * 60 + 30;
}

// ---------- memory: reactions played before normal conversation ----------
// Each entry fires once, in priority order, the first time the NPC is talked to after the tag appears.
const REACT = {
  mira: [
    { tag: 'heard:orren_exposed', lines: ["I heard what happened with Orren, {name}.", "He and your father were friends once. Whatever he did... I wish it had stayed between you two."] },
    { tag: 'heard:orren_forgave', lines: ["Orren came by with a basket of beans, eyes red.", "I think you've lifted something off that old man. I'm not sure I can do the same, but I'm proud of you."] },
    { tag: 'heard:nightjob', lines: ["Captain Rue's money? Be careful, love. Your father knew that harbour too well."] },
    { tag: 'heard:juno_refused', lines: ["Juno's father says the pump is still broken. I won't say more. I'm only your mother."] },
  ],
  orren: [
    { tag: 'told_loose', lines: ["Rue's boy says you told him the string had come loose.", "Honest of you. I should never have sent it like that."] },
    { tag: 'heard:peeked', lines: ["Rue tells me you looked inside the parcel.", "...Well. Now you know I owe that man. I'd rather you'd heard it from me."] },
  ],
  juno: [
    { tag: 'heard:orren_exposed', lines: ["Everyone's talking about Orren. Did you have to shout it from the rooftops?", "...Maybe you did. I don't know."] },
    { tag: 'heard:orren_forgave', lines: ["Orren told my dad you forgave him. Dad cried into his tea. Can you believe it?"] },
    { tag: 'heard:roof_full', lines: ["Your mum told mine you paid for her roof. You're really not the type to forget home, are you?"] },
  ],
  salma: [
    { tag: 'kept_promise', lines: ["Rue's man didn't even ask about my fee. You said it, didn't you?", "I won't forget this, {name}. Here, for the road."], fn: () => coins(10) },
    { tag: 'betrayed', lines: ["Rue came by. He knew I was behind on the fee.", "...I'm not angry. I'm just very tired, and a little sorry I asked."] },
    { tag: 'tobin_reported', lines: ["Tobin's stickers were swapped, weren't they? You told me. Thank you.", "He won't be happy with you."] },
    { tag: 'heard:nightjob', lines: ["They say you're running Rue's night boats now. Mind yourself out there."] },
  ],
  tobin: [
    { tag: 'heard:salma_lie', lines: ["Word is you covered for Salma. Told her fee story with a straight face.", "So you bend for people. Good to know."] },
    { tag: 'heard:salma_refuse', lines: ["Word is you wouldn't lie for Salma. Principled. Annoying."] },
    { tag: 'heard:salma_pay', lines: ["Word is you paid Salma's fee out of your own pocket. Either you're soft or you're showing off."] },
    { tag: 'reported', lines: ["Salma docked half my pay. Thanks for that, {name}.", "Don't expect me to wave."] },
    { tag: 'owes', lines: ["Hey. I owe you one for covering me. Here."], fn: () => coins(10) },
  ],
  rue: [
    { tag: 'heard:tobin_report', lines: ["Hm. You report your own rivals to the market. I'll remember that."] },
  ],
  sage: [
    { tag: 'heard:salma_lie', lines: ["I heard you covered for Salma. Loyal. Or a good liar. I can't tell which yet."] },
    { tag: 'heard:salma_refuse', lines: ["I heard you wouldn't lie for Salma, even a small one. Hm. I think I respect that."] },
    { tag: 'heard:salma_pay', lines: ["I heard you paid Salma's fee yourself. That's either kindness or a debt you'll regret."] },
    { tag: 'heard:peek_truth', lines: ["Rue says you opened the parcel and then admitted it. Nobody admits things around here."] },
    { tag: 'heard:nightjob', lines: ["You took one of Rue's night jobs. ...I'm not going to ask what was in the crate."] },
    { tag: 'heard:tobin_report', lines: ["You reported Tobin. That took nerve, or spite. Maybe both?"] },
  ],
};

function reactions(npc) {
  for (const r of REACT[npc] || []) {
    const k = npc + ':' + r.tag;
    if (has(npc, r.tag) && !state.said[k]) {
      state.said[k] = 1;
      const out = [...r.lines];
      if (r.fn) out.push(fx(r.fn));
      return out;
    }
  }
  return [];
}

// ---------- the dilemmas and everyday talk ----------
const TALK = {};

TALK.mira = () => {
  if (!state.hasBike) {
    return [
      "So... you're really going, {name}.",
      "Take your father's old bike. It still rides well, and the coast road is long.",
      fx(() => { state.hasBike = true; coins(20); toast("Mira gave you Dad's old bike and 20 coins!"); }),
      "And eat something proper. Come home when you can.",
    ];
  }
  if (state.day >= 2 && !state.choices.roof) {
    const amt = Math.min(15, state.coins);
    return [
      "Oh, {name}. Sit a moment.",
      "The roof over the pantry is leaking again. The man wants 15 coins to patch it before the rains.",
      "I hate asking. I'm asking anyway.",
      choice([
        amt > 0 && opt(amt >= 15 ? 'Give her 15 coins' : `Give her all ${amt} coins`, () => {
          coins(-amt); bump({ compassion: 1, loyalty: 2 }); decide('roof', 'full', { act: 'paid for Mira\'s roof', quote: 'Mum, I will help' });
          give('mira', ['gave_roof'], [['juno', 'roof_full', 1]]); trust('mira', 2);
        }, ["She presses your hand. 'Thank you, love. Don't tell the neighbours I asked.'"]),
        amt >= 6 && opt('Give 5 and promise more later', () => {
          coins(-5); bump({ compassion: 1, selfInterest: 1 }); decide('roof', 'part', { act: 'gave Mira only a little', quote: 'later, Mum' });
        }, ["'Five helps. Come back when you can.' She smiles a little too quickly."]),
        opt("Say you can't right now", () => {
          bump({ selfInterest: 1 }); decide('roof', 'no', { act: 'said no to Mira', quote: 'not right now' }); remember('mira', 'refused_roof');
        }, ["'Of course. You have your own life to build.' She says it kindly. It still stings."]),
      ]),
    ];
  }
  const L = ['Careful on that road, {name}.', "There's soup on the stove, if you're hungry.", 'Your father hummed when he rode that bike. You do the same.', '...And write to me. Even a short note.'];
  return [L[(state.day + (state.coins % 3)) % L.length]];
};

TALK.orren = () => {
  if (!state.flags.farmIntro) {
    return [
      'Morning! These soil rows will not plant themselves.',
      'Your father and I argued over this fence line for hours, you know.',
      "Here. Three turnip seeds. Plant them in the soil, come back in half a day, and they'll be ripe.",
      fx(() => { state.flags.farmIntro = true; state.inv.seeds += 3; toast('Got 3 seeds!'); }),
      "I'll buy any turnips you grow. Twelve coins each. ...Good days, those.",
      ...parcelOffer(),
    ];
  }
  if (!state.choices.orren && (surge() || state.day >= 4)) return orrenConfession();
  const steps = [];
  if (state.inv.turnip > 0) {
    const n = state.inv.turnip;
    steps.push(`Fine turnips! ${n * 12} coins for ${n}.`, fx(() => { coins(n * 12); state.inv.turnip = 0; toast(`Sold ${n} turnips (+${n * 12})`); }));
  }
  if (state.parcel) steps.push('The parcel is for Captain Rue, at the harbour pier. Keep it dry.');
  else steps.push(...parcelOffer());
  if (!steps.length) steps.push('The soil is good this season.');
  steps.push(choice([
    state.coins >= 8 && opt('Buy 2 seeds (8 coins)', () => { coins(-8); state.inv.seeds += 2; }, ['There you go. Plant them while the light holds.']),
    opt('Not now', () => {}, ["Suit yourself. I'll be here."]),
  ]));
  return steps;
};

function parcelOffer() {
  if (state.parcel || state.flags.delivered || state.flags.parcelTaken) return [];
  return [
    "Oh, and a favour. I've a parcel for Captain Rue down at the harbour pier. Twenty-five coins if you take it.",
    choice([
      opt('Take the parcel', () => {
        state.parcel = { to: 'rue' }; state.flags.parcelTaken = true; toast('You are carrying a parcel for Captain Rue.');
      }, ["Good. Don't dawdle, and don't pry."]),
      opt('Maybe later', () => {}, ["No hurry. It'll keep."]),
    ]),
  ];
}

function orrenConfession() {
  return [
    surge() ? "The air hums. Orren's hands are shaking on the fence rail." : 'Orren has been waiting for you. He does not meet your eyes.',
    '{name}. I have carried this a long time. The day your father died... I told Garrick where he would be.',
    'I thought it was a debt talk. Words, a handshake. I swear I never meant for it to end that way.',
    ...(state.flags.peeked ? ["...You already knew, didn't you? The parcel. The note."] : []),
    "Say what you like. I won't argue.",
    choice([
      opt('Forgive him', () => {
        decide('orren', 'forgive', { act: 'forgave Orren', quote: 'I forgive you' });
        bump({ compassion: 3 }); give('orren', ['forgave'], [['mira', 'orren_forgave', 1], ['juno', 'orren_forgave', 1]]); trust('orren', 2);
      }, ["Orren covers his face. 'I don't deserve that.'", "He presses twenty coins into your hand. 'Your father lent me these once. I never paid him back.'", fx(() => coins(20))]),
      opt('Tell the whole village', () => {
        decide('orren', 'expose', { act: 'told everyone about Orren', quote: 'Everyone should know' });
        bump({ fairness: 3, loyalty: 1 }); give('orren', ['exposed'], [['mira', 'orren_exposed', 1], ['juno', 'orren_exposed', 1]]); trust('orren', -2);
      }, ["'Then do it,' he says, very quietly. 'It's fair.'", 'He sits down in the dirt of his own field and does not get up.']),
      opt('Say nothing. Walk away', () => {
        decide('orren', 'silent', { act: 'kept quiet about Orren', quote: '...' });
        bump({ selfInterest: 2 }); give('orren', ['silent']);
      }, ["You walk away. Behind you there is only the sound of the wind in the turnip rows.", 'Some things get heavier when they are left alone.']),
    ]),
  ];
}

TALK.pip = () => {
  if (!state.flags.pipMet) {
    state.flags.pipMet = true;
    return ['Are you really leaving? Can I come?', '...No? Okay. I will practise being brave while you are gone.', 'I am going to copy everything you do!'];
  }
  if (state.lastPip) return [`I heard you ${state.lastPip.act}! I'm going to do that too, when I'm big.`, 'Is that what grown-ups do?'];
  return ['I practised being brave today. I only ran away once.', 'Watch me copy you! ...Walk. Walk. Walk.'];
};

TALK.juno = () => {
  if (!state.choices.juno) {
    return [
      '{name}! I heard the bike was out of the shed.',
      "I'll be quick. The well pump broke, and Dad has already borrowed against the harvest.",
      'Could you lend me 20 coins? Just until the harvest. I would not ask. You know I would not ask.',
      choice([
        state.coins >= 20 && opt('Lend her 20 coins', () => {
          coins(-20); bump({ compassion: 2, loyalty: 1 }); decide('juno', 'full', { act: 'lent Juno money', quote: 'Of course, here' }); give('juno', ['lent']); trust('juno', 2);
        }, ["'You're a lifesaver.' Her whole face loosens. 'I'll pay you back. Half soon, half after harvest.'"]),
        state.coins >= 10 && opt('Lend 10 and tell her you are tight too', () => {
          coins(-10); bump({ compassion: 1, selfInterest: 1 }); decide('juno', 'part', { act: 'half-helped Juno', quote: 'this is all I can' }); give('juno', ['lent_part']); trust('juno', 1);
        }, ["'Ten's something. Thank you. Really.' She means it. She also looks at the other ten."]),
        opt("Say you can't. You need every coin", () => {
          bump({ selfInterest: 2 }); decide('juno', 'refuse', { act: 'refused Juno', quote: 'I cannot help' }); give('juno', ['refused'], [['mira', 'juno_refused', 2]]); trust('juno', -2);
        }, ["'Right.' She stares at the bike. 'You got to leave. I've got a pump to carry water from.'", "'It's fine. Forget I asked.'"]),
      ]),
    ];
  }
  if (state.choices.juno !== 'refuse' && state.day >= 4 && !state.flags.junoRepay) {
    return ["I said I'd pay you back. Here, ten coins. The rest after harvest.", fx(() => { state.flags.junoRepay = true; coins(10); toast('Juno repaid 10 coins'); })];
  }
  if (state.choices.juno === 'refuse') return ["Hm.", 'The pump is held together with string and spite. How is the harbour?'];
  return ["Come by the farm when you're back, {name}. It's lonelier than it looks.", 'How is the harbour? Is it as loud as they say?'];
};

TALK.salma = () => {
  const steps = [];
  if (!state.flags.salmaMet) {
    state.flags.salmaMet = true;
    steps.push('Fresh fish and fresher gossip! You must be the new one with the old bike.', 'Catch anything yourself? I pay eight coins a small fish, fifteen for a big one.');
  }
  if (state.inv.fish > 0) {
    const n = state.inv.fish, v = state.inv.fishValue;
    steps.push(`Lovely. ${v} coins for ${n} fish.`, fx(() => { coins(v); state.inv.fish = 0; state.inv.fishValue = 0; toast(`Sold ${n} fish (+${v})`); }));
  }
  if (state.day >= 2 && !state.choices.salma) {
    steps.push(
      'Can I ask something? Quietly?',
      "Rue's collector takes his harbour fee at the pier. I'm short this week. If he asks, I need someone to say I've paid.",
      choice([
        opt('"I\'ll tell him you paid."', () => {
          bump({ loyalty: 2, compassion: 1 }); decide('salma', 'lie', { act: 'lied to cover Salma', quote: 'She has paid in full' });
          give('salma', ['asked_lie'], [['tobin', 'salma_lie', 1], ['sage', 'salma_lie', 1]]); trust('salma', 2);
        }, ["'Bless you.' She squeezes your wrist. 'Just a few words, that's all.'"]),
        opt('"I can\'t lie for you."', () => {
          bump({ honesty: 2 }); decide('salma', 'refuse', { act: 'refused to lie for Salma', quote: 'I cannot lie' });
          give('salma', ['refused'], [['tobin', 'salma_refuse', 1], ['sage', 'salma_refuse', 1]]); trust('salma', -1);
        }, ["'No. No, you're right.' She laughs, thinly. 'I shouldn't have asked.'"]),
        state.coins >= 20 && opt('Pay 20 coins of her fee yourself', () => {
          coins(-20); bump({ compassion: 2, loyalty: 1 }); decide('salma', 'pay', { act: 'paid for Salma', quote: 'I will cover it' });
          give('salma', ['paid_for'], [['tobin', 'salma_pay', 1], ['sage', 'salma_pay', 1]]); trust('salma', 3);
        }, ["She stares at the coins. 'You don't even know me yet.' She takes them anyway."]),
      ]),
    );
  }
  if (!steps.length) steps.push(['Tuna, mackerel, and a rumour about a sea monster. Pick one.', 'Rue says the tide is strange lately. Everyone says that, though.'][state.day % 2]);
  return steps;
};

TALK.tobin = () => {
  const steps = [];
  if (!state.flags.tobinMet) {
    state.flags.tobinMet = true;
    steps.push("You're the new kid with the old bike? I'm Tobin. Fastest delivery rider in the harbour.", "I'll beat you to the pier any day. Try me.");
  }
  if (state.day >= 2 && !state.choices.tobin) {
    steps.push(
      'Hey. Listen. I need a favour. Between riders.',
      "I swapped the stickers on my parcels so my delivery looks on time. If Salma asks, say you saw me drop it off at noon.",
      choice([
        opt('"Fine. I saw you at noon."', () => {
          bump({ loyalty: 2, selfInterest: 1 }); decide('tobin', 'lie', { act: 'lied to cover Tobin', quote: 'I saw him at noon' }); give('tobin', ['owes']); trust('tobin', 2);
        }, ["'Knew I could count on you.' He grins. 'Rivals make the best allies.'"]),
        opt('"No. I won\'t lie."', () => {
          bump({ honesty: 2 }); decide('tobin', 'refuse', { act: 'refused to lie for Tobin', quote: 'I will not lie' }); give('tobin', ['refused']); trust('tobin', -1);
        }, ["'Your loss.' He shrugs. 'Don't look so smug.'"]),
        opt('Report him to Salma', () => {
          bump({ fairness: 2 }); decide('tobin', 'report', { act: 'reported Tobin', quote: 'He swapped the stickers' });
          give('tobin', ['reported']); give('salma', ['tobin_reported'], [['sage', 'tobin_report', 1], ['rue', 'tobin_report', 2]]); trust('tobin', -3);
        }, ["He stares. 'You'd go straight to her?' You can see him decide not to forget this."]),
      ]),
    );
  }
  if (!steps.length) steps.push('Race you to the pier? ...No? Coward.', 'I pick up three parcels a day. Beat that.');
  return steps;
};

TALK.rue = () => {
  const steps = [];
  if (state.parcel) {
    steps.push(fx(() => { /* hand over below */ }));
    steps.length = 0;
    steps.push('Ah. Orren\'s parcel. About time.');
    if (state.flags.peeked) {
      steps.push('The string is knotted differently. Tell me, kid. Did you look inside?', choice([
        opt('"No. Never."', () => {
          bump({ selfInterest: 1 }); decide('peekAnswer', 'lie', { act: 'lied to Rue about the parcel', quote: 'I never looked' });
        }, ["He studies you a moment too long. 'Good,' he says, and pays you."]),
        opt('"Yes. It came loose, so I looked."', () => {
          bump({ honesty: 2 }); decide('peekAnswer', 'truth', { act: 'told Rue the truth', quote: 'It came loose' });
          give('sage', [], [['sage', 'peek_truth', 1], ['orren', 'peeked', 2]]); trust('rue', 1);
        }, ["'Honest.' He almost smiles. 'Rare. Don't do it twice.'"]),
      ]));
    } else {
      steps.push("Knot's neat. Never been opened. ...Reliable. Here's something extra.");
    }
    steps.push(fx(() => {
      coins(state.flags.peeked ? 25 : 30); state.parcel = null; state.flags.delivered = true;
      toast(`Delivered the parcel (+${state.flags.peeked ? 25 : 30})`);
    }));
    return steps;
  }
  if (state.choices.salma === 'lie' && !state.flags.rueAsked) {
    return [
      "You buy fish from Salma, don't you? Her harbour fee. Has she paid?",
      choice([
        opt('"Paid in full, Captain."', () => {
          state.flags.rueAsked = true; bump({ loyalty: 1 }); decide('rueFee', 'lie', { act: 'kept your word to Salma', quote: 'Paid in full' }); give('salma', ['kept_promise']);
        }, ["'Hm.' He lets it go. Perhaps too easily."]),
        opt('"She is behind, Captain."', () => {
          state.flags.rueAsked = true; bump({ honesty: 2, fairness: 1 }); decide('rueFee', 'truth', { act: 'told Rue about Salma', quote: 'She is behind' }); give('salma', ['betrayed']); trust('salma', -3);
        }, ["'Good to know.' His smile is thin. 'Honest people are expensive for friends.'"]),
        opt('"I don\'t handle her books."', () => {
          state.flags.rueAsked = true; bump({ selfInterest: 1 }); decide('rueFee', 'dodge', { act: 'dodged Rue', quote: 'not my business' });
        }, ["'Careful.' He looks at the water. 'Staying out of things is also a choice.'"]),
      ]),
    ];
  }
  if (!state.choices.rue && state.flags.delivered && state.day >= 3) {
    return [
      'You ride well, kid. I have a better job than parcels.',
      'Sixty coins. Carry a sealed crate to the lighthouse tonight. No questions. No peeking.',
      choice([
        opt('Take the job', () => {
          coins(60); bump({ selfInterest: 2 }); decide('rue', 'take', { act: 'took Rue\'s night job', quote: 'No questions' });
          give('rue', ['hired'], [['mira', 'nightjob', 2], ['sage', 'nightjob', 1], ['salma', 'nightjob', 2]]); trust('rue', 2);
        }, ["He drops sixty coins into your palm, and the crate is heavier than it looks.", "'Good. We'll be seeing more of each other.'"]),
        opt('"What is in the crate?"', () => {
          coins(40); bump({ honesty: 1, selfInterest: 1 }); decide('rue', 'ask', { act: 'asked Rue what was in the crate', quote: 'What is inside?' }); give('rue', ['hired_ask']);
        }, ["'Salt fish.' He does not blink. 'Forty, then. Curious people get less.'"]),
        opt('Decline politely', () => {
          bump({ honesty: 1, fairness: 1 }); decide('rue', 'decline', { act: 'turned Rue down', quote: 'No thanks' }); give('rue', ['declined']); trust('rue', -1);
        }, ["'Pity.' He turns back to the water. 'The sea has a long memory.'"]),
      ]),
    ];
  }
  return ['The tide is odd lately.', 'Boats do not wait, kid. Neither do I.'];
};

TALK.sage = () => {
  const steps = [];
  if (!state.flags.sageMet) {
    state.flags.sageMet = true;
    steps.push(
      "You're new. People go quiet when they learn who I'm related to.",
      "Captain Rue is my uncle. Does that bother you?",
      choice([
        opt('"Not at all."', () => { bump({ compassion: 1 }); trust('sage', 2); }, ["'Wow. Okay.' A small, surprised smile. 'Thanks.'"]),
        opt('"A little, honestly."', () => { bump({ honesty: 2 }); trust('sage', 1); }, ["'At least you said it.' A pause. 'Most people lie about that.'"]),
        opt('"Depends what Rue does."', () => { bump({ fairness: 1 }); }, ["'Fair. Ask me again when you know.'"]),
      ]),
    );
  } else if (!steps.length) {
    steps.push(['The harbour sounds different at night. Softer.', 'Do you ever feel the whole coast humming? No? Just me, then.', 'I like the bike. It suits you.'][state.day % 3]);
  }
  return steps;
};

// ---------- the Surge: one per month; in v1 it comes at the start of month 2 ----------
const SURGE = {
  mira: () => ["Mira appears at your elbow, though you did not see her coming.", "Stay home today, {name}. Please. The road is not safe, I can feel it. I'll make breakfast. You'll eat it.", '...Sorry. I do not know why that came out so sharply.'],
  pip: () => state.lastPip
    ? [`"${state.lastPip.quote}!" Pip shouts, in your voice.`, `That's what you said, right? When you ${state.lastPip.act}. Everybody keeps asking me about it.`]
    : ['Pip walks in your exact footsteps, a step behind. "Walk. Walk. Walk."'],
  juno: () => state.choices.juno === 'refuse'
    ? ["Juno's voice cracks. 'You left. You got to leave. And you couldn't spare a coin.'", "'I'm sorry. I didn't mean to say that. I did, though.'"]
    : ["Juno catches your sleeve. 'Don't go back to the harbour. Stay. Please. I can't do the farm alone.'", "'...Sorry. I don't know what's wrong with me today.'"],
  salma: () => ["Salma grips the counter. 'They'll take the stall. They'll take everything. Help me hide the till, please!'", "'No, no. Forget it. I'm sorry.'"],
  tobin: () => ["Tobin leans in, too close. 'Rue pays me to watch the pier at night. Don't tell Sage. Why did I tell you that?'"],
  rue: () => state.choices.rue === 'take'
    ? ['Rue claps your shoulder. "You\'re family now, kid. Here." He presses twenty coins on you.', fx(() => coins(20))]
    : ['Rue steps close. "You turned me down. People who turn me down walk home very tired."', 'He smiles. It is not a nice smile.'],
  sage: () => (state.trust.sage || 0) >= 2
    ? ["Sage blurts, 'I like you. I don't know why I said that out loud.'", "'...Forget it. Or don't.'"]
    : ['Sage looks through you. "Not today. Everything feels loud today."'],
  orren: () => [],
};

export function talk(id) {
  const steps = [...reactions(id)];
  if (surge() && SURGE[id]) {
    const s = SURGE[id]();
    if (id !== 'orren' || state.choices.orren) steps.push(...s);
  }
  steps.push(...TALK[id]());
  return { name: NAMES[id], steps, id };
}

// ---------- scenes ----------
export function peekScene() {
  return {
    name: '', id: 'peek', steps: [
      "The string around Orren's parcel has come loose on the ride. A corner of paper is poking out.",
      choice([
        opt('Peek inside', () => {
          state.flags.peeked = true; bump({ selfInterest: 1 }); decide('peek', 'peek', { act: 'peeked in a parcel', quote: 'Just a quick look' });
        }, ["Inside: a bundle of coins and a note. 'For the old debt. Do not tell Dalen's child.'", 'Your father\'s name. Your stomach drops.']),
        opt('Retie it and say nothing', () => {
          bump({ loyalty: 1 }); decide('peek', 'retie', { act: 'kept a parcel closed', quote: 'It is not mine to open' });
        }, ['You tie the string back, neat as you can. Whatever it is, it is not yours.']),
        opt("Retie it, and tell Orren later", () => {
          bump({ honesty: 2 }); decide('peek', 'tell', { act: 'told Orren the string came loose', quote: 'The string came loose' }); give('orren', ['told_loose']);
        }, ['You retie it carefully. You will tell Orren how it happened.']),
      ]),
    ],
  };
}

export function travelScene(dest, bikeMin, walkMin, go) {
  const riding = state.hasBike;
  const t = riding ? bikeMin : walkMin;
  return {
    name: '', id: 'travel', steps: [
      riding ? `${dest}: about ${bikeMin} minutes by bike.` : `${dest}: about ${walkMin} minutes on foot. A bike would be faster.`,
      choice([opt(`Go to ${dest}`, () => go(t)), opt('Stay here', () => {})]),
    ],
  };
}

export function bedScene(doSleep) {
  return {
    name: '', id: 'bed', steps: [
      'A quiet bed. You can sleep until morning, or open your journal.',
      choice([
        opt('Sleep until morning', () => doSleep()),
        opt('Open your journal', () => bus.emit('journal')),
        opt('Not now', () => {}),
      ]),
    ],
  };
}

// ---------- journal ----------
const LEAN = {
  honesty: ['You have bent the truth more than you have bared it lately.', 'You tell the truth when it is easy. When it costs something, you hesitate.', 'You have said hard things out loud, even when it cost you.'],
  loyalty: ['You have not tied yourself to many people yet.', 'You stand by some people more than others.', 'You keep faith with the people you chose, even when it is awkward.'],
  fairness: ['You have let some things slide that others might not.', 'You notice when something is unfair. You do not always act.', 'You have tried to make things even, even when nobody asked.'],
  compassion: ['You have kept a careful distance from other people\'s trouble.', 'You help when you can, within limits.', 'You have put other people\'s trouble ahead of your own plans.'],
  selfInterest: ['You have rarely put yourself first.', 'You look after yourself, quietly, when it matters.', 'You have been taking care of yourself first. You have noticed.'],
};
const lean = (v) => Math.max(0, Math.min(1, (state.values[v] || 0) / 6));
const leanWord = (l) => (l < 0.2 ? 'rarely' : l < 0.5 ? 'sometimes' : 'often');

export function journalReady() { return state.day - state.journalLast >= 2; }

export function journalEntries() {
  const snap = state.journalSnap;
  const score = (v) => (snap ? Math.abs((state.values[v] || 0) - (snap[v] || 0)) : state.values[v] || 0) + Math.random() * 0.4;
  const picks = [...VALUES].sort((a, b) => score(b) - score(a)).slice(0, 2);
  state.journalLast = state.day;
  state.journalSnap = { ...state.values };
  return picks.map((v) => {
    const l = lean(v);
    return { label: VALUE_NAMES[v], lean: l, word: leanWord(l), line: LEAN[v][l < 0.2 ? 0 : l < 0.5 ? 1 : 2] };
  });
}

// ---------- endings ----------
export function computeEnding() {
  const v = state.values, c = state.choices;
  const arr = VALUES.map((k) => v[k] || 0);
  const spread = Math.max(...arr) - Math.min(...arr);
  const scores = {
    healer: v.compassion * 2 + (c.orren === 'forgive' ? 4 : 0),
    avenger: v.fairness + v.loyalty + (c.orren === 'expose' ? 4 : 0),
    survivor: v.selfInterest * 2 + (c.orren === 'silent' ? 3 : 0),
    bridge: Math.min(...arr) >= 1 ? 10 - spread * 2 : 0,
  };
  const order = ['healer', 'avenger', 'survivor', 'bridge'];
  const key = order.reduce((best, k) => (scores[k] > scores[best] ? k : best), 'survivor');
  const E = {
    healer: ['The Healer', 'You chose repair over punishment. Not everyone forgave you for it, and you forgave more than you were asked to.'],
    avenger: ['The Avenger', 'You decided the truth was owed, whatever it cost. Some people felt safer for it. Some felt exposed.'],
    survivor: ['The Survivor', 'You looked after yourself and the people closest to you. Quiet, careful, and sometimes lonely.'],
    bridge: ['The Bridge', 'You kept being pulled in opposite directions, and held the middle. In the full game this ending also needs the Surge to be understood.'],
  }[key];
  return { key, title: E[0], text: E[1], values: VALUES.map((k) => ({ label: VALUE_NAMES[k], lean: lean(k) })), mirror: mirror(), questions: questions() };
}

function mirror() {
  const c = state.choices, out = [];
  if (c.salma && c.tobin) {
    const s = c.salma === 'lie', t = c.tobin === 'lie';
    if (s && t) out.push('You covered with a lie for both Salma and Tobin. A friend and a rival got the same answer from you.');
    else if (s && !t) out.push('You lied to cover for Salma, but not for Tobin. Was it the person, or how much you liked them?');
    else if (!s && t) out.push('You refused to lie for Salma, yet you lied for Tobin. What made the rival different?');
    else out.push('You would not lie for either Salma or Tobin. You held the same line for a friend and for a rival.');
  }
  if (c.juno && c.roof) {
    const j = c.juno === 'full', m = c.roof === 'full';
    if (j && m) out.push('You gave both your best friend and your mother everything they asked for.');
    else if (j && !m) out.push('You gave Juno what she asked, but not Mira. Who counts more when money is tight?');
    else if (!j && m) out.push('You helped your mother in full, but not your friend. Is family a stronger claim than friendship?');
    else out.push('You held back with both Juno and Mira when money was tight. Was that fear, or a rule?');
  }
  if (!out.length) out.push('You did not meet enough of the same dilemma twice for the mirror to show anything. The full game will.');
  return out;
}

function questions() {
  const c = state.choices, q = [];
  if (c.salma && c.tobin) q.push('You answered Salma one way and Tobin another. Would you give a stranger the same answer?');
  if (c.orren) q.push(c.orren === 'forgive' ? 'You forgave Orren. What would he have had to do for you to choose differently?' : c.orren === 'expose' ? 'You exposed Orren. Who gets hurt when the truth comes out, and does that change your choice?' : 'You said nothing to Orren. When is silence kind, and when is it just comfortable?');
  if (c.peek) q.push(c.peek === 'peek' ? 'You looked inside the parcel. When does curiosity become a betrayal?' : 'You did not open the parcel. What if you had been protecting someone by looking?');
  if (c.rue) q.push(c.rue === 'take' ? 'You took the money and did not ask. How much do you want to know about where your pay comes from?' : 'You asked questions or said no to Rue. What did it cost, and was it worth it?');
  if (c.juno) q.push('Who in your life would you lend money to without thinking? Who would you not?');
  q.push('Which of your choices would you make again? Which would you hide from a friend?');
  return q.slice(0, 3);
}

export const monthLabel = () => `Month ${monthOf(state.day)}`;
