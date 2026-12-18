import { useState } from 'react';
import { ChevronRight, Gift } from 'lucide-react';
import type { Customer, Panel, Action } from './api';
import { Avatar, Empty, matches, Pager, Toolbar } from './shared';
import { Profile } from './profile';

const filters = { all: 'Todos', ready: 'Con recompensa', near: 'A un sello', empty: 'Sin sellos' };
const pageSize = 8;

function includesCustomer(customer: Customer, filter: string) {
  if (filter === 'ready') return customer.availableRewards > 0;
  if (filter === 'near') return customer.stampsNeeded === 1;
  if (filter === 'empty') return customer.stampBalance === 0;
  return true;
}

function Row({
  customer,
  cost,
  selected,
  disabled,
  onSelect,
}: {
  customer: Customer;
  cost: number;
  selected: boolean;
  disabled: boolean;
  onSelect: () => void;
}) {
  const { name, cardCode, stampBalance, availableRewards } = customer;
  return (
    <button
      className="customer-grid item"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onSelect}
    >
      <span className="identity">
        <Avatar customer={customer} />
        <span>
          <strong>{name}</strong>
          <small>{cardCode}</small>
        </span>
      </span>
      <span className="progress">
        <span className="segments" aria-hidden="true">
          {Array.from({ length: cost }, (_, i) => (
            <span key={i} className={i < stampBalance ? 'filled' : ''} />
          ))}
        </span>
        <span>
          {stampBalance}
          <span className="muted">/{cost}</span>
        </span>
      </span>
      <span className="reward-count">
        {availableRewards > 0 ? (
          <span className="ready">
            <Gift size={14} aria-hidden="true" />
            {availableRewards}
            <span>{availableRewards === 1 ? 'disponible' : 'disponibles'}</span>
          </span>
        ) : (
          '—'
        )}
      </span>
      <ChevronRight className="row-arrow" size={17} aria-hidden="true" />
    </button>
  );
}

type DirectoryProps = {
  data: Panel;
  pending: Action | null;
  save: (customer: Customer, action: Action) => Promise<void>;
  onHistory: (customer: Customer) => void;
};

export function Directory({ data, pending, save, onHistory }: DirectoryProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState('');
  const [mobileDetail, setMobileDetail] = useState(false);
  const visible = data.customers.filter(
    (customer) => matches(customer, query) && includesCustomer(customer, filter),
  );
  const rows = visible.slice(page * pageSize, (page + 1) * pageSize);
  const selected = rows.find((c) => c.id === selectedId) ?? rows[0];

  function go(index: number) {
    setPage(index);
    setSelectedId('');
    setMobileDetail(false);
  }

  function update(customer: Customer, action: Action) {
    // Keep the chosen card in view if a stamp or redemption changes filter membership.
    if (filter !== 'all') {
      setFilter('all');
      const index = data.customers
        .filter((c) => matches(c, query))
        .findIndex((c) => c.id === customer.id);
      setPage(Math.floor(index / pageSize));
      setSelectedId(customer.id);
    }
    return save(customer, action);
  }

  return (
    <main className={`wrap content split ${mobileDetail ? 'show-card' : ''}`}>
      <section className="directory" aria-label="Directorio de clientes">
        <Toolbar
          title="Clientes"
          count={visible.length}
          query={query}
          onQuery={(value) => {
            setQuery(value);
            go(0);
          }}
          filter={filter}
          onFilter={(value) => {
            setFilter(value);
            go(0);
          }}
          options={filters}
        />
        <div className="surface directory-table">
          {rows.length === 0 ? (
            <Empty
              clear={() => {
                setFilter('all');
                setQuery('');
                go(0);
              }}
            />
          ) : (
            <>
              <div className="customer-grid labels" aria-hidden="true">
                <span>Cliente</span>
                <span>Sellos</span>
                <span>Recompensas</span>
              </div>
              <ul>
                {rows.map((customer) => (
                  <li key={customer.id}>
                    <Row
                      customer={customer}
                      cost={data.business.stampsRequired}
                      selected={selected?.id === customer.id}
                      disabled={!!pending}
                      onSelect={() => {
                        setSelectedId(customer.id);
                        setMobileDetail(true);
                      }}
                    />
                  </li>
                ))}
              </ul>
              <Pager count={visible.length} size={pageSize} page={page} go={go} />
            </>
          )}
        </div>
      </section>
      {selected && (
        <Profile
          key={selected.id}
          customer={selected}
          business={data.business}
          movements={data.movements}
          pending={pending}
          save={update}
          onBack={() => setMobileDetail(false)}
          onHistory={() => onHistory(selected)}
        />
      )}
    </main>
  );
}
