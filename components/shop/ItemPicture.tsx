import type { ItemDefinition } from '../../data/items';
import { FALLBACK_ITEM_ICON } from '../../utils/iconMap';

/** An item's drawing, or its icon while it has none. `image` overrides the drawing. */
export default function ItemPicture({
  item,
  image = item.image,
}: {
  item: ItemDefinition;
  image?: string;
}) {
  if (!image && item.icon) return <span className="shop-item-icon">{item.icon}</span>;
  return <img src={image ?? FALLBACK_ITEM_ICON} alt="" draggable={false} />;
}
