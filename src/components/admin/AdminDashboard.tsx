import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  BarChart3,
  Building2,
  CalendarDays,
  CalendarClock,
  CalendarRange,
  Check,
  ClipboardCheck,
  CircleDollarSign,
  ExternalLink,
  FileCheck2,
  FileText,
  ImagePlus,
  Images,
  LayoutDashboard,
  List,
  LogOut,
  MessageSquarePlus,
  Search,
  SlidersHorizontal,
  PackageCheck,
  PackagePlus,
  Pencil,
  Power,
  ReceiptText,
  Users,
  Trash2,
  WalletCards,
  X,
  LayoutGrid,
  Tags,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import { adminSupabase } from "@/lib/adminApi";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: () => void;
  children?: ReactNode;
};

type SidebarLinkProps = {
  href: string;
  icon: LucideIcon;
  children: ReactNode;
  count?: number;
  active?: boolean;
  primary?: boolean;
};

function GalleryImageCard({ image, onUpdate, onRemove }) {
  const [editing, setEditing] = useState(false);
  const [altText, setAltText] = useState(image.alt_text);
  const [sortOrder, setSortOrder] = useState(String(image.sort_order));

  const save = () => {
    onUpdate(image, {
      alt_text: altText.trim(),
      sort_order: Number(sortOrder) || 0,
    });
    setEditing(false);
  };

  return (
    <>
      <article className="group overflow-hidden rounded-[1.6rem] border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl">
        <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
          <img
            src={image.image}
            onError={(event) => {
              event.currentTarget.src = image.fallbackImage;
            }}
            alt={image.alt_text}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3">
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-black tracking-wide ${image.active ? "bg-emerald-400 text-emerald-950" : "bg-slate-950/75 text-white"}`}>
              {image.active ? "PUBLICADA" : "OCULTA"}
            </span>
            <button onClick={() => setEditing(true)} className="grid h-9 w-9 place-items-center rounded-xl bg-white/95 text-slate-700 shadow-sm" aria-label="Editar foto">
              <Pencil size={16} />
            </button>
          </div>
        </div>
        <div className="p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="truncate text-sm font-bold text-slate-700">{image.alt_text || "Foto sem descrição"}</p>
            <span className="shrink-0 text-xs font-bold text-slate-400">#{image.sort_order}</span>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
            <button onClick={() => onUpdate(image, { active: !image.active })} className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-slate-900">
              <Power size={16} /> {image.active ? "Ocultar" : "Publicar"}
            </button>
            <button onClick={() => onRemove(image)} className="grid h-8 w-8 place-items-center rounded-lg text-red-500 hover:bg-red-50" aria-label="Excluir foto">
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      </article>
      {editing && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-5 backdrop-blur-sm" onClick={() => setEditing(false)}>
          <section role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()} className="w-full max-w-md rounded-[2rem] bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-[.18em] text-[#00BFFF]">Galeria</p>
                <h2 className="mt-2 text-2xl font-black">Editar foto</h2>
              </div>
              <button onClick={() => setEditing(false)} className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-500" aria-label="Fechar">
                <X size={18} />
              </button>
            </div>
            <label className="mt-6 block text-sm font-bold text-slate-700">
              Descrição da foto
              <input value={altText} onChange={(event) => setAltText(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none focus:border-[#00BFFF]" />
            </label>
            <label className="mt-4 block text-sm font-bold text-slate-700">
              Posição na galeria
              <input type="number" min="0" value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} className="mt-2 w-28 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none focus:border-[#00BFFF]" />
            </label>
            <div className="mt-7 flex justify-end gap-3">
              <button onClick={() => setEditing(false)} className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold">Cancelar</button>
              <button onClick={save} className="inline-flex items-center gap-2 rounded-xl bg-[#00BFFF] px-5 py-3 text-sm font-bold text-white"><Check size={16} /> Salvar</button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

function EmptyState({ icon: Icon, title, description, action, children }: EmptyStateProps) {
  return (
    <div className="mt-6 grid place-items-center rounded-[2rem] border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-cyan-50 text-[#00BFFF]"><Icon size={30} /></span>
      <h3 className="mt-5 text-xl font-black">{title}</h3>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-500">{description}</p>
      {children || <button onClick={action} className="mt-6 rounded-xl bg-[#00BFFF] px-5 py-3 text-sm font-bold text-white">Começar agora</button>}
    </div>
  );
}

function ProductCatalog({ products, productForm, setEditing, onToggleProduct, onBulkToggleProducts, onRemoveProduct }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const [photo, setPhoto] = useState("all");
  const [price, setPrice] = useState("all");
  const [operation, setOperation] = useState("all");
  const [sort, setSort] = useState("name");
  const [view, setView] = useState(() => window.localStorage.getItem("catalog-view") || "grid");
  const [selected, setSelected] = useState<string[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [categoryDraft, setCategoryDraft] = useState("");
  const [categoryNotice, setCategoryNotice] = useState("");
  const [managingCategories, setManagingCategories] = useState(false);
  const activeCount = products.filter((product) => product.active).length;
  const inactiveCount = products.length - activeCount;
  const missingPhotoCount = products.filter((product) => !product.imagePath).length;
  const maintenanceCount = products.filter((product) => product.operationalStatus === "maintenance" || product.operationalStatus === "partially_maintained").length;
  useEffect(() => {
    adminSupabase?.from("product_categories").select("name").order("name").then(({ data }) => {
      if (data) setCategories(data.map((item) => item.name));
    });
  }, []);
  const filteredProducts = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("pt-BR");
    return products.filter((product) => {
      const textMatch = !needle || [product.name, product.category, product.subcategory, product.sku, product.description, ...(product.features || [])].some((value) => String(value || "").toLocaleLowerCase("pt-BR").includes(needle));
      const statusMatch = status === "all" || product.active === (status === "published");
      const categoryMatch = category === "all" || product.category === category;
      const photoMatch = photo === "all" || Boolean(product.imagePath) === (photo === "with");
      const value = product.price;
      const priceMatch = price === "all" || (price === "consult" ? value === null : price === "priced" ? value !== null : price === "low" ? value !== null && value < 100 : value !== null && value >= 100);
      const operationMatch = operation === "all" || (operation === "maintenance_any" ? ["maintenance", "partially_maintained"].includes(product.operationalStatus) : product.operationalStatus === operation);
      return textMatch && statusMatch && categoryMatch && photoMatch && priceMatch && operationMatch;
    }).sort((a, b) => sort === "price-low" ? (a.price ?? Infinity) - (b.price ?? Infinity) : sort === "price-high" ? (b.price ?? -Infinity) - (a.price ?? -Infinity) : sort === "newest" ? String(b.createdAt || "").localeCompare(String(a.createdAt || "")) : a.name.localeCompare(b.name, "pt-BR"));
  }, [products, query, status, category, photo, price, operation, sort]);
  const setCatalogView = (next: string) => { setView(next); window.localStorage.setItem("catalog-view", next); };
  const toggleSelected = (id: string) => setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  const toggleAll = () => setSelected(selected.length === filteredProducts.length ? [] : filteredProducts.map((item) => item.id));
  const applyBulk = async (active: boolean) => {
    await onBulkToggleProducts(selected, active);
    setSelected([]);
  };
  const addCategory = async () => {
    const name = categoryDraft.trim();
    if (!name || !adminSupabase) return;
    const { data, error } = await adminSupabase.from("product_categories").insert({ name }).select("name").single();
    if (error) { setCategoryNotice(error.message); return; }
    setCategories((items) => [...items, data.name].sort((a, b) => a.localeCompare(b, "pt-BR")));
    setCategoryDraft(""); setCategoryNotice("Categoria adicionada.");
  };
  const removeCategory = async (name: string) => {
    if (products.some((product) => product.category === name)) { setCategoryNotice("Esta categoria está em uso. Altere os produtos antes de removê-la."); return; }
    const { error } = await adminSupabase.from("product_categories").delete().eq("name", name);
    if (error) { setCategoryNotice(error.message); return; }
    setCategories((items) => items.filter((item) => item !== name)); setCategoryNotice("Categoria removida.");
  };
  const statButton = (label: string, count: number, active: boolean, onClick: () => void) => <button onClick={onClick} className={`rounded-xl border px-3 py-2 text-left transition ${active ? "border-[#00BFFF] bg-cyan-50" : "border-slate-200 bg-white hover:bg-slate-50"}`}><span className="block text-lg font-black text-slate-900">{count}</span><span className="text-xs font-semibold text-slate-500">{label}</span></button>;

  return (
    <section className="mt-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3">
        <div className="flex flex-wrap gap-2">
          {statButton("Produtos", products.length, status === "all", () => setStatus("all"))}
          {statButton("Publicados", activeCount, status === "published", () => setStatus("published"))}
          {statButton("Ocultos", inactiveCount, status === "hidden", () => setStatus("hidden"))}
          {statButton("Sem foto", missingPhotoCount, photo === "without", () => setPhoto(photo === "without" ? "all" : "without"))}
          {statButton("Manutenção", maintenanceCount, operation === "maintenance_any", () => setOperation(operation === "maintenance_any" ? "all" : "maintenance_any"))}
        </div>
        <div className="flex gap-2">
          <button onClick={() => setManagingCategories((value) => !value)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"><Tags size={17} /> Categorias</button>
          <button onClick={() => setEditing({})} className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800"><PackagePlus size={17} /> Novo produto</button>
        </div>
      </div>
      {managingCategories && <section className="rounded-2xl border border-slate-200 bg-white p-4" aria-label="Gerenciar categorias"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-black">Categorias do catálogo</h3><p className="mt-1 text-sm text-slate-500">Categorias em uso ficam protegidas contra remoção.</p></div><button onClick={() => setManagingCategories(false)} aria-label="Fechar categorias" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={18} /></button></div><div className="mt-3 flex flex-wrap gap-2">{categories.map((name) => <span key={name} className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold">{name}<button onClick={() => removeCategory(name)} aria-label={`Remover categoria ${name}`} className="text-slate-400 hover:text-rose-600"><X size={14} /></button></span>)}</div><div className="mt-4 flex max-w-lg gap-2"><input value={categoryDraft} onChange={(event) => setCategoryDraft(event.target.value)} onKeyDown={(event) => event.key === "Enter" && (event.preventDefault(), addCategory())} placeholder="Nome da categoria" className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"/><button onClick={addCategory} disabled={!categoryDraft.trim()} className="rounded-xl bg-[#00BFFF] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Adicionar</button></div>{categoryNotice && <p role="status" className="mt-2 text-sm text-slate-600">{categoryNotice}</p>}</section>}
      {productForm}
      <div className="rounded-2xl border border-slate-200 bg-white p-3"><div className="grid gap-2 md:grid-cols-[minmax(220px,1fr)_repeat(4,minmax(125px,auto))_auto]">
        <label className="relative"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar produto, categoria ou descrição" className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-cyan-400"/></label>
        <select aria-label="Filtrar categoria" value={category} onChange={(event) => setCategory(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm"><option value="all">Todas categorias</option>{categories.map((item) => <option key={item}>{item}</option>)}</select>
        <select aria-label="Filtrar preço" value={price} onChange={(event) => setPrice(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm"><option value="all">Qualquer preço</option><option value="priced">Com preço</option><option value="consult">Sob consulta</option><option value="low">Até R$ 99,99</option><option value="high">A partir de R$ 100</option></select>
        <select aria-label="Filtrar foto" value={photo} onChange={(event) => setPhoto(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm"><option value="all">Todas as fotos</option><option value="with">Com foto</option><option value="without">Sem foto</option></select>
        <select aria-label="Filtrar situação operacional" value={operation} onChange={(event) => setOperation(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm"><option value="all">Qualquer situação</option><option value="not_reviewed">Não avaliado</option><option value="available">Disponível</option><option value="partially_maintained">Manutenção parcial</option><option value="maintenance">Em manutenção</option><option value="unavailable">Indisponível</option></select>
        <select aria-label="Ordenar produtos" value={sort} onChange={(event) => setSort(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm"><option value="name">Nome A–Z</option><option value="price-low">Menor preço</option><option value="price-high">Maior preço</option><option value="newest">Mais recentes</option></select>
        <div className="flex rounded-xl border border-slate-200 p-1"><button aria-label="Visualização em cartões" aria-pressed={view === "grid"} onClick={() => setCatalogView("grid")} className={`rounded-lg px-2.5 ${view === "grid" ? "bg-slate-100 text-slate-900" : "text-slate-400"}`}><LayoutGrid size={18}/></button><button aria-label="Visualização em lista" aria-pressed={view === "list"} onClick={() => setCatalogView("list")} className={`rounded-lg px-2.5 ${view === "list" ? "bg-slate-100 text-slate-900" : "text-slate-400"}`}><List size={18}/></button></div>
      </div><div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3"><div className="flex items-center gap-2 text-xs font-semibold text-slate-500"><SlidersHorizontal size={15}/>{filteredProducts.length} de {products.length} produtos</div>{selected.length > 0 && <div className="flex items-center gap-2"><span className="mr-1 text-xs font-bold text-slate-500">{selected.length} selecionado(s)</span><button onClick={() => applyBulk(true)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold">Publicar</button><button onClick={() => applyBulk(false)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold">Ocultar</button><button onClick={() => setSelected([])} className="rounded-lg px-2 py-1.5 text-xs font-bold text-slate-500">Limpar</button></div>}</div></div>
      {!filteredProducts.length ? <EmptyState icon={PackagePlus} title={products.length ? "Nenhum produto encontrado" : "Seu catálogo começa aqui"} description={products.length ? "Ajuste a busca ou os filtros para encontrar produtos." : "Adicione a primeira atração com foto, preço e informações para seus clientes."} action={() => setEditing({})} /> : view === "list" ? <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white"><table className="w-full min-w-[950px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-3"><input type="checkbox" aria-label="Selecionar todos" checked={filteredProducts.length > 0 && selected.length === filteredProducts.length} onChange={toggleAll}/></th><th className="p-3">Produto</th><th className="p-3">Categoria</th><th className="p-3">Preço</th><th className="p-3">Estoque</th><th className="p-3">Operação</th><th className="p-3">Publicação</th><th className="p-3">Ações</th></tr></thead><tbody>{filteredProducts.map((product) => <tr key={product.id} className="border-t border-slate-100 hover:bg-slate-50"><td className="p-3"><input type="checkbox" aria-label={`Selecionar ${product.name}`} checked={selected.includes(product.id)} onChange={() => toggleSelected(product.id)}/></td><td className="p-3"><div className="flex items-center gap-3"><img src={product.image} onError={(event) => { event.currentTarget.src = product.fallbackImage; }} alt="" className="h-12 w-12 rounded-lg bg-slate-100 object-cover"/><div><p className="font-bold text-slate-900">{product.name}</p><p className="text-xs text-slate-500">{product.sku || "Sem SKU"}{!product.imagePath ? " · Sem foto" : ""}</p></div></div></td><td className="p-3 text-slate-600">{product.category}{product.subcategory ? ` / ${product.subcategory}` : ""}</td><td className="p-3 font-semibold">{product.price === null ? "Sob consulta" : formatMoney(product.price)}</td><td className="p-3">{product.stockQuantity === null ? "Não informado" : product.stockQuantity}</td><td className="p-3 text-xs font-semibold">{product.operationalStatus === "not_reviewed" ? "Não avaliado" : product.operationalStatus === "partially_maintained" ? "Manutenção parcial" : product.operationalStatus === "maintenance" ? "Em manutenção" : product.operationalStatus === "unavailable" ? "Indisponível" : "Disponível"}</td><td className="p-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${product.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{product.active ? "Publicado" : "Oculto"}</span></td><td className="p-3"><div className="flex gap-1"><button onClick={() => setEditing(product)} aria-label={`Editar ${product.name}`} className="rounded-lg p-2 hover:bg-slate-100"><Pencil size={16}/></button><button onClick={() => onToggleProduct(product)} aria-label={`${product.active ? "Ocultar" : "Publicar"} ${product.name}`} className="rounded-lg p-2 hover:bg-slate-100"><Power size={16}/></button><button onClick={() => onRemoveProduct(product)} aria-label={`Excluir ${product.name}`} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"><Trash2 size={16}/></button></div></td></tr>)}</tbody></table></div> : <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{filteredProducts.map((product) => <article key={product.id} className="flex min-w-0 gap-3 rounded-2xl border border-slate-200 bg-white p-3 hover:border-slate-300"><input type="checkbox" aria-label={`Selecionar ${product.name}`} checked={selected.includes(product.id)} onChange={() => toggleSelected(product.id)} className="mt-1"/><img src={product.image} onError={(event) => { event.currentTarget.src = product.fallbackImage; }} alt="" className="h-16 w-16 shrink-0 rounded-xl bg-slate-100 object-cover"/><div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate text-[11px] font-bold uppercase tracking-wide text-slate-500">{product.category}{product.subcategory ? ` / ${product.subcategory}` : ""}</p><h3 className="truncate font-black text-slate-900">{product.name}</h3></div><span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ${product.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{product.active ? "Publicado" : "Oculto"}</span></div><p className="mt-1 text-sm font-semibold text-slate-600">{product.price === null ? "Sob consulta" : formatMoney(product.price)}</p><p className="mt-1 text-xs text-slate-500">Estoque: {product.stockQuantity === null ? "não informado" : product.stockQuantity} · {product.operationalStatus === "not_reviewed" ? "situação não avaliada" : product.operationalStatus === "partially_maintained" ? "manutenção parcial" : product.operationalStatus === "maintenance" ? "em manutenção" : product.operationalStatus === "unavailable" ? "indisponível" : "disponível"}</p><div className="mt-2 flex gap-1"><button onClick={() => setEditing(product)} aria-label={`Editar ${product.name}`} className="rounded-lg bg-slate-50 p-2 text-slate-600 hover:text-slate-950"><Pencil size={15}/></button><button onClick={() => onToggleProduct(product)} aria-label={`${product.active ? "Ocultar" : "Publicar"} ${product.name}`} className="rounded-lg bg-slate-50 p-2 text-slate-600"><Power size={15}/></button><button onClick={() => onRemoveProduct(product)} aria-label={`Excluir ${product.name}`} className="rounded-lg bg-rose-50 p-2 text-rose-600"><Trash2 size={15}/></button></div></div></article>)}</div>}
    </section>
  );
}

function GallerySection({ gallery, onUpload, onUpdate, onRemove }) {
  const [query, setQuery] = useState("");
  const [visibility, setVisibility] = useState("all");
  const filteredGallery = gallery.filter((image) => {
    const matchesQuery = !query.trim() || image.alt_text.toLocaleLowerCase("pt-BR").includes(query.trim().toLocaleLowerCase("pt-BR"));
    const matchesVisibility = visibility === "all" || image.active === (visibility === "published");
    return matchesQuery && matchesVisibility;
  });
  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-black uppercase tracking-[.18em] text-[#00BFFF]">Conteúdo do site</p>
          <h2 className="mt-2 text-2xl font-black tracking-[-.03em]">Fotos da galeria</h2>
          <p className="mt-2 text-sm text-slate-500">Organize as imagens que aparecem no site público.</p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-950 px-5 py-3 font-bold text-white"><ImagePlus size={18} /> Adicionar fotos<input multiple type="file" accept="image/*" onChange={onUpload} className="hidden" /></label>
      </div>
      {!!gallery.length && <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center">
        <label className="relative min-w-0 flex-1"><Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar pela descrição da foto" className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-[#00BFFF] focus:bg-white"/></label>
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1" aria-label="Filtrar fotos por publicação">
          {[ ["all", "Todas"], ["published", "Publicadas"], ["hidden", "Ocultas"] ].map(([value, label]) => <button key={value} type="button" onClick={() => setVisibility(value)} aria-pressed={visibility === value} className={`rounded-lg px-3 py-2 text-xs font-bold transition ${visibility === value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>{label}</button>)}
        </div>
        <span className="px-1 text-xs font-semibold text-slate-500">{filteredGallery.length} de {gallery.length} fotos</span>
      </div>}
      {!gallery.length ? <EmptyState icon={Images} title="Sua galeria ainda está vazia" description="Envie fotos de brinquedos e eventos para mostrar o trabalho da equipe no site."><label className="mt-6 cursor-pointer rounded-xl bg-[#00BFFF] px-5 py-3 text-sm font-bold text-white">Enviar primeiras fotos<input multiple type="file" accept="image/*" onChange={onUpload} className="hidden" /></label></EmptyState> : !filteredGallery.length ? <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center"><p className="font-bold text-slate-700">Nenhuma foto encontrada</p><p className="mt-1 text-sm text-slate-500">Tente outra busca ou altere o filtro de publicação.</p></div> : <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{filteredGallery.map((image) => <GalleryImageCard key={image.id} image={image} onUpdate={onUpdate} onRemove={onRemove} />)}</div>}
    </section>
  );
}

