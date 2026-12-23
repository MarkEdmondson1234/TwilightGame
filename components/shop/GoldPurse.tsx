import { uiAssets } from '../../assets';

/** The player's gold, in the same purse as the HUD. */
export default function GoldPurse({ gold }: { gold: number }) {
  return (
    <div className="shop-purse" role="img" aria-label={`You have ${gold} gold`}>
      <img src={uiAssets.wallet} alt="" />
      <span>{gold}</span>
    </div>
  );
}
