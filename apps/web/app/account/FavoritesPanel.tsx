"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import useSWR from "swr";
import styles from "./account-ui.module.css";

type FavoriteItem = { id: string; productId: string; productName: string; createdAt: string };
type FavoritesResponse = { items: FavoriteItem[] };
type FavoritesError = Error & { status?: number };

async function fetchFavorites(url: string): Promise<FavoritesResponse> {
  const response = await fetch(url, { credentials: "include", cache: "no-store" });
  if (!response.ok) throw Object.assign(new Error("Не удалось загрузить избранное"), { status: response.status });
  return response.json();
}

export default function FavoritesPanel() {
  const router = useRouter();
  const [removingProductId, setRemovingProductId] = useState("");
  const [actionError, setActionError] = useState("");
  const { data, error, isLoading, mutate } = useSWR<FavoritesResponse, FavoritesError>("/api/account/favorites", fetchFavorites, { shouldRetryOnError: false });
  const needsLogin = error?.status === 401;
  const loadError = error && !needsLogin ? "Не удалось загрузить избранное. Попробуйте ещё раз." : "";

  useEffect(() => {
    if (needsLogin) router.replace("/login?next=%2Faccount");
  }, [needsLogin, router]);

  async function removeFavorite(productId: string) {
    if (removingProductId) return;
    setRemovingProductId(productId);
    setActionError("");
    try {
      const response = await fetch("/api/account/favorites", {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      if (response.status === 401) {
        router.replace("/login?next=%2Faccount");
        return;
      }
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || "Не удалось удалить тариф.");
      await mutate(current => current ? { ...current, items: current.items.filter(item => item.productId !== productId) } : current, { revalidate: false });
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Не удалось удалить тариф.");
    } finally {
      setRemovingProductId("");
    }
  }

  return (
    <section aria-labelledby="favorites-heading">
      <h2 className={styles.sectionTitle} id="favorites-heading">Избранные тарифы</h2>
      {isLoading && <p>Загружаем избранное…</p>}
      {loadError && <div><p role="alert">{loadError}</p><button type="button" className={styles.retry} onClick={() => void mutate()}>Повторить</button></div>}
      {actionError && <p role="alert">{actionError}</p>}
      {!isLoading && !loadError && !needsLogin && data?.items.length === 0 && (
        <div className={styles.empty}>
          <strong>В избранном пока пусто</strong>
          <p>Добавляйте тарифы кнопкой «В избранное», чтобы быстро вернуться к ним.</p>
          <Link href="/catalog">Посмотреть каталог</Link>
        </div>
      )}
      {data?.items.map(item => (
        <article className={styles.orderCard} key={item.productId}>
          <div className={styles.orderTop}>
            <strong>{item.productName}</strong>
            <span>{new Date(item.createdAt).toLocaleDateString("ru-RU")}</span>
          </div>
          <div className={styles.favoriteActions}>
            <Link className={styles.favoriteLink} href={`/catalog/${encodeURIComponent(item.productId)}`}>Открыть тариф</Link>
            <button type="button" className={styles.removeFavorite} onClick={() => void removeFavorite(item.productId)} disabled={removingProductId === item.productId}>
              {removingProductId === item.productId ? "Удаляем…" : "Убрать из избранного"}
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}
