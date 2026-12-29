import { type ReactNode, useEffect, useState } from "react";
import { adminSupabase as supabase } from "@/lib/adminApi";
import AdminLayout from "@/components/admin/AdminLayout";

type NavigationCounts = { products: number; gallery: number; reservations: number; reviews: number };

export default function AdminWorkspace({ children }: { children: ReactNode }) {
  const [counts, setCounts] = useState<NavigationCounts>({ products: 0, gallery: 0, reservations: 0, reviews: 0 });

  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;
    const loadCounts = async () => {
      const [products, gallery, reservations, reviews] = await Promise.all([
        supabase.from("products").select("id", { count: "exact", head: true }),
        supabase.from("gallery_images").select("id", { count: "exact", head: true }),
        supabase.from("appointments").select("id", { count: "exact", head: true }).in("status", ["confirmed", "completed"]),
        supabase.from("appointment_messages").select("id", { count: "exact", head: true }).in("status", ["pending_review", "ready_to_confirm"]),
      ]);
      if (!active || products.error || gallery.error || reservations.error || reviews.error) return;
      setCounts({ products: products.count || 0, gallery: gallery.count || 0, reservations: reservations.count || 0, reviews: reviews.count || 0 });
    };
    loadCounts();
    return () => { active = false; };
  }, []);

  return <AdminLayout counts={counts} onSignOut={() => { void supabase?.auth.signOut(); }}>{children}</AdminLayout>;
}
