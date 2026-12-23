/** One thing on a shelf or in the bag. A tap, right-click or long press all open the trade. */
import React from 'react';
import type { ItemDefinition } from '../../data/items';
import { useLongPress } from '../../hooks/useLongPress';
import ItemTooltip from '../ItemTooltip';
import ItemPicture from './ItemPicture';

interface ShopSlotProps {
  item: ItemDefinition;
  image?: string;
  /** Extra line for the tooltip */
  info: string;
  /** On the label: a price on the shelves, how many in the bag */
  label?: string;
  quantity?: number;
  disabled?: boolean;
  onTrade: () => void;
}

export default function ShopSlot({
  item,
  image = item.image,
  info,
  label,
  quantity,
  disabled,
  onTrade,
}: ShopSlotProps) {
  const longPress = useLongPress(onTrade);
  return (
    <ItemTooltip
      content={{
        name: item.displayName,
        description: item.description,
        image,
        quantity,
        additionalInfo: info,
      }}
    >
      <button
        aria-label={item.displayName}
        disabled={disabled}
        className="shop-slot no-touch-callout"
        onClick={() => {
          if (!longPress.consumeTap()) onTrade();
        }}
        onContextMenu={(event: React.MouseEvent) => {
          event.preventDefault();
          onTrade();
        }}
        {...longPress.handlers}
      >
        <ItemPicture item={item} image={image} />
        {label && <span className="shop-label">{label}</span>}
      </button>
    </ItemTooltip>
  );
}
