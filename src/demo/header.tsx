import Link from 'next/link';
import { ChevronDown, Coffee, Scissors } from 'lucide-react';
import { shops } from './shops';

export function Brand() {
  return (
    <Link className="brand" href="/">
      <svg aria-hidden="true" width="38" height="38" viewBox="0 0 42 42" fill="none">
        <g transform="rotate(-13 21 21)">
          <rect x="3" y="6" width="31" height="27" rx="7" fill="#ffae7e" />
        </g>
        <rect
          x="6"
          y="11"
          width="34"
          height="27"
          rx="7.5"
          fill="#df502c"
          stroke="white"
          strokeWidth="2"
        />
        <path
          d="M23 15.9c1.2 5.2 3.2 7.3 8.6 8.6-5.3 1-7.5 3.4-8.6 8.6-1.2-5.2-3.4-7.5-8.6-8.6 5.2-1.2 7.4-3.4 8.6-8.6Z"
          fill="white"
        />
      </svg>
      LoyaltyHub
    </Link>
  );
}

type PickerProps = {
  shop: { slug: string; name: string };
  onSwitch: (slug: string) => void;
  disabled: boolean;
};

export function ShopPicker({ shop, onSwitch, disabled }: PickerProps) {
  return (
    <div className="merchant">
      <span className="demo-label">
        <i />
        Modo demo
      </span>
      <label className="merchant-switch">
        <span className="shop-logo">
          {shop.slug === 'bruma-coffee' ? <Coffee size={19} /> : <Scissors size={19} />}
        </span>
        <span>{shop.name}</span>
        <ChevronDown size={16} />
        <select
          aria-label="Negocio"
          value={shop.slug}
          disabled={disabled}
          onChange={(event) => onSwitch(event.target.value)}
        >
          {shops.map((item) => (
            <option key={item.slug} value={item.slug}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
