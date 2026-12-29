import WhatsAppIcon from "@/components/WhatsAppIcon";

const message = encodeURIComponent("Olá! Gostaria de informações sobre as locações.");

export default function FloatingWhatsApp({ hidden = false }: { hidden?: boolean }) {
  return (
    <a
      href={`https://wa.me/5567981396452?text=${message}`}
      target="_blank"
      rel="noreferrer"
      aria-label="Falar com a Monteiro Locações pelo WhatsApp"
      title="Fale com a gente pelo WhatsApp"
      className={`whatsapp-floating fixed bottom-5 right-4 z-[65] grid h-14 w-14 place-items-center rounded-full bg-[#25D366] text-white shadow-[0_10px_28px_-8px_rgba(22,163,74,0.7)] ring-4 ring-white/90 transition hover:scale-105 hover:bg-[#1fbd5a] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200 sm:bottom-7 sm:right-7 sm:h-16 sm:w-16 ${hidden ? "pointer-events-none translate-y-5 opacity-0" : "opacity-100"}`}
      style={{ animation: hidden ? "none" : "whatsapp-float 3s ease-in-out infinite" }}
    >
      <span className="relative z-10"><WhatsAppIcon size={28} white /></span>
      <span className="absolute inset-0 z-0 rounded-full bg-emerald-400/30 animate-ping [animation-duration:2.8s]" />
    </a>
  );
}
