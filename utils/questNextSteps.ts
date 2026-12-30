/** Read-only guidance: these functions never spend items or grant quest credit. */
export interface QuestConversation {
  npcId:
    | 'mum_kitchen'
    | 'village_elder'
    | 'old_woman_knitting'
    | 'shopkeeper'
    | 'witch'
    | 'eugene_night'
    | 'shella';
  kind: 'talk' | 'delivery';
  label: string;
  topic: string;
}
export interface QuestNextStep {
  action: string;
  where: string;
  details: string[];
  conversation?: QuestConversation;
}
export interface CookingGuideState {
  teaComplete: boolean;
  lessons?: string[];
  recipes: Array<{ name: string; timesCooked: number; mastered: boolean; missing: string[] }>;
}
export function cookingNextStep(state: CookingGuideState): QuestNextStep {
  if (!state.teaComplete)
    return {
      action: 'Make your first cup of tea',
      where: 'Mum’s fireplace — click the kettle',
      details: [
        'Stand by the glowing fireplace and press Cook here, then choose Tea and Cook. You can also use Make Tea at the Fireplace.',
        'Mum supplies missing ingredients for one practice cup after you ask her to teach you. The tea goes into your bag.',
      ],
    };
  const lessons = state.lessons?.length
    ? [`Ask Mum now for ${state.lessons.join(', ')}. You keep your progress if you switch.`]
    : [];
  const recipe = state.recipes.find((r) => !r.mastered);
  if (!recipe)
    return {
      action: 'Ask Mum for your next recipe',
      conversation: {
        npcId: 'mum_kitchen',
        kind: 'talk',
        label: 'Ask for your next cooking lesson',
        topic: 'Ask Mum to teach you to cook.',
      },
      where: 'Mum’s kitchen',
      details: [
        'Try a first recipe in any subject. Make it three times to unlock the next lesson in that subject.',
        ...lessons,
      ],
    };
  return {
    action: recipe.missing.length ? `Gather ingredients for ${recipe.name}` : `Cook ${recipe.name}`,
    where: 'By a fire → Recipe book → All Recipes',
    details: [
      'Cook beside a fire: Mum’s fireplace, or a campfire you buy at the general store and place outdoors.',
      `${recipe.name}: ${recipe.timesCooked}/3 successful cooks towards mastery.`,
      ...(recipe.missing.length
        ? [`Still needed for one cook: ${recipe.missing.join(', ')}.`]
        : ['You have the ingredients for one cook.']),
      ...lessons,
    ],
  };
}
export interface GardenGuideState {
  offered: boolean;
  season: string;
  task: 'spring' | 'summer' | 'autumn' | null;
  completed: string[];
  cropCount: number;
  honeyCount: number;
}
export function gardeningNextStep(s: GardenGuideState): QuestNextStep {
  const progress = `Seasons finished: ${s.completed.length}/3${s.completed.length ? ` (${s.completed.join(', ')})` : ''}.`;
  if (s.offered)
    return {
      action: 'Accept Elias’s gardening offer',
      conversation: {
        npcId: 'village_elder',
        kind: 'talk',
        label: 'Help with the kitchen garden',
        topic: 'Tell Elias you would like to help with the kitchen garden.',
      },
      where: 'Elias in the village',
      details: ['Ask about helping with the garden whenever you are ready.'],
    };
  if (s.task && !s.completed.includes(s.task)) {
    const honey = s.task === 'autumn';
    const count = honey ? s.honeyCount : s.cropCount;
    return {
      conversation:
        count > 0
          ? {
              npcId: 'village_elder',
              kind: 'delivery',
              label: `Bring Elias ${honey ? '1 Honey' : '1 crop'}`,
              topic: 'Ask how the gardening is going, then choose the delivery response.',
            }
          : honey
            ? {
                npcId: 'village_elder',
                kind: 'talk',
                label: 'Ask where to find honey',
                topic: 'Ask for foraging wisdom, then ask about honey.',
              }
            : undefined,
      action:
        count > 0
          ? `Deliver ${honey ? '1 Honey' : '1 crop'} to Elias`
          : honey
            ? 'Find honey for Elias'
            : 'Grow a crop for Elias',
      where:
        count > 0
          ? 'Elias in the village'
          : honey
            ? 'Ask Elias about the autumn task'
            : 'The village garden',
      details: [
        progress,
        `${s.task} delivery: ${Math.min(count, 1)}/1 ${honey ? 'Honey' : 'crop'} in your bag.`,
        count > 0
          ? 'Speak to Elias and choose the crop delivery response. Carrying the item alone does not finish the task.'
          : honey
            ? 'Elias can explain where to get honey. Bring it back through his gardening dialogue.'
            : 'Plant seeds in tilled soil, water them and harvest when ready. Elias accepts one crop from your bag.',
        ...(s.task !== s.season
          ? [
              `Your ${s.task} task is still active. You can deliver an item already in your bag even though it is now ${s.season}.`,
            ]
          : []),
      ],
    };
  }
  if (s.season === 'winter' || s.completed.includes(s.season))
    return {
      action: 'Try another activity while the seasons turn',
      where: 'Journal → Things to try',
      details: [
        progress,
        s.season === 'winter'
          ? 'Elias has no new winter task. Return in an unfinished growing season.'
          : `You have finished ${s.season}. Return to Elias in an unfinished season.`,
        'Your completed seasonal tasks stay saved.',
      ],
    };
  return {
    action: 'Ask Elias for this season’s task',
    conversation: {
      npcId: 'village_elder',
      kind: 'talk',
      label: 'Ask about this season’s garden task',
      topic: 'Ask Elias how the gardening is going.',
    },
    where: 'Elias in the village',
    details: [
      progress,
      `It is ${s.season}. Ask how the garden is coming along to get your next task. Seeds are given once per season’s task.`,
    ],
  };
}
export interface ChoresGuideState {
  done: boolean;
  cobwebsRemaining: number;
  teaDelivered: boolean;
  cookiesDelivered: boolean;
  teaCount: number;
  cookiesCount: number;
  cookiesUnlocked: boolean;
}
export function altheaNextStep(s: ChoresGuideState): QuestNextStep {
  const details = [
    `Cobwebs cleaned: ${5 - s.cobwebsRemaining}/5.`,
    s.teaDelivered
      ? 'Tea: delivered.'
      : `Tea: ${Math.min(s.teaCount, 1)}/1 in your bag; not yet delivered.`,
    s.cookiesDelivered
      ? 'Cookies: delivered.'
      : `Cookies: ${Math.min(s.cookiesCount, 1)}/1 in your bag; not yet delivered.`,
  ];
  if (s.done)
    return {
      action: 'Return to Althea to hear her story',
      conversation: {
        npcId: 'old_woman_knitting',
        kind: 'talk',
        label: 'Althea’s story is ready',
        topic: 'Speak to Althea now that her chores are done.',
      },
      where: 'Althea’s cottage in the village',
      details,
    };
  if ((!s.teaDelivered && s.teaCount > 0) || (!s.cookiesDelivered && s.cookiesCount > 0))
    return {
      conversation: {
        npcId: 'old_woman_knitting',
        kind: 'delivery',
        label: `Bring Althea your ${!s.teaDelivered && s.teaCount > 0 ? 'tea' : 'cookies'}`,
        topic: 'Use her chores dialogue to hand it over, or give her the requested item.',
      },
      action: `Give Althea your ${!s.teaDelivered && s.teaCount > 0 ? 'tea' : 'cookies'}`,
      where: 'Althea’s cottage in the village',
      details: [
        ...details,
        'Use her chores dialogue to hand it over, or give her the requested item. Carrying it alone does not finish the chore.',
      ],
    };
  if (s.cobwebsRemaining > 0)
    return {
      action: 'Dust Althea’s cobwebs',
      where: 'Inside Althea’s cottage',
      details: [
        ...details,
        'Equip the feather duster Althea gave you, then select a cobweb. You can bring the food before or after cleaning.',
      ],
    };
  if (!s.teaDelivered)
    return { action: 'Make tea for Althea', where: 'Mum’s fireplace → Recipe book → Tea', details };
  return {
    conversation: s.cookiesUnlocked
      ? undefined
      : {
          npcId: 'mum_kitchen',
          kind: 'talk',
          label: 'Ask about learning cookies',
          topic:
            'After your first cup of tea, ask Mum about baking. You can learn chocolate cookies straight away.',
        },
    action: s.cookiesUnlocked ? 'Bake cookies for Althea' : 'Ask Mum about learning cookies',
    where: s.cookiesUnlocked ? 'By a fire → Recipe book → Baking' : 'Mum’s kitchen',
    details: [
      ...details,
      s.cookiesUnlocked
        ? 'Choose Chocolate Cookies, gather the listed ingredients and cook. Bring one back to Althea.'
        : 'Ask Mum about baking and choose Chocolate cookies. You can leave another lesson unfinished and come back to it later.',
    ],
  };
}

