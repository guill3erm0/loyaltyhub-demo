import { useState } from 'react';
import { Gift, Stamp, X } from 'lucide-react';
import type { Customer, Movement } from './api';
import { Avatar, displayTime, Empty, matches, Pager, Toolbar } from './shared';

export function MovementLabel({
  movement,
  withDate = false,
}: {
  movement: Movement;
  withDate?: boolean;
}) {
  const stamp = movement.type === 'STAMP';
  const Icon = stamp ? Stamp : Gift;
  return (
    <div className="movement-label">
      <div className={stamp ? 'movement-icon added' : 'movement-icon redeemed'}>
        <Icon size={17} aria-hidden="true" />
      </div>
      <div>
        <span>{stamp ? 'Sello añadido' : 'Recompensa canjeada'}</span>
        {withDate && <time dateTime={movement.createdAt}>{displayTime(movement.createdAt)}</time>}
      </div>
    </div>
  );
}

export function Delta({ movement }: { movement: Movement }) {
  const { stampDelta } = movement;
  return (
    <span className={stampDelta > 0 ? 'delta positive' : 'delta negative'}>
      {stampDelta > 0 ? '+' : ''}
      {stampDelta}
    </span>
  );
}

const size = 9;
const filters = { all: 'Todos', STAMP: 'Sellos', REDEEM: 'Canjes' };

export function History({
  movements,
  customer,
}: {
  movements: Movement[];
  customer: Customer | null;
}) {
  const [scope, setScope] = useState(customer);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const visible = movements.filter(
    (entry) =>
      (!scope || entry.customerId === scope.id) &&
      (filter === 'all' || entry.type === filter) &&
      matches(entry.customer, query),
  );
  const rows = visible.slice(page * size, (page + 1) * size);

  return (
    <main className="wrap content">
      <Toolbar
        title="Historial"
        count={visible.length}
        query={query}
        onQuery={(value) => {
          setQuery(value);
          setPage(0);
        }}
        filter={filter}
        onFilter={(value) => {
          setFilter(value);
          setPage(0);
        }}
        options={filters}
      />
      {scope && (
        <button
          className="scope"
          onClick={() => {
            setScope(null);
            setPage(0);
          }}
        >
          {scope.name}
          <X size={15} />
        </button>
      )}
      <div className="surface history">
        {rows.length === 0 ? (
          <Empty
            clear={() => {
              setScope(null);
              setFilter('all');
              setQuery('');
              setPage(0);
            }}
          />
        ) : (
          <>
            <div className="history-grid labels" aria-hidden="true">
              <span>Cliente</span>
              <span>Movimiento</span>
              <span>Fecha y hora</span>
              <span>Sellos</span>
            </div>
            <ul>
              {rows.map((entry) => (
                <li key={entry.id} className="history-grid item">
                  <div className="identity">
                    <Avatar customer={entry.customer} />
                    <div>
                      <strong>{entry.customer.name}</strong>
                      <small>{entry.customer.cardCode}</small>
                    </div>
                  </div>
                  <MovementLabel movement={entry} />
                  <time dateTime={entry.createdAt}>{displayTime(entry.createdAt)}</time>
                  <Delta movement={entry} />
                </li>
              ))}
            </ul>
            <Pager count={visible.length} page={page} size={size} go={setPage} />
          </>
        )}
      </div>
    </main>
  );
}
