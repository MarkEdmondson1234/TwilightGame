/**
 * What am I buying, how many, and what will it cost: the moment before any gold
 * moves. See the note on handleSlotClick in ShopUI.
 */
import { useState } from 'react';
import type { ItemDefinition } from '../../data/items';
import ItemPicture from './ItemPicture';

interface TradeDialogProps {
  item: ItemDefinition;
  image?: string;
  buying: boolean;
  /** Price of one */
  price: number;
  max: number;
  onConfirm: (quantity: number) => void;
  onCancel: () => void;
}

export default function TradeDialog({
  item,
  image,
  buying,
  price,
  max,
  onConfirm,
  onCancel,
}: TradeDialogProps) {
  const [quantity, setQuantity] = useState(1);
  const change = (by: number) => setQuantity((q) => Math.min(max, Math.max(1, q + by)));

  return (
    <div role="dialog" aria-modal="true" aria-label="Confirm trade" className="trade-dialog">
      <div className="trade-item">
        <ItemPicture item={item} image={image} />
        <div>
          <h3>{item.displayName}</h3>
          <p>{item.description}</p>
        </div>
      </div>
      <div className="trade-quantity">
        {max > 10 && (
          <button onClick={() => change(-10)} disabled={quantity <= 1} aria-label="Ten fewer">
            −10
          </button>
        )}
        <button onClick={() => change(-1)} disabled={quantity <= 1} aria-label="One fewer">
          −
        </button>
        <output aria-label="How many">{quantity}</output>
        <button onClick={() => change(1)} disabled={quantity >= max} aria-label="One more">
          +
        </button>
        {max > 10 && (
          <button onClick={() => change(10)} disabled={quantity >= max} aria-label="Ten more">
            +10
          </button>
        )}
      </div>
      <p className="trade-total">
        {buying ? 'Total cost' : 'You will get'} <strong>{price * quantity}g</strong>
        <small>{buying ? `You can afford ${max}` : `You have ${max}`}</small>
      </p>
      <div className="trade-actions">
        <button onClick={onCancel} className="trade-cancel">
          Cancel
        </button>
        <button onClick={() => onConfirm(quantity)} className="trade-confirm">
          Confirm
        </button>
      </div>
    </div>
  );
}
