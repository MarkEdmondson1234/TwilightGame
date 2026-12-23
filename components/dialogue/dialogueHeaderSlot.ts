import { createContext } from 'react';

/** Where the conversation's own buttons go in DialogueFrame's header. */
export const DialogueHeaderSlot = createContext<HTMLElement | null>(null);
