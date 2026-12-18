import { useRef } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  CreditCard,
  Gift,
  History,
  LoaderCircle,
  Stamp,
  X,
} from 'lucide-react';
import type { Customer, Business, Action, Movement } from './api';
import { Avatar } from './shared';
import { Delta, MovementLabel } from './history';

function Reward({ business, customer }: { business: Business; customer: Customer }) {
  const { stampsRequired, rewardName } = business;
  const { stampBalance, availableRewards } = customer;
  return (
    <div className={`reward ${business.slug === 'studio-ambar' ? 'salon' : 'coffee'}`}>
      <div className="reward-copy">
        <span>Recompensa</span>
        <h3>{rewardName}</h3>
        <p>
          {stampBalance > stampsRequired
            ? `${stampBalance} sellos acumulados`
            : `${stampBalance} de ${stampsRequired} sellos`}
        </p>
      </div>
      <div className="stamp-line" aria-hidden="true">
        {Array.from({ length: stampsRequired }, (_, i) => (
          <span key={i} className={i < stampBalance ? 'earned' : ''}>
            {i === stampsRequired - 1 ? (
              <Gift size={19} />
            ) : i < stampBalance ? (
              <Check size={19} strokeWidth={3} />
            ) : null}
          </span>
        ))}
      </div>
      {availableRewards > 0 && (
        <span className="sr-only">{availableRewards} recompensas disponibles</span>
      )}
    </div>
  );
}

type ProfileProps = {
  customer: Customer;
  business: Business;
  movements: Movement[];
  pending: Action | null;
  save: (customer: Customer, action: Action) => Promise<void>;
  onBack: () => void;
  onHistory: () => void;
};

export function Profile({
  customer,
  business,
  movements,
  pending,
  save,
  onBack,
  onHistory,
}: ProfileProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const recent = movements.filter((entry) => entry.customerId === customer.id).slice(0, 3);
  const { stampsRequired, rewardName } = business;
  const { availableRewards, stampsNeeded } = customer;
  const hint = stampsNeeded === 1 ? 'Falta 1 sello' : `Faltan ${stampsNeeded} sellos`;
  return (
    <section className="profile surface" aria-label="Ficha de cliente">
      <button className="back" onClick={onBack} disabled={!!pending}>
        <ArrowLeft size={17} />
        Volver a clientes
      </button>
      <div className="profile-head">
        <Avatar customer={customer} large />
        <div>
          <h2>{customer.name}</h2>
          <span>
            <CreditCard size={15} aria-hidden="true" />
            {customer.cardCode}
          </span>
        </div>
        <span className={availableRewards ? 'availability ready' : 'availability'}>
          {availableRewards
            ? availableRewards === 1
              ? '1 disponible'
              : `${availableRewards} disponibles`
            : hint}
        </span>
      </div>
      <Reward business={business} customer={customer} />
      <div className="actions">
        <button
          className="action primary"
          onClick={() => save(customer, 'stamps')}
          disabled={!!pending}
        >
          {pending === 'stamps' ? (
            <LoaderCircle className="animate-spin" size={18} />
          ) : (
            <Stamp size={18} />
          )}
          Añadir sello
        </button>
        <button
          className="action secondary"
          disabled={!!pending || !availableRewards}
          onClick={() => dialog.current?.showModal()}
        >
          {pending === 'redemptions' ? (
            <LoaderCircle className="animate-spin" size={18} />
          ) : (
            <Gift size={18} />
          )}
          Canjear
        </button>
      </div>
      <div className="recent">
        <div className="flex items-center justify-between gap-2">
          <h3>Últimos movimientos</h3>
          <button className="text-link" disabled={!!pending} onClick={onHistory}>
            Ver todo
            <ArrowUpRight size={16} />
          </button>
        </div>
        {recent.length === 0 ? (
          <div className="empty small">
            <History size={23} />
            Sin movimientos
          </div>
        ) : (
          <ul>
            {recent.map((entry) => (
              <li key={entry.id}>
                <MovementLabel movement={entry} withDate />
                <Delta movement={entry} />
              </li>
            ))}
          </ul>
        )}
      </div>
      <dialog ref={dialog} aria-labelledby="redeem-title" aria-describedby="redeem-info">
        <div className="flex items-center justify-between">
          <span className="movement-icon redeemed">
            <Gift size={22} />
          </span>
          <button aria-label="Cerrar" className="close" onClick={() => dialog.current?.close()}>
            <X size={20} />
          </button>
        </div>
        <h2 id="redeem-title">Canjear recompensa</h2>
        <p id="redeem-info">
          Se descontarán <strong>{stampsRequired} sellos</strong> de la tarjeta de{' '}
          <strong>{customer.name}</strong> por «{rewardName}». Saldo restante:{' '}
          {customer.stampBalance - stampsRequired}.
        </p>
        <div className="actions">
          <button className="action secondary" onClick={() => dialog.current?.close()}>
            Cancelar
          </button>
          <button
            className="action primary"
            onClick={() => {
              dialog.current?.close();
              void save(customer, 'redemptions');
            }}
          >
            Confirmar canje
          </button>
        </div>
      </dialog>
    </section>
  );
}
