import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, LoaderCircle } from "lucide-react";
import ProductCard from "@/components/site/ProductCard";
import ProductDetail from "@/components/site/ProductDetail";
import { fetchPublicProductCategories, fetchPublicProductsByCategory, type Product } from "@/lib/catalog";

/** @typedef {import("@/lib/catalog").Product} Product */
/** @typedef {{ category: string, onAdd: (product: Product) => void, onDetails: (product: Product) => void, addedIds: string[], onDegraded: () => void }} CategoryCarouselProps */

function CategoryCarousel(
  /** @type {CategoryCarouselProps} */ { category, onAdd, onDetails, addedIds, onDegraded },
) {
  const sectionRef = useRef(/** @type {HTMLElement | null} */ (null));
  const trackRef = useRef(/** @type {HTMLDivElement | null} */ (null));
  const interacting = useRef(false);
  const [nearViewport, setNearViewport] = useState(false);
  const [products, setProducts] = useState(/** @type {Product[]} */ ([]));
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const target = sectionRef.current;
    if (!target || typeof IntersectionObserver === "undefined") {
      setNearViewport(true);
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNearViewport(true);
        observer.disconnect();
      }
    }, { rootMargin: "450px 0px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  const loadPage = useCallback(async (append = false) => {
    if (!append && products.length) return;
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError("");
    try {
      const result = await fetchPublicProductsByCategory(category, append ? products.length : 0);
      setProducts((current) => append ? [...current, ...result.products] : result.products);
      setHasMore(result.hasMore);
      setHasLoaded(true);
      if (result.source !== "live") onDegraded();
    } catch {
      setError("Não foi possível carregar estes produtos agora.");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [category, onDegraded, products.length]);

  useEffect(() => {
    if (nearViewport && !hasLoaded && !loading && !error) void loadPage();
  }, [error, hasLoaded, loadPage, loading, nearViewport]);

  useEffect(() => {
    if (products.length < 2) return undefined;
    const interval = window.setInterval(() => {
      const track = trackRef.current;
      if (!track || interacting.current) return;
      const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 24;
      if (atEnd) track.scrollTo({ left: 0, behavior: "smooth" });
      else track.scrollBy({ left: Math.max(280, track.clientWidth * 0.86), behavior: "smooth" });
    }, 5000);
    return () => window.clearInterval(interval);
  }, [products.length]);

  const scroll = (direction) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({ left: direction * Math.max(280, track.clientWidth * 0.86), behavior: "smooth" });
  };

  return (
    <section ref={sectionRef} aria-label={`Produtos da categoria ${category}`} className="scroll-mt-28">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-xl font-black tracking-tight text-gray-900 sm:text-2xl">{category}</h3>
          {products.length > 0 && <p className="mt-1 text-xs font-medium text-gray-400">{products.length}{hasMore ? "+" : ""} opções</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button type="button" onClick={() => scroll(-1)} aria-label={`Produtos anteriores de ${category}`} className="grid h-9 w-9 place-items-center rounded-full border border-gray-200 bg-white text-gray-600 transition hover:border-cyan-200 hover:text-cyan-700"><ArrowLeft size={16} /></button>
          <button type="button" onClick={() => scroll(1)} aria-label={`Próximos produtos de ${category}`} className="grid h-9 w-9 place-items-center rounded-full border border-gray-200 bg-white text-gray-600 transition hover:border-cyan-200 hover:text-cyan-700"><ArrowRight size={16} /></button>
        </div>
      </div>

      {loading && <div className="grid min-h-52 place-items-center rounded-2xl border border-gray-100 bg-white text-sm font-semibold text-gray-400"><span className="inline-flex items-center gap-2"><LoaderCircle size={17} className="animate-spin" />Carregando {category.toLocaleLowerCase("pt-BR")}…</span></div>}
      {error && <div role="status" className="rounded-2xl border border-rose-100 bg-rose-50 p-5 text-sm text-rose-700">{error}<button type="button" onClick={() => void loadPage()} className="ml-2 font-bold underline">Tentar novamente</button></div>}
      {!loading && !error && products.length === 0 && nearViewport && <p className="rounded-2xl border border-dashed border-gray-200 bg-white p-5 text-sm text-gray-400">Nenhum produto publicado nesta categoria.</p>}

      {products.length > 0 && <>
        <div
          ref={trackRef}
          onMouseEnter={() => { interacting.current = true; }}
          onMouseLeave={() => { interacting.current = false; }}
          onTouchStart={() => { interacting.current = true; }}
          onTouchEnd={() => { window.setTimeout(() => { interacting.current = false; }, 1800); }}
          onFocus={() => { interacting.current = true; }}
          onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) interacting.current = false; }}
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {products.map((product) => <div key={product.id} className="w-[min(84vw,21rem)] shrink-0 snap-start sm:w-[calc((100%-1rem)/2)] xl:w-[calc((100%-2rem)/3)]">
            <ProductCard product={product} onAdd={onAdd} onDetails={onDetails} added={addedIds.includes(product.id)} />
          </div>)}
        </div>
        {hasMore && <button type="button" disabled={loadingMore} onClick={() => void loadPage(true)} className="mt-2 rounded-full border border-gray-200 bg-white px-4 py-2 text-xs font-bold text-gray-600 transition hover:border-cyan-200 hover:text-cyan-700 disabled:opacity-50">{loadingMore ? "Carregando…" : "Ver mais desta categoria"}</button>}
      </>}
    </section>
  );
}

