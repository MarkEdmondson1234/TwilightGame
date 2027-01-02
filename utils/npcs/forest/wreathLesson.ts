import type { DialogueNode } from '../../../types';
import { TINY_WREATH_LESSON } from '../../tinyWreathLesson';

export const wreathLessonNodes: DialogueNode[] = [
  {
    id: 'wreath_invitation',
    text: '*Mushra curls her fingers into a circle.* “A little piece of the forest for your door! Choose Make a Wreath when you meet me in the mushroom forest, or use the crafting table in the seed shed. We can make wreaths all year.”',
    responses: [
      {
        text: 'Could you teach me with some of your flowers?',
        nextId: 'tiny_wreath_accept',
        hiddenIfQuestStarted: TINY_WREATH_LESSON,
      },
      { text: 'How do I arrange the flowers?', nextId: 'tiny_wreath_help' },
      { text: 'That sounds lovely.' },
    ],
  },
  {
    id: 'tiny_wreath_accept',
    text: '*Mushra opens her basket.* “Here, take two sprigs of lavender and two of heather. I like to alternate the colours, but you can arrange yours any way you like!”',
    responses: [
      { text: 'How do I arrange them?', nextId: 'tiny_wreath_help' },
      { text: 'Thank you, Mushra!' },
    ],
  },
  {
    id: 'tiny_wreath_help',
    text: '“Choose a flower, then tap the ring where you’d like it to go. Once you’ve placed at least four, choose Create Wreath. You only use the flowers when you finish. Select the wreath in your bag and tap a clear spot to display it.”',
    responses: [{ text: 'I’ll try it!' }],
  },
];
