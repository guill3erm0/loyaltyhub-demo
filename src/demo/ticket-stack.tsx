import { Coffee, Gift, Sparkle, Star } from 'lucide-react';

export function TicketStack() {
  return (
    <div className="ticket-scene" aria-hidden="true">
      <svg className="flight" viewBox="0 0 550 490" fill="none">
        <path
          d="M25 350C-32 281 111 247 65 297C17 341 1 217 115 207M421 118C486 114 524 57 480 48C430 39 471 124 548 68"
          stroke="#b57f54"
          strokeWidth="2"
          strokeDasharray="5 7"
          strokeLinecap="round"
        />
        <path
          d="M52 91L33 71M73 80L69 51M35 116L10 111"
          stroke="#de552b"
          strokeWidth="6"
          strokeLinecap="round"
        />
      </svg>
      <Sparkle className="spark spark-top" />
      <Star className="spark spark-bottom" />
      <div className="sample-pass sample-salon">
        <span>Studio Ámbar</span>
      </div>
      <div className="sample-pass sample-coffee">
        <div className="sample-face">
          <span>Bruma Coffee</span>
          <small>7 de 8 sellos</small>
          <div className="sample-stamps">
            {Array.from({ length: 7 }, (_, i) => (
              <i key={i}>
                <Coffee />
              </i>
            ))}
            <i>
              <Gift />
            </i>
          </div>
        </div>
        <div className="sample-reward">
          <Gift /> Café gratis
        </div>
      </div>
      <div className="reward-seal">
        <Gift strokeWidth={2.2} />
      </div>
    </div>
  );
}