export default function Catalog({ onAdd, addedIds }: { onAdd: (product: Product) => void; addedIds: string[] }) {
  const [categories, setCategories] = useState<string[]>([]);
  const [selected, setSelected] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [degraded, setDegraded] = useState(false);
  const handleDegraded = useCallback(() => setDegraded(true), []);

  useEffect(() => {
    let active = true;
    fetchPublicProductCategories()
      .then((result) => {
        if (!active) return;
        setCategories(result.categories);
        setDegraded(result.source !== "live");
      })
      .catch(() => { if (active) setError("Não foi possível preparar o catálogo agora."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const categoryLinks = useMemo(() => categories, [categories]);

  return (
    <section id="atracoes" className="bg-[#F9FAFB] px-5 py-20 lg:px-8 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto mb-10 max-w-2xl text-center sm:mb-14">
          <p className="mb-3 text-sm font-black uppercase tracking-[.2em] text-[#00BFFF]">Catálogo</p>
          <h2 className="text-4xl font-black tracking-[-.03em] text-gray-900 sm:text-5xl">Nossas Atrações</h2>
          <p className="mt-4 text-base text-gray-500 sm:text-lg">Tudo o que sua festa precisa, selecionado, higienizado e montado pela nossa equipe.</p>
        </div>

        {!loading && degraded && <div role="status" className="mb-8 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">O catálogo está em modo de contingência e pode estar desatualizado.</div>}
        {!loading && !error && categories.length > 1 && <nav aria-label="Categorias do catálogo" className="mb-9 flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {categoryLinks.map((category, index) => <button key={category} type="button" onClick={() => document.getElementById(`category-${index}`)?.scrollIntoView({ behavior: "smooth", block: "start" })} className="shrink-0 rounded-full border border-gray-200 bg-white px-4 py-2 text-xs font-bold text-gray-600 transition hover:border-cyan-200 hover:text-cyan-700 sm:text-sm">{category}</button>)}
        </nav>}

        {loading && <p className="py-14 text-center text-gray-500">Preparando categorias…</p>}
        {error && <p role="alert" className="rounded-2xl bg-red-50 p-5 text-center text-red-700">{error} Tente atualizar a página em alguns instantes.</p>}
        {!loading && !error && !categories.length && <p className="py-14 text-center text-gray-500">Ainda não há atrações disponíveis no catálogo.</p>}
        {!loading && !error && <div className="space-y-12 sm:space-y-16">
          {categories.map((category, index) => <div key={category} id={`category-${index}`} className="scroll-mt-28"><CategoryCarousel category={category} onAdd={onAdd} onDetails={setSelected} addedIds={addedIds} onDegraded={handleDegraded} /></div>)}
        </div>}
      </div>
      <ProductDetail product={selected} onClose={() => setSelected(null)} onAdd={(product) => { onAdd(product); setSelected(null); }} />
    </section>
  );
}
