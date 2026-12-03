import { Menu, ShoppingBag, X } from "lucide-react";
import { useState } from "react";
import { Image } from "@/components/ui/image";

const links = [
  ["Atrações", "#atracoes"],
  ["Como Funciona", "#como-funciona"],
  ["Galeria", "#galeria"],
  ["Depoimentos", "#depoimentos"],
  ["Contato", "#contato"],
];

/** @typedef {{ count: number, onCart: () => void }} HeaderProps */

export default function Header(/** @type {HeaderProps} */ { count, onCart }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-white/10 bg-[#050505]/95 text-white backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3.5 lg:px-8">
        <a href="#inicio" className="flex items-center gap-3">
          <Image
            src="/images/monteiro-logo.png"
            alt="Monteiro Locações"
            className="h-12 w-12 rounded-full"
          />
          <span className="hidden text-lg font-black tracking-tight text-white sm:inline">
            MONTEIRO <span className="text-[#00BFFF]">LOCAÇÕES</span>
          </span>
        </a>

        <nav className="hidden items-center gap-8 text-sm font-semibold text-gray-300 md:flex">
          {links.map(([label, href]) => (
            <a
              key={href}
              className="transition hover:text-[#00BFFF] focus-visible:outline-[#00BFFF]"
              href={href}
            >
              {label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            onClick={onCart}
            className="relative grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white transition hover:bg-[#00BFFF] hover:text-white focus-visible:outline-[#00BFFF]"
            aria-label={`Abrir pedido com ${count} ${count === 1 ? "item" : "itens"}`}
          >
            <ShoppingBag size={20} />
            {count > 0 && (
              <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#00BFFF] px-1 text-xs font-black text-black">
                {count}
              </span>
            )}
          </button>
          <button
            onClick={() => setMenuOpen((value) => !value)}
            className="grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white md:hidden"
            aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>

      <nav
        className={`overflow-hidden border-t border-white/10 bg-[#050505] px-5 transition-all md:hidden ${
          menuOpen ? "max-h-96 py-4 opacity-100" : "max-h-0 py-0 opacity-0"
        }`}
        aria-label="Menu para celular"
      >
        {links.map(([label, href]) => (
          <a
            key={href}
            href={href}
            onClick={() => setMenuOpen(false)}
            className="block rounded-xl px-4 py-3 font-bold text-gray-200 hover:bg-white/10 hover:text-[#00BFFF]"
          >
            {label}
          </a>
        ))}
      </nav>
    </header>
  );
}
