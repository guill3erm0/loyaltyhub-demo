import Link from 'next/link';
import { ArrowUpRight, CreditCard, Store } from 'lucide-react';
import { Brand } from '@/demo/header';
import { TicketStack } from '@/demo/ticket-stack';
import type { ReactNode } from 'react';
import '../app/home.css';

export function Welcome({ children }: { children?: ReactNode }) {
  return (
    <div className="welcome">
      <header>
        <Brand />
        <a className="source-link" href="https://github.com/guill3erm0/loyaltyhub-demo">
          GitHub <ArrowUpRight size={17} aria-hidden="true" />
        </a>
      </header>
      <main>
        <div className="pitch">
          <p className="eyebrow">
            <span /> Demo interactiva
          </p>
          <h1>
            Cada visita <em>cuenta.</em>
          </h1>
          <p className="intro">
            Añade un sello desde el negocio y descubre cómo cambia la tarjeta del cliente.
          </p>
          <div className="choices">
            <Link href="/panel?negocio=bruma-coffee">
              <Store size={20} aria-hidden="true" /> Ver como negocio
            </Link>
            <Link href="/tarjeta">
              <CreditCard size={20} aria-hidden="true" /> Ver como cliente
            </Link>
          </div>
          <div className="disclosure">Sin registro · Datos ficticios{children}</div>
        </div>
        <TicketStack />
      </main>
    </div>
  );
}
