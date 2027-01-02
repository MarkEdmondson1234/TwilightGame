import { StrictMode } from 'react';
import { fireEvent, render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import ScriptedControls from '../components/dialogue/ScriptedControls';
import { createMumNPC } from '../utils/npcs/homeNPCs';
import type { DialogueResponse } from '../types';

vi.mock('../utils/CookingManager', () => ({
  cookingManager: { isCookingCourseComplete: () => true },
}));
vi.mock('../utils/TimeManager', () => ({
  TimeManager: { getCurrentTime: () => ({ season: 'autumn' }) },
}));
vi.mock('../utils/DecorationManager', () => ({ decorationManager: {} }));

const greeting = createMumNPC('mum_kitchen', { x: 7, y: 5 }).dialogue!.find(
  (node) => node.id === 'greeting'
)!;
// The dialogue service has already removed the inactive picture branch.
const replies = greeting.responses!.filter((reply) => reply.nextId !== 'picture_check');
const onResponse = vi.fn();

function controls(
  responses: DialogueResponse[],
  canUseAI = true,
  npcId = 'mum_kitchen',
  id = 'greeting'
) {
  return (
    <StrictMode>
      <ScriptedControls
        npcId={npcId}
        dialogue={{ ...greeting, id, responses }}
        canUseAI={canUseAI}
        onResponse={onResponse}
        onClose={vi.fn()}
      />
    </StrictMode>
  );
}

it('keeps food first and cycles every eligible topic once across consecutive autumn visits', () => {
  const topics = new Set<string>();
  for (let visit = 0; visit < 6; visit++) {
    const view = render(controls(replies));
    const labels = () => view.getAllByRole('button').map((button) => button.textContent);
    const before = labels();
    expect(before).toEqual([
      'How can I learn more recipes?',
      'Do you have any harvest time recipes?',
      expect.any(String),
      'Chat freely...',
    ]);
    view.rerender(controls([...replies]));
    expect(labels()).toEqual(before);
    fireEvent.click(view.getAllByRole('button')[2]);
    topics.add(onResponse.mock.lastCall![0].nextId);
    view.unmount();
  }
  expect(topics).toEqual(
    new Set([
      'picture_offer',
      'village_chat',
      'home_tasks',
      'about_mum',
      'mfp_post_quest',
      'nevarre_enquiry',
    ])
  );
});

it('takes turns between tutorials even when there is room for both', () => {
  const tutorials = [
    replies.find((reply) => reply.nextId === 'picture_offer')!,
    { text: 'Another lesson', topic: 'tutorial' as const },
  ];
  const seen = new Set<string>();
  for (let visit = 0; visit < 2; visit++) {
    const view = render(controls(tutorials, false));
    seen.add(view.getByRole('button').textContent!);
    view.unmount();
  }
  expect(seen.size).toBe(2);
});

it('keeps all four lesson replies available and leaves other villagers alone', () => {
  const choices = ['Savoury', 'Desserts', 'Baking', 'Maybe later'].map((text) => ({ text }));
  const view = render(controls(choices, true, 'mum_kitchen', 'teach_cooking'));
  expect(view.getAllByRole('button').map((button) => button.textContent)).toEqual(
    choices.map((choice) => choice.text)
  );
  view.rerender(controls(choices, true, 'mushra'));
  expect(view.getAllByRole('button')).toHaveLength(5);
});