function SidebarLink({ href, icon: Icon, children, count, active = false, primary = false }: SidebarLinkProps) {
  return <Link to={href} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${active ? "bg-[#eff4f0] text-[#315745]" : primary ? "bg-[#477664] text-white hover:bg-[#315745]" : "text-[#77827a] hover:bg-[#f6f8f5] hover:text-[#365b49]"}`}><Icon size={17} /> {children}{count !== undefined && <span className={`ml-auto grid h-6 min-w-6 place-items-center rounded-md px-1 text-xs ${active ? "bg-white text-[#315745]" : primary ? "bg-white/20 text-white" : "bg-[#f0f2f0] text-slate-500"}`}>{count}</span>}</Link>;
}

function formatMoney(value) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value || 0);
}

function formatDate(value) {
  if (!value) return "Data a definir";
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(new Date(`${value}T12:00:00`));
}

function getCustomer(reservation) {
  return Array.isArray(reservation.customers) ? reservation.customers[0] : reservation.customers;
}

function getServiceNames(reservation) {
  return (reservation.appointment_items || []).map(
    (item) => `${item.quantity || 1}× ${item.original_name}`,
  );
}

function localDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function shiftDateKey(key, amount) {
  const date = new Date(`${key}T12:00:00`);
  date.setDate(date.getDate() + amount);
  return localDateKey(date);
}

function getPeriodRange(period, todayKey, customStart, customEnd) {
  const today = new Date(`${todayKey}T12:00:00`);
  if (period === "today") return { start: todayKey, end: todayKey };
  if (period === "tomorrow") {
    const tomorrow = shiftDateKey(todayKey, 1);
    return { start: tomorrow, end: tomorrow };
  }
  if (period === "week") {
    const weekday = (today.getDay() + 6) % 7;
    const start = shiftDateKey(todayKey, -weekday);
    return { start, end: shiftDateKey(start, 6) };
  }
  if (period === "next7") return { start: todayKey, end: shiftDateKey(todayKey, 6) };
  if (period === "custom") {
    const start = customStart || todayKey;
    const end = customEnd || start;
    return start <= end ? { start, end } : { start: end, end: start };
  }
  return {
    start: `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-01`,
    end: localDateKey(new Date(today.getFullYear(), today.getMonth() + 1, 0, 12)),
  };
}

function getPreviousPeriodRange(range, period) {
  if (period === "month") {
    const startDate = new Date(`${range.start}T12:00:00`);
    const year = startDate.getMonth() === 0 ? startDate.getFullYear() - 1 : startDate.getFullYear();
    const month = (startDate.getMonth() + 11) % 12;
    const start = localDateKey(new Date(year, month, 1, 12));
    const end = localDateKey(new Date(year, month + 1, 0, 12));
    return { start, end };
  }
  const duration = Math.max(1, Math.round((new Date(`${range.end}T12:00:00`).getTime() - new Date(`${range.start}T12:00:00`).getTime()) / 86400000) + 1);
  const end = shiftDateKey(range.start, -1);
  return { start: shiftDateKey(end, -(duration - 1)), end };
}

function reservationRevenue(reservations, start, end) {
  return reservations
    .filter((reservation) => reservation.event_date >= start && reservation.event_date <= end)
    .reduce((sum, reservation) => sum + Number(reservation.total_amount || 0), 0);
}

function getPaymentLabel(reservation) {
  const total = Number(reservation.total_amount || 0);
  const paid = Number(reservation.amount_paid || 0);
  if (total > 0 && paid >= total) return "Pago";
  return paid > 0 ? "Parcial" : "Pendente";
}

function CrmOverview({
  reservations,
  pendingReviewCount,
  dashboardData,
  dashboardLoading,
  dashboardError,
}) {
  const [period, setPeriod] = useState("month");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const now = new Date();
  const todayKey = localDateKey(now);
  const range = getPeriodRange(period, todayKey, customStart, customEnd);
  const previousRange = getPreviousPeriodRange(range, period);
  const periodReservations = reservations.filter((reservation) => (
    reservation.event_date >= range.start && reservation.event_date <= range.end
  ));
  const confirmed = periodReservations.filter((reservation) => reservation.status === "confirmed");
  const revenueForecast = reservationRevenue(periodReservations, range.start, range.end);
  const received = periodReservations.reduce((sum, reservation) => sum + Number(reservation.amount_paid || 0), 0);
  const receivable = periodReservations.reduce((sum, reservation) => (
    sum + Math.max(0, Number(reservation.total_amount || 0) - Number(reservation.amount_paid || 0))
  ), 0);
  const previousRevenue = reservationRevenue(reservations, previousRange.start, previousRange.end);
  const currentMinute = now.getHours() * 60 + now.getMinutes();
  const operations = reservations.flatMap((reservation) => {
    const items = [];
    const deliveryDate = reservation.delivery_date || reservation.event_date;
    if (deliveryDate === todayKey) {
      const time = reservation.delivery_time?.slice(0, 5) || "";
      const [hours, minutes] = time.split(":").map(Number);
      items.push({
        id: `${reservation.id}-delivery`,
        type: "delivery",
        reservation,
        time,
        overdue: !reservation.delivered && Boolean(time) && hours * 60 + minutes < currentMinute,
        done: Boolean(reservation.delivered),
      });
    }
    const pickupDate = reservation.pickup_date || reservation.event_date;
    if (pickupDate === todayKey) {
      const time = reservation.pickup_time?.slice(0, 5) || "";
      const [hours, minutes] = time.split(":").map(Number);
      items.push({
        id: `${reservation.id}-pickup`,
        type: "pickup",
        reservation,
        time,
        overdue: !reservation.picked_up && Boolean(time) && hours * 60 + minutes < currentMinute,
        done: Boolean(reservation.picked_up),
      });
    }
    return items;
  }).sort((a, b) => (a.time || "99:99").localeCompare(b.time || "99:99"));
  const lateOperationsCount = reservations.reduce((count, reservation) => {
    const deliveryDate = reservation.delivery_date || reservation.event_date;
    const pickupDate = reservation.pickup_date || reservation.event_date;
    const deliveryTime = reservation.delivery_time?.slice(0, 5) || "";
    const pickupTime = reservation.pickup_time?.slice(0, 5) || "";
    const isLate = (date, time, done) => {
      if (done) return false;
      if (date < todayKey) return true;
      if (date > todayKey || !time) return false;
      const [hours, minutes] = time.split(":").map(Number);
      return hours * 60 + minutes < currentMinute;
    };
    return count
      + Number(isLate(deliveryDate, deliveryTime, reservation.delivered))
      + Number(isLate(pickupDate, pickupTime, reservation.picked_up));
  }, 0);
  const overdueFinancialEntries = dashboardData.financialEntries.filter((entry) => (
    entry.status === "overdue" || (entry.due_date && entry.due_date < todayKey)
  ));
  const pendingFinancialEntries = dashboardData.financialEntries.filter((entry) => (
    entry.status === "pending" && (!entry.due_date || entry.due_date >= todayKey)
  ));
  const openBalances = periodReservations.filter((reservation) => (
    Number(reservation.total_amount || 0) > Number(reservation.amount_paid || 0)
  ));
  const lateReservations = periodReservations.filter((reservation) => (
    reservation.event_date < todayKey
      && Number(reservation.total_amount || 0) > Number(reservation.amount_paid || 0)
  ));
  const selectedBlocks = dashboardData.availabilityBlocks.filter((block) => {
    const blockStart = localDateKey(new Date(block.start_at));
    const blockEnd = localDateKey(new Date(block.end_at));
    return blockStart <= range.end && blockEnd >= range.start;
  });
  const upcoming = reservations
    .filter((reservation) => reservation.status === "confirmed" && reservation.event_date >= todayKey)
    .sort((a, b) => a.event_date.localeCompare(b.event_date) || (a.start_time || "99:99").localeCompare(b.start_time || "99:99"))
    .slice(0, 5);
  const materialDemand = new Map();
  periodReservations.forEach((reservation) => {
    (reservation.appointment_items || []).forEach((item) => {
      const name = item.original_name || "Material sem nome";
      materialDemand.set(name, (materialDemand.get(name) || 0) + Number(item.quantity || 1));
    });
  });
  const mostReserved = [...materialDemand.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const monthBars = Array.from({ length: 6 }, (_, index) => {
    const monthDate = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1, 12);
    const start = localDateKey(monthDate);
    const end = localDateKey(new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0, 12));
    return {
      key: start,
      label: new Intl.DateTimeFormat("pt-BR", { month: "short" }).format(monthDate).replace(".", ""),
      amount: reservationRevenue(reservations, start, end),
    };
  });
  const maxMonthRevenue = Math.max(1, ...monthBars.map((bar) => bar.amount));
  const comparison = previousRevenue > 0
    ? ((revenueForecast - previousRevenue) / previousRevenue) * 100
    : null;
  const pendingQuotes = dashboardData.quotes.filter((quote) => (
    !quote.event_date || (quote.event_date >= range.start && quote.event_date <= range.end)
  )).length;
  const alerts = [
    overdueFinancialEntries.length > 0 && {
      label: "Lançamentos financeiros vencidos",
      count: overdueFinancialEntries.length,
      href: "/admin/financeiro",
      tone: "rose",
    },
    pendingFinancialEntries.length > 0 && {
      label: "Lançamentos financeiros pendentes",
      count: pendingFinancialEntries.length,
      href: "/admin/financeiro",
      tone: "amber",
    },
    lateReservations.length > 0 && {
      label: "Reservas com saldo após o evento",
      count: lateReservations.length,
      href: "/admin/financeiro",
      tone: "rose",
    },
    lateOperationsCount > 0 && {
      label: "Entregas ou retiradas atrasadas",
      count: lateOperationsCount,
      href: "/admin/agenda",
      tone: "amber",
    },
    openBalances.length > 0 && {
      label: "Reservas com saldo em aberto",
      count: openBalances.length,
      href: "/admin/financeiro",
      tone: "amber",
    },
    dashboardData.contracts.length > 0 && {
      label: "Contratos aguardando assinatura",
      count: dashboardData.contracts.length,
      href: "/admin/contratos",
      tone: "amber",
    },
    pendingQuotes > 0 && {
      label: "Orçamentos aguardando confirmação",
      count: pendingQuotes,
      href: "/admin/orcamentos",
      tone: "amber",
    },
    pendingReviewCount > 0 && {
      label: "Mensagens aguardando revisão",
      count: pendingReviewCount,
      href: "/admin/agendamentos/revisar",
      tone: "amber",
    },
  ].filter(Boolean);
  const periods = [
    ["today", "Hoje"],
    ["tomorrow", "Amanhã"],
    ["week", "Esta semana"],
    ["month", "Este mês"],
    ["next7", "Próximos 7 dias"],
    ["custom", "Personalizado"],
  ];
  const periodTitle = period === "custom"
    ? `${formatDate(range.start)} – ${formatDate(range.end)}`
    : periods.find(([key]) => key === period)?.[1] || "Este mês";

  if (dashboardLoading) {
    return (
      <section className="mt-6 grid min-h-72 place-items-center rounded-3xl border border-slate-200 bg-white text-sm font-bold text-slate-500">
        Carregando visão geral…
      </section>
    );
  }
  if (dashboardError) {
    return (
      <section role="alert" className="mt-6 rounded-3xl border border-rose-200 bg-rose-50 p-6">
        <h2 className="font-black text-rose-900">Não foi possível carregar a visão geral</h2>
        <p className="mt-2 text-sm text-rose-800">{dashboardError}</p>
        <p className="mt-2 text-sm text-rose-800">Atualize a página para tentar novamente.</p>
      </section>
    );
  }

  const metricCards = [
    { label: "Reservas confirmadas", value: String(confirmed.length), icon: CalendarClock, color: "text-emerald-700", href: "/admin/reservas" },
    { label: "Entregas de hoje", value: String(reservations.filter((reservation) => (reservation.delivery_date || reservation.event_date) === todayKey).length), icon: PackageCheck, color: "text-sky-700", href: "/admin/agenda" },
    { label: "Retiradas de hoje", value: String(reservations.filter((reservation) => (reservation.pickup_date || reservation.event_date) === todayKey).length), icon: CalendarDays, color: "text-orange-700", href: "/admin/agenda" },
    { label: "Receita prevista", value: formatMoney(revenueForecast), icon: CircleDollarSign, color: "text-emerald-700", href: "/admin/financeiro" },
    { label: "Valor recebido", value: formatMoney(received), icon: WalletCards, color: "text-teal-700", href: "/admin/financeiro" },
    { label: "A receber", value: formatMoney(receivable), icon: ReceiptText, color: "text-amber-700", href: "/admin/financeiro" },
  ];

  return (
    <section className="mt-5 space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black tracking-[-.04em] text-[#253d33]">Visão geral</h2>
          <p className="mt-1 text-sm font-medium capitalize text-slate-500">
            {new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now)}
          </p>
        </div>
      </header>

      <section aria-label="Filtrar visão geral" className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          {periods.map(([value, label]) => (
            <button key={value} onClick={() => setPeriod(value)} aria-pressed={period === value} className={`rounded-xl px-3 py-2 text-sm font-bold transition ${period === value ? "bg-[#315745] text-white" : "bg-slate-50 text-slate-600 hover:bg-slate-100"}`}>{label}</button>
          ))}
          {period === "custom" && (
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <label className="text-xs font-bold text-slate-500">De <input type="date" value={customStart} onChange={(event) => setCustomStart(event.target.value)} className="ml-1 rounded-lg border border-slate-200 px-2 py-1.5 text-sm text-slate-800" /></label>
              <label className="text-xs font-bold text-slate-500">Até <input type="date" value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} className="ml-1 rounded-lg border border-slate-200 px-2 py-1.5 text-sm text-slate-800" /></label>
            </div>
          )}
        </div>
        <p className="mt-2 px-1 text-xs text-slate-500">Período dos indicadores, reservas e valores: <strong className="text-slate-700">{periodTitle}</strong></p>
      </section>

      <section aria-label="Indicadores principais" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {metricCards.map(({ label, value, icon: Icon, color, href }) => (
          <Link key={label} to={href} className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-md">
            <div className="flex items-center justify-between gap-2"><span className="text-xs font-bold text-slate-500">{label}</span><Icon size={18} className={color} /></div>
            <p className="mt-3 truncate text-2xl font-black text-slate-900" title={value}>{value}</p>
          </Link>
        ))}
      </section>

      <div className="grid gap-5 xl:grid-cols-[.9fr_1.35fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div><h3 className="font-black">Pendências</h3><p className="mt-0.5 text-xs text-slate-500">Itens que precisam de atenção</p></div>
            <span className={`rounded-full px-2.5 py-1 text-xs font-black ${alerts.length ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-900"}`}>{alerts.length ? `${alerts.length} alerta${alerts.length === 1 ? "" : "s"}` : "Em dia"}</span>
          </div>
          {alerts.length ? (
            <ul className="mt-3 divide-y divide-slate-100">
              {alerts.map((alert) => (
                <li key={alert.label}>
                  <Link to={alert.href} className="flex items-center justify-between gap-3 py-3 hover:text-[#008fc0]">
                    <span className="flex min-w-0 items-center gap-2.5"><span className={`h-2.5 w-2.5 shrink-0 rounded-full ${alert.tone === "rose" ? "bg-rose-500" : "bg-amber-500"}`} /><span className="truncate text-sm font-semibold text-slate-700">{alert.label}</span></span>
                    <span className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-black text-slate-700">{alert.count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="mt-4 rounded-xl bg-emerald-50 px-3 py-3 text-sm font-semibold text-emerald-900">Nenhuma pendência identificada.</p>}
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4"><div><h3 className="font-black">Operação de hoje</h3><p className="mt-0.5 text-xs text-slate-500">Entregas e retiradas em ordem de horário</p></div><Link to="/admin/agenda" className="text-sm font-bold text-[#008fc0] hover:underline">Abrir agenda</Link></div>
          {operations.length ? (
            <div className="divide-y divide-slate-100">
              {operations.slice(0, 8).map((operation) => {
                const reservation = operation.reservation;
                const customer = getCustomer(reservation);
                const payment = getPaymentLabel(reservation);
                const services = getServiceNames(reservation);
                const mapsUrl = reservation.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(reservation.address)}` : "";
                return (
                  <article key={operation.id} className="grid gap-2 px-4 py-3 sm:grid-cols-[3.5rem_1fr_auto] sm:items-center">
                    <p className={`text-sm font-black ${operation.overdue ? "text-rose-700" : "text-slate-800"}`}>{operation.time || "A definir"}</p>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-black text-slate-900">{customer?.name || "Cliente não identificado"}</p>
                      <p className="truncate text-xs text-slate-500">{reservation.address || "Endereço a definir"}{reservation.venue_type ? ` · ${reservation.venue_type}` : ""}</p>
                      <p className="mt-1 truncate text-xs font-medium text-slate-600">{services.join(" · ") || "Sem materiais informados"}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                      <span className={`rounded-full px-2 py-1 text-[11px] font-black ${operation.type === "delivery" ? "bg-sky-100 text-sky-900" : "bg-orange-100 text-orange-900"}`}>{operation.type === "delivery" ? "Entrega" : "Retirada"}</span>
                      <span className={`rounded-full px-2 py-1 text-[11px] font-black ${operation.done ? "bg-emerald-100 text-emerald-900" : operation.overdue ? "bg-rose-100 text-rose-900" : "bg-slate-100 text-slate-700"}`}>{operation.done ? "Concluída" : operation.overdue ? "Atrasada" : "Pendente"}</span>
                      <span className={`rounded-full px-2 py-1 text-[11px] font-black ${payment === "Pago" ? "bg-emerald-100 text-emerald-900" : payment === "Parcial" ? "bg-amber-100 text-amber-900" : "bg-rose-100 text-rose-900"}`}>{payment}</span>
                      {mapsUrl && <a href={mapsUrl} target="_blank" rel="noreferrer" aria-label={`Ver endereço de ${customer?.name || "cliente"} no Maps`} className="rounded-lg p-1.5 text-[#008fc0] hover:bg-cyan-50"><ExternalLink size={15} /></a>}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : <p className="px-4 py-8 text-center text-sm text-slate-500">Nenhuma entrega ou retirada pendente para hoje.</p>}
          {operations.length > 8 && <p className="border-t border-slate-100 px-4 py-2 text-xs font-semibold text-slate-500">Mais {operations.length - 8} operação(ões) na agenda.</p>}
        </section>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4"><div><h3 className="font-black">Próximas reservas</h3><p className="mt-0.5 text-xs text-slate-500">Eventos futuros, sem reservas passadas</p></div><Link to="/admin/reservas" className="text-sm font-bold text-[#008fc0] hover:underline">Ver todas</Link></div>
        {upcoming.length ? <div className="grid gap-0 divide-y divide-slate-100 lg:grid-cols-2 lg:divide-y-0">{upcoming.map((reservation) => { const customer = getCustomer(reservation); const services = getServiceNames(reservation); return <article key={reservation.id} className="flex min-w-0 items-center gap-3 border-b border-slate-100 px-4 py-3 lg:even:border-l"><div className="w-16 shrink-0"><p className="text-sm font-black text-[#008fc0]">{formatDate(reservation.event_date)}</p><p className="mt-1 text-xs font-bold text-slate-500">{reservation.start_time?.slice(0, 5) || "A definir"}</p></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-black">{customer?.name || "Cliente não identificado"}</p><p className="mt-0.5 truncate text-xs text-slate-500">{services.join(" · ") || "Sem materiais"}</p></div><p className="shrink-0 text-sm font-black">{formatMoney(reservation.total_amount)}</p></article>; })}</div> : <p className="px-4 py-8 text-center text-sm text-slate-500">Nenhuma reserva futura confirmada.</p>}
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-black">Resumo financeiro</h3><p className="mt-0.5 text-xs text-slate-500">Receita prevista por data do evento</p></div><Link to="/admin/financeiro" className="text-sm font-bold text-[#008fc0] hover:underline">Abrir financeiro</Link></div>
          <div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-xl bg-emerald-50 p-3"><p className="text-xs font-bold text-emerald-800">Recebido</p><p className="mt-1 text-lg font-black text-emerald-950">{formatMoney(received)}</p></div><div className="rounded-xl bg-amber-50 p-3"><p className="text-xs font-bold text-amber-800">A receber</p><p className="mt-1 text-lg font-black text-amber-950">{formatMoney(receivable)}</p></div></div>
          <p className="mt-3 text-xs font-semibold text-slate-600">Previsto: {formatMoney(revenueForecast)} · Vencidos no financeiro: {formatMoney(overdueFinancialEntries.reduce((sum, entry) => sum + Number(entry.amount || 0), 0))}</p>
          <p className="mt-1 text-xs text-slate-500">Recebimento: {revenueForecast > 0 ? `${Math.min(100, Math.round((received / revenueForecast) * 100))}%` : "0%"} · Comparação com período anterior: {comparison === null ? "sem base anterior" : `${comparison >= 0 ? "+" : ""}${comparison.toFixed(1)}%`}</p>
          <p className="mt-1 text-[11px] text-slate-400">Recebido e a receber consideram reservas pela data do evento.</p>
          <div className="mt-5 border-t border-slate-100 pt-4"><div className="mb-3 flex items-center justify-between"><p className="text-xs font-black text-slate-700">Evolução mensal · receita prevista</p><span className="text-[11px] text-slate-400">6 meses</span></div><div className="flex h-28 items-end gap-2">{monthBars.map((bar) => <div key={bar.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5" title={`${bar.label}: ${formatMoney(bar.amount)}`}><div className="w-full max-w-10 rounded-t-md bg-[#477664] transition-all" style={{ height: `${bar.amount ? Math.max(5, (bar.amount / maxMonthRevenue) * 100) : 2}%` }} /><span className="text-[10px] font-bold capitalize text-slate-500">{bar.label}</span></div>)}</div></div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3"><div><h3 className="font-black">Disponibilidade e demanda</h3><p className="mt-0.5 text-xs text-slate-500">Materiais mais reservados e bloqueios cadastrados</p></div><Link to="/admin/disponibilidade" className="text-sm font-bold text-[#008fc0] hover:underline">Abrir</Link></div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div><p className="text-xs font-black uppercase tracking-wide text-slate-500">Mais reservados</p>{mostReserved.length ? <ul className="mt-2 space-y-2">{mostReserved.map(([name, quantity]) => <li key={name} className="flex items-center justify-between gap-3 text-sm"><span className="truncate font-semibold text-slate-700">{name}</span><span className="shrink-0 rounded-lg bg-cyan-50 px-2 py-1 text-xs font-black text-cyan-900">{quantity}×</span></li>)}</ul> : <p className="mt-2 text-sm text-slate-500">Sem materiais reservados neste período.</p>}</div>
            <div><p className="text-xs font-black uppercase tracking-wide text-slate-500">Bloqueios no período</p>{selectedBlocks.length ? <ul className="mt-2 space-y-2">{selectedBlocks.slice(0, 4).map((block) => <li key={block.id} className="flex items-center justify-between gap-2 text-sm"><span className="truncate font-semibold text-slate-700">{block.title}</span><span className={`shrink-0 rounded-lg px-2 py-1 text-[11px] font-black ${block.block_type === "maintenance" ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-700"}`}>{block.block_type === "maintenance" ? "Manutenção" : block.block_type === "unavailable" ? "Indisponível" : "Interno"}</span></li>)}</ul> : <p className="mt-2 text-sm text-slate-500">Nenhum bloqueio cadastrado.</p>}</div>
          </div>
          <p className="mt-4 rounded-xl bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-600">O catálogo ainda não informa quantidade física por material; por isso, esta tela não calcula estoque livre nem conflito de brinquedos.</p>
        </section>
      </div>
    </section>
  );
}

export default function AdminDashboard({ products, gallery, reservations, pendingReviewCount, dashboardData, dashboardLoading, dashboardError, tab, setTab, setEditing, productForm, onSignOut, onToggleProduct, onBulkToggleProducts, onRemoveProduct, onUploadGallery, onUpdateGallery, onRemoveGallery }) {
  const overviewTab = tab === "overview";
  const productsTab = tab === "products";
  const galleryTab = tab === "gallery";
  const activeProducts = products.filter((product) => product.active).length;
  const activeGallery = gallery.filter((image) => image.active).length;

  return (
    <main className="min-h-screen bg-[#f7f8f6] text-[#25352e]">
      <div className="min-h-screen lg:pl-64">
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col overflow-y-auto border-r border-[#e9ede9] bg-white px-4 py-6 lg:flex">
          <Link to="/admin" className="flex items-center gap-3 px-3"><img src="/images/logo.jpg" alt="Monteiro Locações" className="h-11 w-11 rounded-2xl object-cover" /><div><p className="font-black leading-none">MONTEIRO</p><p className="mt-1 text-[10px] font-black tracking-[.2em] text-[#00BFFF]">LOCAÇÕES</p></div></Link>
          <p className="mt-10 px-3 text-[9px] font-bold uppercase tracking-[.12em] text-[#a3aca5]">Central de gestão</p>
          <nav className="mt-3 space-y-1">
            <button onClick={() => setTab("overview")} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition ${overviewTab ? "bg-[#eff4f0] text-[#315745]" : "text-[#77827a] hover:bg-[#f6f8f5] hover:text-[#365b49]"}`}><LayoutDashboard size={17} /> Visão geral</button>
            <button onClick={() => setTab("products")} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition ${productsTab ? "bg-[#eff4f0] text-[#315745]" : "text-[#77827a] hover:bg-[#f6f8f5] hover:text-[#365b49]"}`}><LayoutDashboard size={17} /> Brinquedos e catálogo <span className={`ml-auto grid h-6 min-w-6 place-items-center rounded-md px-1 text-xs ${productsTab ? "bg-white text-[#315745]" : "bg-[#f0f2f0] text-slate-500"}`}>{products.length}</span></button>
            <button onClick={() => setTab("gallery")} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition ${galleryTab ? "bg-[#eff4f0] text-[#315745]" : "text-[#77827a] hover:bg-[#f6f8f5] hover:text-[#365b49]"}`}><Images size={17} /> Galeria <span className={`ml-auto grid h-6 min-w-6 place-items-center rounded-md px-1 text-xs ${galleryTab ? "bg-white text-[#315745]" : "bg-[#f0f2f0] text-slate-500"}`}>{gallery.length}</span></button>
          </nav>
          <p className="mt-7 px-3 text-[9px] font-bold uppercase tracking-[.12em] text-[#a3aca5]">Operação diária</p>
          <nav className="mt-3 space-y-1">
            <SidebarLink href="/admin/agenda" icon={CalendarDays}>Agenda</SidebarLink>
            <SidebarLink href="/admin/reservas" icon={CalendarDays} count={reservations.length}>Reservas</SidebarLink>
            <SidebarLink href="/admin/disponibilidade" icon={CalendarRange}>Disponibilidade</SidebarLink>
            <SidebarLink href="/admin/agendamentos/revisar" icon={ClipboardCheck} count={pendingReviewCount}>Revisar mensagens</SidebarLink>
            <SidebarLink href="/admin/agendamentos" icon={MessageSquarePlus} primary>Importar mensagem</SidebarLink>
          </nav>
          <p className="mt-7 px-3 text-[9px] font-bold uppercase tracking-[.12em] text-[#a3aca5]">Comercial e financeiro</p>
          <nav className="mt-3 space-y-1">
            <SidebarLink href="/admin/clientes" icon={Users}>Clientes</SidebarLink>
            <SidebarLink href="/admin/orcamentos" icon={FileText}>Orçamentos</SidebarLink>
            <SidebarLink href="/admin/financeiro" icon={WalletCards}>Financeiro</SidebarLink>
            <SidebarLink href="/admin/contratos" icon={FileCheck2}>Contratos</SidebarLink>
            <SidebarLink href="/admin/recibos" icon={ReceiptText}>Recibos</SidebarLink>
          </nav>
          <p className="mt-7 px-3 text-[9px] font-bold uppercase tracking-[.12em] text-[#a3aca5]">Gestão</p>
          <nav className="mt-3 space-y-1">
            <SidebarLink href="/admin/estatisticas" icon={BarChart3}>Estatísticas</SidebarLink>
            <SidebarLink href="/admin/empresa" icon={Building2}>Empresa</SidebarLink>
          </nav>
          <div className="mt-auto space-y-2 border-t border-[#e9ede9] pt-4">
            <div className="rounded-lg bg-[#f7f8f6] px-3 py-3"><p className="text-xs font-semibold text-slate-400">Gestão Monteiro</p><p className="mt-1 text-sm font-bold text-[#3b4941]">Painel administrativo</p></div>
            <a href="/" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-[#77827a] transition hover:bg-[#f6f8f5] hover:text-[#365b49]"><ExternalLink size={17} /> Ver site público</a>
            <button onClick={onSignOut} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-[#77827a] transition hover:bg-rose-50 hover:text-rose-700"><LogOut size={17} /> Sair do painel</button>
          </div>
        </aside>

        <div className="min-w-0 flex-1 p-5 sm:p-8 lg:p-10">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 lg:hidden"><img src="/images/logo.jpg" alt="Monteiro Locações" className="h-11 w-11 rounded-2xl object-cover" /><p className="font-black">MONTEIRO<br /><span className="text-xs tracking-[.18em] text-[#00BFFF]">LOCAÇÕES</span></p></div>
            <div className="hidden lg:block">{!overviewTab && <><p className="text-[10px] font-bold uppercase tracking-[.12em] text-[#477664]">Painel administrativo</p><h1 className="mt-2 text-3xl font-black tracking-[-.04em] text-[#253d33]">{productsTab ? "Brinquedos e catálogo" : "Galeria"}</h1></>}</div>
            <div className="flex items-center gap-2"><a href="/" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold"><ExternalLink size={16} /> <span className="hidden sm:inline">Ver site</span></a><button onClick={onSignOut} className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white"><LogOut size={16} /> <span className="hidden sm:inline">Sair</span></button></div>
          </header>

          <div className="mt-7 grid gap-2 sm:grid-cols-2 lg:hidden">
            <button onClick={() => setTab("overview")} className={`rounded-2xl px-4 py-3 text-sm font-bold ${overviewTab ? "bg-[#00BFFF] text-white" : "bg-white text-slate-600"}`}>Visão geral</button>
            <button onClick={() => setTab("products")} className={`rounded-2xl px-4 py-3 text-sm font-bold ${productsTab ? "bg-[#00BFFF] text-white" : "bg-white text-slate-600"}`}>Catálogo ({products.length})</button>
            <button onClick={() => setTab("gallery")} className={`rounded-2xl px-4 py-3 text-sm font-bold ${galleryTab ? "bg-[#00BFFF] text-white" : "bg-white text-slate-600"}`}>Galeria ({gallery.length})</button>
            <Link to="/admin/agenda" className="rounded-2xl bg-white px-4 py-3 text-center text-sm font-bold text-slate-600">Agenda</Link>
            <Link to="/admin/reservas" className="rounded-2xl bg-white px-4 py-3 text-center text-sm font-bold text-slate-600">Reservas</Link>
            <Link to="/admin/agendamentos" className="rounded-2xl bg-slate-950 px-4 py-3 text-center text-sm font-bold text-white">Importar mensagem</Link>
          </div>

          {!overviewTab && productsTab && (<section aria-label="Resumo do catálogo" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
            <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-cyan-50 text-[#00BFFF]"><PackageCheck size={20}/></span><div><p className="text-sm font-black">Catálogo de produtos</p><p className="text-xs text-slate-500">{products.length} produtos · {activeProducts} publicados</p></div></div><Link to="/" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50"><ExternalLink size={15}/> Ver catálogo público</Link>
          </section>)}
          {!overviewTab && galleryTab && (<section aria-label="Resumo da galeria" className="mt-5 grid gap-3 sm:grid-cols-3">
            <article className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs font-bold text-slate-500">Total de fotos</p><p className="mt-2 text-3xl font-black text-slate-900">{gallery.length}</p></article>
            <article className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4"><p className="text-xs font-bold text-emerald-800">Publicadas</p><p className="mt-2 text-3xl font-black text-emerald-900">{activeGallery}</p></article>
            <article className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><p className="text-xs font-bold text-slate-500">Ocultas</p><p className="mt-2 text-3xl font-black text-slate-800">{gallery.length - activeGallery}</p></article>
          </section>)}

          {overviewTab ? <CrmOverview reservations={reservations} pendingReviewCount={pendingReviewCount} dashboardData={dashboardData} dashboardLoading={dashboardLoading} dashboardError={dashboardError} /> : productsTab ? <ProductCatalog products={products} productForm={productForm} setEditing={setEditing} onToggleProduct={onToggleProduct} onBulkToggleProducts={onBulkToggleProducts} onRemoveProduct={onRemoveProduct} /> : <GallerySection gallery={gallery} onUpload={onUploadGallery} onUpdate={onUpdateGallery} onRemove={onRemoveGallery} />}
        </div>
      </div>
    </main>
  );
}
