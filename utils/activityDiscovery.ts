/** Small, authored leads. These record knowledge, never quest completion. */
export type ActivityLeadId =
  | 'crate-trail'
  | 'painting'
  | 'skiing'
  | 'pumpkin-carving'
  | 'wreath-making'
  | 'lava-leap'
  | 'cooking'
  | 'brewing'
  | 'gardening';

export interface ActivityLead {
  id: ActivityLeadId;
  title: string;
  /** The one-line instruction on the card. Keep it short — the journal holds `directions`. */
  hint: string;
  itemId?: string;
  invitation: string;
  directions: string;
}

export const ACTIVITY_LEADS: ActivityLead[] = [
  {
    id: 'crate-trail',
    title: 'Play the Crate Trail',
    hint: 'Talk to Mary.',
    invitation:
      'Mary sketches a delivery path in the dirt. “Oh no! Crates everywhere! Can you help me get through?”',
    directions:
      'Interact with Mary and choose Play Crate Trail. Push crates to reach the golden door. Try Undo, Restart or Hint whenever you like. It costs nothing and is available all year.',
  },
  {
    id: 'painting',
    title: 'Paint a picture',
    hint: 'Buy an easel from Mushra’s shop in the forest.',
    itemId: 'easel',
    invitation:
      'Mum points to a bare patch of wall. “This kitchen could use a picture of somewhere you love. Shall we make one?”',
    directions:
      'Ask Mum at home about making a picture. She has one starter canvas for you. Buy an easel at Mushra’s shop in the forest, between the large mushrooms. Place it at home, tap it, choose Draw, make a picture, name it and Save. In Mum’s kitchen, select Framed Painting in your bag, then tap a clear spot in the kitchen to place it. Tell Mum when it is on display.',
  },
  {
    id: 'cooking',
    title: 'Learn how to cook',
    hint: 'Talk to Mum about her cooking classes.',
    itemId: 'food_tea',
    invitation: 'Mum sets a cup beside the warm kettle. “Shall we make your first tea together?”',
    directions:
      "Talk to Mum at home and ask her to teach you to cook. Stand by the glowing fireplace in Mum's kitchen and press Cook here, then select Tea and Cook — or choose Make Tea at the Fireplace. You can only cook beside a fire. Mum helps with missing ingredients for your first practice cup after you ask her to teach you. Your tea goes into your bag. Ask Mum to teach you to cook again to choose your next lesson.",
  },
  {
    id: 'gardening',
    title: 'Grow a garden',
    hint: 'Ask Elias about the garden.',
    itemId: 'seed_radish',
    invitation: 'Elias can help you get growing.',
    directions:
      'Find Elias in the village and ask about helping with the garden. He offers seasonal seeds and tasks. Winter is a time to plan; return in spring for planting.',
  },
  {
    id: 'brewing',
    title: 'Learn to brew potions',
    hint: 'Find out about the fairies to learn magic.',
    invitation: 'Someone in the village has learned to brew potions.',
    directions:
      'Follow Elias’s gardening and friendship stories towards the fairies. As your own story unfolds, ask Althea about magic. If you are already an apprentice, visit your teacher and consult your magic recipe book for the next potion and its ingredients.',
  },
  {
    id: 'skiing',
    title: 'Go skiing',
    hint: 'Buy skis from Mr Fox, then use them in a winter forest.',
    itemId: 'tool_skis',
    invitation:
      'Snow blankets the forest paths. With skis, you could race through the trees, gather firewood and stop to explore deeper in the woods.',
    directions:
      'Mr Fox sells skis in the village shop. Bring them to a forest in winter, open your bag, select the skis and choose Go Skiing. Stop safely to explore; a tumble returns you to the entrance with some of your firewood.',
  },
  {
    id: 'pumpkin-carving',
    title: 'Carve a pumpkin',
    hint: 'Bring a pumpkin to Mary.',
    itemId: 'crop_pumpkin',
    invitation:
      'Mary is full of ideas for spooky pumpkin faces. Perhaps you could make one together?',
    directions:
      'In autumn, bring a pumpkin to Mary. Interact with her and choose Carve Pumpkin. Mr Fox sells pumpkin seeds for growing your own. One pumpkin is used when you finish carving; you can come back to make another.',
  },
  {
    id: 'wreath-making',
    title: 'Make a wreath',
    hint: 'Talk to Mushra in the mushroom forest.',
    itemId: 'crop_lavender',
    invitation:
      'Mushra opens her basket. “Would you like four flowers for your first wreath?”',
    directions:
      'Look for the entrance between the large mushrooms in the forest. Ask Mushra about making a wreath and she’ll give you four starter flowers. Close the chat and choose Make a Wreath with her in the mushroom forest or at the crafting table in the seed shed. Tap a flower, then the ring. Arrange at least four and choose Create Wreath. You can do this all year.',
  },
  {
    id: 'lava-leap',
    title: 'Try Lava Leap',
    hint: 'Talk to Cinder the Guide.',
    invitation:
      'Cinder guards the way deeper. His crystals can make stepping stones, lift you over lava and seal vents. He can teach you to use them.',
    directions:
      'Interact with Cinder the Guide and choose Lava Leap. You can also walk into the crystal cave beside him. Every lava level has a different cave: finish it to raise the bridge that leads deeper. Safe havens help you recover from a slip, and you can go through a cave again whenever you like.',
  },
];

export function canSkiHere(mapId: string, season: string): boolean {
  return (
    season.toLowerCase() === 'winter' && (mapId.startsWith('forest') || mapId === 'deep_forest')
  );
}

export interface DiscoveryContext {
  mapId: string;
  season: string;
  nearbyNpcs: Array<{ id: string; name: string }>;
  /** Brewing points at the fairies, which only helps until the magic book is unlocked. */
  magicUnlocked?: boolean;
}

/** Ordered candidates; callers suppress remembered invitations. No remote/unavailable hosts. */
export function getActivityCandidates(
  ctx: DiscoveryContext
): Array<{ id: ActivityLeadId; npcId?: string }> {
  const candidates: Array<{ id: ActivityLeadId; npcId?: string }> = [];
  for (const npc of ctx.nearbyNpcs) {
    if (ctx.mapId === 'mums_kitchen' && npc.id === 'mum_kitchen') {
      candidates.push({ id: 'cooking', npcId: npc.id });
      candidates.push({ id: 'painting', npcId: npc.id });
    }
    if (npc.name === 'Cinder the Guide') candidates.push({ id: 'lava-leap', npcId: npc.id });
    if (npc.id === 'mushra') candidates.push({ id: 'wreath-making', npcId: npc.id });
    if (npc.id === 'goddess_of_eyes' && !ctx.magicUnlocked) {
      candidates.push({ id: 'brewing', npcId: npc.id });
    }
    if (npc.id === 'child') candidates.push({ id: 'crate-trail', npcId: npc.id });
    if (npc.id === 'child' && ctx.season.toLowerCase() === 'autumn') {
      candidates.push({ id: 'pumpkin-carving', npcId: npc.id });
    }
  }
  if (canSkiHere(ctx.mapId, ctx.season)) candidates.push({ id: 'skiing' });
  return candidates;
}