function conversationStep(
  npcId: QuestConversation['npcId'],
  action: string,
  where: string,
  topic: string,
  kind: QuestConversation['kind'] = 'talk'
): QuestNextStep {
  return { action, where, details: [topic], conversation: { npcId, kind, label: action, topic } };
}

interface PicnicState {
  blanket: boolean;
  basket: boolean;
  piles: number;
  meals: number;
  capacity: number;
}

export function picnicNextStep(stage: string, s: PicnicState): QuestNextStep | undefined {
  const fox = 'Outside the village shop';
  const kitchen = 'Mum’s kitchen';
  const shed = 'Seed shed in the common kitchen garden';
  switch (stage) {
    case 'active':
      return {
        action: 'Find a picnic blanket',
        where: kitchen,
        details: ['Mum might know where to look.'],
      };
    case 'ask_mum_blanket':
      return conversationStep(
        'mum_kitchen',
        'Ask Mum about a blanket',
        kitchen,
        'Tell Mum about Mr Fox’s picnic.'
      );
    case 'shed_cleaning':
      return {
        action: `Tidy the shed · ${s.piles} ${s.piles === 1 ? 'pile' : 'piles'} left`,
        where: shed,
        details: ['Clear every pile to uncover the picnic blanket.'],
      };
    case 'blanket_obtained':
      return s.blanket
        ? conversationStep(
            'shopkeeper',
            'Give Mr Fox the blanket',
            fox,
            'Talk to Mr Fox with the blanket in your bag.',
            'delivery'
          )
        : {
            action: 'Find the picnic blanket',
            where: shed,
            details: ['The blanket needs to be in your bag.'],
          };
    case 'cooking_problem':
      return conversationStep(
        'shopkeeper',
        'Offer Mr Fox help with food',
        fox,
        'Suggest asking Mum to help with the picnic.'
      );
    case 'ask_mum_food':
      return conversationStep(
        'mum_kitchen',
        'Ask Mum for a picnic basket',
        kitchen,
        'Tell Mum that Mr Fox needs help with the food.'
      );
    case 'filling_basket':
    case 'give_basket':
      // Add Food is an interaction on the placed basket, before picking it up.
      if (stage === 'filling_basket' || s.meals < s.capacity)
        return {
          action: `${s.basket ? 'Place the basket, then choose ' : ''}Add Food · ${s.meals}/${s.capacity}`,
          where: s.basket ? 'Picnic basket in your bag' : 'Picnic basket in Mum’s kitchen',
          details: [
            'Choose Add Food on the placed basket. Pack a different dish in each space, then pick it up.',
          ],
        };
      if (!s.basket)
        return {
          action: 'Pick up the picnic basket',
          where: kitchen,
          details: ['Look for the basket Mum left in the kitchen.'],
        };
      return conversationStep(
        'shopkeeper',
        'Give Mr Fox the full basket',
        fox,
        'Talk to Mr Fox to send him on his picnic.',
        'delivery'
      );
  }
}

