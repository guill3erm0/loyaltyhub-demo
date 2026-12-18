import { Coffee, Gift, Scissors, UserRound } from 'lucide-react';
import type { CustomerPass } from './api';
import { DisplayCode } from './display-code';

function describeReward({ availableRewards, stampsNeeded }: CustomerPass['card']) {
  if (availableRewards === 1) return '1 recompensa disponible';
  if (availableRewards > 1) return `${availableRewards} recompensas disponibles`;
  return stampsNeeded === 1 ? 'Te falta 1 sello' : `Te faltan ${stampsNeeded} sellos`;
}

export function LoyaltyPass({ pass }: { pass: CustomerPass }) {
  const { business, card } = pass;
  const { stampsRequired } = business;
  const { stampBalance, availableRewards } = card;
  const coffee = business.slug === 'bruma-coffee';
  const Stamp = coffee ? Coffee : Scissors;

  return (
    <article
      className={`loyalty-pass ${coffee ? 'coffee-pass' : 'salon-pass'}`}
      aria-label="Tarjeta de fidelización"
    >
      <div className="pass-face">
        <div className="pass-identity">
          <h2>{business.name}</h2>
          <span>
            <UserRound size={15} aria-hidden="true" />
            {card.name}
          </span>
        </div>
        <p className="pass-total" aria-live="polite">
          {stampBalance > stampsRequired
            ? `${stampBalance} sellos acumulados`
            : `${stampBalance} de ${stampsRequired} sellos`}
        </p>
        <div className="pass-stamps" aria-hidden="true">
          {Array.from({ length: stampsRequired }, (_, i) => (
            <span key={i} className={i < stampBalance ? 'stamped' : ''}>
              {i === stampsRequired - 1 ? <Gift /> : i < stampBalance ? <Stamp /> : i + 1}
            </span>
          ))}
        </div>
      </div>
      <div className="pass-reward">
        <span className="reward-symbol">
          <Gift size={22} aria-hidden="true" />
        </span>
        <div>
          <p>{availableRewards ? 'Recompensa' : 'Próxima recompensa'}</p>
          <h3>{business.rewardName}</h3>
        </div>
        <span className={`reward-status ${availableRewards ? 'unlocked' : ''}`}>
          {describeReward(card)}
        </span>
      </div>
      <DisplayCode code={card.cardCode} />
    </article>
  );
}
