/**
 * Witch Wolf NPC Factory Function
 */

import { type NPC, Direction, type Position } from '../../../types';
import { npcAssets } from '../../../assets';
import { createStaticNPC } from '../createNPC';

/**
 * Create a Witch Wolf NPC - a rare, mystical forest creature
 *
 * Behavior:
 * - Stationary (sits still, watching)
 * - Blinking animation
 * - Cryptic, mysterious dialogue
 * - Very rare spawn (1 in 5 forest generations)
 *
 * Uses createStaticNPC factory.
 *
 * @param id Unique ID for this witch wolf
 * @param position Starting position
 * @param name Optional name (defaults to "Witch Wolf")
 */
export function createWitchWolfNPC(
  id: string,
  position: Position,
  name: string = 'Witch Wolf'
): NPC {
  return createStaticNPC({
    id,
    name,
    position,
    direction: Direction.Down,
    sprite: npcAssets.witch_wolf_01,
    portraitSprite: npcAssets.witch_wolf_portrait,
    scale: 3.0,
    interactionRadius: 2.5,
    states: {
      watching: {
        sprites: [
          npcAssets.witch_wolf_01,
          npcAssets.witch_wolf_01,
          npcAssets.witch_wolf_01,
          npcAssets.witch_wolf_01,
          npcAssets.witch_wolf_01,
          npcAssets.witch_wolf_02,
        ],
        animationSpeed: 800,
      },
    },
    initialState: 'watching',
    dialogue: [
      // --- First visit (stranger tier, no quest) ---
      {
        id: 'first_greeting',
        text: '*A woman stands beside a bubbling cauldron, a great dark wolf at her side. She looks up, neither startled nor particularly welcoming — merely watchful.* "You\'ve wandered far from the path, traveller. I am the Witch of the Woods. What is it you want?"',
        seasonalText: {
          spring:
            '*The glade is bright with new blossom, and the air smells of wild garlic and wet earth. The witch looks up from her work, eyes calm.* "Eostre\'s time. The hare runs, the egg cracks open, the world remembers it was young." *She holds your gaze steadily.* "You\'ve found your way to my glade. I am the Witch of the Woods. What is it you\'re after, traveller?"',
          summer:
            '*The solstice sun falls long and golden through the trees. The witch squints up at you from beside her cauldron, unhurried.* "Litha. The sun at the height of her power, the longest day." *A pause.* "Most folk celebrate somewhere bright and crowded. And yet here you are." *Her wolf watches you calmly.* "I am the Witch of the Woods. What brings you to my corner of the forest?"',
          autumn:
            '*Dead leaves drift past the cauldron, copper and rust. The witch is still, as if listening to something just beyond the wind.* "Samhain draws close. The veil thins — those who know how to look can almost see through it." *She turns her gaze to you, unhurried.* "A good season to seek out a witch, I suppose. I am Juniper. What is it you want?"',
          winter:
            '*Snow lies quiet in the glade. The witch tends her fire with steady hands, seemingly unbothered by the cold.* "Yule. The longest night, and then — slowly, stubbornly — the light returns." *She glances at you with mild curiosity.* "You\'ve come a long way in the cold, traveller. I am the Witch of the Woods. What is it you\'re after?"',
        },
        responses: [
          { text: 'Who are you?', nextId: 'introduction' },
          {
            text: 'Could you teach me magic?',
            nextId: 'apprentice',
            hiddenIfQuestStarted: 'witch_garden',
          },
          { text: 'Althea sends her regards.', nextId: 'althea_greeting' },
          {
            text: 'I have a letter for you \u2014 from Althea.',
            nextId: 'sisters_letter_offer',
            requiredQuest: 'estranged_sisters',
            requiredQuestStage: 1,
            maxQuestStage: 1,
          },
          {
            text: 'I have a photograph of Althea.',
            nextId: 'sisters_photo_offer',
            requiredQuest: 'estranged_sisters',
            requiredQuestStage: 2,
            maxQuestStage: 2,
          },
          {
            text: 'How are things with Althea?',
            nextId: 'ask_about_sister_juniper',
            requiredQuest: 'estranged_sisters',
            requiredQuestStage: 4,
          },
          { text: 'Just passing through.' },
        ],
      },
      // --- Return visits (acquaintance+, no quest) ---
      {
        id: 'greeting',
        text: '*She glances up as you approach, recognising you.* "Back again." *It is not unfriendly — merely matter-of-fact. Shadow raises his head briefly, then settles.* "What brings you to my glade this time?"',
        seasonalText: {
          spring:
            '*She is elbow-deep in something fragrant — elderflower, perhaps, or woodruff. She nods as you approach.* "The spring is generous this year. My garden is coming in well." *A brief, measured look.* "What is it you need?"',
          summer:
            '*The glade hums with bees. She is drying bundles of herbs in the long solstice light, barely looking up.* "Summer suits this place. Everything grows as it should." *She ties off a bundle and gives you her attention.* "Well. What is it?"',
          autumn:
            '*The cauldron is busy — something rich and dark, with a smell of mushrooms and old bark. She stirs it with practised calm.* "Good time of year for brewing. The harvest gives generously." *She looks at you over her shoulder.* "What brings you back?"',
          winter:
            '*The fire is high, and the wolf is curled close to it. She looks up from a battered tome, unhurried.* "Brave of you, coming out in this." *A faint trace of warmth, perhaps.* "Sit for a moment if you need to warm up. What is it you wanted?"',
        },
        responses: [
          { text: 'What are you brewing?', nextId: 'cauldron' },
          {
            text: 'Could you teach me magic?',
            nextId: 'apprentice',
            hiddenIfQuestStarted: 'witch_garden',
          },
          { text: 'Althea sends her regards.', nextId: 'althea_greeting' },
          {
            text: 'I have a letter for you \u2014 from Althea.',
            nextId: 'sisters_letter_offer',
            requiredQuest: 'estranged_sisters',
            requiredQuestStage: 1,
            maxQuestStage: 1,
          },
          {
            text: 'I have a photograph of Althea.',
            nextId: 'sisters_photo_offer',
            requiredQuest: 'estranged_sisters',
            requiredQuestStage: 2,
            maxQuestStage: 2,
          },
          {
            text: 'How are things with Althea?',
            nextId: 'ask_about_sister_juniper',
            requiredQuest: 'estranged_sisters',
            requiredQuestStage: 4,
          },
          {
            text: 'Do you know anything about a place called Nevarre?',
            nextId: 'nevarre_enquiry',
            requiredQuest: 'ghost_queen',
            hiddenIfQuestCompleted: 'ghost_queen',
          },
          { text: 'Just passing through.' },
        ],
      },
      {
        id: 'nevarre_enquiry',
        text: '"Nevarre? The name carries no power that I recognise. Whatever it was, it is long gone." *She returns to her cauldron.* "Ask the living if you want the past. Old things tend to know old things."',
        requiredQuest: 'ghost_queen',
        hiddenIfQuestCompleted: 'ghost_queen',
        responses: [{ text: 'Thank you.' }],
      },
      {
        id: 'introduction',
        text: '"My name is Juniper, though most simply call me the Witch of the Woods. I am the keeper of old magic and tender of this sacred glade. My companion here is Shadow - an umbra wolf, one of the last of his kind." *The wolf\'s ears perk up at the name.*',
        seasonalText: {
          spring:
            '"I\'ve watched spring return to this forest for centuries. Each year brings new blossoms, new life, new possibilities."',
          summer:
            '"Summer is when my garden is most abundant. I grow plants with magical properties - and a few vegetables for my sandwiches, of course."',
          autumn:
            '"In autumn, I harvest what I\'ve grown and prepare for winter. The changing leaves remind me that all things transform, given time."',
          winter:
            '"Winter is my season for brewing, for reading old tomes, for remembering. The cold keeps away those who aren\'t truly dedicated."',
        },
        responses: [
          { text: 'Tell me about your magic.', nextId: 'magic_talk' },
          { text: "What's it like living here?", nextId: 'glade_life' },
          { text: 'Could you teach me?', nextId: 'apprentice' },
        ],
      },
      {
        id: 'cauldron',
        text: '"Ah, my cauldron! Currently brewing a restorative tonic. Nettle, elderflower, a touch of moonwater... magic is often simpler than people think. It\'s about understanding nature, really."',
        seasonalText: {
          spring:
            '"Spring tonics are my favourite - cherry blossom essence for renewal, primrose for hope. Delicate work, but worth it."',
          summer:
            '"In summer I make cooling draughts. The heat makes brewing tricky, but the herbs are at their strongest."',
          autumn:
            '"Autumn brews are hearty - mushroom broths, root extracts. They sustain through the dark months ahead."',
          winter:
            '"Winter potions require patience. Everything takes longer in the cold, but the results are powerful. Slow magic, deep magic."',
        },
        responses: [
          { text: 'Could you teach me to brew?', nextId: 'apprentice' },
          { text: 'Fascinating!' },
        ],
      },
      // --- Pre-quest apprentice dialogue (hidden once quest starts) ---
      {
        id: 'apprentice',
        text: '*The witch pauses, studying you carefully.* "An apprentice? I haven\'t taken one in... years. Decades, perhaps. The last one didn\'t have the patience for it." *She stirs her cauldron thoughtfully.* "Magic isn\'t learned from books alone, you understand. It requires dedication. Hard work."',
        hiddenIfQuestStarted: 'witch_garden',
        responses: [
          { text: "I'm willing to work hard.", nextId: 'apprentice_interest' },
          { text: 'What would it involve?', nextId: 'apprentice_details' },
          { text: 'Perhaps another time.' },
        ],
      },
      {
        id: 'apprentice_interest',
        text: '"Mmm, you say that now." *She smiles slightly.* "Tell you what - if you\'re serious about learning, prove yourself first. I need a proper kitchen garden — right here, in MY garden. Grow me at least three different crops in those beds outside my hut. Not your own garden back home — mine. Show me you can nurture living things. Then we\'ll talk about magic."',
        hiddenIfQuestStarted: 'witch_garden',
        seasonalText: {
          spring:
            '"Spring is the perfect time to start a garden. Use the beds right outside my hut — plant well, tend carefully, and show me what you can grow."',
          summer:
            '"Summer growing is straightforward - water my garden beds regularly, mind the weeds. If you can manage that, perhaps you have potential."',
          autumn:
            '"Autumn planting requires knowledge - what thrives in cooler weather? Show me you understand the seasons."',
          winter:
            '"Winter is challenging for growing, but there are ways. Prove you can work with nature, not against it."',
        },
        responses: [
          { text: "I'll do it!", nextId: 'apprentice_accepted', startsQuest: 'witch_garden' },
          { text: 'What else do you need?', nextId: 'pickled_onions' },
        ],
      },
      {
        id: 'apprentice_details',
        text: '"Magic is about understanding the world - the plants, the seasons, the way energy flows through all living things. You\'d learn to brew potions, to coax magic from herbs, to read the patterns in nature. Eventually, if you proved worthy, I might teach you to cast proper spells."',
        hiddenIfQuestStarted: 'witch_garden',
        responses: [
          { text: 'That sounds wonderful!', nextId: 'apprentice_interest' },
          { text: 'I need to think about it.' },
        ],
      },
      {
        id: 'apprentice_accepted',
        text: '"Good! I look forward to seeing what you can grow. The garden beds are just outside my hut — Shadow here will keep an eye on your progress." *The wolf huffs, as if amused.* "Remember, it must be MY garden, not yours. When you\'ve established it, come back and we\'ll begin your lessons."',
        hiddenIfQuestStarted: 'witch_garden',
      },
      {
        id: 'pickled_onions',
        text: "*The witch's eyes light up.* \"Ah! Well, if you really want to impress me... I do love pickled onions in my sandwiches. Sharp, tangy, perfect. If you can make a proper batch, I'll know you're serious about learning the craft.\"",
        hiddenIfQuestStarted: 'witch_garden',
        responses: [
          {
            text: "I'll bring you some!",
            nextId: 'apprentice_accepted',
            startsQuest: 'witch_garden',
          },
          { text: 'Noted!' },
        ],
      },
      // --- Garden progress dialogue (visible while quest active, garden incomplete) ---
      {
        id: 'garden_progress_0',
        text: '"You haven\'t started planting yet, dear. My kitchen garden has lovely soil — the beds right outside my hut, not your garden back home!" *She gestures towards the garden plots.* "Three different crops in MY garden, remember. Show me some variety."',
        requiredQuest: 'witch_garden',
        requiredQuestStage: 1,
        hiddenIfQuestCompleted: 'witch_garden',
        responses: [
          { text: "I'll get planting!", requiredQuest: 'witch_garden', maxQuestStage: 1 },
          { text: 'What should I grow?', nextId: 'garden_advice' },
        ],
      },
      {
        id: 'garden_progress_1',
        text: '"I see you\'ve grown one crop in my kitchen garden. That\'s a fine start, but I need to see more variety here." *She stirs her cauldron thoughtfully.* "Two more different types in my garden, and you\'ll have proven yourself."',
        requiredQuest: 'witch_garden',
        requiredQuestStage: 1,
        hiddenIfQuestCompleted: 'witch_garden',
        responses: [
          {
            text: "I'll grow something different next!",
            requiredQuest: 'witch_garden',
            maxQuestStage: 1,
          },
          { text: 'Any suggestions?', nextId: 'garden_advice' },
        ],
      },
      {
        id: 'garden_progress_2',
        text: '"Two different crops in my kitchen garden! You\'re nearly there." *The witch nods approvingly.* "Just one more type here and you\'ll have proven your dedication. I can see you have a gift for nurturing things."',
        requiredQuest: 'witch_garden',
        requiredQuestStage: 1,
        hiddenIfQuestCompleted: 'witch_garden',
        responses: [{ text: 'Almost there!', requiredQuest: 'witch_garden', maxQuestStage: 1 }],
      },
      {
        id: 'garden_advice',
        text: '"Grow whatever suits the season, dear. Tomatoes and peas in spring, carrots and corn in summer, onions in autumn. The important thing is variety — show me you understand that different plants need different care."',
        requiredQuest: 'witch_garden',
        requiredQuestStage: 1,
        hiddenIfQuestCompleted: 'witch_garden',
      },
      // --- Garden complete dialogue (visible when 3+ unique crops harvested) ---
      {
        id: 'garden_complete',
        text: '*The witch examines her kitchen garden beds with genuine admiration.* "Three different crops, all grown by your own hand in my garden. Well done, truly." *She turns to you, a warm smile on her face.* "You\'ve shown patience, care, and dedication. Perhaps you do have what it takes to learn the old ways."',
        requiredQuest: 'witch_garden',
        requiredQuestStage: 2,
        // Stage gating handled by dialogueHandlers redirect
        responses: [
          { text: "Does this mean you'll teach me?", nextId: 'garden_complete_accept' },
          { text: 'Thank you, Juniper.' },
        ],
      },
      {
        id: 'garden_complete_accept',
        text: '"Nearly." *She holds up a finger.* "You\'ve proven you can grow things. Now I need to know you can handle basic chemistry — measuring, timing, understanding how ingredients react." *She pulls a scrap of parchment from her apron and scribbles something down.* "Pickling is the foundation of potion-making. The same principles apply: acid, heat, patience. Make me a jar of pickled onions, and then we\'ll talk about real magic."',
        requiredQuest: 'witch_garden',
        requiredQuestStage: 2,
        // Stage gating handled by dialogueHandlers redirect
      },
      // --- Pickled onions phase (stage 3 — waiting for delivery) ---
      {
        id: 'pickled_onions_waiting',
        text: '"Have you made those pickled onions yet?" *The witch glances at you expectantly.* "Remember — onions, vinegar, water, sugar, and pepper. It\'s all in the recipe I gave you. Bring me a jar when you\'re done."',
        requiredQuest: 'witch_garden',
        requiredQuestStage: 3,
        // Stage gating handled by dialogueHandlers redirect
        responses: [
          { text: 'Here are your pickled onions!', nextId: 'pickled_onions_deliver' },
          { text: "I'm working on it." },
          { text: 'Where do I find the ingredients?', nextId: 'pickled_onions_ingredients' },
        ],
      },
      {
        id: 'pickled_onions_ingredients',
        text: '"Onions you can plant any time but winter, or buy from the village shop whenever you like. Vinegar, sugar, and pepper are sold there too. Water from any well." *She smiles.* "It\'s simpler than it sounds, dear. Just follow the recipe."',
        requiredQuest: 'witch_garden',
        requiredQuestStage: 3,
        // Stage gating handled by dialogueHandlers redirect
      },
      // Delivery pass-through node — handler redirects away immediately
      { id: 'pickled_onions_deliver', text: '' },
      {
        id: 'pickled_onions_not_ready',
        text: '*The witch peers at your hands.* "No jar yet, dear. Take your time — precision matters more than speed." *She gestures towards the cauldron.* "You have the recipe. When you\'re ready, bring me a proper batch."',
        requiredQuest: 'witch_garden',
        requiredQuestStage: 3,
      },
      // --- Quest complete dialogue (pickled onions delivered → novice apprentice) ---
      {
        id: 'pickled_onions_delivered',
        text: '*The witch opens the jar and inhales deeply.* "Mmm, perfect. Sharp, tangy, just how I like them." *She sets the jar down carefully and fixes you with a steady gaze.* "You measured, you timed, you let the chemistry do its work. That\'s exactly what potion-making requires."',
        requiredQuest: 'witch_garden',
        requiredQuestStage: 4,
        responses: [{ text: 'Does this mean...?', nextId: 'novice_declaration' }],
      },
      {
        id: 'novice_declaration',
        text: '*She nods solemnly, then breaks into a rare smile.* "It does. From this day forward, you are my novice apprentice." *She reaches into her robes and pulls out a small, leather-bound book. The cover shimmers faintly in the light.* "This is your spellbook. It contains the first potions you\'ll need to learn — simple brews, but the foundation of everything that follows."',
        requiredQuest: 'witch_garden',
        requiredQuestStage: 4,
        responses: [{ text: "I won't let you down!", nextId: 'spellbook_explanation' }],
      },
      {
        id: 'spellbook_explanation',
        text: '"Study each recipe carefully. Brew every novice potion at least once — that\'s how you prove you\'ve truly understood the craft." *She taps the book\'s cover.* "Once you\'ve mastered all the novice potions, you\'ll have earned the rank of journeyman. Then the real magic begins." *Her eyes glint.* "Now off you go, apprentice. You\'ve got potions to brew."',
        requiredQuest: 'witch_garden',
        requiredQuestStage: 4,
        responses: [{ text: 'Thank you, Juniper!' }],
      },
      // --- Post-novice mastery congratulations (journeyman unlocked) ---
      {
        id: 'journeyman_congrats',
        text: '*Juniper looks up from her cauldron, her eyes widening with pride.* "You\'ve done it! Every novice potion, brewed to perfection." *She claps her hands together.* "I must say, I\'m impressed. Not many have the patience to master them all."',
        responses: [{ text: 'What happens now?', nextId: 'journeyman_declaration' }],
      },
      {
        id: 'journeyman_declaration',
        text: '*She straightens up, her expression turning formal.* "By the ancient traditions of the craft, I hereby declare you a Journeyman of the Brewing Arts." *She taps your spellbook, and new pages shimmer into existence.* "Your spellbook has been updated with journeyman-level potions. These are more complex — they require rarer ingredients and greater precision."',
        responses: [
          { text: "I won't let you down!", nextId: 'journeyman_advice' },
          { text: 'Thank you, Juniper!' },
        ],
      },
      {
        id: 'journeyman_advice',
        text: '"The journeyman potions draw on the deeper magic of the forest. You\'ll need ingredients like Moonpetal and Adder\'s Meat — things that grow in wild, ancient places." *She smiles warmly.* "But I have faith in you, apprentice. Now off you go — there\'s much to learn."',
      },
      {
        id: 'althea_greeting',
        text: '*Something in her expression shifts — just for a moment, a stillness passes over her face before she smooths it away.* "Did she." *It is not quite a question. She turns back to her cauldron and stirs slowly.* "That is... kind of her. Pass along my regards in return." *A pause.* "I hope she is well."',
        responses: [
          { text: 'She seemed well. She speaks fondly of you.', nextId: 'althea_greeting_fondly' },
          { text: "I won't pry." },
        ],
      },
      {
        id: 'althea_greeting_fondly',
        text: '*She is quiet for a moment longer than is comfortable.* "I am glad." *She sets the ladle down carefully.* "Forgive me — I do not speak of this easily, particularly to someone I\'ve only just met. Althea and I... we made different choices, a long time ago. I miss her. That part is simple." *Her jaw tightens slightly.* "The rest of it is not."',
        responses: [{ text: "I understand. I'll leave it there." }],
      },
      {
        id: 'magic_talk',
        text: '"Magic is all around us - in the growth of a seed, the turn of the seasons, the pull of the moon on the tides. I simply... help it along. Guide it. Shape it to purpose. It\'s not about power, it\'s about harmony."',
        responses: [
          { text: 'Tell me about magical ingredients.', nextId: 'magical_ingredients' },
          { text: 'Are there other magical beings?', nextId: 'magical_beings' },
          { text: 'Fascinating.' },
        ],
      },
      {
        id: 'glade_life',
        text: '"Peaceful, mostly. I have my garden, my brewing, Shadow for company. The forest provides what I need. Sometimes travellers find their way here, which makes for pleasant conversation." *She smiles.* "It can be lonely, I admit. Perhaps that\'s why I\'m considering an apprentice."',
        responses: [
          { text: 'I could be that apprentice.', nextId: 'apprentice' },
          { text: 'Do you have any family?', nextId: 'witch_family' },
          { text: 'It sounds lovely here.' },
        ],
      },
      {
        id: 'magical_ingredients',
        text: "*She chuckles.* \"Ah, the old names can be confusing. 'Eye of Newt' for example - it's just mustard seeds. Mundane ingredients, magical results. The real power is in the Moonpetal - it only grows in ancient places and flowers at night. Very rare, very potent.\"",
        responses: [
          { text: 'Where can I find Moonpetal?', nextId: 'moonpetal_location' },
          { text: 'Good to know about the mustard!' },
        ],
      },
      {
        id: 'moonpetal_location',
        text: '"Look for ancient places - old ruins, fairy circles, standing stones. The flowers bloom only at night, so you\'ll need to venture out when most folk are abed. They glow faintly silver... quite beautiful, actually."',
      },
      {
        id: 'magical_beings',
        text: '"Oh yes, the forest is full of them. The fairies, for one - there\'s a whole realm just beside our own. And their queen..." *She pauses.* "People say Celestia is dead, but the truth is more complicated. She is reborn every spring, you see. Death and rebirth, the eternal cycle."',
        responses: [
          { text: 'The fairy queen is reborn?', nextId: 'fairy_queen' },
          { text: 'A realm beside our own?' },
        ],
      },
      {
        id: 'fairy_queen',
        text: '"Celestia, Queen of the Fae. She dies each winter when the last leaf falls, and is reborn when the first flower blooms. It is the way of fairy magic - tied to the seasons, to nature itself. Perhaps someday you will meet her."',
      },
      {
        id: 'witch_family',
        text: '*Her expression shifts, becoming guarded.* "As you know, I have a sister in the village. Althea. She chose a different life - married Elias, settled down. We... don\'t speak much anymore." *She stirs the cauldron absently.* "She chose love over magic. I chose magic over... everything else."',
        requiredFriendshipTier: 'good_friend',
        responses: [{ text: 'Do you miss her?', nextId: 'miss_sister' }, { text: "I'm sorry." }],
      },
      {
        id: 'miss_sister',
        text: '*She\'s quiet for a long moment.* "Every day. But some choices, once made, cannot be unmade. I am a tenth-generation witch - this was always my path. Althea understood that, even if it hurt her." *Shadow nuzzles her hand.* "At least I have Shadow."',
        requiredFriendshipTier: 'good_friend',
      },

      // ===== ESTRANGED SISTERS QUEST =====

      {
        id: 'sisters_letter_offer',
        text: '*Something shifts in her expression \u2014 a stillness, as though she has gone somewhere else for just a moment.* "A letter." *She reaches out slowly and takes it, turning it over in her hands. She recognises the handwriting immediately.* "She pressed a violet in the seal." *A very quiet voice.* "She always did that, when we were girls."',
        // Handler intercepts this node to remove the letter from inventory and advance stage
        responses: [
          {
            text: "I'll give you some time to read it in peace.",
            nextId: 'sisters_letter_read',
          },
        ],
      },
      {
        id: 'sisters_letter_no_letter',
        text: '*She raises an eyebrow.* "You mentioned a letter \u2014 but you do not seem to have it with you." *A cool pause.* "Bring it when you have it."',
      },
      {
        id: 'sisters_letter_read',
        text: '*She breaks the seal and reads. You watch her face: neutral at first, then something that might be surprise, then \u2014 very briefly \u2014 something that might be grief. She folds the letter carefully.* "Althea says she misses me. That she has thought of me every day." *She is quiet for a long moment.*',
        responses: [
          {
            text: 'She thinks of you every single day.',
            nextId: 'sisters_letter_melted',
          },
        ],
      },
      {
        id: 'sisters_letter_melted',
        text: '*She exhales slowly.* "I know. I know she does. And I think of her too, though I have told myself otherwise for a very long time." *She glances at you sideways.* "She sounds... smaller than I remember. Older." *A pause.* "I suppose fifty years will do that to a person." *She turns to her cauldron.* "I do not wish to be cruel. I am simply... not certain I am ready."',
        responses: [
          {
            text: 'What if I brought you a photograph of her?',
            nextId: 'sisters_photo_request',
          },
          {
            text: 'I understand. Take all the time you need.',
          },
        ],
      },
      {
        id: 'sisters_photo_request',
        text: '*She turns back, and for just a second you see it \u2014 the longing she has been keeping carefully out of sight.* "A photograph." *She considers, then nods once, as though making a decision.* "...Yes. I admit \u2014 I am curious to see what fifty years has done to her. Without the craft to sustain her, she will have aged as mortals do." *A breath.* "I am worried, if I am to be quite honest. I would like to see that she is well. A photograph. Yes. Will you bring me one? You will need a camera \u2014 there is one sold in the village."',
        // This sets the quest stage via setsQuestStage on the "I'll bring one" response
        responses: [
          {
            text: "I'll bring you a photograph of her.",
            setsQuestStage: { questId: 'estranged_sisters', stage: 2 },
          },
        ],
      },

      {
        id: 'sisters_photo_offer',
        text: '*Her eyes settle on the photograph with an expression you cannot quite read. She takes it from you very carefully, as though it might tear.*',
        // Handler intercepts this node to remove the photo from inventory and advance stage
        responses: [
          {
            text: 'She wanted you to have it.',
            nextId: 'sisters_photo_seen',
          },
        ],
      },
      {
        id: 'sisters_photo_no_photo',
        text: '*She looks at your hands with quiet patience.* "You mentioned a photograph. I do not see one." *A brief pause.* "Bring it when you have it. Take a photograph near the village \u2014 I will know her anywhere."',
      },
      {
        id: 'sisters_photo_seen',
        text: '*She studies the photograph for a long, long moment. Then, very quietly, she turns away. When she turns back, her eyes are wet.* "She looks like Mum." *Her voice is barely a whisper.* "I did not think..." *She steadies herself.* "I will come. I will meet her at the ruins. I cannot promise it will be easy. But I will come." *She looks at you directly.* "Tell Althea \u2014 tell her I will be there."',
        responses: [
          {
            text: "I'll tell her straight away.",
          },
        ],
      },

      // Shown as greeting redirect when quest is at photo_needed stage (via dialogueHandlers)
      {
        id: 'sisters_awaiting_photo_reminder',
        text: '*She glances up as you approach, a question in her eyes.* "The photograph. Have you been able to take one yet?"',
        requiredQuest: 'estranged_sisters',
        requiredQuestStage: 2,
        maxQuestStage: 2,
        responses: [
          {
            text: 'I have a photograph of Althea.',
            nextId: 'sisters_photo_offer',
          },
          {
            text: 'Not yet \u2014 soon.',
          },
        ],
      },

      // Post-quest dialogue (shows after sisters have been reunited)
      {
        id: 'ask_about_sister_juniper',
        text: '*There is a softness to her that was not there before \u2014 something settled, like a wound that has finally begun to heal.* "She wrote to me. Three pages, front and back, about nothing important at all \u2014 the village gossip, the garden, the elderflower she is growing this year." *A small, private smile.* "It was everything. Thank you, traveller. You did something I could not do for myself."',
        requiredQuest: 'estranged_sisters',
        requiredQuestStage: 4,
      },
    ],
    friendshipConfig: {
      canBefriend: true,
      startingPoints: 0,
    },
  });
}