export function sistersNextStep(
  stage: string,
  letter: boolean,
  photo: boolean
): QuestNextStep | undefined {
  const grove = 'Witch’s hut in the Hidden Grove beyond the old ruins';
  const village = 'Althea by the village farm plots';
  switch (stage) {
    case 'letter_given':
      return letter
        ? conversationStep(
            'witch',
            'Deliver Althea’s letter to Juniper',
            grove,
            'Tell Juniper you have a letter from her sister.',
            'delivery'
          )
        : {
            action: 'Find Althea’s letter',
            where: village,
            details: ['Check your bag for the letter before visiting Juniper.'],
          };
    case 'photo_needed':
      return photo
        ? conversationStep(
            'witch',
            'Show Juniper the photograph',
            grove,
            'Offer Juniper the photograph of Althea.',
            'delivery'
          )
        : {
            action: 'Take a photograph of Althea',
            where: village,
            details: ['Use your camera, then bring the photograph to Juniper.'],
          };
    case 'photo_delivered':
      return conversationStep(
        'old_woman_knitting',
        'Tell Althea the good news',
        village,
        'Offer to help her reach the old ruins.'
      );
  }
}

// These decisions happen in the choice pop-up, which the Journal can reopen.
function choiceStep(action: string, detail: string): QuestNextStep {
  return { action, where: 'Journal → Active Quests → Make your choice', details: [detail] };
}

