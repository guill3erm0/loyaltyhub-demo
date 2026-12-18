import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Search,
  SearchX,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { Customer } from './api';

const palettes = ['peach', 'sky', 'lilac', 'sage', 'rose', 'gold', 'aqua', 'blue'];

export function Avatar({
  customer,
  large = false,
}: {
  customer: Pick<Customer, 'name' | 'cardCode'>;
  large?: boolean;
}) {
  const initials = customer.name
    .split(' ')
    .map((word) => word[0])
    .slice(0, 2)
    .join('');
  const number = Number(customer.cardCode.split('-')[1]);
  return (
    <span
      aria-hidden="true"
      className={`avatar ${large ? 'avatar-large' : ''} ${palettes[(number - 1) % palettes.length]}`}
    >
      {initials}
    </span>
  );
}

export function matches(customer: Pick<Customer, 'name' | 'cardCode'>, query: string) {
  const fold = (value: string) =>
    value
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase();
  return fold(`${customer.name} ${customer.cardCode}`).includes(fold(query.trim()));
}

type ToolbarProps = {
  title: 'Clientes' | 'Historial';
  count: number;
  query: string;
  onQuery: (query: string) => void;
  filter: string;
  onFilter: (filter: string) => void;
  options: Record<string, string>;
};

export function Toolbar({ title, count, query, onQuery, filter, onFilter, options }: ToolbarProps) {
  const clients = title === 'Clientes';
  return (
    <div className="toolbar">
      <div className="flex items-center gap-3">
        <h1>{title}</h1>
        <span className="count">{count}</span>
      </div>
      <div className="tools">
        <label className="search-field">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            aria-label={clients ? 'Buscar clientes' : 'Buscar movimientos'}
            placeholder="Buscar por nombre o código"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
          />
        </label>
        <label className={`filter-field ${filter === 'all' ? '' : 'filtered'}`}>
          <SlidersHorizontal size={16} aria-hidden="true" />
          <span>{filter === 'all' ? 'Filtros' : options[filter]}</span>
          <ChevronDown size={15} aria-hidden="true" />
          <select
            aria-label={clients ? 'Filtrar clientes' : 'Filtrar movimientos'}
            value={filter}
            onChange={(event) => onFilter(event.target.value)}
          >
            {Object.entries(options).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}

export function Empty({ clear }: { clear: () => void }) {
  return (
    <div className="empty">
      <SearchX size={32} strokeWidth={1.6} aria-hidden="true" />
      <h2>Sin resultados</h2>
      <button className="text-link" onClick={clear}>
        <X size={16} />
        Limpiar filtros
      </button>
    </div>
  );
}

type PageProps = { page: number; size: number; count: number; go: (page: number) => void };
export function Pager({ page, size, count, go }: PageProps) {
  return (
    <div className="pager">
      <span>
        {page * size + 1}–{Math.min((page + 1) * size, count)} de {count}
      </span>
      <div className="flex items-center gap-2">
        <button aria-label="Página anterior" onClick={() => go(page - 1)} disabled={page === 0}>
          <ChevronLeft size={17} />
        </button>
        <button
          aria-label="Página siguiente"
          onClick={() => go(page + 1)}
          disabled={(page + 1) * size >= count}
        >
          <ChevronRight size={17} />
        </button>
      </div>
    </div>
  );
}

export function displayTime(instant: string) {
  const date = new Date(instant);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const time = date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const day =
    date.toDateString() === now.toDateString()
      ? 'Hoy'
      : date.toDateString() === yesterday.toDateString()
        ? 'Ayer'
        : date.toLocaleDateString('es-ES', {
            day: 'numeric',
            month: 'short',
            year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
          });
  return `${day} · ${time}`;
}
