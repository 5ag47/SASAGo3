import { BookOpen, Coffee, Cookie, Milk, Pill, ShoppingBag } from 'lucide-react';
import { effectText, items } from '../../domain/catalog.js';
const ICONS = { book: BookOpen, coffee: Coffee, cookie: Cookie, milk: Milk, pill: Pill };
export default function ShopPanel({ state, busy, onBuy }) {
  return (
    <>
      <div className="shop-wallet">
        <span>
          <ShoppingBag size={18} /> 남은 용돈
        </span>
        <b>
          {state.money.toLocaleString()}
          <small> 원</small>
        </b>
      </div>
      <div className="shop-list">
        {Object.entries(items).map(([id, item]) => {
          const Icon = ICONS[item.icon] ?? ShoppingBag;
          return (
            <article key={id}>
              <span className={`shop-icon ${item.icon}`}>
                <Icon size={25} strokeWidth={1.5} />
              </span>
              <div>
                <h3>{item.name}</h3>
                <small>{effectText(item.effect)}</small>
              </div>
              <button
                disabled={busy || state.money < item.price || Boolean(state.ending)}
                onClick={() => onBuy(id)}
              >
                <span>{item.price.toLocaleString()}원</span> 구매·사용
              </button>
            </article>
          );
        })}
      </div>
    </>
  );
}