export function kittenNextStep(stage: string): QuestNextStep | undefined {
  switch (stage) {
    case 'found':
      return choiceStep(
        'Decide how to help the kitten',
        'Take the kitten by the well home or look for its owner.'
      );
    case 'search_owner':
      return choiceStep(
        'Choose a home for the kitten',
        'Nobody in the village has lost a cat. Adopt the kitten or let it roam free.'
      );
    case 'adopt':
      return choiceStep(
        'Welcome the kitten home',
        'Your new friend will live upstairs in your bedroom.'
      );
    case 'let_go':
      return choiceStep(
        'Say goodbye to the kitten',
        'Wish the kitten well as it slips into the bushes.'
      );
  }
}

export function lightsNextStep(
  stage: string,
  witchReady: boolean,
  daysLeft: number
): QuestNextStep | undefined {
  switch (stage) {
    case 'rumours':
      return choiceStep(
        'Choose how to investigate the lights',
        'Choose now to explore the Deep Forest at dusk or wait and see. ' +
          (witchReady
            ? 'You can also ask Juniper.'
            : 'Finish The Witch’s Garden first if you want to ask Juniper.')
      );
    case 'cautious_path':
      if (daysLeft > 0)
        return {
          action: `Wait ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`,
          where: 'Anywhere',
          details: ['The forest lights will fade on their own. Keep exploring while you wait.'],
        };
      break;
    case 'brave_path':
    case 'witch_path':
      break;
    default:
      return;
  }
  return {
    action: 'Watch for the end of the mystery',
    where: 'Journal → History',
    details: ['The story will finish on its own.'],
  };
}

export function beachNextStep(
  stage: string,
  summer: boolean,
  night: boolean
): QuestNextStep | undefined {
  const owl = stage === 'meet_eugene';
  if (!owl && stage !== 'tell_shella') return;
  const where = 'Beach';
  const hours = owl ? '9 pm to 6 am' : '6 am to 9 pm';
  const who = owl ? 'Eugene' : 'Shella';
  if (!summer || owl !== night)
    return {
      action: summer ? `Visit ${who} from ${hours}` : `Visit ${who} in summer`,
      where,
      details: [`${who} is awake from ${hours}. Both neighbours spend summer at the beach.`],
    };
  return owl
    ? conversationStep(
        'eugene_night',
        'Talk to Eugene',
        where,
        'Tell the owl that Shella wants to know what he’s like.'
      )
    : conversationStep(
        'shella',
        'Tell Shella about Eugene',
        where,
        'Tell Shella you talked to Eugene and that he’s curious about her too.'
      );
}
