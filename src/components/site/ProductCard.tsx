import { ArrowUpRight, Check, Eye } from "lucide-react";
import { Image } from "@/components/ui/image";
import { hasProductDetails } from "@/lib/catalog";

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

/** @typedef {import("@/lib/catalog").Product} Product */
/** @typedef {{ product: Product, onAdd: (product: Product) => void, onDetails: (product: Product) => void, added: boolean }} ProductCardProps */

export default function ProductCard(
  /** @type {ProductCardProps} */ { product, onAdd, onDetails, added },
) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl">
      <button type="button" onClick={() => onDetails(product)} className="group/image relative block h-48 w-full overflow-hidden bg-gray-50 text-left sm:h-52" aria-label={`Ver detalhes de ${product.name}`}>
          <Image
            src={product.image}
            onError={(event) => {
              event.currentTarget.src = product.fallbackImage;
            }}
            alt={product.name}
            className="h-full w-full transition duration-500 group-hover:scale-105"
            fittingType="fill"
          />
          {hasProductDetails(product.size) && (
            <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1.5 font-mono text-xs font-medium text-gray-600 shadow-sm backdrop-blur">
              {product.size}
            </span>
          )}
          <span className="absolute bottom-4 right-4 grid h-10 w-10 place-items-center rounded-full bg-[#00BFFF] text-white opacity-0 shadow-lg transition group-hover:opacity-100">
            <ArrowUpRight size={18} />
          </span>
      </button>
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <h3 className="line-clamp-2 min-h-12 text-lg font-black text-gray-900 sm:text-xl">{product.name}</h3>
        {product.description && (
          <p className="mt-1.5 line-clamp-2 min-h-10 text-sm leading-relaxed text-gray-500">
            {product.description}
          </p>
        )}
        <div className="mt-auto pt-4">
          <p className="text-xs text-gray-400">
            {product.price === null ? "Consulte a equipe" : "A partir de"}
          </p>
          <p className="text-xl font-black text-gray-900 sm:text-2xl">
            {product.price === null ? "Sob consulta" : currency.format(product.price)}
          </p>
        </div>
        <div className="mt-4 grid grid-cols-[auto_1fr] gap-2">
          <button type="button" onClick={() => onDetails(product)} className="inline-flex items-center justify-center gap-1.5 rounded-full border border-gray-200 px-3.5 py-3 text-xs font-bold text-gray-600 transition hover:border-cyan-200 hover:bg-cyan-50 hover:text-cyan-800" aria-label={`Detalhes de ${product.name}`}>
            <Eye size={15} /> Detalhes
          </button>
          <button
            onClick={() => onAdd(product)}
            disabled={added}
            className={`rounded-full py-3 text-sm font-bold transition ${added ? "cursor-default bg-emerald-50 text-emerald-700" : "bg-[#00BFFF] text-white hover:brightness-105"}`}
          >
            {added ? (
              <span className="inline-flex items-center gap-1.5">
                <Check size={16} />
                Na sacola
              </span>
            ) : (
              "Adicionar"
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
